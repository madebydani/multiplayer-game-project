/**
 * Eventos Socket.IO.
 *
 * Cliente -> servidor
 *   room:create {name}          crea sala privada (con código)       -> ack
 *   room:join   {name, code}    se une a una sala por código         -> ack
 *   room:quick  {name}          JUGAR: entra en una sala pública     -> ack
 *   room:leave                  abandona la sala
 *   room:settings {durationMin?, mapType?} (anfitrión) duración / mapa -> ack
 *   room:volunteer {on}         pedir empezar como monstruo            -> ack
 *   room:bots {count, level}    (anfitrión) rellenar con bots          -> ack
 *   room:swap                   pedir o responder un intercambio       -> ack
 *   game:start                  (anfitrión) inicia la partida         -> ack
 *   input [seq, dx, dy]         dirección de movimiento (30/s)
 *   action:ability {slot}       habilidad 1 (ESPACIO), 2 (Q), 3 (R), 4 (Shift, embestida), 6 (F, maderas) -> ack
 *   action:pickup               recoger objeto cercano (E)            -> ack
 *   action:hold {on}            E mantenida / soltada (romper maderas) -> ack
 *   action:useItem {slot}       usar objeto del inventario (1/2)      -> ack
 *   map:full                    pide el mapa completo (checksum KO)   -> ack
 *   mergo:*                     cooperativo secreto de Mergo (ver server/rooms/MergoCoop.js)
 *
 * Servidor -> cliente
 *   room:update, room:hostChanged, room:playerLeft
 *   game:started, state, game:playerTransformed, game:itemSpawned,
 *   game:itemCollected, game:itemUsed, game:abilityUsed, game:decoySpawned,
 *   game:decoyGone, game:smoke, game:radar, game:playerLeft, game:ended
 *
 * La sala de cada socket se guarda en el SERVIDOR (socket.data). Las acciones
 * nunca indican a qué sala van: así un cliente no puede interferir en otra.
 */
const crypto = require('crypto');
const C = require('../../shared/constants');
const { cleanName, cleanCode, cleanInput, cleanSlot } = require('../utils/validation');
const { createLimiter } = require('../utils/rateLimiter');
const { MergoCoop } = require('../rooms/MergoCoop');

