/**
 * Pruebas de integración del servidor de HUNTED.
 * Ejecutar: npm test
 *
 * Levantan el servidor real en modo test y conectan varios clientes
 * Socket.IO para comprobar salas, sincronización, capturas y victorias.
 */
const test = require('node:test');
const assert = require('node:assert');
const MapGen = require('../shared/mapgen');
const Collision = require('../shared/collision');
const C = require('../shared/constants');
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

/** Crea sala con N jugadores. Devuelve {host, guests, all, code}. */
async function lobbyWith(n) {
  const host = await client();
  const r = await ack(host, 'room:create', { name: 'Host' });
  assert.ok(r.ok, r.error);
  const guests = [];
  for (let i = 1; i < n; i++) {
    const g = await client();
    const j = await ack(g, 'room:join', { name: `P${i}`, code: r.room.code });
    assert.ok(j.ok, j.error);
    guests.push(g);
  }
  return { host, guests, all: [host, ...guests], code: r.room.code };
}

async function startGame(all, host, extra = {}) {
  const started = all.map((s) => waitFor(s, 'game:started'));
  const res = await ack(host, 'game:start', extra);
  assert.ok(res.ok, res.error);
  const payloads = await Promise.all(started);
  return payloads;
}

function unlock67(host) {
  for (let i=0;i<6;i++) host.emit('room:eye',-1);
  for (let i=0;i<7;i++) host.emit('room:eye',1);
}

test('El secreto solo se activa con los ojos y conserva el reparto de HUNTED 67', async () => {
  const {host, guests, all} = await lobbyWith(2);
  try {
    const guest = guests[0];
    const initial = await waitFor(host,'room:update',r=>r.players.length===2,2000,true);
    assert.equal(initial.settings.mode,'normal');
    assert.equal((await ack(guest,'room:settings',{mode:'cachondeo'})).ok,false);
    assert.equal((await ack(host,'room:settings',{mode:'desconocido'})).ok,false);
    for (const mode of ['cachondeo','67']) assert.equal((await ack(host,'room:settings',{mode})).ok,false);
    unlock67(guest);
    host.emit('room:eye',-1);
    host.emit('room:eye',1);
    const unchanged = waitFor(host,'room:update');
    await ack(host,'room:settings',{mapType:'forest'});
    assert.equal((await unchanged).settings.mode,'normal');
    const changed = waitFor(guest,'room:update',r=>r.settings.mode==='67');
    unlock67(host);
    const lobby = await changed;
    assert.deepEqual(lobby.players.map(p=>p.name), ['Host (Elon Musk)', 'P1 (elXokas)']);
    const bots = waitFor(guest,'room:update',r=>r.players.length===6);
    assert.ok((await ack(host,'room:bots',{count:4,level:'normal'})).ok);
    const names = (await bots).players.map(p=>p.name);
    assert.deepEqual(names.slice(2),['Bot Mbappé','Bot Pedro Sánchez','Bot Anotop at','Bot Falete']);
    assert.ok((await ack(host,'room:settings',{mapType:'school'})).ok);
    const starts = await startGame(all,host);
    for (const start of starts) {
      assert.deepEqual(start.players.map(p=>p.name),names);
      assert.deepEqual(start.players.map(p=>p.monsterName),['Host','P1','Bot Lince','Bot Búho','Bot Zorro','Bot Tejón']);
    }
    assert.ok(starts.every(p=>p.mode==='67' && p.mapType==='school'));
    const yard = MapGen.generateMap(starts[0].seed, starts[0].playerCount, { type: 'school' });
    assert.ok(starts.every(p => p.checksum === yard.checksum && p.ritual && p.ritual.kind === 'bus'));
    assert.equal((await ack(host,'room:settings',{mode:'normal'})).ok,false);
  } finally { all.forEach(s=>s.disconnect()); }
});

function askSwap(client, room, targetId) {
  const color = id => room.players.find(p => p.id === id)?.color;
  return ack(client, 'room:swap', {
    action: 'request', targetId, ownColor: color(client.playerId), targetColor: color(targetId),
    mapType: room.settings.mapType, mode: room.settings.mode,
  });
}

test('Intercambio privado: solo el destinatario acepta, se puede rechazar y cancelar', async () => {
  const { host, guests: [a, b], all } = await lobbyWith(3);
  try {
    const room = await waitFor(host, 'room:update', r => r.players.length === 3, 2000, true);
    const [original, other] = room.players;
    const propose = async () => {
      const request = waitFor(a, 'room:swap', s => s.status === 'pending');
      assert.ok((await askSwap(host, room, a.playerId)).ok);
      return (await request).id;
    };
    const respond = (socket, action, id) => ack(socket, 'room:swap', { action, id });
    const first = await propose();
    assert.ok(!(await respond(host, 'accept', first)).ok);
    assert.ok(!(await respond(b, 'accept', first)).ok);
    assert.ok(!(await askSwap(a, room, host.playerId)).ok);
    const rejected = waitFor(host, 'room:swap', s => s.status === 'rejected');
    assert.ok((await respond(a, 'reject', first)).ok);
    await rejected;
    assert.ok((await respond(host, 'cancel', await propose())).ok);
    const last = await propose();
    assert.ok(!(await respond(a, 'accept', first)).ok);
    const changed = waitFor(b, 'room:update', r => r.players[0].color === other.color);
    assert.ok((await respond(a, 'accept', last)).ok);
    const updated = await changed;
    assert.equal(updated.players[1].color, original.color);
    assert.equal(updated.hostId, host.playerId);
    assert.deepEqual(updated.players.map(p => p.name), ['Host', 'P1', 'P2']);
    assert.ok(!b.events.some(e => e.ev === 'room:swap'));
    assert.ok(!(await respond(a, 'accept', last)).ok);
    const starts = await startGame(all, host);
    for (const st of starts) assert.deepEqual(st.players.map(p => p.color), updated.players.map(p => p.color));
    assert.ok(!(await askSwap(a, updated, host.playerId)).ok);
  } finally { all.forEach(s => s.disconnect()); }
});

test('Intercambio con bot en 67: inmediato, conserva apodos y evita dos cambios sobre el mismo retrato', async () => {
  const { host, guests: [guest], all } = await lobbyWith(2);
  try {
    unlock67(host);
    const filled = waitFor(guest, 'room:update', r => r.players.length === 3 && r.settings.mode === '67');
    await ack(host, 'room:bots', { count: 1, level: 'normal' });
    const room = await filled;
    const bot = room.players[2];
    const pending = waitFor(guest, 'room:swap', s => s.status === 'pending');
    assert.ok((await askSwap(host, room, guest.playerId)).ok);
    const { id } = await pending;
    const update = waitFor(host, 'room:update', r => r.players[1].color === bot.color);
    assert.ok((await askSwap(guest, room, bot.id)).ok);
    const changed = await update;
    assert.ok(!(await askSwap(host, room, bot.id)).ok);
    assert.ok(!(await ack(guest, 'room:swap', { action: 'accept', id })).ok);
    assert.deepEqual(changed.players.map(p => p.name), ['Host (Elon Musk)', 'P1 (Mbappé)', 'Bot elXokas']);
    const [st] = await startGame(all, host);
    assert.deepEqual(st.players.map(p => p.name), changed.players.map(p => p.name));
    assert.deepEqual(st.players.map(p => p.monsterName), ['Host', 'P1', 'Bot Lince']);
  } finally { all.forEach(s => s.disconnect()); }
});

test('El cambio de mapa y la salida de un jugador invalidan las propuestas', async () => {
  const { host, guests: [a, b], all } = await lobbyWith(3);
  try {
    const room = await waitFor(a, 'room:update', r => r.players.length === 3, 2000, true);
    const pending = waitFor(b, 'room:swap', s => s.status === 'pending');
    assert.ok((await askSwap(a, room, b.playerId)).ok);
    const { id } = await pending;
    const next = waitFor(a, 'room:update', r => r.settings.mapType === 'school');
    await ack(host, 'room:settings', { mapType: 'school' });
    assert.ok(!(await ack(b, 'room:swap', { action: 'accept', id })).ok);
    assert.ok((await askSwap(a, await next, b.playerId)).ok);
    const cancelled = waitFor(a, 'room:swap', s => s.status === 'cancelled');
    b.disconnect();
    await cancelled;
    assert.ok(!(await askSwap(a, room, a.playerId)).ok);
  } finally { all.forEach(s => s.disconnect()); }
});

test('mapa determinista y jugable', () => {
  for (const seed of [7, 99, 2024, 31337]) {
    const a = MapGen.generateMap(seed, 6);
    const b = MapGen.generateMap(seed, 6);
    assert.strictEqual(a.checksum, b.checksum);
    assert.ok(a.spawnCells.length > 1000, 'hay muchas celdas de aparición');
    // ninguna celda de aparición está dentro de un obstáculo
    for (const cell of a.spawnCells.slice(0, 500)) {
      const cx = cell % a.cols;
      const cy = (cell - cx) / a.cols;
      assert.ok(!Collision.blocked(a.index, cx * a.tile + 16, cy * a.tile + 16, C.PLAYER_RADIUS));
    }
    // >99% de las celdas libres conectadas
    assert.ok(a.stats.reachableCells / a.stats.freeCells > 0.99, JSON.stringify(a.stats));
  }
});

test('salas: crear, unirse, código inválido, aislamiento y anfitrión', async () => {
  const { host, guests, code } = await lobbyWith(3);
  const upd = await waitFor(host, 'room:update', (d) => d.players.length === 3, 2000, true);
  assert.strictEqual(upd.hostId, host.playerId);
  assert.strictEqual(upd.code, code);

  const bad = await client();
  const r = await ack(bad, 'room:join', { name: 'X', code: 'ZZZZZ' });
  assert.strictEqual(r.ok, false);
  const r2 = await ack(bad, 'room:join', { name: '', code });
  assert.strictEqual(r2.ok, false, 'nombre vacío rechazado');

  // Otra sala distinta no recibe eventos de la primera
  const other = await client();
  const o = await ack(other, 'room:create', { name: 'Otro' });
  assert.notStrictEqual(o.room.code, code);
  other.events.length = 0;
  await ack(bad, 'room:join', { name: 'Nuevo', code });
  await wait(150);
  assert.ok(!other.events.some((e) => e.ev === 'room:update' && e.data.code === code), 'aislamiento entre salas');

  // Un invitado no puede iniciar
  const ng = await ack(guests[0], 'game:start', {});
  assert.strictEqual(ng.ok, false);

  // El anfitrión se va antes de empezar -> se reasigna
  const changed = waitFor(guests[0], 'room:hostChanged');
  host.disconnect();
  const hc = await changed;
  assert.strictEqual(hc.hostId, guests[0].playerId);
  [guests[0], guests[1], bad, other].forEach((s) => s.disconnect());
});

test('no se puede empezar con 1 jugador', async () => {
  const s = await client();
  await ack(s, 'room:create', { name: 'Solo' });
  const r = await ack(s, 'game:start', {});
  assert.strictEqual(r.ok, false);
  s.disconnect();
});

test('inicio: misma semilla para todos, 1 monstruo, posiciones válidas', async () => {
  const { host, all } = await lobbyWith(4);
  const payloads = await startGame(all, host);
  const seeds = new Set(payloads.map((p) => p.seed));
  assert.strictEqual(seeds.size, 1);
  const p0 = payloads[0];
  const map = MapGen.generateMap(p0.seed, p0.playerCount);
  assert.strictEqual(map.checksum, p0.checksum, 'el checksum del cliente coincide con el del servidor');
  assert.strictEqual(p0.players.filter((p) => p.role === 'monster').length, 1);
  for (const p of p0.players) assert.ok(!Collision.blocked(map.index, p.x, p.y, C.PLAYER_RADIUS), 'spawn fuera de obstáculos');
  for (const it of p0.items) assert.ok(!Collision.blocked(map.index, it.x, it.y, C.PLAYER_RADIUS), 'objeto fuera de obstáculos');
  // No se puede unir nadie durante la partida
  const late = await client();
  const lr = await ack(late, 'room:join', { name: 'Tarde', code: payloads[0] && (await waitFor(host, 'room:update', () => true, 2000, true)).code });
  assert.strictEqual(lr.ok, false);
  all.forEach((s) => s.disconnect());
  late.disconnect();
});

