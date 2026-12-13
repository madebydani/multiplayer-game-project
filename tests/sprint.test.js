const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../shared/constants');
const { createPlayerState, transformToMonster, computeFlags } = require('../server/game/PlayerState');
const { useAbility } = require('../server/game/Abilities');
const { Game } = require('../server/game/Game');
const { BotBrain } = require('../server/game/BotBrain');
const player = (id, role) => createPlayerState({id, socketId: id, name: id}, role, 100, 100, 1000);
const dummy = { cooldownMult: () => 1, emitAll() {} };

test('sprint del monstruo sin energía ni límite, con recarga y duración del superviviente', () => {
  const p = player('m', 'monster');
  p.energy = 0;
  assert.equal(C.ABILITIES.monster[1].mult, C.ABILITIES.survivor[1].mult);
  for (const now of [1000, 7000, 13000, 19000]) {
    assert.ok(useAbility(dummy, p, 1, now).ok);
    const flags = computeFlags(p, now + 2999);
    assert.ok(flags & C.F.SPRINT);
    assert.equal(C.getSpeed('monster', flags), C.SPEED.monster * C.ABILITIES.monster[1].mult);
    assert.equal(computeFlags(p, now + 3000) & C.F.SPRINT, 0);
    for (const delay of [100, 200, 3000, 5999]) {
      assert.equal(useAbility(dummy, p, 1, now + delay).ok, false);
      assert.equal(p.cd[1], now + 6000);
    }
    assert.equal(p.energy, 0);
  }
});

test('el tótem adelanta la recarga sin solapar sprint', () => {
  const p = player('m', 'monster');
  const game = { map: {totems: [{x:100,y:100}]}, io: {to: () => ({emit(){}})}, emitTeam(){} };
  assert.ok(useAbility(dummy, p, 1, 1000).ok);
  Game.prototype.monsterPerks.call(game, p, 2000);
  assert.equal(useAbility(dummy,p,1,2000).ok,false);
  assert.ok(useAbility(dummy,p,1,4000).ok);
});

test('la transformación da tres embestidas y los intentos fallidos no gastan cargas', () => {
  const p = player('s', 'survivor');
  p.energy = 100;
  assert.ok(useAbility(dummy,p,1,1000).ok);
  assert.equal(p.energy,65);
  transformToMonster(p,30000);
  for (const now of [40000,47000,54000]) {
    assert.ok(useAbility(dummy,p,4,now).ok);
    assert.equal(useAbility(dummy,p,4,now+500).ok,false);
  }
  assert.equal(p.dashUses,3);
  assert.equal(useAbility(dummy,p,4,70000).ok,false);
  assert.ok(useAbility(dummy,p,1,70000).ok);
});

for (const level of ['easy','normal','expert']) {
  test(`bot ${level} y humanos comparten límite y snapshot individual`, (t) => {
    let now = 1000;
    t.mock.method(Date,'now',()=>now);
    const states = new Map();
    const game = new Game({ room:{channel:'test'}, io:{to:id=>({emit:(ev,data)=>{if(ev==='state') states.set(id,data.me);}})}, durationMs:300000, seed:12345 });
    try {
      game.start([{id:'human',socketId:'human',name:'human'}, {id:'bot',name:'bot',isBot:true,level}]);
      clearInterval(game.interval);
      const bot = game.players.get('bot');
      const human = game.players.get('human');
      if (bot.role === 'survivor') transformToMonster(bot,now);
      if (human.role === 'survivor') transformToMonster(human,now);
      const brain = game.brain;
      for (let i=0;i<4;i++) {
        now += 30000;
        assert.equal(brain.ability(bot,4).ok,i<3);
        assert.equal(game.handleAbility(human.id,4).ok,i<3);
        game.broadcastState(now);
        assert.equal(states.get(bot.socketId).dashLeft,Math.max(0,2-i));
        assert.equal(states.get(human.socketId).dashLeft,Math.max(0,2-i));
      }
    } finally { game.destroy(); }
  });
}

test('G devuelve una carga, conserva inventario y respeta ambos tiempos de espera', () => {
  const p = player('m','monster');
  p.inventory = ['trap','speed'];
  const game = { ...dummy, cooldownMult:()=>1.12 };
  assert.equal(useAbility(game,player('s','survivor'),5,1000).ok,false);
  assert.equal(useAbility(game,p,5,1000).ok,false);
  assert.equal(p.cd[5],1000);
  for(const time of [1000,11000,21000]) assert.ok(useAbility(game,p,4,time).ok);
  assert.equal(p.dashUses,3);
  assert.ok(useAbility(game,p,5,21600).ok);
  assert.equal(p.dashUses,2);
  assert.equal(p.cd[5],21600+50400);
  assert.equal(useAbility(game,p,4,22000).ok,false);
  assert.ok(useAbility(game,p,4,31000).ok);
  assert.equal(useAbility(game,p,5,71999).ok,false);
  assert.equal(p.dashUses,3);
  assert.ok(useAbility(game,p,5,72000).ok);
  assert.equal(p.dashUses,2);
  assert.deepEqual(p.inventory,['trap','speed']);
});

test('El aviso privado del cepo solo identifica el impacto al dueño y no se repite', () => {
  const m = player('m','monster'), ally = player('a','monster'), v = player('v','survivor');
  const sent = [];
  const game = new Game({ room:{channel:'test'}, io:{to:id=>({emit:(ev,data)=>sent.push({id,ev,data})})} });
  for (const p of [m,ally,v]) game.players.set(p.id,p);
  game.placeTrap(m,C.ITEMS.trap,1000);
  v.x+=12;
  game.updateTraps(1500);
  v.x+=100;
  game.updateTraps(1600);
  assert.deepEqual(sent.filter(e=>e.data.hit).map(e=>[e.id,e.data.victimId,e.data.hit]),
    [['m','v',{x:112,y:100,ms:5000}]]);
  assert.equal(game.traps.size,0);
  assert.equal(v.frozenUntil,3500);
});
