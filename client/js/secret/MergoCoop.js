/**
 * Lobby del cooperativo de Mergo (Modo Difícil): jugar en solitario, crear una sala privada
 * con código o unirse a la de otro jugador (hasta 4). Aislada del juego normal: su propia
 * pantalla superpuesta y sus propios eventos `mergo:*` (server/rooms/MergoCoop.js).
 * Dificultad: Modo Difícil (todos deben haber vencido a Mergo) o Hardcore, que se desbloquea
 * venciéndolo en Difícil. Con el Hardcore desbloqueado, el rótulo «MODO DIFÍCIL» de encima del
 * título pasa a ser un selector. En una sala Hardcore basta con que el anfitrión lo tenga.
 */
import { Net } from '../net.js';
import { Settings } from '../settings.js';
import { Sound, synth } from '../audio/Sound.js';
import { portrait } from '../art/Cast.js';
import { MergoProgress } from './MergoProgress.js';
import { startMergoFight, mergoFightActive, currentMergoFight, coopStats } from './MergoFight.js';

import { hardScene } from './HardScene.js';

const SLOT_COLORS = ['#4fc3f7', '#ffa15c', '#8fe07a', '#ff7a9a'];
const SLOT_NAMES = ['Vega', 'Bruno', 'Yara', 'Lúa'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let root = null;
let room = null; // información de la sala en la que estoy (o null)
let notice = '';
let busy = false;
let scene;
let listening = false;
let opts = {};
const MODE_KEY = 'hunted.mergo.mode';
let mode = (() => { try { return localStorage.getItem(MODE_KEY) === 'core' ? 'core' : 'hard'; } catch (e) { return 'hard'; } })();
const MODE_NAMES = { hard: 'Modo Difícil', core: 'Hardcore' };

/** La dificultad que se jugará: la de la sala o la elegida (solo si el Hardcore está desbloqueado). */
function currentMode() {
  if (room) return room.mode === 'core' ? 'core' : 'hard';
  return mode === 'core' && MergoProgress.get().core ? 'core' : 'hard';
}

function nameValue() {
  const el = root?.querySelector('#ml-name');
  return (el ? el.value : Settings.get('name') || '').trim();
}

function listen() {
  if (listening) return;
  listening = true;
  Net.on('mergo:update', (info) => {
    if (!room) return;
    room = info;
    if (root) render();
  });
  Net.on('mergo:started', ({ roster, hostId, mode: m }) => {
    if (!room) return;
    startFight(roster, hostId, m === 'core');
  });
  Net.on('disconnect', () => {
    if (!room) return;
    room = null;
    if (mergoFightActive()) currentMergoFight().close({ left: false, reason: 'net' });
    else {
      notice = 'Se ha perdido la conexión con el servidor.';
      if (root) render();
    }
  });
}

function startFight(roster, hostId, core) {
  if (mergoFightActive()) currentMergoFight().close({ left: false, silent: true });
  hide(true);
  startMergoFight({
    hard: true,
    core,
    debug: opts.debug || null,
    coop: { host: hostId === Net.playerId, meId: Net.playerId, roster },
    onExit: afterFight,
  });
}

function afterFight(info = {}) {
  opts.onClose?.();
  if (info.silent) return;
  if (info.left) {
    Net.send('mergo:leave');
    room = null;
  } else if (info.reason === 'host') notice = 'El anfitrión ha abandonado el combate: la sala sigue abierta.';
  else if (info.reason === 'net') room = null;
  openMergoLobby(opts);
}

// --------------------------------------------------------------------- pantalla
export function openMergoLobby(options = {}) {
  opts = { ...opts, ...options };
  if (mergoFightActive()) return;
  listen();
  if (root) return;
  root = document.createElement('div');
  root.className = 'mergo-lobby';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Mergo: Modo Difícil');
  root.innerHTML = '<canvas class="ml-bg" aria-hidden="true"></canvas><div class="ml-panel"></div>';
  document.body.appendChild(root);
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      act('back');
    } else if (e.key === 'Enter' && e.target.id === 'ml-code') act('join');
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.closest?.('.ml-mode')) {
      e.preventDefault();
      act('mode', currentMode() === 'core' ? 'hard' : 'core');
    }
  });
  window.addEventListener('keydown', escKey, true);
  render();
  scene = hardScene(root, !!Settings.get('reducedMotion'));
  Sound.setMergoMenu(true);
  scene.setRoom(!!room);
  // desde «Unirse a partida» del menú: el código era de una sala de Mergo
  if (options.joinCode && !room) {
    root.querySelector('#ml-code').value = options.joinCode;
    opts.joinCode = null;
    act('join');
  }
}

function escKey(e) {
  if (!root || e.key !== 'Escape' || mergoFightActive()) return;
  e.stopPropagation();
  act('back');
}

function hide(fight = false) {
  if (!root) return;
  root.removeEventListener('click', onClick);
  scene.close(fight);
  if (fight) Sound.setMenuVisible(false);
  Sound.setMergoMenu(false);
  scene = null;
  window.removeEventListener('keydown', escKey, true);
  root = null;
}