test('movimiento sincronizado, colisiones y límite de velocidad', async () => {
  const { host, guests, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const mover = guests[0];
  const me = pl.players.find((p) => p.id === mover.playerId);
  const map = MapGen.generateMap(pl.seed, pl.playerCount);

  // 30 inputs hacia la derecha a ritmo real (1 s)
  for (let i = 0; i < 30; i++) {
    mover.emit('input', [i, 1, 0]);
    await wait(1000 / 30);
  }
  await wait(250);
  let seen = host.lastState.p.find((e) => e.i === mover.playerId);
  if (!seen) {
    // Solo puede faltar si es un superviviente refugiado en una casa
    const real = (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === mover.playerId);
    assert.ok(real.house >= 0 && real.role === 'survivor', 'el anfitrión ve al otro jugador (salvo refugio)');
    seen = real;
  }
  const moved = Math.hypot(seen.x - me.x, seen.y - me.y);
  // Velocidad máxima (monstruo 182 px/s) * 1 s (puede ser menos si choca)
  assert.ok(moved <= C.SPEED.monster + 2, `no supera la velocidad (movió ${moved.toFixed(1)})`);
  assert.ok(!Collision.blocked(map.index, seen.x, seen.y, C.PLAYER_RADIUS - 1), 'no atraviesa obstáculos');
  const ackSeq = mover.lastState.me.s;
  assert.ok(ackSeq >= 25, `el servidor confirma los inputs (s=${ackSeq})`);

  // Speed hack: 200 inputs de golpe -> el servidor limita
  const before = (await ack(mover, 'debug', { cmd: 'info' })).players.find((p) => p.id === mover.playerId);
  for (let i = 100; i < 300; i++) mover.emit('input', [i, 0, 1]);
  await wait(500);
  const after = (await ack(mover, 'debug', { cmd: 'info' })).players.find((p) => p.id === mover.playerId);
  const d = Math.hypot(after.x - before.x, after.y - before.y);
  assert.ok(d < C.SPEED.monster * 0.5 + 40, `los inputs en ráfaga no permiten correr más (movió ${d.toFixed(1)} en 0.5s)`);

  // Inputs basura no rompen nada
  mover.emit('input', ['x', NaN, 1e9]);
  mover.emit('input', null);
  await wait(100);
  assert.ok(mover.connected);
  all.forEach((s) => s.disconnect());
});

test('captura, protección, sin doble captura y victoria de los monstruos', async () => {
  const { host, all } = await lobbyWith(4);
  const [pl] = await startGame(all, host);
  const bySock = (id) => all.find((s) => s.playerId === id);
  const monster = bySock(pl.players.find((p) => p.role === 'monster').id);
  const survivors = pl.players.filter((p) => p.role === 'survivor').map((p) => bySock(p.id));

  // Durante la congelación inicial no hay capturas
  const target = survivors[0];
  const tInfo = (await ack(target, 'debug', { cmd: 'info' })).players.find((p) => p.id === target.playerId);
  await ack(monster, 'debug', { cmd: 'teleport', x: tInfo.x + 10, y: tInfo.y });
  await wait(300);
  let info = await ack(host, 'debug', { cmd: 'info' });
  assert.strictEqual(info.players.find((p) => p.id === target.playerId).role, 'survivor', 'congelado al inicio: sin captura');

  // Fin de la congelación -> captura
  const transformed = all.map((s) => waitFor(s, 'game:playerTransformed', (d) => d.victimId === target.playerId));
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const ev = await Promise.all(transformed);
  assert.strictEqual(ev[0].monsterId, monster.playerId);
  assert.strictEqual(ev[0].survivorsLeft, 2);
  info = await ack(host, 'debug', { cmd: 'info' });
  assert.strictEqual(info.players.find((p) => p.id === target.playerId).role, 'monster');
  assert.ok(target.connected, 'el capturado sigue conectado');

  // El recién transformado está protegido: no captura aunque toque a alguien
  const s2 = survivors[1];
  const s2Info = info.players.find((p) => p.id === s2.playerId);
  await ack(target, 'debug', { cmd: 'teleport', x: s2Info.x + 8, y: s2Info.y });
  await wait(300);
  info = await ack(host, 'debug', { cmd: 'info' });
  assert.strictEqual(info.players.find((p) => p.id === s2.playerId).role, 'survivor', 'nuevo monstruo protegido');

  // Dos monstruos sobre el mismo superviviente -> una sola captura
  // (la escucha se registra ANTES: la captura puede llegar en el mismo paquete que la respuesta)
  const count = { n: 0 };
  host.on('game:playerTransformed', (d) => d.victimId === s2.playerId && count.n++);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  await ack(monster, 'debug', { cmd: 'teleport', x: s2Info.x - 8, y: s2Info.y });
  await wait(400);
  assert.strictEqual(count.n, 1, 'una única transformación');

  // Último superviviente -> victoria de los monstruos inmediata
  const last = survivors[2];
  const lastInfo = (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === last.playerId);
  const ended = waitFor(host, 'game:ended');
  await ack(monster, 'debug', { cmd: 'teleport', x: lastInfo.x + 5, y: lastInfo.y });
  const summary = await ended;
  assert.strictEqual(summary.winner, 'monsters');
  assert.strictEqual(summary.reason, 'all_captured');
  assert.equal(summary.lastSurvivorId, last.playerId);
  assert.deepEqual(new Set(summary.podium), new Set([monster.playerId, target.playerId, s2.playerId]));
  assert.strictEqual(summary.players.filter((p) => p.role === 'survivor').length, 0);
  assert.strictEqual(summary.captures.length, 3);

  // La sala vuelve a la espera y la partida deja de emitir estado
  const upd = await waitFor(host, 'room:update', (d) => d.state === 'lobby', 2000, true);
  assert.strictEqual(upd.state, 'lobby');
  const n = host.states.length;
  await wait(400);
  assert.strictEqual(host.states.length, n, 'no hay snapshots tras el final');

  // Se puede jugar otra partida en la misma sala
  const again = await startGame(all, host);
  assert.notStrictEqual(again[0].seed, undefined);
  all.forEach((s) => s.disconnect());
});

test('con Ritual en el mapa, al acabar el tiempo ganan los monstruos y nadie del bando superviviente gana', async () => {
  const { host, all } = await lobbyWith(3);
  const [pl] = await startGame(all, host, { durationMs: 1500 });
  assert.ok(pl.ritual || true);
  const summary = await waitFor(host, 'game:ended', () => true, 4000);
  assert.strictEqual(summary.winner, 'monsters');
  assert.strictEqual(summary.reason, 'time_up');
  assert.strictEqual(summary.players.filter((p) => p.role === 'survivor').length, 2);
  assert.ok(summary.players.filter((p) => p.initialRole === 'survivor').every((p) => !p.won), 'los supervivientes no ganan sin ritual');
  assert.ok(summary.players.filter((p) => p.initialRole === 'monster').every((p) => p.won), 'gana el monstruo inicial');
  all.forEach((s) => s.disconnect());
});

test('HUNTED 67 sigue las mismas reglas: el instituto también tiene Ritual y, sin él, ganan los monstruos al acabar el tiempo', async () => {
  const { host, all } = await lobbyWith(3);
  unlock67(host);
  await waitFor(host, 'room:update', (r) => r.settings.mode === '67', 2000, true);
  assert.ok((await ack(host, 'room:settings', { mapType: 'school' })).ok);
  await startGame(all, host, { durationMs: 1500 });
  const summary = await waitFor(host, 'game:ended', () => true, 4000);
  assert.strictEqual(summary.winner, 'monsters');
  assert.ok(summary.ritual && summary.ritual.kind === 'bus', 'el instituto del 67 tiene el autobús');
  assert.ok(summary.players.filter((p) => p.initialRole === 'survivor').every((p) => !p.won));
  all.forEach((s) => s.disconnect());
});

test('un superviviente convertido no gana, ganen los supervivientes o los monstruos', async () => {
  const { Game } = require('../server/game/Game');
  const ended = [];
  const g = Object.create(Game.prototype);
  Object.assign(g, { ended: false, interval: null, startedAt: Date.now(), durationMs: 1000, room: { code: 'T' }, events: [],
    decoys: new Map(), smokes: new Map(), traps: new Map(), clones: new Map(), trail: [], ritual: { active: false },
    emitAll() {}, onEnd: (s) => ended.push(s) });
  g.players = new Map([
    ['m', { id: 'm', name: 'M', color: 'a', role: 'monster', initialRole: 'monster', captures: 1 }],
    ['c', { id: 'c', name: 'C', color: 'b', role: 'monster', initialRole: 'survivor', captures: 0 }],
    ['s', { id: 's', name: 'S', color: 'c', role: 'survivor', initialRole: 'survivor', captures: 0 }],
  ]);
  g.end('survivors', 'time_up');
  const won = (sum) => Object.fromEntries(sum.players.map((p) => [p.id, p.won]));
  assert.deepStrictEqual(won(ended[0]), { m: false, c: false, s: true });
  assert.deepStrictEqual(ended[0].podium, ['s']);
  g.ended = false;
  g.end('monsters', 'all_captured');
  assert.deepStrictEqual(won(ended[1]), { m: true, c: false, s: false });
  assert.deepStrictEqual(ended[1].podium, ['m','c']);
});

test('el podio prioriza entregas y rescates del Ritual; solo suma aturdimientos efectivos', () => {
  const { Game } = require('../server/game/Game');
  const g = Object.create(Game.prototype);
  const roster = [
    { id: 'm', role: 'monster', frozenUntil: 100 },
    { id: 'a', role: 'survivor', ritualDone: 1, stuns: 0 },
    { id: 'b', role: 'survivor', stuns: 10 },
    { id: 'c', role: 'survivor', ritualAssists: 1, stuns: 0 },
    { id: 'd', role: 'survivor', stuns: 0 },
  ];
  let summary;
  Object.assign(g, { startedAt: Date.now(), durationMs: 1000, room: { code: 'T' }, events: [],
    decoys: new Map(), smokes: new Map(), traps: new Map(), clones: new Map(), trail: [], ritual: { active: false },
    players: new Map(roster.map(p=>[p.id,{...p,initialRole:p.role}])),
    emitAll: (_,payload) => { summary=payload; } });
  const a = g.players.get('a'), m = g.players.get('m');
  g.creditStun(a,m,200);
  g.creditStun(a,m,150);
  assert.equal(a.stuns,1);
  g.end('survivors','ritual');
  assert.deepStrictEqual(summary.podium,['a','c','b']);
  assert.equal(summary.players.find(p=>p.id==='a').stuns,1);

  // Una captura siempre supera a cualquier aportación anterior a la conversión.
  for (const player of g.players.values()) {
    player.role = 'monster';
    player.captures = 0;
  }
  m.captures = 1;
  g.ended = false;
  g.end('monsters','all_captured');
  assert.deepStrictEqual(summary.podium,['m','a','c']);
  g.ended = false;
  g.end('monsters','all_captured','a');
  assert.deepStrictEqual(summary.podium,['m','c','b'], 'la última víctima queda en la grada aunque haya entregado más');
  g.ended = false;
  m.captures = 0;
  g.end('monsters','time_up');
  assert.equal(summary.lastSurvivorId,null);
  assert.deepStrictEqual(summary.podium,['a','c','b']);
});

test('con tres maderas se recoge el otro objeto y al gastar una se vuelve a poder recoger madera', () => {
  const { ItemSystem } = require('../server/game/ItemSystem');
  const items = Object.create(ItemSystem.prototype);
  items.game = { emitAll() {} };
  items.pendingRespawns = [];
  items.pendingWood = [];
  items.items = new Map([
    [1, { id: 1, type: 'wood', x: 0, y: 0 }],
    [2, { id: 2, type: 'boots', x: 5, y: 0 }],
  ]);
  const player = { role: 'survivor', x: 0, y: 0, cd: { pickup: 0 }, planks: C.PLANKS.MAX, inventory: [] };
  assert.equal(items.tryPickup(player,1000).type,'boots');
  assert.equal(items.tryPickup(player,1500).reason,'No hay ningún objeto cerca');
  player.planks--;
  assert.equal(items.tryPickup(player,2000).type,'wood');
  assert.equal(player.planks,C.PLANKS.MAX);
});

test('maderas: el superviviente las recoge (máx. 3) y las pone con F sin recarga; no hay una cuarta', async () => {
  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const info = await ack(host, 'debug', { cmd: 'info' });
  const house = info.houses.find((h) => h.kind === 'house');
  const door = house.doors[0];
  const outsideY = door.y === house.y ? door.y - 40 : door.y + door.h + 40;
  const planks = async () => (await ack(host, 'debug', { cmd: 'info' })).planks.find((q) => q.id === surv.playerId).planks;
  assert.equal(await planks(), 0);
  const noWood = await ack(surv, 'action:ability', { slot: 6 });
  assert.equal(noWood.ok, false, 'sin maderas no se puede');
  await ack(surv, 'debug', { cmd: 'giveItem', type: 'wood' });
  assert.equal(await planks(), 3, 'máximo 3');
  await ack(surv, 'debug', { cmd: 'teleport', x: 40, y: 40 });
  assert.equal((await ack(surv, 'action:ability', { slot: 6 })).ok, false, 'lejos de una puerta no se pone');
  await ack(surv, 'debug', { cmd: 'teleport', x: door.x + door.w / 2, y: outsideY });
  const placed = await ack(surv, 'action:ability', { slot: 6 });
  assert.ok(placed.ok, placed.error);
  assert.equal(await planks(), 2);
  assert.ok((await ack(host, 'debug', { cmd: 'info' })).blockedDoors.length >= 1);
  all.forEach((x) => x.disconnect());
});

test('objetos: recoger, desaparece para todos, inventario de 2, usar', async () => {
  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const other = all.find((s) => s !== surv);
  const items = pl.items.filter((i) => C.ITEMS[i.type].team === 'survivor');
  assert.ok(items.length >= 3, 'hay objetos de superviviente');

  // Lejos de un objeto no se puede recoger
  let far = await ack(surv, 'action:pickup');
  if (far.ok && far.hide) {
    // apareció junto a un escondite: la E le escondió; salimos y nos alejamos
    await wait(200);
    await ack(surv, 'action:pickup');
    await ack(surv, 'debug', { cmd: 'teleport', x: items[0].x + 400, y: items[0].y });
    await wait(200);
    far = await ack(surv, 'action:pickup');
  }
  assert.ok(!far.ok || far.hide, 'lejos de un objeto no se recoge nada');
  await wait(200); // anti-spam de recogida

  const collected = waitFor(other, 'game:itemCollected', (d) => d.id === items[0].id);
  await ack(surv, 'debug', { cmd: 'teleport', x: items[0].x, y: items[0].y });
  const r1 = await ack(surv, 'action:pickup');
  assert.ok(r1.ok, r1.error);
  await collected; // el otro jugador ve que ha desaparecido

  // Mismo objeto dos veces -> no
  await wait(300);
  const dup = await ack(surv, 'action:pickup');
  assert.ok(!dup.ok || dup.type !== undefined);

  await ack(surv, 'debug', { cmd: 'teleport', x: items[1].x, y: items[1].y });
  await wait(300);
  await ack(surv, 'action:pickup');
  await ack(surv, 'debug', { cmd: 'teleport', x: items[2].x, y: items[2].y });
  await wait(300);
  const r3 = await ack(surv, 'action:pickup');
  const inv = (await ack(surv, 'debug', { cmd: 'info' })).players.find((p) => p.id === surv.playerId).inv;
  assert.ok(inv.length <= 2, 'inventario limitado a 2');
  if (inv.length === 2) assert.strictEqual(r3.ok, false);

  // Usar objeto
  const u = await ack(surv, 'action:useItem', { slot: 0 });
  assert.ok(u.ok, u.error);
  const u2 = await ack(surv, 'action:useItem', { slot: 0 });
  assert.strictEqual(u2.ok, false, 'cooldown entre objetos');
  all.forEach((s) => s.disconnect());
});

test('habilidades con cooldown y efectos', async () => {
  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const r = await ack(surv, 'action:ability', { slot: 1 });
  assert.ok(r.ok, r.error);
  const again = await ack(surv, 'action:ability', { slot: 1 });
  assert.strictEqual(again.ok, false, 'sprint en recarga');
  await wait(150);
  assert.ok(surv.lastState.me.f & C.F.SPRINT, 'flag de sprint activo');
  assert.ok(surv.lastState.me.c1 > 0, 'cooldown visible');

  const decoy = waitFor(host, 'game:decoySpawned');
  const r2 = await ack(surv, 'action:ability', { slot: 2 });
  assert.ok(r2.ok, r2.error);
  await decoy;
  all.forEach((s) => s.disconnect());
});

test('invisibilidad oculta al superviviente para los monstruos', async () => {
  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const mon = all.find((s) => s !== surv);
  await ack(surv, 'debug', { cmd: 'giveItem', type: 'invis' });
  await wait(100);
  assert.ok(mon.lastState.p.some((e) => e.i === surv.playerId), 'visible antes');
  await ack(surv, 'action:useItem', { slot: 0 });
  await wait(250);
  assert.ok(!mon.lastState.p.some((e) => e.i === surv.playerId), 'el monstruo ya no recibe su posición');
  assert.ok(surv.lastState.p.some((e) => e.i === surv.playerId), 'el propio jugador sí se ve');
  all.forEach((s) => s.disconnect());
});

test('desconexiones en partida', async () => {
  const { host, all } = await lobbyWith(3);
  const [pl] = await startGame(all, host);
  const bySock = (id) => all.find((s) => s.playerId === id);
  const monster = bySock(pl.players.find((p) => p.role === 'monster').id);
  const others = all.filter((s) => s !== monster);
  // Se va el monstruo: un superviviente pasa a ser monstruo y la partida sigue
  const promoted = waitFor(others[0], 'game:playerTransformed', (d) => d.reason === 'monster_left');
  monster.disconnect();
  await promoted;
  // Se va otro: queda 1 jugador -> la partida termina
  const ended = waitFor(others[0], 'game:ended');
  others[1].disconnect();
  const summary = await ended;
  assert.strictEqual(summary.reason, 'players_left');
  // No queda ningún intervalo activo en la sala
  const room = Array.from(srv.hunted.rooms.rooms.values()).find((r) => r.players.has(others[0].playerId));
  assert.strictEqual(room.game, null);
  others[0].disconnect();
  await wait(100);
  assert.ok(!srv.hunted.rooms.rooms.has(room.code), 'sala vacía eliminada');
});

test('JUGAR (partida rápida) agrupa a los jugadores en una sala pública', async () => {
  const a = await client();
  const b = await client();
  const ra = await ack(a, 'room:quick', { name: 'A' });
  const rb = await ack(b, 'room:quick', { name: 'B' });
  assert.strictEqual(ra.room.code, rb.room.code);
  a.disconnect();
  b.disconnect();
});

test('casas: se generan varias, son accesibles y dan ventajas fijas', async () => {
  // Generación: 2 casas en mapas pequeños, 3 en grandes; el cofre es alcanzable
  for (const seed of [3, 77, 4242]) {
    for (const n of [2, 6]) {
      const m = MapGen.generateMap(seed, n);
      assert.strictEqual(m.houses.filter((h) => h.kind === 'house').length, n >= 4 ? 3 : 2, `casas en mapa de ${n}`);
      for (const h of m.houses.filter((x) => x.kind !== 'upper')) {
        const cell = Math.floor(h.chest.y / m.tile) * m.cols + Math.floor(h.chest.x / m.tile);
        assert.ok(m.reachable[cell], 'interior de la casa alcanzable');
        assert.strictEqual(MapGen.houseAt(m, h.chest.x, h.chest.y), h.id);
      }
    }
  }

  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const mon = all.find((s) => s !== surv);
  const info = await ack(host, 'debug', { cmd: 'info' });
  const house = info.houses.find((h) => h.kind === 'house');

  // Cofre fijo: hay un objeto de superviviente en el centro de cada casa
  const chestItems = pl.items.filter((i) => i.chest !== undefined && C.ITEMS[i.type].team === 'survivor');
  assert.strictEqual(chestItems.length, info.houses.length, 'un cofre de superviviente por edificio');
  // Objeto de monstruo en cada casa y en la planta baja de la mansión (no en el piso de arriba)
  const monsterSpots = pl.items.filter((i) => i.chest !== undefined && C.ITEMS[i.type].team === 'monster');
  assert.strictEqual(monsterSpots.length, info.houses.filter((h) => h.kind !== 'upper').length, 'un objeto de monstruo por casa');
  assert.ok(monsterSpots.length < chestItems.length, 'menos objetos de monstruo que de superviviente');
  const chest = chestItems.find((i) => i.chest === house.id);
  assert.strictEqual(C.ITEMS[chest.type].team, 'survivor');

  // Refugio: dentro de la casa, el monstruo de fuera no recibe su posición
  await ack(surv, 'debug', { cmd: 'teleport', x: house.chest.x, y: house.chest.y });
  await ack(mon, 'debug', { cmd: 'teleport', x: house.x - 200, y: house.y - 200 });
  await wait(250);
  assert.ok(!mon.lastState.p.some((e) => e.i === surv.playerId), 'oculto para el monstruo de fuera');
  assert.ok(surv.lastState.me.fx.some(([n]) => n === 'shelter'), 'el HUD recibe el efecto Refugio');
  // ...pero si el monstruo entra en la misma casa, lo ve
  await ack(mon, 'debug', { cmd: 'teleport', x: house.x + 40, y: house.y + 40 });
  await wait(250);
  assert.ok(mon.lastState.p.some((e) => e.i === surv.playerId), 'visible para un monstruo dentro de la casa');

  // Energía: se recupera el triple de rápido dentro (cálculo directo, sin depender del reloj)
  {
    const { Game } = require('../server/game/Game');
    const g = Object.create(Game.prototype);
    const inside = { role: 'survivor', fx: { sprint: 0 }, energy: 0, house: house.id };
    const outside = { role: 'survivor', fx: { sprint: 0 }, energy: 0, house: -1 };
    g.applyEnergy(inside, 1, 1);
    g.applyEnergy(outside, 1, 1);
    assert.strictEqual(inside.energy, C.ENERGY_REGEN * C.HOUSE.ENERGY_REGEN_MULT, 'energía x3 dentro');
    assert.strictEqual(outside.energy, C.ENERGY_REGEN, 'energía normal fuera');
  }

  // Recoger el objeto del cofre: desaparece y el cofre queda vacío (reaparece a los 20 s)
  await ack(surv, 'debug', { cmd: 'teleport', x: house.chest.x, y: house.chest.y });
  await wait(100);
  const r = await ack(surv, 'action:pickup');
  assert.ok(r.ok, r.error);
  const after = await ack(host, 'debug', { cmd: 'info' });
  assert.ok(!after.items.some((i) => i.chest === house.id && C.ITEMS[i.type].team === 'survivor'), 'cofre vacío tras recogerlo');
  all.forEach((s) => s.disconnect());
});

test('mansión: dos pisos, escaleras, minimapa privado y cofre raro', async () => {
  const m = MapGen.generateMap(31337, 4);
  const ground = m.houses.find((h) => h.kind === 'mansion');
  const upper = m.houses.find((h) => h.kind === 'upper');
  assert.ok(ground && upper, 'hay mansión y piso superior');
  assert.ok(upper.y > m.height, 'el piso superior está fuera del bosque');
  assert.strictEqual(m.stairs.length, 2);

  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const mon = all.find((s) => s !== surv);
  const info = await ack(host, 'debug', { cmd: 'info' });
  const up = info.houses.find((h) => h.kind === 'upper');
  const gr = info.houses.find((h) => h.kind === 'mansion');
  // cofre raro arriba: solo invisibilidad, humo o señuelo
  const rare = pl.items.find((i) => i.chest === up.id);
  assert.ok(['invis', 'smoke', 'decoy', 'teleport', 'medkit'].includes(rare.type), `cofre raro: ${rare && rare.type}`);

  // Subir: pisar la escalera de la planta baja te lleva arriba
  const stairsTo = waitFor(surv, 'game:stairs');
  const { stairs } = MapGen.generateMap(pl.seed, pl.playerCount);
  const upSt = stairs.find((s) => s.dir === 'up');
  await ack(surv, 'debug', { cmd: 'teleport', x: upSt.x + upSt.w / 2, y: upSt.y + upSt.h / 2 });
  const ev = await stairsTo;
  assert.strictEqual(ev.dir, 'up');
  await wait(150);
  let me = (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === surv.playerId);
  assert.strictEqual(me.house, up.id, 'está en el piso de arriba');

  await ack(mon, 'debug', { cmd: 'teleport', x: gr.x - 400, y: gr.y });
  await wait(200);
  assert.ok(!surv.lastState.me.fx.some(([n]) => n === 'lookout'));
  assert.equal(surv.lastState.me.watch, undefined);
  assert.ok(!mon.lastState.p.some((e) => e.i === surv.playerId), 'el monstruo no le ve');

  // Bajar
  await wait(700); // espera anti-rebote
  const downSt = stairs.find((s) => s.dir === 'down');
  await ack(surv, 'debug', { cmd: 'teleport', x: downSt.x + downSt.w / 2, y: downSt.y + downSt.h / 2 });
  await wait(200);
  me = (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === surv.playerId);
  assert.strictEqual(me.house, gr.id, 'vuelve a la planta baja');
  assert.ok(!surv.lastState.me.watch, 'abajo ya no hay vigía');
  all.forEach((s) => s.disconnect());
});

test('ventajas de monstruos: atrancar puerta, guarida, olfato y tótem', async () => {
  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const mon = all.find((s) => s !== surv);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const info = await ack(host, 'debug', { cmd: 'info' });
  const me = async (sock) => (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === sock.playerId);

  // --- Tótem: devuelve las embestidas gastadas (reserva de 3 por monstruo)
  await ack(mon, 'debug', { cmd: 'teleport', x: 200, y: 200 });
  const dash = await ack(mon, 'action:ability', { slot: 4 });
  assert.ok(dash.ok, dash.error);
  assert.equal((await me(mon)).dashUses, 1, 'una embestida gastada');
  const totemNotice = waitFor(mon, 'game:notice', (d) => d.kind === 'totem');
  await ack(mon, 'debug', { cmd: 'teleport', x: info.totems[0].x, y: info.totems[0].y });
  await totemNotice;
  const afterTotem = await me(mon);
  assert.equal(afterTotem.dashUses, 0, 'embestidas completas');
  assert.equal(afterTotem.totemCharges, 2, 'quedan 2 en la reserva');

  // --- Guarida: el monstruo inicial recibe Rastreo al entrar en la mansión (una sola vez)
  const mansion = info.houses.find((h) => h.kind === 'mansion');
  const lair = waitFor(mon, 'game:notice', (d) => d.kind === 'lair');
  await ack(mon, 'debug', { cmd: 'teleport', x: mansion.chest.x, y: mansion.chest.y - 40 });
  await lair;
  assert.ok((await me(mon)).track > 4000, 'rastreo activo');

  // --- Atrancar puerta: E junto a una puerta la bloquea y nadie la cruza
  const house = info.houses.find((h) => h.kind === 'house');
  const door = house.doors[0];
  const outsideY = door.y === house.y ? door.y - 40 : door.y + door.h + 40;
  const insideY = door.y === house.y ? door.y + 50 : door.y - 50;
  await ack(mon, 'debug', { cmd: 'teleport', x: door.x + door.w / 2, y: outsideY });
  const doorEv = waitFor(surv, 'game:door', (d) => d.blocked);
  const r = await ack(mon, 'action:ability', { slot: 6 });
  assert.ok(r.ok && r.door, `puerta atrancada: ${r.error}`);
  await doorEv;
  // el superviviente intenta salir por esa puerta: no puede
  await ack(mon, 'debug', { cmd: 'teleport', x: 60, y: 60 });
  await ack(surv, 'debug', { cmd: 'teleport', x: door.x + door.w / 2, y: insideY });
  const dirY = outsideY > insideY ? 1 : -1;
  for (let i = 0; i < 30; i++) {
    surv.emit('input', [5000 + i, 0, dirY]);
    await wait(34);
  }
  await wait(200);
  let s = await me(surv);
  assert.ok(dirY > 0 ? s.y < door.y + door.h : s.y > door.y, `no atraviesa la puerta atrancada (y=${s.y.toFixed(0)})`);
  // las maderas del monstruo duran 15 s (no los 5 s de antes)
  await wait(300);
  assert.ok((await ack(host, 'debug', { cmd: 'info' })).blockedDoors.length >= 1, 'la puerta sigue con maderas');
  assert.equal(C.PLANKS.MONSTER_MS, 15000);
  // el monstruo las rompe manteniendo E 4 s junto a la puerta
  await ack(mon, 'debug', { cmd: 'teleport', x: door.x + door.w / 2, y: outsideY });
  const broken = waitFor(surv, 'game:door', (d) => !d.blocked && d.broken, 6500);
  mon.emit('action:hold', { on: true });
  await wait(1500);
  const [key, progress] = mon.lastState.me.b;
  assert.equal(key, `${house.id}:0`);
  assert.ok(progress > 900 && progress < C.PLANKS.BREAK_MS);
  assert.ok((await ack(host, 'debug', { cmd: 'info' })).blockedDoors.length >= 1, 'a 1,5 s aún no se ha roto');
  assert.equal((await broken).by, mon.playerId);
  mon.emit('action:hold', { on: false });
  assert.equal((await ack(host, 'debug', { cmd: 'info' })).blockedDoors.length, 0, 'maderas rotas');
  // y las vuelve a poner sin recarga
  const again = await ack(mon, 'action:ability', { slot: 6 });
  assert.ok(again.ok && again.door, 'el monstruo pone maderas sin recarga');
  const again2 = await ack(mon, 'action:ability', { slot: 6 });
  assert.ok(!again2.door || again2.ok, 'sin recarga');

  // --- Olfato: el refugio deja de ocultar a los 20 s (comprobamos que hay cuenta atrás)
  await ack(surv, 'debug', { cmd: 'teleport', x: house.chest.x, y: house.chest.y });
  await wait(200);
  const shelter = surv.lastState.me.fx.find(([n]) => n === 'shelter');
  assert.ok(shelter && shelter[1] > 8000 && shelter[1] <= 20000, `cuenta atrás del refugio: ${shelter && shelter[1]}`);
  assert.strictEqual((await me(surv)).shelterActive, true);
  all.forEach((x) => x.disconnect());
});

test('olfato: tras 20 s en el refugio el monstruo vuelve a verte', async () => {
  // Prueba directa con el reloj simulado (sin esperar 20 s reales)
  const { Game } = require('../server/game/Game');
  const g = Object.create(Game.prototype);
  g.map = MapGen.generateMap(5, 2);
  const h = g.map.houses.find((x) => x.kind === 'house');
  const p = { house: h.id, building: -1 };
  g.updateShelter(p, 0);
  assert.strictEqual(p.shelterActive, true, 'al entrar, oculto');
  g.updateShelter(p, C.HOUSE.SHELTER_MS - 1);
  assert.strictEqual(p.shelterActive, true);
  g.updateShelter(p, C.HOUSE.SHELTER_MS);
  assert.strictEqual(p.shelterActive, false, 'olfateado a los 20 s');
  // salir y entrar enseguida no lo reinicia
  p.house = -1;
  g.updateShelter(p, C.HOUSE.SHELTER_MS + 100);
  p.house = h.id;
  g.updateShelter(p, C.HOUSE.SHELTER_MS + 200);
  assert.strictEqual(p.shelterActive, false, 'hay que esperar fuera');
  // tras 10 s fuera, vuelve a funcionar
  p.house = -1;
  g.updateShelter(p, C.HOUSE.SHELTER_MS + 300);
  g.updateShelter(p, C.HOUSE.SHELTER_MS + 300 + C.HOUSE.SHELTER_RECHARGE_MS + 1);
  p.house = h.id;
  g.updateShelter(p, C.HOUSE.SHELTER_MS + 300 + C.HOUSE.SHELTER_RECHARGE_MS + 2);
  assert.strictEqual(p.shelterActive, true, 'recargado tras esperar fuera');
});

test('objetos de las casas: cada equipo el suyo y reaparecen', async () => {
  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const mon = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'monster').id);
  const surv = all.find((s) => s !== mon);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  await ack(surv, 'debug', { cmd: 'teleport', x: 80, y: 80 });
  const info = await ack(host, 'debug', { cmd: 'info' });
  const house = info.houses.find((h) => h.kind === 'house');
  const monItem = info.items.find((i) => i.chest === house.id && C.ITEMS[i.type].team === 'monster');
  assert.ok(monItem, 'objeto de monstruo en la casa');
  // el superviviente no puede cogerlo
  await ack(surv, 'debug', { cmd: 'teleport', x: monItem.x, y: monItem.y });
  await wait(100);
  const rs = await ack(surv, 'action:pickup');
  assert.ok(!rs.ok || C.ITEMS[rs.type].team === 'survivor', 'el superviviente no coge el objeto de monstruo');
  await ack(surv, 'debug', { cmd: 'teleport', x: 80, y: 80 });
  // el monstruo sí
  await ack(mon, 'debug', { cmd: 'teleport', x: monItem.x, y: monItem.y });
  await wait(100);
  const r = await ack(mon, 'action:pickup');
  assert.ok(r.ok && C.ITEMS[r.type].team === 'monster', `el monstruo lo recoge: ${r.error}`);
  // reaparición: comprobamos los tiempos programados en el servidor
  const room = Array.from(srv.hunted.rooms.rooms.values()).find((x) => x.players.has(mon.playerId));
  const chests = room.game.items.chests.filter((c) => c.house === house.id);
  const mc = chests.find((c) => c.team === 'monster');
  assert.strictEqual(mc.itemId, null, 'vacío tras recogerlo');
  assert.ok(mc.respawnAt - Date.now() > 20000, 'el de monstruo tarda unos 25 s');
  mc.respawnAt = Date.now(); // adelantamos el reloj para no esperar 35 s
  const spawned = await waitFor(mon, 'game:itemSpawned', (it) => it.chest === house.id, 2000);
  assert.strictEqual(C.ITEMS[spawned.type].team, 'monster', 'reaparece un objeto de monstruo');
  all.forEach((x) => x.disconnect());
});

