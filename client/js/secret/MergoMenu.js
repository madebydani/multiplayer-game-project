/**
 * Enganche del secreto de Mergo en el menú principal (solo modo normal):
 *  - marca discreta con las huidas (0/3); al completarla se puede pulsar y empieza el combate;
 *  - botón MODO DIFÍCIL, visible para siempre tras vencer a Mergo (o tras el secreto de los
 *    pájaros de la portada, MergoBirds.js).
 */
import { MergoProgress } from './MergoProgress.js';
import { startMergoFight, mergoFightActive } from './MergoFight.js';
import { openMergoLobby } from './MergoCoop.js';
import { mountMergoBirds } from './MergoBirds.js';
import { Sound } from '../audio/Sound.js';

const $ = (id) => document.getElementById(id);
/** Opciones del panel de depuración (?debug); el combate las lee en cada fotograma. */
export const mergoDebug = { god: false, boxes: false, speed: 1 };
const NAMES = { forest: 'Bosque', school: 'Instituto', city: 'Ciudad' };

export function refreshMergoMenu() {
  const mark = $('mergo-mark');
  const hard = $('btn-mergo-hard');
  if (!mark) return;
  const d = MergoProgress.get();
  const n = d.maps.length, ready = n >= MergoProgress.MAPS.length;
  mark.querySelector('b').textContent = `${n}/3`;
  mark.querySelectorAll('i').forEach((dot) => dot.classList.toggle('on', d.maps.includes(dot.dataset.map)));
  mark.classList.toggle('ready', ready);
  mark.setAttribute('aria-label', ready ? 'Algo te espera más allá de la hoguera' : `Huidas: ${n} de 3`);
  mark.title = ready
    ? 'Algo te espera más allá de la hoguera'
    : `Escapa con vida de cada mapa${n ? ` (${d.maps.map((m) => NAMES[m]).join(', ')})` : ''}`;
  if (hard) hard.hidden = !d.hard;
}

function start(hard) {
  if (mergoFightActive() || document.body.classList.contains('mode67')) return;
  Sound.unlock();
  const debug = new URLSearchParams(location.search).has('debug') ? mergoDebug : null;
  // el Modo Difícil abre primero la lobby: en solitario o cooperativo
  if (hard) return openMergoLobby({ debug, onClose: refreshMergoMenu });
  startMergoFight({ hard, onExit: refreshMergoMenu, debug: new URLSearchParams(location.search).has('debug') ? mergoDebug : null });
}

export function mountMergoMenu() {
  MergoProgress.recover();
  const mark = $('mergo-mark');
  if (!mark) return;
  mark.addEventListener('click', () => {
    if (MergoProgress.ready()) return start(false);
    mark.classList.remove('nudge');
    void mark.offsetWidth;
    mark.classList.add('nudge');
  });
  $('btn-mergo-hard')?.addEventListener('click', () => start(true));
  mountMergoBirds();
  window.addEventListener('mergo-progress', refreshMergoMenu);
  refreshMergoMenu();
}
