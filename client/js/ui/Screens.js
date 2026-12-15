import { reactToRoster } from '../art/LobbyReactions.js';
import { enterStory } from '../story/Reader.js';
import { enterJoin } from '../art/JoinScene.js';
import { syncSecret } from './Secret67.js';
import { playPodium } from '../art/Podium.js';
import { captureCover, playLobbyExit, startLobbyEntrance, stopLobbyEntrance } from '../art/LobbyEntrance.js';
import { playPosterExit, showPanelPoster } from '../art/PanelPoster.js';
import { playHelpExit, showHelpScene } from '../art/HelpScene.js';
import { showOddScene } from '../art/OddPanelScene.js';
import { Mode67 } from './Mode67.js';
import { MergoProgress } from '../secret/MergoProgress.js';
import { refreshMergoMenu } from '../secret/MergoMenu.js';
import { playMergoOmen } from '../secret/MergoOmen.js';
import { openMergoLobby } from '../secret/MergoCoop.js';
import { enterChronicles } from '../chronicles/Board.js';
import { Chronicles } from '../chronicles/Chronicles.js';
import { cast, portrait } from '../art/Cast.js';
/**
 * Pantallas HTML: menú principal, unirse, sala de espera, ajustes, ayuda,
 * créditos y pantalla final. También los avisos (toasts).
 */
import { Net } from '../net.js';
import { Settings, applyBodyClasses } from '../settings.js';
import { Sound } from '../audio/Sound.js';
import { store } from '../store.js';

