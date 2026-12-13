/**
 * Punto de entrada del servidor de HUNTED.
 *   npm start            -> puerto 3000 (o variable PORT)
 *   HUNTED_TEST=1        -> activa eventos de depuración (solo para pruebas)
 */
const os = require('os');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const testMode = process.env.HUNTED_TEST === '1';

const hunted = createApp({ testMode });

hunted.listen(PORT, HOST).then((port) => {
  console.log(`\n  HUNTED v8.0 en marcha${testMode ? ' (MODO TEST)' : ''}`);
  console.log(`  - Este equipo:      http://localhost:${port}`);
  // IPs de la red local para jugar desde otros ordenadores o móviles
  const nets = os.networkInterfaces();
  Object.values(nets)
    .flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal)
    .forEach((n) => console.log(`  - Red local:        http://${n.address}:${port}`));
  console.log(`  - Estadísticas:     ${hunted.stats.kind}\n`);
});

function shutdown() {
  console.log('\nCerrando servidor...');
  hunted.close().then(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
