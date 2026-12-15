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

test('el Tótem rellena embestidas desde una reserva de 3 por monstruo y no toca el Sprint', () => {
  const p = player('m', 'monster');
  const notes = [];
  const game = { map: {totems: [{x:100,y:100}]}, io: {to: () => ({emit:(ev,d)=>notes.push(d.text)})}, emitTeam(){} };
  const perks = (now) => Game.prototype.monsterPerks.call(game, p, now);
  assert.ok(useAbility(dummy, p, 1, 1000).ok);
  p.dashUses = 1; // 2/3
  perks(2000);
  assert.equal(p.dashUses, 0, '3/3');
  assert.equal(p.totemCharges, 2);
  assert.equal(useAbility(dummy,p,1,2000).ok,false, 'el Tótem ya no recarga el Sprint');
  p.dashUses = 2; // gasta 2
  perks(3000);
  assert.equal(p.dashUses, 0);
  assert.equal(p.totemCharges, 0, 'reserva agotada: ha devuelto 3 en total');
  p.dashUses = 1;
  perks(4000);
  assert.equal(p.dashUses, 1, 'sin reserva no devuelve más');
  assert.equal(notes.length, 2);
  transformToMonster(p, 5000);
  assert.equal(p.totemCharges, C.MONSTER.TOTEM_CHARGES, 'cada nuevo monstruo tiene su reserva');
});

test('la transformación bloquea el movimiento y las habilidades solo hasta el final de la escena', () => {
  for (const duration of [undefined,C.REPLACEMENT_FREEZE_MS]) {
    const p = player('s','survivor');
    transformToMonster(p,1000,duration);
    const end = 1000 + (duration === undefined ? 3100 : 1600);
    assert.equal(p.frozenUntil,end);
    assert.ok(computeFlags(p,end-1) & C.F.TRANSFORMING);
    assert.equal(computeFlags(p,end) & C.F.TRANSFORMING,0);
    for (const slot of [1,2,4]) assert.equal(p.cd[slot],end);
    assert.equal(p.noCaptureUntil,4500);
  }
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

test('ya no existe la Recarga (G) y cada captura devuelve una embestida', () => {
  assert.equal(C.ABILITIES.monster[5], undefined);
  const m = player('m','monster');
  const s = player('s','survivor');
  assert.equal(useAbility(dummy,m,5,1000).ok,false);
  const game = new Game({ room:{channel:'test'}, io:{to:()=>({emit(){}})} });
  for (const p of [m,s,player('t','survivor')]) game.players.set(p.id,p);
  game.startedAt = 0;
  m.dashUses = 2;
  game.capture(s, m, 2000);
  assert.equal(m.dashUses, 1, '+1 embestida al capturar');
  assert.equal(m.captures, 1);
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