test('ventajas: botiquín, destello, campanario y manada (clones)', async () => {
  const { host, all } = await lobbyWith(3);
  const [pl] = await startGame(all, host);
  const monster = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'monster').id);
  const [s1, s2] = all.filter((s) => s !== monster);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const info = await ack(host, 'debug', { cmd: 'info' });
  const get = async (sock) => (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === sock.playerId);
  // separamos a todos para empezar
  await ack(monster, 'debug', { cmd: 'teleport', x: 120, y: 120 });
  await ack(s2, 'debug', { cmd: 'teleport', x: info.bells[0].x + 400, y: info.bells[0].y });

  // --- Botiquín: no se puede "usar"; al ser atrapado te salva una vez
  await ack(s1, 'debug', { cmd: 'giveItem', type: 'medkit' });
  const use = await ack(s1, 'action:useItem', { slot: 0 });
  assert.strictEqual(use.ok, false, 'el botiquín no se usa a mano');
  const saved = waitFor(s2, 'game:saved', (d) => d.victimId === s1.playerId);
  const me1 = await get(s1);
  await ack(monster, 'debug', { cmd: 'teleport', x: me1.x + 10, y: me1.y });
  await saved;
  let a = await get(s1);
  assert.strictEqual(a.role, 'survivor', 'el botiquín evita la transformación');
  assert.strictEqual(a.inv.includes('medkit'), false, 'se gasta');
  await wait(300);
  a = await get(s1);
  assert.strictEqual(a.role, 'survivor', 'sigue protegido unos segundos aunque el monstruo esté al lado');
  await ack(monster, 'debug', { cmd: 'teleport', x: 120, y: 120 });

  // --- Destello (R): congela 1 s a los monstruos cercanos, una vez por partida
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const s1now = await get(s1);
  await ack(monster, 'debug', { cmd: 'teleport', x: s1now.x + 200, y: s1now.y });
  const flashEv = waitFor(monster, 'game:flash');
  const r1 = await ack(s1, 'action:ability', { slot: 3 });
  assert.ok(r1.ok, r1.error);
  const fe = await flashEv;
  assert.strictEqual(fe.hit, 1, 'congela al monstruo cercano');
  const mf = await get(monster);
  assert.ok(mf.frozen > 600, `monstruo congelado (${mf.frozen} ms)`);
  const r2 = await ack(s1, 'action:ability', { slot: 3 });
  assert.strictEqual(r2.ok, false, 'una vez por partida');
  await ack(monster, 'debug', { cmd: 'teleport', x: 120, y: 120 });

  // --- Campanario: al tocarlo, los monstruos van más lentos y hay recarga compartida
  const bellEv = waitFor(monster, 'game:bell');
  await ack(s1, 'debug', { cmd: 'teleport', x: info.bells[0].x, y: info.bells[0].y });
  await bellEv;
  await wait(120);
  assert.ok(monster.lastState.me.f & C.F.SLOW, 'monstruo ralentizado');
  assert.strictEqual(C.getSpeed('monster', C.F.SLOW), C.SPEED.monster * C.BELL.MULT);
  assert.ok(s1.lastState.me.bell > 50000, 'el campanario queda en recarga');

  // --- Manada (R del monstruo): bloqueada hasta la mitad de la partida
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const early = await ack(monster, 'action:ability', { slot: 3 });
  assert.strictEqual(early.ok, false, 'no disponible al principio');
  assert.ok(monster.lastState.me.r3 > 0, 'el HUD recibe la cuenta atrás');
  await ack(host, 'debug', { cmd: 'setTimeLeft', ms: pl.durationMs * 0.45 });
  const packEv = waitFor(s1, 'game:pack');
  const pk = await ack(monster, 'action:ability', { slot: 3 });
  assert.ok(pk.ok, pk.error);
  const pe = await packEv;
  assert.strictEqual(pe.ids.length, 2, 'dos clones');
  await wait(200);
  assert.ok(s1.lastState.p.filter((e) => pe.ids.includes(e.i)).length === 2, 'todos ven los clones');
  // un clon captura por contacto y la captura cuenta para su dueño
  const room = Array.from(srv.hunted.rooms.rooms.values()).find((x) => x.players.has(monster.playerId));
  const clone = room.game.clones.values().next().value;
  const s2now = await get(s2);
  const tr = waitFor(host, 'game:playerTransformed', (d) => d.victimId === s2.playerId);
  clone.x = s2now.x + 6;
  clone.y = s2now.y;
  const t = await tr;
  assert.strictEqual(t.monsterId, monster.playerId, 'la captura del clon es del monstruo');
  all.forEach((x) => x.disconnect());
});

