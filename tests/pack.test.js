const test = require('node:test');
const assert = require('node:assert/strict');
const { Game } = require('../server/game/Game');
const { transformToMonster } = require('../server/game/PlayerState');
function setup(t, bots = false) {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const snapshots = new Map();
  const game = new Game({ room: {code:'TEST', channel:'test'}, io: {to: id => ({emit: (event, data) => {if (event === 'state') snapshots.set(id, data.me);}})}, durationMs:300000, seed:12345 });
  game.start(Array.from({length:4}, (_,i) => ({id:`p${i}`, socketId:`p${i}`, name:`P${i}`, isBot:bots, level:'expert'})));
  clearInterval(game.interval);
  t.after(() => game.destroy());
  const initial = [...game.players.values()].find(p => p.initialRole === 'monster');
  const survivors = [...game.players.values()].filter(p => p.initialRole === 'survivor');
  return {game, initial, survivors, snapshots, time: ms => { now = game.startedAt + ms; return now; }};
}
test('Manada: mitad de partida, dos clones de diez segundos, un único uso', t => {
  const {game,initial,time,snapshots} = setup(t);
  let now = time(149999);
  assert.equal(game.packReady(initial,now),false);
  assert.equal(game.handleAbility(initial.id,3).ok,false);
  assert.equal(initial.used.pack,false);
  game.broadcastState(now);
  assert.equal(snapshots.get(initial.socketId).r3,1);
  now = time(150000);
  assert.equal(game.packReady(initial,now),true);
  assert.equal(game.handleAbility(initial.id,3).ok,true);
  assert.equal(game.clones.size,2);
  assert.ok([...game.clones.values()].every(c => c.until === now+10000));
  assert.equal(game.handleAbility(initial.id,3).ok,false);
  assert.equal(game.packReady(initial,now),false);
  game.broadcastState(now);
  assert.equal(snapshots.get(initial.socketId).u3,1);
});
test('Una captura bloquea Manada incluso si el capturado abandona', t => {
  const {game,initial,survivors,time,snapshots} = setup(t);
  game.capture(survivors[0],initial,time(9000));
  game.removePlayer(survivors[0].id);
  const later = time(150001);
  assert.equal(initial.captures,1);
  assert.equal(game.packReady(initial,later),false);
  assert.match(game.handleAbility(initial.id,3).reason,/capturado/);
  assert.equal(game.clones.size,0);
  game.broadcastState(later);
  assert.equal(snapshots.get(initial.socketId).packBlocked,'captured');
  assert.equal(snapshots.get(initial.socketId).r3,0);
});
test('Los transformados no pueden activar Manada', t => {
  const {game,initial,survivors,time,snapshots} = setup(t);
  game.capture(survivors[0],initial,time(10000));
  const now = time(160000);
  const converted = survivors[0];
  assert.equal(converted.captures,0);
  assert.equal(game.packReady(converted,now),false);
  assert.match(game.handleAbility(converted.id,3).reason,/inicial/);
  game.broadcastState(now);
  assert.equal(snapshots.get(converted.socketId).packBlocked,'initialOnly');
});
test('Si el monstruo original sale, el sustituto tampoco puede usar Manada', t => {
  const {game,initial,time} = setup(t);
  time(10000);
  game.removePlayer(initial.id);
  const replacement = [...game.players.values()].find(p => p.role==='monster');
  const now = time(160000);
  assert.equal(replacement.initialRole,'survivor');
  assert.equal(game.packReady(replacement,now),false);
  assert.equal(game.handleAbility(replacement.id,3).ok,false);
});
test('Botiquín evita la captura: no consume ni bloquea Manada', t => {
  const {game,initial,survivors,time} = setup(t);
  const s = survivors[0];
  s.inventory.push('medkit');
  game.saveWithMedkit(s,initial,0,time(9000));
  assert.equal(initial.captures,0);
  const now = time(160000);
  assert.equal(game.packReady(initial,now),true);
  assert.equal(game.handleAbility(initial.id,3).ok,true);
});
test('Bots respetan el mismo permiso y uso único; Destello no cambia', t => {
  const {game,initial,survivors,time} = setup(t,true);
  const now = time(160000);
  assert.equal(game.brain.ability(survivors[0],3).ok,true);
  assert.equal(game.brain.ability(survivors[0],3).ok,false);
  transformToMonster(survivors[0],now);
  time(165000);
  assert.equal(game.brain.ability(survivors[0],3).ok,false);
  assert.equal(game.brain.ability(initial,3).ok,true);
  assert.equal(game.brain.ability(initial,3).ok,false);
});