function render() {
  const panel = root.querySelector('.ml-panel');
  const keepName = nameValue();
  const keepCode = root.querySelector('#ml-code')?.value || '';
  panel.classList.toggle('ml-stable',!!scene && !!room===root.classList.contains('in-room'));
  scene?.setRoom(!!room);
  panel.innerHTML = room ? roomView() : homeView(keepName);
  root.classList.toggle('ml-core', currentMode() === 'core');
  if (!room && keepCode) panel.querySelector('#ml-code').value = keepCode;
  const focus = panel.querySelector('[data-focus]');
  if (focus && document.activeElement === document.body) focus.focus({ preventScroll: true });
  if (refocusMode) {
    panel.querySelector('.ml-mode [aria-checked=true]')?.focus({ preventScroll: true });
    refocusMode = false;
  }
}
let refocusMode = false;

/**
 * El rótulo de encima del título. Sin Hardcore es texto; con él (y siendo quien decide)
 * es un selector de dos posiciones con el mismo aspecto: la activa arde, la otra queda en ceniza.
 */
function modeKicker(extra = '') {
  const cur = currentMode();
  const can = MergoProgress.get().core && (!room || room.hostId === Net.playerId);
  if (!can) return `<p class="ml-kicker">${MODE_NAMES[cur]}${extra}</p>`;
  const opt = (m) => `<button type="button" role="radio" class="ml-mode-opt" data-act="mode" data-mode="${m}" aria-checked="${cur === m}" tabindex="${cur === m ? 0 : -1}">${MODE_NAMES[m]}</button>`;
  return `<div class="ml-kicker ml-mode" role="radiogroup" aria-label="Dificultad">${opt('hard')}<i aria-hidden="true"></i>${opt('core')}</div>`;
}

// Letras talladas a mano para conservar el mismo perfil en móvil y escritorio.
const title = `<h2 class="ml-title" aria-label="Mergo"><svg aria-hidden="true" viewBox="0 0 504 110">
  <path fill="currentColor" fill-rule="evenodd" d="M2 3L31 8 52 50 72 9 101 4 96 99 71 101 74 47 51 84 29 44 31 98 7 95 9 23Z
  M111 7L197 3 189 24 141 26 139 43 178 41 174 60 138 61 138 82 195 80 201 104 108 101 114 21Z
  M208 5L279 2 300 18 297 48 277 62 305 107 271 104 249 65 235 66 237 109 207 104 212 21Z M237 24L236 47 261 45 271 38 270 26Z
  M323 5L398 8 388 29 344 25 334 34 335 74 345 83 371 80 370 65 355 65 351 45 397 46 394 94 379 101 326 104 307 87 306 23Z
  M420 9L501 2 496 20 499 81 481 98 427 102 405 85 406 26Z M438 28L433 36 435 74 441 81 467 77 470 68 468 25Z"/>
  <path fill="#160d12" d="M13 68L29 59 22 66 80 45 17 74ZM117 14L164 11 124 17ZM228 83L247 58 244 55 263 28 251 54 255 57ZM312 76L379 53 339 70ZM455 1L447 23 456 32 442 23ZM472 86L503 57 484 80Z"/>
</svg></h2>`;
const sigil = (group) => `<svg class="ml-sigil" viewBox="0 0 60 60" aria-hidden="true">
  <path d="M30 2L55 30 30 58 5 30Z" fill="none" stroke="currentColor" opacity=".6"/>
  <path fill="currentColor" d="M30 8L37 24 30 46 23 24Z M15 31L30 51 45 31 30 55Z ${group ? 'M15 15L22 22 24 37 15 26Z M45 15L38 22 36 37 45 26Z' : ''}"/>
</svg>`;

function homeView(name) {
  return `
    ${modeKicker()}
    ${title}
    <label class="ml-field"><span>Tu nombre</span>
      <input id="ml-name" type="text" maxlength="14" autocomplete="off" value="${esc(name || Settings.get('name') || '')}" placeholder="Superviviente" /></label>
    <div class="ml-choices">
      <button type="button" class="btn ml-big" data-act="solo">${sigil(false)}<b>EN SOLITARIO</b><small>Un jugador · Reintentos ilimitados</small></button>
      <button type="button" class="btn ml-big" data-act="create">${sigil(true)}<b>CREAR SALA PRIVADA</b><small>Cooperativo · De 2 a 4 jugadores</small></button>
      <div class="ml-join">
        <input id="ml-code" type="text" maxlength="5" autocomplete="off" spellcheck="false" placeholder="CÓDIGO" aria-label="Código de la sala" />
        <button type="button" class="btn" data-act="join">UNIRSE</button>
      </div>
    </div>
    ${notice ? `<p class="ml-notice" role="alert">${esc(notice)}</p>` : `<p class="ml-note">${currentMode() === 'core'
      ? 'En Hardcore puede unirse cualquiera con el código: basta con que el anfitrión lo tenga desbloqueado.'
      : 'Para jugar juntos, todos debéis haber vencido a Mergo.'}</p>`}
    <div class="ml-actions"><button type="button" class="btn btn-ghost" data-act="back">← &nbsp; VOLVER</button></div>`;
}

