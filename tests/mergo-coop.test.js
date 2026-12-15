/**
 * Pruebas del cooperativo secreto de Mergo (servidor): salas privadas de hasta 4 jugadores
 * y relevo anfitrión <-> invitados. El combate en sí vive en el cliente.
 */
const test = require('node:test');
const assert = require('node:assert');
const { startServer, connect, ack, waitFor, wait } = require('./helpers');

let srv;
const sockets = [];
async function client() {
  const s = await connect(srv.url);
  sockets.push(s);
  return s;
}

test.before(async () => {
  srv = await startServer();
});
test.after(async () => {
  sockets.forEach((s) => s.connected && s.disconnect());
  await srv.hunted.close();
});

test('el cooperativo exige tener desbloqueado el Modo Difícil', async () => {
  const a = await client();
  const r = await ack(a, 'mergo:create', { name: 'Ana', hard: false });
  assert.equal(r.ok, false);
  const ok = await ack(a, 'mergo:create', { name: 'Ana', hard: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.room.code.length, 5);
  assert.equal(ok.room.hostId, a.playerId);
  const b = await client();
  const no = await ack(b, 'mergo:join', { name: 'Bea', code: ok.room.code, hard: false });
  assert.equal(no.ok, false);
  const bad = await ack(b, 'mergo:join', { name: 'Bea', code: 'ZZZZZ', hard: true });
  assert.equal(bad.ok, false);
});

test('sala de 4: huecos, límite, inicio, relevo y salida del anfitrión', async () => {
  const host = await client();
  const created = await ack(host, 'mergo:create', { name: 'Host', hard: true });
  const code = created.room.code;
  const guests = [];
  for (const n of ['Uno', 'Dos', 'Tres']) {
    const g = await client();
    const r = await ack(g, 'mergo:join', { name: n, code, hard: true });
    assert.equal(r.ok, true, r.error);
    guests.push(g);
  }
  const full = await client();
  const rf = await ack(full, 'mergo:join', { name: 'Cinco', code, hard: true });
  assert.equal(rf.ok, false);
  const upd = await waitFor(host, 'mergo:update', (d) => d.members.length === 4, 2000, true);
  assert.deepEqual(upd.members.map((m) => m.slot).sort(), [0, 1, 2, 3]);

  // solo el anfitrión empieza
  assert.equal((await ack(guests[0], 'mergo:start', {})).ok, false);
  const started = waitFor(guests[1], 'mergo:started');
  assert.equal((await ack(host, 'mergo:start', {})).ok, true);
  const st = await started;
  assert.equal(st.roster.length, 4);
  assert.equal(st.hostId, host.playerId);

  // los invitados hablan con el anfitrión y él con todos
  const gotUp = waitFor(host, 'mergo:up');
  guests[0].emit('mergo:up', { k: 'p', x: 10, y: 20 });
  const up = await gotUp;
  assert.equal(up.from, guests[0].playerId);
  assert.equal(up.d.x, 10);
  const gotDown = waitFor(guests[2], 'mergo:down');
  host.emit('mergo:down', { k: 's', st: 'fight' });
  assert.equal((await gotDown).st, 'fight');
  // un invitado no puede suplantar al anfitrión
  guests[0].events.length = 0;
  guests[1].emit('mergo:down', { k: 'x' });
  await wait(150);
  assert.equal(guests[0].events.some((e) => e.ev === 'mergo:down'), false);

  // nadie se une a mitad de combate; un invitado que se va avisa
  const late = await client();
  assert.equal((await ack(late, 'mergo:join', { name: 'Tarde', code, hard: true })).ok, false);
  const gone = waitFor(host, 'mergo:gone');
  guests[2].disconnect();
  assert.equal((await gone).id, guests[2].playerId);

  // si el anfitrión se va, el combate se cierra y manda otro
  const closed = waitFor(guests[0], 'mergo:closed');
  host.disconnect();
  assert.equal((await closed).reason, 'host');
  const after = await waitFor(guests[0], 'mergo:update', (d) => d.hostId !== host.playerId && d.state === 'lobby', 2000, true);
  assert.equal(after.members.length, 2);
});

test('volver a la sala tras el combate', async () => {
  const h = await client();
  const c = await ack(h, 'mergo:create', { name: 'H', hard: true });
  const g = await client();
  await ack(g, 'mergo:join', { name: 'G', code: c.room.code, hard: true });
  assert.equal((await ack(h, 'mergo:start', {})).ok, true);
  h.emit('mergo:finish');
  const upd = await waitFor(g, 'mergo:update', (d) => d.state === 'lobby', 2000, false);
  assert.equal(upd.state, 'lobby');
  assert.equal((await ack(h, 'mergo:start', {})).ok, true);
});

test('Hardcore: el anfitrión decide y puede invitar a quien no haya vencido a Mergo', async () => {
  // sin Hardcore desbloqueado no se crea una sala Hardcore
  const x = await client();
  assert.equal((await ack(x, 'mergo:create', { name: 'X', hard: true, core: false, mode: 'core' })).ok, false);

  const h = await client();
  const c = await ack(h, 'mergo:create', { name: 'H', hard: true, core: true, mode: 'core' });
  assert.equal(c.ok, true, c.error);
  assert.equal(c.room.mode, 'core');
  const code = c.room.code;
  // «Unirse a partida» del menú normal reconoce el código
  const peek = await ack(x, 'mergo:peek', { code });
  assert.deepEqual([peek.ok, peek.mode], [true, 'core']);
  assert.equal((await ack(x, 'mergo:peek', { code: 'ZZZZZ' })).ok, false);

  // entra alguien que ni siquiera tiene el Difícil
  const g = await client();
  const j = await ack(g, 'mergo:join', { name: 'Novato', code, hard: false, core: false });
  assert.equal(j.ok, true, j.error);
  // con él dentro no se puede bajar a Difícil, y un invitado no cambia nada
  assert.equal((await ack(g, 'mergo:mode', { mode: 'hard' })).ok, false);
  const down = await ack(h, 'mergo:mode', { mode: 'hard' });
  assert.equal(down.ok, false);
  assert.match(down.error, /Novato/);
  const started = waitFor(g, 'mergo:started');
  assert.equal((await ack(h, 'mergo:start', {})).ok, true);
  assert.equal((await started).mode, 'core');
});

test('Hardcore: cambiar de dificultad en la sala y heredar el anfitrión', async () => {
  const h = await client();
  const c = await ack(h, 'mergo:create', { name: 'H', hard: true, core: true, mode: 'hard' });
  const code = c.room.code;
  const a = await client();
  await ack(a, 'mergo:join', { name: 'A', code, hard: true, core: false });
  assert.equal((await ack(h, 'mergo:mode', { mode: 'core' })).ok, true);
  const upd = await waitFor(a, 'mergo:update', (d) => d.mode === 'core', 2000, true);
  assert.equal(upd.mode, 'core');
  // en Difícil no entra quien no lo tenga
  const b = await client();
  assert.equal((await ack(h, 'mergo:mode', { mode: 'hard' })).ok, true);
  assert.equal((await ack(b, 'mergo:join', { name: 'B', code, hard: false, core: false })).ok, false);
  // si se va el anfitrión de una sala Hardcore y nadie más lo tiene, la sala pasa a Difícil
  assert.equal((await ack(h, 'mergo:mode', { mode: 'core' })).ok, true);
  h.disconnect();
  const after = await waitFor(a, 'mergo:update', (d) => d.hostId === a.playerId, 2000, true);
  assert.equal(after.mode, 'hard');
});
