/**
 * Sonido sintetizado con Web Audio API.
 * La voz de la transición 67 se reproduce desde un WAV local.
 */
import { createMenuLoop, createMergoLoop, createOddLoop } from './MenuMusic.js';
import { createForestLoop } from './MapAmbience.js';
import { Settings } from '../settings.js';

let ctx = null;
let master = null;
let dynamics = null;
let menuMusic = null;
let menuLoop = null;
let mergoLoop = null, mergoMenu = false;
let menuVisible = true;
let mapTheme = null, indoors = false;
let forestLoop, forestSound, shelterGain;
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

function syncLoop(track, buffer, level, fade, destination = master, offset = 0) {
  if (track?.source.buffer === buffer) return track;
  if (track) {
    const { source, gain, startedAt } = track;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(level * Math.min(1, (now - startedAt) / fade), now);
    gain.gain.linearRampToValueAtTime(0, now + .24);
    source.stop(now + .24);
  }
  if (!buffer) return null;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = ctx.createGain();
  const startedAt = ctx.currentTime;
  gain.gain.setValueAtTime(0, startedAt);
  gain.gain.linearRampToValueAtTime(level, startedAt + fade);
  source.connect(gain).connect(destination);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  source.start(0, offset);
  return { source, gain, startedAt, offset };
}

function syncMenuMusic() {
  const active = unlocked && !introTimer && menuVisible;
  const music = active && Settings.get('menuMusic');
  let song = music && (remix ? (oddLoop ||= createOddLoop(ctx)) : (menuLoop ||= createMenuLoop(ctx)));
  if (song && mergoMenu && !remix) song = mergoLoop ||= createMergoLoop(ctx, menuLoop);
  // Conservar el compás al cruzar el umbral en ambos sentidos.
  const previous = menuMusic?.source.buffer;
  let offset = 0;
  if (song && previous && song !== previous && !remix && previous !== oddLoop) {
    const elapsed = ctx.currentTime - menuMusic.startedAt + menuMusic.offset;
    offset = (elapsed % previous.duration) / previous.duration * song.duration;
  }
  menuMusic = syncLoop(menuMusic, song, .32, .24, master, offset);
}

// Solo se activa en una partida. El mapa de fondo de los menús es silencioso.
function syncMapAmbience() {
  const active = unlocked && mapTheme && Settings.get('mapAmbience');
  if (active && !shelterGain) {
    shelterGain = ctx.createGain();
    shelterGain.connect(master);
  }
  forestSound = syncLoop(forestSound, active && (forestLoop ||= createForestLoop(ctx)), .14, 1.1, shelterGain);
  if (forestSound) {
    const level = mapTheme === 'school' ? .85 : mapTheme === 'city' ? .8 : 1;
    shelterGain.gain.setTargetAtTime(level * (indoors ? .32 : 1), ctx.currentTime, .22);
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
  // La pausa dramática no altera el volumen guardado por el jugador.
  dynamics = ctx.createGain();
  master.connect(dynamics).connect(ctx.destination);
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

function noise({ dur = 0.3, vol = 0.3, filter = 'lowpass', freq = 1200, to = null, delay = 0, q = 1, attack = .02, dest = null }) {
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
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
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

/** Sintetizador básico para módulos aislados (combate secreto). Respeta el volumen general. */
export const synth = {
  tone: (o) => tone(o),
  noise: (o) => noise(o),
  /**
   * Ruido continuo filtrado (lluvia, viento…). A diferencia de `noise`, el búfer se repite, así que
   * no se corta a los 2 s. Devuelve una función que lo apaga con un fundido.
   */
  loopNoise({ filter = 'lowpass', freq = 1200, q = 1, vol = .03, fade = 1.2 } = {}) {
    if (!ensure()) return () => {};
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + fade);
    src.connect(f).connect(g).connect(master);
    src.start(t0, Math.random());
    let stopped = false;
    return (out = .5) => {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + out);
      src.stop(now + out + .05);
      src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
    };
  },
  time: () => (ensure() ? ctx.currentTime : 0),
  /** Nota con filtro paso bajo (y opcionalmente dos osciladores desafinados) para música. */
  note({ type = 'sawtooth', freq = 220, dur = .2, vol = .1, delay = 0, attack = .005, cutoff = 1800, q = 1, detune = 0, sweep = false }) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(cutoff, t0);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * .2), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    f.connect(g).connect(master);
    for (const d of detune ? [-detune, detune] : [0]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      o.detune.value = d;
      o.connect(f);
      o.start(t0);
      o.stop(t0 + dur + .05);
    }
  },
};

