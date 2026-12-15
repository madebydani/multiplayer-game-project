// El fotograma de portada conserva su recorte CSS al empezar el cambio de plano.
import { Sound } from '../audio/Sound.js';

const duration = 870;
const ruptureMs = 1500;
let entry = null;
let paintRestingTitle = null;

export function registerTitleFrame(paint) {
  paintRestingTitle = paint;
}

function prepare(cover, leaving) {
  stopLobbyEntrance();
  if (document.hidden || document.body.classList.contains('reduced') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const menu = cover.closest('.screen');
  if (leaving) menu.classList.add('measure-cover');
  const box = cover.getBoundingClientRect();
  const position = getComputedStyle(cover).objectPosition.split(' ');
  if (leaving) menu.classList.remove('measure-cover');
  if (!box.width || !box.height) return;
  // HUNTED 67: la portada es la luna macabra (#cover67), que se usa tal cual está.
  const odd = cover.id === 'cover67';
  const still = document.createElement('canvas');
  still.width = cover.width;
  still.height = cover.height;
  const picture = still.getContext('2d');
  if (leaving && paintRestingTitle && !odd) paintRestingTitle(picture);
  else picture.drawImage(cover, 0, 0);
  const ratio = Math.max(box.width / still.width, box.height / still.height);
  const left = box.left + (box.width - still.width * ratio) * parseFloat(position[0]) / 100;
  const top = box.top + (box.height - still.height * ratio) * parseFloat(position[1]) / 100;
  const panel = document.querySelector('#screen-lobby .lobby-panel');
  if (odd) panel.parentElement.style.setProperty('--brand-opacity', leaving ? '1' : '0');
  if (leaving) panel.style.setProperty('--arrival-opacity', '1');
  panel.classList.add('lobby-arriving');
  return { still, box, ratio, left, top, panel, start: null, leaving, odd, grabbed: false, anchor: { x: 680, y: 410 } };
}

// Menús con cartel (Ajustes, Créditos): guarda el fotograma de la portada antes
// de ocultarla. Con movimiento reducido no hay transición.
// `resting`: para la vuelta al menú (que está oculto): se mide la portada sin
// mostrarla y se usa su fotograma de reposo, para que el final de la animación
// coincida con el menú.
export function captureCover(cover, resting = false) {
  if (document.hidden || document.body.classList.contains('reduced') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const menu = cover.closest('.screen');
  if (resting) menu.classList.add('measure-cover');
  const box = cover.getBoundingClientRect();
  const position = getComputedStyle(cover).objectPosition.split(' ');
  if (resting) menu.classList.remove('measure-cover');
  if (!box.width || !box.height) return null;
  const still = document.createElement('canvas');
  still.width = cover.width;
  still.height = cover.height;
  const picture = still.getContext('2d');
  if (resting && paintRestingTitle) paintRestingTitle(picture);
  else picture.drawImage(cover, 0, 0);
  const ratio = Math.max(box.width / still.width, box.height / still.height);
  return {
    still, box, ratio, leaving: false,
    left: box.left + (box.width - still.width * ratio) * parseFloat(position[0]) / 100,
    top: box.top + (box.height - still.height * ratio) * parseFloat(position[1]) / 100,
  };
}

export function startLobbyEntrance(cover) {
  entry = prepare(cover, false);
}

export function playLobbyExit(cover) {
  entry = prepare(cover, true);
  if (!entry) return Promise.resolve();
  return new Promise(resolve => {
    entry.finish = resolve;
    entry.timer = setTimeout(stopLobbyEntrance, (entry.odd ? ruptureMs : duration) + 180);
  });
}

export function stopLobbyEntrance() {
  if (!entry) return;
  entry.panel.classList.remove('lobby-arriving');
  entry.panel.style.removeProperty('--arrival-x');
  entry.panel.style.removeProperty('--arrival-opacity');
  if (entry.odd) entry.panel.parentElement.style.removeProperty('--brand-opacity');
  const { finish, timer } = entry;
  entry = null;
  clearTimeout(timer);
  finish?.();
}

function ramp(time, from, to) {
  return Math.max(0, Math.min(1, (time - from) / (to - from)));
}

export function lobbyEntrance(animate, box, cx, cy, scale, portrait) {
  if (!entry) return null;
  const now = performance.now();
  // La carga inicial del dibujo no consume tiempo de la transición.
  entry.start ??= now;
  const age = now - entry.start;
  const length = entry.odd ? ruptureMs : duration;
  const elapsed = entry.leaving ? Math.max(0, length - age) : age;
  // El dibujo inicial de animatePoster es estático incluso con animaciones activas.
  if (age >= length || (!animate && (document.hidden ||
      document.body.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches))) {
    stopLobbyEntrance();
    return null;
  }

  if (entry.odd) {
    if (!entry.grabbed) {
      entry.grabbed = true;
      Sound.rupture67(entry.leaving);
    }
    const reveal=ramp(elapsed,1080,1330);
    const opacity=reveal*reveal*(3-2*reveal);
    entry.panel.style.setProperty('--arrival-opacity',opacity);
    entry.panel.parentElement.style.setProperty('--brand-opacity',opacity);
    return {entry,elapsed,board:elapsed>=900,panelX:0};
  }
  const run = ramp(elapsed, 40, 710);
  const approach = run * run * (3 - 2 * run);
  const impact = ramp(elapsed, 655, 870);
  const recoil = entry.leaving ? 0 : Math.sin(impact * Math.PI * 3) * (1 - impact) ** 2;
  const progress = ramp(elapsed, 300, 667);
  const slide = entry.leaving ? progress * progress * (3 - 2*progress) : 1 - (1 - progress) ** 3;
  const panelX = (1 - slide) * box.width * (portrait ? .69 : .48) - recoil * 8;
  entry.panel.style.setProperty('--arrival-x', panelX + 'px');
  entry.panel.style.setProperty('--arrival-opacity', ramp(elapsed, 490, 720));

  // Las garras se cierran sobre el canto del panel: un solo sonido por entrada (solo en el modo normal).
  if (!entry.leaving && !entry.grabbed && elapsed >= 650) {
    entry.grabbed = true;
    Sound.clawGrab();
  }

  const startX = entry.left + entry.anchor.x * entry.ratio - box.left;
  const startY = entry.top + entry.anchor.y * entry.ratio - box.top;
  // Las garras se asoman al llegar al canto. Al soltarlo se recogen antes
  // de que el panel empiece a deslizarse hacia fuera.
  const reach = entry.leaving ? .46 * ramp(age, 18, 152) : 1 - ramp(elapsed, 547, 680);
  const handOpacity = entry.leaving ? 1 - ramp(age, 32, 146) : ramp(elapsed, 582, 657);
  return {
    x: startX + (cx - startX) * approach - recoil * 5,
    y: startY + (cy - startY) * approach - Math.sin(Math.PI * approach) * Math.min(38, box.height * .058),
    scale: entry.ratio * .48 + (scale - entry.ratio * .48) * approach + scale * recoil * .022,
    lean: -.15 * Math.sin(Math.PI * approach),
    turn: .23 * (1 - approach),
    panelX,
    board: elapsed >= 300,
    reach,
    handOpacity,
    impact: entry.leaving ? 0 : ramp(elapsed, 646, 820),
    wipe: ramp(elapsed, 15, 235),
    dissolve: entry.leaving ? 1 - ramp(elapsed, 18, 240) : 0,
    entry,
  };
}

export function drawLobbyCut(ctx, move, w, h, black, red) {
  if (move.wipe >= 1 && !move.dissolve) return;
  const { still, box, ratio, left, top } = move.entry;
  const current = ctx.canvas.getBoundingClientRect();
  const cut = w * (1.19 - move.wipe * 1.53);
  function drawCover() {
    ctx.fillStyle = black;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.left - current.left, box.top - current.top, box.width, box.height);
    ctx.clip();
    ctx.drawImage(still, left - current.left, top - current.top, still.width * ratio, still.height * ratio);
    ctx.restore();
    if (move.entry.leaving) {
      const vertical = box.width > w*.9;
      const fade = vertical ? ctx.createLinearGradient(0,0,0,h) : ctx.createLinearGradient(0,0,w,0);
      fade.addColorStop(vertical ? .10 : .30, vertical ? black+'00' : black);
      fade.addColorStop(vertical ? .47 : .61, vertical ? black : black+'00');
      ctx.fillStyle = fade;
      ctx.fillRect(0,0,w,h);
    }
  }
  // La entrada tiene un corte de cómic. Al aterrizar en la portada, fundimos
  // las dos poses sin cruzar la máscara con la arista del corte.
  if (move.entry.leaving) {
    ctx.save();
    ctx.globalAlpha = move.dissolve;
    drawCover();
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(cut + w * .17, 0);
  ctx.lineTo(cut - w * .13, h);
  ctx.lineTo(0, h);
  ctx.clip();
  drawCover();
  if (move.wipe > .05) {
    ctx.strokeStyle = red;
    ctx.lineWidth = Math.max(4, w * .017);
    ctx.beginPath();
    ctx.moveTo(cut + w * .17, 0);
    ctx.lineTo(cut - w * .13, h);
    ctx.stroke();
  }
  ctx.restore();
}
