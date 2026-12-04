/**
 * Interpolación de entidades remotas (otros jugadores y señuelos).
 *
 * El servidor envía 15 snapshots por segundo. Si dibujáramos cada posición
 * tal cual, los demás jugadores se moverían "a saltos". En lugar de eso,
 * dibujamos el pasado reciente (unos 110 ms atrás) e interpolamos entre los
 * dos snapshots que rodean ese instante. Resultado: movimiento fluido.
 */
const DELAY_MS = 110;

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class Interpolation {
  constructor() {
    this.buffers = new Map(); // id -> [{t, x, y, a, m, f, r}]
    this.lastSeen = new Map(); // id -> tiempo del último snapshot que lo incluía
  }

  push(entity, now) {
    let buf = this.buffers.get(entity.i);
    if (!buf) {
      buf = [];
      this.buffers.set(entity.i, buf);
    }
    // Salto grande (escaleras, cambio de piso): no interpolar a través del mapa
    const last = buf[buf.length - 1];
    if (last && Math.abs(last.x - entity.x) + Math.abs(last.y - entity.y) > 300) buf.length = 0;
    buf.push({ t: now, x: entity.x, y: entity.y, a: entity.a, m: entity.m, f: entity.f, r: entity.r });
    if (buf.length > 30) buf.shift();
    this.lastSeen.set(entity.i, now);
  }

  /** Estado interpolado de una entidad para el instante actual. */
  sample(id, now) {
    const buf = this.buffers.get(id);
    if (!buf || !buf.length) return null;
    const t = now - DELAY_MS;
    if (t <= buf[0].t) return buf[0];
    for (let i = buf.length - 1; i > 0; i--) {
      const a = buf[i - 1];
      const b = buf[i];
      if (t >= a.t && t <= b.t) {
        const k = (t - a.t) / Math.max(1, b.t - a.t);
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: lerpAngle(a.a, b.a, k), m: b.m, f: b.f, r: b.r };
      }
    }
    return buf[buf.length - 1];
  }

  /** ¿Lleva tiempo sin aparecer en los snapshots? (oculto o desaparecido) */
  isStale(id, now) {
    const t = this.lastSeen.get(id);
    return t === undefined || now - t > 260;
  }

  /** Cuando una entidad reaparece tras estar oculta, evita que "vuele". */
  resetIfStale(entity, now) {
    if (this.isStale(entity.i, now)) this.buffers.set(entity.i, []);
  }

  remove(id) {
    this.buffers.delete(id);
    this.lastSeen.delete(id);
  }
}
