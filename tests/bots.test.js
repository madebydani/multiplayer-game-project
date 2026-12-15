const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../shared/constants');
const { Game } = require('../server/game/Game');

// El nivel Experto conserva una ventaja sobre Normal en todos los parámetros.
test('dificultades de bots: equilibrio y jerarquía', () => {
  const { easy, normal, expert } = C.BOT_LEVELS;
  assert.ok(easy.thinkMs > normal.thinkMs);
  assert.ok(easy.sight < normal.sight);
  assert.ok(easy.fear < normal.fear);
  assert.ok(easy.skill < normal.skill);
  assert.ok(easy.jitter > normal.jitter);
  assert.ok(easy.hesitate > normal.hesitate);
  assert.ok(easy.memoryMs < 5000);
  assert.ok(expert.thinkMs < normal.thinkMs);
  assert.ok(expert.sight > normal.sight);
  assert.ok(expert.fear > normal.fear);
  assert.ok(expert.skill > normal.skill);
  assert.ok(expert.jitter < normal.jitter);
  assert.ok(expert.hesitate < normal.hesitate);
  for (const cfg of [easy, normal, expert]) {
    assert.ok(cfg.skill > 0 && cfg.skill < 1);
    assert.ok(cfg.hesitate >= 0 && cfg.hesitate < 1);
  }
});

// Simulación real de Game.tick sin conexiones de red ni dependencias externas.
for (const mapType of Object.keys(C.MAP_TYPES)) {
  for (const level of ['easy', 'normal', 'expert']) {
    test(`bots ${level}: se mueven en ${mapType}`, (t) => {
      let now = 100000;
      t.mock.method(Date, 'now', () => now);
      const game = new Game({ room: { code: 'TEST', channel: 'test' }, io: { to: () => ({ emit() {} }) }, durationMs: 300000, seed: 12345, mapType });
      try {
        game.start(Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: i, isBot: i > 0, level })));
        clearInterval(game.interval);
        const bots = [...game.players.values()].filter(p => p.isBot);
        assert.equal(bots.length, 3);
        const initial = bots.map(p => ({ x: p.x, y: p.y }));
        for (const p of bots) assert.equal(p.bot.cfg, C.BOT_LEVELS[level]);
        for (let i = 0; i < 240 && !game.ended; i++) {
          now += 1000 / C.TICK_RATE;
          game.tick();
        }
        assert.ok(bots.filter((p, i) => Math.hypot(p.x - initial[i].x, p.y - initial[i].y) > 40).length >= 2);
        for (const p of bots) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
      } finally {
        game.destroy();
      }
    });
  }
}

// La sala acepta Fácil, lo publica y lo aplica a la partida.
test('la sala permite elegir Fácil y conserva Normal y Experto', () => {
  const { Room } = require('../server/rooms/Room');
  const room = new Room({code:'TEST', io:{to:()=>({emit(){}})}});
  try {
    room.addPlayer({id:'sock',join(){}},'host','Host');
    assert.equal(room.settings.botLevel,'normal');
    assert.ok(room.setBots('host',2,'easy').ok);
    assert.equal(room.publicInfo().settings.botLevel,'easy');
    assert.ok(room.bots.every(p=>p.level==='easy'));
    assert.ok(room.setBots('otro',1,'expert').error);
    assert.ok(room.setBots('host',1,'invalid').error);
    assert.ok(room.setBots('host',1,'constructor').error);
    assert.ok(room.startGame('host').ok);
    assert.ok([...room.game.players.values()].filter(p=>p.isBot).every(p=>p.bot.cfg===C.BOT_LEVELS.easy));
  } finally { room.destroy(); }
});

// Bots Normal y Experto rompen maderas; el monstruo bot va a por las de los supervivientes.
function botGame(t, level, roles) {
  let clock = { now: 100000 };
  t.mock.method(Date, 'now', () => clock.now);
  const game = new Game({ room: { code: 'TEST', channel: 'test' }, io: { to: () => ({ emit() {} }) }, durationMs: 300000, seed: 777, mapType: 'forest', monsterId: 'p' + roles.monster });
  game.start(Array.from({ length: roles.n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: i, isBot: !roles.human.includes(i), level })));
  clearInterval(game.interval);
  const run = (ms) => { for (let i = 0; i < ms / (1000 / C.TICK_RATE) && !game.ended; i++) { clock.now += 1000 / C.TICK_RATE; game.tick(); } };
  run(5000); // pasa la congelación inicial
  return { game, run, clock };
}

