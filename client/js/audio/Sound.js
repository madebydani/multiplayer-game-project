/**
 * Sonido sintetizado con Web Audio API.
 * La voz de la transición 67 se reproduce desde un WAV local.
 */
import { createMenuLoop, createOddLoop } from './MenuMusic.js';
import { Settings } from '../settings.js';

let ctx = null;
let master = null;
let menuMusic = null;
let menuLoop = null;
let menuVisible = true;
let unlocked = false;
let remix = false;
let oddLoop, introTimer;
let voice;

function loadVoice() {
  voice ||= fetch(new URL('../../assets/six-seven.wav', import.meta.url))
    .then(r => r.arrayBuffer()).then(buf => ctx.decodeAudioData(buf)).catch(() => null);
  return voice;
}

function honk(dest, pitch = 1) {
  for (const [delay, hz] of [[0,360],[.115,262]]) {
    tone({type:'triangle',freq:hz*pitch,to:hz*pitch*.7,dur:.23,vol:.22,delay,dest});
    tone({type:'square',freq:hz*pitch*1.014,to:hz*pitch*.64,dur:.15,vol:.036,delay,dest});
  }
}

function syncMenuMusic() {
  const playing = unlocked && !introTimer && menuVisible && Settings.get('menuMusic');
  const fade = .24;
  if (menuMusic && (!playing || menuMusic.remix !== remix)) {
    const { source, gain, startedAt } = menuMusic;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(.32 * Math.min(1, (now - startedAt) / fade), now);
    gain.gain.linearRampToValueAtTime(0, now + fade);
    source.stop(now + fade);
    menuMusic = null;
  }
  if (playing && !menuMusic) {
    const source = ctx.createBufferSource();
    source.buffer = remix ? (oddLoop ||= createOddLoop(ctx)) : (menuLoop ||= createMenuLoop(ctx));
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(.32, ctx.currentTime + fade);
    source.connect(gain).connect(master);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start();
    menuMusic = { source, gain, remix, startedAt: ctx.currentTime };
  }
}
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
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    unlocked = true;
    syncMenuMusic();
  },

  eyeTap(side) {
    if (!ensure()) return;
    loadVoice();
    tone({freq:side<0 ? 190 : 235,to:78,dur:.13,vol:.12});
    noise({filter:'bandpass',freq:940,to:230,dur:.09,vol:.08});
  },
  end67() {
    clearTimeout(introTimer);
    introTimer = null;
    remix = false;
    syncMenuMusic();
  },
  reveal67() {
    remix = true;
    introTimer = setTimeout(() => { introTimer = null; syncMenuMusic(); }, 2800);
    syncMenuMusic();
    if (!ensure()) return;
    const start = ctx.currentTime;
    loadVoice().then(buffer => {
      if (!buffer) return;
      for (const [rate,delay,level] of [[1.24,.63,.94],[1.21,.69,.32],[.92,.68,.19]]) {
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        gain.gain.value = level;
        source.connect(gain).connect(master);
        source.start(start+delay);
      }
    });
    tone({freq:115,to:37,dur:.52,vol:.26});
    tone({freq:164,to:32,dur:1.02,delay:1.43,vol:.48});
    noise({freq:4700,to:260,dur:.42,delay:1.44,vol:.21});
    [330,494,660,988,1320].forEach((freq,i) =>
      tone({type:'triangle',freq,to:freq*1.3,delay:2.27+i*.074,dur:.23,vol:.12}));
  },

  setVolume(v) {
    if (master) master.gain.setTargetAtTime(v / 100, ctx.currentTime, 0.05);
  },

  // Golpe del talón y roce de la suela. Variamos tono y fuerza en cada apoyo.
  footstep(surface, monster, dist = 0, pan = 0) {
    if (!ctx || ctx.state !== 'running' || dist >= 280 || !Settings.get('volume')) return;
    const dest = spatial(0, pan);
    const pitch = (monster ? .78 : 1) * (.92 + Math.random() * .16);
    dest.gain.value = .85 * (monster ? 1.18 : 1) * (.85 + Math.random() * .25) *
      (dist ? .55 * (1 - dist / 280) ** 2 : 1);
    const tap = (hz, vol, dur, delay = 0) =>
      tone({ freq: hz * pitch, to: hz * pitch * .6, vol, dur, delay, attack: .003, dest });
    const scuff = (hz, vol, dur, delay = 0, q = .85) =>
      noise({ filter: 'bandpass', freq: hz * pitch, to: hz * pitch * .56, vol, dur, delay, q, dest });
    if (remix) return tap(monster ? 78 : 445, .065, .095);
    tap(124, .056, .12);
    if (surface === 'grass') {
      scuff(2200, .068, .19);
      scuff(4700, .038, .14, .04);
      scuff(3200, .029, .1, .075);
    } else if (surface === 'dirt') {
      scuff(620, .14, .15);
      scuff(1650, .06, .105, .035);
    } else if (surface === 'wood') {
      tap(209, .083, .17);
      tap(389, .032, .09, .006);
      scuff(900, .115, .09);
      scuff(510, .08, .11, .047);
    } else if (surface === 'rubble') {
      scuff(860, .13, .18);
      for (let i = 0; i < 4; i++) scuff(1350 + Math.random() * 2800, .062, .065, i * .027, 2);
    } else if (surface === 'stone') {
      scuff(1250, .12, .09);
      tap(282, .036, .07);
      scuff(770, .095, .1, .055);
    } else { // Baldosa del instituto, con una reflexión corta de la pisada.
      scuff(1850, .105, .078);
      tap(337, .036, .068);
      scuff(1000, .082, .095, .043);
      scuff(1400, .032, .15, .091);
    }
  },

  click() {
    if (remix) return tone({freq:360,to:1120,dur:.115,vol:.13});
    tone({ type: 'triangle', freq: 660, to: 520, dur: 0.07, vol: 0.12 });
  },
  pickup() {
    if (remix) return honk(null,1.9);
    tone({ type: 'sine', freq: 660, dur: 0.12, vol: 0.2 });
    tone({ type: 'sine', freq: 990, dur: 0.18, vol: 0.18, delay: 0.08 });
  },
  useItem() {
    noise({ dur: 0.35, vol: 0.18, filter: 'bandpass', freq: 600, to: 2400, q: 2 });
  },
  sprint() {
    if (remix) return tone({type:"triangle",freq:220,to:1600,dur:.32,vol:.19});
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
    if (remix) return honk(dest,.71);
    tone({ type: 'sawtooth', freq: 160, to: 55, dur: 0.6, vol: 0.35, dest });
    tone({ type: 'square', freq: 90, to: 40, dur: 0.5, vol: 0.2, dest, delay: 0.05 });
    noise({ dur: 0.25, vol: 0.4, filter: 'lowpass', freq: 900, to: 120, dest });
  },
  transformed() {
    if (remix) return honk(null,.54);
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
    if (remix) return honk(null,1.34);
    tone({ type: 'sawtooth', freq: 110, to: 220, dur: 0.8, vol: 0.15 });
    tone({ type: 'sine', freq: 440, dur: 0.6, vol: 0.12, delay: 0.5 });
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', freq: f, dur: 0.5, vol: 0.16, delay: i * 0.13 }));
  },
  lose() {
    if (remix) return honk(null,.43);
    [392, 349, 311, 261].forEach((f, i) => tone({ type: 'sawtooth', freq: f, dur: 0.55, vol: 0.1, delay: i * 0.18 }));
  },
  smoke(dist, pan) {
    const dest = spatial(dist, pan);
    if (!dest) return;
    noise({ dur: 1.2, vol: 0.3, filter: 'lowpass', freq: 1800, to: 200, dest });
  },

  setMenuVisible(visible) {
    menuVisible = visible;
    syncMenuMusic();
  },
};

Settings.onChange((k, v) => {
  if (k === 'volume') Sound.setVolume(v);
  if (k === 'menuMusic') syncMenuMusic();
});