function roomView() {
  const host = room.hostId === Net.playerId;
  const n = room.members.length;
  const slots = [0, 1, 2, 3].map((i) => {
    const m = room.members.find((x) => x.slot === i);
    if (!m) return `<li class="ml-slot empty"><span class="ml-empty">${sigil(false)}</span><b>Esperando…</b><small>Puesto 0${i+1}</small></li>`;
    const tags = [m.id === room.hostId ? 'ANFITRIÓN' : '', m.id === Net.playerId ? 'TÚ' : ''].filter(Boolean).join(' · ');
    return `<li class="ml-slot" style="--c:${SLOT_COLORS[i]}"><img src="${portrait('forest', i)}" alt="" /><b>${esc(m.name)}</b><small>${SLOT_NAMES[i]}${tags ? ' · ' + tags : ''}</small></li>`;
  }).join('');
  const core = currentMode() === 'core';
  const st = coopStats(Math.max(2, n), core);
  return `
    ${modeKicker(' · Cooperativo')}
    <h2 class="ml-room-title">SALA DE MERGO</h2>
    <div class="ml-codebox"><span>Código</span><b id="ml-codeval">${esc(room.code)}</b><button type="button" class="btn btn-ghost" data-act="copy">COPIAR</button><em>${n} / 4</em></div>
    <ul class="ml-slots">${slots}</ul>
    <p class="ml-note">${n < 2 ? 'Hacen falta al menos 2 jugadores para el cooperativo.' : `Con ${n} jugadores Mergo tiene ${st.hp} de vida y la Manada trae ${st.summons} crías. ${core ? 'Hardcore: cuatro fases y la maldición entera. Coordinaos o caeréis.' : 'Habrá ataques que exigen coordinaros.'}`}</p>
    ${notice ? `<p class="ml-notice" role="alert">${esc(notice)}</p>` : ''}
    <div class="ml-actions">
      ${host ? `<button type="button" class="btn btn-primary" data-act="start" data-focus ${n < 2 ? 'disabled' : ''}>EMPEZAR EL COMBATE</button>` : '<p class="ml-wait">Esperando a que el anfitrión empiece…</p>'}
      <button type="button" class="btn btn-ghost" data-act="leave">← &nbsp; SALIR DE LA SALA</button>
    </div>`;
}

function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) act(b.dataset.act, b.dataset.mode);
}

async function act(a, arg) {
  if (!root) return;
  if (a === 'mode') {
    if (arg !== 'hard' && arg !== 'core') return;
    if (arg === currentMode()) return;
    refocusMode = true;
    // chasquido de hueso; el Hardcore responde con un gruñido grave
    synth.noise({ filter: 'bandpass', freq: 1800, to: 700, dur: .07, vol: .06, q: 3 });
    if (arg === 'core') synth.tone({ type: 'sawtooth', freq: 70, to: 46, dur: .5, vol: .09, attack: .02 });
    else synth.tone({ type: 'triangle', freq: 420, to: 300, dur: .12, vol: .05 });
    if (!room) {
      mode = arg;
      try { localStorage.setItem(MODE_KEY, mode); } catch (err) { /* sin almacenamiento */ }
      notice = '';
      return render();
    }
    if (busy) return;
    busy = true;
    const res = await Net.request('mergo:mode', { mode: arg });
    busy = false;
    if (!res.ok) {
      notice = res.error || 'No se ha podido cambiar la dificultad.';
      if (root) render();
    }
    return;
  }
  if (a === 'back') {
    if (room) Net.send('mergo:leave');
    room = null;
    notice = '';
    hide();
    opts.onClose?.();
    return;
  }
  if (a === 'leave') {
    Net.send('mergo:leave');
    room = null;
    notice = '';
    return render();
  }
  if (a === 'copy') {
    try {
      await navigator.clipboard.writeText(room.code);
      notice = 'Código copiado.';
    } catch (err) {
      notice = 'Copia el código a mano.';
    }
    return render();
  }
  if (busy) return;
  if (a === 'solo') {
    const name = nameValue();
    if (name) Settings.set('name', name);
    hide(true);
    startMergoFight({ hard: true, core: currentMode() === 'core', debug: opts.debug || null, onExit: () => afterFight({}) });
    return;
  }
  const name = nameValue();
  if (a === 'create' || a === 'join') {
    if (!name) {
      notice = 'Escribe tu nombre para entrar a una sala.';
      return render();
    }
    Settings.set('name', name);
    const { hard, core } = MergoProgress.get();
    busy = true;
    notice = '';
    const code = (root.querySelector('#ml-code')?.value || '').trim().toUpperCase();
    const res = a === 'create'
      ? await Net.request('mergo:create', { name, hard, core, mode: currentMode() })
      : await Net.request('mergo:join', { name, code, hard, core });
    busy = false;
    if (!root) return;
    if (!res.ok) notice = res.error || 'No se ha podido entrar.';
    else room = res.room;
    return render();
  }
  if (a === 'start') {
    busy = true;
    const res = await Net.request('mergo:start', {});
    busy = false;
    if (!res.ok) {
      notice = res.error || 'No se puede empezar todavía.';
      if (root) render();
    }
  }
}
