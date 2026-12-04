/**
 * Capa de red del cliente: envuelve Socket.IO.
 *
 * - request(evento, datos): envía y espera la respuesta (ack) como Promesa.
 * - on(evento, fn): escucha; devuelve una función para dejar de escuchar
 *   (las escenas la usan al cerrarse para no dejar "listeners" colgando).
 */
/* global io */
const socket = io({ transports: ['websocket', 'polling'] });

export const Net = {
  socket,
  playerId: null,
  connected: false,

  request(event, data, timeoutMs = 5000) {
    return new Promise((resolve) => {
      let done = false;
      const t = setTimeout(() => {
        if (!done) resolve({ ok: false, error: 'El servidor no responde.' });
        done = true;
      }, timeoutMs);
      socket.emit(event, data || {}, (res) => {
        if (done) return;
        done = true;
        clearTimeout(t);
        resolve(res || { ok: false });
      });
    });
  },

  send(event, data) {
    socket.emit(event, data);
  },

  on(event, fn) {
    socket.on(event, fn);
    return () => socket.off(event, fn);
  },
};

socket.on('hello', (d) => {
  Net.playerId = d.playerId;
});
socket.on('connect', () => {
  Net.connected = true;
});
socket.on('disconnect', () => {
  Net.connected = false;
});
