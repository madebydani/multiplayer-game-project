/**
 * Salas del cooperativo de Mergo (Modo Difícil, hasta 4 jugadores).
 *
 * Es un relevo muy ligero, aislado de las salas de la partida normal (no usa Room ni Game):
 *  - el servidor solo gestiona la sala privada (código, anfitrión, huecos, entradas y salidas);
 *  - el combate lo simula el CLIENTE del anfitrión y este envía instantáneas al resto
 *    (`mergo:down`); los invitados mandan su posición y sus disparos al anfitrión (`mergo:up`).
 * El Modo Difícil y el Hardcore se desbloquean en el navegador (localStorage), así que el
 * servidor solo puede fiarse de lo que declara el cliente: es un secreto de compleción.
 * Cada sala tiene una dificultad (`mode`): 'hard' exige que todos hayan desbloqueado el
 * Difícil; 'core' (Hardcore) solo exige que el ANFITRIÓN tenga el Hardcore, y entonces puede
 * invitar a quien quiera.
 *
 * Cliente -> servidor
 *   mergo:create {name, hard, core, mode}  crea la sala privada          -> ack
 *   mergo:join   {name, code, hard, core}                                -> ack
 *   mergo:mode   {mode}           (anfitrión) cambia la dificultad       -> ack
 *   mergo:leave                   sale de la sala
 *   mergo:start                   (anfitrión) empieza el combate (2–4)   -> ack
 *   mergo:finish                  (anfitrión) el combate acabó: vuelta a la sala
 *   mergo:up   {…}                invitado -> anfitrión (posición, disparos)
 *   mergo:down {…}                anfitrión -> invitados (instantáneas y eventos)
 * Servidor -> cliente
 *   mergo:update {code, hostId, state, members}   mergo:started {roster, hostId}
 *   mergo:up {from, d}   mergo:down {…}   mergo:closed {reason}
 */
const C = require('../../shared/constants');
const crypto = require('crypto');

const MAX_MEMBERS = 4;
const MODES = ['hard', 'core'];

class MergoCoop {
  constructor(io, rooms) {
    this.io = io;
    this.rooms = rooms;
    this.lobbies = new Map(); // código -> sala
  }

  generateCode() {
    for (let attempt = 0; attempt < 1000; attempt++) {
      let code = '';
      for (let i = 0; i < C.CODE_LENGTH; i++) code += C.CODE_ALPHABET[crypto.randomInt(0, C.CODE_ALPHABET.length)];
      // único también frente a las salas de la partida normal, para no confundir códigos
      if (!this.lobbies.has(code) && !(this.rooms && this.rooms.get && this.rooms.get(code))) return code;
    }
    throw new Error('No se pudo generar un código de sala');
  }

  get(code) {
    return this.lobbies.get(code) || null;
  }

  info(lobby) {
    return {
      code: lobby.code,
      hostId: lobby.hostId,
      state: lobby.state,
      mode: lobby.mode,
      max: MAX_MEMBERS,
      members: [...lobby.members.values()].map((m) => ({ id: m.id, name: m.name, slot: m.slot })),
    };
  }

  broadcast(lobby) {
    this.io.to(lobby.channel).emit('mergo:update', this.info(lobby));
  }

  freeSlot(lobby) {
    const used = new Set([...lobby.members.values()].map((m) => m.slot));
    for (let i = 0; i < MAX_MEMBERS; i++) if (!used.has(i)) return i;
    return -1;
  }

  add(lobby, socket, id, name, hard, core) {
    const slot = this.freeSlot(lobby);
    lobby.members.set(id, { id, name, slot, socket, hard: !!hard, core: !!core });
    socket.join(lobby.channel);
    socket.data.mergoCode = lobby.code;
  }

  create(socket, id, name, hard, core, mode = 'hard') {
    if (!MODES.includes(mode)) mode = 'hard';
    if (mode === 'core' && !core) return { error: 'Aún no has desbloqueado el Hardcore.' };
    if (!hard && !core) return { error: 'Aún no has desbloqueado el Modo Difícil.' };
    const code = this.generateCode();
    const lobby = { code, channel: `mergo:${code}`, hostId: id, state: 'lobby', mode, members: new Map() };
    this.lobbies.set(code, lobby);
    this.add(lobby, socket, id, name, hard, core);
    return { lobby };
  }

