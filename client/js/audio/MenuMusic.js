// Partitura original para el menú. Un bucle de ocho compases a 80 BPM.
const SAMPLE_RATE = 24000;
const BEAT = .75;
const BARS = [
  [38, 45, 50, 53], [38, 45, 51, 57],
  [34, 41, 46, 53], [37, 44, 49, 55],
  [38, 45, 50, 53], [38, 44, 51, 56],
  [34, 41, 46, 57], [37, 45, 49, 55],
];
const PLUCKS = [
  [[1.5, 65], [3, 62]], [[2.5, 63]],
  [[1, 65], [2.5, 69]], [[2, 67]],
  [[1, 65], [2.75, 62]], [[1.75, 63], [3.25, 68]],
  [[2.5, 69]], [[1.5, 67], [3, 61]],
];

export function createMenuLoop(ctx) {
  const size = Math.round(BARS.length * 4 * BEAT * SAMPLE_RATE);
  const buffer = ctx.createBuffer(1, size, SAMPLE_RATE);
  const samples = buffer.getChannelData(0);

  function add(start, duration, attack, release, wave) {
    const offset = Math.round(start * SAMPLE_RATE);
    for (let i = 0; i < duration * SAMPLE_RATE; i++) {
      const t = i / SAMPLE_RATE;
      const fade = Math.min(1, t / attack, (duration - t) / release);
      samples[(offset + i) % size] += fade * wave(t);
    }
  }

  const omega = note => 2 * Math.PI * 440 * 2 ** ((note - 69) / 12);
  for (const [bar, notes] of BARS.entries()) {
    const start = bar * 4 * BEAT;
    for (const [voice, note] of notes.entries()) {
      const w = omega(note);
      add(start, 3.42, .65, .9, t => {
        const phase = w * t;
        const swell = .85 + .15 * Math.sin(t * 3.8 + voice);
        return (Math.sin(phase) + .21 * Math.sin(2.003 * phase) +
          .09 * Math.sin(3 * phase)) * swell * (voice === 0 ? .145 : .047);
      });
    }
    for (const beat of bar % 2 ? [0, 2.5] : [0, 2, 3.5]) {
      add(start + beat * BEAT, .42, .012, .12, t =>
        .23 * Math.sin(2 * Math.PI * (46 * t + 3.4 * (1 - Math.exp(-13 * t)))) * Math.exp(-12 * t));
    }
    for (const [beat, note] of PLUCKS[bar]) {
      const w = omega(note);
      for (let echo = 0; echo < 3; echo++) {
        const gain = .115 * .27 ** echo;
        add(start + beat * BEAT + echo * .29, 1.65, .018, .35, t =>
          gain * Math.exp(-2.8 * t) * (Math.sin(w * t) +
            .22 * Math.sin(2.01 * w * t) * Math.exp(-2 * t)));
      }
    }
  }
  return buffer;
}

// La misma toma del menú, reproducida a 5/6 de velocidad. Las dos inversiones
// rodean notas pulsadas y se funden con la cinta que sigue avanzando.
export function createMergoLoop(ctx, original) {
  const src = original.getChannelData(0), n = src.length;
  const out = ctx.createBuffer(2, n, SAMPLE_RATE * 5 / 6);
  const left = out.getChannelData(0), right = out.getChannelData(1);
  const beat = SAMPLE_RATE * BEAT;
  const sections = [[6.5, 9.5], [23, 26.75]];
  const tape = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = src[i];
    for (const [a, b] of sections) {
      if (i < a * beat || i >= b * beat) continue;
      const edge = Math.min(i - a * beat, b * beat - i);
      const mix = Math.min(1, edge / (.68 * beat));
      const reverse = src[(a + b) * beat - 1 - i];
      v += (reverse - v) * mix * mix * (3 - 2 * mix);
    }
    tape[i] = v;
  }
  // Ecos desiguales y una oscilación lenta que cierra en el mismo punto.
  for (let i = 0; i < n; i++) {
    const phase = i * 2 * Math.PI / n;
    const drift = 65 * Math.sin(phase * 5) + 17 * Math.sin(phase * 13);
    const pos = i + drift, j = Math.floor(pos);
    const dry = tape[j] + (tape[(j + 1) % n] - tape[j]) * (pos - j);
    const early = tape[(i + n - 7350) % n];
    const late = tape[(i + n - 14280) % n];
    const tail = tape[(i + n - 25370) % n];
    left[i] = .89 * dry + .19 * early + .06 * late + .08 * tail;
    right[i] = .89 * dry + .06 * early + .19 * late + .08 * tail;
  }
  return out;
}

// Disco de bolsillo a 134 BPM, ocho compases. El final del eco vuelve al inicio.
export function createOddLoop(ctx) {
  const beat = 60/134, size = Math.round(32*beat*SAMPLE_RATE);
  const buffer = ctx.createBuffer(1,size,SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  const tau = 2*Math.PI;
  let seed = 67;
  function noise() {
    seed = (1664525*seed+1013904223)>>>0;
    return seed/2147483648-1;
  }
  function note(pos, length, pitch, voice, gain) {
    const start = Math.round(pos*beat*SAMPLE_RATE);
    const count = Math.floor(length*beat*SAMPLE_RATE);
    const freq = 440*2**((pitch-69)/12);
    let last = 0;
    for (let i=0;i<count;i++) {
      const t = i/SAMPLE_RATE, p = tau*t*freq;
      const env = Math.min(1,t*280,(count-i)/300);
      let v;
      if (voice==='kick') v=Math.sin(tau*(51*t+2.6*(1-Math.exp(-42*t))))*Math.exp(-13*t);
      if (voice==='hat' || voice==='clap') {
        const n=noise();
        v=(n-last)*Math.exp(-t*(voice==='hat'?42:23));
        last=n;
      }
      if (voice==='bass') v=(Math.sin(p)+.37*Math.sin(2*p)+.14*Math.sin(3*p))*Math.exp(-4*t);
      if (voice==='keys') v=Math.sin(p+.9*Math.sin(2*p)*Math.exp(-14*t))*Math.exp(-9*t);
      if (voice==='lead') v=(Math.sin(p+.4*Math.sin(3*p))+.19*Math.sin(2*p))*Math.exp(-6*t);
      data[(start+i)%size]+=v*env*gain;
    }
  }
  const chords=[[38,53,57,60],[34,50,53,57],[41,53,57,60],[36,52,55,62]];
  const melody=[[0,69],[.75,72],[1.5,74],[2.5,69],[3.25,65],[3.75,67]];
  for(let bar=0;bar<8;bar++) {
    const b=bar*4, [root,...chord]=chords[bar%4];
    for(let i=0;i<4;i++) {
      note(b+i,.66,0,'kick',.4);
      note(b+i+.5,.24,0,'hat',.082);
      if(i%2) note(b+i,.39,0,'clap',.115);
    }
    for(const [t,n] of [[0,0],[.75,12],[1.5,0],[2.25,7],[2.75,12],[3.5,0]])
      note(b+t,.43,root+n,'bass',.27);
    for(const t of [.5,1.25,2.5,3.5]) for(const key of chord) note(b+t,.44,key,'keys',.07);
    for(const [t,pitch] of melody) {
      const key = pitch + [0,-5,0,-2][bar%4] + (bar>3 && t<1 ? 12 : 0);
      if (bar%2 && t===.75) continue;
      note(b+t,.54,key,'lead',.132);
      note(b+t+.375,.45,key,'lead',.036);
    }
  }
  return buffer;
}
