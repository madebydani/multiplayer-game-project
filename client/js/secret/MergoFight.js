/**
 * Combate secreto contra Mergo (solo modo normal, un jugador, solo cliente).
 *
 * Totalmente aislado del juego en red: su propio lienzo a pantalla completa, su propio
 * bucle y su propia entrada. Reutiliza solo arte y sonido: la máscara y las astas de la
 * portada (TitleHunter), las manos de los paneles (PanelPoster.palm), el superviviente
 * azul del bosque (Cast, Vega) y el sintetizador de Sound.
 *
 * Jugabilidad: movimiento libre (WASD), disparo en 8 direcciones (flechas) o hacia el
 * ratón (clic mantenido), esquiva con invulnerabilidad (Espacio/Shift) y vida en corazones
 * (medios corazones). Tres fases según la vida de Mergo; cada ataque se avisa antes.
 * Modo Difícil: menos corazones, más vida, todo más rápido y ataques exclusivos
 * (Corona de astas, Ecos y oscuridad en la última fase).
 *
 * Hardcore (se desbloquea venciendo en Difícil; en solitario o cooperativo): cuatro fases,
 * música que se desboca fase a fase, ataques exclusivos (Llanto de sangre, Las fauces, El eclipse,
 * Astas cruzadas, combinaciones de dos ataques y espasmos en la fase final) y una máscara que
 * se desfigura según pierde vida. Todo ataque sigue avisándose antes.
 *
 * Cooperativo (Difícil o Hardcore, 2–4 jugadores): el cliente del anfitrión simula el combate y envía
 * instantáneas; los invitados mueven y disparan en local y mandan su posición y disparos al
 * anfitrión. Las salas viven en server/rooms/MergoCoop.js (solo relevo). Con un jugador el
 * combate funciona exactamente igual que siempre.
 */
import { appSize } from '../ui/Viewport.js';
import { paintTitleHunter } from '../art/TitleHunter.js';
import { palm } from '../art/PanelPoster.js';
import { paintActor, actorLook } from '../art/Cast.js';
import { Sound, synth } from '../audio/Sound.js';
import { Settings } from '../settings.js';
import { MergoProgress } from './MergoProgress.js';
import { Chronicles } from '../chronicles/Chronicles.js';
import { Net } from '../net.js';
import { requiemStart, requiemUpdate, requiemSkip, requiemCamera, requiemDrawWorld, requiemDrawLight, requiemOverlay, ghostAlpha } from './MergoRequiem.js';

const W = 960, H = 720, TAU = Math.PI * 2;
const INK = '#101615', RED = '#e35839', BONE = '#dbcfac';
const HEAD = { x: 480, y: 196, s: 1.1 };
const BOUNDS = { x0: 44, x1: W - 44, y0: 338, y1: H - 34 };
const FONT = "'Impact', 'Haettenschweiler', 'Arial Narrow Bold', sans-serif";

const MODES = {
  // summons: mini Mergos de cada ronda de la Manada (al empezar las fases 2 y 3)
  normal: { hearts: 4, bossHp: 270, handHp: 16, speed: 1, gap: 1.05, heal: true, chase: 165, stun: 6.5, summons: { 2: 14, 3: 18 }, minionHp: 3, minionSpeed: 92 },
  hard: { hearts: 3, bossHp: 380, handHp: 24, speed: 1.22, gap: .6, heal: false, chase: 205, stun: 4.5, summons: { 2: 20, 3: 26 }, minionHp: 4, minionSpeed: 118 },
  // Hardcore: cuatro fases (75 %, 50 %, 25 %) y ataques propios; la vida extra paga la fase IV
  core: { hearts: 3, bossHp: 560, handHp: 30, speed: 1.3, gap: .44, heal: false, chase: 228, stun: 3.8, summons: { 2: 22, 3: 28 }, minionHp: 4, minionSpeed: 132, phases: 4 },
};
/** Dificultad del cooperativo: más vida y más ronda de la Manada cuanto más jugadores. */
function coopCfg(n, core = false) {
  const k = n - 1, h = core ? MODES.core : MODES.hard;
  return {
    ...h,
    bossHp: Math.round(h.bossHp * (1 + .78 * k)),
    handHp: Math.round(h.handHp * (1 + .45 * k)),
    gap: h.gap * (1 - .07 * k),
    summons: { 2: Math.round(h.summons[2] * (1 + .55 * k)), 3: Math.round(h.summons[3] * (1 + .55 * k)) },
  };
}
const PHASES = {
  2: ['II · LA LUNA ROJA', 'Mergo deja de contenerse'],
  3: ['III · LA MÁSCARA SE QUIEBRA', 'Aguanta un poco más'],
};
const PHASES_CORE = {
  2: ['II · LA LUNA ROJA', 'La maldición despierta'],
  3: ['III · LA MÁSCARA SE QUIEBRA', 'Ya no es Mergo quien ataca'],
  4: ['IV · CONSUMIDO', 'No queda nada que contener'],
};
// Parejas de ataques que el Hardcore lanza a la vez (las manos solo si están libres).
const COMBOS = [['ring', 'slam'], ['spiral', 'grab'], ['fan', 'sweep'], ['crown', 'rain'], ['stream', 'slam'], ['weep', 'grab'], ['maw', 'echo'], ['eclipse', 'fan']];
const HAND_PATTERNS = ['slam', 'sweep', 'grab', 'snatch'];
const BULLET_KINDS = ['ember', 'bone', 'curse'];

// Melodía de la última fase: [semicorchea, nota MIDI, duración en semicorcheas] por compás.
const MELODY = [
  [[0, 74, 3], [3, 77, 3], [6, 81, 2], [8, 79, 2], [10, 77, 2], [12, 76, 4]],
  [[0, 74, 3], [3, 77, 3], [6, 82, 4], [10, 81, 2], [12, 79, 4]],
  [[0, 79, 3], [3, 82, 3], [6, 86, 4], [10, 84, 2], [12, 82, 2], [14, 81, 2]],
  [[0, 81, 6], [6, 85, 4], [10, 88, 2], [12, 86, 4]],
];

// Colores y nombres de los cuatro supervivientes del cooperativo (Vega, Bruno, Yara, Lúa).
const SLOT_COLORS = ['#4fc3f7', '#ffa15c', '#8fe07a', '#ff7a9a'];
const q = (v, d = 0) => { const m = 10 ** d; return Math.round(v * m) / m; };
// Efectos de sonido que NO se reenvían a los invitados (cada uno oye los suyos).
const LOCAL_SFX = new Set(['shot', 'dash', 'hurt']);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
// El mismo ritmo de respiración que la portada.
function breath(time) {
  const t = time % 4.9;
  const phase = t < 1.65 ? t / 1.65 : Math.max(0, 1 - (t - 1.65) / 2.45);
  return .5 - .5 * Math.cos(Math.PI * phase);
}

const SFX = {
  shot: () => synth.tone({ type: 'triangle', freq: 760, to: 520, dur: .05, vol: .028 }),
  hit: () => synth.noise({ filter: 'bandpass', freq: 2200, to: 900, dur: .05, vol: .05, q: 2 }),
  hand: () => synth.tone({ type: 'square', freq: 200, to: 120, dur: .06, vol: .03 }),
  spit: () => { synth.noise({ filter: 'lowpass', freq: 900, to: 300, dur: .14, vol: .08 }); synth.tone({ freq: 240, to: 150, dur: .1, vol: .05 }); },
  charge: () => synth.tone({ type: 'sawtooth', freq: 90, to: 190, dur: .45, vol: .035 }),
  slam: () => { synth.tone({ freq: 95, to: 28, dur: .55, vol: .45 }); synth.noise({ filter: 'lowpass', freq: 500, to: 80, dur: .45, vol: .32 }); },
  sweep: () => synth.noise({ filter: 'bandpass', freq: 500, to: 1800, dur: .5, vol: .12, q: .8 }),
  grab: () => { synth.tone({ type: 'square', freq: 140, to: 60, dur: .18, vol: .07 }); synth.noise({ filter: 'bandpass', freq: 1200, dur: .08, vol: .08 }); },
  hurt: () => { synth.tone({ type: 'sawtooth', freq: 420, to: 110, dur: .28, vol: .13 }); synth.noise({ filter: 'lowpass', freq: 1500, to: 200, dur: .25, vol: .12 }); },
  dash: () => synth.noise({ filter: 'bandpass', freq: 700, to: 2600, dur: .13, vol: .06, q: 1.4 }),
  heal: () => [523.25, 659.25, 783.99].forEach((f, i) => synth.tone({ type: 'triangle', freq: f, dur: .18, vol: .08, delay: i * .07 })),
  stun: () => { synth.tone({ type: 'triangle', freq: 330, to: 110, dur: .4, vol: .1 }); synth.noise({ filter: 'highpass', freq: 2500, dur: .2, vol: .05 }); },
  roar: () => {
    synth.noise({ filter: 'lowpass', freq: 700, to: 120, dur: 1.7, vol: .5, attack: .15 });
    synth.tone({ type: 'sawtooth', freq: 72, to: 44, dur: 1.7, vol: .15, attack: .12 });
    synth.tone({ type: 'sawtooth', freq: 108, to: 61, dur: 1.5, vol: .08, attack: .1 });
  },
  shard: () => { synth.tone({ freq: 160, to: 50, dur: .25, vol: .18 }); synth.noise({ filter: 'bandpass', freq: 1600, to: 400, dur: .15, vol: .08 }); },
  beam: () => synth.tone({ type: 'sawtooth', freq: 55, to: 70, dur: 1.8, vol: .07, attack: .2 }),
  wind: () => synth.noise({ filter: 'bandpass', freq: 380, to: 260, dur: 9, vol: .07, q: .6, attack: 1.5 }),
  wake: () => synth.noise({ filter: 'lowpass', freq: 600, to: 300, dur: .5, vol: .06 }),
  whisper: () => {
    synth.noise({ filter: 'bandpass', freq: 2400, to: 900, dur: 1.4, vol: .07, q: 4, attack: .4 });
    synth.note({ type: 'sine', freq: 880, dur: 1.6, vol: .03, attack: .5, cutoff: 3000, detune: 14 });
  },
  pickup: () => [587.33, 739.99, 880, 1174.66].forEach((f, i) => synth.note({ type: 'triangle', freq: f, dur: .6, vol: .07, delay: i * .07, cutoff: 5000 })),
  rumble: () => { synth.noise({ filter: 'lowpass', freq: 140, to: 60, dur: 4.5, vol: .5, attack: 1.2 }); synth.tone({ freq: 44, to: 36, dur: 4.4, vol: .25, attack: 1 }); },
  howl: () => {
    synth.noise({ filter: 'bandpass', freq: 500, to: 1100, dur: 1.2, vol: .22, q: 3, attack: .2 });
    synth.tone({ type: 'sawtooth', freq: 150, to: 240, dur: 1.1, vol: .07, attack: .25 });
  },
  growl: () => synth.noise({ filter: 'lowpass', freq: 420, to: 160, dur: .35, vol: .12 }),
  pop: () => { synth.noise({ filter: 'bandpass', freq: 700, to: 200, dur: .16, vol: .14 }); synth.tone({ freq: 220, to: 70, dur: .14, vol: .09 }); },
  shatter: () => { synth.noise({ filter: 'highpass', freq: 1800, to: 600, dur: .9, vol: .25 }); synth.tone({ freq: 80, to: 25, dur: 1.4, vol: .42 }); },
  win: () => [293.66, 349.23, 440, 587.33].forEach((f, i) => synth.tone({ type: 'triangle', freq: f, dur: 1.8, vol: .08, delay: i * .12, attack: .05 })),
  lose: () => [220, 196, 174.61, 146.83].forEach((f, i) => synth.tone({ type: 'triangle', freq: f, dur: .7, vol: .08, delay: i * .28 })),
};

let active = null;

/**
 * intro: 'awaken' (cinemática completa del despertar, por defecto en normal) o 'short'
 * (Mergo sale del abismo sin más; por defecto en Difícil, que se reintenta a menudo).
 */
export function startMergoFight({ hard = false, core = false, onExit, debug = null, intro = null, coop = null } = {}) {
  if (active) return;
  // coop: { host, meId, roster: [{id, name, slot}] } (solo Difícil/Hardcore y con 2 o más jugadores)
  const mp = coop && hard && coop.roster.length > 1 ? coop : null;
  active = new Fight(hard, onExit, intro || (hard ? 'short' : 'awaken'), mp, hard && core);
  active.debug = debug;
  // Crónicas: haber llegado hasta él (los avisos esperan a que termine el combate)
  if (!debug) Chronicles.unlock('despertar');
}

export function mergoFightActive() {
  return !!active;
}

/** Solo para pruebas y depuración desde la consola. */
export function currentMergoFight() {
  return active;
}

