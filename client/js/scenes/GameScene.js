import { enterLog, leaveLog, updateLog } from '../entities/LogPeek.js';
/**
 * GameScene: el mundo del juego.
 *
 * Modos:
 *  - 'attract': fondo animado del menú (bosque aleatorio, cámara paseando).
 *  - 'play': partida real. Recibe del servidor la semilla y el estado.
 *
 * Responsabilidades en modo 'play':
 *  - Regenerar el mapa con la semilla y comprobar el checksum.
 *  - Mover al jugador local con predicción (Prediction) y enviar inputs.
 *  - Dibujar a los demás con interpolación (Interpolation).
 *  - Reaccionar a eventos del servidor (capturas, objetos, efectos...).
 *  - Actualizar el HUD.
 * El cliente NUNCA decide capturas, roles ni resultados: solo los muestra.
 */
import { Net } from '../net.js';
import { store } from '../store.js';
import { Settings } from '../settings.js';
import { Sound } from '../audio/Sound.js';
import { Input } from '../systems/Input.js';
import { Prediction } from '../systems/Prediction.js';
import { Interpolation } from '../systems/Interpolation.js';
import { buildWorld, DEPTH } from '../systems/WorldRenderer.js';
import { PlayerView } from '../entities/PlayerView.js';
import { textureDataURL } from '../art/textures.js';
import { MonsterMotion } from '../art/MonsterMotion.js';
import { bloodMoon } from '../art/BloodMoon.js';
import { finalSeconds } from '../art/FinalSeconds.js';
import { playEscape } from '../art/Escape.js';
import { playCapture } from '../art/Capture.js';
import { startPhoto, lastStanding } from '../art/RoundArt.js';
import { RitualView, RITUAL_TEXT } from '../systems/RitualView.js';

