/**
 * Secreto de la portada (modo normal): pulsar tres pájaros distintos de los que hay posados
 * delante de Mergo. Cada uno se sobresalta y grazna; con el tercero, Mergo se estremece, le
 * arden los ojos y queda desbloqueado para siempre el Modo Difícil (también sirve de atajo para
 * probarlo). No registra ninguna victoria ni desbloquea el Hardcore. Sin pistas ni indicadores.
 */
import { birdAt, startleBird, startMergoReaction, birdsBusy } from '../art/MenuBirds.js';
import { coverPoint } from '../art/OddCover.js';
import { synth, Sound } from '../audio/Sound.js';
import { MergoProgress } from './MergoProgress.js';
import { Chronicles } from '../chronicles/Chronicles.js';

const RESET_MS = 15000; // si se tarda demasiado entre un pájaro y otro, la cuenta vuelve a empezar

let picked = new Set();
let last = 0;
let done = false;

/** Graznido sintetizado: dos «craa» ásperos; cada pájaro con su tono. */
function caw(i) {
  const f = 520 + (i % 5) * 70;
  for (const [k, delay] of [[1, 0], [.86, .2]]) {
    synth.noise({ filter: 'bandpass', freq: 1500 * k, to: 800 * k, dur: .15, vol: .11, q: 5, delay });
    synth.tone({ type: 'sawtooth', freq: f * k, to: f * .7 * k, dur: .14, vol: .045, delay });
  }
  synth.noise({ filter: 'highpass', freq: 3200, to: 1800, dur: .35, vol: .025, delay: .05 }); // aleteo
}

/** Mergo despierta: gruñido grave, un acorde que se tuerce y el aleteo de toda la bandada. */
function awaken() {
  synth.noise({ filter: 'lowpass', freq: 520, to: 110, dur: 1.6, vol: .3, attack: .1 });
  synth.tone({ type: 'sawtooth', freq: 66, to: 44, dur: 1.6, vol: .1, attack: .1 });
  [293.66, 349.23, 415.3].forEach((f, i) => synth.note({ type: 'triangle', freq: f, dur: 1.8, vol: .05, delay: .25 + i * .09, cutoff: 2600, detune: 10 }));
  for (let k = 0; k < 5; k++) synth.noise({ filter: 'highpass', freq: 2600, to: 1400, dur: .3, vol: .03, delay: .38 + k * .07 });
}

/** Con movimiento reducido la portada no tiene bucle: se repinta a mano mientras dura la animación. */
function repaint(menu) {
  const loop = () => {
    menu.dispatchEvent(new Event('eyes-change'));
    if (birdsBusy()) setTimeout(loop, 120);
  };
  loop();
}

export function mountMergoBirds() {
  const menu = document.getElementById('screen-menu');
  const cover = document.getElementById('cover');
  if (!menu || !cover) return;
  menu.addEventListener('pointerdown', (e) => {
    // los controles del menú tienen prioridad; la caja vacía del panel no tapa a los pájaros
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button, a, input, label, select, textarea, .mergo-debug')) return;
    if (document.body.classList.contains('mode67')) return;
    const p = coverPoint(cover, e.clientX, e.clientY);
    const i = birdAt(p.x, p.y);
    if (i < 0) return;
    const now = performance.now();
    if (now - last > RESET_MS || done) {
      picked = new Set();
      done = false;
    }
    last = now;
    Sound.unlock();
    startleBird(i, now);
    caw(i);
    picked.add(i);
    if (picked.size >= 3) {
      done = true;
      setTimeout(() => {
        startMergoReaction();
        awaken();
        setTimeout(() => Chronicles.unlock('curiosidad'), 1600);
        repaint(menu);
        // solo el Difícil: ni Hardcore ni victorias ficticias
        if (MergoProgress.unlockHard()) setTimeout(() => window.dispatchEvent(new Event('mergo-progress')), 900);
      }, 420);
    }
    repaint(menu);
  });
}
