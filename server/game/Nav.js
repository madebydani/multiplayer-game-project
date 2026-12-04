/**
 * Navegación por el mapa para bots y clones.
 *
 * Cada planta es una rejilla de celdas de 32 px:
 *  - la planta principal usa las celdas alcanzables que ya calcula el
 *    generador de mapas (map.reachable);
 *  - los pisos de arriba (mansión / Ayuntamiento / primera planta del
 *    instituto) se calculan aquí con las colisiones.
 * Dentro de una planta se busca el camino con una búsqueda en anchura (BFS)
 * con 8 direcciones. Si el destino está en otra planta, primero se va a la
 * escalera más cercana que lleve hasta ella.
 */
const C = require('../../shared/constants');
const Collision = require('../../shared/collision');

class Nav {
  constructor(map) {
    this.map = map;
    this.T = map.tile;
    this.grids = [{ x0: 0, y0: 0, cols: map.cols, rows: map.rows, ok: map.reachable }];
    for (const h of map.houses || []) {
      if (h.kind !== 'upper' && h.kind !== 'floor') continue;
      const cols = Math.ceil(h.w / this.T);
      const rows = Math.ceil(h.h / this.T);
      const ok = new Uint8Array(cols * rows);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const px = h.x + x * this.T + this.T / 2;
          const py = h.y + y * this.T + this.T / 2;
          ok[y * cols + x] = Collision.blocked(map.index, px, py, C.PLAYER_RADIUS + 2) ? 0 : 1;
        }
      }
      this.grids.push({ x0: h.x, y0: h.y, cols, rows, ok });
    }
    const max = Math.max(...this.grids.map((g) => g.cols * g.rows));
    this.prev = new Int32Array(max);
    this.seen = new Int32Array(max);
    this.queue = new Int32Array(max);
    this.stamp = 0;
  }

  /** Planta (rejilla) en la que está un punto, o null. */
  gridOf(pt) {
    for (const g of this.grids) {
      if (pt.x >= g.x0 && pt.y >= g.y0 && pt.x < g.x0 + g.cols * this.T && pt.y < g.y0 + g.rows * this.T) return g;
    }
    return null;
  }

  cellOf(g, x, y) {
    const cx = Math.max(0, Math.min(g.cols - 1, Math.floor((x - g.x0) / this.T)));
    const cy = Math.max(0, Math.min(g.rows - 1, Math.floor((y - g.y0) / this.T)));
    return cy * g.cols + cx;
  }

  center(g, cell) {
    const cx = cell % g.cols;
    const cy = (cell - cx) / g.cols;
    return { x: g.x0 + cx * this.T + this.T / 2, y: g.y0 + cy * this.T + this.T / 2 };
  }

  nearestOk(g, cell) {
    if (g.ok[cell]) return cell;
    const cx = cell % g.cols;
    const cy = (cell - cx) / g.cols;
    for (let r = 1; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || y < 0 || x >= g.cols || y >= g.rows) continue;
          const c = y * g.cols + x;
          if (g.ok[c]) return c;
        }
      }
    }
    return -1;
  }

  /**
   * Camino de (from) a (to) como lista de puntos. Si están en plantas
   * distintas, el camino lleva hasta la escalera adecuada (al pisarla, el
   * servidor cambia de planta y el bot vuelve a calcular).
   */
  path(from, to, maxSteps = 12000) {
    const gf = this.gridOf(from);
    const gt = this.gridOf(to);
    if (!gf || !gt) return null;
    let target = to;
    if (gf !== gt) {
      // escalera de esta planta que lleve a la planta del destino (la más cercana)
      let best = null;
      let bestD = Infinity;
      for (const s of this.map.stairs || []) {
        const zc = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
        if (this.gridOf(zc) !== gf || this.gridOf(s.to) !== gt) continue;
        const d = (zc.x - from.x) ** 2 + (zc.y - from.y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = zc;
        }
      }
      if (!best) return null;
      target = best;
    }
    return this.bfs(gf, from, target, maxSteps);
  }

  bfs(g, from, to, maxSteps) {
    const start = this.nearestOk(g, this.cellOf(g, from.x, from.y));
    const goal = this.nearestOk(g, this.cellOf(g, to.x, to.y));
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [{ x: to.x, y: to.y }];
    const stamp = ++this.stamp;
    const { cols, rows, ok } = g;
    const { prev, seen, queue } = this;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    seen[start] = stamp;
    prev[start] = -1;
    let found = false;
    let steps = 0;
    while (head < tail && steps++ < maxSteps) {
      const c = queue[head++];
      if (c === goal) {
        found = true;
        break;
      }
      const cx = c % cols;
      const cy = (c - cx) / cols;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
          const n = y * cols + x;
          if (seen[n] === stamp || !ok[n]) continue;
          // en diagonal, solo si las dos celdas rectas también son transitables (no cortar esquinas)
          if (dx && dy && (!ok[cy * cols + x] || !ok[y * cols + cx])) continue;
          seen[n] = stamp;
          prev[n] = c;
          queue[tail++] = n;
        }
      }
    }
    if (!found) return null;
    const out = [];
    for (let c = goal; c !== start && c !== -1; c = prev[c]) out.push(this.center(g, c));
    out.reverse();
    out[out.length - 1] = { x: to.x, y: to.y }; // el último punto, exacto
    return out;
  }

  /** Punto aleatorio transitable de la planta principal. */
  randomPoint(rand = Math.random) {
    const cells = this.map.spawnCells;
    return this.center(this.grids[0], cells[Math.floor(rand() * cells.length)]);
  }
}

/**
 * Dirección hacia el siguiente punto del camino. Va descartando los puntos ya
 * alcanzados. Devuelve {x, y} normalizado o null si no queda camino.
 */
function steer(pos, path) {
  while (path.length && (path[0].x - pos.x) ** 2 + (path[0].y - pos.y) ** 2 < 14 * 14) path.shift();
  // atajo: si el siguiente punto también está cerca, apuntar a él (movimiento menos "en zigzag")
  while (path.length > 1 && (path[1].x - pos.x) ** 2 + (path[1].y - pos.y) ** 2 < 44 * 44) path.shift();
  if (!path.length) return null;
  const dx = path[0].x - pos.x;
  const dy = path[0].y - pos.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

module.exports = { Nav, steer };
