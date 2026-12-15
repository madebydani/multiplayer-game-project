// Fondo de "Cómo jugar": bosque con luna roja, un puente de madera sobre el agua
// y el superviviente azul sentado en él, con el farolillo en la cintura.
// Sin monstruo. Mismo lenguaje que el cartel de los demás menús: tinta oscura,
// luna roja y hueso. Incluye la entrada desde la portada y la vuelta.
import { drawLobbyCut } from './LobbyEntrance.js';

const ink = '#101615', red = '#e35839', bone = '#dbcfac';
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const arrivalMs = 1000;
const exitMs = 640;
const ramp = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const smooth = v => v * v * (3 - 2 * v);

function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function layout(w, h) {
  const portrait = w < h * .9;
  const deck = portrait ? h * .9 : h * .73;
  const L = {
    portrait, deck, horizon: deck - h * (portrait ? .12 : .1),
    moon: portrait ? { x: w * .72, y: h * .73, r: Math.min(w * .16, h * .07) } : { x: w * .7, y: h * .3, r: Math.min(w * .17, h * .26) },
    sit: portrait ? w * .5 : w * .8,
    u: portrait ? Math.min(w / 330, h / 820) : h / 560,
    cx: portrait ? w * .5 : w * .55, hs: w * .78, arc: h * .02, thick: h * .035,
  };
  L.deckY = x => L.deck - L.arc * Math.max(0, 1 - ((x - L.cx) / L.hs) ** 2);
  L.pillars = [];
  const gap = Math.max(130, w * .16);
  for (let k = -8; k <= 8; k++) {
    const x = L.cx + k * gap;
    if (x > -30 && x < w + 30) L.pillars.push(x);
  }
  return L;
}

function pine(c, x, base, hgt, color) {
  const w = hgt * .2;
  c.fillStyle = color;
  for (let i = 0; i < 4; i++) {
    const y = base - hgt + hgt * i * .22, ww = w * (.42 + i * .24);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - ww, y + hgt * .3);
    c.lineTo(x - ww * .4, y + hgt * .27);
    c.lineTo(x + ww * .4, y + hgt * .27);
    c.lineTo(x + ww, y + hgt * .3);
    c.closePath();
    c.fill();
  }
  c.fillRect(x - hgt * .013, base - hgt * .14, hgt * .026, hgt * .16);
}

