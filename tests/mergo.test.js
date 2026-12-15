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
