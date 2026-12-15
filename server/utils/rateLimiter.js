/**
 * Limitador de frecuencia tipo "token bucket".
 * Evita que un cliente inunde el servidor con eventos (spam o trampas).
 */
const LIMITS = {
  input: { rate: 45, burst: 60 }, // movimiento: ~30/s esperados
  action: { rate: 8, burst: 12 }, // habilidades, objetos
  hold: { rate: 20, burst: 40 }, // E mantenida / soltada
  room: { rate: 3, burst: 6 }, // crear/unirse/iniciar
  swap: { rate: 1, burst: 4 }, // pedir intercambios sin bloquear las respuestas
  debug: { rate: 50, burst: 100 },
  mergoUp: { rate: 70, burst: 120 }, // cooperativo de Mergo: posición y disparos de los invitados
  mergoDown: { rate: 70, burst: 120 }, // instantáneas del anfitrión (~30/s)
};

function createLimiter() {
  const buckets = {};
  return function allow(kind) {
    const cfg = LIMITS[kind] || LIMITS.action;
    const now = Date.now();
    let b = buckets[kind];
    if (!b) b = buckets[kind] = { tokens: cfg.burst, last: now };
    b.tokens = Math.min(cfg.burst, b.tokens + ((now - b.last) / 1000) * cfg.rate);
    b.last = now;
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  };
}

module.exports = { createLimiter };