const C = window.HuntedShared.C;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtTime = (ms) => {
  const t = Math.round(ms / 1000);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
const CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18l-1.5-10-4.5 4-3-7-3 7-4.5-4z"/></svg>';
const RANDOM_NAMES = ['Zorro', 'Búho', 'Lince', 'Ciervo', 'Cuervo', 'Tejón', 'Liebre', 'Halcón'];
const SWAP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h17l-5-5M21 16H4l5 5"/></svg>';

function swapControls(player, proposal) {
  const name = esc(player.name);
  const button = (action, text, label) =>
    `<button type="button" class="swap-button" data-swap="${action}" data-peer="${esc(player.id)}" aria-label="${label}" title="${label}">${text}</button>`;
  if (!proposal) {
    const label = player.isBot ? 'Cambiar personaje con ' : 'Pedir cambio de personaje a ';
    return button('request', SWAP_ICON + '<span>' + (player.isBot ? 'Cambiar' : 'Pedir cambio') + '</span>', label + name);
  }
  if (proposal.from === Net.playerId) return button('cancel', 'Cancelar', 'Cancelar petición a ' + name);
  return button('accept', 'Aceptar', 'Aceptar cambio con ' + name) +
    button('reject', 'Rechazar', 'Rechazar cambio con ' + name);
}

export class Screens {
  constructor() {
    this.current = 'screen-menu';
    this.history = [];
    this.busy = false;
    const full=$('menu-fullscreen');
    // iOS (iPhone) no ofrece pantalla completa a las páginas web: la alternativa es instalarla
    // en la pantalla de inicio (la etiqueta apple-mobile-web-app-capable la abre sin barras).
    const canFull=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
    const iOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const standalone=!!navigator.standalone||matchMedia('(display-mode: standalone)').matches;
    this.fullMode=canFull ? 'api' : (iOS&&!standalone ? 'ios' : '');
    const syncFullscreen=()=>{
      const active=!!(document.fullscreenElement||document.webkitFullscreenElement);
      full.hidden=!this.fullMode;
      full.title=active ? 'Salir de pantalla completa' : 'Pantalla completa';
      full.setAttribute('aria-label',full.title);
      full.querySelector('path').setAttribute('d',active
        ? 'M3 9H9V3 M15 3V9H21 M21 15H15V21 M9 21V15H3'
        : 'M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15');
    };
    document.addEventListener('fullscreenchange',syncFullscreen);
    document.addEventListener('webkitfullscreenchange',syncFullscreen);
    syncFullscreen();
    this.swaps = new Map(); // propuestas propias, indexadas por el otro jugador

    // nombre guardado
    const nameInput = $('input-name');
    nameInput.value = Settings.get('name') || '';
    nameInput.addEventListener('change', () => Settings.set('name', nameInput.value.trim()));

    // código desde la URL (?sala=ABCDE) para invitar con un enlace
    const params = new URLSearchParams(location.search);
    const code = (params.get('sala') || '').toUpperCase();
    if (code) {
      $('input-code').value = code;
      setTimeout(() => this.show('screen-join'), 0);
    }
    $('input-code').addEventListener('input', (e) => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    $('input-code').addEventListener('keydown', (e) => e.key === 'Enter' && this.action('join'));
    nameInput.addEventListener('keydown', (e) => e.key === 'Enter' && this.action('quick'));

    // delegación de clics en botones con data-action
    document.getElementById('ui').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      Sound.unlock();
      Sound.click();
      this.action(btn.dataset.action);
    });

    $('lobby-players').addEventListener('click', async (e) => {
      const button = e.target.closest('[data-swap]');
      if (!button || button.disabled || !store.room) return;
      const { swap: action, peer } = button.dataset;
      const { players, settings } = store.room;
      const me = players.find(p => p.id === Net.playerId);
      const other = players.find(p => p.id === peer);
      if (!me || !other) return;
      Sound.unlock();
      Sound.click();
      button.disabled = true;
      const data = action === 'request' ? {
        action, targetId: peer, targetColor: other.color, ownColor: me.color,
        mode: settings.mode, mapType: settings.mapType,
      } : { action, id: this.swaps.get(peer)?.id };
      const r = await Net.request('room:swap', data);
      button.disabled = false;
      if (!r.ok && this.current === 'screen-lobby') this.toast(r.error, 'err');
    });

    // ajustes
    const vol = $('set-volume');
    vol.value = Settings.get('volume');
    $('out-volume').textContent = `${vol.value}%`;
    vol.addEventListener('input', () => {
      $('out-volume').textContent = `${vol.value}%`;
      Settings.set('volume', Number(vol.value));
    });
    const bindToggle = (id, key) => {
      const el = $(id);
      el.checked = !!Settings.get(key);
      el.addEventListener('change', () => {
        Settings.set(key, el.checked);
        applyBodyClasses();
      });
    };
    bindToggle('set-menu-music', 'menuMusic');
    bindToggle('set-map-ambience', 'mapAmbience');
    bindToggle('set-reduced', 'reducedMotion');
    bindToggle('set-labels', 'bigLabels');
    bindToggle('set-touch', 'forceTouch');

    // bots (solo anfitrión): cantidad y nivel
    const lvl = $('lobby-bot-level');
    lvl.innerHTML = Object.entries(C.BOT_LEVELS).map(([k, v]) => '<option value="' + k + '">' + v.name + '</option>').join('');
    const sendBots = async () => {
      const r = await Net.request('room:bots', { count: Number($('lobby-bots').value), level: lvl.value });
      if (!r.ok) this.toast(r.error, 'err');
    };
    $('lobby-bots').addEventListener('change', sendBots);
    lvl.addEventListener('change', sendBots);

    // empezar como monstruo (cualquiera) y bot monstruo (solo anfitrión)
    $('btn-volunteer').addEventListener('click', async () => {
      const mine = store.room?.players.find((p) => p.id === Net.playerId);
      const r = await Net.request('room:volunteer', { on: !mine?.wantsMonster });
      if (!r.ok) this.toast(r.error, 'err');
    });
    $('btn-bot-monster').addEventListener('click', async () => {
      const r = await Net.request('room:settings', { botMonster: !store.room?.settings.botMonster });
      if (!r.ok) this.toast(r.error, 'err');
    });

    // mapa (solo anfitrión)
    const mapSel = $('lobby-map');
    mapSel.innerHTML = Object.entries(C.MAP_TYPES).map(([k, name]) => '<option value="' + k + '">' + name + '</option>').join('');
    mapSel.addEventListener('change', async () => {
      const r = await Net.request('room:settings', { mapType: mapSel.value });
      if (!r.ok) this.toast(r.error, 'err');
    });

    // duración (solo anfitrión)
    const sel = $('lobby-duration');
    sel.innerHTML = C.DURATIONS_MIN.map((m) => `<option value="${m}">${m} minutos</option>`).join('');
    sel.addEventListener('change', async () => {
      const r = await Net.request('room:settings', { durationMin: Number(sel.value) });
      if (!r.ok) this.toast(r.error, 'err');
    });

    // estado de la conexión
    const status = $('conn-status');
    Net.on('connect', () => {
      status.textContent = 'Conectado al servidor';
      status.className = 'conn-status ok';
    });
    Net.on('disconnect', () => {
      this.swaps.clear();
      status.textContent = 'Sin conexión: reintentando…';
      status.className = 'conn-status err';
      if (store.room) {
        this.toast('Se perdió la conexión con el servidor.', 'err');
        store.room = null;
        if (this.onDisconnected) this.onDisconnected();
      }
    });
    if (Net.socket.connected) {
      status.textContent = 'Conectado al servidor';
      status.className = 'conn-status ok';
    }

    // eventos de sala
    Net.on('room:update', (room) => {
      if (room.code !== store.room?.code || room.state !== 'lobby') this.swaps.clear();
      const previous = store.room;
      store.room = room;
      if (this.current === 'screen-lobby') this.renderLobby(previous);
    });
    Net.on('room:swap', (swap) => {
      const sent = swap.from === Net.playerId;
      const peer = sent ? swap.to : swap.from;
      const player = store.room?.players.find(p => p.id === peer);
      if (!player) return;
      if (swap.status === 'pending') this.swaps.set(peer, swap);
      else this.swaps.delete(peer);
      if (this.current !== 'screen-lobby') return;
      if (swap.status === 'accepted') {
        this.toast('Personaje cambiado con ' + player.name + '.', 'ok', 1800);
        return; // room:update trae los retratos nuevos
      }
      if (swap.status === 'rejected' && sent) this.toast(player.name + ' ha rechazado el cambio.');
      if (swap.status === 'expired') this.toast('Ha caducado la petición de cambio con ' + player.name + '.');
      this.renderLobby();
    });
    Net.on('room:hostChanged', (d) => {
      this.toast(d.hostId === Net.playerId ? 'Ahora eres el anfitrión de la sala.' : `${d.name} es el nuevo anfitrión.`);
    });
    Net.on('room:playerLeft', (d) => {
      if (!store.inGame) this.toast(`${d.name} ha salido de la sala.`);
    });
  }

  // -------------------------------------------------------------- navegación
  show(id, push = true) {
    this.joinScene?.stop();
    this.joinScene=null;
    this.story?.stop();
    this.story=null;
    this.chron?.stop();
    this.chron = null;
    if (id !== 'screen-end') this.clearPodium();
    if (id !== 'screen-lobby') stopLobbyEntrance();
    document.querySelectorAll('.screen').forEach((s) => {
      s.hidden = s.id !== id;
    });
    if (push && id && this.current && id !== this.current) this.history.push(this.current);
    this.current = id;
    showPanelPoster(id ? $(id) : null, this.pendingCover);
    showHelpScene(id ? $(id) : null, this.pendingCover);
    showOddScene(id ? $(id) : null);
    if(id==='screen-join' && !Mode67.on)this.joinScene=enterJoin($(id),this.pendingCover);
    this.pendingCover = null;
    if (!store.room) syncSecret(null, false);
    Sound.setMenuVisible(id !== null && id !== 'screen-end' && id !== 'screen-story' && id !== 'screen-chronicles');
    if (id === 'screen-story') this.story=enterStory(()=>this.action('back'));
    if (id === 'screen-chronicles') this.chron = enterChronicles($(id), () => this.action('back'));
    if (id === 'screen-lobby') this.renderLobby();
    if (id === 'screen-menu') refreshMergoMenu();
    if (id === 'screen-credits') this.loadStats();
    const first = id && document.querySelector(`#${id} input, #${id} .btn-primary`);
    // Sin desplazar: en pantallas bajas (portátiles) el foco en el botón de abajo
    // dejaba la pantalla final desplazada hasta el final y el podio fuera de la vista.
    if (first && !('ontouchstart' in window)) setTimeout(() => first.focus({ preventScroll: true }), 50);
    const panel = id && document.querySelector(`#${id} .panel`);
    if (panel) panel.scrollTop = 0;
  }

  /** Ajustes y Créditos: el monstruo de la portada avanza hasta la pose del cartel. */
  showFromCover(id) {
    // En el 67 las pantallas secundarias tienen su propia entrada (CSS), sin fotograma de portada.
    this.pendingCover = this.current === 'screen-menu' && !Mode67.on ? captureCover($('cover')) : null;
    return this.show(id);
  }

  hideAll() {
    this.joinScene?.stop();
    this.joinScene=null;
    this.story?.stop();
    this.story=null;
    this.chron?.stop();
    this.chron = null;
    this.clearPodium();
    stopLobbyEntrance();
    showPanelPoster(null);
    showHelpScene(null);
    showOddScene(null);
    Sound.setMenuVisible(false);
    document.querySelectorAll('.screen').forEach((s) => {
      s.hidden = true;
    });
    this.current = null;
  }

  back() {
    const prev = this.history.pop() || 'screen-menu';
    this.show(prev === 'screen-lobby' && !store.room ? 'screen-menu' : prev, false);
  }

  getName() {
    let name = $('input-name').value.trim();
    if (!name) {
      name = `${RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]}${Math.floor(Math.random() * 90 + 10)}`;
      $('input-name').value = name;
    }
    Settings.set('name', name);
    return name;
  }

  async action(a) {
    if (this.busy) return;
    switch (a) {
      case 'fullscreen':
        try {
          if (this.fullMode === 'ios') {
            this.toast('En iPhone: pulsa Compartir y «Añadir a pantalla de inicio»; así HUNTED se abre a pantalla completa.', '', 8000);
            return;
          }
          const root = document.documentElement;
          if (document.fullscreenElement || document.webkitFullscreenElement) {
            await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          } else {
            await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
          }
        } catch {
          this.toast('El navegador no permitió cambiar la pantalla completa.', 'err');
        }
        return;
      case 'quick':
        return this.enterRoom('room:quick', { name: this.getName(), mode: Mode67.on ? '67' : 'normal' });
      case 'create':
        return this.enterRoom('room:create', { name: this.getName(), mode: Mode67.on ? '67' : 'normal' });
      case 'show-join':
        return Mode67.on ? this.show('screen-join') : this.showFromCover('screen-join');
      case 'join': {
        const code = $('input-code').value.trim().toUpperCase();
        if (code.length !== C.CODE_LENGTH) return this.toast('El código tiene 5 caracteres.', 'err');
        // un código de sala de Mergo (Hardcore) abre su propia sala: así entra quien aún no la tiene
        if (!Mode67.on) {
          const peek = await Net.request('mergo:peek', { code }, 2500);
          if (peek.ok) {
            this.getName();
            Sound.unlock();
            return openMergoLobby({ joinCode: code, debug: null, onClose: refreshMergoMenu });
          }
        }
        return this.enterRoom('room:join', { name: this.getName(), code });
      }
      case 'show-settings':
        return this.showFromCover('screen-settings');
      case 'show-help':
        return this.showFromCover('screen-help');
      case 'show-story':
        if (!Mode67.on && this.current==='screen-menu') this.show('screen-story');
        return;
      case 'show-chronicles':
        if (!Mode67.on && this.current === 'screen-menu') this.show('screen-chronicles');
        return;
      case 'show-credits':
        return this.showFromCover('screen-credits');
      case 'back': {
        if(this.joinScene && this.history.at(-1)==='screen-menu'){
          const current=this.joinScene;
          this.busy=true;
          await current.exit(captureCover($('cover'),true));
          this.busy=false;
          if(current===this.joinScene){
            this.back();
            if(!Settings.get('reducedMotion') && !matchMedia('(prefers-reduced-motion: reduce)').matches){
              $('screen-menu').querySelector('.menu-panel').animate(
                [{opacity:0,translate:'-9px 0'},{opacity:1,translate:'0 0'}],{duration:190,easing:'ease-out'});
            }
          }
          return;
        }
        if (this.chron) {
          const current = this.chron;
          await current.exit();
          if (current === this.chron) {
            this.back();
            document.querySelector('[data-action="show-chronicles"]').focus({ preventScroll: true });
          }
          return;
        }
        if (this.story) {
          const current=this.story;
          await current.exit();
          if (current===this.story) {
            this.back();
            document.querySelector('[data-action="show-story"]').focus({preventScroll:true});
          }
          return;
        }
        // Desde Ajustes o Créditos (si se vino del menú): la entrada a la inversa.
        const posterExit = ['screen-settings', 'screen-credits', 'screen-help'].includes(this.current) &&
          (this.history[this.history.length - 1] || 'screen-menu') === 'screen-menu';
        // HUNTED 67: el panel se encoge antes de volver al menú.
        if (Mode67.on && ['screen-settings', 'screen-credits', 'screen-help'].includes(this.current)) {
          const leaving = this.current;
          const panel = $(leaving).querySelector('.panel');
          this.busy = true;
          if (!Settings.get('reducedMotion') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            panel.classList.add('odd-leaving');
            await new Promise((resolve) => setTimeout(resolve, 200));
            panel.classList.remove('odd-leaving');
          }
          this.busy = false;
          return this.current === leaving ? this.back() : undefined;
        }
        if (!posterExit) return this.back();
        const from = this.current;
        this.busy = true;
        await (from === 'screen-help' ? playHelpExit : playPosterExit)(captureCover($('cover'), true));
        this.busy = false;
        if (this.current !== from) return undefined;
        this.back();
        if (!Settings.get('reducedMotion') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          $('screen-menu').querySelector('.menu-panel').animate(
            [{ opacity: 0, translate: '-9px 0' }, { opacity: 1, translate: '0 0' }],
            { duration: 175, easing: 'ease-out' }
          );
        }
        return undefined;
      }
      case 'copy-code':
        return this.copy(store.room && store.room.code, 'Código copiado');
      case 'copy-link':
        return this.copy(store.room && `${location.origin}/?sala=${store.room.code}`, 'Enlace de invitación copiado');
      case 'start': {
        this.busy = true;
        const r = await Net.request('game:start', {});
        this.busy = false;
        if (!r.ok) this.toast(r.error, 'err');
        return undefined;
      }
      case 'leave':
      case 'to-menu': {
        const animateExit = a === 'leave' && this.current === 'screen-lobby';
        this.busy = true;
        await Net.request('room:leave', {});
        this.swaps.clear();
        store.room = null;
        this.history = [];
        if (animateExit && this.current === 'screen-lobby') {
          await playLobbyExit($(Mode67.on ? 'cover67' : 'cover'));
          if (this.current !== 'screen-lobby') {
            this.busy = false;
            return undefined;
          }
        }
        this.busy = false;
        if (this.onLeave) this.onLeave();
        this.show('screen-menu');
        if (animateExit && !Settings.get('reducedMotion') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          $('screen-menu').querySelector('.menu-panel').animate(
            [{ opacity: 0, translate: '-9px 0' }, { opacity: 1, translate: '0 0' }],
            { duration: 175, easing: 'ease-out' }
          );
        }
        return undefined;
      }
      case 'again':
        if (!store.room) return this.show('screen-menu');
        if (this.onLeave) this.onLeave();
        return this.show('screen-lobby');
      default:
        return undefined;
    }
  }

  async enterRoom(event, data) {
    if (!Net.socket.connected) return this.toast('No hay conexión con el servidor.', 'err');
    // recompensa de las Crónicas: la bufanda de Aldren (solo estética, la ven todos)
    if (!Mode67.on && Chronicles.wearingScarf()) data = { ...data, scarf: true };
    this.busy = true;
    const r = await Net.request(event, data);
    this.busy = false;
    if (!r.ok) return this.toast(r.error || 'No se pudo entrar en la sala.', 'err');
    store.room = r.room;
    store.playerId = r.playerId;
    Net.playerId = r.playerId;
    store.name = r.name || data.name;
    if (r.name && r.name !== data.name) this.toast(`Ya había alguien llamado así: serás "${r.name}".`);
    this.history = ['screen-menu'];
    if (this.current === 'screen-menu' && (event === 'room:create' || event === 'room:quick')) {
      startLobbyEntrance($(Mode67.on ? 'cover67' : 'cover'));
    }
    this.show('screen-lobby');
    return undefined;
  }

  // -------------------------------------------------------------- sala
  renderLobby(previous) {
    const room = store.room;
    if (!room) return;
    const me = Net.playerId;
    const isHost = room.hostId === me;
    syncSecret(room, isHost);
    $('lobby-code').textContent = room.code;
    $('lobby-kind').textContent = room.settings.mode === '67' ? 'HUNTED 67' : room.isPublic ? 'Partida rápida (sala pública)' : 'Sala privada';
    $('lobby-count').textContent = `${room.players.length}/${room.max}`;

    const secret = room.settings.mode === '67';
    const theme = room.settings.mapType || 'forest';
    const items = room.players.map((p) => {
      const badges = [];
      if (p.id === room.hostId) badges.push(`<span class="badge badge-host">${CROWN}ANFITRIÓN</span>`);
      if (p.id === me) badges.push('<span class="badge badge-you">TÚ</span>');
      if (p.isBot) badges.push(`<span class="badge badge-bot">BOT · ${esc((C.BOT_LEVELS[p.level] || {}).name || '')}</span>`);
      const index = Math.max(0, C.COLORS.indexOf(p.color));
      const skin = secret ? '' : ' <small class="skin-name">' + esc(cast[theme][index][0]) + '</small>';
      const controls = p.id === me || room.state !== 'lobby' ? '' : swapControls(p, this.swaps.get(p.id));
      return `<li><span class="dot" style="background:${esc(p.color)}"><img alt="" src="${secret ? `assets/skins/v8/surv${index}_down_i0.png` : portrait(theme,index)}"></span><span class="pname${secret ? ' with-character' : ''}">${esc(p.name)}${skin}</span>${badges.join('')}${controls}</li>`;
    });
    for (let i = room.players.length; i < room.max; i++) items.push('<li class="empty"><span class="dot" style="background:#2a3a33"></span><span class="pname">Esperando jugador…</span></li>');
    $('lobby-players').innerHTML = items.join('');
    if (!Settings.get('reducedMotion')) reactToRoster($('lobby-players'),previous,room);

    const missing = room.min - room.players.length;
    const miss = $('lobby-missing');
    const incoming = room.players.filter(p => this.swaps.get(p.id)?.from === p.id);
    if (incoming.length || this.swaps.size) {
      miss.textContent = incoming.length > 1 ? 'Tienes varias peticiones de cambio de personaje.' :
        incoming.length ? incoming[0].name + ' quiere intercambiar personaje contigo.' : 'Cambio solicitado. Esperando respuesta…';
      miss.classList.remove('ready');
    } else if (missing > 0) {
      miss.textContent = `Falta${missing > 1 ? 'n' : ''} ${missing} jugador${missing > 1 ? 'es' : ''} para comenzar (mínimo ${room.min}).`;
      miss.classList.remove('ready');
    } else {
      miss.textContent = isHost ? '¡Todo listo! Ya puedes comenzar la partida.' : '¡Todo listo! Esperando al anfitrión.';
      miss.classList.add('ready');
    }
    const sel = $('lobby-duration');
    sel.value = String(room.settings.durationMin);
    sel.disabled = !isHost;
    const mapSel = $('lobby-map');
    // la ciudad solo existe en el modo normal
    for (const o of mapSel.options) o.hidden = o.disabled = room.settings.mode === '67' && C.NORMAL_ONLY_MAPS.includes(o.value);
    mapSel.value = room.settings.mapType || 'forest';
    mapSel.disabled = !isHost;
    // bots: de 0 hasta llenar la sala con las personas que ya hay
    const humans = room.players.filter((p) => !p.isBot).length;
    const botSel = $('lobby-bots');
    const maxBots = room.max - humans;
    const opts = [];
    for (let n = 0; n <= maxBots; n++) opts.push(`<option value="${n}">${n === 0 ? 'Sin bots' : n + ' bot' + (n > 1 ? 's' : '')}</option>`);
    if (botSel.dataset.max !== String(maxBots)) {
      botSel.innerHTML = opts.join('');
      botSel.dataset.max = String(maxBots);
    }
    botSel.value = String(Math.min(room.settings.bots || 0, maxBots));
    botSel.disabled = !isHost;
    const lvlSel = $('lobby-bot-level');
    lvlSel.value = room.settings.botLevel || 'normal';
    lvlSel.disabled = !isHost;
    const mine = room.players.find((p) => p.id === me);
    const vol = $('btn-volunteer');
    const botMon = !!room.settings.botMonster;
    vol.setAttribute('aria-pressed', String(!!mine?.wantsMonster));
    vol.classList.toggle('on', !!mine?.wantsMonster);
    vol.disabled = room.state !== 'lobby';
    vol.title = botMon ? 'El anfitrión ha decidido que un bot sea el monstruo.' : 'Si varias personas lo piden, se sortea entre ellas.';
    const botBtn = $('btn-bot-monster');
    botBtn.hidden = !isHost || !(room.settings.bots > 0);
    botBtn.setAttribute('aria-pressed', String(botMon));
    botBtn.classList.toggle('on', botMon);
    const start = $('btn-start');
    start.hidden = !isHost;
    start.disabled = missing > 0 || room.state !== 'lobby';
    $('lobby-wait').hidden = isHost;
  }

  async copy(text, okMsg) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      this.toast(okMsg, 'ok');
    } catch (e) {
      // Fallback para http en red local (clipboard API requiere https)
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        this.toast(okMsg, 'ok');
      } catch (e2) {
        this.toast(`Copia manualmente: ${text}`);
      }
      ta.remove();
    }
  }

  async loadStats() {
    const box = $('stats-box');
    try {
      const s = await fetch('/api/stats').then((r) => r.json());
      const top = s.topHunters.length ? s.topHunters.map((h) => `${esc(h.name)} (${h.captures})`).join(', ') : '—';
      box.innerHTML = `Partidas jugadas: <b>${s.games}</b><br>Victorias de monstruos: <b>${s.monsterWins}</b> · de supervivientes: <b>${s.survivorWins}</b><br>Duración media: <b>${fmtTime(s.avgDurationMs)}</b><br>Mejores cazadores: <b>${top}</b>`;
    } catch (e) {
      box.textContent = 'No se pudieron cargar las estadísticas.';
    }
  }

  // -------------------------------------------------------------- final
  clearPodium() {
    this.stopPodium?.();
    this.stopPodium = null;
  }

  showEnd(summary) {
    const me = summary.players.find((p) => p.id === Net.playerId);
    // Crónicas: los logros de la partida (solo modo normal y sin comandos de depuración)
    if (store.room?.settings.mode !== '67') Chronicles.gameEnded({ ...summary, mode: summary.mode || store.room?.settings.mode }, Net.playerId, [...(store.chronDuring || [])]);
    store.chronDuring = new Set();
    // Se gana según el papel inicial: un superviviente capturado pierde aunque
    // termine en el equipo de los monstruos.
    const captured = !!me && me.initialRole === 'survivor' && me.role === 'monster';
    // `won` lo decide el servidor: un superviviente convertido nunca gana, gane quien gane
    const win = !!me && (me.won ?? ((summary.winner === 'monsters' && me.initialRole === 'monster') || (summary.winner === 'survivors' && me.role === 'survivor' && me.initialRole === 'survivor')));
    // Secreto de Mergo: cuenta la huida como superviviente en este mapa (solo modo normal)
    if (win && me.initialRole === 'survivor' && summary.winner === 'survivors' && store.room?.settings.mode !== '67') {
      // si con esta huida se completan los tres mapas, la victoria se tuerce y empieza el combate
      if (MergoProgress.recordEscape(store.room?.settings.mapType || 'forest') && MergoProgress.ready()) playMergoOmen();
    }
    const title = $('end-title');
    title.textContent = summary.winner === 'none' ? 'PARTIDA TERMINADA' : win ? 'VICTORIA' : 'DERROTA';
    title.className = `end-title ${win ? 'win' : 'lose'}`;
    const reasons = {
      all_captured: 'Todos los supervivientes han sido capturados',
      time_up: summary.ritual && summary.winner === 'monsters' ? 'Se acabó el tiempo y los supervivientes no completaron el ritual' : '¡Se acabó el tiempo!',
      players_left: 'No quedan suficientes jugadores',
      server_error: 'Error en el servidor',
      ritual: summary.ritual && summary.ritual.kind === 'bus' ? 'El autobús ha arrancado: los supervivientes escapan'
        : summary.ritual && summary.ritual.kind === 'evac' ? 'El helicóptero de rescate se lleva a los supervivientes' : 'Los muñecos de paja han ardido en la Gran Hoguera',
    };
    $('end-reason').textContent = reasons[summary.reason] || '';
    $('end-winner').innerHTML =
      summary.winner === 'monsters'
        ? '<i class="ico ico-mon"></i> Ganan los <strong style="color:var(--mon)">MONSTRUOS</strong>'
        : summary.winner === 'survivors'
          ? '<i class="ico ico-surv"></i> Ganan los <strong style="color:var(--surv)">SUPERVIVIENTES</strong>'
          : 'Sin ganador';
    if (captured) $('end-winner').innerHTML += `<br><small style="color:var(--muted)">Te transformaron${me.capturedBy ? ` (${esc(me.capturedBy)})` : ''}</small>`;
    const li = (p, extra) => `<li><span class="dot" style="background:${esc(p.color)}"></span>${esc(p.name)}${p.id === Net.playerId ? ' <b>(tú)</b>' : ''}<small>${extra}</small></li>`;
    const stat = (n,label) => `${n || 0} ${label}${n === 1 ? '' : 's'}`;
    const survStats = p => [stat(p.deliveries,'entrega'),p.assists ? stat(p.assists,'rescate') : '',
      stat(p.stuns,'aturdimiento')].filter(Boolean).join(' · ');
    const caps = n => `${n || 0} captura${n === 1 ? '' : 's'}`;
    const surv = summary.players.filter((p) => p.role === 'survivor');
    const trans = summary.players.filter((p) => p.role === 'monster').sort((a, b) => (a.capturedAtMs || 0) - (b.capturedAtMs || 0));
    $('end-survivors').innerHTML = surv.length ? surv.map((p) => li(p, survStats(p))).join('') : '<li class="none">Ninguno</li>';
    $('end-transformed').innerHTML = trans.length
      ? trans
          .map((p) => {
            if (p.initialRole === 'monster') return li(p, `monstruo inicial · ${caps(p.captures)}`);
            const by = p.capturedBy ? `por ${esc(p.capturedBy)}` : 'reemplazo';
            return li(p, `${by} · ${fmtTime(p.capturedAtMs || 0)}${p.captures ? ` · ${caps(p.captures)}` : ''}${p.stuns ? ` · ${stat(p.stuns,'aturdimiento')}` : ''}`);
          })
          .join('')
      : '<li class="none">Ninguno</li>';
    $('end-duration').textContent = fmtTime(summary.durationMs);
    this.history = [];
    this.show('screen-end');
    this.clearPodium();
    const winners = (summary.podium || []).map(id => summary.players.find(p => p.id === id)).filter(Boolean);
    $('end-podium').hidden = !winners.length;
    const podiumStats = p => {
      if (p.role === 'survivor') return survStats(p);
      if (p.captures || !(p.deliveries || p.assists || p.stuns)) return caps(p.captures);
      return `0 capturas<br>Como superviviente · ${survStats(p)}`;
    };
    $('podium-ranks').innerHTML = winners.map(p => `<li><strong>${esc(p.name)}</strong><small>${podiumStats(p)}</small></li>`).join('');
    if (winners.length) this.stopPodium = playPodium($('podium-art'),summary,winners);
    if (win) Sound.win();
    else Sound.lose();
  }

  toast(msg, type = '', duration = 3500) {
    const playing = !$('hud').hidden;
    const box = playing ? $('hud-toast') : $('toasts');
    if (playing && box.firstElementChild?.textContent === msg) return;
    const d = document.createElement('div');
    d.className = `toast ${type}`;
    d.textContent = msg;
    if (playing) box.replaceChildren(d);
    else box.appendChild(d);
    setTimeout(() => d.remove(), duration);
  }

  loading(on) {
    $('loading').hidden = !on;
  }
}
