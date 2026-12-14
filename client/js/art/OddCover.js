// Portada de HUNTED 67 (el menú principal cuando el modo está activo): la luna
// macabra y el ujier. Los dos ojos de la luna se cierran al pulsarlos; cuando
// están cerrados los dos, se vuelve al modo normal.
import { sharedOddPoster } from './OddPoster.js';

const plum = '#180e2d', acid = '#dbff52';
const brow = new Path2D('M7 -29L47 -131 182 -171 228 -150 155 -148 63 -107Z');
const lashes = new Path2D('M201 -21L258 -59 216 -15 261 -20 218 1Z');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const CLOSE_MS = 280;

const lids = { '-1': { since: 0, closed: false }, 1: { since: 0, closed: false } };
let canvas = null;
let frame = 0;
let start = 0;
let last = 0;

function moving() {
  return !preference.matches && !document.body.classList.contains('reduced');
}

/** Posición de un punto de la pantalla en las coordenadas (1200×1000) del lienzo de portada. */
export function coverPoint(el, clientX, clientY) {
  const box = el.getBoundingClientRect();
  const position = getComputedStyle(el).objectPosition.split(' ');
  const ratio = Math.max(box.width / el.width, box.height / el.height);
  const left = box.left + (box.width - el.width * ratio) * parseFloat(position[0]) / 100;
  const top = box.top + (box.height - el.height * ratio) * parseFloat(position[1]) / 100;
  return { x: (clientX - left) / ratio, y: (clientY - top) / ratio };
}

const eye = side => ({ x: side * 123, y: -46, r: side > 0 ? 99 : 81 });
const amount = (lid, now) => lid.closed ? Math.min(1, (now - lid.since) / CLOSE_MS) : 0;
const ease = v => 1 - (1 - v) ** 3;

function lid(ctx, side, c) {
  // Dentro de scale(side, 1) el ojo está siempre en x = 123 (como en OddPoster).
  const { y, r } = eye(side);
  const x = 123;
  ctx.save();
  ctx.scale(side, 1);
  // Los dos párpados se cierran hacia el centro del ojo.
  const upper = y - r + c * r, lower = y + r - c * r;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r + 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = acid;
  ctx.fillRect(x - r - 2, y - r - 2, 2 * r + 4, upper - y + r + 2);
  ctx.fillRect(x - r - 2, lower, 2 * r + 4, y + r + 2 - lower);
  ctx.restore();
  // Borde del párpado con pestañas, y las cejas por encima.
  const half = Math.sqrt(Math.max(0, r * r - (upper - y) ** 2));
  ctx.strokeStyle = plum;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - half, upper);
  ctx.quadraticCurveTo(x, upper + 26 * c, x + half, upper);
  ctx.stroke();
  if (c > .55) {
    ctx.lineWidth = 5;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * half * .28, upper + 26 * c * (1 - (i / 3.4) ** 2) * .5 + 3);
      ctx.lineTo(x + i * half * .3, upper + 26 * c * (1 - (i / 3.4) ** 2) * .5 + 17);
      ctx.stroke();
    }
  }
  ctx.fillStyle = plum;
  ctx.fill(brow);
  ctx.fill(lashes);
  ctx.restore();
}

function draw(t, now) {
  const ctx = canvas.getContext('2d');
  sharedOddPoster()(ctx, t, 0, 1200);
  const bob = Math.sin(t * 1.6) * 8;
  ctx.save();
  ctx.translate(695, 342 + bob);
  ctx.rotate(-.16);
  for (const side of [-1, 1]) {
    const c = ease(amount(lids[side], now));
    if (c > 0) lid(ctx, side, c);
  }
  ctx.restore();
}

function tick(now) {
  if (now - last >= 32) {
    draw((now - start) / 1000, now);
    last = now;
  }
  frame = requestAnimationFrame(tick);
}

function sync() {
  cancelAnimationFrame(frame);
  frame = 0;
  const menu = canvas?.closest('.screen');
  if (!canvas || document.hidden || menu?.hidden || !document.body.classList.contains('mode67')) return;
  start = performance.now();
  last = start;
  draw(0, start);
  if (moving()) frame = requestAnimationFrame(tick);
}

let watching = false;
export function startOddCover(target) {
  canvas = target;
  if (!watching) {
    // Se reanuda al mostrarse el menú (por ejemplo, al volver de una sala 67).
    watching = true;
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    observer.observe(target.closest('.screen'), { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', sync);
  }
  sync();
}

export function stopOddCover() {
  cancelAnimationFrame(frame);
  frame = 0;
}

/** Ojo de la luna bajo el puntero (-1 izquierdo, 1 derecho) o 0. */
export function oddEyeAt(clientX, clientY) {
  if (!canvas) return 0;
  const p = coverPoint(canvas, clientX, clientY);
  const t = (performance.now() - start) / 1000;
  const dx = p.x - 695, dy = p.y - (342 + (moving() ? Math.sin(t * 1.6) * 8 : 0));
  const a = .16;
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  for (const side of [-1, 1]) {
    const e = eye(side);
    if (Math.hypot(x - side * 123, y - e.y) < e.r * 1.04) return side;
  }
  return 0;
}

/** Cierra un ojo. Devuelve false si ya estaba cerrado. */
export function closeOddEye(side) {
  const l = lids[side];
  if (l.closed) return false;
  l.closed = true;
  l.since = performance.now();
  if (!frame && canvas) {
    // Con movimiento reducido no hay bucle: se repinta a mano.
    setTimeout(() => canvas && draw(0, performance.now()), CLOSE_MS + 20);
  }
  return true;
}

export const oddEyesClosed = () => lids[-1].closed && lids[1].closed;

export function resetOddEyes() {
  for (const l of Object.values(lids)) l.closed = false;
}
