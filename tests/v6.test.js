const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../shared/constants');
test('V6: las tres dificultades son menos exigentes que V5', () => {
  const old = { easy: [850,350,230,0.66,0.18,0.28,2500], normal: [500,600,340,0.36,0.45,0.10,5000], expert: [260,760,460,0.12,0.78,0.03,5000] };
  for (const [level,[think,sight,fear,jitter,skill,hesitate,memory]] of Object.entries(old)) {
    const cfg = C.BOT_LEVELS[level];
    assert.ok(cfg.thinkMs > think && cfg.sight < sight && cfg.fear < fear);
    assert.ok(cfg.jitter > jitter && cfg.skill < skill && cfg.hesitate > hesitate && cfg.memoryMs < memory);
  }
});
test('Cada mapa tiene un personaje distinto por color de sala', async () => {
  const { cast } = await import('../client/js/art/Cast.js');
  assert.deepEqual(Object.keys(cast).sort(), Object.keys(C.MAP_TYPES).sort());
  for (const team of Object.values(cast)) {
    assert.equal(team.length, C.MAX_PLAYERS);
    assert.equal(team.length, C.COLORS.length);
    assert.equal(new Set(team.map(([name]) => name)).size, C.MAX_PLAYERS);
  }
});

test('V6: el generador conserva los 42 fotogramas y las 14 animaciones de personajes', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const source = fs.readFileSync(path.join(__dirname, '../client/js/art/textures.js'), 'utf8');
  const priorWindow = global.window;
  global.window = { HuntedShared: { C, RNG: require('../shared/rng') } };
  try {
    const { generateTextures, createAnimations } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    const textures = new Map(), animations = new Map();
    const gradient = { addColorStop() {} };
    const ctx = new Proxy({}, { get(o, key) { return key in o ? o[key] : key === 'createRadialGradient' || key === 'createLinearGradient' ? () => gradient : () => {}; } });
    const scene = {
      textures: { exists: k => textures.has(k), get: k => ({source:[{width:textures.get(k)[0]}],has:()=>false,add(){}}), createCanvas(k,w,h) { textures.set(k,[w,h]); return {getContext:()=>ctx,refresh(){}}; } },
      anims: { exists: k => animations.has(k), create(a) { animations.set(a.key,a); } },
    };
    generateTextures(scene);
    createAnimations(scene);
    for (const prefix of [...C.COLORS.map((_,i)=>`surv${i}`),'mon']) {
      const size = 128; // V7: dimensiones uniformes con los sprites PNG
      for (const [suffix,count] of [['w',4],['i',2]]) for (let i=0;i<count;i++) assert.deepEqual(textures.get(`${prefix}_${suffix}${i}`),[size,size]);
      for (const [name,count] of [['walk',4],['idle',2]]) {
        const anim = animations.get(`${prefix}_${name}`);
        assert.equal(anim.frames.length,count);
        assert.ok(anim.frames.every(f=>textures.has(f.key)));
      }
    }
    assert.equal(animations.size,14);
  } finally { if (priorWindow === undefined) delete global.window; else global.window = priorWindow; }
});