const { C, MapGen, Collision } = window.HuntedShared;

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.mode = data.mode || 'attract';
    this.startData = data.start || null;
    this.secret67 = this.startData?.mode === '67';
    this.fullMapData = data.fullMap || null;
  }

  create() {
    this.unsubs = [];
    this.map = null;
    this.ended = false;
    this.trapMarks = [];
    this.events.once('shutdown', () => this.cleanup());
    const onResize = () => this.applyZoom();
    this.scale.on('resize', onResize);
    this.unsubs.push(() => this.scale.off('resize', onResize));
    if (!this.scene.isActive('Light')) this.scene.launch('Light');

    if (this.mode === 'attract') this.createAttract();
    else this.createPlay();
  }

  cleanup() {
    this.monsterMotion?.stop();
    this.monsterMotion=null;
    this.clearCountdown();
    clearTimeout(this.endTimer);
    this.stopEscape?.();
    this.stopEscape = null;
    this.clearRoundArt();
    Sound.setMapAmbience(null);
    this.stopCapture?.();
    this.stopCapture = null;
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    this.map = null;
    Input.setEnabled(false);
  }

  applyZoom() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const ratio = this.scale.width / w;
    const z = Math.max(0.55, Math.min(1.5, Math.max(w / 1150, h / 720)));
    this.cameras.main.setZoom(ratio * (this.mode === 'attract' ? z * 0.85 : z));
  }

  // =================================================================== menú
  createAttract() {
    // el fondo del menú alterna entre los dos mapas
    const types = Object.keys(C.MAP_TYPES);
    const map = MapGen.generateMap(Math.floor(Math.random() * 1e9), 6, { decor: true, type: types[Math.floor(Math.random() * types.length)] });
    this.map = map;
    this.world = buildWorld(this, map);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.width, map.height);
    this.applyZoom();
    const pois = map.pois.slice();
    let i = 0;
    cam.centerOn(pois[0].x, pois[0].y);
    const next = () => {
      if (!this.map) return;
      i = (i + 1) % pois.length;
      cam.pan(pois[i].x, pois[i].y, 16000, 'Sine.easeInOut', false, (_c, progress) => {
        if (progress === 1) next();
      });
    };
    next();
  }

  /** Lo que la capa de luz necesita saber (punto de visión y radio). */
  lightFocus() {
    if (this.mode === 'attract' || !this.meView) {
      const v = this.cameras.main.midPoint;
      return { x: v.x, y: v.y, r: 520, darkness: 0.74, tint: null };
    }
    const mon = this.myRole === 'monster';
    // el instituto del modo normal es exterior, como el bosque
    if (this.map.theme === 'school' && !this.map.yard) return { x: this.meView.x, y: this.meView.y, r: mon ? 300 : 320, darkness: mon ? 0.88 : 0.9, tint: 0x020306 };
    return { x: this.meView.x, y: this.meView.y, r: mon ? 330 : 360, darkness: mon ? 0.84 : 0.86 };
  }

  // ================================================================= partida
  createPlay() {
    const st = this.startData;
    let map = MapGen.generateMap(st.seed, st.playerCount, { decor: true, type: st.mapType, mode:st.mode });
    if (map.checksum !== st.checksum) {
      if (this.fullMapData) {
        map = MapGen.deserialize(this.fullMapData, true);
      } else {
        // Fallback: el mapa generado no coincide (no debería pasar). Pedimos el completo.
        console.warn('[HUNTED] checksum de mapa distinto, pidiendo mapa completo');
        Net.request('map:full').then((r) => {
          if (r.ok) this.scene.restart({ mode: 'play', start: st, fullMap: r.map });
        });
        return;
      }
    }
    this.map = map;
    this.world = buildWorld(this, map);
    this.pathTiles = new Set(map.pathCells);
    this.actorTheme = this.secret67 ? '67' : map.theme;
    this.meId = st.you;
    // Compatibilidad con salas abiertas antes de que el servidor enviara
    // monsterName. Solo se elimina el sufijo exacto del personaje asignado.
    if (this.secret67 && st.players.some(p => !p.monsterName)) {
      const bots = new Set(store.room?.players.filter(p => p.isBot).map(p => p.id));
      for (const p of st.players) {
        if (p.monsterName || bots.has(p.id)) continue;
        const suffix = ' (' + C.HUNTED_67_NAMES[C.COLORS.indexOf(p.color)] + ')';
        p.monsterName = p.name.endsWith(suffix) ? p.name.slice(0,-suffix.length) : p.name;
      }
      const taken = new Set(st.players.map(p => p.monsterName?.toLowerCase()));
      const names = C.BOT_NAMES.map(name => 'Bot ' + name).filter(n => !taken.has(n.toLowerCase()));
      for (const p of st.players) if (!p.monsterName && bots.has(p.id)) p.monsterName = names.shift();
    }
    this.roster = new Map(st.players.map((p) => [p.id, p]));
    this.views = new Map();
    this.decoyMeta = new Map();
    this.decoyViews = new Map();
    this.items = new Map();
    this.smokes = new Map();
    this.radarPings = [];
    this.tracks = null;
    this.lastState = null;
    this.interp = new Interpolation();
    this.fadedCanopies = new Set();
    this.fadedBushes = new Set();
    this.nextBeat = 0;
    this.nextDecoyPing = 0;
    this.lastHud = 0;
    this.lastMini = 0;
    this.lastTickSecond = null;
    this.dustTimers = new Map();
    this.monsterMotion = new MonsterMotion(this,st);
    this.finalStrike = false;
    this.doorBlocks = new Map();
    if (!Settings.get('reducedMotion')) {
      this.world.totems.forEach((t) => this.tweens.add({ targets: t, scale: { from: 0.95, to: 1.12 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }

    st.players.forEach((p) => {
      const v = new PlayerView(this, { id: p.id, name: p.name, monsterName: p.monsterName, color: p.color, role: p.role, isMe: p.id === this.meId, scarf: !!p.scarf });
      v.setPosition(p.x, p.y);
      this.views.set(p.id, v);
    });
    const me = st.players.find((p) => p.id === this.meId);
    this.myRole = me.role;
    this.meView = this.views.get(this.meId);
    this.prediction = new Prediction(map, me, me.role, (arr) => Net.send('input', arr));

    st.items.forEach((it) => this.addItem(it));
    // objetivo del mapa (bosque e instituto del modo normal)
    this.ritual = st.ritual && map.ritual ? new RitualView(this, map, st.ritual) : null;

    // cámara
    const cam = this.cameras.main;
    this.upstairs = false;
    this.setCameraArea(false);
    this.applyZoom();
    cam.startFollow(this.meView.body, true, 0.14, 0.14);
    cam.centerOn(me.x, me.y);
    if (!Settings.get('reducedMotion')) cam.fadeIn(600, 0, 0, 0);

    // HUD
    const hud = store.hud;
    const icons = {};
    Object.keys(C.ITEMS).forEach((t) => (icons[t] = textureDataURL(this, `item_${t}`)));
    hud.setIcons(icons);
    hud.setMap(map);
    hud.setRole(me.role);
    hud.setRitual(this.ritual ? this.ritual.summary() : null, this);
    hud.show(true);
    this.survivors = st.players.filter(p=>p.role==='survivor').length;
    this.soloShown = false;
    this.stopPhoto = startPhoto(st,this.actorTheme);
    const secs = Math.round(st.startFreezeMs / 1000);
    if (me.role === 'monster') hud.showBanner(`Despiertas en ${secs} segundos. Atrapa a todos.`, 'opening mon', st.startFreezeMs);
    else hud.showBanner(`¡Corre! El monstruo despierta en ${secs} segundos.`, 'opening surv', st.startFreezeMs);
    Sound.photo(this.secret67);

    this.registerNet();
    Input.setEnabled(true);
    this.unsubs.push(Input.onAction((a, d) => this.onAction(a, d)));
  }

  /** Límites de cámara: el bosque, o el piso superior de la mansión. */
  setCameraArea(upstairs) {
    const cam = this.cameras.main;
    // planta de arriba en la que está el jugador (mansión, Ayuntamiento o primera planta del instituto)
    const up = upstairs && this.map.houses.find((h) => (h.kind === 'upper' || h.kind === 'floor') && this.meView.x>=h.x && this.meView.x<=h.x+h.w && this.meView.y >= h.y && this.meView.y <= h.y + h.h);
    if (up) cam.setBounds(up.x - 260, up.y - 200, up.w + 520, up.h + 400);
    else cam.setBounds(-120, -120, this.map.width + 240, this.map.height + 240);
  }

  /** Posición "en el bosque" (el piso de arriba se proyecta sobre la mansión). */
  toForest(x, y) {
    if (y <= this.map.height) return { x, y };
    const up = this.map.houses.find((h) => (h.kind === 'upper' || h.kind === 'floor') && x>=h.x && x<=h.x+h.w && y >= h.y && y <= h.y + h.h);
    return up ? { x, y: y - up.offsetY } : { x, y };
  }

  // ------------------------------------------------------------ acciones
  async onAction(action, data) {
    if (this.ended) return;
    let res;
    if (action === 'hold') { Net.send('action:hold', { on: !!data }); return; } // E mantenida: romper maderas
    if (action === 'ability' && data === 4 && this.myRole !== 'monster') return; // Shift: solo la embestida del monstruo
    if (action === 'ability') res = await Net.request('action:ability', { slot: data });
    else if (action === 'pickup') res = await Net.request('action:pickup', {});
    else if (action === 'item') res = await Net.request('action:useItem', { slot: data });
    if (!res || !this.map) return;
    if (res.ok) {
      if (action === 'pickup' && res.relic && this.ritual) {
        Sound.pickup();
        store.hud.showBanner(`¡LLEVAS ${this.ritual.article(res.type).toUpperCase()}!<small>Llévalo a ${this.ritual.text.altar}. Va más lento y late: los monstruos lo sienten.</small>`, 'surv', 2600);
      } else if (action === 'pickup' && res.relicDrop) {
        Sound.click();
        store.screens.toast('Has soltado la reliquia');
      } else if (action === 'pickup' && res.hide === true) {
        this.hiddenKinds.set(this.meId, res.kind);
        Sound.click();
        store.hud.showBanner(`ESCONDIDO<small>en el ${C.HIDE.NAMES[res.kind] || 'escondite'} (máx. 20 s)</small>`, 'surv', 1600);
      } else if (action === 'pickup' && res.hide === false) Sound.click();
      else if (action === 'pickup' && res.search) {
        if (!res.found) store.screens.toast(res.reason || 'Vacío');
      } else if (action === 'pickup' && res.door) Sound.pop();
      else if (action === 'pickup' && res.type === 'wood') { Sound.pickup(); store.hud.feed('Has recogido maderas (F para ponerlas en una puerta)'); }
      else if (action === 'pickup') Sound.pickup();
      else if (action === 'item') Sound.useItem();
      else if (res.ability === 'sprint') Sound.sprint();
      else if (res.ability === 'track') Sound.track();
      else if (res.ability === 'lure') Sound.useItem();
      else if (res.ability === 'rally') Sound.whistle();
      else if (res.ability === 'howl') Sound.howl();
      else if (res.ability === 'dash') Sound.sprint();
      else if (res.ability === 'planks') store.hud.feed(this.myRole === 'monster' ? 'Has puesto maderas en la puerta (duran 15 s)' : `Has puesto maderas en la puerta (te quedan ${res.left})`);
    } else if (res.error && res.error !== 'Espera un momento') {
      store.screens.toast(res.error, 'err');
    }
  }

  // ------------------------------------------------------------ red
  registerNet() {
    const on = (ev, fn) => this.unsubs.push(Net.on(ev, fn));
    on('state', (s) => this.onState(s));
    on('game:playerTransformed', (d) => this.onTransformed(d));
    on('game:itemSpawned', (it) => this.addItem(it));
    on('game:itemCollected', (d) => this.removeItem(d.id, d.by === this.meId));
    on('game:itemUsed', (d) => this.onItemUsed(d));
    on('game:abilityUsed', (d) => this.onAbilityUsed(d));
    on('game:decoySpawned', (d) => this.decoyMeta.set(d.id, d));
    this.cloneMeta = new Map();
    this.hiddenKinds = new Map(); // id -> tipo de escondite (para dibujar al jugador dentro del pajar)
    on('game:hidden', (d) => {
      const view = this.views.get(d.id);
      if (view && d.on && d.kind === 'hollowlog' && this.myRole === 'survivor' && (this.map.theme === 'forest' || this.map.yard)) {
        enterLog(this, view, this.map.hides[d.hide]);
      } else if (view) leaveLog(view);
      if (d.on) this.hiddenKinds.set(d.id, d.kind);
      else this.hiddenKinds.delete(d.id);
    });
    on('game:decoyGone', (d) => this.onDecoyGone(d));
    on('game:smoke', (d) => this.addSmoke(d));
    on('game:radar', (d) => {
      const until = this.time.now + d.ms;
      this.radarPings = d.points.map((p) => ({ ...p, until }));
      store.hud.setRadar(d.points, d.ms);
      Sound.radar();
    });
    on('game:playerLeft', (d) => {
      const v = this.views.get(d.id);
      if (v) v.destroy();
      this.views.delete(d.id);
      this.interp.remove(d.id);
      store.hud.feed(`${d.name} ha abandonado la partida`);
    });
    on('game:ended', (summary) => this.onEnded(summary));
    // Romper maderas (E mantenida): progreso en el HUD
    on('game:breaking', (d) => {
      store.hud.setBreaking(d.pct);
      if (d.done) store.hud.feed('Has roto las maderas');
    });
    // Puerta atrancada por un monstruo: también colisiona en la predicción local
    on('game:door', (d) => {
      const house = this.map.houses[d.house];
      const door = house && house.doors[d.door];
      if (!door) return;
      const key = `${d.house}:${d.door}`;
      const old = this.doorBlocks.get(key);
      if (old) {
        const i = this.map.index.dynamic.indexOf(old.rect);
        if (i >= 0) this.map.index.dynamic.splice(i, 1);
        old.img.destroy();
        this.doorBlocks.delete(key);
      }
      if (!d.blocked) {
        if (d.broken && old) this.breakDoorEffect(door,d.by);
        return;
      }
      const rect = { t: 'r', x: door.x, y: door.y, w: door.w, h: door.h };
      this.map.index.dynamic.push(rect);
      const vertical = door.h > door.w;
      const img = this.add
        .image(door.x + door.w / 2, door.y + door.h / 2, 'planks')
        .setDisplaySize(vertical ? door.h : door.w, 20)
        .setRotation(vertical ? Math.PI / 2 : 0)
        .setDepth(DEPTH.CANOPY + 2); // por encima del borde del tejado
      this.doorBlocks.set(key, { rect, img });
      this.ringPulse(rect.x + rect.w / 2, rect.y + rect.h / 2, 0xff5a72);
      if (this.meView) this.soundAtWood(Sound.woodPlace,rect.x+rect.w/2,rect.y+rect.h/2);
      if (d.by === this.meId) store.hud.feed('Has atrancado la puerta con maderas' + (d.ms ? ` (${Math.round(d.ms / 1000)} s)` : ''));
      else if (this.myRole === 'survivor' && this.meView && MapGen.houseAt(this.map, this.meView.x, this.meView.y) === d.house && this.views.get(d.by)?.role === 'monster') {
        store.hud.showBanner('¡HAN ATRANCADO UNA PUERTA!<small>Sal por otra o espera a que la rompan</small>', 'mon', 2200);
      }
    });
    // --- Botiquín, Silbato, Aullido y Campanario
    const distPan = (x, y) => [Phaser.Math.Distance.Between(this.meView.x, this.meView.y, x, y), (x - this.meView.x) / 500];
    // --- Cepo, Frenesí (monstruos)
    this.traps = new Map();
    on('game:trapPlaced', (d) => {
      // solo llega a los monstruos: los supervivientes no saben dónde está
      const img = this.add.image(d.x, d.y, 'item_trap').setDepth(DEPTH.ITEM).setAlpha(0.55);
      this.traps.set(d.id, img);
    });
    on('game:trapGone', (d) => {
      const img = this.traps.get(d.id);
      if (img) img.destroy();
      this.traps.delete(d.id);
      if (!d.sprung) return;
      this.burst(d.x, d.y, [0xb8c0c8, 0xff5a72], 20);
      if (this.meView) Sound.pop(...distPan(d.x, d.y));
      const victim = this.roster.get(d.victimId);
      if (d.victimId === this.meId) store.hud.showBanner('¡CEPO!<small>Inmóvil 2 s</small>', 'mon', 2000);
      else if (d.hit && this.myRole === 'monster') {
        const { x, y, ms } = d.hit;
        const name = victim?.name || 'Un superviviente';
        const point = this.toForest(x, y);
        this.trapMarks.push({ ...point, worldX:x, worldY:y, until:this.time.now+ms });
        store.screens.toast(name + ' ha caído en tu cepo' + (point.y !== y ? ' · Planta superior' : ''), 'trap', ms);
      } else store.hud.feed((victim?.name || 'Alguien') + ' ha caído en un cepo');
    });
    on('game:frenzy', () => {
      if (this.myRole === 'monster') store.hud.showBanner('¡FRENESÍ!<small>Los monstruos van más rápido</small>', 'mon', 2200);
      else store.hud.showBanner('¡FRENESÍ DE LOS MONSTRUOS!<small>Van más rápido: escóndete</small>', 'mon', 2200);
    });
    // --- Escondites
    on('game:found', (d) => {
      const victim = this.roster.get(d.victimId);
      const name = C.HIDE.NAMES[d.kind] || 'escondite';
      this.burst(d.x, d.y, [0xff5a72, 0xc9a24a], 20);
      Sound.capture(...distPan(d.x, d.y));
      if (d.victimId === this.meId) store.hud.showBanner('¡TE HAN ENCONTRADO!<small>Aturdido un momento</small>', 'mon', 1800);
      else if (d.by === this.meId) store.hud.showBanner(`¡ENCONTRADO!<small>${victim ? victim.name : ''} estaba en el ${name}</small>`, 'mon', 1600);
      else store.hud.feed(`${victim ? victim.name : '?'} ha sido descubierto en un ${name}`);
    });
    on('game:searched', (d) => store.hud.feed(`${d.by} ha registrado un ${C.HIDE.NAMES[d.kind] || 'escondite'} vacío`));
    on('game:hidden', (d) => {
      if (d.id === this.meId && !d.on && d.reason === 'time') store.screens.toast('Llevas demasiado tiempo escondido: has salido');
    });
    on('game:saved', (d) => {
      if (d.victimId === this.meId) store.chronDuring?.add('segunda');
      const victim = this.roster.get(d.victimId);
      this.burst(d.x, d.y, [0xffffff, 0x9affe0, 0xe04a5a], 30);
      this.ringPulse(d.x, d.y, 0x9affe0);
      if (d.victimId === this.meId) {
        Sound.saved();
        store.hud.showBanner('¡EL BOTIQUÍN TE HA SALVADO!<small>Protegido 2,5 s: ¡corre!</small>', 'surv', 2200);
      } else if (d.monsterId === this.meId) {
        store.hud.showBanner('¡TENÍA UN BOTIQUÍN!<small>Estás aturdido 1,5 s</small>', 'mon', 1800);
      }
      store.hud.feed(`${victim ? victim.name : '?'} se salva con un botiquín`);
    });
    // --- Destello (superviviente): congela 3 s a los monstruos cercanos
    on('game:flash', (d) => {
      if (d.id === this.meId && d.hit > 0) store.chronDuring?.add('cegadora');
      const ring = this.add.image(d.x, d.y, 'ring').setDepth(DEPTH.FX + 2).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setTint(0xfff6c9);
      this.tweens.add({ targets: ring, scale: (d.r * 2) / 128, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
      this.burst(d.x, d.y, [0xffffff, 0xfff6c9], 26);
      Sound.saved();
      const [dd] = distPan(d.x, d.y);
      if (this.myRole === 'monster' && dd <= d.r) {
        store.hud.showBanner('¡DESTELLO!<small>Congelado 3 s</small>', 'mon', 2500);
        if (!Settings.get('reducedMotion')) this.cameras.main.flash(250, 255, 250, 220);
      } else if (d.id !== this.meId && this.myRole === 'survivor') store.hud.feed(`Destello: ${d.hit} monstruo(s) congelado(s)`);
    });
    // --- Teletransporte
    on('game:teleport', (d) => {
      this.burst(d.from.x, d.from.y, [0x9affe0, 0xb48cff], 22);
      this.ringPulse(d.from.x, d.from.y, 0xb48cff);
      if (d.to) {
        this.burst(d.to.x, d.to.y, [0x9affe0, 0xb48cff], 22);
        this.ringPulse(d.to.x, d.to.y, 0xb48cff);
      }
      if (d.id === this.meId) {
        Sound.useItem();
        if (!Settings.get('reducedMotion')) this.cameras.main.fadeIn(300, 180, 140, 255);
        store.hud.showBanner('¡TELETRANSPORTE!<small>Ahora estás en otro sitio del mapa</small>', 'surv', 1600);
      }
    });
    // --- Manada (monstruo): clones durante unos segundos
    on('game:pack', (d) => {
      d.ids.forEach((id) => this.cloneMeta.set(id, d));
      Sound.howl(...distPan(d.x, d.y));
      if (this.myRole === 'monster') store.hud.showBanner(`¡MANADA!<small>${d.name} se multiplica durante ${Math.round(d.ms / 1000)} s</small>`, 'mon', 1800);
      else store.hud.showBanner('¡LA MANADA!<small>Hay más monstruos durante unos segundos</small>', 'mon', 1800);
    });
    // el cuerpo que deja un monstruo al entrar en modo espectral (sin banner de Manada)
    on('game:husk', (d) => this.cloneMeta.set(d.id, d));
    // Aullido sombrío: los supervivientes cercanos ven la pantalla oscurecida
    on('game:dread', (d) => {
      const veil = document.getElementById('dread-veil');
      if (!veil) return;
      veil.classList.add('on');
      clearTimeout(this.dreadTimer);
      this.dreadTimer = setTimeout(() => veil.classList.remove('on'), d.ms);
    });
    on('game:dreadHowl', (d) => {
      Sound.howl(...distPan(d.x, d.y));
      this.ringPulse(d.x, d.y, 0x7a4cff);
    });
    on('game:cloneGone', (d) => {
      const v = this.decoyViews.get(d.id);
      if (v) v.destroy();
      this.decoyViews.delete(d.id);
      this.cloneMeta.delete(d.id);
      this.interp.remove(d.id);
      this.burst(d.x, d.y, [0x6a3a8a, 0x2a173a], 14);
    });
    on('game:bell', (d) => {
      if (d.byId === this.meId) store.chronDuring?.add('campana');
      Sound.bell(...distPan(d.x, d.y));
      this.ringPulse(d.x, d.y, 0xf2c45a);
      if (this.myRole === 'monster') store.hud.showBanner('¡CAMPANARIO!<small>Vas más lento 4 s</small>', 'mon', 2000);
      else store.hud.feed(`${d.by} ha tocado el campanario: los monstruos van más lentos`);
    });
    on('game:notice', (d) => {
      store.hud.showBanner(d.text.toUpperCase(), 'mon', 2000);
      if (d.kind === 'totem') Sound.sprint();
      else Sound.track();
    });
    // --- Ritual: reliquias y latidos
    on('game:relic', (d) => this.onRelic(d));
    on('game:relicPing', (d) => {
      const until = this.time.now + d.ms;
      this.radarPings = this.radarPings.concat(d.points.map((p) => ({ ...p, until })));
      store.hud.setRadar(d.points, d.ms, '#ffcb53');
      for (const p of d.points) this.ringPulse(p.x, p.y, 0xffcb53);
      Sound.heartbeat(0.45);
    });
    on('game:stairs', (d) => {
      // transición al cambiar de piso
      if (!Settings.get('reducedMotion')) this.cameras.main.fadeIn(350, 0, 0, 0);
      Sound.click();
      store.hud.feed(d.dir === 'up' ? 'Subes al piso de arriba de la mansión' : 'Bajas a la planta baja');
    });
  }

  /** Cambios de una reliquia del Ritual (todos los jugadores lo reciben). */
  onRelic(d) {
    const R = this.ritual;
    if (!R) return;
    R.onRelic(d);
    const v = R.relics.get(d.id);
    const what = R.article(v.data.type);
    const who = d.name || this.roster.get(d.by)?.name || 'Alguien';
    const [dd, pan] = this.meView ? [Phaser.Math.Distance.Between(this.meView.x, this.meView.y, d.x, d.y), (d.x - this.meView.x) / 500] : [0, 0];
    if (d.awake) {
      R.flare(d.x, d.y, 0xffd27a);
      Sound.track();
      store.hud.feed(`Ha despertado ${what}`);
    } else if (d.recalled) {
      R.flare(d.x, d.y, 0x8ff0c8);
      Sound.track();
      store.hud.feed(`${who} ha usado el Reclamo: ${what} vuelve a sus manos`);
    } else if (d.state === 'carried') {
      if (d.by !== this.meId) store.hud.feed(`${who} lleva ${what}`);
    } else if (d.state === 'done') {
      R.flare(R.altar.x, R.altar.y, R.kind === 'effigies' ? 0xff8a3a : 0xffd166);
      Sound.bell(Phaser.Math.Distance.Between(this.meView.x, this.meView.y, R.altar.x, R.altar.y), (R.altar.x - this.meView.x) / 500);
      if (d.done < d.total) {
        if (this.myRole === 'monster') store.hud.showBanner(`¡EL RITUAL AVANZA!<small>${d.done}/${d.total} · Rastreo durante 5 s: cázalos</small>`, 'mon', 2400);
        else store.hud.showBanner(`${R.text.done}<small>${d.done}/${d.total} · ${who} · los monstruos os rastrean 5 s</small>`, 'surv', 2400);
      }
    } else if (d.returned) {
      R.flare(d.x, d.y, 0xff3d64);
      Sound.howl(dd, pan);
      store.hud.feed(`${who} ha profanado ${what}: vuelve a su sitio`);
    } else if (d.dropped) {
      R.flare(d.x, d.y, 0xffcb53);
      if (d.reason !== 'manual') store.hud.feed(`${what[0].toUpperCase() + what.slice(1)} ha caído al suelo`);
    }
  }

  onState(s) {
    if (!this.map || this.ended) return;
    this.lastState = s;
    this.monsterMotion.sync(s.t);
    const full = s.me.r === 0 && (s.me.pk ?? 0) >= C.PLANKS.MAX;
    if (full !== !!this.planksFull) {
      this.planksFull = full;
      this.items.forEach((it) => this.refreshItemVisibility(it));
    }
    if (this.ritual) this.ritual.setState(s.ob);
    // Al cambiar de equipo, descartar también las posiciones previas de los ocultos.
    if (s.me.r === 1) {
      for (const [id, view] of this.views) {
        leaveLog(view);
        if (id !== this.meId && !s.p.some(p => p.i === id)) {
          this.interp.remove(id);
          view.setVisible(false);
        }
      }
      this.hiddenKinds.clear();
    }
    const now = performance.now();
    for (const e of s.p) {
      if (e.i === this.meId) continue;
      // señuelos y clones: solo si el servidor los ha anunciado (un jugador real puede tener un id que empiece igual)
      if (!this.views.has(e.i) && !this.decoyViews.has(e.i)) {
        if (this.decoyMeta.has(e.i)) this.createDecoyView(e.i);
        else if (this.cloneMeta.has(e.i)) this.createCloneView(e.i);
      }
      this.interp.resetIfStale(e, now);
      this.interp.push(e, now);
      const target = this.breakTarget(e.b);
      this.views.get(e.i)?.setDoorBreak(target,e.b?.[1],now);
    }
    this.prediction.reconcile(s.me);
    const role = s.me.r === 1 ? 'monster' : 'survivor';
    if (role !== this.myRole) this.setMyRole(role);
    this.checkLastStanding(s.sv);
    this.meView.setFlags(s.me.f, this.myRole);
    this.meView.setDoorBreak(this.breakTarget(s.me.b),s.me.b?.[1],now);
    this.tracks = s.me.tr || null;
    this.renderPrints(s.me.pr || []);

    // cuenta atrás final
    this.countdownEnd = s.t<=10000 ? performance.now()+s.t : null;
    const sec = Math.ceil(s.t / 1000);
    if (sec !== this.lastTickSecond) {
      if (sec <= 10 && sec > 0) Sound.tick();
      this.lastTickSecond = sec;
    }
  }

  /** Rastro: huellas de supervivientes que esprintan (solo llegan a los monstruos). */
  renderPrints(prints) {
    if (!this.printPool) this.printPool = [];
    prints.forEach(([x, y, a, age], i) => {
      let img = this.printPool[i];
      if (!img) {
        img = this.add.image(0, 0, 'footprint').setDepth(DEPTH.DECOR + 0.9);
        this.printPool.push(img);
      }
      const side = i % 2 ? 4 : -4; // alternar pie izquierdo / derecho
      img
        .setVisible(true)
        .setPosition(x - Math.sin(a) * side, y + Math.cos(a) * side)
        .setRotation(a)
        .setAlpha(Math.max(0.1, 1 - age / C.MONSTER.TRAIL_MS));
    });
    for (let i = prints.length; i < this.printPool.length; i++) this.printPool[i].setVisible(false);
  }

  /** Clon de la Manada: se dibuja como un monstruo más ("Nombre (clon)"). */
  createCloneView(id) {
    const meta = this.cloneMeta.get(id);
    const owner = meta ? this.roster.get(meta.owner) : null;
    const v = new PlayerView(this, { id, name: `${owner?.monsterName ?? meta?.name ?? '?'} (clon)`, color: owner ? owner.color : C.COLORS[0], role: 'monster' });
    if (meta) v.setPosition(meta.x, meta.y);
    this.decoyViews.set(id, v);
  }

  createDecoyView(id) {
    const meta = this.decoyMeta.get(id);
    if (!meta) return;
    // Los monstruos ven el señuelo como un superviviente normal
    const forSurvivor = this.myRole === 'survivor';
    // el señuelo copia también la bufanda: si no, delataría que es falso
    const v = new PlayerView(this, { id, name: meta.name, color: meta.color, role: 'survivor', isDecoy: forSurvivor, scarf: !!this.views.get(meta.ownerId)?.scarf });
    v.setPosition(meta.x, meta.y);
    this.decoyViews.set(id, v);
  }

  setMyRole(role) {
    if (role==='monster') this.clearRoundArt();
    this.myRole = role;
    this.meView.setRole(role);
    store.hud.setRole(role);
    // los objetos visibles dependen del equipo
    this.items.forEach((it) => this.refreshItemVisibility(it));
  }

  onTransformed(d) {
    const v = this.views.get(d.victimId);
    if (v) v.setRole('monster',false,d.reason==='monster_left' ? C.REPLACEMENT_FREEZE_MS : C.TRANSFORM_FREEZE_MS);
    const victim = this.roster.get(d.victimId);
    const monster = d.monsterId ? this.roster.get(d.monsterId) : null;
    const dist = Phaser.Math.Distance.Between(this.meView.x, this.meView.y, d.x, d.y);
    const pan = (d.x - this.meView.x) / 500;
    const caught = d.victimId === this.meId;
    const hunter = d.monsterId === this.meId;
    const cinematic = victim && (caught || hunter) && d.reason !== 'monster_left' &&
      !Settings.get('reducedMotion') && !document.hidden;
    if (cinematic) {
      this.stopCapture?.();
      const converts = d.survivorsLeft > 0;
      this.finalStrike = !converts;
      this.stopCapture = playCapture(this.actorTheme, Math.max(0, C.COLORS.indexOf(victim.color)), hunter && converts, converts);
      if (this.secret67) Sound.oddStrike();
      else Sound.clawStrike();
    } else Sound.capture(dist, pan);
    this.burst(d.x, d.y, [0xff3d64, 0xb44dff, 0xffffff], 36);
    if (!Settings.get('reducedMotion') && dist < 500) this.cameras.main.shake(260, 0.008 * (1 - dist / 500));

    if (caught) {
      this.setMyRole('monster');
      if (!cinematic) Sound.transformed();
      const noticeMs = cinematic && d.survivorsLeft>0 ? C.TRANSFORM_FREEZE_MS+1550 : 3500;
      store.hud.showBanner('¡TE HAN ATRAPADO!<small>Ahora eres un MONSTRUO. Caza a los que quedan.</small>', 'mon', noticeMs);
    } else if (hunter) {
      store.hud.showBanner(`¡CAPTURA!<small>${victim ? victim.name : 'Un superviviente'} se une a los monstruos</small>`, 'mon', 2000);
    }
    if (d.reason === 'monster_left') store.hud.feed(`${victim ? victim.name : '?'} se convierte en monstruo (el anterior abandonó)`);
    else store.hud.feed(`${monster ? monster.name : '?'} ha transformado a ${victim ? victim.name : '?'} · quedan ${d.survivorsLeft}`);
    this.checkLastStanding(d.survivorsLeft);
  }

  clearRoundArt() {
    this.stopPhoto?.();
    this.stopSolo?.();
    this.stopPhoto = this.stopSolo = null;
  }

  // El estado también cubre una desconexión sin evento de transformación.
  checkLastStanding(count) {
    if (!Number.isInteger(count)) return;
    const previous = this.survivors;
    this.survivors = count;
    if (this.soloShown || this.ended || this.myRole !== 'survivor' || count !== 1 || previous <= 1) return;
    this.soloShown = true;
    this.clearRoundArt();
    store.hud.showBanner('');
    if (!document.hidden) this.stopSolo = lastStanding(this.secret67);
  }

  // ------------------------------------------------------------ objetos
  addItem(it) {
    if (this.items.has(it.id)) return;
    const team = C.ITEMS[it.type].team;
    const base = this.add.image(it.x, it.y, team === 'monster' ? 'item_base_mon' : 'item_base_surv').setDepth(DEPTH.ITEM).setBlendMode(Phaser.BlendModes.ADD);
    const icon = this.add.image(it.x, it.y, `item_${it.type}`).setDisplaySize(40, 40).setDepth(DEPTH.ITEM + 0.1);
    const entry = { data: it, team, base, icon, tweens: [] };
    if (!Settings.get('reducedMotion')) {
      entry.tweens.push(this.tweens.add({ targets: icon, y: it.y - 5, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
      entry.tweens.push(this.tweens.add({ targets: base, alpha: { from: 0.6, to: 1 }, scale: { from: 0.9, to: 1.05 }, duration: 1100, yoyo: true, repeat: -1 }));
    }
    this.items.set(it.id, entry);
    this.refreshItemVisibility(entry);
  }

  refreshItemVisibility(entry) {
    // con las 3 maderas en la mochila no se ven más maderas por el mapa hasta gastar una
    const full = entry.data.type === 'wood' && this.myRole === 'survivor' && this.planksFull;
    const vis = entry.team === this.myRole && !full;
    entry.base.setVisible(vis);
    entry.icon.setVisible(vis);
  }

  removeItem(id, mine) {
    const e = this.items.get(id);
    if (!e) return;
    if (e.base.visible) this.burst(e.data.x, e.data.y, e.team === 'monster' ? [0xff5a72] : [0x5ad1c4, 0xffffff], mine ? 18 : 8);
    e.tweens.forEach((t) => t.remove());
    e.base.destroy();
    e.icon.destroy();
    this.items.delete(id);
  }

  onItemUsed(d) {
    const tint = this.myRole === 'monster' ? 0xff5a72 : 0x5ad1c4;
    this.ringPulse(d.x, d.y, tint);
  }

  onAbilityUsed(d) {
    if (d.ability === 'sprint') this.dustTimers.set(d.id, this.time.now + 2500);
  }

  addSmoke(d) {
    const puffs = [];
    const n = Settings.get('reducedMotion') ? 10 : 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = (i % 3) * d.r * 0.3;
      const p = this.add
        .image(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r, 'puff')
        .setDepth(DEPTH.SMOKE)
        .setScale(0.4)
        .setAlpha(0)
        .setRotation(a);
      this.tweens.add({ targets: p, scale: 2.4 + (i % 3) * 0.4, alpha: 0.95, duration: 700, ease: 'Cubic.easeOut' });
      if (!Settings.get('reducedMotion')) this.tweens.add({ targets: p, rotation: a + 1.2, duration: d.ms, ease: 'Linear' });
      puffs.push(p);
    }
    this.time.delayedCall(d.ms - 800, () => {
      puffs.forEach((p) => this.tweens.add({ targets: p, alpha: 0, scale: p.scale * 1.2, duration: 800, onComplete: () => p.destroy() }));
    });
    if (this.meView) Sound.smoke(Phaser.Math.Distance.Between(this.meView.x, this.meView.y, d.x, d.y), (d.x - this.meView.x) / 500);
  }

  onDecoyGone(d) {
    const v = this.decoyViews.get(d.id);
    if (v) v.destroy();
    this.decoyViews.delete(d.id);
    this.decoyMeta.delete(d.id);
    this.interp.remove(d.id);
    if (d.popped) {
      this.burst(d.x, d.y, [0xcfd8dc, 0x9aa7b2], 20);
      if (this.myRole === 'survivor') store.hud.feed('Un monstruo ha mordido un señuelo: aturdido 2 s');
      if (this.meView) Sound.pop(Phaser.Math.Distance.Between(this.meView.x, this.meView.y, d.x, d.y), (d.x - this.meView.x) / 500);
    }
  }

  // ------------------------------------------------------------ efectos
  breakTarget(progress) {
    const rect = progress && this.doorBlocks.get(progress[0])?.rect;
    return rect ? { key: progress[0], x: rect.x + rect.w/2, y: rect.y + rect.h/2 } : null;
  }

  soundAtWood(play,x,y) {
    const dx = x-this.meView.x, dy = y-this.meView.y;
    play(Math.hypot(dx,dy),dx/500);
  }

  hitWood(door) {
    if (this.meView && this.doorBlocks.has(door.key)) this.soundAtWood(Sound.woodKnock,door.x,door.y);
  }

  breakDoorEffect(door, by) {
    const x = door.x + door.w/2, y = door.y + door.h/2;
    const view = this.views.get(by);
    if (view?.visibleNow) view.finishDoorBreak({ x, y });
    if (!this.meView) return;
    const dx = x-this.meView.x, dy = y-this.meView.y;
    this.soundAtWood(Sound.woodBreak,x,y);
    if (Settings.get('reducedMotion') || Math.hypot(dx,dy) > 720) return;
    const vertical = door.h > door.w;
    for (let i=0;i<9;i++) {
      const slide = (i/8-.5) * (vertical ? door.h : door.w);
      const chip = this.add.rectangle(x + (vertical ? 0 : slide),y + (vertical ? slide : 0),
        4+i%4*2,2+i%2,[0x98603c,0xc18951,0x603a2b][i%3]);
      chip.setDepth(DEPTH.CANOPY + 3).setRotation(i*.7);
      const angle = i*2.39;
      this.tweens.add({ targets: chip, x: chip.x + Math.cos(angle)*(19+i*3),
        y: chip.y + Math.sin(angle)*(19+i*3), rotation: chip.rotation+1.6,
        alpha: 0, duration: 230+i*16, ease: 'Quad.easeOut', onComplete: () => chip.destroy() });
    }
  }

  burst(x, y, tints, qty) {
    if (Settings.get('reducedMotion')) qty = Math.ceil(qty / 3);
    const em = this.add.particles(x, y, 'spark', {
      speed: { min: 60, max: 240 },
      lifespan: { min: 350, max: 750 },
      scale: { start: 1.2, end: 0 },
      tint: tints,
      blendMode: 'ADD',
      emitting: false,
    });
    em.setDepth(DEPTH.FX + 1);
    em.explode(qty);
    this.time.delayedCall(900, () => em.destroy());
  }

  ringPulse(x, y, tint) {
    const r = this.add.image(x, y, 'ring').setTint(tint).setDepth(DEPTH.FX).setScale(0.2).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: r, scale: 1.6, alpha: 0, duration: 650, onComplete: () => r.destroy() });
  }

  dust(x, y) {
    const d = this.add.image(x, y, 'dust').setDepth(DEPTH.PLAYER - 2).setScale(0.8);
    this.tweens.add({ targets: d, alpha: 0, scale: 1.6, duration: 500, onComplete: () => d.destroy() });
  }

  // ------------------------------------------------------------ final
  clearCountdown() {
    this.countdownArt?.stop();
    this.countdownArt=null;
    this.countdownEnd=null;
  }

  onEnded(summary) {
    if (this.ended) return;
    this.monsterMotion.stop();
    this.clearCountdown();
    this.clearRoundArt();
    this.ended = true;
    Sound.setMapAmbience(null);
    Input.setEnabled(false);
    this.prediction.enabled = false;
    store.inGame = false;
    const ritualWin = summary.reason === 'ritual' && summary.ritual && RITUAL_TEXT[summary.ritual.kind];
    const txt = ritualWin ? ritualWin.win :
      summary.winner === 'monsters'
        ? (this.map.theme === 'city' ? '¡LOS MONSTRUOS GANAN!<small>La ciudad ya es de Mergo</small>' : '¡LOS MONSTRUOS GANAN!<small>El bosque se ha quedado en silencio</small>')
        : summary.winner === 'survivors'
          ? '¡LOS SUPERVIVIENTES RESISTEN!<small>Ha amanecido en el bosque</small>'
          : 'PARTIDA TERMINADA';
    const motion = !Settings.get('reducedMotion');
    const podiumDelay=2200;
    if (summary.winner==='monsters' && motion && !document.hidden) {
      if(!this.finalStrike)this.stopCapture?.();
      store.hud.showBanner('');
      this.stopEscape=bloodMoon(this.secret67,this.finalStrike ? 920 : 0,podiumDelay);
    } else if (ritualWin && summary.winner==='survivors' && motion && !document.hidden) {
      this.stopCapture?.();
      store.hud.showBanner('');
      this.stopEscape = playEscape(summary.ritual.kind,this.actorTheme,summary.players,txt.split('<')[0]);
      Sound.escape(summary.ritual.kind);
    } else {
      store.hud.showBanner(txt, summary.winner === 'monsters' ? 'mon' : 'surv', 0);
      if (motion) this.cameras.main.zoomTo(this.cameras.main.zoom * 1.15, 1800, 'Sine.easeInOut');
    }
    // setTimeout (no el reloj de Phaser): funciona aunque la pestaña esté en segundo plano
    this.endTimer = setTimeout(() => {
      this.stopEscape?.();
      this.stopEscape = null;
      store.hud.show(false);
      store.screens.showEnd(summary);
    }, podiumDelay);
  }

  // ================================================================= update
  playStep(view, flags) {
    if (!view.stepped || this.ended || document.hidden) return;
    const dx = view.x - this.meView.x;
    const dist = Math.hypot(dx, view.y - this.meView.y);
    if (dist >= 280 || (flags & (C.F.HIDDEN | C.F.TRANSFORMING))) return;
    if (!view.isMe && ((flags & C.F.INVIS) || !view.visibleNow)) return;
    const { x, y } = view;
    const map = this.map;
    let surface;
    if (map.theme === 'school' && !map.yard) {
      surface = 'tile';
    } else if (map.city) {
      // ciudad: baldosa en los locales, hierba en la plaza, cascotes en los solares y asfalto en la calle
      const shop = map.houses.find(h => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h);
      const B = map.city.blocks.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
      const cell = Math.floor(y / map.tile) * map.cols + Math.floor(x / map.tile);
      if (shop) surface = 'tile';
      else if (B && B.role === 'plaza') surface = this.pathTiles.has(cell) ? 'stone' : 'grass';
      else if (B && (B.role === 'ruin' || B.role === 'shrine')) surface = 'rubble';
      else surface = 'stone';
    } else if (map.yard) {
      // instituto del bosque: madera en el gimnasio y las aulas, baldosa dentro, asfalto o hierba fuera
      const wing = map.houses.find(h => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h);
      const room = wing && wing.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      const cell = Math.floor(y / map.tile) * map.cols + Math.floor(x / map.tile);
      if (wing) surface = room && (room.type === 'classroom' || room.type === 'gym') ? 'wood' : 'tile';
      else {
        const c0 = map.yard.compound;
        const inside = x > c0.x && x < c0.x + c0.w && y > c0.y && y < c0.y + c0.h;
        surface = this.pathTiles.has(cell) ? (inside ? 'stone' : 'dirt') : 'grass';
      }
    } else {
      const room = map.houses.find(h => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h);
      const cell = Math.floor(y / map.tile) * map.cols + Math.floor(x / map.tile);
      if (room) surface = room.kind === 'ruin' ? 'rubble' : 'wood';
      else surface = this.pathTiles.has(cell) ? 'dirt' : 'grass';
    }
    Sound.footstep(surface, view.role === 'monster', dist, dx / 280);
  }

  /** Flecha en el borde de la pantalla que señala dónde entregar la reliquia que llevas. */
  /** Flecha en el borde hacia una reliquia tirada en el suelo (solo supervivientes que no cargan nada). */
  updateDroppedArrow() {
    const el = document.getElementById('relic-arrow');
    if (!el) return;
    const carrying = this.lastState && this.lastState.me.f & C.F.CARRY;
    const r = this.ritual && this.myRole === 'survivor' && !carrying && this.meView
      ? this.ritual.summary().relics.filter((q) => q.state === 'rest' && q.away)
        .sort((a, b) => (a.x - this.meView.x) ** 2 + (a.y - this.meView.y) ** 2 - (b.x - this.meView.x) ** 2 - (b.y - this.meView.y) ** 2)[0]
      : null;
    if (!r) { el.hidden = true; return; }
    const wv = this.cameras.main.worldView;
    const nx = (r.x - wv.x) / wv.width;
    const ny = (r.y - wv.y) / wv.height;
    if (nx > .06 && nx < .94 && ny > .08 && ny < .86) { el.hidden = true; return; }
    const dx = nx - .5, dy = ny - .5;
    const k = Math.min(.42 / Math.max(Math.abs(dx), 1e-6), .32 / Math.max(Math.abs(dy), 1e-6));
    el.hidden = false;
    el.style.left = (50 + dx * k * 100) + '%';
    el.style.top = (50 + dy * k * 100) + '%';
    el.firstElementChild.style.transform = `rotate(${Math.atan2(dy * wv.height, dx * wv.width)}rad)`;
    el.lastElementChild.textContent = `${this.ritual.article(r.type).replace(/^(un|una|el|la|las|los) /, '')} caído · ${Math.round(Math.hypot(r.x - this.meView.x, r.y - this.meView.y) / 10)} m`;
  }

  updateAltarArrow() {
    this.updateDroppedArrow();
    // Aullido sombrío: el círculo de visión sigue al personaje (la cámara no siempre lo deja centrado)
    const veil = document.getElementById('dread-veil');
    if (veil && veil.classList.contains('on') && this.meView) {
      const wv = this.cameras.main.worldView;
      veil.style.setProperty('--vx', ((this.meView.x - wv.x) / wv.width * 100).toFixed(1) + '%');
      veil.style.setProperty('--vy', ((this.meView.y - wv.y) / wv.height * 100).toFixed(1) + '%');
    }
    const el = document.getElementById('altar-arrow');
    if (!el) return;
    const carrying = this.ritual && this.lastState && this.lastState.me.f & C.F.CARRY && this.meView;
    if (!carrying) { el.hidden = true; return; }
    const a = this.ritual.altar;
    const wv = this.cameras.main.worldView;
    const nx = (a.x - wv.x) / wv.width;
    const ny = (a.y - wv.y) / wv.height;
    const dist = Math.round(Math.hypot(a.x - this.meView.x, a.y - this.meView.y) / 10);
    if (nx > .06 && nx < .94 && ny > .08 && ny < .86) { el.hidden = true; return; } // el altar ya se ve
    // punto del borde en la dirección del altar (desde el centro de la pantalla)
    const dx = nx - .5, dy = ny - .5;
    const k = Math.min(.42 / Math.max(Math.abs(dx), 1e-6), .32 / Math.max(Math.abs(dy), 1e-6));
    el.hidden = false;
    el.style.left = (50 + dx * k * 100) + '%';
    el.style.top = (50 + dy * k * 100) + '%';
    el.firstElementChild.style.transform = `rotate(${Math.atan2(dy * wv.height, dx * wv.width)}rad)`;
    el.lastElementChild.textContent = `${this.ritual.text.altar} · ${dist} m`;
  }

  update(time, delta) {
    // recorte: solo se dibuja lo que está cerca de la cámara (cada 100 ms)
    if (this.world && this.world.cull && time > (this.nextCull || 0)) {
      this.nextCull = time + 100;
      this.world.cull(this.cameras.main);
    }
    if (this.mode !== 'play' || !this.map || !this.prediction) return;
    const now = performance.now();
    const reduced = Settings.get('reducedMotion');

    if (this.countdownEnd && !reduced && !document.hidden && now<this.countdownEnd) {
      this.countdownArt ??= finalSeconds(this.game.canvas,this.secret67);
      this.countdownArt.draw(this.countdownEnd-now,now);
    } else if(this.countdownArt) this.clearCountdown();

    // ---- jugador local (predicción)
    const dir = this.ended ? { x: 0, y: 0 } : Input.direction();
    this.prediction.update(delta, dir);
    const rp = this.prediction.renderPos();
    this.meView.setPosition(rp.x, rp.y);
    const upstairs = rp.y > this.map.height + 100;
    if (upstairs !== this.upstairs) {
      this.upstairs = upstairs;
      this.setCameraArea(upstairs);
      this.cameras.main.centerOn(rp.x, rp.y);
    }
    if (this.prediction.moving) this.meView.setAngle(this.prediction.angle);
    this.meView.animate(this.prediction.moving, delta);
    this.playStep(this.meView, this.meView.flags);
    if (this.meView.flags & C.F.TRANSFORMING) this.meView.setFlags(this.meView.flags, this.myRole);

    // ---- otros jugadores y señuelos (interpolación)
    const updateRemote = (id, view) => {
      if (this.interp.isStale(id, now)) {
        view.setVisible(false);
        return;
      }
      const s = this.interp.sample(id, now);
      if (!s) return;
      view.setVisible(true);
      view.setRole(s.r === 1 ? 'monster' : 'survivor');
      view.setPosition(s.x, s.y);
      if (s.m) view.setAngle(s.a);
      view.animate(!!s.m, delta);
      view.setFlags(s.f, this.myRole);
      this.playStep(view, s.f);
    };
    for (const [id, view] of this.views) if (id !== this.meId) updateRemote(id, view);
    for (const [id, view] of this.decoyViews) updateRemote(id, view);
    if(!this.ended)this.monsterMotion.update(now,reduced);
    for (const v of this.views.values()) {
      if (!v.peek) continue;
      if (this.myRole !== 'survivor' || !v.visibleNow || v.role !== 'survivor') leaveLog(v);
      else updateLog(v, time, reduced);
    }
    separateLabels(this.views, this.decoyViews);
    if (this.ritual) this.ritual.update(time);

    // ---- polvo al esprintar
    if (!reduced && time > (this.nextDust || 0)) {
      this.nextDust = time + 90;
      for (const [id, until] of this.dustTimers) {
        if (time > until) {
          this.dustTimers.delete(id);
          continue;
        }
        const v = this.views.get(id);
        if (v && v.visibleNow && v.moving) this.dust(v.x, v.y + 6);
      }
    }

    // ---- pajar: el superviviente escondido se ve DENTRO, entre la paja (solo lo ve su equipo)
    for (const [id, v] of this.views) {
      const inHay = !!(v.flags & C.F.HIDDEN) && this.hiddenKinds.get(id) === 'haystack' && v.visibleNow;
      if (inHay) {
        if (!v.hayCover) v.hayCover = this.add.image(0, 0, 'hay_cover').setDepth(DEPTH.PLAYER + 0.5);
        v.hayCover.setVisible(true).setPosition(v.x, v.y);
        v.body.setAlpha(0.95).setScale(v.normalScale * (0.62 / 0.85));
      } else if (v.hayCover && v.hayCover.visible) {
        v.hayCover.setVisible(false);
        v.body.setScale(v.normalScale);
      }
    }

    // ---- copas y arbustos transparentes sobre el jugador local
    this.updateFoliage(rp.x, rp.y);

    // ---- objeto cercano (pista "E para recoger")
    if (time - this.lastHud > 100) {
      let near = null;
      let best = C.PICKUP_RANGE * C.PICKUP_RANGE;
      const meCarry = this.ritual && this.lastState && this.lastState.me.f & C.F.CARRY;
      // la reliquia del Ritual tiene prioridad sobre los objetos (igual que en el servidor)
      const relic = this.ritual && this.myRole === 'survivor' && !meCarry && this.ritual.near(rp.x, rp.y);
      if (relic) near = { relic: relic.type, altar: this.ritual.text.altar };
      else for (const e of this.items.values()) {
        if (!e.base.visible) continue;
        const d2 = (e.data.x - rp.x) ** 2 + (e.data.y - rp.y) ** 2;
        if (d2 < best) {
          best = d2;
          near = e.data;
        }
      }
      // Escondites: dentro → salir; cerca → esconderse (superviviente) o registrar (monstruo)
      const hiddenNow = this.lastState && this.lastState.me.f & C.F.HIDDEN;
      if (hiddenNow) near = { hideAction: 'exit' };
      else if (!near && meCarry) near = { relicDrop: true };
      else if (!near) {
        const hs = MapGen.hideAt(this.map, rp.x, rp.y, C.HIDE.RANGE);
        if (hs) near = { hideAction: this.myRole === 'monster' ? 'search' : 'hide', kind: hs.kind };
      }
      if (this.lastState && this.lastState.me.f & C.F.SPECTRAL) near = { spectralReturn: true };
      // Junto a una puerta y sin objeto cerca: F la atranca con maderas (monstruo, o superviviente con maderas) y el monstruo las rompe con E mantenida
      // El superviviente solo ve el aviso de poner si le quedan maderas en la mochila
      const canPlank = this.myRole === 'monster' || (this.lastState && (this.lastState.me.pk ?? 0) > 0);
      if (!near && canPlank) {
        const R = C.MONSTER.DOOR_RANGE;
        let planked = false;
        for (const h of this.map.houses) {
          for (let i = 0; i < h.doors.length; i++) {
            const d = h.doors[i];
            const close = (d.x + d.w / 2 - rp.x) ** 2 + (d.y + d.h / 2 - rp.y) ** 2 < R * R;
            if (!close) continue;
            if (this.doorBlocks.has(h.id + ':' + i)) planked = true;
            else near = { door: true };
          }
        }
        if (!near && planked && this.myRole === 'monster') near = { breakDoor: true };
      }
      store.hud.setPickupHint(this.ended ? null : near);
      if (this.lastState) store.hud.update(this.lastState);
      if (this.ritual) store.hud.updateRitual(this.ritual.summary(), !!meCarry, this.myRole);
      this.lastHud = time;
    }
    // flecha hacia el altar mientras cargas una reliquia (y no lo tienes a la vista)
    this.updateAltarArrow();
    if (time - this.lastMini > 200) {
      const allies = [];
      if (this.myRole === 'monster') for (const [id, v] of this.views) {
        if (id !== this.meId && v.visibleNow && v.role === this.myRole) allies.push({ ...this.toForest(v.x, v.y), color: v.color, role: v.role });
      }
      this.trapMarks = this.trapMarks.filter(mark => mark.until > time);
      const marks = this.ritual ? this.ritual.summary().relics.filter((r) => r.state === 'rest' || r.state === 'dormant').map((r) => ({ ...this.toForest(r.x, r.y), state: r.state })) : null;
      const carrying = !!(this.ritual && this.lastState && this.lastState.me.f & C.F.CARRY);
      store.hud.drawMinimap(this.toForest(rp.x, rp.y), allies, this.trapMarks, marks && { altar: this.ritual.altar, relics: marks, carrying },
        this.myRole === 'survivor' ? [...this.items.values()].filter((e) => e.data.type === 'wood' && !this.planksFull).map((e) => this.toForest(e.data.x, e.data.y)) : []);
      this.lastMini = time;
    }

    // ---- latido si un monstruo está cerca (solo supervivientes)
    if (this.myRole === 'survivor' && !this.ended) {
      let dmin = Infinity;
      for (const [id, v] of this.views) {
        if (id === this.meId || v.role !== 'monster' || !v.visibleNow) continue;
        dmin = Math.min(dmin, Phaser.Math.Distance.Between(rp.x, rp.y, v.x, v.y));
      }
      if (dmin < 450 && time > this.nextBeat) {
        const k = 1 - dmin / 450;
        Sound.heartbeat(k);
        this.nextBeat = time + 1100 - k * 650;
      }
    }

    // ---- silbidos de los señuelos
    if (time > this.nextDecoyPing) {
      for (const v of this.decoyViews.values()) {
        if (!v.visibleNow) continue;
        Sound.decoyPing(Phaser.Math.Distance.Between(rp.x, rp.y, v.x, v.y), (v.x - rp.x) / 500);
      }
      this.nextDecoyPing = time + 1400;
    }
  }

  updateFoliage(x, y) {
    // tejado de la casa en la que estás: casi transparente para ver el interior
    const inHouse = MapGen.houseAt(this.map, x, y);
    if (!this.ended) Sound.setMapAmbience(this.map.theme, inHouse >= 0);
    this.world.roofs.forEach((r, i) => {
      if (!r) return; // el piso superior no tiene tejado
      const target = i === inHouse ? .12 : 1;
      if (r.alpha !== target) r.setAlpha(Phaser.Math.Linear(r.alpha, target, 0.25));
      if (Math.abs(r.alpha - target) < 0.02) r.setAlpha(target);
    });
    // ciudad: la torre que te tapa (estás detrás de su fachada) se vuelve translúcida
    for (const t of this.world.towers || []) {
      const target = x > t.x0 && x < t.x1 && y > t.y0 && y < t.y1 ? 0.3 : 1;
      if (t.img.alpha !== target) t.img.setAlpha(Phaser.Math.Linear(t.img.alpha, target, 0.25));
      if (Math.abs(t.img.alpha - target) < 0.02) t.img.setAlpha(target);
    }

    const near = new Set();
    const obs = Collision.query(this.map.index, x, y, 70);
    for (const o of obs) {
      const c = this.world.canopies.get(o);
      if (c && Phaser.Math.Distance.Between(x, y, o.x, o.y) < c.displayWidth * 0.48) near.add(c);
    }
    for (const c of this.fadedCanopies) if (!near.has(c)) c.setAlpha(1);
    for (const c of near) c.setAlpha(0.32);
    this.fadedCanopies = near;

    const nb = new Set();
    for (const b of this.world.bushesNear(x, y)) {
      if (Phaser.Math.Distance.Between(x, y, b.x, b.y) < b.getData('r') + 10) nb.add(b);
    }
    for (const b of this.fadedBushes) if (!nb.has(b)) b.setAlpha(1);
    for (const b of nb) b.setAlpha(0.45);
    this.fadedBushes = nb;
  }
}

/** Evita que dos nombres visibles se dibujen uno encima del otro. */
function separateLabels(views, decoys) {
  const names = [];
  for (const group of [views, decoys]) {
    for (const view of group.values()) {
      if (!view.visibleNow || !view.label.visible) continue;
      const label = view.label;
      // setPosition ya ha fijado la altura normal de cada etiqueta.
      let y = label.y;
      for (let n = 0; n < names.length; n++) {
        const other = names[n];
        if (Math.abs(label.x - other.x) > (label.displayWidth + other.displayWidth) / 2 + 3) continue;
        if (y > other.y - other.displayHeight - 1 && y - label.displayHeight < other.y + 1) {
          y = other.y - other.displayHeight - 2;
          n = -1;
        }
      }
      label.y = y;
      names.push(label);
    }
  }
}
