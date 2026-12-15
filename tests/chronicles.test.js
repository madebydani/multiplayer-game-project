/**
 * Crónicas del superviviente (logros): reglas en el cliente y lo que aporta el servidor
 * (bufanda de Aldren en el reparto y marca de partidas con comandos de depuración).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, connect, ack, waitFor } = require('./helpers');

function fakeStorage() {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
  return mem;
}

const player = (id, o = {}) => ({ id, initialRole: 'survivor', role: 'survivor', won: false, captures: 0, stuns: 0, deliveries: 0, assists: 0, ...o });

test('logros al terminar una partida: reglas, depuración, HUNTED 67 y recompensa', async () => {
  const mem = fakeStorage();
  const { Chronicles } = await import('../client/js/chronicles/Chronicles.js');
  const { ACHIEVEMENTS } = await import('../client/js/chronicles/Catalog.js');
  const got = () => Object.keys(Chronicles.get().got).sort();
  const escape = (map, extra = {}) => ({
    winner: 'survivors', reason: 'ritual', mode: 'normal', mapType: map,
    players: [player('yo', { won: true, deliveries: 2, stuns: 3 }), player('b', { won: true, assists: 1 }), player('m', { initialRole: 'monster', role: 'monster' })],
    ...extra,
  });

  // una partida con comandos de depuración, una de HUNTED 67 o una que acaba porque los demás se van: no cuentan
  Chronicles.gameEnded(escape('forest', { debugged: true }), 'yo');
  Chronicles.gameEnded(escape('forest', { mode: '67' }), 'yo');
  assert.deepEqual(got(), []);
  Chronicles.gameEnded(escape('forest', { reason: 'players_left' }), 'yo');
  assert.ok(!Chronicles.has('luz'), 'quedarse solo porque los demás abandonan no es escapar');
  assert.ok(Chronicles.has('noche'));

  // huida con dos entregas y tres aturdimientos, sin capturas entre los supervivientes
  const events = [];
  const off = Chronicles.on((type, d) => type === 'unlock' && events.push(d.def.id));
  Chronicles.gameEnded(escape('forest'), 'yo', ['campana']);
  for (const id of ['luz', 'nadie', 'ofrenda', 'portador', 'aturdidor', 'campana']) assert.ok(Chronicles.has(id), id);
  assert.ok(!Chronicles.has('ultimo'), 'el otro superviviente seguía en pie');
  assert.ok(!Chronicles.has('caminos'));
  assert.ok(events.includes('luz'));

  // último en pie: el otro superviviente fue capturado
  Chronicles.gameEnded(escape('school', { players: [player('yo', { won: true }), player('b', { role: 'monster' }), player('m', { initialRole: 'monster', role: 'monster' })] }), 'yo');
  assert.ok(Chronicles.has('ultimo'));
  Chronicles.gameEnded(escape('city'), 'yo');
  assert.ok(Chronicles.has('caminos'), 'tres mapas distintos');

  // infección: convertido que atrapa, y monstruo inicial que no deja a nadie
  Chronicles.gameEnded({ winner: 'monsters', reason: 'all_captured', mode: 'normal', mapType: 'forest',
    players: [player('yo', { initialRole: 'monster', role: 'monster', won: true, captures: 3 }), player('b', { role: 'monster', captures: 1 })] }, 'yo');
  for (const id of ['presa', 'manada', 'bosque']) assert.ok(Chronicles.has(id), id);
  Chronicles.gameEnded({ winner: 'monsters', reason: 'all_captured', mode: 'normal', mapType: 'forest',
    players: [player('yo', { role: 'monster', captures: 1 }), player('m', { initialRole: 'monster', role: 'monster', won: true })] }, 'yo');
  assert.ok(Chronicles.has('cambio'));

  // secretos sueltos y una vez: el 100 % entrega la bufanda (una sola vez)
  assert.equal(Chronicles.unlock('fuego'), true);
  assert.equal(Chronicles.unlock('fuego'), false);
  assert.equal(Chronicles.unlock('no-existe'), false);
  let reward = 0;
  Chronicles.on((type, d) => { if (d?.reward) reward++; });
  for (const a of ACHIEVEMENTS) Chronicles.unlock(a.id);
  assert.equal(Chronicles.count(), ACHIEVEMENTS.length);
  assert.equal(reward, 1);
  assert.equal(Chronicles.wearingScarf(), true);
  Chronicles.setWear(false);
  assert.equal(Chronicles.wearingScarf(), false);
  off();
  assert.ok(mem.size > 0);
  delete globalThis.localStorage;
});

test('catálogo: entre 20 y 30 logros, ids únicos, cada uno con su ilustración', async () => {
  const { ACHIEVEMENTS, RARITY, CATEGORIES } = await import('../client/js/chronicles/Catalog.js');
  assert.ok(ACHIEVEMENTS.length >= 20 && ACHIEVEMENTS.length <= 30);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  const fs = require('fs');
  const badges = fs.readFileSync(require('path').join(__dirname, '../client/js/chronicles/Badges.js'), 'utf8');
  for (const a of ACHIEVEMENTS) {
    assert.ok(RARITY[a.rarity], a.id);
    assert.ok(CATEGORIES[a.cat], a.id);
    assert.match(badges, new RegExp(`\\n  ${a.id}\\(c, T\\)`), `ilustración de ${a.id}`);
    // fuera de los secretos no se nombra al jefe
    if (!a.secret) assert.doesNotMatch(`${a.name} ${a.desc}`, /Mergo|Difícil|Hardcore/i, a.id);
  }
  assert.ok(ACHIEVEMENTS.filter((a) => a.cat === 'mergo').every((a) => a.secret), 'todo lo del jefe es secreto');
  assert.equal(ACHIEVEMENTS.length, 28);
  for (const id of ['interrogante', 'seisiete']) assert.ok(ACHIEVEMENTS.find((x) => x.id === id)?.secret, `${id} es secreto`);
});

let srv;
test.before(async () => { srv = await startServer(); });
test.after(async () => { await srv.hunted.close(); });

test('servidor: la bufanda viaja en el reparto y los comandos de depuración marcan la partida', async () => {
  const host = await connect(srv.url);
  const guest = await connect(srv.url);
  try {
    const r = await ack(host, 'room:create', { name: 'Con', scarf: true });
    assert.ok(r.ok, r.error);
    assert.ok((await ack(guest, 'room:join', { name: 'Sin', code: r.room.code })).ok);
    const started = waitFor(host, 'game:started');
    assert.ok((await ack(host, 'game:start', {})).ok);
    const g = await started;
    const by = (id) => g.players.find((p) => p.id === id);
    assert.equal(by(host.playerId).scarf, true);
    assert.equal(by(guest.playerId).scarf, false);
    const ended = waitFor(host, 'game:ended', () => true, 6000);
    await ack(host, 'debug', { cmd: 'ritualWin' });
    const summary = await ended;
    assert.equal(summary.debugged, true);
  } finally {
    host.disconnect();
    guest.disconnect();
  }
});
