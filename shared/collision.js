/**
 * Colisiones simples para un mundo top-down.
 *
 * - Los jugadores son círculos.
 * - Los obstáculos son círculos ({t:'c', x, y, r}) o rectángulos alineados
 *   con los ejes ({t:'r', x, y, w, h}, x/y = esquina superior izquierda).
 * - Un índice espacial (rejilla) evita comprobar todos los obstáculos.
 *
 * El servidor lo usa para validar movimiento; el cliente, para predecir su
 * propio movimiento sin esperar al servidor.
 */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else {
    root.HuntedShared = root.HuntedShared || {};
    root.HuntedShared.Collision = mod;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const CELL = 128;

  function bounds(o) {
    if (o.t === 'c') return { x0: o.x - o.r, y0: o.y - o.r, x1: o.x + o.r, y1: o.y + o.r };
    return { x0: o.x, y0: o.y, x1: o.x + o.w, y1: o.y + o.h };
  }

  function buildIndex(obstacles, width, height) {
    const cols = Math.ceil(width / CELL) + 1;
    const rows = Math.ceil(height / CELL) + 1;
    const cells = new Array(cols * rows);
    for (let i = 0; i < cells.length; i++) cells[i] = [];
    obstacles.forEach((o, idx) => {
      const b = bounds(o);
      const cx0 = Math.max(0, Math.floor(b.x0 / CELL));
      const cy0 = Math.max(0, Math.floor(b.y0 / CELL));
      const cx1 = Math.min(cols - 1, Math.floor(b.x1 / CELL));
      const cy1 = Math.min(rows - 1, Math.floor(b.y1 / CELL));
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) cells[cy * cols + cx].push(idx);
    });
    // dynamic: obstáculos temporales (por ejemplo, una puerta atrancada). Son
    // pocos, así que se comprueban todos sin rejilla.
    return { obstacles, cols, rows, cells, width, height, stamp: new Int32Array(obstacles.length), q: 0, dynamic: [] };
  }

  /** Devuelve los obstáculos cercanos a un círculo (sin duplicados). */
  function query(index, x, y, r, out) {
    out = out || [];
    out.length = 0;
    index.q++;
    const cx0 = Math.max(0, Math.floor((x - r) / CELL));
    const cy0 = Math.max(0, Math.floor((y - r) / CELL));
    const cx1 = Math.min(index.cols - 1, Math.floor((x + r) / CELL));
    const cy1 = Math.min(index.rows - 1, Math.floor((y + r) / CELL));
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const list = index.cells[cy * index.cols + cx];
        for (let i = 0; i < list.length; i++) {
          const id = list[i];
          if (index.stamp[id] !== index.q) {
            index.stamp[id] = index.q;
            out.push(index.obstacles[id]);
          }
        }
      }
    }
    const dyn = index.dynamic;
    for (let i = 0; dyn && i < dyn.length; i++) {
      const b = bounds(dyn[i]);
      if (b.x1 >= x - r && b.x0 <= x + r && b.y1 >= y - r && b.y0 <= y + r) out.push(dyn[i]);
    }
    return out;
  }

  const tmp = [];

  /** Empuja el círculo fuera de cualquier obstáculo con el que se solape. */
  function resolve(index, pos, r) {
    const near = query(index, pos.x, pos.y, r + 2, tmp);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < near.length; i++) {
        const o = near[i];
        if (o.t === 'c') {
          const dx = pos.x - o.x;
          const dy = pos.y - o.y;
          const min = r + o.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) || 0.0001;
            pos.x = o.x + (dx / d) * min;
            pos.y = o.y + (dy / d) * min;
          }
        } else {
          const qx = Math.max(o.x, Math.min(pos.x, o.x + o.w));
          const qy = Math.max(o.y, Math.min(pos.y, o.y + o.h));
          const dx = pos.x - qx;
          const dy = pos.y - qy;
          const d2 = dx * dx + dy * dy;
          if (d2 === 0) {
            // Centro dentro del rectángulo: salir por el lado más cercano
            const left = pos.x - o.x;
            const right = o.x + o.w - pos.x;
            const top = pos.y - o.y;
            const bottom = o.y + o.h - pos.y;
            const m = Math.min(left, right, top, bottom);
            if (m === left) pos.x = o.x - r;
            else if (m === right) pos.x = o.x + o.w + r;
            else if (m === top) pos.y = o.y - r;
            else pos.y = o.y + o.h + r;
          } else if (d2 < r * r) {
            const d = Math.sqrt(d2);
            pos.x = qx + (dx / d) * r;
            pos.y = qy + (dy / d) * r;
          }
        }
      }
    }
    // Límites del mapa
    if (pos.x < r) pos.x = r;
    if (pos.y < r) pos.y = r;
    if (pos.x > index.width - r) pos.x = index.width - r;
    if (pos.y > index.height - r) pos.y = index.height - r;
    return pos;
  }

  /**
   * Mueve un círculo (dx, dy) deslizándose por los obstáculos.
   * Se mueve por ejes separados para "resbalar" en las paredes.
   */
  function move(index, pos, r, dx, dy) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (r * 0.5)));
    const sx = dx / steps;
    const sy = dy / steps;
    for (let s = 0; s < steps; s++) {
      pos.x += sx;
      resolve(index, pos, r);
      pos.y += sy;
      resolve(index, pos, r);
    }
    return pos;
  }

  /** ¿Un círculo en (x, y) se solapa con algún obstáculo o sale del mapa? */
  function blocked(index, x, y, r) {
    if (x < r || y < r || x > index.width - r || y > index.height - r) return true;
    const near = query(index, x, y, r + 2, tmp);
    for (let i = 0; i < near.length; i++) {
      const o = near[i];
      if (o.t === 'c') {
        const dx = x - o.x;
        const dy = y - o.y;
        if (dx * dx + dy * dy < (r + o.r) * (r + o.r)) return true;
      } else {
        const qx = Math.max(o.x, Math.min(x, o.x + o.w));
        const qy = Math.max(o.y, Math.min(y, o.y + o.h));
        const dx = x - qx;
        const dy = y - qy;
        if (dx * dx + dy * dy < r * r) return true;
      }
    }
    return false;
  }

  /** Distancia del punto a la superficie del obstáculo (negativa si dentro). */
  function distanceTo(o, x, y) {
    if (o.t === 'c') {
      const dx = x - o.x;
      const dy = y - o.y;
      return Math.sqrt(dx * dx + dy * dy) - o.r;
    }
    const qx = Math.max(o.x, Math.min(x, o.x + o.w));
    const qy = Math.max(o.y, Math.min(y, o.y + o.h));
    const dx = x - qx;
    const dy = y - qy;
    return Math.sqrt(dx * dx + dy * dy);
  }

  return { buildIndex, query, resolve, move, blocked, distanceTo, bounds };
});
