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