function registerSocketHandlers(io, rooms, { testMode } = {}) {
  // Cooperativo secreto de Mergo: salas propias, aisladas de las de la partida normal
  const mergo = new MergoCoop(io, rooms);
  io.on('connection', (socket) => {
    const allow = createLimiter();
    socket.data.playerId = crypto.randomUUID();
    socket.data.roomCode = null;
    socket.data.mergoCode = null;
    socket.emit('hello', { playerId: socket.data.playerId });

    const currentRoom = () => (socket.data.roomCode ? rooms.get(socket.data.roomCode) : null);
    const reply = (ack, payload) => {
      if (typeof ack === 'function') ack(payload);
    };

    function leaveCurrent() {
      const room = currentRoom();
      if (room) room.removePlayer(socket.data.playerId, socket);
      socket.data.roomCode = null;
    }

    function enter(room, name, ack, data) {
      // bufanda de Aldren: recompensa estética de las Crónicas que declara el cliente
      const res = room.addPlayer(socket, socket.data.playerId, name, { scarf: !!(data && data.scarf === true) });
      if (res.error) return reply(ack, { ok: false, error: res.error });
      socket.data.roomCode = room.code;
      return reply(ack, { ok: true, playerId: socket.data.playerId, name: res.player.name, room: room.publicInfo() });
    }

    // ------------------------------------------------------------ salas
    socket.on('room:create', (data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false, error: 'Demasiadas peticiones, espera un momento.' });
      const name = cleanName(data && data.name);
      if (!name) return reply(ack, { ok: false, error: 'Escribe un nombre válido.' });
      leaveCurrent();
      // El menú de HUNTED 67 crea las salas ya en ese modo.
      return enter(rooms.create(false, data && data.mode === '67' ? '67' : 'normal'), name, ack, data);
    });

    socket.on('room:join', (data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false, error: 'Demasiadas peticiones, espera un momento.' });
      const name = cleanName(data && data.name);
      if (!name) return reply(ack, { ok: false, error: 'Escribe un nombre válido.' });
      const code = cleanCode(data && data.code);
      const room = code && rooms.get(code);
      if (!room) return reply(ack, { ok: false, error: 'No existe ninguna sala con ese código.' });
      if (room.code === socket.data.roomCode) return reply(ack, { ok: true, playerId: socket.data.playerId, room: room.publicInfo() });
      leaveCurrent();
      return enter(room, name, ack, data);
    });

    socket.on('room:quick', (data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false, error: 'Demasiadas peticiones, espera un momento.' });
      const name = cleanName(data && data.name);
      if (!name) return reply(ack, { ok: false, error: 'Escribe un nombre válido.' });
      leaveCurrent();
      const mode = data && data.mode === '67' ? '67' : 'normal';
      return enter(rooms.findPublic(mode) || rooms.create(true, mode), name, ack, data);
    });

    socket.on('room:leave', (_data, ack) => {
      leaveCurrent();
      reply(ack, { ok: true });
    });

    socket.on('room:eye', eye => currentRoom()?.tapEye(socket.data.playerId, eye));

    socket.on('room:settings', (data, ack) => {
      const room = currentRoom();
      if (!room) return reply(ack, { ok: false, error: 'No estás en una sala.' });
      if (data?.mode !== undefined) return reply(ack, { ok:false, error:'Modo no válido.' });
      // Ajustes de sala
      let res = { ok: true };
      if (data && data.durationMin !== undefined) res = room.setDuration(socket.data.playerId, Number(data.durationMin));
      if (!res.error && data && data.botMonster !== undefined) res = room.setBotMonster(socket.data.playerId, !!data.botMonster);
      if (!res.error && data && data.mapType !== undefined) res = room.setMapType(socket.data.playerId, String(data.mapType));
      return reply(ack, res.error ? { ok: false, error: res.error } : { ok: true });
    });

    socket.on('room:volunteer', (data, ack) => {
      const room = currentRoom();
      if (!room) return reply(ack, { ok: false, error: 'No estás en una sala.' });
      if (!allow('action')) return reply(ack, { ok: false, error: 'Espera un momento antes de volver a intentarlo.' });
      const res = room.setVolunteer(socket.data.playerId, !!(data && data.on));
      return reply(ack, res.error ? { ok: false, error: res.error } : { ok: true });
    });

    socket.on('room:bots', (data, ack) => {
      const room = currentRoom();
      if (!room) return reply(ack, { ok: false, error: 'No estás en una sala.' });
      const res = room.setBots(socket.data.playerId, data && data.count, data && String(data.level || 'normal'));
      return reply(ack, res.error ? { ok: false, error: res.error } : { ok: true });
    });

    socket.on('room:swap', (data, ack) => {
      const room = currentRoom();
      if (!room) return reply(ack, { ok: false, error: 'No estás en una sala.' });
      if (!allow(data?.action === 'request' ? 'swap' : 'action')) {
        return reply(ack, { ok: false, error: 'Espera un momento antes de volver a intentarlo.' });
      }
      const res = room.swapCharacter(socket.data.playerId, data);
      reply(ack, res.error ? { ok: false, error: res.error } : res);
    });

    socket.on('game:start', (data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false, error: 'Demasiadas peticiones.' });
      const room = currentRoom();
      if (!room) return reply(ack, { ok: false, error: 'No estás en una sala.' });
      const opts = {};
      // Solo en modo test se permiten partidas muy cortas
      if (testMode && data && Number.isFinite(data.durationMs)) opts.durationMs = data.durationMs;
      const res = room.startGame(socket.data.playerId, opts);
      return reply(ack, res.error ? { ok: false, error: res.error } : { ok: true });
    });

    // ------------------------------------------------------------ cooperativo de Mergo
    const mergoEnter = (res, ack) => {
      if (res.error) return reply(ack, { ok: false, error: res.error });
      return reply(ack, { ok: true, playerId: socket.data.playerId, room: mergo.info(res.lobby) });
    };
    socket.on('mergo:create', (data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false, error: 'Demasiadas peticiones, espera un momento.' });
      const name = cleanName(data && data.name);
      if (!name) return reply(ack, { ok: false, error: 'Escribe un nombre válido.' });
      mergo.leave(socket, socket.data.playerId);
      return mergoEnter(mergo.create(socket, socket.data.playerId, name, !!data.hard, !!data.core, data.mode === 'core' ? 'core' : 'hard'), ack);
    });
    socket.on('mergo:join', (data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false, error: 'Demasiadas peticiones, espera un momento.' });
      const name = cleanName(data && data.name);
      if (!name) return reply(ack, { ok: false, error: 'Escribe un nombre válido.' });
      const code = cleanCode(data && data.code);
      if (!code) return reply(ack, { ok: false, error: 'El código no es válido.' });
      if (socket.data.mergoCode !== code) mergo.leave(socket, socket.data.playerId);
      return mergoEnter(mergo.join(socket, socket.data.playerId, name, code, !!data.hard, !!data.core), ack);
    });
    socket.on('mergo:leave', (_d, ack) => {
      mergo.leave(socket, socket.data.playerId);
      reply(ack, { ok: true });
    });
    // «Unirse a partida» del menú pregunta si el código es de una sala de Mergo
    socket.on('mergo:peek', (data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false });
      const lobby = mergo.get(cleanCode(data && data.code));
      return reply(ack, lobby ? { ok: true, mode: lobby.mode } : { ok: false });
    });
    socket.on('mergo:mode', (data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false, error: 'Demasiadas peticiones.' });
      const res = mergo.setMode(socket.data.playerId, data && data.mode);
      return reply(ack, res.error ? { ok: false, error: res.error } : { ok: true });
    });
    socket.on('mergo:start', (_d, ack) => {
      if (!allow('room')) return reply(ack, { ok: false, error: 'Demasiadas peticiones.' });
      const res = mergo.start(socket.data.playerId);
      return reply(ack, res.error ? { ok: false, error: res.error } : { ok: true });
    });
    socket.on('mergo:finish', () => mergo.finish(socket.data.playerId));
    socket.on('mergo:up', (d) => allow('mergoUp') && mergo.up(socket, socket.data.playerId, d));
    socket.on('mergo:down', (d) => allow('mergoDown') && mergo.down(socket, socket.data.playerId, d));

    // ------------------------------------------------------------ partida
    const currentGame = () => {
      const room = currentRoom();
      return room && room.game && !room.game.ended ? room.game : null;
    };

    socket.on('input', (data) => {
      if (!allow('input')) return;
      const game = currentGame();
      if (!game) return;
      const input = cleanInput(data);
      if (input) game.handleInput(socket.data.playerId, input);
    });

    socket.on('action:ability', (data, ack) => {
      if (!allow('action')) return reply(ack, { ok: false, error: 'Demasiado rápido' });
      const game = currentGame();
      const slot = cleanSlot(data && data.slot, [1, 2, 3, 4, 5, 6]);
      if (!game || !slot) return reply(ack, { ok: false, error: 'Acción no válida' });
      const res = game.handleAbility(socket.data.playerId, slot);
      return reply(ack, res.ok ? res : { ok: false, error: res.reason });
    });

    socket.on('action:pickup', (_data, ack) => {
      if (!allow('action')) return reply(ack, { ok: false, error: 'Demasiado rápido' });
      const game = currentGame();
      if (!game) return reply(ack, { ok: false, error: 'Acción no válida' });
      const res = game.handlePickup(socket.data.playerId);
      return reply(ack, res.ok ? res : { ok: false, error: res.reason });
    });

    // E mantenida: los monstruos rompen así las maderas de las puertas
    socket.on('action:hold', (data, ack) => {
      if (!allow('hold')) return reply(ack, { ok: false });
      const game = currentGame();
      if (!game) return reply(ack, { ok: false });
      return reply(ack, game.handleHold(socket.data.playerId, !!(data && data.on)));
    });

    socket.on('action:useItem', (data, ack) => {
      if (!allow('action')) return reply(ack, { ok: false, error: 'Demasiado rápido' });
      const game = currentGame();
      const slot = cleanSlot(data && data.slot, [0, 1]);
      if (!game || slot === null) return reply(ack, { ok: false, error: 'Acción no válida' });
      const res = game.handleUseItem(socket.data.playerId, slot);
      return reply(ack, res.ok ? res : { ok: false, error: res.reason });
    });

    socket.on('map:full', (_data, ack) => {
      if (!allow('room')) return reply(ack, { ok: false });
      const game = currentGame();
      if (!game) return reply(ack, { ok: false });
      return reply(ack, { ok: true, map: game.fullMap() });
    });

    // ------------------------------------------------------------ test
    if (testMode) {
      socket.on('debug', (data, ack) => {
        const game = currentGame();
        if (!game || !data) return reply(ack, { ok: false });
        return reply(ack, game.debug(socket.data.playerId, data.cmd, data));
      });
    }

    socket.on('disconnect', () => {
      mergo.leave(socket, socket.data.playerId);
      leaveCurrent();
    });
  });
}

module.exports = { registerSocketHandlers };
