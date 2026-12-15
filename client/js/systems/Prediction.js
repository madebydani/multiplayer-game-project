/**
 * Predicción del jugador local con reconciliación.
 *
 * Problema: si esperamos a que el servidor nos diga dónde estamos, el
 * movimiento se siente con retraso (lag). Solución clásica:
 *   1. El cliente mueve a su personaje AL INSTANTE con las mismas reglas que
 *      el servidor (shared/collision.js + C.getSpeed).
 *   2. Cada paso se envía al servidor con un número de secuencia (seq).
 *   3. Cuando llega un snapshot, el servidor indica el último seq procesado
 *      y la posición oficial. El cliente se coloca ahí y vuelve a aplicar
 *      los pasos que el servidor aún no ha procesado.
 *   4. Si hay una pequeña diferencia, se corrige suavemente (sin saltos).
 * El servidor sigue siendo la autoridad: el cliente solo "adelanta".
 */
const { C, Collision } = window.HuntedShared;

export class Prediction {
  constructor(map, start, role, send) {
    this.index = map.index;
    this.pos = { x: start.x, y: start.y };
    this.prev = { x: start.x, y: start.y };
    this.role = role;
    this.flags = 0;
    this.seq = 0;
    this.pending = [];
    this.acc = 0;
    this.err = { x: 0, y: 0 };
    this.angle = 0;
    this.moving = false;
    this.send = send;
    this.enabled = true;
  }

  stepOnce(dx, dy) {
    const speed = C.getSpeed(this.role, this.flags);
    Collision.move(this.index, this.pos, C.PLAYER_RADIUS, dx * speed * C.STEP_SECONDS, dy * speed * C.STEP_SECONDS);
  }

  /** Avanza la simulación local en pasos fijos de 1/30 s. */
  update(deltaMs, dir) {
    this.acc = Math.min(this.acc + deltaMs / 1000, 0.25);
    while (this.acc >= C.STEP_SECONDS) {
      this.acc -= C.STEP_SECONDS;
      this.prev.x = this.pos.x;
      this.prev.y = this.pos.y;
      const moving = this.enabled && (dir.x !== 0 || dir.y !== 0) && !(this.flags & C.F.FROZEN);
      this.moving = moving;
      if (!moving) continue; // si no nos movemos no enviamos nada (ahorra red)
      const seq = this.seq++;
      // mismos valores (redondeados) en cliente y servidor => misma simulación
      const dx = Math.round(dir.x * 1000) / 1000;
      const dy = Math.round(dir.y * 1000) / 1000;
      this.pending.push({ seq, dx, dy });
      this.send([seq, dx, dy]);
      this.stepOnce(dx, dy);
      this.angle = Math.atan2(dy, dx);
    }
    // corrección suave del error de reconciliación
    const k = Math.max(0, 1 - deltaMs / 120);
    this.err.x *= k;
    this.err.y *= k;
  }

  /** Posición a dibujar (interpolada entre pasos + corrección). */
  renderPos() {
    const a = this.acc / C.STEP_SECONDS;
    return {
      x: this.prev.x + (this.pos.x - this.prev.x) * a + this.err.x,
      y: this.prev.y + (this.pos.y - this.prev.y) * a + this.err.y,
    };
  }

  /** Recibe el estado oficial del servidor ("me" del snapshot). */
  reconcile(me) {
    this.role = me.r === 1 ? 'monster' : 'survivor';
    this.flags = me.f;
    this.pending = this.pending.filter((p) => p.seq > me.s);
    const before = this.renderPos();
    this.pos.x = me.x;
    this.pos.y = me.y;
    for (const p of this.pending) this.stepOnce(p.dx, p.dy);
    this.prev.x = this.pos.x;
    this.prev.y = this.pos.y;
    // OJO: no poner this.acc a 0 aquí. El tiempo acumulado hacia el siguiente paso
    // sigue siendo válido; descartarlo en cada snapshot (15/s) hacía perder ~medio
    // paso por snapshot y el jugador generaba menos de 30 pasos/s (iba más lento
    // que los bots, sobre todo con latencia o jitter). prev == pos, así que el
    // dibujado no depende de acc en este instante.
    const after = this.renderPos();
    this.err.x += before.x - after.x;
    this.err.y += before.y - after.y;
    // si la diferencia es enorme (teletransporte, lag fuerte) saltamos directamente
    if (Math.abs(this.err.x) > 120 || Math.abs(this.err.y) > 120) {
      this.err.x = 0;
      this.err.y = 0;
    }
  }
}
