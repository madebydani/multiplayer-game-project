/**
 * Réquiem: desenlace exclusivo del Hardcore de Mergo (≈27 s).
 *
 * Mergo se derrumba sobre el borde del abismo, la máscara se rompe y la maldición sale de él
 * como humo. Dentro queda, por unos instantes, la silueta humana de Aldren, el guardián del
 * libro (capucha oscura y bufanda carmesí). Baja hasta el borde, suena la campana del pueblo
 * (el único sonido que, según el libro, le devolvía algo de sí mismo), los supervivientes se
 * acercan y uno pronuncia su nombre, como la mujer del capítulo VI. Esta vez, cuando él
 * extiende la mano, no se extiende la oscuridad: se deshace en luz y solo queda la bufanda.
 * No se cuenta nada de lo que ocurrió en la página quemada (capítulo V).
 *
 * Todo depende de `f.stateT` (el tiempo de la escena), así que anfitrión e invitados ven lo
 * mismo: el anfitrión mueve a todos los supervivientes y cada invitado mueve solo al suyo; los
 * sonidos, la música y las partículas se generan en cada cliente.
 */
import { synth } from '../audio/Sound.js';

const TAU = Math.PI * 2;
const W = 960, H = 720;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const span = (s, a, b) => clamp((s - a) / (b - a), 0, 1);
const rnd = (a, b) => a + Math.random() * (b - a);

export const REQUIEM_END = 27.2; // cuando aparece la tarjeta final
const SKIP_TO = 25.2; // saltar lleva al fundido final
const EDGE_Y = 300;
const ALD = { x: 480, y: 374 }; // donde se arrodilla Aldren, en el borde del abismo
const SCARF_REST = { x: 502, y: 408 };
const CLOAK = '#1a1c23', SCARF = '#b3202e', SCARF_LIT = '#e3493f', SKIN = '#c9b3a1';

// ---------------------------------------------------------------------------- inicio
/** Empieza la escena. `guest`: el invitado se suma tarde (por una instantánea). */
export function requiemStart(f, guest = false) {
  f.rq = {
    start: f.players.map((P) => ({ x: P.x, y: P.y })),
    hands: f.hands.map((h) => ({ x: h.x, y: h.y, lift: h.lift })),
    cues: new Set(),
    pale: 0,
    sub: null,
  };
  f.cam = null;
  f.timeScale = 1;
  f.track = null;
  f.bullets.length = 0;
  f.tels.length = 0;
  f.drops.length = 0;
  f.beams.length = 0;
  f.minions.length = 0;
  f.seals.length = 0;
  f.links.length = 0;
  f.pickups.length = 0;
  for (const P of f.players) {
    P.held = null;
    P.dash = 0;
    P.inv = 0;
    P.ghost = 0;
  }
  // un invitado que llega con la escena empezada no repite los sonidos ya pasados
  if (guest) for (const [k, at] of CUES) if (at < f.stateT - .3) f.rq.cues.add(k);
}

/** Saltar (solo quien ya la vio alguna vez, y en cooperativo solo el anfitrión). */
export function requiemSkip(f) {
  if (!f.rq || !f.rqSkip || !f.isHost || f.stateT >= SKIP_TO) return;
  f.stateT = SKIP_TO;
  for (const [k] of CUES) f.rq.cues.add(k);
  f.parts.length = 0;
}

// ----------------------------------------------------------------------- guion
const CUES = [['fall', 0], ['crack1', 1.1], ['crack2', 2.7], ['break', 4.5], ['wind', 4.8], ['bell', 8.2], ['music', 9.2], ['chime', 18], ['bell2', 21.6]];

/** Estado de Aldren en el instante `s`. */
function aldren(s) {
  const appear = span(s, 5.6, 6.5);
  const fall = smooth(span(s, 6.4, 8.2));
  return {
    on: s >= 5.6 && s < 21.2,
    x: ALD.x + Math.sin(s * 1.3) * 3 * (1 - fall),
    y: lerp(236, ALD.y, fall) + Math.sin(s * 2) * 3 * (1 - fall),
    alpha: appear,
    kneel: 1 - smooth(span(s, 13.4, 14.6)),
    headDown: 1 - .85 * smooth(span(s, 12.6, 13.6)) + .35 * Math.sin(Math.PI * span(s, 16.4, 17.1)),
    reach: smooth(span(s, 14.8, 15.8)) * (1 - smooth(span(s, 16.6, 17.3))),
    strands: s < 6.4 ? appear : 1 - span(s, 9, 14.2),
    dissolve: span(s, 17.2, 20.8),
    scarfOn: s < 19,
  };
}

