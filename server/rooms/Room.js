/**
 * Room: una sala con su código, sus jugadores y (si está jugando) su partida.
 *
 * Cada sala usa su propio "canal" de Socket.IO (room:<código>), de modo que
 * los mensajes de una partida nunca llegan a jugadores de otra sala.
 */
const crypto = require('crypto');
const C = require('../../shared/constants');
const { Game } = require('../game/Game');

class Room {
  constructor({ code, io, isPublic, stats, onEmpty, mode = 'normal' }) {
    this.code = code;
    this.io = io;
    this.isPublic = !!isPublic;
    this.stats = stats;
    this.onEmpty = onEmpty;
    this.channel = `room:${code}`;
    this.players = new Map(); // id -> {id, socketId, name, color}
    this.hostId = null;
    this.state = 'lobby'; // 'lobby' | 'playing'
    this.eyeStep = 0;
    this.swaps = new Map(); // propuestas entre personas, solo en la sala de espera
    this.settings = { durationMin: C.DEFAULT_DURATION_MIN, mapType: 'forest', mode: mode === '67' ? '67' : 'normal', bots: 0, botLevel: 'normal', botMonster: false };
    this.game = null;
    this.lastResult = null;
    this.createdAt = Date.now();
  }

  get isFull() {
    return this.players.size >= C.MAX_PLAYERS;
  }

  get humans() {
    return Array.from(this.players.values()).filter((p) => !p.isBot);
  }

  get bots() {
    return Array.from(this.players.values()).filter((p) => p.isBot);
  }

  displayName(player) {
    if (this.settings.mode !== '67') return player.name;
    const character = C.HUNTED_67_NAMES[C.COLORS.indexOf(player.color)];
    return player.isBot ? 'Bot ' + character : player.name + ' (' + character + ')';
  }

  freeColor() {
    const used = new Set(Array.from(this.players.values()).map((p) => p.color));
    return C.COLORS.find((c) => !used.has(c)) || C.COLORS[0];
  }

  /** Añade un jugador. Devuelve {player} o {error}. */
  addPlayer(socket, playerId, name, cosmetic = {}) {
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado. Espera a que termine.' };
    // si la sala está llena por culpa de los bots, un bot deja su sitio a la persona
    if (this.isFull && this.bots.length) {
      const bot = this.bots[this.bots.length - 1];
      this.players.delete(bot.id);
      this.settings.bots = this.bots.length;
      if (!this.bots.length) this.settings.botMonster = false;
    }
    if (this.isFull) return { error: `La sala está llena (máx. ${C.MAX_PLAYERS}).` };
    // Evitar nombres repetidos dentro de la sala
    let finalName = name;
    const names = new Set(Array.from(this.players.values()).map((p) => p.name.toLowerCase()));
    for (let n = 2; names.has(finalName.toLowerCase()); n++) finalName = `${name.slice(0, C.NAME_MAX - 2)}${n}`;

    const player = { id: playerId, socketId: socket.id, name: finalName, color: this.freeColor(), scarf: !!cosmetic.scarf };
    this.players.set(playerId, player);
    if (!this.hostId) this.hostId = playerId;
    socket.join(this.channel);
    this.broadcastUpdate();
    return { player };
  }

  /** Quita un jugador (abandono o desconexión) y reasigna el anfitrión. */
  removePlayer(playerId, socket) {
    const player = this.players.get(playerId);
    if (!player) return;
    this.clearSwaps(playerId);
    this.players.delete(playerId);
    if (socket) socket.leave(this.channel);
    if (this.game) this.game.removePlayer(playerId);

    // sin personas no hay sala (los bots solos no juegan)
    if (this.humans.length === 0) {
      this.players.clear();
      this.destroy();
      if (this.onEmpty) this.onEmpty(this);
      return;
    }
    if (this.hostId === playerId) {
      // El siguiente jugador más antiguo pasa a ser anfitrión
      this.eyeStep = 0;
      this.hostId = this.humans[0].id; // nunca un bot
      this.io.to(this.channel).emit('room:hostChanged', { hostId: this.hostId, name: this.displayName(this.players.get(this.hostId)) });
    }
    this.io.to(this.channel).emit('room:playerLeft', { id: playerId, name: this.displayName(player) });
    this.broadcastUpdate();
  }