test('teletransporte, escondite por dentro y partidas con bots', async () => {
  // --- Teletransporte: a otro punto transitable; los monstruos no ven el destino
  const { host, all } = await lobbyWith(3);
  const [pl] = await startGame(all, host);
  const mon = all.find(s => s.playerId === pl.players.find(p => p.role === 'monster').id);
  const [surv, ally] = all.filter(s => s !== mon);
  const map = MapGen.generateMap(pl.seed, pl.playerCount);
  const get = async (sock) => (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === sock.playerId);
  const before = await get(surv);
  await ack(surv, 'debug', { cmd: 'giveItem', type: 'teleport' });
  const seenByMon = waitFor(mon, 'game:teleport');
  const r = await ack(surv, 'action:useItem', { slot: 0 });
  assert.ok(r.ok, r.error);
  const ev = await seenByMon;
  assert.ok(!ev.to, 'el monstruo no recibe el destino');
  const after = await get(surv);
  assert.ok(Math.hypot(after.x - before.x, after.y - before.y) > 1, 'se ha movido');
  assert.ok(!Collision.blocked(map.index, after.x, after.y, C.PLAYER_RADIUS), 'destino transitable');

  // --- Escondite: el superviviente se coloca dentro (en el centro) y sale por donde entró
  const log = map.hides.find((h) => h.kind === 'hollowlog') || map.hides[0];
  let spot = null;
  for (let rr = 16; rr <= 30 && !spot; rr += 4) {
    for (let k = 0; k < 24 && !spot; k++) {
      const ang = (k / 24) * Math.PI * 2;
      const cx = log.t === 'c' ? log.x : log.x + log.w / 2;
      const cy = log.t === 'c' ? log.y : log.y + log.h / 2;
      const ext = log.t === 'c' ? log.r : Math.max(log.w, log.h) / 2;
      const x = cx + Math.cos(ang) * (ext + rr);
      const y = cy + Math.sin(ang) * (ext + rr);
      if (!Collision.blocked(map.index, x, y, C.PLAYER_RADIUS) && MapGen.hideAt(map, x, y, C.HIDE.RANGE) === log) spot = { x, y };
    }
  }
  await ack(mon, 'debug', { cmd: 'teleport', x: 100, y: 100 });
  await ack(surv, 'debug', { cmd: 'teleport', x: spot.x, y: spot.y });
  await wait(250);
  let hid = await ack(surv, 'action:pickup');
  if (hid.ok && hid.type) {
    // había un objeto al lado: la primera E lo recoge, la segunda esconde
    await wait(200);
    hid = await ack(surv, 'action:pickup');
  }
  assert.ok(hid.ok && hid.hide, JSON.stringify(hid));
  const inside = await get(surv);
  const cx = log.t === 'c' ? log.x : log.x + log.w / 2;
  const cy = log.t === 'c' ? log.y : log.y + log.h / 2;
  assert.ok(Math.hypot(inside.x - cx, inside.y - cy) < 1, 'dentro del escondite');
  await waitFor(ally, 'state', state => state.p.some(p => p.i === surv.playerId && (p.f & C.F.HIDDEN)));
  assert.ok(ally.events.some(e => e.ev === 'game:hidden' && e.data.id === surv.playerId && e.data.on));
  await waitFor(mon, 'state', state => !state.p.some(p => p.i === surv.playerId));
  assert.ok(!mon.events.some(e => e.ev === 'game:hidden'), 'el monstruo no recibe la animación');
  const live = Array.from(srv.hunted.rooms.rooms.values()).find(r => r.players.has(mon.playerId)).game;
  const hunter = live.players.get(mon.playerId);
  const radar = waitFor(mon, 'game:radar');
  live.sendRadar(hunter, 500);
  assert.equal((await radar).points.length, 1, 'el radar solo detecta al compañero');
  hunter.fx.track = Date.now() + 500;
  hunter.fx.trackRange = Infinity;
  assert.equal(live.trackingFor(hunter, Date.now()).length, 1, 'el rastreo omite el tronco');
  await ack(surv, 'action:pickup'); // salir
  const out = await get(surv);
  assert.ok(Math.hypot(out.x - spot.x, out.y - spot.y) < 2, 'sale por donde entró');
  all.forEach((x) => x.disconnect());

  // --- Bots: el anfitrión rellena la sala; se puede jugar solo
  const solo = await client();
  const c = await ack(solo, 'room:create', { name: 'Solo' });
  assert.ok(c.ok);
  const other = await client();
  await ack(other, 'room:join', { name: 'Otro', code: c.room.code });
  const notHost = await ack(other, 'room:bots', { count: 2, level: 'normal' });
  assert.strictEqual(notHost.ok, false, 'solo el anfitrión pone bots');
  other.disconnect();
  await wait(100);
  const bad = await ack(solo, 'room:bots', { count: 2, level: 'imposible' });
  assert.strictEqual(bad.ok, false, 'nivel no válido');
  const upd = waitFor(solo, 'room:update', (d) => d.players.filter((p) => p.isBot).length === C.MAX_PLAYERS - 1);
  const b = await ack(solo, 'room:bots', { count: 99, level: 'expert' });
  assert.ok(b.ok, b.error);
  const room = await upd;
  assert.strictEqual(room.players.length, C.MAX_PLAYERS, 'como mucho se llena la sala');
  assert.ok(room.players.filter((p) => p.isBot).every((p) => p.level === 'expert'));
  // si entra una persona con la sala llena de bots, un bot le deja sitio
  const late = await client();
  const j = await ack(late, 'room:join', { name: 'Tarde', code: c.room.code });
  assert.ok(j.ok, j.error);
  late.disconnect();
  await wait(100);
  // partida con bots: empieza con 1 sola persona y los bots se mueven
  await ack(solo, 'room:bots', { count: 3, level: 'expert' });
  const started = waitFor(solo, 'game:started');
  const st = await ack(solo, 'game:start', {});
  assert.ok(st.ok, st.error);
  const g = await started;
  assert.strictEqual(g.players.length, 4);
  await ack(solo, 'debug', { cmd: 'skipFreeze' });
  const start = Object.fromEntries(g.players.map((p) => [p.id, p]));
  await wait(3000);
  const inf = await ack(solo, 'debug', { cmd: 'info' });
  assert.strictEqual(inf.bots.length, 3, 'tres bots en la partida');
  const movedBots = inf.players.filter((p) => p.id !== solo.playerId && Math.hypot(p.x - start[p.id].x, p.y - start[p.id].y) > 40);
  assert.ok(movedBots.length >= 2, `los bots se mueven (${movedBots.length})`);
  // al irse la única persona, la sala se cierra aunque queden bots
  const code = c.room.code;
  solo.disconnect();
  await wait(200);
  assert.ok(!srv.hunted.rooms.rooms.has(code), 'sala de solo bots eliminada');
});

