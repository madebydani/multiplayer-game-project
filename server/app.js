/**
 * Crea la aplicación (Express + Socket.IO) sin arrancarla.
 * Compatible con navegador y Electron.
 */

const http = require('http');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const { RoomManager } = require('./rooms/RoomManager');
const { registerSocketHandlers } = require('./network/socketHandlers');
const { createStatsStore } = require('./db/statsStore');

function createApp({ testMode = false, dataDir } = {}) {

  const app = express();
  const server = http.createServer(app);

  const io = new Server(server, {
    maxHttpBufferSize: 16 * 1024,
    pingInterval: 10000,
    pingTimeout: 8000,
  });

  const root = path.join(__dirname, '..');

  // Guardar las estadísticas en una ubicación compatible con Electron
  const stats = createStatsStore({
    memory: testMode,
    dir: dataDir
  });

  const rooms = new RoomManager(io, stats);

  app.disable('x-powered-by');

  app.use(express.static(path.join(root, 'client')));

  app.use('/shared', express.static(path.join(root, 'shared')));

  app.get('/vendor/phaser.min.js', (_req, res) =>
    res.sendFile(
      path.join(root, 'node_modules', 'phaser', 'dist', 'phaser.min.js')
    )
  );

  app.get('/api/stats', (_req, res) => {
    try {
      res.json(stats.getSummary());
    } catch (err) {
      res.status(500).json({
        error: 'No se pudieron leer las estadísticas'
      });
    }
  });

  app.get('/api/health', (_req, res) =>
    res.json({
      ok: true,
      rooms: rooms.rooms.size,
      uptime: Math.round(process.uptime())
    })
  );

  registerSocketHandlers(io, rooms, { testMode });

  return {
    app,
    server,
    io,
    rooms,
    stats,

    listen(port, host) {
      return new Promise((resolve) =>
        server.listen(port, host, () =>
          resolve(server.address().port)
        )
      );
    },

    close() {
      rooms.shutdown();

      return new Promise((resolve) => {
        io.close(() => resolve());
      });
    },
  };
}

module.exports = { createApp };