// Fondo de Ajustes, Créditos y Cómo jugar en HUNTED 67: el mismo cartel de la
// luna macabra y el ujier, a la derecha del panel. Al abrirse, el cartel hace un
// zoom con temblor mientras el panel «rebota» (CSS).
import { sharedOddPoster } from './OddPoster.js';

const preference = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.createElement('canvas');
canvas.className = 'panel-poster odd-scene';
canvas.setAttribute('aria-hidden', 'true');
let active = null;
let draw = null;
let frame = 0;
let start = 0;
let last = 0;

function moving() {
  return !preference.matches && !document.body.classList.contains('reduced');
}

function paint() {
  const w = active.clientWidth, h = active.clientHeight;
  if (!w || !h) return null;
  const ratio = Math.min(devicePixelRatio || 1, 1.65, 2300 / Math.max(w, h));
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / w, canvas.height / h);
  const odd = sharedOddPoster();
  const portrait = w < h * .9;
  const size = portrait ? Math.max(h * .85, w * 1.05) : h * 1.06;
  const left = (portrait ? w * .5 : w * .74) - .70 * size;
  return (time, motion) => {
    const k = motion ? Math.min(1, time / .55) : 1;
    const zoom = 1 + .16 * (1 - k) ** 3;
    const shake = motion && time < .4 ? Math.sin(time * 90) * 6 * (1 - time / .4) : 0;
    ctx.save();
    ctx.translate(w * .7 + shake, h * .4);
    ctx.scale(zoom, zoom);
    ctx.translate(-w * .7, -h * .4);
    ctx.translate(left, portrait ? h * .04 : 0);
    ctx.scale(size / 1000, size / 1000);
    odd(ctx, motion ? time : 0, -left * 1000 / size, (w - left) * 1000 / size);
    ctx.restore();
  };
}

function tick(now) {
  if (now - last >= 32) {
    draw((now - start) / 1000, true);
    last = now;
  }
  frame = requestAnimationFrame(tick);
}

function sync() {
  cancelAnimationFrame(frame);
  frame = 0;
  if (!draw || !active || active.hidden || document.hidden) return;
  start = performance.now();
  last = start;
  draw(0, moving());
  if (moving()) frame = requestAnimationFrame(tick);
}

function prepare() {
  if (!active || active.hidden) return;
  draw = paint();
  if (!frame) sync();
  else if (draw) draw((performance.now() - start) / 1000, moving());
}

const observer = new ResizeObserver(prepare);
new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
preference.addEventListener('change', sync);
document.addEventListener('visibilitychange', sync);

/** Muestra el cartel del 67 en `screen` (si es una pantalla del 67) o lo retira. */
export function showOddScene(screen) {
  observer.disconnect();
  cancelAnimationFrame(frame);
  frame = 0;
  active = screen?.classList.contains('screen-with-odd') ? screen : null;
  if (!active) {
    draw = null;
    canvas.remove();
    return;
  }
  active.prepend(canvas);
  prepare();
  observer.observe(active);
}