  join(socket, id, name, code, hard, core) {
    const lobby = code && this.lobbies.get(code);
    if (!lobby) return { error: 'No existe ninguna sala de Mergo con ese código.' };
    if (lobby.members.has(id)) return { lobby };
    // en Hardcore basta con que el anfitrión lo tenga desbloqueado
    if (lobby.mode !== 'core' && !hard) return { error: 'Esa sala es de Modo Difícil: aún no has vencido a Mergo.' };
    if (lobby.state !== 'lobby') return { error: 'El combate de esa sala ya ha empezado.' };
    if (lobby.members.size >= MAX_MEMBERS) return { error: 'La sala está llena (4 jugadores).' };
    this.add(lobby, socket, id, name, hard, core);
    this.broadcast(lobby);
    return { lobby };
  }

  leave(socket, id) {
    const code = socket.data.mergoCode;
    socket.data.mergoCode = null;
    const lobby = code && this.lobbies.get(code);
    if (!lobby || !lobby.members.has(id)) return;
    lobby.members.delete(id);
    socket.leave(lobby.channel);
    if (!lobby.members.size) {
      this.lobbies.delete(code);
      return;
    }
    if (lobby.hostId === id) {
      // si el anfitrión se va, el combate (que simulaba él) se acaba y manda el siguiente
      lobby.hostId = lobby.members.values().next().value.id;
      // el nuevo anfitrión no puede llevar una sala Hardcore si no lo tiene desbloqueado
      if (lobby.mode === 'core' && !lobby.members.get(lobby.hostId).core) {
        const keeper = [...lobby.members.values()].find((m) => m.core);
        if (keeper) lobby.hostId = keeper.id;
        else if ([...lobby.members.values()].every((m) => m.hard)) lobby.mode = 'hard';
      }
      if (lobby.state === 'playing') {
        lobby.state = 'lobby';
        this.io.to(lobby.channel).emit('mergo:closed', { reason: 'host' });
      }
    } else if (lobby.state === 'playing') {
      this.io.to(lobby.channel).emit('mergo:gone', { id });
    }
    this.broadcast(lobby);
  }

  /** El anfitrión cambia la dificultad de la sala (solo antes de empezar). */
  setMode(id, mode) {
    const lobby = this.byMember(id);
    if (!lobby || lobby.hostId !== id) return { error: 'Solo el anfitrión puede cambiar la dificultad.' };
    if (lobby.state !== 'lobby') return { error: 'El combate ya ha empezado.' };
    if (!MODES.includes(mode)) return { error: 'Dificultad desconocida.' };
    if (mode === 'core' && !lobby.members.get(id).core) return { error: 'Aún no has desbloqueado el Hardcore.' };
    if (mode === 'hard') {
      const out = [...lobby.members.values()].find((m) => !m.hard);
      if (out) return { error: `${out.name} aún no ha vencido a Mergo: en esta sala solo se puede jugar en Hardcore.` };
    }
    lobby.mode = mode;
    this.broadcast(lobby);
    return { ok: true };
  }

  start(id) {
    const lobby = this.byMember(id);
    if (!lobby || lobby.hostId !== id) return { error: 'Solo el anfitrión puede empezar.' };
    if (lobby.state !== 'lobby') return { error: 'El combate ya ha empezado.' };
    if (lobby.members.size < 2) return { error: 'Para el cooperativo hacen falta al menos 2 jugadores.' };
    lobby.state = 'playing';
    const roster = [...lobby.members.values()].map((m) => ({ id: m.id, name: m.name, slot: m.slot }));
    this.io.to(lobby.channel).emit('mergo:started', { roster, hostId: lobby.hostId, mode: lobby.mode });
    this.broadcast(lobby);
    return { ok: true };
  }

  finish(id) {
    const lobby = this.byMember(id);
    if (!lobby || lobby.hostId !== id || lobby.state !== 'playing') return;
    lobby.state = 'lobby';
    this.broadcast(lobby);
  }

  byMember(id) {
    for (const l of this.lobbies.values()) if (l.members.has(id)) return l;
    return null;
  }

  /** invitado -> anfitrión */
  up(socket, id, d) {
    const lobby = this.lobbies.get(socket.data.mergoCode);
    if (!lobby || lobby.state !== 'playing' || lobby.hostId === id || !d || typeof d !== 'object') return;
    const host = lobby.members.get(lobby.hostId);
    if (host) host.socket.emit('mergo:up', { from: id, d });
  }

  /** anfitrión -> invitados */
  down(socket, id, d) {
    const lobby = this.lobbies.get(socket.data.mergoCode);
    if (!lobby || lobby.state !== 'playing' || lobby.hostId !== id || !d || typeof d !== 'object') return;
    socket.to(lobby.channel).emit('mergo:down', d);
  }
}

module.exports = { MergoCoop, MAX_MEMBERS };
