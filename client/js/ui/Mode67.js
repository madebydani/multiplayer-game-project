// HUNTED 67 en el menú principal.
//  - Activar: pulsar cada ojo del monstruo de la portada; cada ojo se cierra y,
//    al cerrarse los dos, aparece HUNTED seguido del 6 y el 7.
//  - Desactivar: pulsar cada ojo de la luna macabra; cada uno se cierra y, al
//    cerrarse los dos, se vuelve al modo normal.
// El modo cambia el aspecto de todos los menús (principal, Ajustes, Créditos y
// Cómo jugar) y hace que las salas nuevas se creen ya en modo 67.
import { Chronicles } from '../chronicles/Chronicles.js';
import { Sound } from '../audio/Sound.js';
import { startOddCover, stopOddCover, oddEyeAt, closeOddEye, oddEyesClosed, resetOddEyes, coverPoint } from '../art/OddCover.js';
import { closeMenuEye, menuEyesClosed, resetMenuEyes } from '../art/MenuEyes.js';

const $ = (id) => document.getElementById(id);
const body = document.body;
const menu = $('screen-menu');
const SECONDARY = ['screen-settings', 'screen-credits', 'screen-help'];
let busy = false; // una transición en curso

export const Mode67 = {
  get on() {
    return body.classList.contains('mode67');
  },
  get busy() {
    return busy;
  },
};

function flash(x, y) {
  const ring = document.createElement('i');
  ring.className = 'eye-flash';
  ring.style.left = x + 'px';
  ring.style.top = y + 'px';
  ring.addEventListener('animationend', () => ring.remove());
  document.body.append(ring);
}

/** Ojo del monstruo de la portada bajo el puntero (-1 izquierdo, 1 derecho) o 0. */
function normalEye(clientX, clientY) {
  const p = coverPoint($('cover'), clientX, clientY);
  for (const side of [-1, 1]) if (Math.hypot(p.x - (680 + side * 21), p.y - 423) < 27) return side;
  return 0;
}

function applyTheme(on) {
  body.classList.toggle('mode67', on);
  document.title = on ? 'HUNTED 67' : 'HUNTED';
  $('menu-logo').setAttribute('aria-label', on ? 'HUNTED 67' : 'HUNTED');
  document.querySelectorAll('[data-t67]').forEach((el) => {
    el.dataset.t0 ??= el.textContent;
    el.textContent = on ? el.dataset.t67 : el.dataset.t0;
  });
  // Ajustes, Créditos y Cómo jugar: el cartel del 67 en lugar del normal.
  for (const id of SECONDARY) {
    const s = $(id);
    s.dataset.kind ??= s.classList.contains('screen-with-bridge') ? 'bridge' : 'poster';
    s.classList.remove('screen-with-poster', 'screen-with-bridge', 'screen-with-odd');
    s.classList.add(on ? 'screen-with-odd' : 'screen-with-' + s.dataset.kind);
  }
  resetOddEyes();
  resetMenuEyes();
  menu.dispatchEvent(new Event('eyes-change'));
  if (on) startOddCover($('cover67'));
  else stopOddCover();
}

// El anfitrión tiene una introducción más larga. Sonar al entrar cada cifra
// mantiene los golpes sincronizados en la portada, la sala y los invitados.
for (const digit of document.querySelectorAll('.odd-burst .digit')) {
  digit.addEventListener('animationstart', e => {
    if (e.animationName==='burst-digit' || e.animationName==='burst-still') {
      Sound.digit67(digit.classList.contains('seven'));
    }
  });
}

function activate() {
  busy = true;
  const panel = menu.querySelector('.menu-panel');
  panel.inert = true;
  Sound.reveal67(false); // sin la voz «67»: solo la música y los golpes
  menu.classList.add('reveal', 'guest-reveal');
  // El tema cambia a mitad de la explosión de «67», cuando cubre toda la pantalla.
  setTimeout(() => applyTheme(true), 1150);
  setTimeout(() => Chronicles.unlock('interrogante'), 3100); // tras la revelación
  setTimeout(() => {
    menu.classList.remove('reveal', 'guest-reveal');
    panel.inert = false;
    busy = false;
  }, 3000);
}

function deactivate() {
  busy = true;
  Sound.end67();
  menu.classList.add('closing67');
  setTimeout(() => applyTheme(false), 420);
  setTimeout(() => {
    menu.classList.remove('closing67');
    busy = false;
  }, 1000);
}

menu.addEventListener('pointerdown', (e) => {
  if (busy || !e.isPrimary || e.button !== 0 || e.target.closest('.menu-panel')) return;
  if (Mode67.on) {
    const side = oddEyeAt(e.clientX, e.clientY);
    if (!side || !closeOddEye(side)) return;
    e.preventDefault();
    Sound.unlock();
    Sound.eyeTap(side);
    flash(e.clientX, e.clientY);
    if (oddEyesClosed()) {
      busy = true; // evita más pulsaciones mientras se cierran los ojos
      setTimeout(deactivate, 520);
    }
    return;
  }
  const side = normalEye(e.clientX, e.clientY);
  if (!side || !closeMenuEye(side)) return;
  e.preventDefault();
  Sound.unlock();
  Sound.eyeTap(side);
  flash(e.clientX, e.clientY);
  menu.dispatchEvent(new Event('eyes-change'));
  setTimeout(() => menu.dispatchEvent(new Event('eyes-change')), 280);
  if (menuEyesClosed()) {
    busy = true; // evita más pulsaciones mientras se cierran los ojos
    setTimeout(activate, 520);
  }
});

/** Entrar en una sala 67 deja también el menú en 67 (al abandonarla se vuelve a él). */
export function enterMode67() {
  if (!Mode67.on) applyTheme(true);
}