/** La bufanda: cae desde el cuello entre 19 y 20,6 s y queda en el suelo. */
function scarf(s) {
  const k = span(s, 19, 20.6);
  const e = smooth(k);
  return {
    on: s >= 19,
    x: lerp(ALD.x + 4, SCARF_REST.x, e) + Math.sin(k * 9) * 16 * (1 - k),
    y: lerp(ALD.y - 52, SCARF_REST.y, e * e), // sale de donde la llevaba al cuello
    land: k,
  };
}

/** Dónde acaba cada superviviente: en arco frente a Aldren. */
function formation(f) {
  const alive = f.players.filter((P) => !P.dead).sort((a, b) => a.slot - b.slot);
  const n = alive.length, spots = new Map();
  alive.forEach((P, i) => {
    const o = i - (n - 1) / 2;
    spots.set(P, { x: 480 + o * 84, y: 482 + Math.abs(o) * 18, delay: i * .18 });
  });
  return { alive, spots };
}

// ----------------------------------------------------------------------- actualización
export function requiemUpdate(f, dt, guest) {
  const rq = f.rq;
  if (!rq) return;
  const s = f.stateT, B = f.boss, A = aldren(s);
  // cada momento suena una vez; si llega muy tarde (una pestaña dormida), se omite
  const cue = (k) => {
    const at = CUES.find((c) => c[0] === k)[1];
    if (rq.cues.has(k) || at > s) return false;
    rq.cues.add(k);
    return s - at < .8;
  };
  const few = f.reduced ? .35 : 1;

  // --- Mergo se derrumba sobre el borde
  B.invuln = true;
  B.charge = 0;
  if (!B.gone) {
    B.tired = Math.max(B.tired, ease(s / 3.6));
    B.crack = Math.max(B.crack, Math.min(1, .7 + s / 4));
    B.eyes = s < 2.4 ? 1 : .55 + .45 * Math.sin(s * 23) * Math.sin(s * 7);
    B.sink = Math.min(.3, s * .06);
  }
  if (cue('fall')) {
    fallSound();
    f.flash = Math.max(f.flash, .7);
    if (!f.reduced) f.shake = Math.max(f.shake, 14);
  }
  for (const k of ['crack1', 'crack2']) {
    if (cue(k)) {
      crackSound();
      B.spasm = .7;
      if (!f.reduced) f.shake = Math.max(f.shake, 9);
      for (let i = 0; i < 8 * few; i++) f.parts.push({ x: 480 + rnd(-40, 40), y: f.headY() + rnd(0, 60), vx: rnd(-80, 80), vy: rnd(-60, 40), life: rnd(.8, 1.4), max: 1.4, size: rnd(3, 7), color: '#dbcfac', grav: 300, shard: true, rot: rnd(0, TAU), vr: rnd(-6, 6) });
    }
  }
  // las manos se agarran al borde, arañan y resbalan hacia el abismo
  f.hands.forEach((h, i) => {
    const from = rq.hands[i], side = h.side;
    const grip = smooth(span(s, 0, .7)), slip = smooth(span(s, 3.7, 4.6));
    h.stun = 0;
    h.mode = 'idle';
    h.x = lerp(from.x, 480 + side * (248 - 16 * span(s, 1, 3.6)), grip);
    h.y = lerp(from.y, EDGE_Y + 24, grip) + span(s, 1.2, 3.7) * 12 + slip * 90;
    h.lift = lerp(from.lift, 4, grip);
    h.open = .35 + .2 * Math.sin(s * 3 + i);
    h.scale = 1;
    h.alpha = 1 - slip;
    h.enter = 1;
  });
  if (cue('break')) {
    const hy = f.headY(); // antes de hundir la cabeza: los pedazos salen de donde estaba
    B.gone = true;
    B.sink = 1.25;
    f.flash = 1;
    if (!f.reduced) f.shake = Math.max(f.shake, 22);
    breakSound();
    for (let i = 0; i < 40 * few; i++) {
      const a = rnd(0, TAU), v = rnd(100, 460);
      f.parts.push({ x: 480 + rnd(-40, 40), y: hy + rnd(-10, 80), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: rnd(1.4, 2.6), max: 2.6, size: rnd(6, 15), color: i % 3 ? '#dbcfac' : '#837f6a', grav: 420, shard: true, rot: rnd(0, TAU), vr: rnd(-8, 8) });
    }
    // los ojos se apagan como dos brasas que suben
    for (const side of [-1, 1]) f.parts.push({ x: 480 + side * 23, y: hy + 14, vx: side * 6, vy: -16, life: 1.8, max: 1.8, size: 5, color: '#ff3b3b', glow: true, drag: .4 });
  }
  if (cue('wind')) windSound();
  // la maldición sale como humo negro: primero de la máscara, luego del cuerpo de Aldren
  if (s > 4.5 && s < 7.8 && Math.random() < 34 * few * dt) {
    f.parts.push({ x: 480 + rnd(-60, 60), y: 236 + rnd(-30, 40), vx: rnd(-40, 40), vy: -rnd(20, 70), life: rnd(2, 3.4), max: 3.4, size: rnd(10, 26), color: 'rgba(30,6,20,.45)', drag: .25, wob: rnd(0, TAU) });
    if (Math.random() < .3) f.parts.push({ x: 480 + rnd(-50, 50), y: 236 + rnd(-20, 40), vx: rnd(-20, 20), vy: -rnd(30, 80), life: rnd(1.2, 2.2), max: 2.2, size: rnd(1.5, 3), color: '#ff3b55', glow: true, wob: rnd(0, TAU) });
  }
  if (A.on && A.strands > .05 && A.y > 340 && Math.random() < 8 * few * A.strands * dt) {
    f.parts.push({ x: A.x + rnd(-14, 14), y: A.y - rnd(10, 60), vx: rnd(-8, 8), vy: -rnd(30, 60), life: rnd(1.6, 2.8), max: 2.8, size: rnd(4, 9), color: 'rgba(16,5,12,.65)', drag: .2, wob: rnd(0, TAU) });
  }
  if (cue('bell')) bellSound(.9);
  if (cue('music')) requiemMusic();
  if (cue('chime')) chimes();
  if (cue('bell2')) bellSound(.45);

  // la luna se vuelve pálida a medida que la maldición se va
  rq.pale = smooth(span(s, 7.5, 16));

  // Aldren se deshace en luz de abajo arriba; los caídos, a la vez
  if (A.on && A.dissolve > 0 && A.dissolve < 1) {
    const cut = cutY(A);
    for (let i = 0; i < 3 * few; i++) if (Math.random() < .7) f.parts.push(mote(A.x + rnd(-18, 18), cut + rnd(-3, 3), 'rgba(255,226,182,.95)'));
  }

  // --- los supervivientes
  const { alive, spots } = formation(f);
  const target = { x: A.x, y: A.y - 30 };
  for (const P of f.players) {
    if (guest && P !== f.player) continue;
    const i = f.players.indexOf(P), from = rq.start[i] || { x: P.x, y: P.y };
    P.kick = 0;
    if (P.dead) {
      P.face = Math.atan2(target.y - P.y, target.x - P.x);
      const g = ghostAlpha(s);
      if (g > 0 && s > 17.6 && s < 20.4 && Math.random() < 6 * few * dt) f.parts.push(mote(P.x + rnd(-12, 12), P.y - rnd(0, 50), 'rgba(190,225,255,.9)'));
      continue;
    }
    const spot = spots.get(P);
    const k = smooth(span(s, 8.8 + spot.delay, 12.4 + spot.delay));
    const px = P.x, py = P.y;
    P.x = lerp(from.x, spot.x, k);
    P.y = lerp(from.y, spot.y, k);
    const moving = Math.hypot(P.x - px, P.y - py) / Math.max(dt, 1e-3);
    P.stride = clamp(moving / 90, 0, 1);
    P.phase += dt * 9 * P.stride;
    P.vx = P.vy = 0;
    P.face = s < 5.6 ? Math.atan2(f.headY() - P.y, 480 - P.x) : Math.atan2(target.y - P.y, target.x - P.x);
  }
  // quien está más cerca recibe el gesto: su farolillo se aviva
  const near = nearest(alive, A);
  for (const P of alive) P.light = P === near ? 1 + .7 * A.reach : 1;
  rq.near = near;

  // el nombre, en boca del primero que sigue en pie (como la mujer del capítulo VI)
  const speaker = alive[0];
  rq.sub = s > 11 && s < 13.2 && speaker ? { text: '…Aldren.', color: SLOT_COLORS[speaker.slot] } : null;

  // fin: la tarjeta (el anfitrión decide; los invitados la reciben por red)
  if (!guest && s >= REQUIEM_END) f.showCard(true);
}

