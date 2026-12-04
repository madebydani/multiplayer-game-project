/** Utilidades para las pruebas: clientes Socket.IO reales contra el servidor. */
const { io } = require('socket.io-client');
const { createApp } = require('../server/app');

async function startServer() {
  const hunted = createApp({ testMode: true });
  const port = await hunted.listen(0, '127.0.0.1');
  return { hunted, url: `http://127.0.0.1:${port}` };
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const s = io(url, { transports: ['websocket'], forceNew: true, reconnection: false });
    s.states = [];
    s.events = [];
    s.onAny((ev, data) => {
      if (ev === 'state') {
        s.lastState = data;
        s.states.push(data);
        if (s.states.length > 200) s.states.shift();
      } else s.events.push({ ev, data });
    });
    s.once('hello', (d) => {
      s.playerId = d.playerId;
      resolve(s);
    });
    s.once('connect_error', reject);
  });
}

function ack(socket, ev, data) {
  return new Promise((resolve) => socket.emit(ev, data, resolve));
}

/** Espera un evento que cumpla la condición (también mira los ya recibidos). */
function waitFor(socket, ev, pred = () => true, timeout = 3000, includePast = false) {
  if (includePast) {
    const past = socket.events.find((e) => e.ev === ev && pred(e.data));
    if (past) return Promise.resolve(past.data);
  }
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      socket.off(ev, handler);
      reject(new Error(`timeout esperando ${ev}`));
    }, timeout);
    function handler(data) {
      if (pred(data)) {
        clearTimeout(t);
        socket.off(ev, handler);
        resolve(data);
      }
    }
    socket.on(ev, handler);
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { startServer, connect, ack, waitFor, wait };