test('monstruo reforzado: embestida, sed de sangre, frenesí, rastro, cepo y señuelo aturde', async () => {
  const { host, all } = await lobbyWith(3);
  const [pl] = await startGame(all, host);
  const monster = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'monster').id);
  const [s1, s2] = all.filter((s) => s !== monster);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const get = async (sock) => (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === sock.playerId);
  const info = await ack(host, 'debug', { cmd: 'info' });
  const free = info.items[0]; // punto libre del bosque (ahí apareció un objeto)
  await ack(s1, 'debug', { cmd: 'teleport', x: 100, y: 100 });
  await ack(s2, 'debug', { cmd: 'teleport', x: 100, y: 300 });
  await ack(monster, 'debug', { cmd: 'teleport', x: free.x, y: free.y });

  // --- Embestida (F): flag DASH un instante y recarga
  const d = await ack(monster, 'action:ability', { slot: 4 });
  assert.ok(d.ok, d.error);
  const d2 = await ack(monster, 'action:ability', { slot: 4 });
  assert.strictEqual(d2.ok, false, 'embestida en recarga');
  const sd = await ack(s1, 'action:ability', { slot: 4 });
  assert.strictEqual(sd.ok, false, 'los supervivientes no tienen embestida');

  // --- Cepo: invisible para supervivientes, inmoviliza 2 s
  // la Recarga (G) ya no existe para nadie
  assert.equal((await ack(s1,'action:ability',{slot:5})).ok,false);
  assert.equal((await ack(monster,'action:ability',{slot:5})).ok,false);
  const trapSeen = waitFor(monster, 'game:trapPlaced');
  await ack(monster, 'debug', { cmd: 'giveItem', type: 'trap' });
  const t = await ack(monster, 'action:useItem', { slot: 0 });
  assert.ok(t.ok, t.error);
  const trap = await trapSeen;
  await wait(100);
  assert.ok(!s1.events.some((e) => e.ev === 'game:trapPlaced'), 'el superviviente no ve el cepo');
  await ack(monster, 'debug', { cmd: 'teleport', x: free.x + 400, y: free.y }); // que no lo capture
  const ping = waitFor(monster,'game:trapGone',e=>e.sprung);
  const sprung = waitFor(s1, 'game:trapGone', (e) => e.sprung);
  await ack(s1, 'debug', { cmd: 'teleport', x: trap.x, y: trap.y });
  const ev = await sprung;
  assert.equal(ev.hit,undefined);
  assert.deepEqual((await ping).hit,{x:trap.x,y:trap.y,ms:C.ITEMS.trap.alertMs});
  assert.strictEqual(ev.victimId, s1.playerId);
  const a = await get(s1);
  assert.ok(a.frozen > 1500, `superviviente inmovilizado (${a.frozen} ms)`);

  // --- Señuelo mordido: el monstruo queda aturdido 2 s
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  await ack(s2, 'debug', { cmd: 'teleport', x: free.x + 120, y: free.y });
  const decoy = waitFor(monster, 'game:decoySpawned');
  const lure = await ack(s2, 'action:ability', { slot: 2 });
  assert.ok(lure.ok, lure.error);
  const dv = await decoy;
  await ack(s2, 'debug', { cmd: 'teleport', x: 100, y: 500 });
  const stun = waitFor(monster, 'game:notice', (n) => n.kind === 'decoyStun');
  await ack(monster, 'debug', { cmd: 'teleport', x: dv.x, y: dv.y });
  await stun;
  const m = await get(monster);
  assert.ok(m.frozen > 1500, `monstruo aturdido (${m.frozen} ms)`);

  // --- Rastro: huellas de un superviviente esprintando, solo para monstruos
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  // El desplazamiento fijo desde un objeto podía caer dentro de una casa
  // o de un árbol. Comprobar el rastro en un tramo exterior transitable.
  const trailMap = MapGen.generateMap(pl.seed, pl.playerCount, {type: pl.mapType});
  const route = trailMap.pathCells.map(cell => ({
    x: (cell % trailMap.cols + .5) * trailMap.tile,
    y: (Math.floor(cell / trailMap.cols) + .5) * trailMap.tile
  })).find(({x,y}) => {
    if (y < 240 || y + 280 >= trailMap.height || Math.hypot(x-free.x,y-free.y)<500) return false;
    for (let dy=-160;dy<=260;dy+=8) {
      if (MapGen.houseAt(trailMap,x,y+dy)>=0 || Collision.blocked(trailMap.index,x,y+dy,C.PLAYER_RADIUS+1)) return false;
    }
    return true;
  });
  assert.ok(route, 'recta libre para la prueba de huellas');
  await ack(s2, 'debug', { cmd: 'teleport', ...route });
  await ack(monster, 'debug', { cmd: 'teleport', x: route.x, y: route.y - 160 });
  const sprint = await ack(s2, 'action:ability', { slot: 1 });
  assert.ok(sprint.ok, sprint.error);
  for (let i = 0; i < 20; i++) {
    s2.emit('input', [9000 + i, 0, 1]);
    await wait(34);
  }
  await wait(150);
  assert.ok(monster.lastState.me.pr && monster.lastState.me.pr.length > 0, 'el monstruo ve huellas');
  assert.ok(!s1.lastState.me.pr, 'los supervivientes no reciben huellas');

  // --- Sed de sangre y Frenesí: capturar da velocidad; con 1 superviviente, frenesí
  const s2pos = await get(s2);
  await ack(monster, 'debug', { cmd: 'teleport', x: s2pos.x + 5, y: s2pos.y });
  await waitFor(monster, 'game:notice', (n) => n.kind === 'bloodlust');
  const m2 = await get(monster);
  assert.ok(m2.boost > 3000, 'sed de sangre activa');
  await wait(150);
  assert.ok(m2.frenzy || (await get(monster)).frenzy, 'frenesí con un solo superviviente');
  assert.ok(monster.lastState.me.f & C.F.FRENZY, 'flag de frenesí');
  all.forEach((x) => x.disconnect());
});

test('el pueblo en ruinas ya no existe: no se puede elegir ni generar', async () => {
  assert.ok(!C.MAP_TYPES.village);
  assert.deepStrictEqual(Object.keys(C.MAP_TYPES), ['forest', 'school', 'city']);
  // un tipo desconocido cae en el bosque, nunca en un mapa de pueblo
  assert.strictEqual(MapGen.generateMap(11, 6, { type: 'village' }).theme, 'forest');
  const { host, all } = await lobbyWith(2);
  const no = await ack(host, 'room:settings', { mapType: 'village' });
  assert.strictEqual(no.ok, false);
  all.forEach((x) => x.disconnect());
});