const SLOT_COLORS = ['#4fc3f7', '#ffa15c', '#8fe07a', '#ff7a9a'];

function nearest(list, A) {
  let best = null, bd = 1e9;
  for (const P of list) {
    const d = Math.hypot(P.x - A.x, P.y - A.y);
    if (d < bd) [best, bd] = [P, d];
  }
  return best;
}

function mote(x, y, color) {
  return { x, y, vx: rnd(-14, 14), vy: -rnd(36, 90), life: rnd(2.6, 4.6), max: 4.6, size: rnd(1.3, 3), color, glow: true, wob: rnd(0, TAU), drag: .05 };
}

function cutY(A) {
  // altura (en el mundo) por debajo de la cual Aldren ya se ha deshecho
  const top = A.y - lerp(70, 58, A.kneel) * 1.15;
  return lerp(A.y + 6, top - 8, A.dissolve);
}

/** Los caídos aparecen como siluetas pálidas y se van con él. */
export function ghostAlpha(s) {
  return smooth(span(s, 9.5, 11.5)) * (1 - smooth(span(s, 17.6, 20.4)));
}

/** El arma se baja durante toda la escena. */
export const requiemHidesWeapon = (f) => f.state === 'requiem';

// ----------------------------------------------------------------------- cámara
const KEYS = [
  [0, 480, 360, 1], [4.4, 480, 290, 1.17], [5.2, 480, 290, 1.17], [8.2, 480, 392, 1.22],
  [12.4, 480, 432, 1.08], [17.2, 480, 420, 1.16], [20.6, 480, 350, 1.02], [26.5, 498, 410, 1.5],
];
export function requiemCamera(f) {
  if (f.reduced) return null;
  const s = f.stateT;
  let i = 0;
  while (i < KEYS.length - 2 && s > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = smooth(span(s, a[0], b[0]));
  const z = lerp(a[3], b[3], k);
  const x = clamp(lerp(a[1], b[1], k), W / 2 / z, W - W / 2 / z);
  const y = clamp(lerp(a[2], b[2], k), H / 2 / z, H - H / 2 / z);
  return { x, y, z };
}

// ----------------------------------------------------------------------- dibujo
/** Sombras en el suelo (bajo la oscuridad, para que se asienten en el claro). */
export function requiemDrawWorld(c, f) {
  const A = aldren(f.stateT);
  if (!A.on || A.alpha <= 0) return;
  const grounded = clamp((A.y - 330) / 44, 0, 1) * (1 - A.dissolve);
  c.fillStyle = `rgba(0,0,0,${.45 * grounded * A.alpha})`;
  c.beginPath();
  c.ellipse(A.x, A.y + 4, 32, 9, 0, 0, TAU);
  c.fill();
}

/** Luz de la escena, por encima de la oscuridad. */
export function requiemDrawLight(c, f) {
  const s = f.stateT, A = aldren(s), S = scarf(s), rq = f.rq;
  c.save();
  c.globalCompositeOperation = 'lighter';
  // un haz de luna que baja hasta el borde cuando la maldición se va
  const beam = rq.pale * (A.on ? 1 - A.dissolve * .6 : .4) * (1 - span(s, 24, 26));
  if (beam > .01) {
    const g = c.createLinearGradient(0, 90, 0, ALD.y + 40);
    g.addColorStop(0, `rgba(200,214,236,${.1 * beam})`);
    g.addColorStop(1, `rgba(200,214,236,${.025 * beam})`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(450, 90);
    c.lineTo(510, 90);
    c.lineTo(ALD.x + 70, ALD.y + 40);
    c.lineTo(ALD.x - 70, ALD.y + 40);
    c.closePath();
    c.fill();
  }
  if (A.on && A.alpha > 0) {
    // halo detrás de la figura: la silueta oscura se recorta contra él
    const r = 120, a = .3 * A.alpha * (1 - A.dissolve * .6);
    const g = c.createRadialGradient(A.x, A.y - 34, 4, A.x, A.y - 34, r);
    g.addColorStop(0, `rgba(255,222,190,${a})`);
    g.addColorStop(1, 'rgba(255,222,190,0)');
    c.fillStyle = g;
    c.fillRect(A.x - r, A.y - 30 - r, r * 2, r * 2);
    // la luz en la mano tendida
    if (A.reach > .05) {
      const hp = handPos(A, rq.near);
      const g2 = c.createRadialGradient(hp.x, hp.y, 1, hp.x, hp.y, 34);
      g2.addColorStop(0, `rgba(255,236,200,${.55 * A.reach})`);
      g2.addColorStop(1, 'rgba(255,236,200,0)');
      c.fillStyle = g2;
      c.fillRect(hp.x - 34, hp.y - 34, 68, 68);
    }
  }
  // la bufanda, ya en el suelo, conserva un rescoldo carmesí
  if (S.on && S.land > .9) {
    const a = .2 * (1 - span(s, 25.4, 27));
    const g = c.createRadialGradient(S.x, S.y, 2, S.x, S.y, 60);
    g.addColorStop(0, `rgba(230,60,60,${a})`);
    g.addColorStop(1, 'rgba(230,60,60,0)');
    c.fillStyle = g;
    c.fillRect(S.x - 60, S.y - 60, 120, 120);
  }
  c.restore();
  // la figura y la bufanda, por encima de la oscuridad y del halo
  if (A.on && A.alpha > 0) drawAldren(c, A, f.t, f);
  if (S.on) drawScarf(c, S, f.t);
}

/** Bandas de cine, subtítulo, título final y fundido (en coordenadas de pantalla). */
export function requiemOverlay(c, f) {
  const s = f.stateT, rq = f.rq;
  const bar = 64 * ease(s / 1.2);
  c.save();
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, bar);
  c.fillRect(0, H - bar, W, bar);
  if (rq?.sub) {
    const a = clamp(Math.min(s - 11, 13.2 - s) / .35, 0, 1);
    c.globalAlpha = a;
    c.textAlign = 'center';
    c.font = 'italic 600 22px Georgia, "Times New Roman", serif';
    c.fillStyle = rq.sub.color;
    c.fillText(rq.sub.text, 480, H - bar - 26);
    c.globalAlpha = 1;
  }
  // título: sobrio, sin la franja roja de los rótulos del combate
  const tIn = span(s, 21.2, 22.6), tOut = 1 - span(s, 24.6, 25.6);
  if (tIn > 0 && tOut > 0) {
    c.textAlign = 'center';
    c.globalAlpha = tIn * tOut;
    c.fillStyle = '#e9e1cc';
    c.font = '400 54px Georgia, "Times New Roman", serif';
    spaced(c, 'ALDREN', 480, 186, 14);
    c.globalAlpha = smooth(span(s, 21.9, 23)) * tOut;
    c.font = 'italic 400 20px Georgia, "Times New Roman", serif';
    c.fillStyle = '#d7cdb6';
    c.fillText('El guardián descansa.', 480, 224);
    c.globalAlpha = smooth(span(s, 22.8, 23.9)) * tOut * .85;
    c.font = 'italic 400 16px Georgia, "Times New Roman", serif';
    c.fillStyle = '#e08b7f';
    c.fillText('«No siempre fue un monstruo.»', 480, 254);
  }
  c.globalAlpha = 1;
  const fade = smooth(span(s, 25.2, 27));
  if (fade > 0) {
    c.fillStyle = `rgba(0,0,0,${fade})`;
    c.fillRect(0, 0, W, H);
  }
  if (f.rqSkip && f.isHost && s < SKIP_TO) {
    c.textAlign = 'right';
    c.font = '600 13px system-ui, sans-serif';
    c.fillStyle = 'rgba(219,207,172,.5)';
    c.fillText('Enter: saltar', W - 16, H - 22);
  }
  c.restore();
}

function spaced(c, text, x, y, gap) {
  const widths = [...text].map((ch) => c.measureText(ch).width);
  let cx = x - (widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  c.textAlign = 'left';
  [...text].forEach((ch, i) => {
    c.fillText(ch, cx, y);
    cx += widths[i] + gap;
  });
  c.textAlign = 'center';
}

function handPos(A, near) {
  const sc = 1.15, sy = -46 + 13 * A.kneel, sx = 11;
  // hacia quien tiene delante, pero siempre un poco abierto hacia su lado para que se vea el brazo
  let toward = near ? Math.atan2(near.y - 30 - (A.y + sy * sc), near.x - (A.x + sx * sc)) : Math.PI / 2;
  toward = Math.min(toward, 1.05);
  const ang = lerp(1.45, toward, A.reach);
  const len = lerp(26, 44, A.reach) * sc;
  return { x: A.x + sx * sc + Math.cos(ang) * len, y: A.y + (sy + 8) * sc + Math.sin(ang) * len, ang };
}

/** La silueta humana del guardián: capucha, capa y la bufanda carmesí de su familia. */
function drawAldren(c, A, t, f) {
  const sc = 1.15, k = A.kneel, hd = clamp(A.headDown, 0, 1.4);
  const sy = -46 + 13 * k; // hombros
  c.save();
  c.globalAlpha = A.alpha;
  // se deshace de abajo arriba
  if (A.dissolve > 0) {
    const cut = cutY(A);
    c.beginPath();
    c.rect(A.x - 80, A.y - 160, 160, cut - (A.y - 160));
    c.clip();
  }
  c.translate(A.x, A.y);
  c.scale(sc, sc);
  const poly = (color, pts) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  // capa con caída: de pie es alta y estrecha; arrodillado, se derrama por el suelo
  const hem = lerp(19, 25, k), wide = lerp(14, 13, k), bulge = lerp(5, 8, k);
  c.beginPath();
  c.moveTo(-wide, sy + 2);
  c.quadraticCurveTo(-wide - bulge, sy * .45, -hem, -3);
  c.quadraticCurveTo(-hem * .5, 3, 0, 1.5);
  c.quadraticCurveTo(hem * .5, 3, hem, -3);
  c.quadraticCurveTo(wide + bulge, sy * .45, wide, sy + 2);
  c.quadraticCurveTo(0, sy - 5, -wide, sy + 2);
  c.fillStyle = CLOAK;
  c.fill();
  // pliegues
  c.strokeStyle = '#0c0d11';
  c.lineWidth = 1.6;
  for (const [x0, x1] of [[-6, -11], [4, 9], [-1, -2]]) {
    c.beginPath();
    c.moveTo(x0, sy + 8);
    c.quadraticCurveTo((x0 + x1) / 2 + 2, sy * .4, x1, -2);
    c.stroke();
  }
  // luz de luna en el borde izquierdo de la capa
  c.strokeStyle = `rgba(205,218,238,${.5 * f.rq.pale + .25})`;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-wide, sy + 2);
  c.quadraticCurveTo(-wide - bulge, sy * .45, -hem, -3);
  c.stroke();
  // arrodillado, apoya las manos en el suelo (unas manos humanas, ya no garras)
  const rest = k * (1 - A.reach) * (1 - smooth(clamp((1 - k) * 3, 0, 1)));
  if (rest > .05) {
    c.globalAlpha = A.alpha * rest;
    c.fillStyle = SKIN;
    for (const x of [-9, 9]) {
      c.beginPath();
      c.ellipse(x, -2.5, 3.6, 2.4, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = A.alpha;
  }
  // brazo tendido (el otro queda bajo la capa)
  if (A.reach > .01) {
    const hp = handPos(A, f.rq.near);
    const hx = (hp.x - A.x) / sc, hy = (hp.y - A.y) / sc; // en coordenadas de la figura
    c.lineCap = 'round';
    const ex = (11 + hx) / 2 + 3, ey = (sy + 8 + hy) / 2 - 2;
    c.strokeStyle = 'rgba(205,218,238,.55)';
    c.lineWidth = 9.5;
    c.beginPath();
    c.moveTo(11, sy + 8);
    c.quadraticCurveTo(ex, ey, hx, hy);
    c.stroke();
    c.strokeStyle = CLOAK;
    c.lineWidth = 7.5;
    c.stroke();
    c.fillStyle = SKIN;
    c.beginPath();
    c.ellipse(hx, hy, 4.2, 3.4, A.reach * .6, 0, TAU);
    c.fill();
    c.strokeStyle = '#7d6a5c';
    c.lineWidth = 1;
    c.stroke();
  }
  // capucha y rostro en sombra (con un rescoldo cálido: ya no es la calavera)
  // capucha con la punta caída hacia atrás; con la cabeza gacha se inclina hacia delante
  const hx = 4 * hd, hy = sy - 12 + 7 * hd;
  c.save();
  c.translate(hx, hy);
  c.rotate(.28 * hd - .05);
  c.scale(1.12, 1.12);
  c.beginPath();
  c.moveTo(-11, 11);
  c.quadraticCurveTo(-14, -1, -9, -9);
  c.quadraticCurveTo(-4, -17, 4, -15);
  c.quadraticCurveTo(-1, -12, 1, -10); // la punta, doblada
  c.quadraticCurveTo(11, -8, 12, 2);
  c.quadraticCurveTo(13, 9, 10, 12);
  c.closePath();
  c.fillStyle = CLOAK;
  c.fill();
  c.fillStyle = '#05060a';
  c.beginPath();
  c.ellipse(2, 3, 6.4, 7.6, 0, 0, TAU);
  c.fill();
  c.restore();
  const warm = (1 - clamp(hd, 0, 1)) * A.alpha;
  if (warm > .02) {
    const g = c.createRadialGradient(hx + 2, hy + 4, 0, hx + 2, hy + 4, 7);
    g.addColorStop(0, `rgba(255,214,176,${.32 * warm})`);
    g.addColorStop(1, 'rgba(255,214,176,0)');
    c.fillStyle = g;
    c.fillRect(hx - 7, hy - 4, 16, 16);
  }
  c.strokeStyle = `rgba(205,218,238,${.5 * f.rq.pale + .15})`;
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(hx - 13, hy);
  c.quadraticCurveTo(hx - 10, hy - 12, hx - 1, hy - 15);
  c.stroke();
  // la bufanda carmesí, mientras la lleva: envuelve el cuello bajo la capucha (no más ancha
  // que los hombros), anudada a un lado, con una punta que cae sobre el pecho y otra más corta
  if (A.scarfOn) {
    const ny = hy + 10 + 2 * hd, nx = hx * .6; // cuello: justo bajo el borde de la capucha
    const half = 9.5, sag = 2.6 + 1.2 * hd;
    // la vuelta de atrás asoma por encima, más oscura
    c.lineCap = 'round';
    c.strokeStyle = '#7d141d';
    c.lineWidth = 4.5;
    c.beginPath();
    c.moveTo(nx - half + 1, ny - 1);
    c.quadraticCurveTo(nx, ny - 3.5, nx + half - 1, ny - 1.5);
    c.stroke();
    // la vuelta de delante, arqueada
    c.strokeStyle = SCARF;
    c.lineWidth = 5.5;
    c.beginPath();
    c.moveTo(nx - half, ny);
    c.quadraticCurveTo(nx, ny + sag * 2, nx + half, ny - .5);
    c.stroke();
    c.strokeStyle = SCARF_LIT;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(nx - half + 1.5, ny - 1.2);
    c.quadraticCurveTo(nx - 2, ny + sag * 1.4, nx + 3, ny + sag * .9);
    c.stroke();
    // nudo y puntas: una cae sobre el pecho y ondea, la otra es corta
    const kx = nx + half - 2.5, ky = ny + 1;
    const sway = Math.sin(t * 2.3) * 2.2 * (1 - A.dissolve);
    c.lineCap = 'butt';
    for (const [len, w, off, col] of [[11, 4, -2.5, '#8f1a22'], [19, 4.8, 1.5, SCARF]]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(kx + off * .4, ky);
      c.quadraticCurveTo(kx + off + 1.5, ky + len * .5, kx + off + sway, ky + len);
      c.stroke();
    }
    c.strokeStyle = SCARF_LIT;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(kx + .6, ky + 1);
    c.quadraticCurveTo(kx + 3, ky + 10, kx + 1.5 + sway, ky + 18);
    c.stroke();
    // flecos
    c.strokeStyle = '#8a1822';
    c.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      c.beginPath();
      c.moveTo(kx + 1.5 + sway + i * 1.4, ky + 19);
      c.lineTo(kx + 1.5 + sway + i * 1.8, ky + 22);
      c.stroke();
    }
    c.fillStyle = SCARF;
    c.beginPath();
    c.ellipse(kx, ky, 3.4, 2.8, .4, 0, TAU);
    c.fill();
  }
  // la maldición sale de él en hebras negras
  if (A.strands > .02) {
    c.globalAlpha = A.alpha * A.strands * .6;
    c.strokeStyle = '#1b0610';
    c.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const bx = -12 + i * 8, by = sy + 8 + (i % 2) * 10, ph = t * 2.2 + i * 1.7;
      c.beginPath();
      c.moveTo(bx, by);
      c.bezierCurveTo(bx + Math.sin(ph) * 8, by - 16, bx - Math.sin(ph * 1.3) * 9, by - 30, bx + Math.sin(ph * .7) * 6, by - 44 - (i % 2) * 8);
      c.stroke();
    }
  }
  c.restore();
}

function drawScarf(c, S, t) {
  c.save();
  c.translate(S.x, S.y);
  c.lineCap = 'round';
  if (S.land < 1) {
    // cae como un trapo: ondea y gira
    const k = S.land;
    c.rotate(Math.sin(k * 7) * .5 * (1 - k));
    const wave = (u) => Math.sin(u * 5 + t * 7) * 6 * (1 - k * .8);
    c.strokeStyle = SCARF;
    c.lineWidth = 8;
    c.beginPath();
    for (let u = 0; u <= 1; u += .1) c.lineTo(-26 + u * 52, wave(u) + Math.sin(u * Math.PI) * 6 * k);
    c.stroke();
    c.strokeStyle = SCARF_LIT;
    c.lineWidth = 1.6;
    c.stroke();
  } else {
    // en el suelo: la bufanda cae doblada sobre sí misma, con sus flecos
    c.fillStyle = 'rgba(0,0,0,.38)';
    c.beginPath();
    c.ellipse(0, 5, 34, 8, 0, 0, TAU);
    c.fill();
    const band = (pts, w, col, lit) => {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      c.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke();
      c.strokeStyle = lit;
      c.lineWidth = 1.8;
      c.stroke();
    };
    // la parte de abajo, más oscura, y encima el tramo que se dobla
    band([[-30, 4], [-18, -6], [-6, 9], [6, 1]], 9, '#7d141d', '#a8262c');
    band([[2, 2], [14, -9], [24, -6], [30, 4]], 9, SCARF, SCARF_LIT);
    band([[-6, 0], [0, -4], [8, -3], [14, 1]], 8, SCARF, SCARF_LIT);
    c.strokeStyle = '#8a1822';
    c.lineWidth = 1.5;
    for (const [x, y, dir] of [[-30, 4, -1], [30, 4, 1]]) {
      for (let i = -1; i <= 1; i++) {
        c.beginPath();
        c.moveTo(x, y + i * 2.6);
        c.lineTo(x + dir * 6, y + i * 3.2 + 1.5);
        c.stroke();
      }
    }
  }
  c.restore();
}

// ----------------------------------------------------------------------- sonido
function fallSound() {
  synth.noise({ filter: 'lowpass', freq: 600, to: 90, dur: 2.2, vol: .42, attack: .05 });
  synth.tone({ type: 'sawtooth', freq: 64, to: 30, dur: 2.4, vol: .14, attack: .05 });
  synth.tone({ type: 'sawtooth', freq: 96, to: 52, dur: 1.6, vol: .07, attack: .1 });
}
function crackSound() {
  synth.noise({ filter: 'bandpass', freq: 2200, to: 700, dur: .18, vol: .16, q: 3 });
  synth.tone({ freq: 150, to: 60, dur: .3, vol: .14 });
}
function breakSound() {
  synth.noise({ filter: 'highpass', freq: 1800, to: 500, dur: 1.1, vol: .26 });
  synth.tone({ freq: 70, to: 24, dur: 1.8, vol: .4 });
}
function windSound() {
  synth.noise({ filter: 'bandpass', freq: 360, to: 240, dur: 14, vol: .05, q: .6, attack: 2 });
}
/** La campana del pueblo, lejana: parciales inarmónicos y una cola larga. */
function bellSound(v) {
  for (const [ratio, vol, dur] of [[.5, .13, 6], [1, .16, 5.5], [2.76, .06, 3.4], [5.4, .035, 2], [8.93, .02, 1.2]]) {
    synth.note({ type: 'sine', freq: 146.83 * ratio, dur, vol: vol * v, attack: .004, cutoff: 7000 });
  }
  synth.tone({ freq: 60, to: 40, dur: 1.4, vol: .18 * v });
}
function chimes() {
  // destellos agudos mientras se deshace en luz
  const notes = [86, 90, 93, 98, 93, 90, 86, 81];
  notes.forEach((m, i) => synth.note({ type: 'sine', freq: 440 * 2 ** ((m - 69) / 12), dur: 1.6, vol: .018, attack: .005, cutoff: 9000, delay: i * .34 + Math.random() * .05 }));
}

/**
 * Música del desenlace: lenta y desnuda, en re menor, que resuelve en re mayor justo cuando
 * la bufanda toca el suelo (victoria, pero amarga). Celesta, colchón y una línea de chelo.
 */
function requiemMusic() {
  const nf = (m) => 440 * 2 ** ((m - 69) / 12);
  // [inicio relativo (s), acorde, bajo]
  const chords = [
    [0, [62, 65, 69], 38], [2, [58, 62, 65], 34], [4, [57, 60, 65], 41], [6, [55, 60, 64], 36],
    [8, [55, 58, 62], 43], [9.6, [57, 61, 64], 45], [11.4, [62, 66, 69, 74], 38],
  ];
  chords.forEach(([at, notes, bass], i) => {
    const last = i === chords.length - 1, dur = last ? 6.5 : (chords[i + 1][0] - at) + .6;
    for (const m of notes) synth.note({ type: 'triangle', freq: nf(m - 12), dur, vol: last ? .03 : .024, attack: .6, cutoff: 1100, delay: at });
    synth.note({ type: 'sawtooth', freq: nf(bass), dur: dur + .4, vol: .03, attack: .5, cutoff: 420, delay: at, detune: 4 });
  });
  // melodía de celesta: [inicio, nota, duración]
  const melody = [
    [0, 69, 1], [1, 74, 1], [2, 72, .66], [2.66, 70, .66], [3.33, 69, .67], [4, 65, 1], [5, 69, 1],
    [6, 67, 1.4], [7.4, 64, .6], [8, 70, .8], [8.8, 67, .8], [9.6, 69, .9], [10.5, 73, .9], [11.4, 74, 4.2], [13.2, 78, 3.2],
  ];
  for (const [at, m, d] of melody) {
    synth.note({ type: 'sine', freq: nf(m + 12), dur: d * 1.8, vol: .045, attack: .004, cutoff: 8000, delay: at });
    synth.note({ type: 'triangle', freq: nf(m), dur: d * 1.4, vol: .022, attack: .01, cutoff: 3000, delay: at });
  }
}
