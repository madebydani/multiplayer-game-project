/**
 * Generador de números pseudoaleatorios con semilla (mulberry32).
 *
 * Con la misma semilla produce SIEMPRE la misma secuencia, tanto en Node como
 * en cualquier navegador, porque solo usa operaciones enteras de 32 bits.
 * Es la base para que todos los jugadores reciban el mismo mapa.
 */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else {
    root.HuntedShared = root.HuntedShared || {};
    root.HuntedShared.RNG = mod;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  function createRng(seed) {
    let a = seed >>> 0;
    const next = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      /** número real en [min, max) */
      range: (min, max) => min + next() * (max - min),
      /** entero en [min, max] */
      int: (min, max) => min + Math.floor(next() * (max - min + 1)),
      chance: (p) => next() < p,
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      shuffle: (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          const tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
        }
        return arr;
      },
    };
  }

  /** Hash FNV-1a de 32 bits de un texto (para checksums de mapa). */
  function hashString(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  return { createRng, hashString };
});
