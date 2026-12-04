/**
 * Sonido sintetizado con Web Audio API.
 *
 * No hay archivos de audio: cada efecto se genera con osciladores y ruido.
 * Así no dependemos de recursos con derechos de autor. Si en el futuro se
 * quieren usar archivos reales, basta con sustituir cada método play*.
 */
import { Settings } from '../settings.js';

let ctx = null;
let master = null;
let ambientNodes = null;
let noiseBuffer = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = Settings.get('volume') / 100;
  master.connect(ctx.destination);
  // buffer de ruido blanco reutilizable
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

function tone({ type = 'sine', freq = 440, to = null, dur = 0.2, vol = 0.3, delay = 0, attack = 0.01, dest = null }) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(dest || master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.3, vol = 0.3, filter = 'lowpass', freq = 1200, to = null, delay = 0, q = 1, dest = null }) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t0);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(dest || master);
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.05);
}

/** Crea un panner estéreo + volumen según la distancia al oyente. */
function spatial(dist, pan) {
  if (!ensure()) return null;
  const vol = Math.max(0, 1 - dist / 900);
  if (vol <= 0.01) return null;
  const g = ctx.createGain();
  g.gain.value = vol;
  let node = g;
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p);
    p.connect(master);
  } else g.connect(master);
  return node;
}

