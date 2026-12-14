/**
 * RoomManager: crea, busca y elimina salas. Genera códigos únicos.
 */
const crypto = require('crypto');
const C = require('../../shared/constants');
const { Room } = require('./Room');

class RoomManager {
  constructor(io, stats) {
    this.io = io;
    this.stats = stats;
    this.rooms = new Map(); // código -> Room
  }

  generateCode() {
    for (let attempt = 0; attempt < 1000; attempt++) {
      let code = '';
      for (let i = 0; i < C.CODE_LENGTH; i++) code += C.CODE_ALPHABET[crypto.randomInt(0, C.CODE_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('No se pudo generar un código de sala');
  }

  create(isPublic, mode = 'normal') {
    const code = this.generateCode();
    const room = new Room({
      code,
      io: this.io,
      isPublic,
      mode,
      stats: this.stats,
      onEmpty: (r) => this.rooms.delete(r.code),
    });
    this.rooms.set(code, room);
    return room;
  }

  get(code) {
    return this.rooms.get(code) || null;
  }

  /** Para "JUGAR": la sala pública en espera con más jugadores (no llena) y del mismo modo. */
  findPublic(mode = 'normal') {
    let best = null;
    for (const r of this.rooms.values()) {
      if (!r.isPublic || r.state !== 'lobby' || r.isFull || r.settings.mode !== mode) continue;
      if (!best || r.players.size > best.players.size) best = r;
    }
    return best;
  }

  shutdown() {
    for (const r of this.rooms.values()) r.destroy();
    this.rooms.clear();
  }
}

module.exports = { RoomManager };