// --------------------------------------------------------------------- escenario
// Dos capas: el abismo del fondo (donde está Mergo) y el claro, que acaba en un borde
// irregular. El claro se pinta encima de Mergo, así que su cuerpo se pierde tras el borde.
const EDGE = 300;
// Tamaño del superviviente en pantalla (el sprite es de 128 px). Antes 88: se redujo un 9 % para
// que el dibujo y la zona de impacto coincidan mejor.
const ACTOR = 80, ACT_SC = ACTOR / 128, ACT_K = ACTOR / 88;
// Zona de impacto del superviviente: una cápsula vertical (de la cabeza a la cadera) relativa a los
// pies. Las balas cuentan con el 70 % de su radio: el margen de tolerancia de los bullet hell,
// para que un roce con el borde del dibujo no duela pero una bala que cruza el cuerpo sí.
const BODY = { top: -24, bot: 5, r: 10 };
const GRACE = .7;
/** Distancia de un punto a la cápsula del cuerpo (0 si está dentro del eje). */
function bodyDist(P, x, y) {
  return Math.hypot(x - P.x, y - clamp(y, P.y + BODY.top, P.y + BODY.bot));
}
// distancia mínima entre dos mini Mergos (su cuerpo mide unos 36 px)
const MINION_GAP = 48;
function paintArena() {
  const abyss = document.createElement('canvas');
  abyss.width = W;
  abyss.height = 360;
  let g = abyss.getContext('2d');
  g.fillStyle = '#020303';
  g.fillRect(0, 0, W, 360);
  // cresta lejana al otro lado del abismo, con pinos diminutos
  g.fillStyle = '#0a1110';
  g.beginPath();
  g.moveTo(0, 90);
  for (let x = 0; x <= W; x += 16) g.lineTo(x, 70 + Math.sin(x * .013) * 12 + rnd(-3, 3));
  g.lineTo(W, 0);
  g.lineTo(0, 0);
  g.closePath();
  g.fillStyle = '#040707';
  g.fill();
  g.fillStyle = '#0b1311';
  for (let x = 4; x < W; x += rnd(9, 18)) {
    const y = 72 + Math.sin(x * .013) * 12, h = rnd(10, 26);
    g.beginPath();
    g.moveTo(x, y - h);
    g.lineTo(x - h * .3, y + 2);
    g.lineTo(x + h * .3, y + 2);
    g.closePath();
    g.fill();
  }
  // paredes de roca que caen hacia la oscuridad
  for (const side of [-1, 1]) {
    g.fillStyle = '#070b0b';
    g.beginPath();
    const x0 = side < 0 ? 0 : W;
    g.moveTo(x0, 80);
    for (let y = 80; y <= 360; y += 20) g.lineTo(x0 - side * (40 + (y - 80) * .45 + rnd(-8, 8)), y);
    g.lineTo(x0, 360);
    g.closePath();
    g.fill();
  }
  // resplandor rojizo desde el fondo del abismo
  const glow = g.createRadialGradient(480, 380, 20, 480, 380, 420);
  glow.addColorStop(0, 'rgba(150,40,24,.45)');
  glow.addColorStop(.5, 'rgba(90,20,14,.18)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, 360);

  const ground = document.createElement('canvas');
  ground.width = W;
  ground.height = H;
  g = ground.getContext('2d');
  const edge = [];
  for (let x = -12; x <= W + 24; x += 22) edge.push([x, EDGE + rnd(-9, 9) + (Math.abs(x - 480) < 260 ? 4 : -4)]);
  const edgePath = () => {
    g.beginPath();
    edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.lineTo(W + 24, H);
    g.lineTo(-12, H);
    g.closePath();
  };
  g.save();
  edgePath();
  g.clip();
  g.fillStyle = '#0b1210';
  g.fillRect(0, 0, W, H);
  let gr = g.createRadialGradient(480, 530, 40, 480, 530, 540);
  gr.addColorStop(0, '#24301f');
  gr.addColorStop(.6, '#152019');
  gr.addColorStop(1, '#0b1210');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  // hierba
  const greens = ['#1d2b20', '#26362a', '#132018', '#2f3d2a', '#34432c'];
  g.lineWidth = 1.3;
  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * W, y = EDGE - 10 + Math.random() * (H - EDGE + 10);
    g.strokeStyle = greens[i % greens.length];
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rnd(-3, 3), y - rnd(3, 9));
    g.stroke();
  }
  // hojas secas
  for (let i = 0; i < 120; i++) {
    g.save();
    g.translate(Math.random() * W, EDGE + Math.random() * (H - EDGE));
    g.rotate(Math.random() * TAU);
    g.fillStyle = ['#3a2a1c', '#4a3322', '#2b2418', '#56402a'][i % 4];
    g.beginPath();
    g.ellipse(0, 0, rnd(3, 6), rnd(1.5, 2.6), 0, 0, TAU);
    g.fill();
    g.restore();
  }
  // sigilo de tiza de la cornamenta, apenas visible
  g.save();
  g.translate(480, 530);
  g.strokeStyle = 'rgba(219,207,172,.07)';
  g.lineWidth = 3;
  for (const r of [176, 150]) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  g.lineWidth = 4;
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.moveTo(sd * 18, 40);
    g.lineTo(sd * 60, -30);
    g.lineTo(sd * 74, -110);
    g.moveTo(sd * 60, -30);
    g.lineTo(sd * 120, -70);
    g.moveTo(sd * 40, 4);
    g.lineTo(sd * 30, -70);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(-40, 20);
  g.lineTo(0, 110);
  g.lineTo(40, 20);
  g.closePath();
  g.stroke();
  g.restore();
  // el borde se ilumina desde abajo con el resplandor del abismo
  gr = g.createLinearGradient(0, EDGE - 12, 0, EDGE + 60);
  gr.addColorStop(0, 'rgba(150,50,30,.35)');
  gr.addColorStop(1, 'rgba(150,50,30,0)');
  g.fillStyle = gr;
  g.fillRect(0, EDGE - 12, W, 72);
  g.restore();
  // labio del borde: tierra oscura, raíces y piedras sueltas
  g.lineJoin = 'round';
  g.beginPath();
  edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = '#050807';
  g.lineWidth = 7;
  g.stroke();
  g.strokeStyle = 'rgba(227,120,80,.35)';
  g.lineWidth = 2;
  g.stroke();
  for (let i = 0; i < 26; i++) {
    const [x, y] = edge[Math.floor(Math.random() * edge.length)];
    g.fillStyle = ['#2c322e', '#3a413c', '#232825'][i % 3];
    g.beginPath();
    g.ellipse(x + rnd(-8, 8), y + rnd(0, 8), rnd(4, 10), rnd(3, 6), rnd(0, 3), 0, TAU);
    g.fill();
  }
  g.strokeStyle = '#1a140e';
  g.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const [x, y] = edge[Math.floor(Math.random() * edge.length)];
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + rnd(-10, 10), y - rnd(8, 16), x + rnd(-14, 14), y - rnd(18, 34));
    g.stroke();
  }
  // círculo de piedras alrededor del claro
  for (let i = 0; i < 22; i++) {
    const a = -0.25 + (i / 21) * (Math.PI + .5);
    const x = 480 + Math.cos(a) * 492, y = 470 + Math.sin(a) * 272;
    if (y < EDGE + 20) continue;
    const w = rnd(26, 40), h = rnd(18, 26);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.beginPath();
    g.ellipse(x + 8, y + 10, w, h, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#3a413c';
    g.beginPath();
    g.ellipse(x, y, w, h, rnd(-.4, .4), 0, TAU);
    g.fill();
    g.fillStyle = '#545b54';
    g.beginPath();
    g.ellipse(x - 4, y - 5, w * .65, h * .55, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(56,86,58,.55)';
    g.beginPath();
    g.ellipse(x + w * .3, y + h * .2, w * .3, h * .25, 0, 0, TAU);
    g.fill();
  }
  return { abyss, ground };
}

// ------------------------------------------------------------------------ combate
class Fight {
  constructor(hard, onExit, introKind, mp = null, core = false) {
    this.hard = hard;
    this.core = hard && core;
    this.introKind = introKind;
    this.mp = mp;
    this.coop = !!mp;
    this.isHost = !mp || !!mp.host;
    this.cfg = mp ? coopCfg(mp.roster.length, this.core) : MODES[this.core ? 'core' : hard ? 'hard' : 'normal'];
    this.phases = this.cfg.phases || 3;
    // en cooperativo el anfitrión anota los sonidos y efectos para reenviarlos a los invitados
    this.evs = [];
    this.sfx = mp && this.isHost
      ? new Proxy(SFX, { get: (t, k) => (...a) => { t[k](...a); if (!LOCAL_SFX.has(k)) this.ev(['s', k]); } })
      : SFX;
    this.unsub = [];
    this.snapSeq = 0;
    this.lastSnap = -1;
    this.onExit = onExit;
    this.reduced = !!Settings.get('reducedMotion');
    this.touch = matchMedia('(pointer: coarse)').matches || !!Settings.get('forceTouch');
    this.alive = true;
    this.paused = false;
    this.keys = {};
    this.mouse = { x: 480, y: 300, down: false };
    this.sticks = { move: null, aim: null };
    this.bg = paintArena();
    this.actor = document.createElement('canvas');
    this.actor.width = this.actor.height = 128;
    this.actx = this.actor.getContext('2d');
    this.minionCache = new Map();
    this.buildDom();
    this.reset();
    if (mp) this.subscribe();
    MergoProgress.begin(hard);
    Sound.setMenuVisible(false);
    document.activeElement?.blur?.();
    this.frameBound = (now) => this.frame(now);
    this.raf = requestAnimationFrame(this.frameBound);
  }

  // ---------------------------------------------------------------- DOM y entrada
  buildDom() {
    const root = document.createElement('div');
    root.className = `mergo-fight${this.hard ? ' hard' : ''}`;
    root.setAttribute('role', 'application');
    root.setAttribute('aria-label', 'Combate contra Mergo');
    root.innerHTML = `
      <canvas class="mf-canvas"></canvas>
      <div class="mf-pause" hidden>
        <h2>PAUSA</h2>
        <p>${this.coop ? 'El combate sigue en marcha: tus compañeros no esperan.' : this.hard ? 'En el Modo Difícil puedes reintentar siempre que quieras.' : 'Si te rindes, tus huidas vuelven a 0/3.'}</p>
        <div class="mf-buttons">
          <button type="button" class="btn btn-primary" data-mf="resume">CONTINUAR</button>
          <button type="button" class="btn btn-ghost" data-mf="quit">${this.coop ? 'SALIR DE LA SALA' : this.hard ? 'SALIR' : 'RENDIRSE'}</button>
        </div>
      </div>
      <div class="mf-card" hidden>
        <p class="mf-kicker"></p>
        <h2></h2>
        <p class="mf-text"></p>
        <div class="mf-buttons"></div>
      </div>`;
    document.body.appendChild(root);
    this.root = root;
    this.canvas = root.querySelector('.mf-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.pauseEl = root.querySelector('.mf-pause');
    this.cardEl = root.querySelector('.mf-card');
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mf]');
      if (!b) return;
      const a = b.dataset.mf;
      if (a === 'resume') this.setPaused(false);
      else if (a === 'quit') {
        if (!this.hard) MergoProgress.lose(false);
        this.close({ left: true });
      } else if (a === 'retry') this.retry();
      else if (a === 'menu') this.close({ left: false });
    });
    this.onKey = (e) => this.key(e);
    this.onResize = () => this.resize();
    // al cambiar de ventana o de pestaña se pausa (y no se quedan teclas pulsadas)
    this.onBlur = () => {
      this.keys = {};
      if (this.coop) return; // en cooperativo el combate no se detiene
      if (!document.hidden && document.hasFocus()) return;
      this.setPaused(true);
    };
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('keyup', this.onKey, true);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    const cv = this.canvas;
    cv.addEventListener('pointerdown', (e) => this.pointer(e, 'down'));
    cv.addEventListener('pointermove', (e) => this.pointer(e, 'move'));
    cv.addEventListener('pointerup', (e) => this.pointer(e, 'up'));
    cv.addEventListener('pointercancel', (e) => this.pointer(e, 'up'));
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(appSize().w * dpr);
    this.canvas.height = Math.round(appSize().h * dpr);
    this.dpr = dpr;
    this.scale = Math.min(this.canvas.width / W, this.canvas.height / H);
    this.ox = (this.canvas.width - W * this.scale) / 2;
    this.oy = (this.canvas.height - H * this.scale) / 2;
  }

  toWorld(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * this.dpr - this.ox) / this.scale,
      y: ((e.clientY - r.top) * this.dpr - this.oy) / this.scale,
    };
  }

  key(e) {
    const codes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'Escape', 'KeyP', 'Enter'];
    if (!codes.includes(e.code) || !this.cardEl.hidden) return;
    e.preventDefault();
    e.stopPropagation();
    const down = e.type === 'keydown';
    if (this.menuOpen && e.code !== 'Escape' && e.code !== 'KeyP') return;
    if (down && !e.repeat) {
      if (this.state === 'requiem') {
        // el desenlace no se pausa; Enter lo salta solo si ya se ha visto antes
        if (e.code === 'Enter') requiemSkip(this);
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') return this.setPaused(!this.paused);
      if (e.code === 'Enter') return this.skipIntro();
      if (e.code === 'Space' || e.code.startsWith('Shift')) this.tryDash();
    }
    this.keys[e.code] = down;
  }

  pointer(e, kind) {
    const p = this.toWorld(e);
    if (e.pointerType !== 'touch') {
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      if (kind === 'down' && e.button === 0) this.mouse.down = true;
      if (kind === 'down' && e.button === 2) this.tryDash();
      if (kind === 'up') this.mouse.down = false;
      return;
    }
    // táctil: mitad izquierda mueve, mitad derecha apunta y dispara; un toque corto a la derecha esquiva
    this.touch = true;
    e.preventDefault();
    const s = this.sticks;
    if (kind === 'down') {
      const which = p.x < W / 2 ? 'move' : 'aim';
      if (!s[which]) s[which] = { id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y, at: performance.now() };
      this.canvas.setPointerCapture?.(e.pointerId);
    }
    for (const which of ['move', 'aim']) {
      const st = s[which];
      if (!st || st.id !== e.pointerId) continue;
      if (kind === 'move') {
        st.x = p.x;
        st.y = p.y;
      }
      if (kind === 'up') {
        if (which === 'aim' && performance.now() - st.at < 200 && Math.hypot(st.x - st.sx, st.y - st.sy) < 14) this.tryDash();
        s[which] = null;
      }
    }
  }

  setPaused(on) {
    if (!['fight', 'transition', 'intro', 'summon'].includes(this.state)) on = false;
    if (this.coop) {
      // cooperativo: el menú se abre pero el combate no se detiene
      this.menuOpen = on;
      this.pauseEl.hidden = !on;
      this.keys = {};
      this.mouse.down = false;
      if (on) setTimeout(() => this.pauseEl.querySelector('.btn-primary')?.focus(), 30);
      return;
    }
    this.paused = on;
    this.pauseEl.hidden = !on;
    this.keys = {};
    this.mouse.down = false;
    if (on) setTimeout(() => this.pauseEl.querySelector('.btn-primary')?.focus(), 30);
    this.lastNow = null;
  }

  close(info = {}) {
    if (!this.alive) return;
    this.alive = false;
    for (const off of this.unsub) off();
    this.unsub = [];
    // el anfitrión avisa de que el combate terminó para que la sala vuelva a la espera
    if (this.coop && this.isHost) Net.send('mergo:finish');
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('keyup', this.onKey, true);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    this.root.classList.add('closing');
    setTimeout(() => this.root.remove(), 380);
    active = null;
    const menu = document.getElementById('screen-menu');
    Sound.setMenuVisible(!!menu && !menu.hidden);
    this.onExit?.(info);
  }

  retry() {
    this.cardEl.hidden = true;
    MergoProgress.begin(this.hard);
    this.reset();
    // cooperativo: todos empiezan de nuevo con los jugadores que sigan en la sala
    if (this.coop) this.ev(['reset', this.mp.roster]);
  }

  // ------------------------------------------------------------------------ estado
  reset() {
    const c = this.cfg;
    this.t = 0;
    this.state = 'intro';
    this.stateT = 0;
    this.timeScale = 1;
    this.fightTime = 0;
    const roster = this.mp ? this.mp.roster : [{ id: 'yo', name: '', slot: 0 }];
    const nP = roster.length;
    this.players = roster.map((r, i) => {
      const x = 480 + (i - (nP - 1) / 2) * (nP > 1 ? 100 : 0);
      return {
        id: r.id, name: r.name, slot: r.slot, x, y: 600, tx: x, ty: 600, vx: 0, vy: 0, hp: c.hearts * 2, max: c.hearts * 2, inv: 0, ghost: 0, dash: 0, dashCd: 0,
        dx: 0, dy: -1, face: -Math.PI / 2, phase: 0, stride: 0, fire: 0, light: 1, kick: 0, down: 0, showoff: 0, dead: false, held: null, tokens: 5, label: 0,
      };
    });
    this.meIdx = this.mp ? Math.max(0, roster.findIndex((r) => r.id === this.mp.meId)) : 0;
    this.player = this.players[this.meIdx];
    this.boss = { hp: c.bossHp, max: c.bossHp, phase: 1, flash: 0, eyes: 0, antler: 1, rise: 0, crack: 0, invuln: true, charge: 0, gone: false, sink: 0, roared: false, tired: 0, decay: 0, spasm: 0, maw: 0 };
    this.mawOpen = false;
    this.spasmWait = 5;
    this.rq = null;
    this.rqSkip = false;
    this.tookDamage = false;
    this.newCore = false;
    this.minions = [];
    this.summoned = new Set();
    this.summon = null;
    this.steamT = 0;
    // cinemática del despertar
    this.cue = new Set();
    this.spirit = null;
    this.sub = null;
    this.weaponFly = 0;
    this.hasWeapon = this.introKind !== 'awaken';
    this.hud = this.introKind === 'awaken' ? 0 : 1;
    this.hands = [-1, 1].map((side) => ({
      side, x: 480 + side * 255, y: 350, lift: 40, rest: { x: 480 + side * 255, y: 350 }, hp: c.handHp, max: c.handHp,
      stun: 0, mode: 'idle', scale: 1, open: 1, vx: 0, tx: 0, ty: 0, alpha: 0, flash: 0, enter: 0,
    }));
    this.bullets = [];
    this.shots = [];
    this.parts = [];
    this.tels = [];
    this.drops = [];
    this.beams = [];
    this.pickups = [];
    this.track = null;
    this.trackWait = 0;
    this.wait = .8;
    this.sideWait = 3;
    this.lastPattern = null;
    this.healed = new Set();
    this.shake = 0;
    this.flash = 0;
    this.hurt = 0;
    this.banner = null;
    this.hint = 0;
    this.mNext = null;
    this.mStep = 0;
    this.lastHitSfx = 0;
    // cooperativo
    this.evs.length = 0;
    this.shotId = 0;
    this.minionId = 0;
    this.myShots = [];
    this.seals = [];
    this.links = [];
    this.lastShotSeen = 0;
    this.sendT = 0;
    this.upT = 0;
    this.sidN = 0;
    this.upShots = [];
    this.upHit = null; // invitado: golpe de bala pendiente de avisar al anfitrión
    this.predHitAt = -9;
    this.goneFx = false;
    this.moon = 0;
    this.dark = 0;
  }

  get banner() { return this._banner; }
  set banner(v) {
    this._banner = v;
    if (v && this.coop && this.isHost) this.ev(['bn', { title: v.title, sub: v.sub, big: v.big ? 1 : 0, y: v.y, dur: v.dur, glitch: v.glitch ? 1 : 0 }]);
  }

  /** Cooperativo (anfitrión): anota un evento para el siguiente envío a los invitados. */
  ev(e) {
    if (!this.coop || !this.isHost || !this.alive) return;
    if (this.evs.length > 160 && e[0] === 'sp') return;
    this.evs.push(e);
  }

  frame(now) {
    if (!this.alive) return;
    const raw = this.lastNow == null ? 0 : Math.min(.05, (now - this.lastNow) / 1000);
    this.lastNow = now;
    if (!this.paused && this.cardEl.hidden) {
      // modo depuración: acelerar el combate (?debug)
      const k = this.debug?.speed || 1;
      for (let i = 0; i < k; i++) this.update(raw * this.timeScale, raw);
    }
    this.render();
    this.raf = requestAnimationFrame(this.frameBound);
  }

  update(dt, raw) {
    // para «Sin margen de error»: cualquier golpe recibido (también como invitado, por la red)
    if (this.player.hp < this.player.max || this.player.dead) this.tookDamage = true;
    if (!this.isHost) return this.guestUpdate(dt, raw);
    this.t += dt;
    this.stateT += raw;
    const B = this.boss;
    if (this.state === 'fight' || this.state === 'transition' || this.state === 'summon') this.fightTime += dt;
    this.updatePlayer(dt);
    this.updateRemotes(dt);
    this.updatePickups(dt);
    this.music();
    switch (this.state) {
      case 'intro': (this.introKind === 'awaken' ? this.updateAwaken() : this.updateIntro()); break;
      case 'fight': this.runPatterns(dt); this.checkPhase(); break;
      case 'transition':
        if (this.stateT > 2.6) {
          if (this.cfg.summons[B.phase] && !this.summoned.has(B.phase)) this.startSummon();
          else {
            this.state = 'fight';
            B.invuln = false;
            this.wait = .5;
          }
        }
        break;
      case 'summon': this.updateSummon(dt); break;
      case 'dying': this.updateDying(); break;
      case 'dead': this.updateDead(); break;
      case 'requiem': requiemUpdate(this, dt, false); break;
    }
    this.easeBoss(dt, false);
    B.flash = Math.max(0, B.flash - dt);
    B.charge = Math.max(0, B.charge - dt);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - raw * 1.6);
    this.hurt = Math.max(0, this.hurt - raw * 2);
    if (this.banner) this.banner.t += raw;
    if (this.hint > 0) this.hint -= raw;
    if (this.state !== 'requiem') this.updateHands(dt);
    this.updateBullets(dt);
    this.updateMinions(dt);
    this.updateShots(dt);
    this.updateHazards(dt);
    this.updateParticles(dt);
    if (this.coop) this.netTick(raw);
  }

  /** La cornamenta crece y la luna sube con cada fase (igual en el anfitrión y en los invitados). */
  easeBoss(dt, guest) {
    const B = this.boss;
    B.antler = lerp(B.antler, [1, 1, 1.14, 1.28, 1.42][B.phase] || 1.28, 1 - Math.exp(-2 * dt));
    const crack = this.core ? [0, 0, .25, .75, 1][B.phase] : B.phase >= 3 ? .55 : 0;
    if (this.state !== 'dying' && !guest) B.crack = lerp(B.crack, crack, 1 - Math.exp(-2 * dt));
    this.moon = lerp(this.moon, B.phase >= 2 ? 1 : 0, 1 - Math.exp(-1.2 * dt));
    // Hardcore: la oscuridad de la fase III se rasga en la IV con la luz roja de la maldición
    const dark = this.state === 'requiem' ? .62 : !this.hard || B.phase < 3 || this.state === 'dying' ? 0 : !this.core ? 1 : B.phase >= 4 ? .42 : .7;
    this.dark = lerp(this.dark, dark, 1 - Math.exp(-1.5 * dt));
    // la máscara se desfigura según pierde vida (se calcula igual en anfitrión e invitados)
    B.decay = lerp(B.decay, this.core && !B.gone ? clamp(1.08 * (1 - B.hp / B.max), 0, 1) : 0, 1 - Math.exp(-1.6 * dt));
    B.spasm = Math.max(0, B.spasm - dt);
    if (!guest) B.maw = lerp(B.maw, this.mawOpen ? 1 : 0, 1 - Math.exp(-7 * dt));
    B.tired = lerp(B.tired, this.state === 'summon' ? 1 : 0, 1 - Math.exp(-2.5 * dt));
  }

  updateIntro() {
    const s = this.stateT, B = this.boss;
    B.rise = ease((s - .4) / 2.2);
    if (s > 2.55 && !B.roared) {
      B.roared = true;
      this.sfx.roar();
      this.shake = this.reduced ? 0 : 16;
      this.flash = .5;
      this.banner = this.core
        ? { title: 'MERGO', sub: this.coop ? 'La maldición lo ha devorado. No os separéis' : 'La maldición lo ha devorado', t: 0, big: true, glitch: true, dur: 2.6 }
        : { title: 'MERGO', sub: this.coop ? 'Ya no espera: caza. Y esta vez sois varios' : this.hard ? 'Ya no espera: caza' : 'Lo que aguarda tras la última hoguera', t: 0, big: true };
    }
    B.eyes = ease((s - 2.5) / .3);
    for (const h of this.hands) {
      h.enter = ease((s - 2.8) / .7);
      h.alpha = h.enter;
    }
    if (s > 3.8) {
      this.state = 'fight';
      this.stateT = 0;
      B.invuln = false;
      this.hint = 9;
    }
  }

  // -------------------------------------------------- cinemática del despertar
  // Tras escapar del tercer mapa: el superviviente despierta en el claro, una figura
  // espectral le entrega el Trabuco de ánimas (por eso puede disparar) y Mergo sale del abismo.
  updateAwaken() {
    const s = this.stateT, B = this.boss, P = this.player;
    const cue = (k, at) => s >= at && !this.cue.has(k) && this.cue.add(k);
    // el superviviente: tumbado, se levanta y mira a su alrededor
    P.down = 1 - ease((s - 1.9) / .9);
    if (s < 2.8) P.face = Math.PI / 2;
    else if (s < 4.3) P.face = -Math.PI / 2 + Math.sin((s - 2.8) * 3.4) * (1.1 - (s - 2.8) * .5);
    else if (s < 7.7) P.face = -Math.PI / 2;
    else if (s < 10) P.face = Math.PI / 2;
    else P.face = -Math.PI / 2;
    P.stride = 0;
    P.showoff = s >= 7.3 && s < 10.2 ? Math.min(1, (s - 7.3) / .45, (10.2 - s) / .45) : 0;
    // la figura espectral
    const fa = s < 4 ? 0 : s < 5.2 ? ease((s - 4) / 1.2) : s < 9.8 ? 1 : 1 - ease((s - 9.8) / 1.1);
    this.spirit = fa > 0 ? { x: 480, y: P.y - 150, a: fa, give: clamp((s - 6) / .6, 0, 1) } : null;
    this.weaponFly = s >= 6.6 && s < 7.7 ? ease((s - 6.6) / 1.1) : 0;
    this.hasWeapon = s >= 7.7;
    // subtítulos
    this.sub = s > 2.5 && s < 4.4 ? { who: 'you', text: '¿…Dónde estoy?' }
      : s > 5 && s < 6.9 ? { who: 'spirit', text: 'Nadie escapa de él. Tampoco tú.' }
      : s > 7 && s < 7.75 ? { who: 'spirit', text: 'Tómalo.' }
      : s > 10 && s < 11.4 ? { who: 'spirit', text: 'Arde con las almas de los que atrapó. Apunta a la máscara.' }
      : null;
    // manos y cabeza de Mergo
    const e = ease((s - 11.8) / 1.5);
    for (const h of this.hands) {
      h.enter = 1;
      if (s < 15.6) {
        h.mode = 'intro';
        h.alpha = s > 11.6 ? 1 : 0;
        h.x = h.rest.x + h.side * 20;
        h.y = lerp(EDGE + 230, EDGE + 6, e) + Math.sin(s * 9 + h.side) * (s > 13 ? 2 : 0);
        h.lift = 0;
      }
    }
    B.rise = ease((s - 13.1) / 2.5);
    B.eyes = ease((s - 15.4) / .3);
    // efectos y sonidos en su momento
    if (cue('wind', 0)) this.sfx.wind();
    if (cue('wake', 2)) this.sfx.wake();
    if (cue('whisper', 4)) {
      this.sfx.whisper();
      for (let i = 0; i < (this.reduced ? 14 : 40); i++) {
        const a = rnd(0, TAU), r = rnd(120, 260), tx = 480, ty = P.y - 170;
        this.parts.push({ x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r, vx: -Math.cos(a) * r / 1.1, vy: -Math.sin(a) * r / 1.1, life: 1.1, max: 1.1, size: rnd(1.5, 3.2), color: '#aee8ff', glow: true });
      }
    }
    if (cue('give', 6.5)) this.sfx.charge();
    if (cue('pick', 7.7)) {
      this.sfx.pickup();
      this.flash = .3;
      this.burst(P.x, P.y - 60, 30, '#8fdcff', 260);
      this.banner = { title: 'TRABUCO DE ÁNIMAS', sub: 'Dispara el fuego de los que Mergo atrapó', t: 0, dur: 2.3, y: 190 };
    }
    if (cue('vanish', 9.8)) {
      this.sfx.whisper();
      for (let i = 0; i < (this.reduced ? 16 : 50); i++) this.parts.push({ x: 480 + rnd(-30, 30), y: P.y - 150 + rnd(-70, 60), vx: rnd(-30, 30), vy: -rnd(40, 140), life: rnd(.8, 1.8), max: 1.8, size: rnd(1.5, 3.5), color: '#aee8ff', glow: true });
    }
    if (cue('rumble', 11.2)) this.sfx.rumble();
    if (s > 11.2 && s < 15.5 && !this.reduced) this.shake = Math.max(this.shake, 2 + (s - 11.2) * 1.4);
    if (cue('grip', 13.2)) {
      this.sfx.slam();
      for (const h of this.hands) this.burst(h.x, EDGE + 6, 14, '#6b6a58', 160);
    }
    if (cue('roar', 15.5)) {
      B.roared = true;
      this.sfx.roar();
      this.shake = this.reduced ? 0 : 24;
      this.flash = .55;
      this.banner = { title: 'CREÍAS QUE HABÍAS ESCAPADO', sub: '', t: 0, big: true, glitch: true, dur: 2.6 };
      for (const h of this.hands) h.mode = 'return';
    }
    this.hud = clamp((s - 15.6) / .6, 0, 1);
    if (s > 17.6) {
      this.state = 'fight';
      this.stateT = 0;
      this.sub = null;
      this.spirit = null;
      this.hasWeapon = true;
      P.down = 0;
      P.showoff = 0;
      B.invuln = false;
      this.hud = 1;
      this.hint = 9;
    }
  }

  /** Enter salta la cinemática (hasta justo antes del rugido) o la presentación corta. */
  skipIntro() {
    if (this.state !== 'intro' || this.paused || this.coop) return;
    if (this.introKind === 'awaken') {
      if (this.stateT >= 15.4) return;
      for (const k of ['wind', 'wake', 'whisper', 'give', 'pick', 'vanish', 'rumble', 'grip']) this.cue.add(k);
      this.stateT = 15.4;
      this.banner = null;
      this.parts.length = 0;
    } else this.stateT = Math.max(this.stateT, 2.5);
  }

  /** Posición y ángulo del trabuco en las manos: sigue la puntería, cabecea al andar y retrocede al disparar. */
  heldPos(P) {
    const f = Math.cos(P.face), sn = Math.sin(P.face), kick = (P.kick || 0) * 5;
    const bob = Math.sin(P.phase * 2) * P.stride * 1.2;
    return { x: P.x + f * (11 * ACT_K - kick), y: P.y + 1 + sn * (8 * ACT_K - kick * .8) + bob, ang: P.face };
  }

  /** Brazos del superviviente sobre el sprite (128×128, centro 64,64; ACT_SC px de pantalla por px de sprite). */
  paintArms(P, hp, up) {
    const g = this.actx, look = P.look ||= actorLook('forest', P.slot, false), SC = ACT_SC;
    const f = Math.cos(P.face), sn = Math.sin(P.face);
    const bob = Math.cos(P.phase * 2) * P.stride * 1.7 + Math.sin(P.phase) * (1 - P.stride) * 1.3;
    const ox = 64 + f * P.stride * 4, oy = 64 + bob;
    const toSprite = (x, y) => [(x - P.x) / SC + 64, (y - (P.y - 8 * ACT_K)) / SC + 64];
    const stroke = (color, w, ...pts) => {
      g.beginPath();
      pts.forEach(([x, y]) => g.lineTo(x, y));
      g.strokeStyle = color;
      g.lineWidth = w;
      g.stroke();
    };
    g.save();
    g.lineJoin = g.lineCap = 'round';
    if (up) g.globalCompositeOperation = 'destination-over'; // de espaldas: los brazos quedan tras el cuerpo
    const sides = f > 0 ? [1, -1] : [-1, 1];
    for (const side of sides) {
      const shoulder = [ox + side * 17 * sn, oy + 4 - side * 15 * f * .5];
      let hand, elbow;
      if (P.showoff > 0) {
        const k = P.showoff, rest = [ox + side * 23, oy + 15], top = [64 + side * (side < 0 ? 12 : 14), 64 - 62];
        hand = [lerp(rest[0], top[0], k), lerp(rest[1], top[1], k)];
        elbow = [64 + side * lerp(24, 27, k), lerp(oy + 6, 64 - 34, k)];
      } else {
        // la mano de atrás sujeta la culata y la de delante, bajo el cañón
        const rear = side === sides[0];
        const wp = toSprite(hp.x + f * (rear ? -5 : 8), hp.y + sn * (rear ? -5 : 8) * .8);
        hand = wp;
        elbow = [(shoulder[0] + hand[0]) / 2 + side * 4, (shoulder[1] + hand[1]) / 2 + 5];
      }
      stroke(look.ink, 13, shoulder, elbow, hand);
      stroke(look.coat, 8, shoulder, elbow, hand);
      g.beginPath();
      g.ellipse(elbow[0], elbow[1], 6, 5, 0, 0, TAU);
      g.fillStyle = look.trim;
      g.fill();
      g.beginPath();
      g.ellipse(hand[0], hand[1], 6, 6, 0, 0, TAU);
      g.fillStyle = look.skin;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = look.ink;
      g.stroke();
    }
    g.restore();
  }

  /** El arma: trabuco de madera oscura con boca de latón y una cámara de cristal con fuego azul. */
  drawWeapon(c, x, y, ang, k) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.scale(k, k);
    c.lineJoin = 'round';
    // culata
    c.fillStyle = '#3a2418';
    c.beginPath();
    c.moveTo(-20, -2);
    c.lineTo(-6, -4);
    c.lineTo(-4, 4);
    c.lineTo(-18, 7);
    c.closePath();
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.stroke();
    // cañón acampanado de latón
    c.fillStyle = '#b08a3e';
    c.beginPath();
    c.moveTo(2, -3);
    c.lineTo(20, -4);
    c.lineTo(25, -7);
    c.lineTo(25, 7);
    c.lineTo(20, 4);
    c.lineTo(2, 3);
    c.closePath();
    c.fill();
    c.stroke();
    // anilla de hueso tallado
    c.fillStyle = BONE;
    c.fillRect(11, -4.5, 3.5, 9);
    // cámara con fuego de ánimas
    const g = c.createRadialGradient(-1, 0, 1, -1, 0, 9);
    g.addColorStop(0, '#e6fbff');
    g.addColorStop(.4, '#6fd0ff');
    g.addColorStop(1, 'rgba(60,140,220,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(-1, 0, 9 + Math.sin(this.t * 9) * .8, 0, TAU);
    c.fill();
    c.strokeStyle = '#1d3340';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(-1, 0, 4.8, 0, TAU);
    c.stroke();
    c.restore();
  }

  /** La figura espectral que entrega el arma: capucha vacía, dos luces por ojos y jirones. */
  drawSpirit(c) {
    const S = this.spirit;
    if (!S) return;
    const t = this.t, x = S.x, y = S.y + Math.sin(t * 1.6) * 5;
    c.save();
    c.globalAlpha = S.a;
    // halo
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, y, 10, x, y, 150);
    g.addColorStop(0, 'rgba(120,200,255,.32)');
    g.addColorStop(1, 'rgba(120,200,255,0)');
    c.fillStyle = g;
    c.fillRect(x - 150, y - 150, 300, 300);
    c.globalCompositeOperation = 'source-over';
    // túnica con jirones que ondean
    c.fillStyle = 'rgba(170,215,235,.42)';
    c.beginPath();
    c.moveTo(x, y - 78);
    c.quadraticCurveTo(x + 34, y - 70, x + 30, y - 30);
    c.lineTo(x + 44, y + 50);
    for (let i = 0; i <= 8; i++) {
      const px = x + 44 - i * 11, py = y + 50 + (i % 2 ? 14 : 0) + Math.sin(t * 4 + i) * 5;
      c.lineTo(px, py);
    }
    c.lineTo(x - 30, y - 30);
    c.quadraticCurveTo(x - 34, y - 70, x, y - 78);
    c.fill();
    c.strokeStyle = 'rgba(220,245,255,.6)';
    c.lineWidth = 1.5;
    c.stroke();
    // capucha y rostro vacío
    c.fillStyle = 'rgba(8,16,22,.85)';
    c.beginPath();
    c.ellipse(x, y - 46, 15, 19, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#e6fbff';
    for (const sd of [-1, 1]) {
      c.beginPath();
      c.ellipse(x + sd * 6, y - 48, 2.4, 1.6 + Math.max(0, Math.sin(t * 2.2)) * .6, 0, 0, TAU);
      c.fill();
    }
    // brazos que ofrecen el arma
    c.strokeStyle = 'rgba(190,230,245,.55)';
    c.lineWidth = 7;
    c.lineCap = 'round';
    for (const sd of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + sd * 22, y - 22);
      c.quadraticCurveTo(x + sd * 30, y + 6, x + sd * 12, y + 18 + S.give * 10);
      c.stroke();
    }
    c.restore();
    // el arma en sus manos y su vuelo hasta el superviviente
    if (!this.hasWeapon) {
      const P = this.player, f = this.weaponFly;
      const wx = lerp(x, P.x, f), wy = lerp(y + 24 + S.give * 10, P.y - 52, f) - Math.sin(f * Math.PI) * 60;
      c.save();
      c.globalAlpha = Math.min(1, S.a * 1.4);
      c.globalCompositeOperation = 'lighter';
      const gg = c.createRadialGradient(wx, wy, 2, wx, wy, 40);
      gg.addColorStop(0, 'rgba(140,220,255,.5)');
      gg.addColorStop(1, 'rgba(140,220,255,0)');
      c.fillStyle = gg;
      c.fillRect(wx - 40, wy - 40, 80, 80);
      c.restore();
      c.save();
      c.globalAlpha = Math.min(1, S.a * 1.4);
      this.drawWeapon(c, wx, wy, f * TAU, 1.5);
      c.restore();
    }
  }

  drawSubtitle(c) {
    if (!this.sub) return;
    const spirit = this.sub.who === 'spirit';
    c.save();
    c.textAlign = 'center';
    c.font = `${spirit ? 'italic ' : ''}600 20px system-ui, sans-serif`;
    const w = c.measureText(this.sub.text).width + 40;
    c.fillStyle = 'rgba(4,7,6,.7)';
    c.fillRect(480 - w / 2, H - 82, w, 36);
    c.fillStyle = spirit ? '#bfeaff' : '#4fc3f7';
    c.fillText(this.sub.text, 480, H - 58);
    c.restore();
    if (this.state === 'intro' && this.introKind === 'awaken' && this.stateT < 15.4) {
      c.save();
      c.textAlign = 'right';
      c.font = '600 13px system-ui, sans-serif';
      c.fillStyle = 'rgba(219,207,172,.55)';
      c.fillText('Enter: saltar', W - 16, H - 14);
      c.restore();
    }
  }

  /** Título con interferencias: «Creías que habías escapado». */
  drawGlitchBanner(c, bn, dur) {
    const a = clamp(bn.t / .12, 0, 1) * clamp((dur - bn.t) / .5, 0, 1);
    const j = this.reduced ? 0 : 1;
    c.save();
    c.globalAlpha = a;
    c.textAlign = 'center';
    c.font = `58px ${FONT}`;
    const y = 400;
    c.fillStyle = 'rgba(4,6,6,.75)';
    c.fillRect(0, y - 58, W, 84);
    for (let k = 0; k < 3; k++) {
      const dx = j * rnd(-6, 6), dy = j * rnd(-2, 2);
      c.fillStyle = ['rgba(80,220,255,.6)', 'rgba(227,88,57,.75)', BONE][k];
      c.fillText(bn.title, 480 + (k === 2 ? 0 : dx), y + (k === 2 ? 0 : dy));
    }
    // cortes horizontales
    if (j && Math.random() < .5) {
      const sy = y - 50 + Math.random() * 70;
      c.fillStyle = 'rgba(227,88,57,.5)';
      c.fillRect(0, sy, W, 2);
    }
    c.restore();
  }

  checkPhase() {
    const B = this.boss;
    if (B.hp <= 0) return this.bossDown();
    let n = 1;
    for (const cut of this.phases === 4 ? [.75, .5, .25] : [2 / 3, 1 / 3]) if (B.hp <= B.max * cut) n++;
    if (n <= B.phase) return;
    B.phase = n;
    this.state = 'transition';
    this.stateT = 0;
    B.invuln = true;
    this.track = null;
    this.clearHazards();
    for (const h of this.hands) if (h.stun <= 0) this.setHand(h, 'return');
    this.sfx.roar();
    this.flash = .7;
    this.shake = this.reduced ? 0 : 18;
    const [title, sub] = (this.core ? PHASES_CORE : PHASES)[n];
    this.banner = this.core && n === 4 ? { title, sub, t: 0, big: true, glitch: true, dur: 2.8 } : { title, sub, t: 0 };
    this.burst(480, this.headY() + 40, 40, RED, 320);
    this.mawOpen = false;
    if (this.core) {
      this.burst(480, this.headY() + 40, this.reduced ? 10 : 30, '#ff2d4d', 380);
      B.spasm = .9;
      // fase IV: un corazón por superviviente antes del tramo final (duro, pero justo)
      if (n === 4) {
        const alive = this.players.filter((p) => !p.dead);
        alive.forEach((p, i) => this.pickups.push({ x: 480 + (i - (alive.length - 1) / 2) * 90, y: 560, t: -6 }));
      }
    }
  }

  clearHazards() {
    for (const b of this.bullets) this.spark(b.x, b.y, 2, b.kind === 'bone' ? BONE : '#ff8a50', 60);
    this.bullets.length = 0;
    this.tels.length = 0;
    this.drops.length = 0;
    this.beams.length = 0;
    this.links.length = 0;
    this.seals.length = 0;
    for (const h of this.hands) this.release(h);
  }

  bossDown() {
    const B = this.boss;
    B.hp = 0;
    B.invuln = true;
    this.state = 'dying';
    this.stateT = 0;
    this.timeScale = .25;
    this.track = null;
    this.clearHazards();
    this.clearMinions();
    const before = MergoProgress.get();
    this.won = MergoProgress.win(this.hard, Math.round(this.fightTime), this.core);
    this.newCore = this.hard && !before.core;
    if (this.core) {
      // Hardcore: el desenlace de Aldren (se puede saltar si ya se había vencido antes en Hardcore)
      this.rqSkip = before.bestCore != null;
      this.state = 'requiem';
      this.stateT = 0;
      this.timeScale = 1;
      requiemStart(this);
      return;
    }
    this.sfx.roar();
  }

  updateDying() {
    const s = this.stateT, B = this.boss;
    B.crack = Math.min(1, .55 + s / 1.3);
    if (!this.reduced) this.shake = Math.max(this.shake, 4 + s * 6);
    if (s > 1.3 && !B.gone) {
      B.gone = true;
      this.timeScale = 1;
      this.shatterFx();
    }
    if (B.gone) {
      B.sink += .016;
      for (const h of this.hands) {
        h.alpha = Math.max(0, h.alpha - .02);
        h.lift = Math.max(0, h.lift - 2);
      }
    }
    if (s > 4.2) this.showCard(true);
  }

  /** El estallido de la máscara al caer Mergo (los invitados lo repiten al ver que ya no está). */
  shatterFx() {
    this.flash = 1;
    this.shake = this.reduced ? 0 : 28;
    SFX.shatter();
    const hy = this.headY();
    for (let i = 0; i < (this.reduced ? 18 : 46); i++) {
      const a = rnd(0, TAU), v = rnd(120, 520);
      this.parts.push({ x: 480 + rnd(-40, 40), y: hy + rnd(-10, 80), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: rnd(1.2, 2.4), max: 2.4, size: rnd(6, 16), color: i % 3 ? BONE : '#837f6a', grav: 420, shard: true, rot: rnd(0, TAU), vr: rnd(-8, 8) });
    }
    this.spark(480, hy + 40, this.reduced ? 20 : 60, '#ffb35c', 460);
    setTimeout(() => this.alive && SFX.win(), 900);
  }

  updateDead() {
    const s = this.stateT;
    for (const P of this.players) P.light = Math.max(0, 1 - s / 2);
    if (s > 2.8) this.showCard(false);
  }

  /** Crónicas al vencer (no cuentan los combates lanzados desde el panel de depuración). */
  chronicle() {
    const P = this.player, get = [];
    get.push('cazador');
    if (this.core) get.push('descanso');
    else if (this.hard) get.push('desafio');
    if (this.coop) get.push('unidos');
    if (!this.tookDamage && !P.dead) get.push('sinmargen');
    if (!P.dead && P.hp === 1) get.push('aliento');
    for (const id of get) Chronicles.unlock(id);
  }

  kickerText(normal) {
    const name = this.core ? 'Hardcore' : 'Modo Difícil';
    return this.coop ? `${name} · Cooperativo` : this.hard ? name : normal;
  }

  showCard(won) {
    if (!this.cardEl.hidden) return;
    this.state = won ? 'won' : 'lost';
    if (won && !this.debug) this.chronicle();
    if (this.coop && this.isHost) {
      this.ev(['end', won ? 1 : 0, Math.round(this.fightTime), this.boss.hp, this.boss.max]);
      // con la tarjeta en pantalla ya no hay más envíos: se repite el estado final por si se perdió
      for (const ms of [500, 1500]) setTimeout(() => this.alive && !this.cardEl.hidden && Net.send('mergo:down', this.snapshot()), ms);
    }
    const time = Math.round(this.fightTime);
    const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    const kicker = this.cardEl.querySelector('.mf-kicker');
    const title = this.cardEl.querySelector('h2');
    const text = this.cardEl.querySelector('.mf-text');
    const buttons = this.cardEl.querySelector('.mf-buttons');
    this.cardEl.className = `mf-card ${won ? 'won' : 'lost'}`;
    if (won) {
      kicker.textContent = this.kickerText('La hoguera vuelve a arder');
      title.textContent = this.core ? 'EL GUARDIÁN DESCANSA' : 'MERGO HA CAÍDO';
      const best = this.core ? this.won?.bestCore : this.won?.bestHard;
      text.textContent = this.hard
        ? `Tiempo: ${fmt(time)}${best != null ? ` · Mejor: ${fmt(best)}` : ''}${this.newCore ? '. Has desbloqueado el HARDCORE.' : ''}`
        : `Tiempo: ${fmt(time)}. Has desbloqueado el MODO DIFÍCIL en el menú principal.`;
    } else {
      kicker.textContent = this.kickerText('Mergo sigue esperando');
      title.textContent = this.coop ? 'LOS FAROLES SE APAGAN' : 'EL FAROL SE APAGA';
      const left = Math.max(1, Math.round((this.boss.hp / this.boss.max) * 100));
      text.textContent = this.hard
        ? `A Mergo le quedaba un ${left} % de vida.`
        : `A Mergo le quedaba un ${left} % de vida. Tus huidas vuelven a 0/3: escapa de nuevo de los tres mapas.`;
    }
    const canRetry = this.hard && this.isHost;
    buttons.innerHTML = (canRetry ? '<button type="button" class="btn btn-primary" data-mf="retry">REINTENTAR</button>' : '')
      + `<button type="button" class="btn ${canRetry ? 'btn-ghost' : 'btn-primary'}" data-mf="menu">${this.coop ? 'VOLVER A LA SALA' : 'VOLVER AL MENÚ'}</button>`;
    if (this.coop && !this.isHost) text.textContent += ' El anfitrión puede reintentar el combate.';
    this.cardEl.hidden = false;
    setTimeout(() => this.cardEl.querySelector('.btn-primary')?.focus(), 60);
  }

  // ------------------------------------------------------------------------ jugador
  updatePlayer(dt) {
    const P = this.player, k = this.keys;
    P.inv = Math.max(0, P.inv - dt);
    P.ghost = Math.max(0, P.ghost - dt);
    P.dashCd = Math.max(0, P.dashCd - dt);
    P.dash = Math.max(0, P.dash - dt);
    P.kick = Math.max(0, (P.kick || 0) - dt * 9);
    const canAct = this.state !== 'dead' && this.state !== 'won' && this.state !== 'lost' && this.state !== 'requiem' && !(this.state === 'intro' && this.introKind === 'awaken') && !P.dead && !P.held;
    let mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    let my = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0);
    const ms = this.sticks.move;
    if (ms) {
      const dx = ms.x - ms.sx, dy = ms.y - ms.sy, l = Math.hypot(dx, dy);
      if (l > 8) {
        mx += dx / Math.max(l, 50);
        my += dy / Math.max(l, 50);
      }
    }
    const ml = Math.hypot(mx, my);
    if (ml > 1) {
      mx /= ml;
      my /= ml;
    }
    if (!canAct) mx = my = 0;
    if (ml > .1) {
      P.dx = mx;
      P.dy = my;
    }
    let speed = 235;
    let vx = mx * speed, vy = my * speed;
    if (P.dash > 0) {
      const dl = Math.hypot(P.dx, P.dy) || 1;
      vx = (P.dx / dl) * 760;
      vy = (P.dy / dl) * 760;
      if (Math.random() < .7) this.parts.push({ x: P.x + rnd(-8, 8), y: P.y + rnd(-14, 6), vx: 0, vy: 0, life: .3, max: .3, size: 10, color: 'rgba(79,195,247,.5)' });
    }
    P.vx = vx;
    P.vy = vy;
    P.x = clamp(P.x + vx * dt, BOUNDS.x0, BOUNDS.x1);
    P.y = clamp(P.y + vy * dt, BOUNDS.y0, BOUNDS.y1);
    const moving = Math.hypot(vx, vy) > 10;
    P.stride = lerp(P.stride, moving ? 1 : 0, 1 - Math.exp(-10 * dt));
    if (moving) P.phase += dt * 11;
    // apuntar: flechas, ratón o stick derecho
    let ax = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0);
    let ay = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0);
    let aim = null;
    if (ax || ay) aim = Math.atan2(ay, ax);
    else if (this.mouse.down) aim = Math.atan2(this.mouse.y - (P.y - 10), this.mouse.x - P.x);
    else if (this.sticks.aim) {
      const st = this.sticks.aim, dx = st.x - st.sx, dy = st.y - st.sy;
      // sin arrastrar, apunta a Mergo (más fácil en pantallas táctiles)
      aim = Math.hypot(dx, dy) > 12 ? Math.atan2(dy, dx) : Math.atan2(this.headY() + 30 - P.y, 480 - P.x);
    }
    if (aim !== null) P.face = aim;
    else if (moving) P.face = Math.atan2(vy, vx);
    P.fire -= dt;
    const firing = aim !== null && canAct && this.state !== 'intro';
    if (firing && P.fire <= 0) {
      P.fire = .19;
      // los disparos salen de la boca del Trabuco de ánimas
      const ox = P.x + Math.cos(aim) * 26, oy = P.y - 4 + Math.sin(aim) * 26;
      const shot = { x: ox, y: oy, vx: Math.cos(aim) * 620 + P.vx * .2, vy: Math.sin(aim) * 620 + P.vy * .2, life: 1.6, o: P.slot };
      if (this.isHost) shot.id = ++this.shotId;
      if (this.isHost) this.shots.push(shot);
      else {
        // invitado: el disparo se ve al instante (predicción) y el anfitrión decide los impactos
        shot.sid = ++this.sidN;
        shot.age = 0;
        this.myShots.push(shot);
        this.upShots.push([shot.sid, q(ox), q(oy), q(shot.vx), q(shot.vy)]);
      }
      P.kick = 1;
      this.spark(ox, oy, 3, '#aee8ff', 130);
      this.sfx.shot();
    }
  }

  /** Corazones del suelo: los recoge quien los toque (solo anfitrión y un jugador). */
  updatePickups(dt) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const h = this.pickups[i];
      h.t += dt;
      const P = this.players.find((p) => !p.dead && !p.held && p.hp < p.max && dist(h, p) < 30);
      if (P && this.state !== 'dead' && this.state !== 'won' && this.state !== 'lost') {
        P.hp = Math.min(P.max, P.hp + 2);
        this.sfx.heal();
        this.burst(h.x, h.y, 16, '#ff6b6b', 140);
        this.pickups.splice(i, 1);
      } else if (h.t > 14) this.pickups.splice(i, 1);
    }
  }

  tryDash() {
    const P = this.player;
    if (P.dead || P.held) return;
    if (P.dashCd > 0 || !['fight', 'transition', 'intro', 'summon'].includes(this.state) || this.paused || this.menuOpen) return;
    P.dash = .17;
    P.ghost = .34;
    P.dashCd = .85;
    this.sfx.dash();
  }

  hit(n, P = this.player) {
    if (this.debug?.god && P === this.player) return;
    if ((this.state !== 'fight' && this.state !== 'summon') || P.dead || P.inv > 0 || P.ghost > 0) return;
    P.hp -= n;
    P.inv = 1.35;
    const mine = P === this.player;
    if (mine) {
      this.hurt = 1;
      SFX.hurt();
    }
    this.shake = this.reduced ? 0 : Math.max(this.shake, mine ? 10 : 5);
    this.burst(P.x, P.y - 10, 14, '#4fc3f7', 180);
    this.ev(['hit', P.slot]);
    if (P.hp <= 0) this.downP(P);
  }

  /** Un jugador cae: en cooperativo mira el combate; solo se pierde cuando caen todos. */
  downP(P) {
    P.hp = 0;
    P.dead = true;
    if (P.held) this.release(P.held);
    this.ev(['down', P.slot]);
    this.burst(P.x, P.y - 10, 26, SLOT_COLORS[P.slot] || '#4fc3f7', 240);
    if (this.players.every((p) => p.dead) && this.state !== 'dead' && this.state !== 'dying') {
      this.state = 'dead';
      this.stateT = 0;
      this.timeScale = .35;
      this.track = null;
      MergoProgress.lose(this.hard);
      this.sfx.lose();
    }
  }

  /** Cooperativo: la mano suelta al jugador que sujetaba. */
  release(h) {
    if (h.hold) h.hold.held = null;
    h.hold = null;
  }

  /** Jugador vivo elegido al azar (si se indica `not`, se evita repetirlo cuando hay alternativa). */
  pickT(not = null) {
    const a = this.players.filter((p) => !p.dead);
    if (!a.length) return this.player;
    const b = not ? a.filter((p) => p !== not) : a;
    const l = b.length ? b : a;
    return l[Math.floor(Math.random() * l.length)];
  }

  nearest(x, y) {
    let best = null, bd = Infinity;
    for (const p of this.players) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = p; }
    }
    return best || this.player;
  }

  /** Golpea (n corazones) a todos los jugadores vivos dentro del radio. */
  hitAround(x, y, r, n = 2) {
    for (const p of this.players) if (!p.dead && Math.hypot(p.x - x, p.y - y) < r) this.hit(n, p);
  }

  // -------------------------------------------------------------------- patrones
  runPatterns(dt) {
    if (!this.track) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.track = this.pick();
        this.trackWait = 0;
      }
    }
    if (this.track) {
      this.trackWait -= dt;
      let guard = 0;
      while (this.track && this.trackWait <= 0 && guard++ < 20) {
        const r = this.track.next();
        if (r.done) {
          this.track = null;
          this.mawOpen = false;
          const k = [1, 1, .85, .72, .6][this.boss.phase] || .72;
          this.wait = this.cfg.gap * k;
        } else this.trackWait += r.value || 0;
      }
    }
    // última fase: además, tríos de huesos de vez en cuando
    if (this.boss.phase >= 3) {
      this.sideWait -= dt;
      if (this.sideWait <= 0) {
        const o = this.mouth(), a = this.aim(o, this.pickT());
        if (this.core) {
          // Hardcore: abanico de maldición; en la fase IV, también desde los ojos
          this.sideWait = this.boss.phase >= 4 ? 1.7 : 2.1;
          for (const d of [-.3, -.15, 0, .15, .3]) this.shoot(o.x, o.y, a + d, 170, 'curse', 8);
          if (this.boss.phase >= 4) for (const e of this.eyes()) this.shoot(e.x, e.y, this.aim(e, this.pickT()), 210, 'ember', 6);
        } else {
          this.sideWait = this.hard ? 2.4 : 3.8;
          for (const d of [-.14, 0, .14]) this.shoot(o.x, o.y, a + d, 185, 'bone');
        }
        this.sfx.spit();
      }
    }
    // Hardcore, fase IV: espasmos. La máscara se sacude y escupe un anillo con huecos
    if (this.core && this.boss.phase >= 4) {
      this.spasmWait -= dt;
      if (this.spasmWait <= 0) {
        this.spasmWait = rnd(6, 7.5);
        this.track ||= this.spasm();
      }
    }
  }

  * spasm() {
    const B = this.boss;
    B.spasm = 1;
    this.charge(.7);
    this.sfx.growl();
    yield .7;
    const o = this.mouth(), n = 26, off = rnd(0, TAU);
    const gaps = this.players.filter((p) => !p.dead).map((p) => this.aim(o, p) + rnd(-.25, .25));
    for (let i = 0; i < n; i++) {
      const ang = off + (i / n) * TAU;
      if (gaps.some((g) => Math.abs(angDiff(ang, g)) < .3)) continue;
      this.shoot(o.x, o.y, ang, 150, 'curse', 9);
    }
    this.sfx.roar();
    this.shake = this.reduced ? 0 : Math.max(this.shake, 10);
    yield .5;
  }

  pick() {
    const phase = this.boss.phase;
    let pool = (this.core ? {
      1: ['fan', 'slam', 'ring', 'weep'],
      2: ['spiral', 'sweep', 'grab', 'slam', 'fan', 'weep', 'maw', 'combo'],
      3: ['rain', 'stream', 'spiral', 'slam', 'grab', 'sweep', 'eclipse', 'crossfire', 'maw', 'combo', 'combo'],
      4: ['combo', 'combo', 'combo', 'eclipse', 'crossfire', 'maw', 'weep', 'stream', 'rain'],
    } : { 1: ['fan', 'slam', 'ring'], 2: ['spiral', 'sweep', 'grab', 'slam', 'fan'], 3: ['rain', 'stream', 'spiral', 'slam', 'grab', 'sweep'] })[phase].slice();
    if (this.hard && phase >= 2) pool.push('crown');
    if (this.hard && phase >= 3) pool.push('echo', 'crown');
    // ataques exclusivos del cooperativo: obligan a coordinarse
    if (this.coop && this.alive_n() > 1) {
      if (phase >= 2) pool.push('snatch', 'chain');
      if (phase >= 3) pool.push('howl');
    }
    if (!this.freeHand()) pool = pool.filter((p) => !['slam', 'sweep', 'grab'].includes(p));
    if (pool.length > 1) pool = pool.filter((p) => p !== this.lastPattern || p === 'combo');
    const name = pool[Math.floor(Math.random() * pool.length)];
    this.lastPattern = name;
    return this[name]();
  }

  // ------------------------------------------------------- ataques del Hardcore
  /** Ejecuta varios ataques a la vez, cada uno con su propio ritmo. */
  * parallel(...gens) {
    const run = gens.map((g) => ({ g, w: 0, done: false }));
    for (;;) {
      for (const r of run) {
        let guard = 0;
        while (!r.done && r.w <= 0 && guard++ < 20) {
          const x = r.g.next();
          if (x.done) r.done = true;
          else r.w += x.value || 0;
        }
      }
      const live = run.filter((r) => !r.done);
      if (!live.length) return;
      const step = Math.max(.02, Math.min(...live.map((r) => r.w)));
      for (const r of live) r.w -= step;
      yield step;
    }
  }

  /** Dos ataques a la vez (en la fase IV casi siempre). */
  * combo() {
    const free = !!this.freeHand();
    const list = COMBOS.filter((pair) => free || !pair.some((p) => HAND_PATTERNS.includes(p)));
    const [a, b] = list[Math.floor(Math.random() * list.length)];
    this.boss.spasm = Math.max(this.boss.spasm, .35);
    this.lastCombo = `${a}+${b}`;
    yield* this.parallel(this[a](), this[b]());
  }

  /** Llanto de sangre: los ojos lloran chorros de maldición que se curvan y gotas que revientan. */
  * weep() {
    this.charge(.55);
    yield .55;
    const dur = this.boss.phase >= 3 ? 3 : 2.4;
    let i = 0;
    for (let t = 0; t < dur; t += .13, i++) {
      this.eyes().forEach((e, j) => {
        const side = j ? 1 : -1;
        const ang = Math.PI / 2 + side * (.25 + .75 * (.5 + .5 * Math.sin(t * 2.6 + j * Math.PI)));
        this.shoot(e.x, e.y + 8, ang, 150, 'curse', 7, -side * .55);
      });
      if (i % 6 === 0) {
        const P = this.pickT();
        this.drop(clamp(P.x + rnd(-30, 30), BOUNDS.x0, BOUNDS.x1), clamp(P.y + rnd(-20, 20), BOUNDS.y0, BOUNDS.y1), 44, .95, 'blood');
      }
      if (i % 3 === 0) this.sfx.spit();
      yield .13;
    }
  }

  /** Las fauces: la mandíbula se abre y vomita muros de maldición con un hueco que serpentea. */
  * maw() {
    this.mawOpen = true;
    this.sfx.charge();
    const rows = this.boss.phase >= 4 ? 13 : 11;
    const width = 150 + (this.coop ? 18 * (this.alive_n() - 1) : 0), half = width / 2;
    let gx = clamp(this.pickT().x, BOUNDS.x0 + half + 40, BOUNDS.x1 - half - 40);
    const dir = gx < 480 ? 1 : -1, g0 = gx;
    this.tel({ kind: 'gap', x: gx, r: half, dur: 1.1 });
    yield 1.1;
    this.sfx.roar();
    for (let row = 0; row < rows; row++) {
      gx = clamp(g0 + dir * Math.sin(row * .34) * 160, BOUNDS.x0 + half, BOUNDS.x1 - half);
      for (let x = 30; x < W - 20; x += 46) {
        if (Math.abs(x - gx) < half) continue;
        this.bullets.push({ x, y: BOUNDS.y0 - 16, vx: 0, vy: 160 * this.cfg.speed, r: 10, kind: 'curse', life: 6, t: 0 });
      }
      if (row % 2 === 0) this.sfx.spit();
      yield .32;
    }
    this.mawOpen = false;
    yield .4;
  }

  /** El eclipse: runas en el borde del claro que disparan hacia el centro, con huecos. */
  * eclipse() {
    this.charge(.4);
    for (let k = 0; k < 2; k++) {
      const n = 24, off = rnd(0, TAU) + k * (Math.PI / n);
      const cx = 480, cy = 520;
      const gaps = this.players.filter((p) => !p.dead).map((p) => Math.atan2(p.y - cy, (p.x - cx) * (215 / 470)) + rnd(-.25, .25)); // hueco del lado de cada jugador
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * TAU;
        if (gaps.some((g) => Math.abs(angDiff(a, g)) < .32)) continue;
        this.drop(clamp(cx + Math.cos(a) * 470, 24, W - 24), clamp(cy + Math.sin(a) * 215, BOUNDS.y0 - 10, H - 20), 20, 1, 'rune');
      }
      this.sfx.howl();
      yield 1.5;
    }
    yield .6;
  }

  /** Astas cruzadas: dos rayos barren hacia el centro y luego se abren mientras escupe por el pasillo. */
  * crossfire() {
    const inward = .44, t1 = 2.1, start = 1.05;
    this.beams.push({ ang: Math.PI / 2 - start, rot: inward, t: 0, warn: .9, dur: t1 });
    this.beams.push({ ang: Math.PI / 2 + start, rot: -inward, t: 0, warn: .9, dur: t1 });
    this.sfx.charge();
    yield .9;
    this.sfx.beam();
    yield t1;
    const end = start - inward * t1;
    this.beams.push({ ang: Math.PI / 2 - end, rot: -inward * .9, t: 0, warn: .25, dur: 1.9 });
    this.beams.push({ ang: Math.PI / 2 + end, rot: inward * .9, t: 0, warn: .25, dur: 1.9 });
    yield .25;
    for (let k = 0; k < 4; k++) {
      const o = this.mouth();
      for (const d of [-.08, .08]) this.shoot(o.x, o.y, Math.PI / 2 + d + rnd(-.04, .04), 210, 'curse', 8);
      this.sfx.spit();
      yield .42;
    }
  }

  * fan() {
    const n = this.hard ? 4 : 3;
    for (let k = 0; k < n; k++) {
      this.charge(.45);
      yield .45;
      const o = this.mouth(), a = this.aim(o, this.pickT()), cnt = this.hard ? 7 : 5;
      for (let i = 0; i < cnt; i++) this.shoot(o.x, o.y, a + (i - (cnt - 1) / 2) * .17, 175);
      this.sfx.spit();
      yield this.hard ? .3 : .5;
    }
  }

  * ring() {
    for (let k = 0; k < (this.hard ? 3 : 2); k++) {
      this.charge(.6);
      yield .6;
      // un hueco hacia cada jugador vivo (en solitario, uno solo, como siempre)
      const o = this.mouth(), n = this.hard ? 28 : 22, off = (k * Math.PI) / n;
      const gaps = this.coop ? this.players.filter((p) => !p.dead).map((p) => this.aim(o, p) + rnd(-.3, .3)) : [this.aim(o) + rnd(-.7, .7)];
      for (let i = 0; i < n; i++) {
        const ang = off + (i / n) * TAU;
        if (gaps.some((g) => Math.abs(angDiff(ang, g)) < (this.hard ? .26 : .36))) continue;
        this.shoot(o.x, o.y, ang, 140, 'bone');
      }
      this.sfx.spit();
      yield .85;
    }
  }

  * spiral() {
    this.charge(.5);
    yield .5;
    const arms = this.hard ? 3 : 2, dur = this.hard ? 3.8 : 3, dir = Math.random() < .5 ? 1 : -1;
    let rot = rnd(0, TAU), i = 0;
    for (let t = 0; t < dur; t += .12, i++) {
      const o = this.mouth();
      for (let a = 0; a < arms; a++) this.shoot(o.x, o.y, rot + (a * TAU) / arms, 135);
      if (this.hard) this.shoot(o.x, o.y, -rot * 1.3, 120, 'bone');
      rot += dir * .24;
      if (i % 3 === 0) this.sfx.spit();
      yield .12;
    }
  }

  * slam() {
    const n = this.hard ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const h = this.freeHand(i);
      if (!h) {
        yield .3;
        continue;
      }
      yield* this.handSlam(h);
      yield this.hard ? .12 : .3;
    }
  }

  * handSlam(h) {
    const track = this.hard ? .8 : 1.05;
    this.setHand(h, 'track');
    this.tel({ kind: 'circle', follow: h, r: 74, dur: track + .32 });
    yield track;
    if (h.stun > 0) return;
    this.setHand(h, 'raise');
    yield .32;
    if (h.stun > 0) return;
    this.setHand(h, 'slam');
    yield .09;
    const ring = this.hard ? 12 : this.boss.phase >= 2 ? 8 : 0;
    this.impact(h.x, h.y, 74, ring);
    this.setHand(h, 'down');
    yield .45;
    this.setHand(h, 'return');
  }

  * sweep() {
    const passes = this.hard ? 3 : 2;
    for (let k = 0; k < passes; k++) {
      const h = this.freeHand(k);
      if (!h) {
        yield .3;
        continue;
      }
      const lane = clamp(this.pickT().y + rnd(-30, 30), BOUNDS.y0 + 40, BOUNDS.y1 - 30), left = h.side < 0;
      const warn = this.hard ? .85 : 1.15;
      this.setHand(h, 'move');
      h.tx = left ? -40 : W + 40;
      h.ty = lane;
      this.tel({ kind: 'band', y: lane, h: 112, dur: warn });
      this.sfx.charge();
      yield warn;
      if (h.stun > 0) continue;
      this.setHand(h, 'sweep');
      h.vx = (left ? 1 : -1) * (this.hard ? 1150 : 880);
      this.sfx.sweep();
      yield (W + 80) / Math.abs(h.vx);
      this.setHand(h, 'return');
      yield .35;
    }
  }

  * grab() {
    const h = this.freeHand();
    if (!h) return;
    const dur = this.hard ? 1.7 : 2.2;
    this.setHand(h, 'chase');
    this.tel({ kind: 'circle', follow: h, r: 62, dur: dur + .3 });
    yield dur;
    if (h.stun > 0) return;
    this.setHand(h, 'close');
    yield .3;
    if (h.stun > 0) return;
    this.sfx.grab();
    this.hitAround(h.x, h.y, 62);
    this.burst(h.x, h.y, 12, '#6b6a58', 120);
    this.setHand(h, 'down');
    yield .5;
    this.setHand(h, 'return');
  }

  * rain() {
    const waves = this.hard ? 5 : 4;
    for (let w = 0; w < waves; w++) {
      const n = (this.hard ? 5 : 4) + (this.coop ? this.players.length - 1 : 0);
      // la primera gota cae sobre un jugador; en cooperativo, una por cada jugador vivo
      const marks = this.coop ? this.players.filter((p) => !p.dead) : [this.player];
      for (let i = 0; i < n; i++) {
        const P = marks[i] || null;
        const x = P ? P.x : rnd(BOUNDS.x0, BOUNDS.x1);
        const y = P ? P.y : rnd(BOUNDS.y0 + 20, BOUNDS.y1);
        this.drop(clamp(x, BOUNDS.x0, BOUNDS.x1), clamp(y, BOUNDS.y0, BOUNDS.y1), 46, this.hard ? .85 : 1.05, 'shard');
      }
      yield this.hard ? .55 : .75;
    }
    yield .6;
  }

  * stream() {
    this.charge(.6);
    yield .6;
    // cada ojo persigue a un jugador distinto (en solitario, los dos al mismo)
    const T0 = this.pickT(), T1 = this.coop ? this.pickT(T0) : T0;
    const aims = [{ x: T0.x, y: T0.y }, { x: T1.x, y: T1.y }], dur = this.hard ? 2.8 : 2.2;
    let i = 0;
    for (let t = 0; t < dur; t += .1, i++) {
      const k = this.hard ? .16 : .1;
      const eyes = this.eyes();
      eyes.forEach((e, j) => {
        let P = j ? T1 : T0;
        if (P.dead) P = this.pickT();
        const aim = aims[j];
        aim.x += (P.x - aim.x) * k;
        aim.y += (P.y - aim.y) * k;
        this.shoot(e.x, e.y, Math.atan2(aim.y - e.y, aim.x - e.x), 250, 'ember', 6);
      });
      if (i % 2 === 0) this.sfx.spit();
      yield .1;
    }
  }

  // Difícil: rayos que salen de la máscara como una corona de astas y giran despacio
  * crown() {
    const n = this.boss.phase >= 3 ? 5 : 4, base = rnd(-.3, .3), dir = Math.random() < .5 ? 1 : -1;
    for (let i = 0; i < n; i++) this.beams.push({ ang: Math.PI / 2 + base + (i - (n - 1) / 2) * .42, rot: dir * .3, t: 0, warn: .95, dur: 2.4 });
    this.sfx.charge();
    yield .95;
    this.sfx.beam();
    yield 1.9;
  }

  // Difícil: manos espectrales que golpean donde estás y donde vas a estar
  * echo() {
    for (let k = 0; k < 3; k++) {
      for (const P of this.players) {
        if (P.dead) continue;
        this.drop(P.x, P.y, 70, .8, 'echo');
        this.drop(clamp(P.x + P.vx * .75, BOUNDS.x0, BOUNDS.x1), clamp(P.y + P.vy * .75, BOUNDS.y0, BOUNDS.y1), 70, .95, 'echo');
      }
      yield .9;
    }
  }

  // ------------------------------------------------------------ red (cooperativo)
  subscribe() {
    const on = (ev, fn) => this.unsub.push(Net.on(ev, fn));
    if (this.isHost) {
      on('mergo:up', ({ from, d }) => this.onUp(from, d));
      on('mergo:gone', ({ id }) => this.onGone(id));
    } else {
      on('mergo:down', (d) => this.onDown(d));
      on('mergo:closed', () => this.close({ left: false, reason: 'host' }));
    }
  }

  /** Anfitrión: llega la posición y los disparos de un invitado. */
  onUp(from, d) {
    const P = this.players.find((p) => p.id === from);
    if (!P || P === this.player || !d) return;
    const a = d.p;
    if (Array.isArray(a) && a.length >= 10 && a.every(Number.isFinite)) {
      P.tx = clamp(a[0], BOUNDS.x0, BOUNDS.x1);
      P.ty = clamp(a[1], BOUNDS.y0, BOUNDS.y1);
      [, , P.face, P.phase, P.stride, P.dash, P.ghost, P.vx, P.vy, P.kick] = a;
    }
    // los invitados recientes deciden ellos los golpes de bala (lo que ven es lo que les golpea)
    P.selfHit = d.v === 2;
    if (P.selfHit && Array.isArray(d.h) && d.h.length >= 3 && d.h.every(Number.isFinite)) this.onRemoteHit(P, d.h[1], d.h[2]);
    if (Array.isArray(d.s) && !P.dead) {
      for (const sh of d.s.slice(0, 6)) {
        if (!Array.isArray(sh) || sh.length < 5 || !sh.every(Number.isFinite)) continue;
        const sp = Math.hypot(sh[3], sh[4]);
        // límite de cadencia (unos 7 disparos por segundo con ráfagas cortas) contra trampas y lag
        if (sp < 300 || sp > 900 || P.tokens < 1) continue;
        P.tokens--;
        this.shots.push({ id: ++this.shotId, x: clamp(sh[1], -20, W + 20), y: clamp(sh[2], -20, H + 20), vx: sh[3], vy: sh[4], life: 1.6, o: P.slot, sid: sh[0] });
      }
    }
  }

  /**
   * Anfitrión: un invitado avisa de que una bala le ha dado EN SU PANTALLA. Se acepta aunque el
   * anfitrión (con retardo) lo viera esquivando o invulnerable, porque lo que cuenta es lo que ve él.
   * Límites contra abusos: como mucho un golpe cada 0,6 s y debe haber una bala cerca de donde dice.
   */
  onRemoteHit(P, bx, by) {
    const now = performance.now() / 1000;
    if (P.dead || this.state !== 'fight' || now - (P.remoteHitAt || -9) < .6) return;
    let bi = -1, bd = 220;
    this.bullets.forEach((b, i) => { const d = Math.hypot(b.x - bx, b.y - by); if (d < bd) { bd = d; bi = i; } });
    if (bi < 0) return;
    P.remoteHitAt = now;
    const b = this.bullets[bi];
    this.spark(b.x, b.y, 6, '#ff8a50', 120);
    this.bullets.splice(bi, 1);
    P.inv = 0;
    P.ghost = 0;
    this.hit(1, P);
  }

  /** Anfitrión: un invitado se ha ido de la sala; cuenta como caído. */
  onGone(id) {
    const P = this.players.find((p) => p.id === id);
    this.mp.roster = this.mp.roster.filter((r) => r.id !== id);
    if (!P || P.dead) return;
    P.gone = true;
    this.downP(P);
  }

  /** Anfitrión: los jugadores remotos (su posición la mandan ellos) */
  updateRemotes(dt) {
    const k = 1 - Math.exp(-40 * dt); // más ágil que 22: menos retardo extra sobre el de la red
    for (const P of this.players) {
      if (P === this.player) continue;
      P.inv = Math.max(0, P.inv - dt);
      P.kick = Math.max(0, P.kick - dt * 9);
      P.tokens = Math.min(5, P.tokens + dt * 7);
      if (P.dead) continue;
      P.x += (P.tx - P.x) * k;
      P.y += (P.ty - P.y) * k;
    }
  }

  /** Anfitrión: envía la instantánea a ~30 Hz con los eventos acumulados. */
  netTick(raw) {
    this.sendT += raw;
    if (this.sendT < .032) return;
    this.sendT = 0;
    Net.send('mergo:down', this.snapshot());
  }

  snapshot() {
    const B = this.boss;
    return {
      n: ++this.snapSeq,
      st: this.state, sT: q(this.stateT, 2), ts: this.timeScale, ft: q(this.fightTime, 1),
      sh: q(this.shake, 1), fl: q(this.flash, 2),
      B: [B.hp, B.max, B.phase, q(B.flash, 2), q(B.eyes, 2), q(B.rise, 3), q(B.crack, 2), B.invuln ? 1 : 0, B.gone ? 1 : 0, q(B.sink, 3), q(B.tired, 2), q(B.charge, 2), B.roared ? 1 : 0, q(B.spasm, 2), q(B.maw, 2)],
      H: this.hands.map((h) => [q(h.x), q(h.y), q(h.lift), q(h.scale, 2), q(h.open, 2), q(h.alpha, 2), h.mode, h.hp, q(h.stun, 1), q(h.flash, 2), q(h.enter, 2), h.hold ? this.players.indexOf(h.hold) : -1]),
      bl: this.bullets.map((b) => [q(b.x), q(b.y), q(b.vx), q(b.vy), b.r, Math.max(0, BULLET_KINDS.indexOf(b.kind)), q(b.t, 2), q(b.curve || 0, 2)]),
      sd: this.shots.map((a) => [a.id, q(a.x), q(a.y), q(a.vx), q(a.vy), a.o, a.sid || 0]),
      mi: this.minions.map((m) => [m.id, q(m.x), q(m.y), q(m.face, 2), q(m.phase, 1), q(m.flash, 2), q(m.climb, 2)]),
      te: this.tels.map((t) => [t.kind, q(t.x || 0), q(t.y || 0), t.r || 0, t.h || 0, q(t.t, 2), t.dur]),
      dr: this.drops.map((d) => [q(d.x), q(d.y), d.r, d.dur, d.kind, q(d.t, 2)]),
      be: this.beams.map((b) => [q(b.ang, 3), b.rot, q(b.t, 2), b.warn, b.dur]),
      pk: this.pickups.map((h) => [q(h.x), q(h.y), q(h.t, 1)]),
      sl: this.seals.map((e) => [q(e.x), q(e.y), e.r, q(e.t, 2), e.dur]),
      lk: this.links.map((L) => [this.players.indexOf(L.a), this.players.indexOf(L.b), q(L.t, 2), L.warn, L.dur, L.tense ? 1 : 0, L.max]),
      su: this.summon ? this.summon.left : -1,
      pl: this.players.map((P) => [P.hp, P.max, q(P.inv, 2), q(P.ghost, 2), P.dead ? 1 : 0, P.held ? this.hands.indexOf(P.held) : -1, q(P.x), q(P.y), q(P.face, 2), q(P.phase, 1), q(P.stride, 2), P.dash > 0 ? 1 : 0, q(P.kick, 2)]),
      ev: this.evs.splice(0),
    };
  }

  /** Invitado: llega una instantánea del anfitrión. */
  onDown(d) {
    if (!this.alive || !d || typeof d.n !== 'number' || d.n <= this.lastSnap) return;
    this.lastSnap = d.n;
    const first = !this.gotSnap;
    this.gotSnap = true;
    // eventos primero (un 'reset' cambia los jugadores antes de aplicar el resto)
    let reset = false;
    for (const e of d.ev || []) if (e[0] === 'reset') reset = true;
    for (const e of d.ev || []) this.handleEv(e);
    if (reset) return;
    const prev = this.state;
    this.state = d.st;
    this.stateT = d.sT;
    this.timeScale = d.ts;
    this.fightTime = d.ft;
    // si se perdió el evento final, el estado del snapshot basta para mostrar la tarjeta
    if ((d.st === 'won' || d.st === 'lost') && this.cardEl.hidden) this.handleEv(['end', d.st === 'won' ? 1 : 0, Math.round(d.ft), d.B[0], d.B[1]]);
    if (prev === 'intro' && d.st === 'fight') this.hint = 9;
    this.shake = Math.max(this.shake, this.reduced ? 0 : d.sh);
    this.flash = Math.max(this.flash, d.fl);
    const B = this.boss, b = d.B;
    const wasGone = B.gone;
    [B.hp, B.max, B.phase, B.flash, B.eyes, B.rise, B.crack] = b;
    B.invuln = !!b[7];
    B.gone = !!b[8];
    [B.sink, B.tired, B.charge] = [b[9], b[10], b[11]];
    B.roared = !!b[12];
    B.spasm = Math.max(B.spasm, b[13] || 0);
    B.maw = b[14] || 0;
    if (B.gone && !wasGone && this.state !== 'requiem') this.shatterFx();
    if (this.state === 'requiem' && !this.rq) requiemStart(this, true);
    d.H.forEach((a, i) => {
      const h = this.hands[i];
      if (!h) return;
      h.sx = a[0];
      h.sy = a[1];
      if (first || !Number.isFinite(h.x)) { h.x = a[0]; h.y = a[1]; }
      [, , h.lift, h.scale, h.open, h.alpha, h.mode, h.hp, h.stun, h.flash, h.enter] = a;
      h.hold = a[11] >= 0 ? this.players[a[11]] : null;
    });
    this.bullets = d.bl.map((a) => ({ x: a[0], y: a[1], vx: a[2], vy: a[3], r: a[4], kind: BULLET_KINDS[a[5]] || 'ember', t: a[6], curve: a[7] || 0 }));
    // disparos: suenan los de los demás; los propios se ven ya en local (predicción)
    const me = this.player.slot;
    const keep = new Set();
    this.shots = d.sd.map((a) => ({ id: a[0], x: a[1], y: a[2], vx: a[3], vy: a[4], o: a[5], sid: a[6] }));
    let newest = this.lastShotSeen;
    for (const s of this.shots) {
      if (s.o === me) keep.add(s.sid);
      if (s.id > this.lastShotSeen) {
        newest = Math.max(newest, s.id);
        if (s.o !== me && this.t - (this.lastShotSfx || 0) > .09) {
          this.lastShotSfx = this.t;
          SFX.shot();
        }
      }
    }
    this.lastShotSeen = newest;
    for (const ms of this.myShots) {
      if (keep.has(ms.sid)) ms.seen = true;
      else if (ms.seen) ms.life = 0;
    }
    const old = new Map(this.minions.map((m) => [m.id, m]));
    this.minions = d.mi.map((a) => {
      const m = old.get(a[0]) || { id: a[0], x: a[1], y: a[2], phase: a[4], hp: 1, kx: 0, ky: 0 };
      m.sx = a[1];
      m.sy = a[2];
      m.face = a[3];
      m.flash = a[5];
      m.climb = a[6];
      return m;
    });
    this.tels = d.te.map((a) => ({ kind: a[0], x: a[1], y: a[2], r: a[3], h: a[4], t: a[5], dur: a[6] }));
    this.drops = d.dr.map((a) => ({ x: a[0], y: a[1], r: a[2], dur: a[3], kind: a[4], t: a[5] }));
    this.beams = d.be.map((a) => ({ ang: a[0], rot: a[1], t: a[2], warn: a[3], dur: a[4] }));
    this.pickups = d.pk.map((a) => ({ x: a[0], y: a[1], t: a[2] }));
    this.seals = d.sl.map((a) => ({ x: a[0], y: a[1], r: a[2], t: a[3], dur: a[4] }));
    this.links = d.lk.map((a) => ({ a: this.players[a[0]], b: this.players[a[1]], t: a[2], warn: a[3], dur: a[4], tense: !!a[5], max: a[6] })).filter((L) => L.a && L.b);
    this.summon = d.su >= 0 ? { left: d.su } : null;
    d.pl.forEach((a, i) => {
      const P = this.players[i];
      if (!P) return;
      P.hp = a[0];
      P.max = a[1];
      P.inv = Math.max(P.inv, a[2]);
      P.dead = !!a[4];
      P.held = a[5] >= 0 ? this.hands[a[5]] : null;
      if (P === this.player) return; // mi posición la decido yo
      P.tx = a[6];
      P.ty = a[7];
      if (first) { P.x = a[6]; P.y = a[7]; }
      [, , , , , , , , P.face, P.phase, P.stride, , P.kick] = a;
      P.dash = a[11] ? .1 : 0;
    });
  }

  /** Invitado: un evento del anfitrión (sonido, chispas, rótulos, caídas, final). */
  handleEv(e) {
    const byslot = (n) => this.players.find((p) => p.slot === n);
    switch (e[0]) {
      case 's': if (SFX[e[1]] && !LOCAL_SFX.has(e[1])) SFX[e[1]](); break;
      case 'sp': this.spark(e[1], e[2], e[3], e[4], e[5]); break;
      case 'bn': this.banner = { ...e[1], big: !!e[1].big, glitch: !!e[1].glitch, t: 0 }; break;
      case 'pop': this.popFx({ x: e[1], y: e[2] }); break;
      case 'hit': {
        const P = byslot(e[1]);
        if (!P) break;
        if (P === this.player && this.t - (this.predHitAt ?? -9) < 1.2) break; // ya lo he mostrado al instante
        if (P === this.player) {
          this.hurt = 1;
          SFX.hurt();
          this.shake = this.reduced ? 0 : Math.max(this.shake, 10);
        }
        this.spark(P.x, P.y - 10, 14, '#4fc3f7', 180);
        break;
      }
      case 'down': {
        const P = byslot(e[1]);
        if (P) {
          P.dead = true;
          this.spark(P.x, P.y - 10, 26, SLOT_COLORS[P.slot] || '#4fc3f7', 240);
        }
        break;
      }
      case 'end': {
        this.fightTime = e[2];
        this.boss.hp = e[3];
        this.boss.max = e[4];
        if (e[1]) {
          const had = MergoProgress.get().core;
          this.won = MergoProgress.win(true, e[2], this.core);
          this.newCore = !had;
        } else MergoProgress.lose(true);
        this.showCard(!!e[1]);
        break;
      }
      case 'reset':
        this.mp.roster = e[1];
        this.cardEl.hidden = true;
        this.reset();
        this.gotSnap = false;
        break;
    }
  }

  /**
   * Invitado: las balas que ve en pantalla son las que le golpean. Así la esquiva (dash) y el
   * movimiento valen al instante, sin esperar al ida y vuelta con el anfitrión; este solo lo confirma.
   */
  guestBulletHits() {
    const P = this.player;
    if (this.debug?.god || P.dead || P.inv > 0 || P.ghost > 0) return;
    for (const b of this.bullets) {
      if (bodyDist(P, b.x, b.y) >= BODY.r + b.r * GRACE) continue;
      P.inv = 1.35;
      this.hurt = 1;
      SFX.hurt();
      this.shake = this.reduced ? 0 : Math.max(this.shake, 10);
      this.spark(P.x, P.y - 10, 14, '#4fc3f7', 180);
      this.predHitAt = this.t; // el evento 'hit' del anfitrión no repite el efecto
      this.upHit = [1, q(b.x), q(b.y)];
      this.upT = 1; // se envía en este mismo fotograma
      return;
    }
  }

  /** Invitado: un paso del combate (todo lo decide el anfitrión salvo mi movimiento y mis disparos). */
  guestUpdate(dt, raw) {
    this.t += dt;
    this.stateT += raw;
    if (this.state === 'fight' || this.state === 'transition' || this.state === 'summon') this.fightTime += dt;
    this.updatePlayer(dt);
    this.music();
    const B = this.boss, k = 1 - Math.exp(-22 * dt);
    for (const P of this.players) {
      P.inv = Math.max(0, P.inv - dt);
      if (P === this.player) continue;
      P.kick = Math.max(0, P.kick - dt * 9);
      if (P.tx !== undefined && !P.dead) {
        P.x += (P.tx - P.x) * k;
        P.y += (P.ty - P.y) * k;
      }
    }
    for (const h of this.hands) if (h.sx !== undefined) {
      h.x += (h.sx - h.x) * k;
      h.y += (h.sy - h.y) * k;
    }
    for (const m of this.minions) {
      if (m.sx === undefined) continue;
      m.x += (m.sx - m.x) * k;
      m.y += (m.sy - m.y) * k;
      m.phase += dt * 10;
      m.flash = Math.max(0, m.flash - dt);
    }
    // lo que se mueve en línea recta se extrapola entre instantáneas
    for (const b of this.bullets) { this.bend(b, dt); b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt; }
    for (const s of this.shots) { s.x += s.vx * dt; s.y += s.vy * dt; }
    if (this.state === 'fight') this.guestBulletHits();
    for (const s of this.myShots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      s.age += dt;
      if (!s.seen && s.age > .8) s.life = 0;
    }
    this.myShots = this.myShots.filter((s) => s.life > 0 && s.x > -20 && s.x < W + 20 && s.y > -20 && s.y < H + 20);
    for (const t of this.tels) t.t += dt;
    for (const d of this.drops) d.t += dt;
    for (const b of this.beams) { b.t += dt; if (b.t > b.warn) b.ang += b.rot * dt; }
    for (const h of this.pickups) h.t += dt;
    for (const e of this.seals) e.t += dt;
    for (const L of this.links) L.t += dt;
    this.easeBoss(dt, true);
    if (this.state === 'requiem' && this.rq) requiemUpdate(this, dt, true);
    B.flash = Math.max(0, B.flash - dt);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - raw * 1.6);
    this.hurt = Math.max(0, this.hurt - raw * 2);
    if (this.banner) this.banner.t += raw;
    if (this.hint > 0) this.hint -= raw;
    // Mergo jadea durante la Manada
    this.steamT -= dt;
    if (this.state === 'summon' && this.steamT <= 0) {
      this.steamT = .55;
      const o = this.mouth();
      for (let i = 0; i < 3; i++) this.parts.push({ x: o.x + rnd(-14, 14), y: o.y - 4, vx: rnd(-14, 14), vy: -rnd(24, 46), life: rnd(1, 1.6), max: 1.6, size: rnd(4, 8), color: 'rgba(210,205,190,.28)', drag: .6 });
    }
    this.updateParticles(dt);
    // posición y disparos propios al anfitrión
    this.upT += raw;
    if (this.upT >= .033 || this.upShots.length || this.upHit) {
      this.upT = 0;
      const P = this.player;
      Net.send('mergo:up', { p: [q(P.x, 1), q(P.y, 1), q(P.face, 2), q(P.phase, 1), q(P.stride, 2), P.dash > 0 ? 1 : 0, q(P.ghost, 2), q(P.vx), q(P.vy), q(P.kick, 2)], s: this.upShots.splice(0), v: 2, h: this.upHit || undefined });
      this.upHit = null;
    }
  }

  // ------------------------------------------------- ataques exclusivos del cooperativo
  /** Una mano atrapa a un jugador y lo mantiene en alto: hay que liberarlo a tiros desde fuera. */
  * snatch() {
    const h = this.freeHand();
    if (!h) return;
    const dur = 1.9;
    this.setHand(h, 'chase');
    this.tel({ kind: 'circle', follow: h, r: 62, dur: dur + .3 });
    yield dur;
    if (h.stun > 0) return;
    this.setHand(h, 'close');
    yield .3;
    if (h.stun > 0) return;
    this.sfx.grab();
    const P = this.players.find((p) => !p.dead && !p.held && dist(p, h) < 62);
    this.burst(h.x, h.y, 12, '#6b6a58', 120);
    if (!P) {
      this.setHand(h, 'down');
      yield .5;
      this.setHand(h, 'return');
      return;
    }
    // la mano aprieta: tiene menos vida que de costumbre para que los compañeros puedan romperla
    P.held = h;
    h.hold = P;
    h.mode = 'hold';
    h.hp = Math.max(6, Math.round(this.cfg.handHp * .45));
    this.banner = { title: '¡ATRAPADO!', sub: `Dispara a la mano para liberar a ${P.name || 'tu compañero'}`, t: 0, dur: 2.2 };
    let t = 0;
    while (h.hold === P && !P.dead && t < 5.5) {
      yield .1;
      t += .1;
    }
    if (h.hold === P) {
      // se acabó el tiempo: aplasta
      this.release(h);
      P.inv = 0;
      this.hit(2, P);
      this.sfx.slam();
      this.burst(P.x, P.y, 14, '#6b6a58', 160);
    }
    if (h.stun > 0) return; // liberado a tiros: la mano queda aturdida
    this.setHand(h, 'down');
    yield .5;
    this.setHand(h, 'return');
  }

  /** Dos jugadores quedan encadenados: si se separan demasiado, la cadena los castiga. */
  * chain() {
    const a = this.pickT(), b = this.pickT(a);
    if (a === b) return;
    const L = { a, b, t: 0, warn: 1.4, dur: 7.5, max: 290, snap: 0, tense: false };
    this.links.push(L);
    this.banner = { title: 'ALMAS ENCADENADAS', sub: 'No os separéis: la cadena se tensa', t: 0, dur: 2.2 };
    this.sfx.charge();
    yield L.warn;
    this.sfx.beam();
    // mientras dura el vínculo, Mergo dispara a la pareja por turnos
    for (let t = 0; t < L.dur - .2; t += .9) {
      const T = Math.floor(t / .9) % 2 ? b : a;
      if (!T.dead && this.links.includes(L)) {
        const o = this.mouth(), ang = this.aim(o, T);
        for (let i = -2; i <= 2; i++) this.shoot(o.x, o.y, ang + i * .2, 170);
        this.sfx.spit();
      }
      yield .9;
    }
  }

  /** Aullido: hay que juntarse dentro de los sellos antes de que estalle la onda. */
  * howl() {
    const alive = this.players.filter((p) => !p.dead);
    const cx = alive.reduce((v, p) => v + p.x, 0) / alive.length, cy = alive.reduce((v, p) => v + p.y, 0) / alive.length;
    const n = alive.length <= 2 ? 1 : 2, r = 74, dur = 3.4;
    for (let i = 0; i < n; i++) {
      const dx = n === 1 ? 0 : (i ? 1 : -1) * 130;
      this.seals.push({ x: clamp(cx + dx, BOUNDS.x0 + r, BOUNDS.x1 - r), y: clamp(cy + rnd(-30, 30), BOUNDS.y0 + r, BOUNDS.y1 - r), r, t: 0, dur });
    }
    this.banner = { title: 'EL AULLIDO', sub: 'Juntaos dentro de los sellos', t: 0, dur: 2.2 };
    this.charge(dur);
    this.sfx.howl();
    yield dur;
    const list = [...this.seals];
    this.seals.length = 0;
    this.sfx.slam();
    this.shake = this.reduced ? 0 : Math.max(this.shake, 16);
    this.flash = Math.max(this.flash, .45);
    for (const sl of list) {
      this.burst(sl.x, sl.y, 26, '#7fd6ff', 260);
      for (let i = 0; i < 12; i++) this.shoot(sl.x, sl.y, (i / 12) * TAU + rnd(0, .3), 115, 'bone', 8);
    }
    for (const P of this.players) {
      if (P.dead) continue;
      if (!list.some((sl) => dist(P, sl) < sl.r)) this.hit(2, P);
    }
    yield .6;
  }

  /** Cadenas y sellos del cooperativo. */
  updateCoopHazards(dt) {
    for (const sl of this.seals) sl.t += dt;
    for (let i = this.links.length - 1; i >= 0; i--) {
      const L = this.links[i];
      L.t += dt;
      if (L.a.dead || L.b.dead || L.t > L.warn + L.dur) {
        this.links.splice(i, 1);
        continue;
      }
      if (L.t <= L.warn) continue;
      L.tense = dist(L.a, L.b) > L.max;
      if (!L.tense) continue;
      L.snap += dt;
      if (L.snap > .3) {
        L.snap = 0;
        this.hit(1, L.a);
        this.hit(1, L.b);
      }
    }
  }

  // ------------------------------------------------------------- utilidades de ataque
  headY() {
    const B = this.boss;
    return lerp(560, HEAD.y, B.rise) + Math.sin(this.t * .9) * 4 + B.sink * 140 + B.tired * 38;
  }
  mouth() { return { x: 480, y: this.headY() + 56 * HEAD.s }; }
  eyes() {
    const y = this.headY() + 13 * HEAD.s;
    return [{ x: 480 - 21 * HEAD.s, y }, { x: 480 + 21 * HEAD.s, y }];
  }
  aim(o, P = this.player) { return Math.atan2(P.y - o.y, P.x - o.x); }
  alive_n() { return this.players.filter((p) => !p.dead).length; }
  charge(d) {
    this.boss.charge = d;
    this.sfx.charge();
  }
  shoot(x, y, a, speed, kind = 'ember', r = 9, curve = 0) {
    const v = speed * this.cfg.speed;
    this.bullets.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r, kind, life: 9, t: 0, curve });
  }
  /** Giro de las balas curvas (Llanto de sangre); igual en anfitrión e invitados. */
  bend(b, dt) {
    if (!b.curve) return;
    const c = Math.cos(b.curve * dt), s = Math.sin(b.curve * dt);
    [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c];
  }
  tel(o) { this.tels.push({ t: 0, ...o }); }
  drop(x, y, r, dur, kind) { this.drops.push({ x, y, r, dur, kind, t: 0 }); }
  freeHand(i = 0) {
    const ok = (h) => h.stun <= 0 && (h.mode === 'idle' || h.mode === 'return') && h.alpha > .9;
    const a = this.hands[i % 2], b = this.hands[(i + 1) % 2];
    const list = [a, b].filter(ok);
    if (i === 0 && list.length === 2) return list[Math.floor(Math.random() * 2)];
    return list[0] || null;
  }
  setHand(h, mode) {
    if (h.stun > 0) return;
    h.mode = mode;
    // cada mano persigue a un jugador distinto cuando hay varios
    if (mode === 'track' || mode === 'chase') h.tgt = this.pickT(this.hands.find((o) => o !== h && (o.mode === 'track' || o.mode === 'chase'))?.tgt);
  }
  impact(x, y, r, ring) {
    this.sfx.slam();
    this.shake = this.reduced ? 0 : Math.max(this.shake, 13);
    this.burst(x, y, this.reduced ? 10 : 26, '#4b4a3c', 220);
    this.hitAround(x, y, r + 6);
    for (let i = 0; i < ring; i++) this.shoot(x, y, (i / ring) * TAU + rnd(0, .3), 112, 'bone', 8);
  }

  // ---------------------------------------------------------------- actualización
  updateHands(dt) {
    const k = (rate) => 1 - Math.exp(-rate * dt);
    for (const h of this.hands) {
      h.flash = Math.max(0, h.flash - dt);
      if (h.stun > 0) {
        h.stun -= dt;
        if (h.stun <= 0) {
          h.hp = h.max;
          h.mode = this.state === 'summon' ? 'rest' : 'return';
        }
      }
      let lift = 40, scale = 1, open = 1;
      let P = h.tgt && !h.tgt.dead ? h.tgt : this.nearest(h.x, h.y);
      switch (h.mode) {
        case 'intro': lift = 0; open = .85; break;
        case 'idle': {
          const tx = h.rest.x + Math.sin(this.t * 1.3 + h.side) * 18, ty = h.rest.y + Math.cos(this.t * 1.1 + h.side) * 10;
          h.x += (tx - h.x) * k(4);
          h.y += (ty - h.y) * k(4);
          break;
        }
        case 'track':
          h.x += (P.x - h.x) * k(5);
          h.y += (P.y - h.y) * k(5);
          lift = 95;
          break;
        case 'raise': lift = 150; scale = 1.16; open = .4; break;
        case 'slam': lift = 0; scale = .94; open = .3; break;
        case 'down': lift = 0; open = .5; break;
        case 'move':
          h.x += (h.tx - h.x) * k(8);
          h.y += (h.ty - h.y) * k(8);
          lift = 20;
          break;
        case 'sweep':
          h.x += h.vx * dt;
          lift = 8;
          for (const p of this.players) if (!p.dead && dist(p, h) < 60) this.hit(2, p);
          break;
        case 'chase': {
          const d = dist(P, h) || 1, v = Math.min(d, this.cfg.chase * dt);
          h.x += ((P.x - h.x) / d) * v;
          h.y += ((P.y - h.y) / d) * v;
          lift = 70;
          break;
        }
        case 'close': lift = 16; open = 0; break;
        case 'hold':
          // sujeta a un jugador: lo mantiene en alto hasta que sus compañeros le disparan
          if (h.hold) {
            h.x += (h.hold.x - h.x) * k(12);
            h.y += (h.hold.y - h.y) * k(12);
          }
          lift = 46;
          scale = 1.08;
          open = .12;
          break;
        case 'return':
          h.x += (h.rest.x - h.x) * k(5);
          h.y += (h.rest.y - h.y) * k(5);
          if (Math.hypot(h.rest.x - h.x, h.rest.y - h.y) < 12) h.mode = 'idle';
          break;
        case 'rest':
          // agotado: las manos se apoyan, caídas, en el borde del abismo
          h.x += (h.rest.x + h.side * 30 - h.x) * k(3);
          h.y += (EDGE + 18 - h.y) * k(3);
          lift = 2 + Math.sin(this.t * 3.2 + h.side) * 2;
          open = .15;
          break;
        case 'stunned':
          h.x += (h.rest.x - h.x) * k(2);
          h.y += (h.rest.y - 70 - h.y) * k(2);
          lift = 60;
          open = .2;
          break;
      }
      const fall = h.mode === 'slam' ? 40 : 9;
      h.lift += (lift - h.lift) * k(fall);
      h.scale += (scale - h.scale) * k(10);
      h.open += (open - h.open) * k(h.mode === 'close' ? 14 : 6);
      if (this.state !== 'dying' && this.state !== 'intro') h.alpha = Math.min(1, h.alpha + dt * 2);
    }
  }

  updateBullets(dt) {
    let w = 0;
    for (const b of this.bullets) {
      this.bend(b, dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.t += dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -60 || b.x > W + 60 || b.y < -80 || b.y > H + 60) continue;
      let hitP = null;
      if (this.state === 'fight') for (const P of this.players) {
        if (!P.selfHit && !P.dead && P.inv <= 0 && P.ghost <= 0 && bodyDist(P, b.x, b.y) < BODY.r + b.r * GRACE) { hitP = P; break; }
      }
      if (hitP) {
        this.hit(1, hitP);
        this.spark(b.x, b.y, 6, '#ff8a50', 120);
        continue;
      }
      this.bullets[w++] = b;
    }
    this.bullets.length = w;
  }

  updateShots(dt) {
    const B = this.boss;
    let w = 0;
    const hy = this.headY();
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0 || s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) continue;
      let used = false;
      for (const m of this.minions) {
        if (m.climb > .15 || Math.hypot(s.x - m.x, s.y - (m.y - 14)) > 24) continue;
        used = true;
        m.hp--;
        m.flash = .08;
        m.kx += s.vx * .12;
        m.ky += s.vy * .12;
        this.spark(s.x, s.y, 4, '#e35839', 140);
        if (m.hp <= 0) this.killMinion(m);
        else if (this.t - this.lastHitSfx > .07) {
          this.sfx.hand();
          this.lastHitSfx = this.t;
        }
        break;
      }
      if (!used) for (const h of this.hands) {
        if (h.stun > 0 || h.alpha < .5 || h.mode === 'rest') continue;
        if (Math.hypot(s.x - h.x, s.y - (h.y - h.lift)) < 44 * h.scale) {
          used = true;
          h.flash = .07;
          this.spark(s.x, s.y, 4, BONE, 140);
          if (this.state === 'fight') {
            h.hp--;
            if (this.t - this.lastHitSfx > .07) {
              this.sfx.hand();
              this.lastHitSfx = this.t;
            }
            if (h.hp <= 0) this.stunHand(h);
          }
          break;
        }
      }
      if (!used && !B.gone) {
        const dx = (s.x - 480) / 62, dy = (s.y - (hy + 28 * HEAD.s)) / 76;
        if (dx * dx + dy * dy < 1) {
          used = true;
          this.spark(s.x, s.y, 5, '#ffb35c', 160);
          if (!B.invuln) {
            B.hp -= 1;
            B.flash = .06;
            if (this.t - this.lastHitSfx > .07) {
              this.sfx.hit();
              this.lastHitSfx = this.t;
            }
          }
        }
      }
      if (!used) this.shots[w++] = s;
    }
    this.shots.length = w;
  }

  // ------------------------------------------------------------------- la Manada
  /** Mergo, agotado, invoca a su prole: mini Mergos que llegan por todos lados. */
  startSummon(force = false) {
    const B = this.boss;
    if (!force) this.summoned.add(B.phase);
    this.state = 'summon';
    this.stateT = 0;
    B.invuln = true;
    this.track = null;
    this.clearHazards();
    const total = this.cfg.summons[Math.max(2, B.phase)] || this.cfg.summons[2];
    this.summon = { left: total, total, spawnT: 1.1, timeout: 40 };
    for (const h of this.hands) if (h.stun <= 0) h.mode = 'rest';
    this.banner = { title: 'LA MANADA', sub: 'Mergo recupera el aliento: acaba con su prole', t: 0 };
    this.sfx.howl();
  }

  updateSummon(dt) {
    const S = this.summon;
    if (!S) return;
    S.timeout -= dt;
    S.spawnT -= dt;
    if (S.left > 0 && S.spawnT <= 0) {
      const sides = ['left', 'right', 'bottom', 'ledge'];
      const side = sides[Math.floor(Math.random() * sides.length)];
      const n = Math.min(S.left, Math.random() < .45 ? 2 : 3);
      for (let i = 0; i < n; i++) this.spawnMinion(side, i);
      S.left -= n;
      S.spawnT = this.hard ? .85 : 1.2;
      this.sfx.growl();
    }
    // Mergo jadea: vaho por la máscara
    this.steamT -= dt;
    if (this.steamT <= 0) {
      this.steamT = .55;
      const o = this.mouth();
      for (let i = 0; i < 3; i++) this.parts.push({ x: o.x + rnd(-14, 14), y: o.y - 4, vx: rnd(-14, 14), vy: -rnd(24, 46), life: rnd(1, 1.6), max: 1.6, size: rnd(4, 8), color: 'rgba(210,205,190,.28)', drag: .6 });
    }
    if ((S.left <= 0 && !this.minions.length) || S.timeout <= 0) this.endSummon();
  }

  endSummon() {
    this.clearMinions();
    this.summon = null;
    this.state = 'fight';
    this.stateT = 0;
    this.boss.invuln = false;
    this.wait = .7;
    for (const h of this.hands) if (h.stun <= 0) h.mode = 'return';
    this.sfx.roar();
    this.flash = .35;
    this.shake = this.reduced ? 0 : 12;
  }

  spawnMinion(side, i) {
    // se elige el sitio más despejado entre varios, para que no salgan unos encima de otros
    const pick = () => {
      const off = (i - 1) * 56 + rnd(-14, 14);
      if (side === 'left') return [-30, clamp(rnd(400, 660) + off, 360, 690), 0];
      if (side === 'right') return [W + 30, clamp(rnd(400, 660) + off, 360, 690), 0];
      if (side === 'bottom') return [clamp(rnd(120, 840) + off, 60, 900), H + 30, 0];
      return [clamp(rnd(160, 800) + off * 1.4, 80, 880), EDGE + 26, .7];
    };
    let best = null, room = -1;
    for (let tries = 0; tries < 10; tries++) {
      const cand = pick();
      let near = Infinity;
      for (const o of this.minions) near = Math.min(near, Math.hypot(o.x - cand[0], o.y - cand[1]));
      if (near > room) [best, room] = [cand, near];
      if (near >= MINION_GAP * 1.4) break;
    }
    const [x, y, climb] = best;
    this.minions.push({ id: ++this.minionId, x, y, hp: this.cfg.minionHp, flash: 0, phase: rnd(0, TAU), speed: this.cfg.minionSpeed * rnd(.85, 1.12), climb, kx: 0, ky: 0, face: Math.PI / 2 });
  }

  updateMinions(dt) {
    const list = this.minions;
    for (const m of list) {
      m.flash = Math.max(0, m.flash - dt);
      if (m.climb > 0) {
        m.climb -= dt; // trepando por el borde del abismo
        continue;
      }
      const P = this.nearest(m.x, m.y);
      let dx = P.x - m.x, dy = P.y - m.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d;
      dy /= d;
      // se separan entre ellos para rodearte en vez de amontonarse (más fuerte cuanto más cerca)
      let sx = 0, sy = 0;
      for (const o of list) {
        if (o === m || o.climb > 0) continue;
        const ox = m.x - o.x, oy = m.y - o.y, od = Math.hypot(ox, oy);
        if (od < MINION_GAP * 1.5) {
          const push = 1 - od / (MINION_GAP * 1.5);
          if (od > .01) {
            sx += (ox / od) * push;
            sy += (oy / od) * push;
          } else {
            sx += Math.cos(m.id);
            sy += Math.sin(m.id);
          }
        }
      }
      // cerca del jugador no se empujan contra él: rodean
      const vx = dx * m.speed * (d < 60 ? .55 : 1) + sx * 210 + m.kx, vy = dy * m.speed * (d < 60 ? .55 : 1) + sy * 210 + m.ky;
      m.kx *= 1 - Math.min(1, 6 * dt);
      m.ky *= 1 - Math.min(1, 6 * dt);
      m.x += vx * dt;
      m.y += vy * dt;
      if (m.x > 20 && m.x < W - 20 && m.y > EDGE + 20 && m.y < H - 12) m.inside = true;
      if (m.inside) {
        m.x = clamp(m.x, 20, W - 20);
        m.y = clamp(m.y, EDGE + 20, H - 12);
      }
      m.face = Math.atan2(vy, vx);
      m.phase += dt * 10;
      if (d < 26 && this.state === 'summon') {
        this.hit(1, P);
        m.kx = -dx * 320;
        m.ky = -dy * 320;
      }
    }
    // y, por si acaso, ninguno ocupa el sitio de otro: se reparten el solape
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < list.length; a++) {
        const m = list[a];
        for (let b = a + 1; b < list.length; b++) {
          const o = list[b];
          if ((m.climb > 0) !== (o.climb > 0)) continue;
          let ox = o.x - m.x, oy = o.y - m.y, od = Math.hypot(ox, oy);
          if (od >= MINION_GAP) continue;
          if (od < .01) {
            ox = Math.cos(m.id + o.id);
            oy = Math.sin(m.id + o.id);
            od = 1;
          } else {
            ox /= od;
            oy /= od;
          }
          const push = (MINION_GAP - od) / 2;
          m.x -= ox * push;
          m.y -= oy * push;
          o.x += ox * push;
          o.y += oy * push;
        }
      }
    }
    for (const m of list) if (m.inside) {
      m.x = clamp(m.x, 20, W - 20);
      m.y = clamp(m.y, EDGE + 20, H - 12);
    }
  }

  killMinion(m) {
    const i = this.minions.indexOf(m);
    if (i >= 0) this.minions.splice(i, 1);
    this.ev(['pop', q(m.x), q(m.y)]);
    this.popFx(m);
  }

  popFx(m) {
    SFX.pop();
    for (let k = 0; k < (this.reduced ? 5 : 12); k++) {
      const a = rnd(0, TAU), v = rnd(30, 120);
      this.parts.push({ x: m.x + rnd(-8, 8), y: m.y - 14 + rnd(-8, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: rnd(.4, .8), max: .8, size: rnd(4, 9), color: k % 3 ? 'rgba(30,22,34,.8)' : 'rgba(227,88,57,.8)', drag: 3 });
    }
    this.spark(m.x, m.y - 14, 8, '#e35839', 200);
  }

  clearMinions() {
    for (const m of [...this.minions]) this.killMinion(m);
  }

  /** Sprite del monstruo del juego, guardado por orientación y paso para no repintarlo cada fotograma. */
  minionSprite(face, phase) {
    const a = ((Math.round(face / (TAU / 16)) % 16) + 16) % 16;
    const p = Math.floor((((phase % TAU) + TAU) % TAU) / (TAU / 8));
    const key = a * 8 + p;
    let cv = this.minionCache.get(key);
    if (!cv) {
      cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      paintActor(cv.getContext('2d'), 'forest', 0, true, (a * TAU) / 16, (p * TAU) / 8, 1);
      this.minionCache.set(key, cv);
    }
    return cv;
  }

  drawMinions(c) {
    // de atrás adelante: el de más abajo tapa al de detrás, nunca al revés
    for (const m of [...this.minions].sort((a, b) => a.y - b.y)) {
      const rise = m.climb > 0 ? clamp(m.climb / .7, 0, 1) : 0;
      c.save();
      c.globalAlpha = 1 - rise * .8;
      if (!rise) {
        c.fillStyle = 'rgba(0,0,0,.4)';
        c.beginPath();
        c.ellipse(m.x, m.y + 10, 16, 7, 0, 0, TAU);
        c.fill();
      }
      if (m.flash > 0) c.filter = 'brightness(2.4)';
      c.drawImage(this.minionSprite(m.climb > 0 ? -Math.PI / 2 : m.face, m.phase), m.x - 36, m.y - 44 + rise * 30, 72, 72);
      c.restore();
    }
  }

  stunHand(h) {
    this.release(h); // si sujetaba a alguien, lo suelta
    h.stun = this.cfg.stun;
    h.mode = 'stunned';
    this.sfx.stun();
    this.burst(h.x, h.y - h.lift, 22, BONE, 220);
    if (this.cfg.heal && !this.healed.has(this.boss.phase) && this.players.some((p) => !p.dead && p.hp < p.max)) {
      this.healed.add(this.boss.phase);
      this.pickups.push({ x: clamp(h.x, BOUNDS.x0 + 20, BOUNDS.x1 - 20), y: clamp(h.y + 40, BOUNDS.y0 + 20, BOUNDS.y1 - 20), t: 0 });
    }
  }

  updateHazards(dt) {
    for (let i = this.tels.length - 1; i >= 0; i--) {
      const t = this.tels[i];
      t.t += dt;
      if (t.follow) {
        t.x = t.follow.x;
        t.y = t.follow.y;
      }
      if (t.t >= t.dur) this.tels.splice(i, 1);
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.t += dt;
      if (d.t >= d.dur) {
        this.drops.splice(i, 1);
        if (d.kind === 'rune') {
          this.shoot(d.x, d.y, Math.atan2(520 - d.y, 480 - d.x), 118, 'curse', 9);
          this.spark(d.x, d.y, 5, '#ff2d4d', 90);
          continue;
        }
        if (d.kind === 'blood') {
          this.sfx.shard();
          this.burst(d.x, d.y, 12, '#8a0f22', 170);
          for (let k = 0; k < 6; k++) this.shoot(d.x, d.y, (k / 6) * TAU + rnd(0, .4), 95, 'curse', 7);
        } else if (d.kind === 'shard') {
          this.sfx.shard();
          this.burst(d.x, d.y, 12, BONE, 180);
        } else {
          this.sfx.slam();
          this.burst(d.x, d.y, 18, '#5d7a8a', 220);
        }
        this.shake = this.reduced ? 0 : Math.max(this.shake, 6);
        this.hitAround(d.x, d.y, d.r + 4);
      }
    }
    const o = this.mouth();
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t += dt;
      if (b.t > b.warn) {
        b.ang += b.rot * dt;
        for (const P of this.players) {
          if (P.dead) continue;
          // se mide contra la cabeza, el pecho y la cadera: el núcleo blanco mide 12 px
          for (const oy of [BODY.top, (BODY.top + BODY.bot) / 2, BODY.bot]) {
            const dx = P.x - o.x, dy = P.y + oy - o.y;
            const along = dx * Math.cos(b.ang) + dy * Math.sin(b.ang);
            const across = Math.abs(-dx * Math.sin(b.ang) + dy * Math.cos(b.ang));
            if (along > 0 && across < 6 + BODY.r * .8) {
              this.hit(2, P);
              break;
            }
          }
        }
      }
      if (b.t > b.warn + b.dur) this.beams.splice(i, 1);
    }
    this.updateCoopHazards(dt);
  }

  updateParticles(dt) {
    // brasas que suben del claro
    const rate = (this.reduced ? .4 : 1) * (this.state === 'requiem' ? .2 : 1) * (this.boss.phase === 1 ? 7 : this.boss.phase === 2 ? 11 : 18);
    if (Math.random() < rate * dt) this.parts.push({ x: rnd(0, W), y: H + 8, vx: rnd(-10, 10), vy: -rnd(25, 70), life: rnd(4, 8), max: 8, size: rnd(1.4, 3), color: '#ffb35c', glow: true, wob: rnd(0, TAU) });
    let w = 0;
    for (const p of this.parts) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt + (p.wob !== undefined ? Math.sin(this.t * 2 + p.wob) * 12 * dt : 0);
      p.y += p.vy * dt;
      if (p.grav) p.vy += p.grav * dt;
      if (p.drag) {
        p.vx *= 1 - p.drag * dt;
        p.vy *= 1 - p.drag * dt;
      }
      if (p.vr) p.rot += p.vr * dt;
      this.parts[w++] = p;
    }
    this.parts.length = w;
  }

  spark(x, y, n, color, v) {
    this.ev(['sp', q(x), q(y), n, color, q(v)]);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), s = rnd(.3, 1) * v;
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(.2, .45), max: .45, size: rnd(1.5, 3), color, glow: true, drag: 4 });
    }
  }

  burst(x, y, n, color, v) {
    this.spark(x, y, this.reduced ? Math.ceil(n / 2) : n, color, v);
  }

  // --------------------------------------------------------------------- música
  // Tema original de combate en re menor (i–VI–iv–V), sintetizado y programado por semicorcheas
  // con margen de anticipación sobre el reloj de audio. Cada fase añade capas; la Manada acelera.
  music() {
    const st = this.state;
    const on = st === 'fight' || st === 'transition' || st === 'summon' || (st === 'intro' && this.boss.roared);
    if (!on) {
      this.mNext = null;
      return;
    }
    const now = synth.time();
    const bpm = this.core
      ? (st === 'summon' ? 162 : [0, 140, 150, 160, 174][this.boss.phase])
      : (st === 'summon' ? 152 : [0, 128, 138, 148][this.boss.phase]) + (this.hard ? 6 : 0);
    const sd = 60 / bpm / 4;
    if (this.mNext == null || this.mNext < now) this.mNext = now + .06;
    while (this.mNext < now + .14) {
      this.playStep(this.mStep++, this.mNext - now, sd);
      this.mNext += sd;
    }
  }

  playStep(i, d, sd) {
    if (this.core) return this.playCoreStep(i, d, sd);
    const s = i % 16, bar = Math.floor(i / 16) % 4, ph = this.boss.phase, summon = this.state === 'summon';
    const nf = (m) => 440 * 2 ** ((m - 69) / 12);
    const root = [50, 46, 43, 45][bar];
    const chord = [[62, 65, 69, 74], [58, 62, 65, 70], [55, 58, 62, 67], [57, 61, 64, 69]][bar];
    // batería
    const kicks = summon ? [0, 4, 8, 10, 12] : ph === 1 ? [0, 8, 11] : [0, 6, 8, 11, 14];
    if (kicks.includes(s)) synth.tone({ freq: 150, to: 40, dur: .2, vol: .3, delay: d });
    if (s === 4 || s === 12) {
      synth.noise({ filter: 'bandpass', freq: 1900, dur: .14, vol: .15, delay: d, q: .7 });
      synth.tone({ type: 'triangle', freq: 190, to: 130, dur: .09, vol: .07, delay: d });
    }
    const hat = ph >= 3 || summon ? true : ph === 2 ? s % 2 === 0 : s % 4 === 2;
    if (hat) synth.noise({ filter: 'highpass', freq: 7000, dur: .03, vol: s % 4 === 2 ? .035 : .017, delay: d });
    // bajo con filtro que se cierra, en corcheas (semicorcheas en la Manada)
    if (s % 2 === 0 || summon) {
      const up = s % 8 === 4;
      synth.note({ type: 'sawtooth', freq: nf(root - 12 + (up ? 12 : 0)), dur: sd * 1.8, vol: .12, delay: d, cutoff: summon ? 950 : 650, q: 4, sweep: true });
    }
    // colchón de órgano al empezar cada compás
    if (s === 0) for (const m of chord.slice(0, 3)) synth.note({ type: 'triangle', freq: nf(m - 12), dur: sd * 16, vol: .02, attack: .25, delay: d, cutoff: 1200 });
    // arpegio
    if (ph >= 2 || summon || s % 2 === 0) {
      const k = [0, 1, 2, 3, 2, 1, 2, 1][s % 8];
      synth.note({ type: 'square', freq: nf(chord[k] + (ph >= 3 ? 12 : 0)), dur: sd * .9, vol: ph === 1 ? .02 : .026, delay: d, cutoff: 2600, sweep: true });
    }
    // melodía principal en la última fase (y desde la segunda en Difícil)
    if (ph >= 3 || (this.hard && ph >= 2)) {
      const n = MELODY[bar].find((x) => x[0] === s);
      if (n) synth.note({ type: 'sawtooth', freq: nf(n[1]), dur: sd * n[2], vol: .042, attack: .01, delay: d, cutoff: 3200, detune: 9 });
    }
    // la Manada: golpes disonantes
    if (summon && (s === 0 || s === 7 || s === 10)) synth.note({ type: 'square', freq: nf(root + 13), dur: sd * 1.3, vol: .03, delay: d, cutoff: 2200 });
  }

  /**
   * Música del Hardcore: el mismo tema en re menor, pero ya empieza donde el Difícil acaba
   * (melodía, arpegio completo, hi-hat en semicorcheas) y cada fase añade capas hasta
   * desbocarse en la IV: bombo a negras y semicorcheas, bajo distorsionado, tritonos, platos
   * y un subidón de ruido cada cuatro compases.
   */
  playCoreStep(i, d, sd) {
    const s = i % 16, bar = Math.floor(i / 16) % 4, ph = this.boss.phase, summon = this.state === 'summon';
    const L = summon ? 3 : ph; // intensidad: 1..4
    const nf = (m) => 440 * 2 ** ((m - 69) / 12);
    const root = [50, 46, 43, 45][bar];
    const chord = [[62, 65, 69, 74], [58, 62, 65, 70], [55, 58, 62, 67], [57, 61, 64, 69]][bar];
    // batería
    const kicks = L >= 4 ? [0, 2, 4, 6, 8, 10, 12, 14, 15] : L === 3 ? [0, 3, 6, 8, 10, 11, 14] : [0, 6, 8, 11, 14];
    if (kicks.includes(s)) synth.tone({ freq: 160, to: 38, dur: .18, vol: L >= 4 ? .26 : .3, delay: d });
    if (s === 4 || s === 12 || (L >= 3 && bar === 3 && s >= 13)) {
      synth.noise({ filter: 'bandpass', freq: 2000, dur: .13, vol: s > 12 ? .1 : .16, delay: d, q: .7 });
      synth.tone({ type: 'triangle', freq: 200, to: 130, dur: .09, vol: .07, delay: d });
    }
    synth.noise({ filter: 'highpass', freq: 7200, dur: .03, vol: s % 4 === 2 ? .04 : .02, delay: d });
    if (L >= 4 && s % 4 === 2) synth.noise({ filter: 'highpass', freq: 5200, dur: .12, vol: .03, delay: d });
    if (L >= 2 && s === 0 && bar === 0) synth.noise({ filter: 'highpass', freq: 3500, to: 1800, dur: 1.1, vol: L >= 4 ? .09 : .06, delay: d });
    // bajo: corcheas, semicorcheas desde la III, y en la IV una octava distorsionada encima
    if (L >= 3 || s % 2 === 0) {
      const up = s % 8 === 4;
      synth.note({ type: 'sawtooth', freq: nf(root - 12 + (up ? 12 : 0)), dur: sd * 1.7, vol: .11, delay: d, cutoff: 700 + 260 * L, q: 4, sweep: true });
      if (L >= 4 && s % 2 === 0) synth.note({ type: 'square', freq: nf(root), dur: sd * 1.4, vol: .035, delay: d, cutoff: 1800, detune: 18 });
    }
    // colchón; en la IV con la novena menor encima, que chirría
    if (s === 0) {
      for (const m of chord.slice(0, 3)) synth.note({ type: 'triangle', freq: nf(m - 12), dur: sd * 16, vol: .02, attack: .2, delay: d, cutoff: 1300 });
      if (L >= 4) synth.note({ type: 'sawtooth', freq: nf(root + 13), dur: sd * 12, vol: .016, attack: .4, delay: d, cutoff: 1600, detune: 22 });
    }
    // arpegio en semicorcheas; una octava arriba desde la III y doblado a la quinta en la IV
    const k = [0, 1, 2, 3, 2, 1, 2, 1][s % 8];
    synth.note({ type: 'square', freq: nf(chord[k] + (L >= 3 ? 12 : 0)), dur: sd * .85, vol: .024, delay: d, cutoff: 2400 + 300 * L, sweep: true });
    if (L >= 4) synth.note({ type: 'square', freq: nf(chord[k] + 19), dur: sd * .7, vol: .012, delay: d, cutoff: 3600, detune: 12 });
    // melodía desde el principio; doblada una octava abajo en la III y arriba, más áspera, en la IV
    const n = MELODY[bar].find((x) => x[0] === s);
    if (n && !summon) {
      synth.note({ type: 'sawtooth', freq: nf(n[1] + (L >= 4 ? 12 : 0)), dur: sd * n[2], vol: L >= 4 ? .036 : .04, attack: .01, delay: d, cutoff: 3000 + 500 * L, detune: L >= 4 ? 24 : 9 });
      if (L >= 3) synth.note({ type: 'triangle', freq: nf(n[1] - 12), dur: sd * n[2], vol: .03, delay: d, cutoff: 2200 });
    }
    // tritono que se clava (fase IV) y golpes disonantes de la Manada
    if (L >= 4 && (s === 0 || s === 10)) synth.note({ type: 'square', freq: nf(root + 6), dur: sd * 1.6, vol: .03, delay: d, cutoff: 2600 });
    if (summon && (s === 0 || s === 7 || s === 10)) synth.note({ type: 'square', freq: nf(root + 13), dur: sd * 1.3, vol: .03, delay: d, cutoff: 2200 });
  }

  // ---------------------------------------------------------------------- dibujo
  render() {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const sh = this.reduced ? 0 : this.shake;
    c.setTransform(this.scale, 0, 0, this.scale, this.ox + rnd(-sh, sh) * this.scale, this.oy + rnd(-sh, sh) * this.scale);
    c.save();
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    const cam = this.state === 'requiem' ? requiemCamera(this) : null;
    if (cam) {
      c.translate(W / 2, H / 2);
      c.scale(cam.z, cam.z);
      c.translate(-cam.x, -cam.y);
    }
    c.drawImage(this.bg.abyss, 0, 0);
    this.drawSky(c);
    this.drawHead(c);
    this.drawMist(c);
    // en el despertar las manos suben desde el abismo: se pintan detrás del borde
    const handsBehind = this.state === 'intro' && this.introKind === 'awaken';
    if (handsBehind) for (const h of this.hands) this.drawHand(c, h);
    c.drawImage(this.bg.ground, 0, 0);
    this.drawPickups(c);
    for (const h of this.hands) this.drawShadow(c, h);
    this.drawShots(c);
    this.drawMinions(c);
    if (this.state === 'requiem') requiemDrawWorld(c, this);
    this.drawPlayers(c);
    this.drawSpirit(c);
    this.drawDarkness(c);
    if (this.state === 'requiem') requiemDrawLight(c, this);
    if (!handsBehind) for (const h of this.hands) this.drawHand(c, h);
    this.drawTags(c);
    this.drawTelegraphs(c);
    this.drawDrops(c);
    this.drawBeams(c);
    this.drawBullets(c);
    this.drawParticles(c);
    this.drawEyeGlow(c);
    if (this.debug?.boxes) this.drawHitboxes(c);
    if (this.hurt > 0) {
      const g = c.createRadialGradient(480, 360, 200, 480, 360, 620);
      g.addColorStop(0, 'rgba(160,20,20,0)');
      g.addColorStop(1, `rgba(160,20,20,${.45 * this.hurt})`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,236,210,${Math.min(.85, this.flash)})`;
      c.fillRect(0, 0, W, H);
    }
    if (this.state === 'dead' || this.state === 'lost') {
      c.fillStyle = `rgba(0,0,0,${this.state === 'lost' ? .88 : clamp(this.stateT / 2.6, 0, .88)})`;
      c.fillRect(0, 0, W, H);
    }
    // el despertar empieza a oscuras y se aclara poco a poco
    if (this.state === 'intro' && this.introKind === 'awaken' && this.stateT < 2) {
      c.fillStyle = `rgba(0,0,0,${1 - ease(this.stateT / 2)})`;
      c.fillRect(0, 0, W, H);
    }
    c.restore();
    this.drawHud(c);
  }

  /** Depuración: zonas de impacto reales (jugador, cabeza y manos). */
  drawHitboxes(c) {
    c.save();
    c.lineWidth = 2;
    c.strokeStyle = '#00ff88';
    for (const P of this.players) {
      if (P.dead) continue;
      c.beginPath();
      c.arc(P.x, P.y + BODY.top, BODY.r, Math.PI, 0);
      c.arc(P.x, P.y + BODY.bot, BODY.r, 0, Math.PI);
      c.closePath();
      c.stroke();
    }
    // y las balas con el radio que cuenta
    c.strokeStyle = '#ffee00';
    for (const b of this.bullets) {
      c.beginPath();
      c.arc(b.x, b.y, b.r * GRACE, 0, TAU);
      c.stroke();
    }
    c.strokeStyle = '#00ff88';
    c.beginPath();
    c.ellipse(480, this.headY() + 28 * HEAD.s, 62, 76, 0, 0, TAU);
    c.stroke();
    for (const h of this.hands) {
      c.beginPath();
      c.arc(h.x, h.y - h.lift, 44 * h.scale, 0, TAU);
      c.stroke();
    }
    c.fillStyle = '#00ff88';
    c.font = '13px monospace';
    c.fillText(`${this.core ? 'HC · ' : ''}${this.state} · fase ${this.boss.phase} · vida ${Math.max(0, Math.ceil(this.boss.hp))}/${this.boss.max} · ${this.lastPattern === 'combo' ? this.lastCombo : this.lastPattern || '-'} · balas ${this.bullets.length} · ruina ${this.boss.decay.toFixed(2)}`, 12, H - 40);
    c.restore();
  }

  // ------------------------------------------------------------ depuración (?debug)
  /** Lanza un ataque concreto ahora mismo. */
  debugPattern(name) {
    this.debugSkipIntro();
    if (this.state === 'transition') {
      this.state = 'fight';
      this.boss.invuln = false;
    }
    if (typeof this[name] !== 'function' || this.state !== 'fight') return false;
    this.track = this[name]();
    this.trackWait = 0;
    this.lastPattern = name;
    return true;
  }
  /** Salta a una fase (deja la vida justo por debajo del umbral). */
  debugPhase(n) {
    if (this.state === 'intro') {
      this.stateT = 99;
      this.updateIntro();
    }
    if (this.state !== 'fight' || n <= this.boss.phase || n > this.phases) return;
    const cuts = this.phases === 4 ? [.75, .5, .25] : [2 / 3, 1 / 3];
    this.boss.hp = Math.floor(this.boss.max * cuts[n - 2]) - 1;
  }
  debugSkipIntro() {
    if (this.state !== 'intro') return;
    this.boss.rise = 1;
    this.stateT = 99;
    if (this.introKind === 'awaken') this.updateAwaken();
    else this.updateIntro();
    this.hands.forEach((h) => { h.enter = 1; h.alpha = 1; });
  }
  debugSummon() {
    this.debugSkipIntro();
    if (this.state === 'fight' || this.state === 'transition') this.startSummon(true);
  }
  debugKill() {
    this.debugSkipIntro();
    if (['fight', 'transition', 'summon'].includes(this.state)) this.bossDown();
  }
  debugDie() {
    this.debugSkipIntro();
    if (this.state === 'transition') this.state = 'fight';
    if (this.state === 'intro') return;
    const god = this.debug?.god;
    if (this.debug) this.debug.god = false;
    this.player.inv = this.player.ghost = 0;
    this.player.hp = 1;
    this.hit(1);
    if (this.debug) this.debug.god = god;
  }
  debugStunHands() {
    for (const h of this.hands) if (h.stun <= 0) this.stunHand(h);
  }

  /** Bruma que sube del abismo y oculta la parte baja del cuerpo de Mergo. */
  drawMist(c) {
    const g = c.createLinearGradient(0, 170, 0, EDGE + 6);
    g.addColorStop(0, 'rgba(8,5,5,0)');
    g.addColorStop(1, 'rgba(8,5,5,.82)');
    c.fillStyle = g;
    c.fillRect(0, 170, W, EDGE - 164);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const r = c.createRadialGradient(480, EDGE + 30, 10, 480, EDGE + 30, 380);
    r.addColorStop(0, `rgba(170,50,28,${.22 + .06 * Math.sin(this.t * 1.7)})`);
    r.addColorStop(1, 'rgba(170,50,28,0)');
    c.fillStyle = r;
    c.fillRect(80, EDGE - 350, 800, 380);
    c.restore();
  }

  drawSky(c) {
    // la luna roja sube detrás de Mergo a partir de la fase 2
    if (this.moon > .01) {
      const y = lerp(260, 92, this.moon);
      c.save();
      c.globalAlpha = this.moon;
      const g = c.createRadialGradient(480, y, 40, 480, y, 260);
      const pale = this.rq?.pale || 0, mix = (a, b) => Math.round(lerp(a, b, pale));
      g.addColorStop(0, `rgba(${mix(227, 196)},${mix(88, 210)},${mix(57, 232)},${.45 - .2 * pale})`);
      g.addColorStop(1, 'rgba(227,88,57,0)');
      c.fillStyle = g;
      c.fillRect(160, y - 260, 640, 520);
      c.fillStyle = `rgb(${mix(184, 214)},${mix(64, 220)},${mix(44, 228)})`;
      c.beginPath();
      c.arc(480, y, 96, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(80,16,12,.35)';
      c.beginPath();
      c.arc(452, y - 18, 22, 0, TAU);
      c.arc(512, y + 26, 14, 0, TAU);
      c.fill();
      c.restore();
    }
    // Hardcore, fase IV: el eclipse. Un disco negro se come la luna y deja una corona roja
    if (this.core && this.moon > .01) {
      const y = lerp(260, 92, this.moon), k = clamp(this.boss.decay * 1.6 - .6, 0, 1);
      if (k > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = `rgba(255,40,60,${.55 * k})`;
        c.lineWidth = 6 + 3 * Math.sin(this.t * 5);
        c.beginPath();
        c.arc(480, y, 100, 0, TAU);
        c.stroke();
        c.restore();
        c.fillStyle = '#050304';
        c.beginPath();
        c.arc(480 + (1 - k) * 150, y - (1 - k) * 30, 94, 0, TAU);
        c.fill();
      }
    }
    // en la fase 3 el aire se tiñe (en el Hardcore, más cuanto más se pudre la máscara)
    if (this.boss.phase >= 3) {
      const lift = 1 - (this.rq?.pale || 0); // en el desenlace el aire se limpia
      c.fillStyle = this.core ? `rgba(110,6,18,${(.1 + .12 * this.boss.decay) * lift})` : 'rgba(120,20,10,.10)';
      c.fillRect(0, 0, W, H);
    }
  }

  drawHead(ctx) {
    let c = ctx;
    const B = this.boss;
    if (B.gone && B.sink > 1.2) return;
    const hy = this.headY();
    // halo rojo para que la silueta se lea sobre el bosque oscuro
    const glow = c.createRadialGradient(480, hy, 30, 480, hy, 300);
    glow.addColorStop(0, `rgba(227,88,57,${.28 + B.charge * .3})`);
    glow.addColorStop(1, 'rgba(227,88,57,0)');
    c.fillStyle = glow;
    c.fillRect(180, hy - 300, 600, 600);
    // la cabeza se pinta aparte y el manto se funde con el claro (sin corte recto)
    const hc = this.headCanvas ||= Object.assign(document.createElement('canvas'), { width: W, height: 380 });
    const outer = c;
    c = hc.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, W, 380);
    c.save();
    c.translate(480, hy);
    let tilt = Math.sin(this.t * .7) * .025 + B.tired * (.07 + Math.sin(this.t * 4.4) * .015);
    // Hardcore: tics cada vez más bruscos y sacudidas en los espasmos
    if (this.core && !this.reduced) {
      const tic = B.decay > .45 && Math.sin(this.t * 2.3) > .93 ? Math.sin(this.t * 60) * .05 * B.decay : 0;
      tilt += tic + B.spasm * Math.sin(this.t * 47) * .09;
      c.translate(B.spasm * Math.sin(this.t * 61) * 7, 0);
    }
    c.rotate(tilt);
    c.scale(HEAD.s, HEAD.s);
    const poly = (color, pts) => {
      c.beginPath();
      for (const [x, y] of pts) c.lineTo(x, y);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    };
    const black = B.flash > 0 ? '#3b1d1a' : INK;
    const eyeRed = B.charge > 0 || B.phase >= 3 ? '#ff7a4d' : RED;
    if (!B.gone) {
      // cansado: jadea (respiración rápida y honda) y entorna los ojos
      const pant = (t) => breath(t * (1 + B.tired * 2.2)) * (1 + B.tired * .8);
      paintTitleHunter(c, poly, pant, this.t, Math.max(.02, B.eyes * (1 - B.tired * .6)), black, this.core && B.decay > .5 ? '#ff2d4d' : eyeRed, B.antler);
      if (B.crack > .02) this.drawCracks(c, B.crack);
      if (this.core) this.drawCurse(c, B.decay, pant(this.t) * 3.8);
    }
    c.restore();
    const fade = c.createLinearGradient(0, 300, 0, 370);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(0, 0, W, 380);
    outer.save();
    if (B.gone) outer.globalAlpha = Math.max(0, 1 - B.sink);
    outer.drawImage(hc, 0, 0);
    // la maldición deja una imagen fantasma que se separa a tirones
    if (this.core && !this.reduced && !B.gone && B.decay > .55 && (Math.sin(this.t * 9.3) > .6 || B.spasm > .1)) {
      outer.globalCompositeOperation = 'lighter';
      outer.globalAlpha = .16 + .2 * B.decay;
      outer.filter = 'sepia(1) saturate(6) hue-rotate(-40deg)';
      outer.drawImage(hc, rnd(-9, 9) * B.decay, rnd(-3, 3));
      outer.filter = 'none';
    }
    outer.restore();
  }

  /**
   * Hardcore: la máscara se pudre por capas según `k` (0–1, la vida perdida).
   * Coordenadas de la máscara (sin escalar): ojos en (±21, 13), boca en y≈56. `lift` sigue la respiración.
   */
  drawCurse(c, k, lift) {
    if (k < .04) return;
    const t = this.t, B = this.boss;
    c.save();
    c.translate(0, -lift);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // grietas también en la mitad izquierda
    const k2 = clamp((k - .25) / .5, 0, 1);
    if (k2 > 0) {
      c.save();
      c.scale(-1, 1);
      this.drawCracks(c, k2);
      c.restore();
    }
    // lágrimas de brea que gotean de los ojos y se alargan
    const tear = clamp(k / .3, 0, 1);
    for (const side of [-1, 1]) {
      const x0 = side * 21, len = (14 + 62 * k) * tear;
      const wob = Math.sin(t * 1.3 + side) * 2;
      c.strokeStyle = '#120507';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x0, 20);
      c.quadraticCurveTo(x0 + wob + side * 3, 20 + len * .5, x0 - side * 2 + wob, 20 + len);
      c.stroke();
      c.strokeStyle = `rgba(255,45,77,${.35 + .25 * Math.sin(t * 4 + side)})`;
      c.lineWidth = 1.5;
      c.stroke();
      const drip = (t * .7 + (side > 0 ? .5 : 0)) % 1;
      c.fillStyle = '#120507';
      c.beginPath();
      c.arc(x0 - side * 2 + wob, 20 + len + drip * 26, 3.2 * (1 - drip * .5), 0, TAU);
      c.fill();
    }
    // un trozo de la mejilla se desprende y deja ver carne que late
    const hole = clamp((k - .32) / .3, 0, 1);
    if (hole > 0) {
      const pulse = .6 + .4 * Math.sin(t * 6.5);
      c.save();
      c.translate(25, 40);
      c.scale(.35 + .5 * hole, .35 + .5 * hole);
      c.beginPath();
      [[-8, -14], [9, -19], [16, -3], [10, 15], [-4, 20], [-13, 6]].forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fillStyle = '#1c0306';
      c.fill();
      const g = c.createRadialGradient(1, 0, 1, 1, 0, 18);
      g.addColorStop(0, `rgba(255,70,80,${.85 * pulse})`);
      g.addColorStop(1, 'rgba(120,0,20,0)');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.stroke();
      c.restore();
    }
    // venas rojas que se extienden por el hueso desde la herida
    const vein = clamp((k - .5) / .3, 0, 1);
    if (vein > 0) {
      c.strokeStyle = `rgba(255,40,64,${(.45 + .35 * Math.sin(t * 6.5)) * vein})`;
      c.lineWidth = 1.6;
      for (const pts of [[[24, 30], [12, 20], [4, 22], [-6, 12]], [[30, 50], [22, 62], [10, 66], [2, 76]], [[38, 26], [42, 8], [36, -10]], [[18, 44], [4, 44], [-10, 52], [-24, 48]]]) {
        c.beginPath();
        const n = Math.max(2, Math.ceil(pts.length * vein));
        pts.slice(0, n).forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      }
    }
    // la mandíbula se raja: de grieta a fauces (y se abre del todo en «Las fauces»)
    const jaw = Math.max(clamp((k - .62) / .3, 0, 1) * .45, B.maw);
    if (jaw > .02) {
      const wd = 10 + 16 * jaw, ht = 4 + 24 * jaw;
      c.fillStyle = '#0b0204';
      c.beginPath();
      c.moveTo(-wd, 58);
      c.lineTo(-wd * .4, 58 + ht * .35);
      c.lineTo(0, 58 + ht);
      c.lineTo(wd * .4, 58 + ht * .35);
      c.lineTo(wd, 58);
      c.lineTo(0, 54);
      c.closePath();
      c.fill();
      const g = c.createRadialGradient(0, 58 + ht * .4, 1, 0, 58 + ht * .4, wd);
      g.addColorStop(0, `rgba(255,50,70,${.75 * jaw})`);
      g.addColorStop(1, 'rgba(255,50,70,0)');
      c.fillStyle = g;
      c.fill();
      c.fillStyle = '#dbcfac';
      for (let i = -2; i <= 2; i++) {
        const x = i * wd * .34;
        c.beginPath();
        c.moveTo(x - 2.4, 57);
        c.lineTo(x + 2.4, 57);
        c.lineTo(x, 57 + 5 + 5 * jaw);
        c.closePath();
        c.fill();
      }
    }
    // al final se abre un tercer ojo en la frente
    const third = clamp((k - .82) / .15, 0, 1);
    if (third > 0) {
      const ap = third * (.7 + .3 * Math.sin(t * 3)) * (B.eyes || 1);
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(0, -10, 4.5, 11 * third, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#ff2d4d';
      c.beginPath();
      c.ellipse(0, -10, 2, 9 * ap, 0, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  drawCracks(c, k) {
    const lines = [
      [[0, -26], [6, -6], [-4, 14], [8, 36], [2, 62]],
      [[6, -6], [24, -14], [38, -6]],
      [[-4, 14], [-22, 22], [-34, 40]],
      [[8, 36], [26, 44], [30, 66]],
      [[2, 62], [-10, 74]],
    ];
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const n = Math.ceil(lines.length * k);
    for (let i = 0; i < n; i++) {
      const pts = lines[i];
      c.beginPath();
      pts.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.strokeStyle = `rgba(255,120,70,${.5 + .4 * Math.sin(this.t * 6 + i)})`;
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.stroke();
    }
    c.restore();
  }

  drawEyeGlow(c) {
    const B = this.boss;
    if (B.gone || B.eyes < .1) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const r = 18 + B.charge * 30 + (B.phase >= 3 ? 8 : 0) + (this.core ? 14 * B.decay + B.spasm * 20 : 0);
    for (const e of this.eyes()) {
      const g = c.createRadialGradient(e.x, e.y, 1, e.x, e.y, r);
      g.addColorStop(0, `rgba(255,140,90,${.55 * B.eyes})`);
      g.addColorStop(1, 'rgba(255,80,40,0)');
      c.fillStyle = g;
      c.fillRect(e.x - r, e.y - r, r * 2, r * 2);
    }
    c.restore();
  }

  drawShadow(c, h) {
    if (h.alpha < .02) return;
    const s = 1 + h.lift / 160;
    c.fillStyle = `rgba(0,0,0,${(.42 - h.lift / 500) * h.alpha})`;
    c.beginPath();
    c.ellipse(h.x, h.y + 8, 44 * s, 22 * s, 0, 0, TAU);
    c.fill();
  }

  drawHand(c, h) {
    if (h.alpha < .02) return;
    const enter = (1 - h.enter) * 520 * h.side;
    c.save();
    c.globalAlpha = h.alpha * (h.stun > 0 ? .55 + .2 * Math.sin(this.t * 10) : 1);
    c.translate(h.x + (this.state === 'intro' ? enter : 0), h.y - h.lift);
    const tilt = h.mode === 'sweep' ? -h.side * .9 : h.mode === 'move' ? -h.side * .5 : h.side * -.18;
    c.rotate(Math.PI + tilt + Math.sin(this.t * 2 + h.side) * .04);
    const sc = .5 * h.scale;
    c.scale(sc, sc);
    if (h.flash > 0) c.filter = 'brightness(2.2)';
    const sx = .62 + .38 * h.open;
    palm(c, 80 * h.side * sx, 40, h.side, sx, 1, 0);
    c.filter = 'none';
    c.restore();
  }

  drawPlayers(c) {
    for (const P of [...this.players].sort((a, b) => a.y - b.y)) this.drawPlayer(c, P);
  }

  drawPlayer(c, P = this.player) {
    // en el desenlace los caídos vuelven un momento, pálidos, y se van con Aldren
    if (this.state === 'requiem' && P.dead) {
      const a = ghostAlpha(this.stateT);
      if (a < .01) return;
      c.save();
      c.globalAlpha = a * .5;
      c.filter = 'grayscale(1) brightness(1.8) sepia(.35) hue-rotate(170deg)';
      this.drawPlayerBody(c, P, true);
      c.restore();
      return;
    }
    this.drawPlayerBody(c, P, false);
  }

  /** Luz del farolillo y sombra en el suelo. */
  drawLantern(c, P) {
    const lr = 150 * P.light + 20;
    const g = c.createRadialGradient(P.x, P.y, 4, P.x, P.y, lr);
    g.addColorStop(0, `rgba(255,190,110,${.28 * P.light * (this.coop && P !== this.player ? .7 : 1)})`);
    g.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = g;
    c.fillRect(P.x - lr, P.y - lr, lr * 2, lr * 2);
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.beginPath();
    c.ellipse(P.x, P.y + 14, 18, 8, 0, 0, TAU);
    c.fill();
  }

  drawPlayerBody(c, P, ghost) {
    if ((this.state === 'dead' && this.stateT > 2.4) || this.state === 'lost') return;
    if (this.coop && P.dead && !ghost) return;
    if (!ghost) this.drawLantern(c, P);
    const blink = P.inv > 0 && Math.floor(P.inv * 14) % 2 === 0;
    const hold = this.hasWeapon && !P.showoff && P.down < .05 && this.state !== 'requiem';
    const up = Math.sin(P.face) < -.2;
    const hp = this.heldPos(P);
    if (!blink) {
      // los brazos los dibujo yo: sujetando el arma al apuntar y alzados al recibirla
      const arms = hold || P.showoff > 0;
      // la bufanda de Aldren (Crónicas), solo en el propio superviviente
      this.scarfLook ??= Chronicles.wearingScarf() ? { scarf: true } : null;
      paintActor(this.actx, 'forest', P.slot, false, P.face, P.phase, P.stride, false, null, arms, P === this.player ? this.scarfLook : null);
      if (arms) this.paintArms(P, hp, up);
      if (hold && up) this.drawWeapon(c, hp.x, hp.y, hp.ang, .72 * ACT_K);
      c.save();
      if (P.ghost > 0) c.globalAlpha = .55;
      // tumbado al despertar: el sprite gira y se apoya en el suelo
      c.translate(P.x, P.y - 8 * ACT_K + P.down * 12);
      c.rotate(P.down * Math.PI / 2 * .92);
      c.drawImage(this.actor, -ACTOR / 2, -ACTOR / 2, ACTOR, ACTOR);
      c.restore();
      if (hold && !up) this.drawWeapon(c, hp.x, hp.y, hp.ang, .72 * ACT_K);
    }
    // lo alza sobre la cabeza al recogerlo, como un objeto obtenido
    if (P.showoff > 0) {
      const y = P.y - 52 - Math.sin(this.t * 3) * 2 - P.showoff * 4;
      c.save();
      c.globalAlpha = P.showoff;
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) {
        const a = this.t * .6 + (i * TAU) / 8;
        c.fillStyle = 'rgba(120,210,255,.12)';
        c.beginPath();
        c.moveTo(P.x, y);
        c.arc(P.x, y, 100, a - .12, a + .12);
        c.closePath();
        c.fill();
      }
      c.restore();
      this.drawWeapon(c, P.x, y, 0, 1.5);
    }
    // centro del cuerpo; con balas cerca asoma el contorno de la zona que de verdad recibe daño
    const col = SLOT_COLORS[P.slot] || '#4fc3f7';
    let near = 1e9;
    for (const b of this.bullets) near = Math.min(near, bodyDist(P, b.x, b.y) - b.r);
    const warn = clamp(1 - (near - 10) / 70, 0, 1);
    if (warn > 0 && !this.state === 'requiem') {
      c.save();
      c.globalAlpha = .55 * warn;
      c.strokeStyle = col;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(P.x, P.y + BODY.top, BODY.r, Math.PI, 0);
      c.arc(P.x, P.y + BODY.bot, BODY.r, 0, Math.PI);
      c.closePath();
      c.stroke();
      c.restore();
    }
    if (this.state === 'requiem') return;
    c.fillStyle = '#ffffff';
    c.strokeStyle = col;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(P.x, P.y + (BODY.top + BODY.bot) / 2, 4, 0, TAU);
    c.fill();
    c.stroke();
  }

  /** Cooperativo: nombres sobre los jugadores y aviso de quien está atrapado. */
  drawTags(c) {
    if (!this.coop || this.state === 'lost' || this.state === 'requiem' || (this.state === 'dead' && this.stateT > 2.4)) return;
    c.save();
    c.textAlign = 'center';
    c.lineJoin = 'round';
    for (const P of this.players) {
      if (P.dead) continue;
      const nm = (P.name || `J${P.slot + 1}`).slice(0, 12);
      c.font = `15px ${FONT}`;
      c.globalAlpha = P === this.player ? .7 : 1;
      c.lineWidth = 4;
      c.strokeStyle = INK;
      c.strokeText(nm, P.x, P.y - 50);
      c.fillStyle = SLOT_COLORS[P.slot] || BONE;
      c.fillText(nm, P.x, P.y - 50);
      c.globalAlpha = 1;
      if (P.held) {
        const h = P.held, pulse = .6 + .4 * Math.sin(this.t * 14), w = 70, max = this.holdMax();
        c.font = `19px ${FONT}`;
        c.fillStyle = `rgba(255,${120 + 80 * pulse | 0},90,1)`;
        c.strokeStyle = INK;
        c.lineWidth = 5;
        c.strokeText('¡ATRAPADO!', P.x, P.y - 78);
        c.fillText('¡ATRAPADO!', P.x, P.y - 78);
        c.fillStyle = INK;
        c.fillRect(P.x - w / 2 - 2, P.y - 72, w + 4, 10);
        c.fillStyle = '#e0d6b4';
        c.fillRect(P.x - w / 2, P.y - 70, (w * clamp(h.hp / max, 0, 1)), 6);
      }
    }
    c.restore();
  }

  holdMax() {
    return Math.max(6, Math.round(this.cfg.handHp * .45));
  }

  drawShots(c) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    // invitado: mis disparos se dibujan en local (al instante) y no los del anfitrión
    const list = this.coop && !this.isHost ? this.shots.filter((s) => s.o !== this.player.slot).concat(this.myShots) : this.shots;
    for (const s of list) {
      const a = Math.atan2(s.vy, s.vx);
      // fuego de ánimas: azul pálido, bien distinto de las brasas de Mergo
      c.strokeStyle = 'rgba(110,210,255,.38)';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(s.x, s.y);
      c.lineTo(s.x - Math.cos(a) * 22, s.y - Math.sin(a) * 22);
      c.stroke();
      c.fillStyle = 'rgba(120,220,255,.35)';
      c.beginPath();
      c.arc(s.x, s.y, 8, 0, TAU);
      c.fill();
      c.fillStyle = '#e6fbff';
      c.beginPath();
      c.arc(s.x, s.y, 4.5, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  drawPickups(c) {
    for (const h of this.pickups) {
      const y = h.y - 6 + Math.sin(h.t * 4) * 4;
      if (h.t > 11 && Math.floor(h.t * 8) % 2) continue;
      const g = c.createRadialGradient(h.x, y, 2, h.x, y, 34);
      g.addColorStop(0, 'rgba(255,107,107,.5)');
      g.addColorStop(1, 'rgba(255,107,107,0)');
      c.fillStyle = g;
      c.fillRect(h.x - 34, y - 34, 68, 68);
      this.heart(c, h.x, y, 12, 1);
    }
  }

  drawDarkness(c) {
    if (this.coop) return this.drawDarknessCoop(c);
    const P = this.player;
    const inner = (this.state === 'dead' || this.state === 'lost' ? 140 * P.light : 150) + 10;
    const outer = lerp(680, 300, this.dark);
    const alpha = lerp(.55, .94, this.dark);
    const g = c.createRadialGradient(P.x, P.y, inner, P.x, P.y, outer);
    g.addColorStop(0, 'rgba(4,7,6,0)');
    g.addColorStop(1, `rgba(4,7,6,${alpha})`);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // en la oscuridad del Difícil la máscara sigue asomando, tenue
    if (this.dark > .05 && this.headCanvas && !this.boss.gone) {
      c.save();
      c.globalAlpha = .45 * this.dark;
      c.drawImage(this.headCanvas, 0, 0);
      c.restore();
    }
  }

  /** Cooperativo: la oscuridad deja un claro de luz alrededor de cada jugador vivo. */
  drawDarknessCoop(c) {
    const dk = this.darkCv ||= Object.assign(document.createElement('canvas'), { width: W, height: H });
    const d = dk.getContext('2d');
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W, H);
    const outer = lerp(680, 300, this.dark), alpha = lerp(.55, .94, this.dark);
    d.fillStyle = `rgba(4,7,6,${alpha})`;
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out';
    const over = this.state === 'dead' || this.state === 'lost';
    for (const P of this.players) {
      if (P.dead && !over) continue;
      const inner = (over ? 140 * P.light : 150) + 10;
      const g = d.createRadialGradient(P.x, P.y, inner, P.x, P.y, Math.max(inner + 10, outer));
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g;
      d.fillRect(0, 0, W, H);
    }
    c.drawImage(dk, 0, 0);
    if (this.dark > .05 && this.headCanvas && !this.boss.gone) {
      c.save();
      c.globalAlpha = .45 * this.dark;
      c.drawImage(this.headCanvas, 0, 0);
      c.restore();
    }
  }

  drawTelegraphs(c) {
    this.drawCoopTelegraphs(c);
    for (const t of this.tels) {
      const p = clamp(t.t / t.dur, 0, 1), pulse = .5 + .5 * Math.sin(this.t * 18);
      if (t.kind === 'circle') {
        c.fillStyle = `rgba(227,88,57,${.07 + .1 * p})`;
        c.beginPath();
        c.arc(t.x, t.y, t.r, 0, TAU);
        c.fill();
        c.fillStyle = `rgba(227,88,57,${.18 + .12 * pulse * p})`;
        c.beginPath();
        c.arc(t.x, t.y, t.r * p, 0, TAU);
        c.fill();
        c.strokeStyle = `rgba(255,140,100,${.5 + .4 * p})`;
        c.lineWidth = 2.5;
        c.setLineDash([10, 8]);
        c.lineDashOffset = -this.t * 40;
        c.beginPath();
        c.arc(t.x, t.y, t.r, 0, TAU);
        c.stroke();
        c.setLineDash([]);
      } else if (t.kind === 'gap') {
        // el pasillo seguro por el que bajará el hueco de Las fauces
        c.fillStyle = `rgba(255,220,190,${.05 + .07 * p})`;
        c.fillRect(t.x - t.r, BOUNDS.y0 - 20, t.r * 2, H - BOUNDS.y0 + 20);
        c.fillStyle = `rgba(200,20,50,${.07 + .12 * p})`;
        c.fillRect(0, BOUNDS.y0 - 20, t.x - t.r, H);
        c.fillRect(t.x + t.r, BOUNDS.y0 - 20, W, H);
        c.strokeStyle = `rgba(255,60,80,${.45 + .45 * pulse * p})`;
        c.lineWidth = 2.5;
        c.setLineDash([14, 10]);
        c.lineDashOffset = this.t * 70;
        for (const x of [t.x - t.r, t.x + t.r]) {
          c.beginPath();
          c.moveTo(x, BOUNDS.y0 - 20);
          c.lineTo(x, H);
          c.stroke();
        }
        c.setLineDash([]);
      } else if (t.kind === 'band') {
        c.fillStyle = `rgba(227,88,57,${.08 + .14 * p})`;
        c.fillRect(0, t.y - t.h / 2, W, t.h);
        c.strokeStyle = `rgba(255,140,100,${.4 + .5 * pulse * p})`;
        c.lineWidth = 2;
        c.setLineDash([16, 10]);
        c.lineDashOffset = -this.t * 80;
        for (const y of [t.y - t.h / 2, t.y + t.h / 2]) {
          c.beginPath();
          c.moveTo(0, y);
          c.lineTo(W, y);
          c.stroke();
        }
        c.setLineDash([]);
      }
    }
  }

  /** Sellos del Aullido y cadenas de las almas encadenadas (cooperativo). */
  drawCoopTelegraphs(c) {
    for (const sl of this.seals) {
      const p = clamp(sl.t / sl.dur, 0, 1), pulse = .5 + .5 * Math.sin(this.t * 14);
      c.save();
      c.fillStyle = `rgba(90,190,255,${.1 + .14 * p})`;
      c.beginPath();
      c.arc(sl.x, sl.y, sl.r, 0, TAU);
      c.fill();
      c.strokeStyle = `rgba(160,230,255,${.55 + .4 * pulse * p})`;
      c.lineWidth = 3;
      c.setLineDash([12, 8]);
      c.lineDashOffset = this.t * 30;
      c.beginPath();
      c.arc(sl.x, sl.y, sl.r, 0, TAU);
      c.stroke();
      c.setLineDash([]);
      // el sigilo: ocho astas y un anillo que se cierra hasta el estallido
      c.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + this.t * .4;
        c.beginPath();
        c.moveTo(sl.x + Math.cos(a) * sl.r * .35, sl.y + Math.sin(a) * sl.r * .35);
        c.lineTo(sl.x + Math.cos(a) * sl.r * .8, sl.y + Math.sin(a) * sl.r * .8);
        c.stroke();
      }
      c.strokeStyle = `rgba(255,255,255,${.4 + .4 * p})`;
      c.beginPath();
      c.arc(sl.x, sl.y, sl.r * (1 - p * .85), 0, TAU);
      c.stroke();
      c.restore();
    }
    for (const L of this.links) {
      if (!L.a || !L.b || L.a.dead || L.b.dead) continue;
      const ax = L.a.x, ay = L.a.y - 6, bx = L.b.x, by = L.b.y - 6;
      const active = L.t > L.warn, col = L.tense ? '255,90,60' : '150,225,255';
      c.save();
      c.lineCap = 'round';
      if (!active) {
        c.strokeStyle = `rgba(${col},${.3 + .3 * Math.sin(this.t * 20) ** 2})`;
        c.lineWidth = 2;
        c.setLineDash([8, 8]);
      } else {
        c.shadowColor = `rgba(${col},.9)`;
        c.shadowBlur = L.tense ? 14 : 6;
        c.strokeStyle = `rgba(${col},.95)`;
        c.lineWidth = L.tense ? 5 : 3;
        c.setLineDash([10, 5]);
      }
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.stroke();
      if (L.tense) {
        c.setLineDash([]);
        c.shadowBlur = 0;
        c.font = `20px ${FONT}`;
        c.textAlign = 'center';
        c.fillStyle = '#ffb39a';
        c.strokeStyle = INK;
        c.lineWidth = 4;
        c.strokeText('¡JUNTOS!', (ax + bx) / 2, (ay + by) / 2 - 12);
        c.fillText('¡JUNTOS!', (ax + bx) / 2, (ay + by) / 2 - 12);
      }
      c.restore();
    }
  }

  drawDrops(c) {
    for (const d of this.drops) {
      const p = clamp(d.t / d.dur, 0, 1);
      if (d.kind === 'rune') {
        // runa del eclipse: un rombo que gira y se enciende antes de disparar
        c.save();
        c.translate(d.x, d.y);
        c.rotate(this.t * 3 + d.x);
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = `rgba(255,45,77,${.3 + .6 * p})`;
        c.lineWidth = 2;
        const r = 8 + 8 * p;
        c.beginPath();
        c.moveTo(0, -r);
        c.lineTo(r * .7, 0);
        c.lineTo(0, r);
        c.lineTo(-r * .7, 0);
        c.closePath();
        c.stroke();
        c.fillStyle = `rgba(255,90,110,${.15 + .5 * p * p})`;
        c.fill();
        c.restore();
        continue;
      }
      const col = d.kind === 'echo' ? '120,200,230' : d.kind === 'blood' ? '200,20,48' : '227,88,57';
      c.fillStyle = `rgba(${col},${.08 + .16 * p})`;
      c.beginPath();
      c.arc(d.x, d.y, d.r, 0, TAU);
      c.fill();
      c.strokeStyle = `rgba(${col},${.5 + .4 * p})`;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(d.x, d.y, d.r * (1 - p) + 4, 0, TAU);
      c.stroke();
      c.beginPath();
      c.arc(d.x, d.y, d.r, 0, TAU);
      c.stroke();
      const fall = clamp((d.t - (d.dur - .3)) / .3, 0, 1);
      if (fall > 0) {
        const y = d.y - (1 - fall) * 320;
        c.save();
        c.translate(d.x, y);
        if (d.kind === 'blood') {
          // gota de sangre negra que cae
          c.fillStyle = '#2a0610';
          c.beginPath();
          c.moveTo(0, -24);
          c.quadraticCurveTo(12, 4, 0, 12);
          c.quadraticCurveTo(-12, 4, 0, -24);
          c.fill();
          c.strokeStyle = 'rgba(255,45,77,.8)';
          c.lineWidth = 2;
          c.stroke();
        } else if (d.kind === 'shard') {
          // punta de asta que cae
          c.rotate(.3);
          c.fillStyle = INK;
          c.beginPath();
          c.moveTo(0, 26);
          c.lineTo(-9, -20);
          c.lineTo(-2, -34);
          c.lineTo(7, -18);
          c.closePath();
          c.fill();
          c.strokeStyle = 'rgba(255,120,70,.8)';
          c.lineWidth = 2;
          c.stroke();
        } else {
          c.globalAlpha = .55;
          c.rotate(Math.PI);
          c.scale(.42, .42);
          palm(c, 80, 40, 1, .5, 1, 0);
        }
        c.restore();
      }
    }
  }

  drawBeams(c) {
    const o = this.mouth();
    for (const b of this.beams) {
      const active = b.t > b.warn;
      const x2 = o.x + Math.cos(b.ang) * 1100, y2 = o.y + Math.sin(b.ang) * 1100;
      c.save();
      c.lineCap = 'round';
      if (!active) {
        c.strokeStyle = `rgba(255,120,80,${.25 + .35 * Math.sin(this.t * 20) ** 2})`;
        c.lineWidth = 2;
        c.setLineDash([12, 10]);
        c.beginPath();
        c.moveTo(o.x, o.y);
        c.lineTo(x2, y2);
        c.stroke();
      } else {
        const fade = clamp((b.warn + b.dur - b.t) / .25, 0, 1);
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = this.core ? `rgba(210,20,55,${.4 * fade})` : `rgba(227,88,57,${.35 * fade})`;
        c.lineWidth = this.core ? 44 + 6 * Math.sin(this.t * 30) : 40;
        c.beginPath();
        c.moveTo(o.x, o.y);
        c.lineTo(x2, y2);
        c.stroke();
        c.strokeStyle = this.core ? `rgba(255,200,210,${.9 * fade})` : `rgba(255,220,190,${.9 * fade})`;
        c.lineWidth = 12;
        c.stroke();
      }
      c.restore();
    }
  }

  drawBullets(c) {
    for (const b of this.bullets) {
      if (b.kind === 'curse') {
        // maldición: núcleo negro con anillo carmesí (se distingue de las brasas y del hueso)
        c.fillStyle = 'rgba(200,16,52,.26)';
        c.beginPath();
        c.arc(b.x, b.y, b.r * 2, 0, TAU);
        c.fill();
        c.fillStyle = '#ff2d4d';
        c.beginPath();
        c.arc(b.x, b.y, b.r + 2.5, 0, TAU);
        c.fill();
        c.fillStyle = '#1a0309';
        c.beginPath();
        c.arc(b.x, b.y, b.r - .5, 0, TAU);
        c.fill();
        c.fillStyle = '#ff9aaa';
        c.beginPath();
        c.arc(b.x, b.y, b.r * .3, 0, TAU);
        c.fill();
        continue;
      }
      const bone = b.kind === 'bone';
      c.fillStyle = bone ? 'rgba(219,207,172,.22)' : 'rgba(255,110,60,.28)';
      c.beginPath();
      c.arc(b.x, b.y, b.r * 1.9, 0, TAU);
      c.fill();
      c.fillStyle = INK;
      c.beginPath();
      c.arc(b.x, b.y, b.r + 2, 0, TAU);
      c.fill();
      c.fillStyle = bone ? BONE : '#ff7a45';
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, TAU);
      c.fill();
      c.fillStyle = bone ? '#ffffff' : '#ffe1a8';
      c.beginPath();
      c.arc(b.x, b.y, b.r * .42, 0, TAU);
      c.fill();
    }
  }

  drawParticles(c) {
    c.save();
    for (const p of this.parts) {
      const a = clamp(p.life / (p.max || 1), 0, 1);
      if (p.shard) {
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = a;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        c.beginPath();
        c.moveTo(-p.size, -p.size * .4);
        c.lineTo(p.size * .8, -p.size * .7);
        c.lineTo(p.size * .5, p.size * .6);
        c.closePath();
        c.fill();
        c.restore();
        continue;
      }
      c.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
      c.globalAlpha = a;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  heart(c, x, y, s, fill) {
    const path = () => {
      c.beginPath();
      c.moveTo(x, y + s * .9);
      c.bezierCurveTo(x - s * 1.4, y - s * .1, x - s * .7, y - s * 1.1, x, y - s * .45);
      c.bezierCurveTo(x + s * .7, y - s * 1.1, x + s * 1.4, y - s * .1, x, y + s * .9);
      c.closePath();
    };
    path();
    c.fillStyle = '#1b1414';
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = INK;
    c.stroke();
    if (fill > 0) {
      c.save();
      path();
      c.clip();
      c.fillStyle = '#e0443a';
      c.fillRect(x - s * 1.5, y - s * 1.2, s * 3 * (fill >= 1 ? 1 : .5), s * 2.4);
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.beginPath();
      c.arc(x - s * .45, y - s * .3, s * .25, 0, TAU);
      c.fill();
      c.restore();
    }
    path();
    c.strokeStyle = BONE;
    c.lineWidth = 1.5;
    c.stroke();
  }

  drawHud(c) {
    if (this.state === 'requiem' && this.rq) return requiemOverlay(c, this);
    const P = this.player, B = this.boss;
    // corazones (medios corazones); en el despertar aparecen con el rugido
    c.save();
    c.globalAlpha = this.hud;
    for (let i = 0; i < P.max / 2; i++) {
      const v = clamp(P.hp - i * 2, 0, 2) / 2;
      this.heart(c, 34 + i * 38, 34, 13, v);
    }
    if (this.coop) {
      // marca de color de cada jugador y la vida de los compañeros
      c.fillStyle = SLOT_COLORS[P.slot];
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(11, 34, 5, 0, TAU);
      c.fill();
      c.stroke();
      let ry = 70;
      c.textAlign = 'left';
      c.font = `15px ${FONT}`;
      for (const O of this.players) {
        if (O === P) continue;
        c.fillStyle = SLOT_COLORS[O.slot];
        c.beginPath();
        c.arc(14, ry, 5, 0, TAU);
        c.fill();
        c.stroke();
        c.fillStyle = O.dead ? '#7c7566' : BONE;
        c.fillText((O.name || `J${O.slot + 1}`).slice(0, 10), 26, ry + 5);
        if (O.dead) c.fillText('caído', 120, ry + 5);
        else for (let i = 0; i < O.max / 2; i++) this.heart(c, 128 + i * 19, ry, 7, clamp(O.hp - i * 2, 0, 2) / 2);
        ry += 25;
      }
    }
    c.restore();
    if (this.coop && P.dead && ['fight', 'summon', 'transition'].includes(this.state)) {
      c.save();
      c.textAlign = 'center';
      c.font = `22px ${FONT}`;
      c.fillStyle = 'rgba(16,22,21,.8)';
      c.fillRect(230, H - 96, 500, 40);
      c.fillStyle = BONE;
      c.fillText('HAS CAÍDO · Mira cómo acaba el combate', 480, H - 68);
      c.restore();
    }
    this.drawSubtitle(c);
    // barra de Mergo
    const show = this.state === 'intro' ? clamp((this.stateT - (this.introKind === 'awaken' ? 16.2 : 3)) / .6, 0, 1) : 1;
    if (show > 0 && this.state !== 'won' && this.state !== 'lost') {
      c.save();
      c.globalAlpha = show;
      const x = 230, y = 22, w = 500, h = 14;
      c.font = `22px ${FONT}`;
      c.textAlign = 'center';
      c.fillStyle = BONE;
      const lvl = this.core ? 'HARDCORE' : 'DIFÍCIL';
      c.fillText(this.coop ? `MERGO · ${lvl} · ${this.players.length} JUGADORES` : this.hard ? `MERGO · ${lvl}` : 'MERGO', 480, y - 2);
      c.fillStyle = INK;
      c.fillRect(x - 3, y + 4, w + 6, h + 6);
      c.fillStyle = '#3a1a16';
      c.fillRect(x, y + 7, w, h);
      c.fillStyle = B.flash > 0 ? '#ffb39a' : this.core ? '#c81e3a' : RED;
      c.fillRect(x, y + 7, (w * Math.max(0, B.hp)) / B.max, h);
      c.fillStyle = INK;
      for (const f of this.phases === 4 ? [.25, .5, .75] : [1 / 3, 2 / 3]) c.fillRect(x + w * f - 1.5, y + 5, 3, h + 4);
      c.restore();
    }
    // la Manada: cuántos mini Mergos quedan
    if (this.state === 'summon' && this.summon) {
      c.save();
      c.textAlign = 'center';
      c.font = `18px ${FONT}`;
      c.fillStyle = '#ffb39a';
      c.fillText(`LA MANADA · quedan ${this.summon.left + this.minions.length}`, 480, 64);
      c.restore();
    }
    // títulos (presentación y fases)
    const bn = this.banner;
    const dur = bn?.dur || 2.4;
    if (bn && bn.glitch && bn.t < dur) this.drawGlitchBanner(c, bn, dur);
    else if (bn && bn.t < dur) {
      const a = clamp(bn.t / .25, 0, 1) * clamp((dur - bn.t) / .5, 0, 1);
      const slide = this.reduced ? 0 : (1 - ease(bn.t / .4)) * 60;
      c.save();
      c.globalAlpha = a;
      c.translate(480 - slide, bn.y ?? (bn.big ? 400 : 420));
      c.rotate(-.04);
      c.fillStyle = 'rgba(16,22,21,.85)';
      c.fillRect(-340, -50, 680, 92);
      c.fillStyle = RED;
      c.fillRect(-340, 34, 680, 8);
      c.textAlign = 'center';
      c.fillStyle = BONE;
      c.font = `${bn.big ? 64 : 40}px ${FONT}`;
      c.fillText(bn.title, 0, bn.big ? 8 : 0);
      c.font = `italic 600 17px system-ui, sans-serif`;
      c.fillStyle = '#f0b9a8';
      c.fillText(bn.sub, 0, bn.big ? 30 : 26);
      c.restore();
    }
    // controles al empezar
    if (this.hint > 0) {
      c.save();
      c.globalAlpha = clamp(this.hint, 0, 1) * .9;
      c.textAlign = 'center';
      c.font = '600 15px system-ui, sans-serif';
      c.fillStyle = BONE;
      c.fillText(this.touch
        ? 'Izquierda: moverte · Derecha: apuntar y disparar · Toque corto: esquivar'
        : `WASD: moverte · Flechas o clic: disparar · Espacio: esquivar · Esc: ${this.coop ? 'menú' : 'pausa'}`, 480, H - 14);
      c.restore();
    }
    // sticks táctiles
    if (this.touch) {
      for (const st of [this.sticks.move, this.sticks.aim]) {
        if (!st) continue;
        c.strokeStyle = 'rgba(219,207,172,.35)';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(st.sx, st.sy, 50, 0, TAU);
        c.stroke();
        const dx = st.x - st.sx, dy = st.y - st.sy, l = Math.hypot(dx, dy) || 1, m = Math.min(l, 50);
        c.fillStyle = 'rgba(219,207,172,.4)';
        c.beginPath();
        c.arc(st.sx + (dx / l) * m, st.sy + (dy / l) * m, 20, 0, TAU);
        c.fill();
      }
    }
  }
}

// ------------------------------------------------------------ lobby del cooperativo
let lobbyArena = null;

/** Vida y Manada de Mergo según el número de jugadores (para mostrarlo en la lobby). */
export function coopStats(n, core = false) {
  const c = n > 1 ? coopCfg(n, core) : MODES[core ? 'core' : 'hard'];
  return { hp: c.bossHp, hand: c.handHp, summons: c.summons[2] + c.summons[3] };
}

/** Fondo de la lobby: el abismo de Mergo con su máscara asomando, respirando, y brasas. */
export function paintMergoBackdrop(cv, t) {
  const c = cv.getContext('2d'), w = cv.width, h = cv.height;
  lobbyArena ||= paintArena();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  const sc = Math.max(w / W, h / H);
  c.setTransform(sc, 0, 0, sc, (w - W * sc) / 2, (h - H * sc) / 2);
  c.drawImage(lobbyArena.abyss, 0, 0);
  const hy = 165;
  const glow = c.createRadialGradient(480, hy, 30, 480, hy, 340);
  glow.addColorStop(0, 'rgba(227,88,57,.34)');
  glow.addColorStop(1, 'rgba(227,88,57,0)');
  c.fillStyle = glow;
  c.fillRect(120, hy - 340, 720, 680);
  const hc = lobbyArena.headCv ||= Object.assign(document.createElement('canvas'), { width: W, height: 420 });
  const g = hc.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, 420);
  g.save();
  g.translate(480, 150);
  g.rotate(Math.sin(t * .7) * .025);
  g.scale(HEAD.s * 1.15, HEAD.s * 1.15);
  const poly = (color, pts) => {
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  paintTitleHunter(g, poly, breath, t, 1, INK, '#ff7a4d', 1.14);
  g.restore();
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createLinearGradient(0, 330, 0, 420);
  fade.addColorStop(0, '#000');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, W, 420);
  g.globalCompositeOperation = 'source-over';
  c.drawImage(hc, 0, 0);
  // bruma del abismo y brasas que suben
  const mist = c.createLinearGradient(0, 330, 0, 720);
  mist.addColorStop(0, 'rgba(8,5,5,0)');
  mist.addColorStop(1, 'rgba(8,5,5,.88)');
  c.fillStyle = mist;
  c.fillRect(0, 330, W, 390);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 34; i++) {
    const sp = 14 + (i * 7) % 30, ph = (i * 97) % 100;
    const y = H - (((t * sp + ph * 9) % (H + 40)) - 20), x = (i * 211) % W + Math.sin(t * .8 + i) * 14;
    c.fillStyle = `rgba(255,${150 + (i * 13) % 70},90,${.15 + ((i * 29) % 40) / 100})`;
    c.beginPath();
    c.arc(x, y, 1.2 + (i % 3) * .7, 0, TAU);
    c.fill();
  }
  c.globalCompositeOperation = 'source-over';
}