  /** Rellenar con bots: el anfitrión elige cuántos y de qué nivel. */
  setBots(byId, count, level) {
    if (byId !== this.hostId) return { error: 'Solo el anfitrión puede cambiar los bots.' };
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado.' };
    if (!Object.hasOwn(C.BOT_LEVELS, level)) return { error: 'Nivel de bots no válido.' };
    const max = C.MAX_PLAYERS - this.humans.length;
    const n = Math.max(0, Math.min(max, Math.floor(Number(count) || 0)));
    for (const b of this.bots) this.players.delete(b.id);
    const usedNames = new Set(this.humans.map((p) => p.name.toLowerCase()));
    const names = C.BOT_NAMES.filter((nm) => !usedNames.has(('bot ' + nm).toLowerCase()));
    for (let i = 0; i < n; i++) {
      const id = 'bot-' + crypto.randomUUID();
      const name = `Bot ${names[i % names.length]}`;
      this.players.set(id, { id, socketId: null, name, color: this.freeColor(), isBot: true, level });
    }
    this.settings.bots = n;
    this.settings.botLevel = level;
    if (!n) this.settings.botMonster = false;
    this.broadcastUpdate();
    return { ok: true };
  }

  /** Cualquier persona puede pedir empezar como monstruo. Si varias lo piden, se sortea entre ellas. */
  setVolunteer(byId, on) {
    const player = this.players.get(byId);
    if (!player || player.isBot) return { error: 'Solo las personas pueden pedirlo.' };
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado.' };
    player.wantsMonster = !!on;
    this.broadcastUpdate();
    return { ok: true };
  }

  /** El anfitrión puede hacer que el monstruo inicial sea un bot (necesita algún bot en la sala). */
  setBotMonster(byId, on) {
    if (byId !== this.hostId) return { error: 'Solo el anfitrión puede cambiar los ajustes.' };
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado.' };
    if (on && !this.bots.length) return { error: 'Añade algún bot primero.' };
    this.settings.botMonster = !!on;
    this.broadcastUpdate();
    return { ok: true };
  }

  /** Id del único monstruo inicial: un bot si el anfitrión lo pidió; si no, un voluntario al azar; si no, azar (null). */
  pickInitialMonster() {
    const bots = this.settings.botMonster ? this.bots : [];
    const volunteers = this.humans.filter((p) => p.wantsMonster);
    const pool = bots.length ? bots : volunteers;
    return pool.length ? pool[crypto.randomInt(0, pool.length)].id : null;
  }

  // Solo los dos implicados reciben la propuesta. El resto verá el resultado
  // en room:update si el intercambio llega a realizarse.
  notifySwap(swap, status) {
    const { id, from, to } = swap;
    for (const peer of [from, to]) {
      if (!peer.isBot) this.io.to(peer.socketId).emit('room:swap', {
        id, from: from.id, to: to.id, status,
      });
    }
  }

  closeSwap(swap, status) {
    clearTimeout(swap.timer);
    this.swaps.delete(swap.id);
    this.notifySwap(swap, status);
  }

  clearSwaps(playerId) {
    for (const s of this.swaps.values()) {
      if (!playerId || s.from.id === playerId || s.to.id === playerId) this.closeSwap(s, 'cancelled');
    }
  }

  exchange(swap) {
    const { from, to } = swap;
    this.closeSwap(swap, 'accepted');
    // Las otras propuestas de ambos jugadores ya ofrecerían otro personaje.
    this.clearSwaps(from.id);
    this.clearSwaps(to.id);
    [from.color, to.color] = [to.color, from.color];
    this.broadcastUpdate();
  }

  swapCharacter(byId, data) {
    const from = this.players.get(byId);
    if (this.state !== 'lobby' || !from || from.isBot) return { error: 'Solo se puede cambiar en la sala de espera.' };
    if (data?.action === 'request') {
      const to = this.players.get(data.targetId);
      if (!to || from === to) return { error: 'Jugador no válido.' };
      // Si dos personas pulsan el mismo bot, la segunda no debe recibir
      // un personaje diferente del que vio al pulsar.
      if (data.ownColor !== from.color || data.targetColor !== to.color ||
          data.mapType !== this.settings.mapType || data.mode !== this.settings.mode) {
        return { error: 'El reparto ha cambiado. Vuelve a elegir.' };
      }
      for (const s of this.swaps.values()) {
        if ((s.from === from && s.to === to) || (s.from === to && s.to === from)) {
          return { error: 'Ya hay una petición pendiente entre vosotros.' };
        }
      }
      const swap = { id: crypto.randomUUID(), from, to };
      if (to.isBot) this.exchange(swap);
      else {
        this.swaps.set(swap.id, swap);
        swap.timer = setTimeout(() => this.closeSwap(swap, 'expired'), 30000);
        this.notifySwap(swap, 'pending');
      }
      return { ok: true };
    }
    const swap = this.swaps.get(data?.id);
    if (!swap) return { error: 'La petición ya no está disponible.' };
    if (data.action === 'cancel' && swap.from === from) this.closeSwap(swap, 'cancelled');
    else if (data.action === 'accept' && swap.to === from) this.exchange(swap);
    else if (data.action === 'reject' && swap.to === from) this.closeSwap(swap, 'rejected');
    else return { error: 'Respuesta no válida.' };
    return { ok: true };
  }

