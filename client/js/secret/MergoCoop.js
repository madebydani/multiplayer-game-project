/**
 * Lobby del cooperativo de Mergo (Modo Difícil): jugar en solitario, crear una sala privada
 * con código o unirse a la de otro jugador (hasta 4). Aislada del juego normal: su propia
 * pantalla superpuesta y sus propios eventos `mergo:*` (server/rooms/MergoCoop.js).
 * Cada jugador debe haber desbloqueado el Modo Difícil (se comprueba en su navegador).
 */
import { Net } from '../net.js';
import { Settings } from '../settings.js';
import { portrait } from '../art/Cast.js';
import { MergoProgress } from './MergoProgress.js';
import { startMergoFight, mergoFightActive, currentMergoFight, paintMergoBackdrop, coopStats } from './MergoFight.js';

const SLOT_COLORS = ['#4fc3f7', '#ffa15c', '#8fe07a', '#ff7a9a'];
const SLOT_NAMES = ['Vega', 'Bruno', 'Yara', 'Lúa'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let root = null;
let room = null; // información de la sala en la que estoy (o null)
let notice = '';
let busy = false;
let raf = 0;
let listening = false;
let opts = {};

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
  Net.on('mergo:started', ({ roster, hostId }) => {
    if (!room) return;
    startFight(roster, hostId);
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

function startFight(roster, hostId) {
  if (mergoFightActive()) currentMergoFight().close({ left: false, silent: true });
  hide();
  startMergoFight({
    hard: true,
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
  const cv = root.querySelector('.ml-bg');
  const reduced = !!Settings.get('reducedMotion');
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    if (document.hidden) return;
    const w = Math.min(960, Math.round(innerWidth * Math.min(1, devicePixelRatio || 1) * .75));
    const h = Math.round((w * innerHeight) / innerWidth);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    paintMergoBackdrop(cv, reduced ? 1.2 : now / 1000);
  };
  raf = requestAnimationFrame(draw);
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      act('back');
    } else if (e.key === 'Enter' && e.target.id === 'ml-code') act('join');
  });
  window.addEventListener('keydown', escKey, true);
  render();
}

function escKey(e) {
  if (!root || e.key !== 'Escape' || mergoFightActive()) return;
  e.stopPropagation();
  act('back');
}

function hide() {
  if (!root) return;
  cancelAnimationFrame(raf);
  window.removeEventListener('keydown', escKey, true);
  root.remove();
  root = null;
}

function render() {
  const panel = root.querySelector('.ml-panel');
  const keepName = nameValue();
  const keepCode = root.querySelector('#ml-code')?.value || '';
  panel.innerHTML = room ? roomView() : homeView(keepName, keepCode);
  if (!room && keepCode) panel.querySelector('#ml-code').value = keepCode;
  const focus = panel.querySelector('[data-focus]');
  if (focus && document.activeElement === document.body) focus.focus({ preventScroll: true });
}

function homeView(name, code) {
  return `
    <p class="ml-kicker">Modo Difícil</p>
    <h2>MERGO</h2>
    <p class="ml-sub">Cazad juntos al jefe, o id vosotros solos.</p>
    <label class="ml-field"><span>Tu nombre</span>
      <input id="ml-name" type="text" maxlength="14" autocomplete="off" value="${esc(name || Settings.get('name') || '')}" placeholder="Superviviente" /></label>
    <div class="ml-choices">
      <button type="button" class="btn ml-big" data-act="solo"><b>EN SOLITARIO</b><small>El combate de siempre, con reintentos ilimitados.</small></button>
      <button type="button" class="btn ml-big" data-act="create"><b>CREAR SALA PRIVADA</b><small>Invita hasta a otros tres jugadores con un código.</small></button>
      <div class="ml-join">
        <input id="ml-code" type="text" maxlength="5" autocomplete="off" spellcheck="false" placeholder="CÓDIGO" aria-label="Código de la sala" />
        <button type="button" class="btn" data-act="join">UNIRSE</button>
      </div>
    </div>
    ${notice ? `<p class="ml-notice" role="alert">${esc(notice)}</p>` : '<p class="ml-note">Todos los jugadores deben haber derrotado antes a Mergo.</p>'}
    <div class="ml-actions"><button type="button" class="btn btn-ghost" data-act="back">VOLVER</button></div>`;
}

function roomView() {
  const host = room.hostId === Net.playerId;
  const n = room.members.length;
  const slots = [0, 1, 2, 3].map((i) => {
    const m = room.members.find((x) => x.slot === i);
    if (!m) return `<li class="ml-slot empty" style="--c:${SLOT_COLORS[i]}"><span class="ml-dots"><i></i><i></i><i></i></span><small>Esperando a un jugador</small></li>`;
    const tags = [m.id === room.hostId ? 'ANFITRIÓN' : '', m.id === Net.playerId ? 'TÚ' : ''].filter(Boolean).join(' · ');
    return `<li class="ml-slot" style="--c:${SLOT_COLORS[i]}"><img src="${portrait('forest', i)}" alt="" /><b>${esc(m.name)}</b><small>${SLOT_NAMES[i]}${tags ? ' · ' + tags : ''}</small></li>`;
  }).join('');
  const st = coopStats(Math.max(2, n));
  return `
    <p class="ml-kicker">Modo Difícil · Cooperativo</p>
    <h2>SALA DE MERGO</h2>
    <div class="ml-codebox"><span>Código</span><b id="ml-codeval">${esc(room.code)}</b><button type="button" class="btn btn-ghost" data-act="copy">COPIAR</button></div>
    <ul class="ml-slots">${slots}</ul>
    <p class="ml-note">${n < 2 ? 'Hacen falta al menos 2 jugadores para el cooperativo.' : `Con ${n} jugadores Mergo tiene ${st.hp} de vida y la Manada trae ${st.summons} crías. Habrá ataques que exigen coordinaros.`}</p>
    ${notice ? `<p class="ml-notice" role="alert">${esc(notice)}</p>` : ''}
    <div class="ml-actions">
      ${host ? `<button type="button" class="btn btn-primary" data-act="start" data-focus ${n < 2 ? 'disabled' : ''}>EMPEZAR EL COMBATE</button>` : '<p class="ml-wait">Esperando a que el anfitrión empiece…</p>'}
      <button type="button" class="btn btn-ghost" data-act="leave">SALIR DE LA SALA</button>
    </div>`;
}

function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) act(b.dataset.act);
}

async function act(a) {
  if (!root) return;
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
    hide();
    startMergoFight({ hard: true, debug: opts.debug || null, onExit: () => afterFight({}) });
    return;
  }
  const name = nameValue();
  if (a === 'create' || a === 'join') {
    if (!name) {
      notice = 'Escribe tu nombre para entrar a una sala.';
      return render();
    }
    Settings.set('name', name);
    const hard = MergoProgress.get().hard;
    busy = true;
    notice = '';
    const code = (root.querySelector('#ml-code')?.value || '').trim().toUpperCase();
    const res = a === 'create'
      ? await Net.request('mergo:create', { name, hard })
      : await Net.request('mergo:join', { name, code, hard });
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