export const Sound = {
  /** Debe llamarse tras un gesto del usuario (requisito de los navegadores). */
  unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    unlocked = true;
    syncMenuMusic();
    syncMapAmbience();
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
  digit67(seven) {
    const freq=seven ? 784 : 523.25;
    tone({type:'triangle',freq:freq*.72,to:freq,dur:.16,attack:.006,vol:.19});
    tone({freq,to:freq*1.005,dur:seven ? .34 : .22,attack:.005,vol:.13});
    tone({freq:seven ? 165 : 128,to:52,dur:.12,vol:.15});
  },
  // `voice`: la voz «six seven». El menú principal la omite; la sala la conserva.
  reveal67(voice = true) {
    remix = true;
    introTimer = setTimeout(() => { introTimer = null; syncMenuMusic(); }, 2800);
    syncMenuMusic();
    if (!ensure()) return;
    const start = ctx.currentTime;
    if (voice) loadVoice().then(buffer => {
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
  /** Interferencias y cambio de velocidad al cruzar el cartel de HUNTED 67. */
  rupture67(leaving) {
    if (!ensure()) return;
    // Frenazo de cinta y recuperación del ritmo sin reiniciar el bucle.
    const now=ctx.currentTime;
    const rate=menuMusic?.source.playbackRate;
    if (rate && remix) {
      rate.cancelScheduledValues(now);
      rate.setValueAtTime(1,now);
      rate.setValueAtTime(1,now+(leaving ? .46 : .17));
      rate.exponentialRampToValueAtTime(.48,now+(leaving ? .89 : .49));
      rate.exponentialRampToValueAtTime(1,now+1.32);
    }
    const glitch=leaving ? .94 : .36;
    for (const delay of [glitch,glitch+.085,glitch+.14]) {
      noise({filter:'bandpass',freq:2700,to:800,dur:.074,vol:.09,delay});
    }
    tone({type:'triangle',freq:leaving ? 64 : 185,to:leaving ? 185 : 48,dur:.35,vol:.22,delay:leaving ? .61 : .52});
    noise({filter:'lowpass',freq:leaving ? 2800 : 200,to:leaving ? 200 : 2800,dur:.51,vol:.15,delay:leaving ? .15 : .64});
    tone({freq:115,to:37,dur:.34,vol:.28,delay:leaving ? .42 : 1.04});
  },

  /** Las garras del monstruo se cierran sobre el panel de la sala. */
  clawGrab() {
    if (!ensure()) return;
    noise({ filter: 'bandpass', freq: 2600, to: 900, q: 1.6, dur: .12, vol: .17 });
    for (const [delay, freq] of [[.035, 1500], [.085, 1150]]) {
      tone({ type: 'square', freq, to: freq * .55, dur: .045, vol: .07, delay });
      noise({ filter: 'highpass', freq: 3200, dur: .035, vol: .12, delay });
    }
    tone({ type: 'triangle', freq: 120, to: 52, dur: .2, vol: .3, delay: .05 });
    noise({ filter: 'lowpass', freq: 700, to: 140, dur: .16, vol: .2, delay: .05 });
  },
  /** El Ujier tensa el pase, lo rasga y remata con dos golpes de metal. */
  oddStrike() {
    for (const [delay, freq] of [[0, 147], [.14, 220], [.28, 294], [.42, 349]]) {
      tone({ type: 'triangle', freq, to: freq * .95, dur: .21, vol: .21, delay });
    }
    tone({ freq: 295, to: 990, delay: .39, attack: .23, dur: .31, vol: .11 });
    noise({ filter: 'bandpass', freq: 3800, to: 470, delay: .675, dur: .31, vol: .41 });
    tone({ freq: 156, to: 37, delay: .69, dur: .45, vol: .46 });
    for (const [delay, freq] of [[.8, 440], [.96, 587]]) {
      tone({ type: 'square', freq, to: freq * .75, dur: .27, delay, vol: .044 });
      tone({ type: 'triangle', freq: freq / 2, to: freq / 3, dur: .43, delay, vol: .26 });
    }
  },
  /** Motivo original en re menor. La última nota cae al apagarse el farol. */
  clawStrike() {
    // Cuerda grave en crescendo y quinta que se corta con el zarpazo.
    for (const freq of [73.42, 110]) {
      tone({ type: 'triangle', freq, to: freq * .99, attack: .49, dur: .71, vol: .13 });
    }
    // Caja de música algo desafinada. El hueco entre frases deja pasar el golpe.
    for (const [delay, freq, dur] of [
      [.01, 587.33, .51], [.18, 698.46, .48], [.36, 622.25, .38],
      [.74, 440, .56], [1.06, 293.66, .46],
    ]) {
      tone({ freq, delay, dur, vol: .17, attack: .018 });
      tone({ freq: freq * 2.013, delay, dur: dur * .64, vol: .045 });
      tone({ type: 'triangle', freq: freq / 2, delay: delay + .034, dur, vol: .08 });
    }
    // Respiración, zarpazo y tintineo del farol contra el suelo.
    tone({ type: 'triangle', freq: 138, to: 49, dur: .78, attack: .23, vol: .32 });
    noise({ filter: 'bandpass', freq: 240, to: 1250, q: 1.4, dur: .66, vol: .23 });
    for (const delay of [.59, .63, .67]) {
      noise({ filter: 'bandpass', freq: 3900, to: 310, dur: .27, q: .9, vol: .23, delay });
    }
    tone({ freq: 130, to: 34, dur: .51, vol: .48, delay: .7 });
    noise({ filter: 'lowpass', freq: 1100, to: 95, dur: .36, vol: .38, delay: .7 });
    for (const freq of [1180, 1755, 2830]) {
      tone({ freq, dur: .34, vol: .05, delay: 1.09 });
    }
  },
  awaken(odd) {
    noise({freq:180,to:1350,attack:.37,dur:.83,vol:.22});
    tone({type:'triangle',freq:odd?220:105,to:39,dur:.84,attack:.28,vol:.29});
    for (const delay of [.16,.34,.49]) noise({filter:'bandpass',freq:1300,to:260,dur:.12,vol:.13,delay});
  },
  victoryClaws(odd) {
    for(const delay of [0,.08,.16]){
      noise({filter:'bandpass',freq:4500,to:210,dur:.21,vol:.27,delay});
      tone({type:'triangle',freq:odd?470:172,to:49,dur:.31,vol:.22,delay});
    }
  },
  shadowBreak(odd) {
    noise({filter:'bandpass',freq:2800,to:260,dur:.32,vol:.27});
    tone({type:'triangle',freq:odd?295:137,to:41,dur:.65,vol:.32});
    tone({freq:92,to:39,dur:.52,vol:.29});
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
  woodPlace(dist, pan) {
    const dest = spatial(dist,pan);
    if (!dest) return;
    noise({ dest, dur: .13, vol: .16, filter: 'highpass', freq: 2100, to: 750 });
    for (const [delay,freq] of [[.035,145],[.095,226]]) {
      tone({ dest, type: 'triangle', freq, to: freq*.58, dur: .10, vol: .27, delay });
    }
  },
  woodKnock(dist, pan) {
    const dest = spatial(dist,pan);
    if (!dest) return;
    tone({ dest, type: 'triangle', freq: 170, to: 92, dur: .12, vol: .17 });
    noise({ dest, dur: .075, vol: .15, filter: 'bandpass', freq: 1050, to: 540 });
  },
  woodBreak(dist, pan) {
    const dest = spatial(dist,pan);
    if (!dest) return;
    noise({ dest, dur: .18, vol: .34, filter: 'bandpass', freq: 1700, to: 480 });
    noise({ dest, delay: .035, dur: .24, vol: .19, filter: 'highpass', freq: 1400, to: 850 });
    tone({ dest, type: 'triangle', freq: 119, to: 53, dur: .15, vol: .26 });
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
  escape(kind) {
    if(kind==='evac'){
      for(let i=0;i<20;i++){
        const vol=.19*(1-i/23);
        noise({filter:'bandpass',freq:315,to:105,dur:.13,delay:i*.099,vol});
        tone({freq:89,to:48,dur:.1,delay:i*.099,vol});
      }
    } else if(kind==='bus'){
      tone({type:'triangle',freq:50,to:155,attack:.37,dur:2,vol:.24});
      noise({freq:200,to:730,dur:1.9,attack:.5,vol:.18});
      for(const freq of [311,392]) tone({type:'triangle',freq,delay:.47,dur:.31,vol:.095});
    } else {
      noise({freq:265,to:1900,dur:1.9,attack:.32,vol:.25});
      for(let i=0;i<16;i++) noise({freq:700+i*91,dur:.055,delay:i*.11,vol:.06});
    }
  },
  photo(odd) {
    // Obturador, papel que prende y golpe al revelar al cazador.
    for (const delay of [0,.068]) noise({filter:'highpass',freq:1850,dur:.065,vol:.19,delay});
    noise({filter:'bandpass',freq:430,to:3600,dur:.89,attack:.21,delay:.5,vol:.16});
    tone({freq:odd?340:134,to:odd?85:41,type:'triangle',dur:.65,delay:.68,vol:.23});
  },
  lastStanding() {
    if (!ensure()) return;
    const at=ctx.currentTime, gain=dynamics.gain;
    for (const delay of [0,.2]) {
      tone({freq:104,to:43,dur:.19,vol:delay ? .35 : .52,delay});
      tone({freq:196,to:82,dur:.1,vol:.12,delay});
    }
    gain.cancelScheduledValues(at);
    gain.setValueAtTime(1,at+.35);
    gain.linearRampToValueAtTime(0,at+.39);
    gain.setValueAtTime(0,at+.70);
    gain.linearRampToValueAtTime(1,at+.96);
    return ()=>{
      if(ctx.currentTime>=at+.96) return;
      gain.cancelScheduledValues(ctx.currentTime);
      gain.setTargetAtTime(1,ctx.currentTime,.01);
    };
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

  setMapAmbience(theme, inside = false) {
    if (mapTheme === theme && indoors === inside) return;
    mapTheme = theme;
    indoors = inside;
    syncMapAmbience();
  },

  setMergoMenu(active) {
    mergoMenu = active;
    syncMenuMusic();
  },

  setMenuVisible(visible) {
    menuVisible = visible;
    syncMenuMusic();
  },
};

Settings.onChange((k, v) => {
  if (k === 'volume') Sound.setVolume(v);
  if (k === 'menuMusic') syncMenuMusic();
  if (k === 'mapAmbience') syncMapAmbience();
});
