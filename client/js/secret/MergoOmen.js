/**
 * El presagio: al escapar del tercer mapa la pantalla de victoria se muestra con normalidad,
 * pero al poco la música se tuerce, suena una campanada y todo se funde a negro. Después
 * empieza el combate contra Mergo con la cinemática del despertar.
 * Solo cliente y solo modo normal (lo llama Screens.showEnd).
 */
import { synth } from '../audio/Sound.js';
import { Settings } from '../settings.js';
import { startMergoFight, mergoFightActive } from './MergoFight.js';
import { refreshMergoMenu, mergoDebug } from './MergoMenu.js';
import { store } from '../store.js';

let running = false;

/** Victoria que se descompone: el mismo arpegio de la victoria, cada vez más lento y más grave. */
function warpedVictory() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  let at = 0;
  for (let rep = 0; rep < 4; rep++) {
    const bend = [1, .94, .82, .66][rep], gap = [.13, .16, .21, .28][rep];
    notes.forEach((f, i) => {
      synth.note({ type: 'triangle', freq: f * bend, dur: .5 + rep * .25, vol: .09, delay: at + i * gap, cutoff: 4000 - rep * 900, detune: rep * 18 });
      if (rep >= 2) synth.tone({ type: 'sawtooth', freq: f * bend * .5, to: f * bend * .42, dur: .6, vol: .025, delay: at + i * gap });
    });
    at += notes.length * gap + .08;
  }
  // zumbido que crece debajo
  synth.noise({ filter: 'bandpass', freq: 300, to: 120, dur: at + .6, vol: .12, q: 2, attack: at * .7 });
  return at;
}

/** Campanada: parciales inarmónicos con decaimiento largo. */
function bell() {
  for (const [ratio, vol, dur] of [[.5, .16, 4.5], [1, .2, 4], [2.76, .08, 2.6], [5.4, .05, 1.6], [8.93, .03, 1]]) {
    synth.note({ type: 'sine', freq: 196 * ratio, dur, vol, attack: .004, cutoff: 9000 });
  }
  synth.tone({ freq: 70, to: 40, dur: 1.6, vol: .3 });
}

/**
 * Lanza el presagio sobre la pantalla actual (la de victoria).
 * delay: tiempo que se deja ver la victoria con normalidad.
 */
export function playMergoOmen({ delay = 3200, debug = null, onExit = null } = {}) {
  if (running || mergoFightActive()) return;
  running = true;
  const reduced = !!Settings.get('reducedMotion');
  const veil = document.createElement('div');
  veil.className = 'mergo-omen';
  document.body.appendChild(veil);
  // que nada de la pantalla de victoria se pueda pulsar mientras tanto
  const block = (e) => {
    if (['Enter', 'Space', 'Escape', 'Tab'].includes(e.code)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  window.addEventListener('keydown', block, true);
  setTimeout(() => {
    document.body.classList.add('mergo-warp');
    if (reduced) document.body.classList.add('mergo-warp-still');
    veil.classList.add('warp');
    const len = warpedVictory();
    setTimeout(() => {
      bell();
      veil.classList.add('toll');
      setTimeout(() => {
        veil.classList.add('black');
        setTimeout(() => {
          startMergoFight({ hard: false, intro: 'awaken', onExit: () => { refreshMergoMenu(); onExit?.(); store.mergoDebugExit?.(); store.mergoDebugExit = null; }, debug: debug ?? (new URLSearchParams(location.search).has('debug') ? mergoDebug : null) });
          setTimeout(() => {
            document.body.classList.remove('mergo-warp', 'mergo-warp-still');
            veil.remove();
            window.removeEventListener('keydown', block, true);
            running = false;
          }, 700);
        }, 1700);
      }, 250);
    }, len * 1000);
  }, delay);
}