  setDuration(byId, minutes) {
    if (byId !== this.hostId) return { error: 'Solo el anfitrión puede cambiar los ajustes.' };
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado.' };
    if (!C.DURATIONS_MIN.includes(minutes)) return { error: 'Duración no válida.' };
    this.settings.durationMin = minutes;
    this.broadcastUpdate();
    return { ok: true };
  }

  tapEye(byId, eye) {
    if (byId !== this.hostId || this.state !== 'lobby' || this.settings.mode !== 'normal') return;
    if (eye === -1) this.eyeStep = this.eyeStep < 6 ? this.eyeStep + 1 : 1;
    else if (eye === 1) this.eyeStep = this.eyeStep >= 6 ? this.eyeStep + 1 : 0;
    else return;
    if (this.eyeStep === 13) {
      this.clearSwaps();
      this.settings.mode = '67';
      // la ciudad todavía no existe en HUNTED 67: se vuelve al bosque
      if (C.NORMAL_ONLY_MAPS.includes(this.settings.mapType)) this.settings.mapType = 'forest';
      this.broadcastUpdate();
    }
  }

  setMapType(byId, type) {
    if (byId !== this.hostId) return { error: 'Solo el anfitrión puede cambiar los ajustes.' };
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado.' };
    if (!C.MAP_TYPES[type]) return { error: 'Mapa no válido.' };
    if (this.settings.mode === '67' && C.NORMAL_ONLY_MAPS.includes(type)) return { error: 'Este mapa todavía no está disponible en HUNTED 67.' };
    if (this.settings.mapType !== type) this.clearSwaps();
    this.settings.mapType = type;
    this.broadcastUpdate();
    return { ok: true };
  }

  startGame(byId, opts = {}) {
    if (byId !== this.hostId) return { error: 'Solo el anfitrión puede iniciar la partida.' };
    if (this.state !== 'lobby') return { error: 'La partida ya está en marcha.' };
    if (this.players.size < C.MIN_PLAYERS) return { error: `Se necesitan al menos ${C.MIN_PLAYERS} jugadores.` };
    this.eyeStep = 0;
    this.clearSwaps();
    this.state = 'playing';
    const durationMs = opts.durationMs || this.settings.durationMin * 60 * 1000;
    this.game = new Game({
      mapType: this.settings.mapType,
      room: this,
      io: this.io,
      durationMs,
      onEnd: (summary) => this.onGameEnded(summary),
      monsterId: this.pickInitialMonster(),
    });
    this.broadcastUpdate();
    this.game.start(Array.from(this.players.values(), p => ({ ...p, name: this.displayName(p) })));
    return { ok: true };
  }

  onGameEnded(summary) {
    this.lastResult = summary;
    this.game = null;
    this.state = 'lobby';
    try {
      if (this.stats && summary.reason !== 'server_error') {
        // Las estadísticas de una persona se agrupan por su apodo, aunque cambie de personaje.
        const players = summary.players.map(p => {
          const member = this.players.get(p.id);
          return member && !member.isBot ? { ...p, name: member.name } : p;
        });
        this.stats.saveGame({ ...summary, players });
      }
    } catch (err) {
      console.error('[stats] no se pudo guardar la partida:', err.message);
    }
    this.broadcastUpdate();
  }

  publicInfo() {
    return {
      code: this.code,
      isPublic: this.isPublic,
      hostId: this.hostId,
      state: this.state,
      settings: this.settings,
      min: C.MIN_PLAYERS,
      max: C.MAX_PLAYERS,
      players: Array.from(this.players.values()).map((p) => ({ id: p.id, name: this.displayName(p), color: p.color, isBot: !!p.isBot, level: p.level || null, wantsMonster: !!p.wantsMonster })),
    };
  }

  broadcastUpdate() {
    this.io.to(this.channel).emit('room:update', this.publicInfo());
  }

  destroy() {
    this.clearSwaps();
    if (this.game) this.game.destroy();
    this.game = null;
  }
}

module.exports = { Room };