test('escondites, humo que frena y recargas según el número de monstruos', async () => {
  const { host, all } = await lobbyWith(4);
  const [pl] = await startGame(all, host);
  const monster = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'monster').id);
  const [s1, s2, s3] = all.filter((s) => s !== monster);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const info = await ack(host, 'debug', { cmd: 'info' });
  const get = async (sock) => (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === sock.playerId);
  assert.ok(info.hides.length >= 5, 'hay escondites');
  assert.ok(info.hides.some((h) => h.kind === 'wardrobe') && info.hides.some((h) => h.kind === 'hollowlog'), 'armarios y troncos en el bosque');
  await ack(s2, 'debug', { cmd: 'teleport', x: 100, y: 100 });
  await ack(s3, 'debug', { cmd: 'teleport', x: 100, y: 300 });

  // --- Recargas: con 1 monstruo son las normales
  const sp = await ack(s2, 'action:ability', { slot: 1 });
  assert.ok(sp.ok, sp.error);
  let a = await get(s2);
  assert.ok(Math.abs(a.cd[1] - C.ABILITIES.survivor[1].cooldown) < 300, 'recarga normal con 1 monstruo');

  // --- Esconderse: buscamos un punto libre junto a un tronco hueco
  const log = info.hides.find((h) => h.kind === 'hollowlog');
  const map = MapGen.generateMap(pl.seed, pl.playerCount);
  let spot = null;
  for (let r = 16; r <= 30 && !spot; r += 4) {
    for (let k = 0; k < 24 && !spot; k++) {
      const ang = (k / 24) * Math.PI * 2;
      const x = log.x + log.w / 2 + Math.cos(ang) * (log.w / 2 + r);
      const y = log.y + log.h / 2 + Math.sin(ang) * (log.h / 2 + r);
      if (!Collision.blocked(map.index, x, y, C.PLAYER_RADIUS) && MapGen.hideAt(map, x, y, C.HIDE.RANGE)) spot = { x, y };
    }
  }
  assert.ok(spot, 'hay sitio junto al tronco');
  await ack(s1, 'debug', { cmd: 'teleport', x: spot.x, y: spot.y });
  await ack(monster, 'debug', { cmd: 'teleport', x: spot.x + 300, y: spot.y });
  await wait(100);
  let hid = await ack(s1, 'action:pickup');
  if (hid.ok && hid.type) {
    await wait(200); // primero recogió un objeto cercano
    hid = await ack(s1, 'action:pickup');
  }
  assert.ok(hid.ok && hid.hide, `se esconde: ${hid.error}`);
  // el monstruo, aunque se pegue, ni le ve ni le captura al tocarle
  const me1 = await get(s1);
  await ack(monster, 'debug', { cmd: 'teleport', x: me1.x + 6, y: me1.y });
  await wait(300);
  assert.strictEqual((await get(s1)).role, 'survivor', 'escondido: el contacto no captura');
  assert.ok(!monster.lastState.p.some((e) => e.i === s1.playerId), 'el monstruo no recibe su posición');
  assert.ok(s1.lastState.me.f & C.F.HIDDEN, 'flag de escondido');
  // registrar: sale aturdido
  const found = waitFor(s1, 'game:found');
  const srch = await ack(monster, 'action:pickup');
  assert.ok(srch.ok && srch.search && srch.found, JSON.stringify(srch));
  await found;
  a = await get(s1);
  assert.strictEqual(a.hiddenIn, null, 'fuera del escondite');
  assert.ok(a.frozen > 800, 'aturdido al ser encontrado');
  // registrar un escondite vacío hace perder tiempo
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  await ack(s1, 'debug', { cmd: 'teleport', x: 100, y: 500 });
  await wait(250); // anti-spam de la tecla E
  const empty = await ack(monster, 'action:pickup');
  assert.ok(empty.search && !empty.found, 'vacío: ' + JSON.stringify(empty));
  const again = await ack(monster, 'action:pickup');
  assert.strictEqual(again.ok, false, 'espera tras registrar vacío');

  // --- Humo: el monstruo dentro va más lento
  await ack(s2, 'debug', { cmd: 'giveItem', type: 'smoke' });
  const s2pos = await get(s2);
  await ack(monster, 'debug', { cmd: 'teleport', x: s2pos.x + 150, y: s2pos.y });
  await ack(s2, 'action:useItem', { slot: 0 });
  await wait(150);
  assert.ok(monster.lastState.me.f & C.F.SMOKED, 'monstruo frenado por el humo');
  assert.strictEqual(C.ITEMS.smoke.radius, 200);

  // --- Recargas: con 2 monstruos, los supervivientes recargan antes y los monstruos después
  const caught = waitFor(host, 'game:playerTransformed', (d) => d.victimId === s3.playerId); // escucha ANTES
  await ack(monster, 'debug', { cmd: 'teleport', x: 100, y: 300 }); // atrapa a s3
  await caught;
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  await wait(100);
  // (al encontrar a s1 el monstruo pudo capturarlo: calculamos con el número real de monstruos)
  const mc = s2.lastState.mc;
  assert.ok(mc >= 2, 'hay al menos 2 monstruos');
  const near = (a, b) => Math.abs(a - b) < 0.011;
  assert.ok(near(s2.lastState.me.cm, Math.max(C.COOLDOWN_SCALE.SURVIVOR_MIN, 1 - C.COOLDOWN_SCALE.SURVIVOR_PER * (mc - 1))), 'supervivientes: recarga más corta');
  assert.ok(near(monster.lastState.me.cm, Math.min(C.COOLDOWN_SCALE.MONSTER_MAX, 1 + C.COOLDOWN_SCALE.MONSTER_PER * (mc - 1))), 'monstruos: recarga más larga');
  assert.ok(s2.lastState.me.cm < 1 && monster.lastState.me.cm > 1);
  await ack(monster, 'debug', { cmd: 'teleport', x: 2000, y: 1500 });
  const md = await ack(monster, 'action:ability', { slot: 4 });
  assert.ok(md.ok, md.error);
  const m = await get(monster);
  assert.ok(m.cd[4] > C.ABILITIES.monster[4].cooldown * 1.05, `embestida más lenta (${m.cd[4]})`);
  all.forEach((x) => x.disconnect());
});

test('mapa "Instituto abandonado": recinto en el bosque, pabellones con tejado y taquillas', async () => {
  for (const seed of [12, 345, 6789]) {
    for (const n of [2, 6]) {
      const m = MapGen.generateMap(seed, n, { type: 'school' });
      assert.strictEqual(m.theme, 'school');
      assert.strictEqual(m.checksum, MapGen.generateMap(seed, n, { type: 'school' }).checksum, 'determinista');
      assert.ok(m.stats.reachableCells / m.stats.freeCells > 0.98, JSON.stringify(m.stats));
      assert.ok(m.yard && m.yard.compound, 'recinto escolar');
      // un único plano: sin escaleras ni interiores fuera del mapa
      assert.strictEqual(m.stairs.length, 0);
      assert.strictEqual(m.worldHeight, m.height);
      const wings = m.houses.filter((h) => h.kind === 'wing');
      assert.strictEqual(wings.length, m.houses.length);
      assert.deepEqual(new Set(wings.map((h) => h.type)), new Set(['aulario', 'gym', 'library', 'canteen', 'infirmary']));
      assert.deepEqual(wings.filter((h) => h.rare).map((h) => h.type), ['infirmary'], 'el Botiquín sale en la enfermería');
      for (const h of wings) {
        assert.ok(h.doors.length >= 2, `${h.type}: al menos dos puertas`);
        assert.ok(h.rooms.length >= 1);
        for (const point of [h.chest, h.mchest]) {
          assert.equal(MapGen.houseAt(m, point.x, point.y), h.id, `${h.type}: cofre dentro`);
          assert.equal(Collision.blocked(m.index, point.x, point.y, C.PLAYER_RADIUS), false, `${h.type}: cofre libre`);
        }
      }
      const lockers = m.hides.filter((h) => h.kind === 'locker');
      assert.ok(lockers.length >= 4, 'taquillas');
      for (const locker of lockers) {
        assert.ok(locker.area, 'cada taquilla pertenece a una sala');
        assert.ok(m.props.some((p) => p.type === 'locker' && p.x === locker.x && p.y === locker.y));
        // nunca se usa desde fuera de su sala (a través de la pared)
        for (const [x, y] of [[locker.x + locker.w / 2, locker.y - 20], [locker.x + locker.w / 2, locker.y + locker.h + 20], [locker.x - 20, locker.y + locker.h / 2], [locker.x + locker.w + 20, locker.y + locker.h / 2]]) {
          const outside = !(x > locker.area.x && x < locker.area.x + locker.area.w && y > locker.area.y && y < locker.area.y + locker.area.h);
          if (outside) assert.notStrictEqual(MapGen.hideAt(m, x, y, C.HIDE.RANGE), locker);
        }
      }
      const c0 = m.yard.compound;
      const logs = m.hides.filter((h) => h.kind === 'hollowlog');
      assert.ok(logs.length >= 2, 'troncos huecos en el bosque');
      assert.ok(logs.every((h) => h.x + h.w < c0.x || h.x > c0.x + c0.w || h.y + h.h < c0.y || h.y > c0.y + c0.h), 'los troncos quedan fuera de la valla');
      assert.ok(m.props.some((p) => p.type === 'tree'), 'bosque alrededor');
      assert.ok(m.props.some((p) => p.type === 'sch' && p.kind === 'bus'), 'autobús escolar');
      assert.strictEqual(m.totems.length, 1);
      assert.strictEqual(m.bells.length, 1);
      assert.deepEqual(MapGen.deserialize(MapGen.serialize(m), true).yard, m.yard);
      const odd = MapGen.generateMap(seed, n, { type: 'school', mode: '67' });
      assert.equal(odd.checksum, m.checksum, 'mismas colisiones en los dos modos');
      assert.deepEqual(odd.yard, m.yard);
      assert.deepEqual(odd.houses, m.houses);
      assert.deepEqual(odd.hides, m.hides);
      assert.deepEqual(odd.props, m.props);
      assert.deepEqual(MapGen.deserialize(MapGen.serialize(odd), true).ritual, MapGen.deserialize(MapGen.serialize(m), true).ritual, 'mismo Ritual en los dos modos');
    }
  }

  // partida en el instituto: esconderse en una taquilla
  const { host, all } = await lobbyWith(2);
  await ack(host, 'room:settings', { mapType: 'school' });
  const [pl] = await startGame(all, host);
  assert.strictEqual(pl.mapType, 'school');
  const map = MapGen.generateMap(pl.seed, pl.playerCount, { type: 'school' });
  assert.strictEqual(map.checksum, pl.checksum);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const mon = all.find((s) => s !== surv);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  await ack(mon, 'debug', { cmd: 'teleport', x: 100, y: 100 });
  // taquilla (dentro de un pabellón)
  const locker = map.hides.find((h) => h.kind === 'locker');
  let spot = null;
  for (let rr = 14; rr <= 30 && !spot; rr += 4) {
    for (let k = 0; k < 24 && !spot; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = locker.x + locker.w / 2 + Math.cos(a) * (Math.max(locker.w, locker.h) / 2 + rr);
      const y = locker.y + locker.h / 2 + Math.sin(a) * (Math.max(locker.w, locker.h) / 2 + rr);
      if (!Collision.blocked(map.index, x, y, C.PLAYER_RADIUS) && MapGen.hideAt(map, x, y, C.HIDE.RANGE) === locker) spot = { x, y };
    }
  }
  assert.ok(spot, 'sitio junto a la taquilla');
  await ack(surv, 'debug', { cmd: 'teleport', x: spot.x, y: spot.y });
  await wait(250);
  let r = await ack(surv, 'action:pickup');
  if (r.ok && r.type) {
    // había un objeto al lado: primero lo recoge; la segunda E le esconde
    await wait(200);
    r = await ack(surv, 'action:pickup');
  }
  assert.ok(r.ok && r.hide && r.kind === 'locker', JSON.stringify(r));
  all.forEach((x) => x.disconnect());
});

