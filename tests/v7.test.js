const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../shared/constants');
const { createApp } = require('../server/app');
const assets = path.join(__dirname, '../client');
const manifest = require('../client/assets/manifest.json').images;
const keys = [...C.COLORS.map((_,i)=>`surv${i}`),'mon'].flatMap(p=>['w0','w1','w2','w3','i0','i1'].map(f=>`${p}_${f}`));
test('Los retratos identifican a los 18 protagonistas (bosque, instituto y ciudad) sin repetir nombres', async () => {
  const { cast } = await import('../client/js/art/Cast.js');
  const names = Object.values(cast).flat().map(([name]) => name.split(' · ')[0]);
  assert.equal(new Set(names).size,18);
  assert.equal(new Set(C.COLORS).size,6);
});
test('V7: los 42 PNG del manifiesto existen y tienen tamaño uniforme RGBA',()=> {
  assert.ok(keys.every(key => Object.hasOwn(manifest,key)));
  for(const key of keys) {
    const png=fs.readFileSync(path.join(assets,manifest[key]));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16),128);
    assert.equal(png.readUInt32BE(20),128);
    assert.equal(png[25],6);
  }
  for(const prefix of [...C.COLORS.map((_,i)=>`surv${i}`),'mon']) {
    assert.notDeepEqual(fs.readFileSync(path.join(assets,manifest[prefix+'_w0'])),fs.readFileSync(path.join(assets,manifest[prefix+'_w1'])));
  }
});
test('V7: el servidor sirve el manifiesto y los 42 sprites PNG', async()=> {
  const instance=createApp({testMode:true});
  try {
    const port=await instance.listen(0,'127.0.0.1');
    const url=`http://127.0.0.1:${port}/`;
    const m=await fetch(url+'assets/manifest.json').then(r=>r.json());
    assert.deepEqual(m.images,manifest);
    await Promise.all(keys.map(async key=>{
      const r=await fetch(url+manifest[key]);
      assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/image\/png/);
      assert.deepEqual(Buffer.from(await r.arrayBuffer()),fs.readFileSync(path.join(assets,manifest[key])));
    }));
  } finally {await instance.close();}
});