export const Sound = {
  /** Debe llamarse tras un gesto del usuario (requisito de los navegadores). */
  unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  },

  setVolume(v) {
    if (master) master.gain.setTargetAtTime(v / 100, ctx.currentTime, 0.05);
  },

  click() {
    tone({ type: 'triangle', freq: 660, to: 520, dur: 0.07, vol: 0.12 });
  },
  pickup() {
    tone({ type: 'sine', freq: 660, dur: 0.12, vol: 0.2 });
    tone({ type: 'sine', freq: 990, dur: 0.18, vol: 0.18, delay: 0.08 });
  },
  useItem() {
    noise({ dur: 0.35, vol: 0.18, filter: 'bandpass', freq: 600, to: 2400, q: 2 });
  },
  sprint() {
    noise({ dur: 0.4, vol: 0.14, filter: 'bandpass', freq: 400, to: 1600, q: 1.5 });
  },
  track() {
    tone({ type: 'sine', freq: 1200, to: 600, dur: 0.6, vol: 0.15 });
    tone({ type: 'sine', freq: 1200, to: 600, dur: 0.6, vol: 0.08, delay: 0.35 });
  },
  radar() {
    for (let i = 0; i < 3; i++) tone({ type: 'sine', freq: 880, to: 440, dur: 0.4, vol: 0.12, delay: i * 0.25 });
  },
  /** Captura: gruñido + golpe. */
  capture(dist = 0, pan = 0) {
    const dest = spatial(dist, pan);
    if (!dest) return;
    tone({ type: 'sawtooth', freq: 160, to: 55, dur: 0.6, vol: 0.35, dest });
    tone({ type: 'square', freq: 90, to: 40, dur: 0.5, vol: 0.2, dest, delay: 0.05 });
    noise({ dur: 0.25, vol: 0.4, filter: 'lowpass', freq: 900, to: 120, dest });
  },
  transformed() {
    tone({ type: 'sawtooth', freq: 220, to: 70, dur: 1.2, vol: 0.25 });
    tone({ type: 'sine', freq: 330, to: 110, dur: 1.2, vol: 0.2, delay: 0.1 });
    noise({ dur: 1.0, vol: 0.2, filter: 'lowpass', freq: 400, to: 80 });
  },
  /** Señuelo: silbido lejano en la posición del señuelo. */
  decoyPing(dist, pan) {
    const dest = spatial(dist * 0.8, pan);
    if (!dest) return;
    tone({ type: 'sine', freq: 1500, to: 1900, dur: 0.18, vol: 0.18, dest });
    tone({ type: 'sine', freq: 1900, to: 1400, dur: 0.22, vol: 0.14, dest, delay: 0.2 });
    noise({ dur: 0.12, vol: 0.12, filter: 'highpass', freq: 2500, dest, delay: 0.05 });
  },
  pop(dist, pan) {
    const dest = spatial(dist, pan);
    if (!dest) return;
    noise({ dur: 0.3, vol: 0.3, filter: 'lowpass', freq: 3000, to: 300, dest });
  },
  bell(dist = 0, pan = 0) {
    const dest = spatial(dist * 0.4, pan);
    if (!dest) return;
    [523, 784, 1046].forEach((f, i) => tone({ type: 'sine', freq: f, dur: 1.6, vol: 0.18 / (i + 1), dest }));
    tone({ type: 'sine', freq: 523, dur: 1.6, vol: 0.1, dest, delay: 0.7 });
  },
  howl(dist = 0, pan = 0) {
    const dest = spatial(dist * 0.4, pan);
    if (!dest) return;
    tone({ type: 'sawtooth', freq: 220, to: 520, dur: 0.6, vol: 0.12, dest, attack: 0.2 });
    tone({ type: 'sawtooth', freq: 520, to: 260, dur: 1.0, vol: 0.12, dest, delay: 0.55 });
  },
  whistle() {
    tone({ type: 'sine', freq: 1800, to: 2400, dur: 0.25, vol: 0.14 });
    tone({ type: 'sine', freq: 2400, to: 1800, dur: 0.3, vol: 0.12, delay: 0.28 });
  },
  saved() {
    tone({ type: 'triangle', freq: 660, to: 990, dur: 0.3, vol: 0.18 });
    tone({ type: 'triangle', freq: 990, to: 1320, dur: 0.35, vol: 0.15, delay: 0.15 });
  },
  heartbeat(intensity) {
    const v = 0.12 + intensity * 0.25;
    tone({ type: 'sine', freq: 60, to: 40, dur: 0.18, vol: v });
    tone({ type: 'sine', freq: 55, to: 38, dur: 0.18, vol: v * 0.7, delay: 0.22 });
  },
  tick() {
    tone({ type: 'square', freq: 1000, dur: 0.05, vol: 0.06 });
  },
  start() {
    tone({ type: 'sawtooth', freq: 110, to: 220, dur: 0.8, vol: 0.15 });
    tone({ type: 'sine', freq: 440, dur: 0.6, vol: 0.12, delay: 0.5 });
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', freq: f, dur: 0.5, vol: 0.16, delay: i * 0.13 }));
  },
  lose() {
    [392, 349, 311, 261].forEach((f, i) => tone({ type: 'sawtooth', freq: f, dur: 0.55, vol: 0.1, delay: i * 0.18 }));
  },
  smoke(dist, pan) {
    const dest = spatial(dist, pan);
    if (!dest) return;
    noise({ dur: 1.2, vol: 0.3, filter: 'lowpass', freq: 1800, to: 200, dest });
  },

  /** Ambiente de bosque: viento suave + grillos/búho ocasionales. */
  startAmbient() {
    if (!ensure() || ambientNodes || !Settings.get('ambient')) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 380;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(f.frequency);
    src.connect(f).connect(g).connect(master);
    src.start();
    lfo.start();
    const timer = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      const r = Math.random();
      if (r < 0.25) {
        // búho
        tone({ type: 'sine', freq: 420, to: 380, dur: 0.35, vol: 0.04 });
        tone({ type: 'sine', freq: 400, to: 340, dur: 0.5, vol: 0.035, delay: 0.45 });
      } else if (r < 0.7) {
        // grillos
        for (let i = 0; i < 4; i++) tone({ type: 'triangle', freq: 4200 + Math.random() * 300, dur: 0.04, vol: 0.012, delay: i * 0.07 });
      }
    }, 3500);
    ambientNodes = { src, lfo, g, timer };
  },
  stopAmbient() {
    if (!ambientNodes) return;
    try {
      ambientNodes.src.stop();
      ambientNodes.lfo.stop();
    } catch (e) {
      /* ya parado */
    }
    clearInterval(ambientNodes.timer);
    ambientNodes = null;
  },
};

Settings.onChange((k, v) => {
  if (k === 'volume') Sound.setVolume(v);
  if (k === 'ambient') {
    if (v) Sound.startAmbient();
    else Sound.stopAmbient();
  }
});