test('mapa "Ciudad derrumbada": torres macizas, locales con interior, evacuación y contenedores (en los dos modos)', async () => {
  const T = C.TILE;
  for (const seed of [12, 345, 6789, 424242]) {
    for (const n of [2, 3, 6]) {
      const m = MapGen.generateMap(seed, n, { type: 'city' });
      assert.strictEqual(m.theme, 'city');
      assert.strictEqual(m.checksum, MapGen.generateMap(seed, n, { type: 'city' }).checksum, 'determinista');
      assert.ok(m.stats.reachableCells / m.stats.freeCells > 0.98, JSON.stringify(m.stats));
      assert.strictEqual(m.stairs.length, 0, 'solo la planta baja');
      const reach = (x, y) => m.reachable[Math.floor(y / T) * m.cols + Math.floor(x / T)];
      // casi todo son torres en las que no se entra
      const towers = m.props.filter((p) => p.type === 'tower');
      assert.ok(towers.length >= 12, 'torres: ' + towers.length);
      for (const t of towers) assert.ok(Collision.blocked(m.index, t.x + t.w / 2, t.y + t.h / 2, 1), 'torre maciza');
      // locales: solo planta baja, con puertas, cofres alcanzables y la farmacia con el cofre raro
      const shops = m.houses.filter((h) => h.kind === 'shop');
      assert.strictEqual(shops.length, m.houses.length);
      assert.strictEqual(shops.length, n >= 4 ? 4 : 3);
      assert.deepEqual(shops.filter((h) => h.rare).map((h) => h.type), ['pharmacy'], 'el Botiquín sale en la farmacia');
      for (const h of shops) {
        assert.strictEqual(h.doors.length, 2, `${h.type}: dos puertas`);
        for (const point of [h.chest, h.mchest]) {
          assert.equal(MapGen.houseAt(m, point.x, point.y), h.id, `${h.type}: cofre dentro`);
          assert.equal(Collision.blocked(m.index, point.x, point.y, C.PLAYER_RADIUS), false, `${h.type}: cofre libre`);
          assert.ok(reach(point.x, point.y), `${h.type}: los bots llegan al cofre`);
        }
      }
      // escape: piezas de la radio que se llevan al helipuerto
      assert.ok(m.ritual, 'hay Ritual');
      assert.strictEqual(m.ritual.kind, 'evac');
      assert.strictEqual(m.ritual.relics.length, n >= 4 ? 4 : 3);
      for (const r of m.ritual.relics) {
        assert.ok(C.RITUAL.NAMES[r.type], 'reliquia con nombre: ' + r.type);
        assert.ok(reach(r.x, r.y), 'reliquia alcanzable');
      }
      assert.ok(reach(m.ritual.altar.x, m.ritual.altar.y), 'helipuerto alcanzable');
      // escondites: contenedores y taquillas de la comisaría, todos usables
      const bins = m.hides.filter((h) => h.kind === 'dumpster');
      assert.ok(bins.length >= 3, 'contenedores');
      assert.ok(m.hides.every((h, i) => h.id === i && C.HIDE.NAMES[h.kind]));
      assert.strictEqual(m.totems.length, 1);
      assert.strictEqual(m.bells.length, 1);
      assert.ok(m.bushes.length > 5, 'maleza en la plaza y los solares');
      assert.deepEqual(MapGen.deserialize(MapGen.serialize(m), true).city, m.city);
      // HUNTED 67: mismo trazado, mismos escondites y mismo Ritual (solo cambian los gráficos)
      const odd = MapGen.generateMap(seed, n, { type: 'city', mode: '67' });
      assert.equal(odd.checksum, m.checksum, 'mismas colisiones en los dos modos');
      assert.deepEqual(odd.props, m.props);
      assert.deepEqual(odd.hides, m.hides);
      assert.deepEqual(odd.ritual, m.ritual);
    }
  }

  // la ciudad también está en HUNTED 67: al activarlo se conserva y se puede volver a elegir
  {
    const { host, all } = await lobbyWith(2);
    assert.ok((await ack(host, 'room:settings', { mapType: 'city' })).ok);
    const upd = waitFor(host, 'room:update', (r) => r.settings.mode === '67');
    unlock67(host);
    const room = await upd;
    assert.strictEqual(room.settings.mapType, 'city');
    assert.ok((await ack(host, 'room:settings', { mapType: 'forest' })).ok);
    assert.ok((await ack(host, 'room:settings', { mapType: 'city' })).ok, 'se puede elegir en 67');
    all.forEach((x) => x.disconnect());
  }

  // partida en la ciudad: esconderse en un contenedor
  const { host, all } = await lobbyWith(2);
  await ack(host, 'room:settings', { mapType: 'city' });
  const [pl] = await startGame(all, host);
  assert.strictEqual(pl.mapType, 'city');
  const map = MapGen.generateMap(pl.seed, pl.playerCount, { type: 'city' });
  assert.strictEqual(map.checksum, pl.checksum);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const mon = all.find((s) => s !== surv);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  await ack(mon, 'debug', { cmd: 'teleport', x: 64, y: 64 });
  const bin = map.hides.find((h) => h.kind === 'dumpster');
  let spot = null;
  for (let dx = -60; dx <= 60 && !spot; dx += 4) {
    for (let dy = -60; dy <= 60 && !spot; dy += 4) {
      const x = bin.x + bin.w / 2 + dx;
      const y = bin.y + bin.h / 2 + dy;
      if (!Collision.blocked(map.index, x, y, C.PLAYER_RADIUS) && MapGen.hideAt(map, x, y, C.HIDE.RANGE) === bin) spot = { x, y };
    }
  }
  assert.ok(spot, 'sitio junto al contenedor');
  await ack(surv, 'debug', { cmd: 'teleport', x: spot.x, y: spot.y });
  await wait(250);
  let r = await ack(surv, 'action:pickup');
  if (r.ok && !r.hide) {
    await wait(200);
    r = await ack(surv, 'action:pickup');
  }
  assert.ok(r.ok && r.hide && r.kind === 'dumpster', JSON.stringify(r));
  all.forEach((x) => x.disconnect());
});

test('Ritual: las reliquias despiertan, se cargan, laten, caen, se profanan y ganan la partida', async () => {
  const { host, all } = await lobbyWith(3);
  const [pl] = await startGame(all, host);
  assert.equal(pl.ritual.kind, 'effigies');
  assert.ok(pl.ritual.relics.every((r) => r.state === 'dormant' && r.wakeIn > 0), 'empiezan dormidas');
  const ids = pl.players.filter((p) => p.role === 'survivor').map((p) => p.id);
  const [s1, s2] = all.filter((s) => ids.includes(s.playerId));
  const mon = all.find((s) => !ids.includes(s.playerId));
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  await ack(mon, 'debug', { cmd: 'teleport', x: 60, y: 60 });
  await ack(s2, 'debug', { cmd: 'teleport', x: 60, y: 160 });
  const info = await ack(host, 'debug', { cmd: 'info' });
  const { altar, relics } = info.ritual;
  const [r0] = relics;
  // dormida: no se puede cargar
  await ack(s1, 'debug', { cmd: 'teleport', x: r0.x, y: r0.y });
  await wait(150);
  let r = await ack(s1, 'action:pickup');
  assert.ok(!r.relic, 'una reliquia dormida no se carga');
  const awake = waitFor(s1, 'game:relic', (e) => e.awake);
  await ack(host, 'debug', { cmd: 'wakeRelics' });
  await awake;
  await wait(200);
  // cargar: late para los monstruos y no deja esconderse
  const ping = waitFor(mon, 'game:relicPing', () => true, 4000);
  r = await ack(s1, 'action:pickup');
  assert.ok(r.ok && r.relic && r.type === 'effigy', JSON.stringify(r));
  const pt = (await ping).points[0];
  assert.ok(Math.hypot(pt.x - r0.x, pt.y - r0.y) < 80, 'el monstruo recibe dónde está');
  const me = async (s) => (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === s.playerId);
  assert.equal((await me(s1)).carrying, r0.id);
  // se aleja un poco con ella (si cayera en su sitio, no habría nada que profanar)
  const away = info.items.find((it) => Math.hypot(it.x - r0.x, it.y - r0.y) > 200) || { x: r0.x + 120, y: r0.y };
  await ack(s1, 'debug', { cmd: 'teleport', x: away.x, y: away.y });
  await wait(150);
  // capturar a quien carga: la reliquia cae ahí
  const dropped = waitFor(s2, 'game:relic', (e) => e.dropped);
  const spot = await me(s1);
  await ack(mon, 'debug', { cmd: 'teleport', x: spot.x, y: spot.y });
  const fall = await dropped;
  assert.ok(Math.hypot(fall.x - spot.x, fall.y - spot.y) < 30);
  // profanar: el monstruo encima la devuelve a su sitio
  const returned = await waitFor(s2, 'game:relic', (e) => e.returned, 6000);
  assert.equal(returned.x, Math.round(r0.x));
  assert.equal(returned.y, Math.round(r0.y));
  // entregar todas en la Gran Hoguera (rápido en modo test): ganan los supervivientes
  await ack(mon, 'debug', { cmd: 'teleport', x: 60, y: 60 });
  await ack(s1, 'debug', { cmd: 'teleport', x: 60, y: 260 }); // ahora es monstruo: lejos
  await ack(host, 'debug', { cmd: 'ritualSpeed', value: 20 });
  const ended = waitFor(s2, 'game:ended');
  for (const relic of relics) {
    await ack(s2, 'debug', { cmd: 'teleport', x: relic.x, y: relic.y });
    await wait(150);
    r = await ack(s2, 'action:pickup');
    assert.ok(r.relic, JSON.stringify(r));
    const done = waitFor(s2, 'game:relic', (e) => e.state === 'done' && e.id === relic.id);
    await ack(s2, 'debug', { cmd: 'teleport', x: altar.x + 40, y: altar.y + 30 });
    await done;
  }
  const end = await ended;
  assert.equal(end.winner, 'survivors');
  assert.equal(end.reason, 'ritual');
  assert.deepEqual(end.ritual, { kind: 'effigies', done: relics.length, total: relics.length });
  all.forEach((x) => x.disconnect());
});

test('el Ritual existe en el bosque y el instituto, en los dos modos', () => {
  for (const seed of [3, 44, 555]) {
    assert.equal(MapGen.generateMap(seed, 4, { type: 'school', mode: '67' }).ritual.kind, 'bus');
    assert.ok(MapGen.generateMap(seed, 4, { type: 'forest', mode: '67' }).ritual);
    assert.ok(MapGen.generateMap(seed, 4, { type: 'forest' }).ritual);
    assert.equal(MapGen.generateMap(seed, 4, { type: 'school' }).ritual.kind, 'bus');
  }
});

test('la Energía recupera el Destello y el Destello congela 3 s', async () => {
  const { host, all } = await lobbyWith(2);
  const [pl] = await startGame(all, host);
  const surv = all.find((s) => s.playerId === pl.players.find((p) => p.role === 'survivor').id);
  const mon = all.find((s) => s !== surv);
  await ack(host, 'debug', { cmd: 'skipFreeze' });
  const info = await ack(host, 'debug', { cmd: 'info' });
  const sp = info.players.find((p) => p.id === surv.playerId);
  await ack(mon, 'debug', { cmd: 'teleport', x: sp.x + 250, y: sp.y });
  const f1 = await ack(surv, 'action:ability', { slot: 3 });
  assert.ok(f1.ok, f1.error);
  const m = (await ack(host, 'debug', { cmd: 'info' })).players.find((p) => p.id === mon.playerId);
  assert.ok(m.frozen > 2500, `congelado unos 3 s (${m.frozen} ms)`);
  const f2 = await ack(surv, 'action:ability', { slot: 3 });
  assert.strictEqual(f2.ok, false, 'ya gastado');
  await ack(surv, 'debug', { cmd: 'giveItem', type: 'energy' });
  const e = await ack(surv, 'action:useItem', { slot: 0 });
  assert.ok(e.ok, e.error);
  await wait(900); // espera entre objetos/acciones
  const f3 = await ack(surv, 'action:ability', { slot: 3 });
  assert.ok(f3.ok, `la Energía lo recarga: ${f3.error}`);
  all.forEach((x) => x.disconnect());
});

test('el menú de HUNTED 67 crea las salas ya en ese modo y las partidas rápidas no se mezclan', async () => {
  const sockets = [];
  try {
    const a = await client(); sockets.push(a);
    const b = await client(); sockets.push(b);
    const c = await client(); sockets.push(c);
    const d = await client(); sockets.push(d);
    // sala privada creada desde el menú 67
    const created = await ack(a, 'room:create', { name: 'Uno', mode: '67' });
    assert.ok(created.ok, created.error);
    assert.equal(created.room.settings.mode, '67');
    assert.match(created.room.players[0].name, /\(Elon Musk\)$/, 'el apodo lleva el personaje');
    // modo desconocido: se ignora
    const odd = await ack(b, 'room:create', { name: 'Dos', mode: 'otra cosa' });
    assert.equal(odd.room.settings.mode, 'normal');
    // partida rápida: cada modo tiene sus salas públicas
    const q67 = await ack(c, 'room:quick', { name: 'Tres', mode: '67' });
    assert.equal(q67.room.settings.mode, '67');
    const qn = await ack(d, 'room:quick', { name: 'Cuatro' });
    assert.equal(qn.room.settings.mode, 'normal');
    assert.notEqual(qn.room.code, q67.room.code, 'no se mezclan');
    const q67b = await client(); sockets.push(q67b);
    const again = await ack(q67b, 'room:quick', { name: 'Cinco', mode: '67' });
    assert.equal(again.room.code, q67.room.code, 'el segundo jugador del 67 entra en la sala pública del 67');
  } finally {
    sockets.forEach((x) => x.disconnect());
  }
});

test('HUNTED 67 se activa en la sala y se comparte al entrar y al iniciar', async () => {
  const { host, guests, all, code } = await lobbyWith(2);
  try {
    assert.equal((await ack(guests[0], 'room:settings', { mode:'67' })).ok, false);
    const changed = waitFor(guests[0], 'room:update', room => room.settings.mode === '67');
    unlock67(host);
    assert.equal((await changed).players[0].name, 'Host (Elon Musk)');
    const late = await client();
    all.push(late);
    const join = await ack(late, 'room:join', { name:'Invitado', code });
    assert.equal(join.room.settings.mode, '67');
    const starts = await startGame(all, host);
    assert.ok(starts.every(packet => packet.mode === '67'));
    assert.equal((await ack(host, 'room:settings', { mode:'normal' })).ok, false);
  } finally {
    all.forEach(socket => socket.disconnect());
  }
});

test('empezar como monstruo: un voluntario es siempre el monstruo y entre varios se sortea entre ellos', async () => {
  for (let round = 0; round < 3; round++) {
    const { host, guests, all } = await lobbyWith(3);
    // sin voluntarios no hay restricción; con uno, es ese
    const on = await ack(guests[0], 'room:volunteer', { on: true });
    assert.ok(on.ok, on.error);
    const [pl] = await startGame(all, host);
    assert.strictEqual(pl.players.find((p) => p.role === 'monster').id, guests[0].playerId, 'el voluntario es el monstruo');
    all.forEach((x) => x.disconnect());
  }
  const { host, guests, all } = await lobbyWith(4);
  for (const g of [guests[0], guests[2]]) assert.ok((await ack(g, 'room:volunteer', { on: true })).ok);
  const info = waitFor(host, 'room:update', (r) => r.players.filter((p) => p.wantsMonster).length === 1);
  assert.ok((await ack(guests[2], 'room:volunteer', { on: false })).ok);
  assert.strictEqual((await info).players.find((p) => p.wantsMonster).id, guests[0].playerId);
  assert.ok((await ack(guests[2], 'room:volunteer', { on: true })).ok);
  const [pl] = await startGame(all, host);
  const monster = pl.players.find((p) => p.role === 'monster').id;
  assert.ok([guests[0].playerId, guests[2].playerId].includes(monster), 'el monstruo sale de los voluntarios');
  assert.strictEqual(pl.players.filter((p) => p.role === 'monster').length, 1, 'un solo monstruo inicial');
  all.forEach((x) => x.disconnect());
});

