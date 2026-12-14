/**
 * Entrada unificada: teclado (WASD/flechas, ESPACIO, Q, E, 1, 2) y controles
 * táctiles (joystick virtual + botones del HUD).
 *
 * Otros módulos consultan Input.direction() y se suscriben a acciones con
 * Input.onAction(fn). Así la escena no sabe si se juega con teclado o con
 * el dedo.
 */
import { Settings } from '../settings.js';

const keys = new Set();
const actionListeners = [];
let joy = { x: 0, y: 0, active: false, pointerId: null };
let enabled = false;

function emit(action, data) {
  if (!enabled) return;
  actionListeners.forEach((fn) => fn(action, data));
}

function isTyping(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
}

window.addEventListener('keydown', (e) => {
  if (isTyping(e)) return;
  const k = e.key.toLowerCase();
  if (enabled && [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (e.repeat) {
    keys.add(k);
    return;
  }
  keys.add(k);
  if (k === ' ') emit('ability', 1);
  else if (k === 'q') emit('ability', 2);
  else if (k === 'r') emit('ability', 3);
  else if (k === 'f') emit('ability', 6);
  else if (k === 'shift') emit('ability', 4);
  else if (k === 'e') { emit('pickup'); emit('hold', true); }
  else if (k === '1') emit('item', 0);
  else if (k === '2') emit('item', 1);
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === 'e') emit('hold', false);
});
window.addEventListener('blur', () => {
  keys.clear();
  emit('hold', false);
});

export const Input = {
  setEnabled(v) {
    enabled = v;
    if (!v) {
      keys.clear();
      joy = { x: 0, y: 0, active: false, pointerId: null };
    }
  },

  /** Vector de dirección normalizado {x, y}. */
  direction() {
    if (!enabled) return { x: 0, y: 0 };
    if (joy.active && (joy.x || joy.y)) return { x: joy.x, y: joy.y };
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x && y) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  },

  onAction(fn) {
    actionListeners.push(fn);
    return () => {
      const i = actionListeners.indexOf(fn);
      if (i >= 0) actionListeners.splice(i, 1);
    };
  },

  trigger(action, data) {
    emit(action, data);
  },

  isTouch() {
    return Settings.get('forceTouch') || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  },

  /** Joystick virtual: aparece donde el jugador apoya el dedo. */
  setupJoystick(zone) {
    const base = zone.querySelector('.stick-base');
    const knob = zone.querySelector('.stick-knob');
    const R = 55;
    let origin = null;
    const reset = () => {
      joy = { x: 0, y: 0, active: false, pointerId: null };
      knob.style.transform = '';
      base.classList.remove('active');
      base.style.left = '';
      base.style.top = '';
    };
    zone.addEventListener('pointerdown', (e) => {
      if (joy.pointerId !== null) return;
      e.preventDefault();
      try {
        zone.setPointerCapture(e.pointerId);
      } catch (err) {
        /* algunos navegadores no permiten capturar este puntero: seguimos igual */
      }
      const rect = zone.getBoundingClientRect();
      origin = { x: e.clientX, y: e.clientY };
      base.classList.add('active');
      base.style.left = `${e.clientX - rect.left}px`;
      base.style.top = `${e.clientY - rect.top}px`;
      joy.active = true;
      joy.pointerId = e.pointerId;
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joy.pointerId || !origin) return;
      let dx = e.clientX - origin.x;
      let dy = e.clientY - origin.y;
      const len = Math.hypot(dx, dy);
      if (len > R) {
        dx = (dx / len) * R;
        dy = (dy / len) * R;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const mag = Math.min(1, len / R);
      // zona muerta pequeña para evitar movimientos involuntarios
      if (mag < 0.18) {
        joy.x = 0;
        joy.y = 0;
      } else {
        joy.x = (dx / (Math.hypot(dx, dy) || 1)) * Math.min(1, mag * 1.25);
        joy.y = (dy / (Math.hypot(dx, dy) || 1)) * Math.min(1, mag * 1.25);
      }
    });
    const end = (e) => {
      if (e.pointerId === joy.pointerId) reset();
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);
  },
};