/** Capas estáticas: se repintan solo al cambiar el tamaño. */
function build(w, h, ratio, L) {
  const make = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const c = canvas.getContext('2d');
    c.scale(canvas.width / w, canvas.height / h);
    c.lineJoin = c.lineCap = 'round';
    return c;
  };
  const r = rng(91);
  // cielo
  let c = make();
  const sky = c.createLinearGradient(0, 0, 0, L.horizon);
  sky.addColorStop(0, '#4e5850');
  sky.addColorStop(.7, '#27332c');
  sky.addColorStop(1, '#1c2822');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const x = r() * w, y = r() * L.horizon * .8;
    c.fillStyle = '#282d2540';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w * r() * .2, y - 2);
    c.lineTo(x + w * .04, y + 4);
    c.fill();
  }
  const skyLayer = c.canvas;
  // orilla lejana: tres capas de bosque
  const forests = [];
  for (const [j, color] of ['#38443b', '#26352e', '#182420'].entries()) {
    c = make();
    const base = L.horizon + j * h * .014;
    for (let x = -30; x < w + 40; x += 11 + r() * w * (.02 - j * .004)) {
      pine(c, x, base, h * (.1 + .17 * r() + j * .035 + Math.abs(x - L.moon.x) / w * .1), color);
    }
    c.fillStyle = color;
    c.fillRect(0, base - 2, w, h * .03);
    forests.push(c.canvas);
  }
  // agua: reflejo del bosque, degradado y destellos fijos
  c = make();
  c.save();
  c.beginPath();
  c.rect(0, L.horizon, w, h - L.horizon);
  c.clip();
  for (const f of forests) {
    c.save();
    c.translate(0, L.horizon * 2 + h * .02);
    c.scale(1, -1);
    c.globalAlpha = .42;
    c.drawImage(f, 0, 0, w, h);
    c.restore();
  }
  const water = c.createLinearGradient(0, L.horizon, 0, h);
  water.addColorStop(0, 'rgba(24,46,42,.35)');
  water.addColorStop(.5, 'rgba(12,22,20,.82)');
  water.addColorStop(1, 'rgba(8,13,12,.97)');
  c.fillStyle = water;
  c.fillRect(0, L.horizon, w, h - L.horizon);
  c.restore();
  for (let i = 0; i < 70; i++) {
    const y = L.horizon + (h - L.horizon) * r() ** 1.5;
    c.fillStyle = '#4a6e66' + '22';
    c.fillRect(r() * w, y, 10 + r() * 50, 1.2);
  }
  const waterLayer = c.canvas;
  // puente: tablero en arco, barandilla y pilares
  c = make();
  const bottom = L.deck + L.thick + h * .2;
  for (const x of L.pillars) {
    const top = L.deckY(x);
    c.fillStyle = '#0c1211';
    c.beginPath();
    c.moveTo(x - h * .011, top);
    c.lineTo(x + h * .011, top);
    c.lineTo(x + h * .015, bottom);
    c.lineTo(x - h * .015, bottom);
    c.fill();
    c.fillStyle = '#5b645533';
    c.fillRect(x - h * .011, top, 2, bottom - top);
  }
  c.strokeStyle = ink;
  c.lineWidth = 3;
  for (let i = 0; i < L.pillars.length - 1; i++) {
    const a = L.pillars[i], b = L.pillars[i + 1];
    c.beginPath();
    c.moveTo(a, L.deckY(a) + L.thick + 6);
    c.lineTo(b, L.deck + L.thick + h * .1);
    c.moveTo(b, L.deckY(b) + L.thick + 6);
    c.lineTo(a, L.deck + L.thick + h * .1);
    c.stroke();
  }
  // barandilla trasera (el superviviente se sienta delante)
  const rail = h * .07;
  c.fillStyle = ink;
  for (let x = -10; x < w + 40; x += 62) c.fillRect(x - 2.5, L.deckY(x) - rail, 5, rail);
  c.strokeStyle = ink;
  for (const [k, lw] of [[1, 5], [.5, 3]]) {
    c.lineWidth = lw;
    c.beginPath();
    for (let x = -10; x <= w + 40; x += 10) c[x === -10 ? 'moveTo' : 'lineTo'](x, L.deckY(x) - rail * k);
    c.stroke();
  }
  c.strokeStyle = '#7c867055';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let x = -10; x <= w + 40; x += 10) c[x === -10 ? 'moveTo' : 'lineTo'](x, L.deckY(x) - rail - 2);
  c.stroke();
  // cara frontal del tablero
  c.fillStyle = '#0d1312';
  c.beginPath();
  for (let x = -20; x <= w + 20; x += 8) c[x === -20 ? 'moveTo' : 'lineTo'](x, L.deckY(x));
  for (let x = w + 20; x >= -20; x -= 8) c.lineTo(x, L.deckY(x) + L.thick);
  c.fill();
  c.strokeStyle = '#2a332e';
  c.lineWidth = 1.2;
  for (let x = 0; x < w + 20; x += 22) {
    c.beginPath();
    c.moveTo(x, L.deckY(x) + 4);
    c.lineTo(x + 2, L.deckY(x) + L.thick - 3);
    c.stroke();
  }
  c.strokeStyle = '#8a9378aa';
  c.lineWidth = 2.2;
  c.beginPath();
  for (let x = -20; x <= w + 20; x += 8) c[x === -20 ? 'moveTo' : 'lineTo'](x, L.deckY(x) + .5);
  c.stroke();
  const bridgeLayer = c.canvas;
  // juncos en las esquinas
  c = make();
  for (const side of L.portrait ? [0, 1] : [1]) {
    for (let i = 0; i < 16; i++) {
      const x = side ? w - r() * w * .09 : r() * w * .09;
      const top = h - h * (.12 + r() * .2);
      c.strokeStyle = '#0a100f';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x, h + 4);
      c.quadraticCurveTo(x + (r() - .5) * 18, (top + h) / 2, x + (r() - .5) * 22, top);
      c.stroke();
      if (i % 3 === 0) {
        c.fillStyle = '#0a100f';
        c.beginPath();
        c.ellipse(x + (r() - .5) * 22, top + 6, 3.4, 10, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  const reeds = c.canvas;
  // grano
  c = make();
  for (let i = 0; i < Math.min(26000, w * h * .027); i++) {
    c.fillStyle = i % 2 ? '#f0d7a219' : '#080e0c30';
    c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  return { skyLayer, forests, waterLayer, bridgeLayer, reeds, grain: c.canvas };
}

/** El superviviente azul, sentado en el borde del puente con las piernas colgando. */
function sitter(c, x, y, u, t, k, flare) {
  const skin = '#d98d63', coat = '#2f78a8', light = '#4fc3f7', pants = '#394055', boot = '#2a2f40';
  const edge = (fill, stroke = ink, lw = 3) => { c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); };
  const rrect = (a, b, w, hh, rad) => { c.beginPath(); c.roundRect(a, b, w, hh, rad); };
  c.save();
  c.translate(x, y - (1 - k) * 16 * u);
  c.scale(u, u);
  c.globalAlpha = k;
  c.lineJoin = c.lineCap = 'round';
  // piernas colgando, con un balanceo suave y desacompasado
  for (const [sx, phase] of [[-1, 0], [1, 1.9]]) {
    c.save();
    c.translate(sx * 12, -2);
    c.rotate(Math.sin(t * 1.5 + phase) * .09);
    rrect(-8, 0, 16, 56, 6); edge(pants);
    rrect(-11, 48, 22, 17, 6); edge(boot);
    c.fillStyle = light;
    c.fillRect(-9, 55, 18, 3);
    c.restore();
  }
  const bob = Math.sin(t * 1.1) * .8;
  c.translate(0, bob);
  // brazos apoyados en el borde
  for (const sx of [-1, 1]) {
    c.strokeStyle = ink; c.lineWidth = 17;
    c.beginPath(); c.moveTo(sx * 24, -54); c.lineTo(sx * 33, -14); c.stroke();
    c.strokeStyle = coat; c.lineWidth = 11;
    c.beginPath(); c.moveTo(sx * 24, -54); c.lineTo(sx * 33, -14); c.stroke();
    c.beginPath(); c.arc(sx * 34, -10, 6.5, 0, Math.PI * 2); edge(skin, ink, 2.5);
  }
  // torso
  c.beginPath();
  c.moveTo(-27, -4); c.lineTo(27, -4); c.lineTo(25, -52); c.quadraticCurveTo(0, -66, -25, -52); c.closePath();
  edge(coat);
  c.fillStyle = light;
  c.fillRect(-26, -12, 52, 6);
  c.beginPath();
  c.moveTo(-17, -60); c.lineTo(17, -60); c.lineTo(12, -48); c.lineTo(-12, -48); c.closePath();
  edge('#e6dfc4', ink, 2.5);
  // farolillo colgado del cinturón (lado derecho)
  const glow = 54 * (1 + flare * 1.3) * (.93 + .07 * Math.sin(t * 9));
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(31, -4, 1, 31, -4, glow);
  g.addColorStop(0, 'rgba(255,200,110,.62)');
  g.addColorStop(1, 'rgba(255,160,60,0)');
  c.fillStyle = g;
  c.fillRect(31 - glow, -4 - glow, glow * 2, glow * 2);
  c.restore();
  c.strokeStyle = ink; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(25, -10); c.lineTo(31, -9); c.stroke();
  rrect(26, -9, 11, 14, 2); edge('#ffcf6a', ink, 2.4);
  c.fillStyle = '#fff3c8';
  c.beginPath(); c.ellipse(31.5, -1.6, 2.4, 3.4, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = ink;
  c.fillRect(25, -11, 13, 3.4); c.fillRect(25, 4, 13, 3);
  // cabeza de frente
  c.save();
  c.translate(0, -62);
  c.rotate(Math.sin(t * .6) * .02);
  // Misma cabeza que el superviviente de Historia del monstruo (story/Camp.js),
  // a escala reducida para que sea el mismo personaje en todas las pantallas.
  const sd = '#0a1116', sblue = '#21658e', slit = '#52b6d6';
  const ln = (color, w, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
  const pg = (color, p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = color; c.fill(); };
  const el = (color, ex, ey, rx, ry) => { c.beginPath(); c.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = color; c.fill(); };
  c.save();
  c.translate(2, -24); c.scale(.85, .85);
  el(sd, 0, 0, 33, 32);
  el('#201e2e', -1, 0, 29, 29);
  el('#d48659', 0, 4, 25, 22);
  el('#efaa6e', 0, 6, 17, 18);
  el('#ad654c', -24, 9, 6, 7);
  el('#ad654c', 24, 9, 6, 7);
  const blink = Math.abs(Math.sin(t * .76 + .9));
  for (const ex of [-10, 10]) {
    el(sd, ex, 10, 2.7, Math.max(.5, Math.min(5, blink * 43)));
    // ceja suave y arqueada (más serena que una línea recta)
    c.beginPath(); c.moveTo(ex - 5.5, 3); c.quadraticCurveTo(ex, -1.5, ex + 5.5, 3);
    c.strokeStyle = '#44262b'; c.lineWidth = 2; c.lineCap = 'round'; c.stroke();
  }
  pg('#392432', [-2, 13, 2, 13, 0, 15]);
  ln('#8b4937', 1.5, -5, 19, 5, 19);
  pg(sd, [-34, -9, -28, -36, -14, -44, 16, -44, 28, -33, 34, -9]);
  pg(sblue, [-30, -11, -24, -34, -12, -40, 15, -40, 24, -31, 30, -11]);
  pg('#338fc0', [-15, -39, 14, -39, 24, -31, 27, -17, 9, -24]);
  ln(slit, 6, -27, -22, -1, -25, 27, -21);
  el(sd, 0, -12, 50, 12);
  el('#2c78a7', 0, -14, 46, 9);
  el('#154869', -1, -11, 37, 5);
  ln('#76c3d6', 2, -40, -16, -17, -21, 14, -21);
  ln('#ffb65c', 2, 26, -7, 42, -10, 46, -13);
  c.restore();
  c.restore();
  c.restore();
}

function paint(canvas, screen, panel) {
  const w = screen.clientWidth, h = screen.clientHeight;
  if (!w || !h) return null;
  const ratio = Math.min(devicePixelRatio || 1, 1.65, 2300 / Math.max(w, h));
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const out = canvas.getContext('2d');
  out.scale(canvas.width / w, canvas.height / h);
  const L = layout(w, h);
  const layers = build(w, h, ratio, L);
  const seed = rng(7);
  const flies = Array.from({ length: 18 }, () => ({ x: seed() * w, y: L.horizon - h * .25 + seed() * h * .45, p: seed() * 6.3, s: .6 + seed() }));

  function approach(t, arrival, exit) {
    return {
      scene: smooth(ramp(t, 60, 700)),
      bridge: smooth(ramp(t, 300, 800)),
      sitter: smooth(ramp(t, 620, 980)),
      flare: Math.sin(Math.PI * ramp(t, 700, 940)),
      panelY: (1 - ramp(t, 380, 820)) ** 3 * Math.max(h * .4, 220),
      panelOpacity: ramp(t, 470, 760),
      wipe: ramp(t, 15, 250),
      exit,
    };
  }

  return (time, moving, arrival, age = null) => {
    const m = arrival && moving ? approach(age == null ? time * 1000 : arrivalMs * (1 - age / exitMs), arrival, age != null) : null;
    const scene = m ? m.scene : 1, bridge = m ? m.bridge : 1;
    const t = moving ? time : 0;
    if (m) {
      panel.style.setProperty('--arrival-y', m.panelY + 'px');
      panel.style.setProperty('--arrival-opacity', m.panelOpacity);
    }
    out.drawImage(layers.skyLayer, 0, 0, w, h);
    // luna
    const { x: mx, y: my, r: mr0 } = L.moon;
    const mr = mr0 * (.86 + .14 * scene);
    const halo = out.createRadialGradient(mx, my, mr * .8, mx, my, mr * 2.3);
    halo.addColorStop(0, `rgba(227,88,57,${.32 * scene})`);
    halo.addColorStop(1, 'rgba(227,88,57,0)');
    out.fillStyle = halo;
    out.fillRect(mx - mr * 2.4, my - mr * 2.4, mr * 4.8, mr * 4.8);
    out.beginPath();
    out.arc(mx, my, mr, 0, Math.PI * 2);
    out.fillStyle = red;
    out.fill();
    out.save();
    out.clip();
    out.fillStyle = '#27332c20';
    for (let i = 0; i < 6; i++) out.fillRect(mx - mr, my - mr * .8 + i * mr * .3, mr * 2, mr * .05);
    out.restore();
    // bosque con un ligero paralaje al entrar
    layers.forests.forEach((f, j) => {
      out.save();
      out.globalAlpha = Math.min(1, scene * 1.4);
      out.drawImage(f, (1 - scene) * w * .03 * (j + 1), 0, w, h);
      out.restore();
    });
    out.drawImage(layers.waterLayer, 0, 0, w, h);
    // reflejo de la luna y ondulación del agua
    const wH = h - L.horizon;
    for (let i = 0; i < 30; i++) {
      const q = i / 30, y = L.horizon + wH * q ** 1.45;
      const wob = Math.sin(t * 1.25 + i * .9) * (4 + q * 12);
      const width = mr * (1.35 - .5 * q) * (.3 + .7 * Math.abs(Math.sin(t * .7 + i * 1.9)));
      out.fillStyle = `rgba(227,88,57,${(.46 - .38 * q) * scene})`;
      out.fillRect(mx - width / 2 + wob, y, width, 1.6 + q * 3.4);
      out.fillStyle = 'rgba(10,19,18,.4)';
      out.fillRect(((i * 97) % w) + wob, y + 3, w * .18, 2 + q * 3);
    }
    // bruma sobre el agua
    for (let i = 0; i < 3; i++) {
      const x = ((t * (5 + i * 3) + i * w * .45) % (w * 1.5)) - w * .25;
      const mist = out.createRadialGradient(x, L.horizon + 14 + i * 22, 4, x, L.horizon + 14 + i * 22, w * .28);
      mist.addColorStop(0, 'rgba(210,228,220,.085)');
      mist.addColorStop(1, 'rgba(210,228,220,0)');
      out.fillStyle = mist;
      out.fillRect(x - w * .3, L.horizon - h * .05, w * .6, h * .22);
    }
    // puente
    out.save();
    out.globalAlpha = bridge;
    out.translate((1 - bridge) * w * .12, 0);
    out.drawImage(layers.bridgeLayer, 0, 0, w, h);
    out.restore();
    // ondas alrededor de los pilares
    out.strokeStyle = bone;
    out.lineWidth = 1.2;
    L.pillars.forEach((px, i) => {
      for (let k = 0; k < 2; k++) {
        const q = (((t * .5 + i * .31 + k * .5) % 1) + 1) % 1; // t puede ser negativo en el primer fotograma
        out.globalAlpha = (1 - q) * .28 * bridge;
        out.beginPath();
        out.ellipse(px, L.deck + L.thick + h * .19, 10 + q * 34, 3 + q * 8, 0, 0, Math.PI * 2);
        out.stroke();
      }
    });
    out.globalAlpha = 1;
    // el superviviente azul sentado en el puente
    const sk = m ? m.sitter : 1;
    if (sk > 0) sitter(out, L.sit, L.deckY(L.sit), L.u, t, sk, m ? m.flare : 0);
    out.drawImage(layers.reeds, 0, 0, w, h);
    // luciérnagas
    out.save();
    out.globalCompositeOperation = 'lighter';
    for (const f of flies) {
      const a = (.35 + .65 * Math.abs(Math.sin(t * .9 * f.s + f.p))) * scene;
      const fx = f.x + Math.sin(t * .4 * f.s + f.p) * 16, fy = f.y + Math.cos(t * .5 * f.s + f.p * 1.3) * 11;
      const g = out.createRadialGradient(fx, fy, 0, fx, fy, 7);
      g.addColorStop(0, `rgba(216,255,138,${a})`);
      g.addColorStop(1, 'rgba(216,255,138,0)');
      out.fillStyle = g;
      out.fillRect(fx - 7, fy - 7, 14, 14);
    }
    out.restore();
    out.drawImage(layers.grain, 0, 0, w, h);
    if (m) drawLobbyCut(out, { wipe: m.wipe, dissolve: 0, entry: arrival }, w, h, ink, red);
  };
}

const canvas = document.createElement('canvas');
canvas.className = 'panel-poster bridge-scene';
canvas.setAttribute('aria-hidden', 'true');
let active = null;
let draw = null;
let frame = 0;
let start = 0;
let last = 0;
let arrival = null;
let arrivalFresh = false;
let leaving = false;
let leaveStart = 0;
let finishLeave = null;

function motion() {
  return !preference.matches && !document.body.classList.contains('reduced');
}

function endArrival() {
  if (leaving) {
    leaving = false;
    const done = finishLeave;
    finishLeave = null;
    done?.();
  }
  if (!arrival) return;
  arrival = null;
  const panel = active?.querySelector('.panel');
  panel?.classList.remove('poster-arriving');
  panel?.style.removeProperty('--arrival-y');
  panel?.style.removeProperty('--arrival-opacity');
}

function tick(now) {
  if (leaving) {
    const age = now - leaveStart;
    if (age >= exitMs) {
      draw((now - start) / 1000, true, arrival, exitMs);
      leaving = false;
      const done = finishLeave;
      finishLeave = null;
      done?.();
      return;
    }
    draw((now - start) / 1000, true, arrival, age);
    frame = requestAnimationFrame(tick);
    return;
  }
  if (now - last >= 32 || arrival) {
    draw((now - start) / 1000, true, arrival);
    last = now;
    if (arrival && now - start > arrivalMs) {
      endArrival();
      draw((now - start) / 1000, true);
    }
  }
  frame = requestAnimationFrame(tick);
}

function sync() {
  cancelAnimationFrame(frame);
  frame = 0;
  if (!draw || !active || active.hidden || document.hidden) return;
  const moving = motion();
  if (arrival && (!arrivalFresh || !moving)) endArrival();
  arrivalFresh = false;
  start = performance.now();
  last = start;
  draw(0, moving, arrival);
  if (moving) frame = requestAnimationFrame(tick);
}

function prepare() {
  if (!active || active.hidden) return;
  draw = paint(canvas, active, active.querySelector('.panel'));
  if (!draw) return;
  if (!frame) sync();
  else if (!document.hidden) {
    const moving = motion();
    draw(moving ? (performance.now() - start) / 1000 : 0, moving, arrival, leaving ? performance.now() - leaveStart : null);
  }
}

const observer = new ResizeObserver(prepare);
new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
preference.addEventListener('change', sync);
document.addEventListener('visibilitychange', sync);

/** Vuelta al menú: la entrada a la inversa. `cover` es captureCover(cover, true). */
export function playHelpExit(cover) {
  if (!active || active.hidden || !draw || !cover) return Promise.resolve();
  endArrival();
  arrival = cover;
  arrivalFresh = false;
  leaving = true;
  leaveStart = performance.now();
  active.querySelector('.panel').classList.add('poster-arriving');
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(tick);
  return new Promise((resolve) => { finishLeave = resolve; });
}

/** Muestra el fondo del puente en `screen` (o lo retira con null). `cover` anima la entrada. */
export function showHelpScene(screen, cover = null) {
  observer.disconnect();
  cancelAnimationFrame(frame);
  frame = 0;
  endArrival();
  active = screen?.classList.contains('screen-with-bridge') ? screen : null;
  if (active && cover) {
    arrival = cover;
    arrivalFresh = true;
    active.querySelector('.panel').classList.add('poster-arriving');
  }
  if (!active) {
    draw = null;
    canvas.remove();
    return;
  }
  active.prepend(canvas);
  prepare();
  observer.observe(active);
  observer.observe(active.querySelector('.panel'));
}