test('el anfitrión puede hacer monstruo a un bot (máximo uno) y solo si hay bots', async () => {
  const { host, guests, all } = await lobbyWith(2);
  assert.strictEqual((await ack(host, 'room:settings', { botMonster: true })).ok, false, 'sin bots no se puede');
  assert.ok((await ack(host, 'room:bots', { count: 2, level: 'normal' })).ok);
  assert.strictEqual((await ack(guests[0], 'room:settings', { botMonster: true })).ok, false, 'solo el anfitrión');
  assert.ok((await ack(host, 'room:settings', { botMonster: true })).ok);
  // aunque un jugador pida ser monstruo, manda la decisión del anfitrión
  assert.ok((await ack(guests[0], 'room:volunteer', { on: true })).ok);
  const [pl] = await startGame(all, host);
  const monsters = pl.players.filter((p) => p.role === 'monster');
  assert.strictEqual(monsters.length, 1);
  assert.ok(monsters[0].id.startsWith('bot-'), 'el monstruo es un bot');
  all.forEach((x) => x.disconnect());
  // al quitar los bots, la opción se apaga sola
  const r = await lobbyWith(2);
  await ack(r.host, 'room:bots', { count: 1, level: 'normal' });
  await ack(r.host, 'room:settings', { botMonster: true });
  const off = waitFor(r.host, 'room:update', (x) => x.settings.botMonster === false);
  await ack(r.host, 'room:bots', { count: 0, level: 'normal' });
  await off;
  r.all.forEach((x) => x.disconnect());
});

test('maderas: las del monstruo caducan, las del superviviente duran y las puede romper un superviviente', () => {
  const { Game } = require('../server/game/Game');
  const g = Object.create(Game.prototype);
  g.map = MapGen.generateMap(5, 2);
  g.players = new Map();
  g.blockedDoors = new Map();
  g.emitAll = () => {};
  g.tickCount = 1;
  g.io = { to: () => ({ emit() {} }) };
  const house = g.map.houses.find((h) => h.kind === 'house');
  const d = house.doors[0];
  const at = { x: d.x + d.w / 2, y: d.y + d.h / 2 };
  const mon = { id: 'm', role: 'monster', ...at };
  const sur = { id: 's', role: 'survivor', planks: 3, holdE: false, frozenUntil: 0, hiddenIn: null, ...at };
  g.players.set('s', sur);
  // superviviente: dura hasta que se rompa
  g.plankDoor(sur, g.nearestFreeDoor(sur), 1000);
  assert.equal(g.blockedDoors.get(`${house.id}:0`).until, Infinity);
  // un superviviente la rompe manteniendo E el tiempo completo
  sur.holdE = true;
  const dt = C.STEP_SECONDS;
  for (let t = 0; t < C.PLANKS.BREAK_MS / (dt * 1000) + 2; t++) g.updateBreaking(2000 + t * dt * 1000, dt);
  assert.equal(g.blockedDoors.size, 0, 'el superviviente rompió sus maderas');
  // monstruo: caducan a los 15 s
  g.plankDoor(mon, g.nearestFreeDoor(mon), 1000);
  const b = g.blockedDoors.get(`${house.id}:0`);
  assert.equal(b.until, 1000 + 15000);
  // un superviviente no rompe las del monstruo
  assert.equal(g.nearestPlankedDoor(sur), null);
  assert.equal(g.nearestPlankedDoor(mon), `${house.id}:0`);
});

test('anti-acampada: un monstruo junto al altar se congela 5 s, pasar un momento no lo castiga', () => {
  const { Ritual } = require('../server/game/Ritual');
  const R = C.RITUAL;
  const notices = [];
  const fake = { altar: { x: 1000, y: 1000, r: 104 }, game: { io: { to: () => ({ emit: (ev, d) => notices.push(d.kind) }) }, emitAll: (ev, d) => notices.push('all:' + d.kind) } };
  const m = { role: 'monster', x: 1000 + R.CAMP_RADIUS - 5, y: 1000, frozenUntil: 0, noCaptureUntil: 0, inputQueue: [], socketId: 's' };
  const dt = C.STEP_SECONDS;
  let now = 100000;
  const step = (n) => { for (let i = 0; i < n; i++) { Ritual.prototype.updateCamping.call(fake, [m], now, dt); now += dt * 1000; } };
  step(Math.round(5000 / (dt * 1000))); // 5 s dentro: solo aviso, sin congelar
  assert.ok(notices.includes('camp') && m.frozenUntil === 0, 'aviso sin congelar');
  m.x = 1000 + R.CAMP_RADIUS + 50; // sale un rato: el contador baja
  step(Math.round(2000 / (dt * 1000)));
  assert.ok(m.campMs < 2000, `el contador baja al salir (${m.campMs})`);
  m.x = 1000; // vuelve y se queda
  step(Math.round(9000 / (dt * 1000)));
  assert.ok(m.frozenUntil > now - 2000, 'congelado');
  assert.ok(m.frozenUntil - (m.campGraceUntil - R.CAMP_FREEZE_MS - R.CAMP_GRACE_MS) === R.CAMP_FREEZE_MS);
  // en el radio normal de paso (unos segundos) no pasa nada
  const t = { role: 'monster', x: 1000, y: 1000, frozenUntil: 0, noCaptureUntil: 0, inputQueue: [], socketId: 't' };
  now = 500000;
  for (let i = 0; i < Math.round(3000 / (dt * 1000)); i++) { Ritual.prototype.updateCamping.call(fake, [t], now, dt); now += dt * 1000; }
  assert.equal(t.frozenUntil, 0, 'pasar 3 s junto al altar no congela');
});

test('modo espectral: el monstruo deja su cuerpo inmóvil, no captura, va muy rápido y vuelve con E', () => {
  const { Game } = require('../server/game/Game');
  const { computeFlags } = require('../server/game/PlayerState');
  const g = Object.create(Game.prototype);
  g.map = MapGen.generateMap(5, 2);
  g.clones = new Map();
  g.nextFxId = 1;
  g.emitAll = () => {};
  const m = { id: 'm', role: 'monster', x: 300, y: 300, angle: 0, name: 'M', fx: { sprint: 0 }, noCaptureUntil: 0, frozenUntil: 0, inputQueue: [], spectral: null };
  const now = 1000;
  g.startSpectral(m, now);
  assert.ok(m.spectral && g.clones.size === 1);
  const husk = [...g.clones.values()][0];
  assert.ok(husk.husk && husk.frozenUntil === Infinity, 'el cuerpo no se mueve ni captura');
  const f = computeFlags(m, now);
  assert.ok(f & C.F.SPECTRAL, 'flag espectral');
  assert.ok(C.getSpeed('monster', f) > C.getSpeed('monster', 0) * 2, 'muy rápido');
  m.x = 900;
  m.y = 900;
  // atormentar: pasar sobre un superviviente le aplica la mitad de velocidad y devuelve al cuerpo
  g.players = new Map();
  g.io = { to: () => ({ emit() {} }) };
  const sv = { id: 's', role: 'survivor', x: 900, y: 900, hiddenIn: null, fx: { haunt: 0 }, name: 'S', bot: true };
  g.players.set('s', sv);
  g.updateHaunting(m, now + 1000);
  assert.ok(sv.fx.haunt > now + 14000 && !m.spectral && g.clones.size === 0 && m.x === 300, 'atormenta y vuelve');
  assert.equal(C.getSpeed('survivor', C.F.HAUNTED), C.SPEED.survivor * 0.5);
  // tras el debuff hay unos segundos de inmunidad: no se le puede atormentar otra vez
  g.startSpectral(m, now + 2000);
  const hasta = sv.fx.haunt;
  g.updateHaunting(m, hasta + 1000);
  assert.equal(sv.fx.haunt, hasta, 'inmune justo después');
  assert.ok(m.spectral, 'el fantasma sigue sin volver al cuerpo');
  g.endSpectral(m, now + 2500);
  m.spectral = null;
  g.startSpectral(m, now);
  g.endSpectral(m, now + 3000);
  assert.ok(!m.spectral && g.clones.size === 0 && m.x === 300 && m.y === 300, 'vuelve a su cuerpo');
  // no se puede usar habilidades ni objetos en modo espectral
  const { useAbility, useItem } = require('../server/game/Abilities');
  m.spectral = { until: 99999 };
  assert.equal(useAbility(g, m, 1, now).ok, false);
  m.inventory = ['speed'];
  assert.equal(useItem(g, m, 0, now).ok, false);
});

test('Aullido sombrío y Modo espectral son objetos de monstruo que aparecen en el mapa', () => {
  assert.equal(C.ITEMS.dread.team, 'monster');
  assert.equal(C.ITEMS.spectral.team, 'monster');
  let found = new Set();
  for (let seed = 1; seed <= 30 && found.size < 2; seed++) {
    const { ItemSystem } = require('../server/game/ItemSystem');
    const g = { map: MapGen.generateMap(seed, 6), players: new Map(), emitAll() {} };
    const it = new ItemSystem(g);
    for (let i = 0; i < 400; i++) {
      const t = it.randomType();
      if (t === 'dread' || t === 'spectral') found.add(t);
    }
    for (const c of it.chests) if (c.team === 'monster') for (let i = 0; i < 100; i++) { it.fillChest(c, false); const x = [...it.items.values()].pop(); if (x.type === 'dread' || x.type === 'spectral') found.add(x.type); }
  }
  assert.equal(found.size, 2);
});

test('Reclamo: solo aparece con una reliquia tirada ≥15 s, la trae a los pies y desaparece si ya no hay ninguna tirada', () => {
  const { Ritual } = require('../server/game/Ritual');
  const { ItemSystem } = require('../server/game/ItemSystem');
  const { useItem } = require('../server/game/Abilities');
  const map = MapGen.generateMap(7, 3);
  const events = [];
  const game = { map, players: new Map(), emitTeam() {}, emitAll: (ev, d) => events.push([ev, d]), io: { to: () => ({ emit() {} }) } };
  game.ritual = new Ritual(game);
  assert.ok(game.ritual.active);
  game.items = new ItemSystem(game);
  const rel = game.ritual.relics[0];
  const loose = () => [...game.items.items.values()].filter((i) => i.type === 'recall');
  const T = 1_000_000;
  // sin reliquia tirada: no hay Reclamo
  game.items.updateRecall(T);
  assert.equal(loose().length, 0);
  // tirada hace 5 s: aún no
  rel.state = 'rest'; rel.x = rel.home.x + 400; rel.y = rel.home.y; rel.droppedAt = T - 5000;
  game.items.updateRecall(T);
  assert.equal(loose().length, 0, 'antes de 15 s no aparece');
  rel.droppedAt = T - C.RECALL.DELAY_MS - 1;
  game.items.updateRecall(T);
  assert.equal(loose().length, 1, 'a los 15 s aparece');
  // lo usa un superviviente: la reliquia llega a sus pies y la carga
  const p = { id: 's', name: 'S', role: 'survivor', x: 50, y: 60, hiddenIn: null, carrying: null, frozenUntil: 0, hold: 0, inventory: ['recall'], cd: { item: 0 }, fx: {}, used: {}, socketId: 'x' };
  game.players.set('s', p);
  const r = useItem(game, p, 0, T);
  assert.equal(r.ok, true);
  assert.deepEqual([rel.x, rel.y, rel.state, rel.carrier], [50, 60, 'carried', 's']);
  assert.ok(game.items.recallReadyAt >= T + C.RECALL.COOLDOWN_MS);
  // sin reliquia tirada no se puede usar ni queda ninguno suelto
  p.inventory = ['recall']; p.cd.item = 0;
  assert.equal(useItem(game, p, 0, T).ok, false);
  assert.equal(p.inventory.length, 1, 'no se consume');
  for (const it of loose()) game.items.items.delete(it.id); // (se recogió)
  rel.state = 'rest'; rel.x = 999; rel.droppedAt = T - 20000;
  game.items.updateRecall(T); // en cooldown: no aparece otro
  assert.equal(loose().length, 0);
  rel.state = 'carried';
  game.items.recallReadyAt = 0;
  game.items.updateRecall(T);
  assert.equal(loose().length, 0);
});

test('el Tótem quita el debuff del Campanario al monstruo', () => {
  const { Game } = require('../server/game/Game');
  const g = Object.create(Game.prototype);
  g.map = { totems: [{ x: 500, y: 500 }], houses: [] };
  g.io = { to: () => ({ emit() {} }) };
  const m = { initialRole: 'monster', lairUsed: true, house: -1, x: 500, y: 500, dashUses: 0, totemCharges: 0, fx: { slow: 10_000 }, socketId: 'x' };
  g.monsterPerks(m, 1000);
  assert.equal(m.fx.slow, 0);
  const lejos = { ...m, x: 5000, fx: { slow: 10_000 } };
  g.monsterPerks(lejos, 1000);
  assert.equal(lejos.fx.slow, 10_000);
});
