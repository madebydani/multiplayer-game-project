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
  constructor({ code, io, isPublic, stats, onEmpty }) {
    this.code = code;
    this.io = io;
    this.isPublic = !!isPublic;
    this.stats = stats;
    this.onEmpty = onEmpty;
    this.channel = `room:${code}`;
    this.players = new Map(); // id -> {id, socketId, name, color}
    this.hostId = null;
    this.state = 'lobby'; // 'lobby' | 'playing'
    this.settings = { durationMin: C.DEFAULT_DURATION_MIN, mapType: 'forest', bots: 0, botLevel: 'normal' };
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

  freeColor() {
    const used = new Set(Array.from(this.players.values()).map((p) => p.color));
    return C.COLORS.find((c) => !used.has(c)) || C.COLORS[0];
  }

  /** Añade un jugador. Devuelve {player} o {error}. */
  addPlayer(socket, playerId, name) {
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado. Espera a que termine.' };
    // si la sala está llena por culpa de los bots, un bot deja su sitio a la persona
    if (this.isFull && this.bots.length) {
      const bot = this.bots[this.bots.length - 1];
      this.players.delete(bot.id);
      this.settings.bots = this.bots.length;
    }
    if (this.isFull) return { error: `La sala está llena (máx. ${C.MAX_PLAYERS}).` };
    // Evitar nombres repetidos dentro de la sala
    let finalName = name;
    const names = new Set(Array.from(this.players.values()).map((p) => p.name.toLowerCase()));
    for (let n = 2; names.has(finalName.toLowerCase()); n++) finalName = `${name.slice(0, C.NAME_MAX - 2)}${n}`;

    const player = { id: playerId, socketId: socket.id, name: finalName, color: this.freeColor() };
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
      this.hostId = this.humans[0].id; // nunca un bot
      this.io.to(this.channel).emit('room:hostChanged', { hostId: this.hostId, name: this.players.get(this.hostId).name });
    }
    this.io.to(this.channel).emit('room:playerLeft', { id: playerId, name: player.name });
    this.broadcastUpdate();
  }

  /** Rellenar con bots: el anfitrión elige cuántos y de qué nivel. */
  setBots(byId, count, level) {
    if (byId !== this.hostId) return { error: 'Solo el anfitrión puede cambiar los bots.' };
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado.' };
    if (!C.BOT_LEVELS[level]) return { error: 'Nivel de bots no válido.' };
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
    this.broadcastUpdate();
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

  setMapType(byId, type) {
    if (byId !== this.hostId) return { error: 'Solo el anfitrión puede cambiar los ajustes.' };
    if (this.state !== 'lobby') return { error: 'La partida ya ha comenzado.' };
    if (!C.MAP_TYPES[type]) return { error: 'Mapa no válido.' };
    this.settings.mapType = type;
    this.broadcastUpdate();
    return { ok: true };
  }

  startGame(byId, opts = {}) {
    if (byId !== this.hostId) return { error: 'Solo el anfitrión puede iniciar la partida.' };
    if (this.state !== 'lobby') return { error: 'La partida ya está en marcha.' };
    if (this.players.size < C.MIN_PLAYERS) return { error: `Se necesitan al menos ${C.MIN_PLAYERS} jugadores.` };
    this.state = 'playing';
    const durationMs = opts.durationMs || this.settings.durationMin * 60 * 1000;
    this.game = new Game({
      mapType: this.settings.mapType,
      room: this,
      io: this.io,
      durationMs,
      onEnd: (summary) => this.onGameEnded(summary),
    });
    this.broadcastUpdate();
    this.game.start(Array.from(this.players.values()));
    return { ok: true };
  }

  onGameEnded(summary) {
    this.lastResult = summary;
    this.game = null;
    this.state = 'lobby';
    try {
      if (this.stats && summary.reason !== 'server_error') this.stats.saveGame(summary);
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
      players: Array.from(this.players.values()).map((p) => ({ id: p.id, name: p.name, color: p.color, isBot: !!p.isBot, level: p.level || null })),
    };
  }

  broadcastUpdate() {
    this.io.to(this.channel).emit('room:update', this.publicInfo());
  }

  destroy() {
    if (this.game) this.game.destroy();
    this.game = null;
  }
}

module.exports = { Room };
