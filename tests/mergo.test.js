const test = require('node:test');
const assert = require('node:assert/strict');

// Secreto de Mergo: progreso guardado en localStorage (cliente). Se simula el almacenamiento.
test('progreso del secreto de Mergo: huidas, derrota, abandono y Difícil', async () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
  const { MergoProgress: M } = await import('../client/js/secret/MergoProgress.js');
  assert.equal(M.count(), 0);
  assert.equal(M.recordEscape('forest'), true);
  assert.equal(M.recordEscape('forest'), false, 'el mismo mapa no cuenta dos veces');
  assert.equal(M.recordEscape('village'), false, 'mapas que no existen no cuentan');
  M.recordEscape('school');
  assert.equal(M.ready(), false);
  M.recordEscape('city');
  assert.equal(M.ready(), true);
  // derrota en el combate normal: vuelta a 0/3
  M.begin(false);
  M.lose(false);
  assert.equal(M.count(), 0);
  // cerrar la página a mitad de combate también cuenta como derrota
  for (const m of M.MAPS) M.recordEscape(m);
  M.begin(false);
  M.recover();
  assert.equal(M.count(), 0);
  assert.equal(M.get().hard, false);
  // victoria: Difícil desbloqueado para siempre; en Difícil perder no quita nada
  for (const m of M.MAPS) M.recordEscape(m);
  M.begin(false);
  M.win(false, 140);
  assert.equal(M.get().hard, true);
  assert.equal(M.count(), 0);
  M.recordEscape('forest');
  M.begin(true);
  M.lose(true);
  assert.equal(M.count(), 1);
  assert.equal(M.get().hard, true);
  M.win(true, 170);
  M.win(true, 150);
  M.win(true, 190);
  assert.equal(M.get().bestHard, 150);
  delete globalThis.localStorage;
});

test('Hardcore: solo se desbloquea venciendo en Difícil; el atajo de los pájaros solo abre el Difícil', async () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
  const { MergoProgress: M } = await import('../client/js/secret/MergoProgress.js');
  // atajo: Difícil sí, sin victorias ni Hardcore ni mejores tiempos
  assert.equal(M.unlockHard(), true);
  assert.equal(M.unlockHard(), false, 'ya estaba desbloqueado');
  let d = M.get();
  assert.deepEqual([d.hard, d.core, d.bestHard, d.bestCore, d.maps.length], [true, false, null, null, 0]);
  // vencer en normal no da el Hardcore; vencer en Difícil sí
  M.win(false, 120);
  assert.equal(M.get().core, false);
  M.win(true, 200);
  d = M.get();
  assert.deepEqual([d.core, d.bestHard], [true, 200]);
  // las victorias en Hardcore guardan su propio mejor tiempo y no tocan el del Difícil
  M.win(true, 260, true);
  M.win(true, 240, true);
  d = M.get();
  assert.deepEqual([d.bestCore, d.bestHard], [240, 200]);
  // perder en Hardcore no quita nada
  M.lose(true);
  assert.equal(M.get().core, true);
  delete globalThis.localStorage;
});