test('bot monstruo Experto rompe las maderas de los supervivientes', (t) => {
  // azar con semilla: el bot decide con Math.random y la prueba no debe depender de la suerte
  let seed = 7;
  t.mock.method(Math, 'random', () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646);
  // solo dos jugadores: las salidas son al azar (crypto) y un tercer superviviente a la vista distraería al monstruo
  const { game, run, clock } = botGame(t, 'expert', { n: 2, monster: 1, human: [0] });
  try {
    const surv = game.players.get('p0');
    const mon = game.players.get('p1');
    const house = game.map.houses.find((h) => h.kind === 'house');
    const d = house.doors[0];
    surv.planks = 3;
    surv.x = d.x + d.w / 2; surv.y = d.y + d.h / 2 + 5000; // lejos: sin presa a la vista
    game.plankDoor(surv, { house: house.id, door: 0, d }, clock.now);
    assert.equal(game.blockedDoors.size, 1);
    const cx = d.x + d.w / 2, cy = d.y + d.h / 2;
    const dx = cx - (house.x + house.w / 2), dy = cy - (house.y + house.h / 2);
    const hor = Math.abs(dx) / house.w > Math.abs(dy) / house.h;
    mon.x = cx + (hor ? Math.sign(dx) * 60 : 0); mon.y = cy + (hor ? 0 : Math.sign(dy) * 60);
    run(20000);
    assert.equal(game.blockedDoors.size, 0, `el bot monstruo rompió las maderas (ended=${game.ended} reason=${game.endReason} mon=${Math.round(mon.x)},${Math.round(mon.y)} role=${mon.role} holdE=${mon.holdE})`);
  } finally { game.destroy(); }
});

test('bots Fácil no rompen maderas', (t) => {
  const { game, run, clock } = botGame(t, 'easy', { n: 3, monster: 1, human: [0] });
  try {
    const surv = game.players.get('p0');
    const mon = game.players.get('p1');
    const house = game.map.houses.find((h) => h.kind === 'house');
    const d = house.doors[0];
    surv.x = d.x + d.w / 2; surv.y = d.y + d.h / 2 + 5000;
    game.plankDoor(surv, { house: house.id, door: 0, d }, clock.now);
    mon.x = d.x + d.w / 2; mon.y = d.y + d.h / 2 + 50;
    run(8000);
    assert.equal(game.blockedDoors.size, 1);
  } finally { game.destroy(); }
});

test('superviviente bot Experto se la juega por un objeto con el monstruo cerca (Destello o Señuelo)', (t) => {
  let seed = 11;
  t.mock.method(Math, 'random', () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646);
  const { game, run, clock } = botGame(t, 'expert', { n: 2, monster: 0, human: [0] });
  try {
    const mon = game.players.get('p0');
    const bot = game.players.get('p1');
    const spot = game.map.spawnCells[10];
    bot.x = (spot % game.map.cols) * game.map.tile + 16; bot.y = Math.floor(spot / game.map.cols) * game.map.tile + 16;
    for (const it of [...game.items.items.values()]) game.items.items.delete(it.id);
    const item = { id: 9001, type: 'boots', x: bot.x + 150, y: bot.y };
    game.items.items.set(item.id, item);
    bot.inventory = [];
    mon.x = bot.x - 260; mon.y = bot.y; mon.frozenUntil = 0;
    bot.bot.riskCool = 0;
    const flashBefore = bot.used.flash;
    const decoysBefore = game.decoys.size;
    const rng = Math.random;
    Math.random = () => 0.01; // siempre se la juega
    try { run(3000); } finally { Math.random = rng; }
    const covered = bot.used.flash !== flashBefore || game.decoys.size > decoysBefore;
    assert.ok(covered, 'usó el Destello o el Señuelo para cubrirse');
  } finally { game.destroy(); }
});

test('el riesgo por objetos sube con el nivel y los bots Fácil no lo corren', () => {
  const { easy, normal, expert } = C.BOT_LEVELS;
  assert.equal(easy.survivor.risk, 0);
  assert.ok(normal.survivor.risk > 0 && expert.survivor.risk > normal.survivor.risk);
});

test('al subir al piso de arriba el superviviente es inmune 5 s (sin indicarlo) y luego ya no', (t) => {
  const { game, run, clock } = botGame(t, 'easy', { n: 2, monster: 0, human: [0, 1] });
  try {
    const mon = game.players.get('p0');
    const surv = game.players.get('p1');
    const mansion = game.map.houses.find((h) => h.kind !== 'house' && game.map.stairs && game.map.stairs.length);
    const up = game.map.stairs.find((s) => s.dir === 'up');
    assert.ok(up, 'la mansión tiene escalera de subida');
    surv.x = up.x + (up.w || 0) / 2; surv.y = up.y + (up.h || 0) / 2;
    surv.stairsCd = 0;
    run(100); // la escalera lo sube
    assert.ok(surv.stairGraceUntil > clock.now, 'inmunidad activa');
    assert.equal(game.players.get('p1').role, 'survivor');
    mon.x = surv.x; mon.y = surv.y; mon.frozenUntil = 0; mon.noCaptureUntil = 0;
    run(2000);
    assert.equal(surv.role, 'survivor', 'no lo capturan durante la inmunidad');
    run(4000);
    mon.x = surv.x; mon.y = surv.y;
    run(500);
    assert.equal(surv.role, 'monster', 'pasados los 5 s sí');
  } finally { game.destroy(); }
});
