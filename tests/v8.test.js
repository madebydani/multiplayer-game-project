const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../shared/constants');
const { Nav } = require('../server/game/Nav');
const { BotBrain } = require('../server/game/BotBrain');
const manifest = require('../client/assets/manifest.json').images;
const prefixes = [...C.COLORS.map((_,i)=>`surv${i}`),'mon'];
const dirs = ['down','up','left','right'];
const frames = ['w0','w1','w2','w3','i0','i1'];
test('V8: 168 imágenes direccionales PNG RGBA 128x128',()=>{
 const files=new Set();
 for(const prefix of prefixes) for(const d of dirs) for(const f of frames){
  const file=manifest[`${prefix}_${d}_${f}`];assert.ok(file);files.add(file);
  const png=fs.readFileSync(path.join(__dirname,'../client',file));
  assert.equal(png.readUInt32BE(16),128);assert.equal(png.readUInt32BE(20),128);assert.equal(png[25],6);
 }
 assert.equal(files.size,168);
});
test('V8: dificultad de monstruos reducida y supervivientes más reactivos',()=>{
 const old={easy:[1050,285,.12,.34,1800],normal:[650,500,.34,.16,3500],expert:[350,650,.65,.07,4500]};
 for(const [level,[think,sight,skill,hesitate,memory]] of Object.entries(old)){
  const c=C.BOT_LEVELS[level];assert.ok(c.thinkMs>think&&c.sight<sight&&c.skill<skill&&c.hesitate>hesitate&&c.memoryMs<memory);
  assert.ok(c.survivor.thinkMs<think&&c.survivor.fear>c.fear&&c.survivor.skill>c.skill&&c.survivor.jitter<c.jitter);
 }
});
test('V8: huida transitable frente a varias amenazas',()=>{
 const cols=25,rows=25,reachable=new Uint8Array(cols*rows).fill(1);
 for(let y=0;y<18;y++)reachable[y*cols+11]=0;
 const nav=new Nav({tile:32,cols,rows,reachable});
 const p={x:336,y:336}, threats=[{x:336,y:240},{x:240,y:336}];
 const route=nav.escapePath(p,threats);assert.ok(route.length);
 let prev=p;for(const pt of route){assert.ok(reachable[nav.cellOf(nav.grids[0],pt.x,pt.y)]);assert.ok(Math.hypot(pt.x-prev.x,pt.y-prev.y)<=Math.SQRT2*32+.1);prev=pt;}
 const clearance=pt=>Math.min(...threats.map(t=>Math.hypot(pt.x-t.x,pt.y-t.y)));
 assert.ok(clearance(route.at(-1))>clearance(p)+80);
});
test('V8: cambia la configuración efectiva cuando un bot se transforma',()=>{
 const brain=new BotBrain({map:{tile:32,cols:10,rows:10,reachable:new Uint8Array(100).fill(1)}});
 const p={role:'survivor',x:48,y:48};brain.init(p,'normal',0);p.role='monster';p.bot.path=[{x:80,y:80}];p.bot.lastSeen={x:1,y:2};p.bot.pauseUntil=99999;
 brain.think=()=>{};brain.move=()=>{};brain.update(p,1000);
 assert.equal(p.bot.role,'monster');assert.equal(p.bot.path.length,0);assert.equal(p.bot.lastSeen,null);assert.equal(p.bot.pauseUntil,0);assert.ok(p.bot.nextThink>=1000+C.BOT_LEVELS.normal.thinkMs*.8);
});

test('V8: se crean las 56 animaciones direccionales y se conservan las 14 base',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../client/js/art/textures.js'),'utf8');
 const priorWindow=global.window;global.window={HuntedShared:{C,RNG:require('../shared/rng')}};
 try {
  const {createAnimations}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const animations=new Map();const scene={textures:{exists:k=>Object.hasOwn(manifest,k)},anims:{exists:k=>animations.has(k),create:a=>animations.set(a.key,a)}};
  createAnimations(scene);assert.equal(animations.size,70);
  for(const p of prefixes)for(const d of dirs)for(const [mode,count] of [['walk',4],['idle',2]]){
   const a=animations.get(`${p}_${d}_${mode}`);assert.equal(a.frames.length,count);assert.ok(a.frames.every(f=>Object.hasOwn(manifest,f.key)));
  }
 } finally {if(priorWindow===undefined)delete global.window;else global.window=priorWindow;}
});
test('Giro continuo en las ocho direcciones, con paso y reposo para ambos roles',async()=>{
  const src=fs.readFileSync(path.join(__dirname,'../client/js/entities/PlayerView.js'),'utf8')
    .replace(/^import .*;$/gm,'') + '\nconst Settings = {get: () => false};';
  const priorWindow = global.window;
  global.window = {HuntedShared:{C}};
  try {
    const {PlayerView} = await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
    for (const role of ['survivor','monster']) {
      const view = Object.assign(Object.create(PlayerView.prototype), {
        role, angle:0, stride:0, phase:0, scene:{time:{now:0}}, drawPose(){}
      });
      for (let i=-4;i<4;i++) {
        const angle=i*Math.PI/4;
        view.setAngle(angle);
        for (let j=0;j<20;j++) {
          view.distance=3;
          view.animate(true,16);
        }
        assert.ok(Math.cos(view.angle-angle)>.99999);
        assert.ok(view.stride>.95);
        for(let j=0;j<20;j++) view.animate(false,16);
        assert.ok(view.stride<.01);
        assert.ok(Math.cos(view.angle-angle)>.99999);
      }
    }
  } finally {if(priorWindow===undefined)delete global.window;else global.window=priorWindow;}
});
test('V8: el servidor entrega los 168 PNG nuevos',async()=>{
 const {createApp}=require('../server/app');const a=createApp({testMode:true});
 try {
  const port=await a.listen(0,'127.0.0.1');const url=`http://127.0.0.1:${port}/`;
  const paths=[...new Set(Object.values(manifest))];assert.equal(paths.length,168);
  for(let i=0;i<paths.length;i+=16)await Promise.all(paths.slice(i,i+16).map(async p=>{
   const r=await fetch(url+p);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/image\/png/);assert.deepEqual(Buffer.from(await r.arrayBuffer()),fs.readFileSync(path.join(__dirname,'../client',p)));
  }));
 } finally {await a.close();}
});
