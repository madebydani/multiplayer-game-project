/**
 * Generador procedural del bosque de HUNTED.
 *
 * generateMap(seed, playerCount) devuelve SIEMPRE el mismo mapa para la misma
 * semilla. El servidor genera el mapa y envía solo la semilla; cada cliente
 * lo vuelve a generar y compara un checksum para asegurarse de que coincide.
 *
 * IMPORTANTE para el determinismo: aquí solo se usan sumas, productos,
 * divisiones, Math.floor/round/sqrt/abs/min/max (exactos en todos los motores
 * JavaScript). No se usan Math.sin/cos/pow porque su redondeo puede variar
 * ligeramente entre navegadores.
 *
 * Pasos:
 *  1. Suelo de hierba con variantes.
 *  2. Puntos de interés (cabañas, hogueras, ruinas) separados entre sí.
 *  3. Caminos de tierra que conectan todos los puntos (árbol de expansión
 *     mínima + algún atajo), así el mapa siempre tiene rutas transitables.
 *  4. Claros alrededor de cada punto, donde se colocan las estructuras.
 *  5. Árboles y rocas con separación mínima: entre dos obstáculos siempre
 *     cabe un jugador, por lo que no se forman zonas cerradas.
 *  6. Relleno por inundación (flood fill) para calcular las celdas
 *     alcanzables: solo ahí aparecen jugadores y objetos.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants'), require('./rng'), require('./collision'));
  } else {
    root.HuntedShared = root.HuntedShared || {};
    const S = root.HuntedShared;
    S.MapGen = factory(S.C, S.RNG, S.Collision);
  }
})(typeof self !== 'undefined' ? self : this, function (C, RNG, Collision) {
  const T = C.TILE;
  const PR = C.PLAYER_RADIUS;
  const GAP = PR * 2 + 8; // hueco mínimo entre obstáculos (cabe un jugador holgado)

  /** Distancia entre superficies de dos formas (negativa/0 si se solapan). */
  function shapeGap(a, b) {
    if (a.t === 'c' && b.t === 'c') {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      return Math.sqrt(dx * dx + dy * dy) - a.r - b.r;
    }
    if (a.t === 'c') return Collision.distanceTo(b, a.x, a.y) - a.r;
    if (b.t === 'c') return Collision.distanceTo(a, b.x, b.y) - b.r;
    const gx = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w));
    const gy = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h));
    if (gx < 0 && gy < 0) return Math.max(gx, gy);
    return Math.sqrt(Math.max(0, gx) * Math.max(0, gx) + Math.max(0, gy) * Math.max(0, gy));
  }

  /** Rejilla auxiliar para comprobar separaciones rápido mientras se coloca. */
  function makePlacer(W, H) {
    const CELL = 128;
    const cols = Math.ceil(W / CELL) + 1;
    const rows = Math.ceil(H / CELL) + 1;
    const cells = [];
    for (let i = 0; i < cols * rows; i++) cells.push([]);
    const list = [];
    function cellsFor(s, pad) {
      const b = Collision.bounds(s);
      const out = [];
      const x0 = Math.max(0, Math.floor((b.x0 - pad) / CELL));
      const y0 = Math.max(0, Math.floor((b.y0 - pad) / CELL));
      const x1 = Math.min(cols - 1, Math.floor((b.x1 + pad) / CELL));
      const y1 = Math.min(rows - 1, Math.floor((b.y1 + pad) / CELL));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(y * cols + x);
      return out;
    }
    return {
      list,
      canPlace(s, gap, ignoreId) {
        const b = Collision.bounds(s);
        const edge = Math.max(gap, PR * 2 + 8);
        if (b.x0 < edge || b.y0 < edge || b.x1 > W - edge || b.y1 > H - edge) return false;
        const seen = new Set();
        if (ignoreId !== undefined) seen.add(ignoreId);
        const cs = cellsFor(s, gap);
        for (let i = 0; i < cs.length; i++) {
          const arr = cells[cs[i]];
          for (let j = 0; j < arr.length; j++) {
            const id = arr[j];
            if (seen.has(id)) continue;
            seen.add(id);
            if (shapeGap(s, list[id]) < gap) return false;
          }
        }
        return true;
      },
      add(s) {
        const id = list.length;
        list.push(s);
        cellsFor(s, 0).forEach((c) => cells[c].push(id));
        return id;
      },
    };
  }

  /**
   * Planta del instituto en casillas: pasillos LARGOS y rectos que cruzan el
   * edificio de lado a lado (vacíos, sin muebles), unidos por algunos pasillos
   * verticales, y aulas a los dos lados de cada pasillo, una detrás de otra,
   * cada una con su puerta.
   */
  function planSchool(rng, cols, rows) {
    const solid = new Uint8Array(cols * rows).fill(1);
    const corridor = new Uint8Array(cols * rows);
    const carve = (x, y, isCorr) => {
      if (x < 1 || y < 1 || x >= cols - 1 || y >= rows - 1) return;
      const i = y * cols + x;
      solid[i] = 0;
      if (isCorr) corridor[i] = 1;
    };
    const DEPTH = 7; // fondo de un aula, en casillas
    const SPACING = 2 * DEPTH + 6; // pasillo + aula + muro de fondo compartido + aula (= 20)
    const xL = 2;
    const xR = cols - 3;
    // pasillos horizontales (3 casillas de ancho) de punta a punta
    const hy = [];
    for (let y = DEPTH + 4; y + 2 <= rows - 2; y += SPACING) hy.push(y);
    hy.forEach((y) => {
      for (let x = xL; x <= xR; x++) for (let o = -1; o <= 1; o++) carve(x, y + o, true);
    });
    // pasillos verticales que unen cada par de pasillos horizontales (1 o 2)
    const verts = [];
    for (let k = 0; k < hy.length - 1; k++) {
      const n = rng.int(1, 2);
      const used = [];
      for (let j = 0; j < n; j++) {
        let vx = rng.int(6, cols - 7);
        for (let t = 0; t < 20 && used.some((u) => Math.abs(u - vx) < 16); t++) vx = rng.int(6, cols - 7);
        used.push(vx);
        for (let y = hy[k]; y <= hy[k + 1]; y++) for (let o = -1; o <= 1; o++) carve(vx + o, y, true);
        verts.push({ x: vx, y0: hy[k], y1: hy[k + 1] });
      }
    }
    // aulas a cada lado de cada pasillo horizontal
    const rooms = [];
    hy.forEach((cy) => {
      for (const side of ['up', 'down']) {
        const iy0 = side === 'up' ? cy - 2 - DEPTH : cy + 3; // interior (filas)
        const iy1 = side === 'up' ? cy - 2 : cy + 3 + DEPTH; // exclusivo
        if (iy0 < 2 || iy1 > rows - 2) continue;
        let x = xL + 1;
        while (x < xR - 6) {
          let x1 = Math.min(x + rng.int(8, 11), xR - 1);
          // si un pasillo vertical cruza esta franja, el aula termina antes (con su muro)
          // choca si el aula [x, x1) o su muro derecho (x1) pisa el pasillo vertical o su muro (v.x-2 ... v.x+2)
          const v = verts.find((q) => x <= q.x + 2 && x1 > q.x - 2 && !(q.y1 < iy0 || q.y0 > iy1));
          if (v) {
            if (v.x - 2 - x >= 6) x1 = v.x - 2;
            else {
              x = v.x + 3;
              continue;
            }
          }
          if (x1 - x < 6) break;
          if (rng.chance(0.12)) {
            x = x1 + 1; // almacén cerrado
            continue;
          }
          for (let y = iy0; y < iy1; y++) for (let xx = x; xx < x1; xx++) carve(xx, y, false);
          // puerta de 3 casillas hacia el pasillo
          const dx = rng.int(x, x1 - 3);
          const wy = side === 'up' ? iy1 : iy0 - 1;
          for (let xx = dx; xx < dx + 3; xx++) carve(xx, wy, false);
          rooms.push({
            x0: x, y0: iy0, x1, y1: iy1, side,
            doors: [{ side: side === 'up' ? 'bottom' : 'top', x: dx, y: wy, w: 3, h: 1 }],
            cx: (x + x1) / 2, cy: (iy0 + iy1) / 2,
          });
          x = x1 + 1; // muro de 1 casilla entre aulas
        }
      }
    });
    // puntos de referencia en los pasillos (luces, timbre)
    const junctions = [];
    hy.forEach((y) => {
      for (let x = xL + 4; x < xR - 2; x += 11) junctions.push({ x, y });
    });
    verts.forEach((v) => junctions.push({ x: v.x, y: Math.round((v.y0 + v.y1) / 2) }));
    return { solid, corridor, rooms, junctions, hy, verts, cols, rows };
  }

  /**
   * Instituto del modo normal: un recinto escolar abandonado que el bosque ha
   * rodeado. Composición fija (como un nivel diseñado a mano) con variaciones
   * por semilla. Todo en un único plano: los pabellones tienen tejado y se entra
   * por sus puertas, igual que en las casas del bosque.
   */
  function planYard(rng, cols, rows, big) {
    const M = 7; // anillo de bosque alrededor de la valla (casillas)
    const x0 = M * T, y0 = M * T, w = (cols - 2 * M) * T, h = (rows - 2 * M) * T;
    const j = (n) => rng.int(-n, n) * 16;
    const snap = (v) => Math.round(v / 16) * 16;
    const n = big ? 5 : 4;
    const RW = 240, RD = 192, CORR = 96, WT = 16;
    const aw = 2 * WT + n * RW + (n - 1) * WT, ah = 4 * WT + 2 * RD + CORR;
    const aul = { type: 'aulario', n, RW, RD, CORR, x: x0 + snap((w - aw) / 2) + j(2), y: y0 + snap(h * 0.35) + j(1), w: aw, h: ah };
    const gym = { type: 'gym', w: big ? 480 : 448, h: big ? 352 : 320 };
    gym.x = x0 + 96 + j(1);
    gym.y = y0 + 96 + j(1);
    const lib = { type: 'library', w: 384, h: 288 };
    lib.x = x0 + w - 96 - lib.w + j(1);
    lib.y = y0 + 112 + j(1);
    const din = { type: 'canteen', w: 416, h: 288 };
    din.x = x0 + 112 + j(1);
    din.y = y0 + h - 112 - din.h + j(1);
    const inf = { type: 'infirmary', w: 256, h: 224 };
    inf.x = x0 + w - 112 - inf.w + j(1);
    inf.y = y0 + h - 128 - inf.h + j(1);
    const court = { x: gym.x + gym.w + 80, y: y0 + 96, w: 0, h: 0 };
    court.w = lib.x - 80 - court.x;
    court.h = aul.y - 80 - court.y;
    const patio = { x: aul.x - 48, y: aul.y + ah, w: aw + 96, h: y0 + h - aul.y - ah };
    const ritual = { x: snap((aul.x + aw + x0 + w) / 2), y: snap((lib.y + lib.h + inf.y) / 2), r: 112 };
    const grove = { x: x0 + 48, y: gym.y + gym.h + 64, w: aul.x - 80 - x0 - 48, h: din.y - 64 - gym.y - gym.h - 64 };
    // Huecos de la valla: entrada principal, pista, lateral oeste y sendero al círculo
    const gates = [
      { side: 'bottom', at: patio.x + snap(patio.w / 2) - 96, len: 192, main: true },
      { side: 'top', at: court.x + snap(court.w / 2) - 64 + j(2), len: 128 },
      { side: 'left', at: grove.y + snap(grove.h / 2) - 64 + j(1), len: 128 },
      { side: 'right', at: ritual.y - 64, len: 128 },
    ];
    if (rng.chance(0.6)) gates.push({ side: 'top', at: lib.x + snap(lib.w / 2) - 48, len: 96, broken: true });
    return { compound: { x: x0, y: y0, w, h }, aul, gym, lib, din, inf, court, patio, ritual, grove, gates };
  }

  /** Convierte las casillas macizas en pocos rectángulos (agrupando por filas y columnas). */
  function rectsFromSolid(solid, cols, rows) {
    const used = new Uint8Array(cols * rows);
    const out = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        if (!solid[i] || used[i]) continue;
        let w = 1;
        while (x + w < cols && solid[i + w] && !used[i + w]) w++;
        let h = 1;
        grow: while (y + h < rows) {
          for (let k = 0; k < w; k++) if (!solid[(y + h) * cols + x + k] || used[(y + h) * cols + x + k]) break grow;
          h++;
        }
        for (let yy = 0; yy < h; yy++) for (let k = 0; k < w; k++) used[(y + yy) * cols + x + k] = 1;
        out.push({ x, y, w, h });
      }
    }
    return out;
  }

  function generateMap(seed, playerCount, opts) {
    opts = opts || {};
    const rng = RNG.createRng(seed);
    const big = playerCount >= 4;
    const isYard = opts.type === 'school' && opts.mode !== '67';
    const cols = isYard ? (big ? 96 : 84) : big ? 100 : 80;
    const rows = isYard ? (big ? 72 : 64) : big ? 75 : 60;
    const W = cols * T;
    const H = rows * T;

    // 0 libre, 1 camino, 2 claro/estructura
    const reserved = new Uint8Array(cols * rows);
    const ground = new Uint8Array(cols * rows);
    for (let i = 0; i < ground.length; i++) ground[i] = rng.int(0, 3);

    // Tipo de mapa: 'forest' (bosque oscuro) o 'village' (pueblo en ruinas)
    const village = opts.type === 'village';
    const school = opts.type === 'school';
    const yard = isYard ? planYard(rng, cols, rows, big) : null; // instituto del modo normal
    const pois = [];
    const pathCells = [];
    let schoolPlans = null;

    if (yard) {
      // el recinto, sus caminos y sus pabellones se construyen más abajo
    } else if (school) {
      // ---------- Instituto de HUNTED 67: pasillos largos y aulas ----------
      const plan0 = planSchool(rng, cols, rows);
      schoolPlans = { plan0 }; // una sola planta: todo pasillos y aulas
      for (let i = 0; i < cols * rows; i++) {
        if (plan0.corridor[i]) {
          reserved[i] = 1;
          pathCells.push(i);
        } else if (plan0.solid[i]) reserved[i] = 3; // dentro de los muros
      }
      plan0.rooms.forEach((r) => pois.push({ x: Math.round(r.cx * T), y: Math.round(r.cy * T), kind: 'room', room: r }));
      const mid = plan0.junctions.slice().sort((a, b) => (a.x - cols / 2) ** 2 + (a.y - rows / 2) ** 2 - ((b.x - cols / 2) ** 2 + (b.y - rows / 2) ** 2))[0];
      pois.push({ x: mid.x * T + T / 2, y: mid.y * T + T / 2, kind: 'hall' });
      pois.push({ x: 0, y: 0, kind: 'school' });
    } else if (village) {
      // ---------- Pueblo: calles en cuadrícula y manzanas ----------
      function markCell(cx, cy) {
        if (cx < 1 || cy < 1 || cx >= cols - 1 || cy >= rows - 1) return;
        const i = cy * cols + cx;
        if (reserved[i] !== 1) {
          reserved[i] = 1;
          pathCells.push(i);
        }
      }
      // líneas de calle repartidas de forma regular (con un pequeño desplazamiento)
      function lines(total, step) {
        const n = Math.max(2, Math.floor((total - 10) / step));
        const spacing = (total - 10) / n;
        const out = [];
        for (let k = 0; k <= n; k++) {
          const jitter = k === 0 || k === n ? 0 : rng.int(-1, 1);
          out.push(Math.round(5 + k * spacing) + jitter);
        }
        return out;
      }
      const xs = lines(cols, 17);
      const ys = lines(rows, 14);
      xs.forEach((x) => {
        for (let cy = ys[0] - 1; cy <= ys[ys.length - 1] + 1; cy++) for (let o = -1; o <= 1; o++) markCell(x + o, cy);
      });
      ys.forEach((y) => {
        for (let cx = xs[0] - 1; cx <= xs[xs.length - 1] + 1; cx++) for (let o = -1; o <= 1; o++) markCell(cx, y + o);
      });
      // manzanas entre calles
      const blocks = [];
      for (let i = 0; i < xs.length - 1; i++) {
        for (let j = 0; j < ys.length - 1; j++) {
          const bx = (xs[i] + 2) * T;
          const by = (ys[j] + 2) * T;
          const bw = (xs[i + 1] - xs[i] - 3) * T;
          const bh = (ys[j + 1] - ys[j] - 3) * T;
          blocks.push({ x: bx, y: by, w: bw, h: bh, cx: Math.round(bx + bw / 2), cy: Math.round(by + bh / 2) });
        }
      }
      const d2 = (a, b) => (a.cx - b.cx) * (a.cx - b.cx) + (a.cy - b.cy) * (a.cy - b.cy);
      const center = { cx: W / 2, cy: H / 2 };
      const sorted = blocks.slice().sort((a, b) => d2(a, center) - d2(b, center));
      const plaza = sorted[0];
      const rest = sorted.slice(1);
      const hall = rest.shift(); // Ayuntamiento (la "mansión" del pueblo), junto a la plaza
      rest.sort((a, b) => d2(b, plaza) - d2(a, plaza));
      const crater = rest.shift(); // el más lejano: cráter con el Tótem
      rng.shuffle(rest);
      const camps = rest.splice(0, 2);
      pois.push({ x: hall.cx, y: hall.cy, kind: 'mansion', block: hall });
      pois.push({ x: plaza.cx, y: plaza.cy, kind: 'plaza', block: plaza });
      pois.push({ x: crater.cx, y: crater.cy, kind: 'stones', block: crater });
      camps.forEach((b) => pois.push({ x: b.cx, y: b.cy, kind: 'camp', block: b }));
      rest.forEach((b) => pois.push({ x: b.cx, y: b.cy, kind: 'ruinblock', block: b }));
      // la plaza y el ayuntamiento quedan despejados
      [plaza, hall].forEach((b) => {
        for (let cy = Math.floor(b.y / T); cy < Math.floor((b.y + b.h) / T); cy++) {
          for (let cx = Math.floor(b.x / T); cx < Math.floor((b.x + b.w) / T); cx++) if (reserved[cy * cols + cx] === 0) reserved[cy * cols + cx] = 2;
        }
      });
    } else {
    // ---------- 2. Puntos de interés ----------
    const poiWanted = big ? 10 : 7;
    const minPoi = big ? 560 : 500;
    for (let a = 0; a < 3000 && pois.length < poiWanted; a++) {
      const x = Math.round(rng.range(260, W - 260));
      const y = Math.round(rng.range(260, H - 260));
      let ok = true;
      for (let k = 0; k < pois.length; k++) {
        const p = pois[k];
        const dx = p.x - x;
        const dy = p.y - y;
        // El primer punto será la mansión (muy grande): se deja más espacio a su alrededor
        const min = k === 0 ? minPoi + 220 : minPoi;
        if (dx * dx + dy * dy < min * min) {
          ok = false;
          break;
        }
      }
      if (ok) pois.push({ x, y, kind: 'ruins' });
    }
    // 1 mansión de dos pisos + casas en las que se puede entrar (2 o 3)
    const houseCount = big ? 3 : 2;
    const cabins = big ? 2 : 1;
    pois.forEach((p, i) => {
      if (i === 0) p.kind = 'mansion';
      else if (i < 1 + houseCount) p.kind = 'house';
      else if (i < 1 + houseCount + cabins) p.kind = 'cabin';
      else if (i < 1 + houseCount + cabins + 2) p.kind = 'camp';
      else p.kind = i % 2 === 0 ? 'ruins' : 'stones';
    });
    // Siempre hay un círculo de piedras: en su centro está el Tótem de los monstruos
    if (pois.length > 1 && !pois.some((p) => p.kind === 'stones')) pois[pois.length - 1].kind = 'stones';

    // ---------- 3. Caminos ----------
    function markPath(cx, cy) {
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox !== 0 && oy !== 0 && rng.chance(0.5)) continue; // bordes irregulares
          const x = cx + ox;
          const y = cy + oy;
          if (x < 1 || y < 1 || x >= cols - 1 || y >= rows - 1) continue;
          const i = y * cols + x;
          if (reserved[i] !== 1) {
            reserved[i] = 1;
            pathCells.push(i);
          }
        }
      }
    }
    function carve(a, b) {
      let cx = Math.floor(a.x / T);
      let cy = Math.floor(a.y / T);
      const tx = Math.floor(b.x / T);
      const ty = Math.floor(b.y / T);
      let guard = 0;
      while ((cx !== tx || cy !== ty) && guard++ < 6000) {
        const ddx = tx - cx;
        const ddy = ty - cy;
        if (rng.chance(0.18)) {
          // pequeño desvío perpendicular para que el camino serpentee
          if (Math.abs(ddx) > Math.abs(ddy)) cy += rng.chance(0.5) ? 1 : -1;
          else cx += rng.chance(0.5) ? 1 : -1;
          cx = Math.max(2, Math.min(cols - 3, cx));
          cy = Math.max(2, Math.min(rows - 3, cy));
        } else if (rng.next() * (Math.abs(ddx) + Math.abs(ddy)) < Math.abs(ddx)) cx += Math.sign(ddx);
        else cy += Math.sign(ddy);
        markPath(cx, cy);
      }
    }
    // Árbol de expansión mínima (Prim) para conectar todos los puntos
    const inTree = [0];
    const edges = [];
    while (inTree.length < pois.length) {
      let best = null;
      for (const i of inTree) {
        for (let j = 0; j < pois.length; j++) {
          if (inTree.includes(j)) continue;
          const dx = pois[i].x - pois[j].x;
          const dy = pois[i].y - pois[j].y;
          const d = dx * dx + dy * dy;
          if (!best || d < best.d) best = { i, j, d };
        }
      }
      inTree.push(best.j);
      edges.push(best);
    }
    // Un par de atajos extra para que haya rutas alternativas (bucles)
    for (let k = 0; k < 2 && pois.length > 3; k++) {
      const i = rng.int(0, pois.length - 1);
      let j = rng.int(0, pois.length - 1);
      if (i === j) j = (j + 1) % pois.length;
      edges.push({ i, j });
    }
    edges.forEach((e) => carve(pois[e.i], pois[e.j]));
    } // fin del bosque

    // ---------- 4. Claros ----------
    pois.forEach((p) => {
      if (p.kind === 'ruinblock' || p.kind === 'plaza') return; // el pueblo gestiona sus manzanas
      if (p.kind === 'room' || p.kind === 'hall' || p.kind === 'school') return; // el instituto también
      const rr = p.kind === 'mansion' ? 10 : p.kind === 'house' ? 8 : p.kind === 'cabin' ? 6 : p.kind === 'camp' ? 5 : 4;
      const pcx = Math.floor(p.x / T);
      const pcy = Math.floor(p.y / T);
      for (let y = -rr; y <= rr; y++) {
        for (let x = -rr; x <= rr; x++) {
          if (x * x + y * y > rr * rr) continue;
          const cx = pcx + x;
          const cy = pcy + y;
          if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
          const i = cy * cols + cx;
          if (reserved[i] === 0) reserved[i] = 2;
        }
      }
    });

    // ---------- Estructuras ----------
    const placer = makePlacer(W, H);
    const props = [];
    const lights = [];
    function addObstacle(shape, prop) {
      const id = placer.add(shape);
      if (prop) {
        prop.o = id;
        props.push(prop);
      }
      return id;
    }
    function tryPlace(shape, prop, gap, ignoreId) {
      if (!placer.canPlace(shape, gap === undefined ? GAP : gap, ignoreId)) return -1;
      return addObstacle(shape, prop);
    }

    // ---------- Casas, mansión y su piso superior ----------
    const houses = []; // interiores: casas, planta baja y piso de la mansión
    const totems = []; // Tótem del bosque (recarga el Sprint de los monstruos)
    const stairs = []; // zonas de escalera: al pisarlas te llevan a "to"
    const hides = []; // escondites: armarios, troncos huecos, pajares, arcones
    function addHide(kind, shape) {
      hides.push(Object.assign({ id: hides.length, kind }, shape));
    }
    const schoolBushes = [];
    const indoor = []; // decoración interior sin colisión (alfombras, sillas...)
    const WT = 16; // grosor de pared
    const DOOR = 80; // ancho de puerta (casi 3 veces el diámetro del jugador)
    const UPPER_GAP = 300; // el piso de arriba se dibuja debajo del bosque
    const upperY = H + UPPER_GAP;

    function reserveRect(x, y, w, h, value) {
      for (let ty = Math.floor(y / T); ty <= Math.floor((y + h) / T); ty++) {
        for (let tx = Math.floor(x / T); tx <= Math.floor((x + w) / T); tx++) {
          if (tx >= 0 && ty >= 0 && tx < cols && ty < rows) reserved[ty * cols + tx] = value;
        }
      }
    }
    /** Cuatro paredes con huecos para las puertas. Devuelve los rectángulos de las puertas. */
    function buildWalls(x, y, w, h, doors, style) {
      const sides = {
        top: { x, y, len: w, horiz: true },
        bottom: { x, y: y + h - WT, len: w, horiz: true },
        left: { x, y: y + WT, len: h - 2 * WT, horiz: false },
        right: { x: x + w - WT, y: y + WT, len: h - 2 * WT, horiz: false },
      };
      const doorRects = [];
      Object.keys(sides).forEach((name) => {
        const sd = sides[name];
        const gaps = doors.filter((d) => d.side === name).sort((a, b) => a.at - b.at);
        const segs = [];
        let cur = 0;
        gaps.forEach((g) => {
          segs.push([cur, g.at]);
          cur = g.at + g.len;
          doorRects.push(sd.horiz ? { x: sd.x + g.at, y: sd.y, w: g.len, h: WT } : { x: sd.x, y: sd.y + g.at, w: WT, h: g.len });
        });
        segs.push([cur, sd.len]);
        segs.forEach(([a, b]) => {
          if (b - a <= 0) return;
          const r = sd.horiz ? { x: sd.x + a, y: sd.y, w: b - a, h: WT } : { x: sd.x, y: sd.y + a, w: WT, h: b - a };
          addObstacle({ t: 'r', x: r.x, y: r.y, w: r.w, h: r.h }, { type: 'hwall', x: r.x, y: r.y, w: r.w, h: r.h, style: style || 'log' });
        });
      });
      // Delante y detrás de cada puerta queda una zona libre: ni árboles ni escombros pueden taparla
      doorRects.forEach((d) => reserveRect(d.x - 48, d.y - 48, d.w + 96, d.h + 96, 3));
      return doorRects;
    }
    /**
     * Ayudante para amueblar un interior con coordenadas relativas a la casa.
     * Con flip=true todo se refleja horizontalmente (variedad sin más plantillas).
     * Los muebles con colisión van pegados a las paredes para no cortar el paso.
     */
    function room(hx, hy, hw, flip) {
      const ax = (rx, rw) => Math.round(flip ? hx + hw - rx - (rw || 0) : hx + rx);
      return {
        furn(sub, rx, ry, rw, rh) {
          const r = { x: ax(rx, rw), y: hy + ry, w: rw, h: rh };
          addObstacle({ t: 'r', x: r.x, y: r.y, w: r.w, h: r.h }, { type: 'furn', sub, x: r.x, y: r.y, w: r.w, h: r.h, flip });
          if (sub === 'wardrobe') addHide('wardrobe', { t: 'r', x: r.x, y: r.y, w: r.w, h: r.h });
        },
        deco(type, rx, ry, rot) {
          indoor.push({ type, x: ax(rx), y: hy + ry, rot: flip ? -(rot || 0) : rot || 0 });
        },
        pos(rx, ry) {
          return { x: ax(rx), y: hy + ry };
        },
        rect(rx, ry, rw, rh) {
          return { x: ax(rx, rw), y: hy + ry, w: rw, h: rh };
        },
      };
    }

    if (yard) {
      // ---------- Instituto: recinto escolar abandonado dentro del bosque ----------
      const Y = yard;
      const OFFS9 = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
      const j = (k) => rng.int(-k, k) * 16;
      /** Pieza del instituto. Sin gap se coloca tal cual (pegada a la pared). */
      const sch = (kind, s, extra, gap) => {
        const shape = s.r !== undefined ? { t: 'c', x: s.x, y: s.y, r: s.r } : { t: 'r', x: s.x, y: s.y, w: s.w, h: s.h };
        const prop = Object.assign({ type: 'sch', kind }, s, extra || {});
        return gap === undefined ? addObstacle(shape, prop) : tryPlace(shape, prop, gap);
      };
      const inner = (x, y, w, h) => addObstacle({ t: 'r', x, y, w, h }, { type: 'hwall', x, y, w, h, style: 'inner' });
      const deco = (type, x, y, rot) => indoor.push({ type, x: Math.round(x), y: Math.round(y), rot: rot || 0 });
      const locker = (x, y, dir, area) => {
        const shape = { t: 'r', x, y, w: dir === 'left' || dir === 'right' ? 20 : 30, h: dir === 'left' || dir === 'right' ? 30 : 20 };
        addObstacle(shape, { type: 'locker', x, y, w: shape.w, h: shape.h, dir });
        addHide('locker', Object.assign({}, shape, { area }));
      };
      /** Punto libre para un cofre, cerca de (ox, oy) y dentro de la zona. */
      const freeSpot = (area, ox, oy, away) => {
        for (const d of [0, 24, 48, 72, 96, 120, 144]) {
          for (const [u, v] of OFFS9) {
            const px = Math.round(ox + u * d);
            const py = Math.round(oy + v * d);
            if (px < area.x + 34 || py < area.y + 34 || px > area.x + area.w - 34 || py > area.y + area.h - 34) continue;
            if (away && (px - away.x) * (px - away.x) + (py - away.y) * (py - away.y) < 80 * 80) continue;
            if (placer.canPlace({ t: 'c', x: px, y: py, r: 22 }, 4)) return { x: px, y: py };
          }
        }
        return { x: Math.round(ox), y: Math.round(oy) };
      };
      const scatter = (area, count, types) => {
        for (let k = 0; k < count * 3 && count > 0; k++) {
          const px = rng.int(area.x + 14, area.x + area.w - 14);
          const py = rng.int(area.y + 14, area.y + area.h - 14);
          if (!placer.canPlace({ t: 'c', x: px, y: py, r: 9 }, 0)) continue;
          deco(rng.pick(types), px, py, rng.range(-3.1, 3.1));
          count--;
        }
      };
      /** Pabellón con tejado: paredes de ladrillo, puertas y zonas interiores. */
      const wing = (b, doors) => {
        const ds = buildWalls(b.x, b.y, b.w, b.h, doors, 'brick');
        reserveRect(b.x, b.y, b.w, b.h, 3);
        const house = { id: houses.length, kind: 'wing', type: b.type, x: b.x, y: b.y, w: b.w, h: b.h, wt: WT, doors: ds, rooms: [], v: houses.length % 2 };
        houses.push(house);
        pois.push({ x: b.x + Math.round(b.w / 2), y: b.y + Math.round(b.h / 2), kind: 'room' });
        return house;
      };
      const interior = (b) => ({ x: b.x + WT, y: b.y + WT, w: b.w - 2 * WT, h: b.h - 2 * WT });

      // Todo el recinto es un claro: el bosque queda fuera de la valla
      const C0 = Y.compound;
      reserveRect(C0.x, C0.y, C0.w - 1, C0.h - 1, 2);

      // ---- Aulario: pasillo largo de punta a punta y aulas a los dos lados
      const A = Y.aul;
      const { n, RW, RD, CORR } = A;
      const corrY = A.y + 2 * WT + RD;
      const vi = Math.floor(n / 2); // vestíbulo (sur)
      const pi = rng.chance(0.5) ? vi - 1 : vi + 1; // paso hacia la pista (norte)
      const aul = wing(A, [
        { side: 'left', at: WT + RD, len: CORR },
        { side: 'right', at: WT + RD, len: CORR },
        { side: 'bottom', at: WT + vi * (RW + WT) + (RW - 96) / 2, len: 96 },
        { side: 'top', at: WT + pi * (RW + WT) + (RW - 96) / 2, len: 96 },
      ]);
      aul.rooms.push({ type: 'corridor', x: A.x + WT, y: corrY, w: A.w - 2 * WT, h: CORR });
      const gaps = [[], []];
      let lockers = 0;
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < n; i++) {
          const rx = A.x + WT + i * (RW + WT);
          const ry = row ? corrY + CORR + WT : A.y + WT;
          const area = { x: rx, y: ry, w: RW, h: RD };
          const special = row ? i === vi : i === pi;
          if (i < n - 1) inner(rx + RW, ry, WT, RD);
          if (special) {
            gaps[row].push([rx, rx + RW]);
            aul.rooms.push(Object.assign({ type: 'hall' }, area));
            continue;
          }
          aul.rooms.push(Object.assign({ type: 'classroom' }, area));
          const doorLeft = rng.chance(0.5);
          const dx = doorLeft ? rx + 24 : rx + RW - 24 - 64;
          gaps[row].push([dx, dx + 64]);
          const top = row === 0; // la pared exterior queda arriba en las aulas del norte
          deco('sch_board', rx + RW / 2 + j(1), top ? ry + 6 : ry + RD - 6, top ? 0 : Math.PI);
          sch('tdesk', { x: rx + RW / 2 - 32 + j(1), y: top ? ry + 40 : ry + RD - 68, w: 64, h: 28 }, null, 40);
          // pupitres amontonados en la esquina del lado del pasillo
          if (rng.chance(0.75)) sch('pile', { x: doorLeft ? rx + RW - 66 : rx, y: top ? ry + RD - 54 : ry, w: 66, h: 54 }, { v: rng.int(0, 2), flip: doorLeft });
          for (const fx of [0.2, 0.62]) {
            if (rng.chance(0.3)) continue;
            sch('desk', { x: Math.round(rx + RW * fx), y: top ? ry + 108 : ry + RD - 132, w: 56, h: 24 }, { v: rng.int(0, 2) }, 40);
          }
          if (lockers < (n > 4 ? 5 : 4) && rng.chance(0.6)) {
            locker(doorLeft ? rx : rx + RW - 30, top ? ry : ry + RD - 20, top ? 'down' : 'up', area);
            lockers++;
          }
          scatter(area, rng.int(2, 4), ['sch_chair', 'sch_chair', 'sch_paper', 'sch_book']);
          if (rng.chance(0.3)) lights.push({ x: rx + RW / 2, y: ry + RD / 2, r: 150, kind: 'fluor' });
        }
      }
      const runWall = (y, list) => {
        let cur = A.x + WT;
        list.sort((a, b) => a[0] - b[0]).forEach(([g0, g1]) => {
          if (g0 > cur) inner(cur, y, g0 - cur, WT);
          cur = g1;
        });
        if (A.x + A.w - WT > cur) inner(cur, y, A.x + A.w - WT - cur, WT);
      };
      runWall(A.y + WT + RD, gaps[0]);
      runWall(corrY + CORR, gaps[1]);
      const hallS = aul.rooms.find((r) => r.type === 'hall' && r.y > corrY);
      const hallN = aul.rooms.find((r) => r.type === 'hall' && r.y < corrY);
      deco('sch_trophy', hallS.x + 40, hallS.y + RD - 34, 0);
      aul.chest = freeSpot(hallS, hallS.x + RW / 2, hallS.y + RD / 2 - 8);
      aul.mchest = freeSpot(hallN, hallN.x + RW / 2, hallN.y + RD / 2);
      for (let k = 1; k <= 3; k++) {
        const lx = A.x + Math.round((A.w * k) / 4);
        lights.push({ x: lx, y: corrY + CORR / 2, r: k === 2 ? 220 : 170, kind: k === 2 ? 'lamp' : 'fluor' });
      }
      scatter({ x: A.x + WT, y: corrY, w: A.w - 2 * WT, h: CORR }, n * 2, ['sch_paper', 'sch_paper', 'sch_book']);

      // ---- Gimnasio
      const G = Y.gym;
      const gym = wing(G, [
        { side: 'bottom', at: Math.round((G.w - 96) / 2), len: 96 },
        { side: 'right', at: Math.round((G.h - 2 * WT - 96) / 2), len: 96 },
      ]);
      const gIn = interior(G);
      gym.rooms.push(Object.assign({ type: 'gym' }, gIn));
      for (let k = 0; k < 3; k++) locker(gIn.x + 24 + k * 32, gIn.y, 'down', gIn);
      sch('gbench', { x: gIn.x, y: gIn.y + Math.round(gIn.h / 2) - 48, w: 22, h: 96 });
      sch('plinth', { x: gIn.x + Math.round(gIn.w * 0.3), y: gIn.y + Math.round(gIn.h * 0.55), w: 52, h: 34 }, null, 40);
      deco('sch_mat', gIn.x + Math.round(gIn.w * 0.62), gIn.y + 70, 0.08);
      deco('sch_mat', gIn.x + Math.round(gIn.w * 0.66), gIn.y + gIn.h - 64, -0.12);
      deco('sch_hoop', gIn.x + 6, gIn.y + Math.round(gIn.h / 2), Math.PI / 2);
      deco('sch_hoop', gIn.x + gIn.w - 6, gIn.y + Math.round(gIn.h / 2), -Math.PI / 2);
      scatter(gIn, 3, ['sch_ball', 'sch_ball', 'sch_paper']);
      gym.chest = freeSpot(gIn, gIn.x + Math.round(gIn.w * 0.72), gIn.y + Math.round(gIn.h * 0.42));
      gym.mchest = freeSpot(gIn, G.x + Math.round(G.w / 2), gIn.y + gIn.h - 40, gym.chest);
      lights.push({ x: G.x + Math.round(G.w / 2), y: G.y + Math.round(G.h / 2), r: 230, kind: 'fluor' });

      // ---- Biblioteca: estanterías que cortan la visión
      const L = Y.lib;
      const lib = wing(L, [
        { side: 'bottom', at: L.w - 64 - 96, len: 96 },
        { side: 'left', at: Math.round((L.h - 2 * WT) / 2) - 48, len: 96 },
      ]);
      const lIn = interior(L);
      lib.rooms.push(Object.assign({ type: 'library' }, lIn));
      for (const sx of [112, 196, 280]) sch('shelf', { x: L.x + sx, y: L.y + 72 + j(1), w: 28, h: 128 }, { v: rng.int(0, 2) }, 40);
      sch('counter', { x: lIn.x, y: lIn.y + lIn.h - 30, w: 96, h: 30 }, { v: 1 });
      locker(lIn.x + lIn.w - 30, lIn.y, 'down', lIn);
      scatter(lIn, 5, ['sch_book', 'sch_book', 'sch_paper', 'sch_chair']);
      lib.chest = freeSpot(lIn, L.x + 252, L.y + 150);
      lib.mchest = freeSpot(lIn, lIn.x + 40, L.y + Math.round(L.h / 2), lib.chest);
      lights.push({ x: L.x + Math.round(L.w / 2), y: L.y + Math.round(L.h / 2), r: 190, kind: 'lamp' });

      // ---- Comedor
      const D = Y.din;
      const din = wing(D, [
        { side: 'top', at: D.w - 64 - 96, len: 96 },
        { side: 'right', at: Math.round((D.h - 2 * WT) / 2) - 48, len: 96 },
      ]);
      const dIn = interior(D);
      din.rooms.push(Object.assign({ type: 'canteen' }, dIn));
      sch('counter', { x: dIn.x, y: dIn.y + 40, w: 30, h: 176 }, { v: 0 });
      for (const ty of [72, 160]) sch('table', { x: D.x + 112 + j(1), y: dIn.y + ty, w: 176, h: 36 }, { v: rng.int(0, 1) }, 40);
      scatter(dIn, 5, ['sch_tray', 'sch_tray', 'sch_chair', 'sch_paper']);
      din.chest = freeSpot(dIn, D.x + 200, D.y + 150);
      din.mchest = freeSpot(dIn, dIn.x + dIn.w - 40, dIn.y + 40, din.chest);
      lights.push({ x: D.x + Math.round(D.w / 2), y: D.y + Math.round(D.h / 2), r: 190, kind: 'lamp' });
      // provisiones y contenedores junto a la cocina
      for (const k of [0, 1]) sch('bin', { x: D.x + 24 + k * 72, y: D.y - 92, w: 60, h: 38 }, { v: k }, 36);
      tryPlace({ t: 'r', x: D.x + D.w + 40, y: D.y + 24, w: 28, h: 28 }, { type: 'crate', x: D.x + D.w + 40, y: D.y + 24, w: 28, h: 28 });
      tryPlace({ t: 'c', x: D.x + D.w + 54, y: D.y + D.h - 40, r: 13 }, { type: 'barrel', x: D.x + D.w + 54, y: D.y + D.h - 40, r: 13 });

      // ---- Enfermería: guarda el cofre raro (Botiquín)
      const I = Y.inf;
      const inf = wing(I, [
        { side: 'left', at: Math.round((I.h - 2 * WT) / 2) - 48, len: 96 },
        { side: 'top', at: 48, len: 96 },
      ]);
      const iIn = interior(I);
      inf.rooms.push(Object.assign({ type: 'infirmary' }, iIn));
      sch('bed', { x: iIn.x + iIn.w - 72, y: iIn.y + 16, w: 72, h: 36 }, { v: 0 });
      sch('bed', { x: iIn.x + iIn.w - 72, y: iIn.y + iIn.h - 52, w: 72, h: 36 }, { v: 1 });
      sch('cabinet', { x: iIn.x, y: iIn.y + iIn.h - 26, w: 64, h: 26 });
      scatter(iIn, 3, ['sch_paper', 'sch_bottle', 'sch_bottle']);
      inf.chest = freeSpot(iIn, I.x + Math.round(I.w / 2) + 8, I.y + Math.round(I.h / 2));
      inf.rare = true;
      inf.mchest = freeSpot(iIn, iIn.x + 96, iIn.y + 40, inf.chest);
      lights.push({ x: I.x + Math.round(I.w / 2), y: I.y + Math.round(I.h / 2), r: 160, kind: 'fluor' });

      // ---- Valla oxidada con huecos (entrada principal, pista, oeste y sendero del círculo)
      const fence = (x, y, w, h) => sch('fence', { x, y, w, h });
      const sideRun = (side, from, to, fixed) => {
        let cur = from;
        Y.gates.filter((g) => g.side === side).sort((a, b) => a.at - b.at).forEach((g) => {
          if (g.at > cur) side === 'top' || side === 'bottom' ? fence(cur, fixed, g.at - cur, 12) : fence(fixed, cur, 12, g.at - cur);
          cur = g.at + g.len;
        });
        if (to > cur) side === 'top' || side === 'bottom' ? fence(cur, fixed, to - cur, 12) : fence(fixed, cur, 12, to - cur);
      };
      sideRun('top', C0.x - 6, C0.x + C0.w + 6, C0.y - 6);
      sideRun('bottom', C0.x - 6, C0.x + C0.w + 6, C0.y + C0.h - 6);
      sideRun('left', C0.y + 6, C0.y + C0.h - 6, C0.x - 6);
      sideRun('right', C0.y + 6, C0.y + C0.h - 6, C0.x + C0.w - 6);
      // Senderos de tierra: de cada hueco al borde del mapa
      Y.trails = Y.gates.map((g) => {
        const mid = g.at + Math.round(g.len / 2);
        const bend = j(3);
        if (g.side === 'bottom') return [[mid, C0.y + C0.h - 24], [mid + bend, C0.y + C0.h + 120], [mid + bend * 2, H + 40]];
        if (g.side === 'top') return [[mid, C0.y + 24], [mid + bend, C0.y - 120], [mid + bend * 2, -40]];
        if (g.side === 'left') return [[C0.x + 24, mid], [C0.x - 120, mid + bend], [-40, mid + bend * 2]];
        return [[C0.x + C0.w - 24, mid], [C0.x + C0.w + 120, mid + bend], [W + 40, mid + bend * 2]];
      });
      const R0 = Y.ritual;
      Y.trails.push([[C0.x + C0.w - 24, R0.y], [R0.x + R0.r + 40, R0.y + 16]]);

      // ---- Pista deportiva: canastas y la hoguera de pupitres
      const P = Y.court;
      sch('hoop', { x: P.x + 20, y: P.y + Math.round(P.h / 2) - 28, w: 16, h: 56 }, { dir: 'right' });
      sch('hoop', { x: P.x + P.w - 36, y: P.y + Math.round(P.h / 2) - 28, w: 16, h: 56 }, { dir: 'left' });
      const fx = P.x + Math.round(P.w / 2) + j(3);
      const fy = P.y + Math.round(P.h / 2) + j(1);
      tryPlace({ t: 'c', x: fx, y: fy, r: 18 }, { type: 'campfire', x: fx, y: fy, r: 18, school: true }, 0);
      lights.push({ x: fx, y: fy, r: 300, kind: 'fire' });
      for (const k of [-1, 1]) {
        sch('bench', { x: fx - 36 + k * 18, y: fy + k * 86 - 10, w: 72, h: 20 }, { v: k > 0 ? 1 : 0 }, 30);
        deco('sch_chair', fx + k * 64, fy - k * 30, k * 1.9);
        deco('scorch', fx + k * 22, fy + 8, k);
      }

      // ---- Patio: árboles en alcorques, farolas, bancos, mástil y el autobús
      const Q = Y.patio;
      const door = (h, side) => h.doors.find((d) => (side === 'bottom' ? d.y >= h.y + h.h - WT : side === 'top' ? d.y === h.y : side === 'left' ? d.x === h.x : d.x >= h.x + h.w - WT));
      const sDoor = door(aul, 'bottom');
      const busV = rng.int(0, 1);
      for (const [bx, by] of [[Q.x + 32 + j(1), Q.y + Q.h - 140], [Q.x + 48, Q.y + Q.h - 160], [Q.x + Q.w - 280, Q.y + Q.h - 140], [Q.x + 64, Q.y + Q.h - 200]]) {
        if (sch('bus', { x: bx, y: by, w: 232, h: 76 }, { v: busV }, 40) >= 0) break;
      }
      for (const [u, v] of [[0.12, 0.3], [0.88, 0.3], [0.7, 0.78], [0.3, 0.45]]) {
        const tx = Q.x + Math.round(Q.w * u) + j(1);
        const ty = Q.y + Math.round(Q.h * v) + j(1);
        tryPlace({ t: 'c', x: tx, y: ty, r: 18 }, { type: 'tree', x: tx, y: ty, r: 18, canopy: rng.int(54, 66), v: rng.int(0, 3), planter: true }, 43);
      }
      for (const [u, v] of [[0.3, 0.18], [0.7, 0.18], [0.3, 0.62], [0.88, 0.62]]) {
        const lx = Q.x + Math.round(Q.w * u);
        const ly = Q.y + Math.round(Q.h * v);
        if (sch('lamp', { x: lx, y: ly, r: 8 }, null, 36) >= 0) lights.push({ x: lx, y: ly, r: 230, kind: 'lamp' });
      }
      for (let k = 0; k < 8; k++) {
        const vertical = rng.chance(0.3);
        const bx = rng.int(Q.x + 60, Q.x + Q.w - 120);
        const by = rng.int(Q.y + 90, Q.y + Q.h - 120);
        sch('bench', { x: bx, y: by, w: vertical ? 20 : 72, h: vertical ? 72 : 20 }, { v: rng.int(0, 1) }, 44);
      }
      sch('flag', { x: sDoor.x + sDoor.w + 92, y: sDoor.y + 92, r: 7 }, null, 30);
      sch('fountain', { x: sDoor.x - 84, y: sDoor.y + 84, r: 11 }, null, 30);
      pois.push({ x: Q.x + Math.round(Q.w / 2), y: Q.y + Math.round(Q.h * 0.55), kind: 'hall' });

      // ---- Arboleda del oeste: cobertizo de bicicletas y árboles crecidos
      const Gr = Y.grove;
      sch('shed', { x: Gr.x + 32, y: Gr.y + Math.round(Gr.h / 2) - 88, w: 48, h: 176 }, null, 40);
      for (let k = 0; k < 40; k++) {
        const tx = rng.int(Gr.x + 30, Gr.x + Gr.w - 30);
        const ty = rng.int(Gr.y + 30, Gr.y + Gr.h - 30);
        const r = rng.int(14, 20);
        if (tryPlace({ t: 'c', x: tx, y: ty, r }, { type: 'tree', x: tx, y: ty, r, canopy: rng.int(42, 62), v: rng.int(0, 3) }, 48) >= 0 && k % 3 === 0) schoolBushes.push({ x: tx + 26, y: ty + 30, r: 22, v: rng.int(0, 2) });
      }

      // ---- Círculo de pupitres: el Tótem de los monstruos
      for (let k = 0; k < 6; k++) {
        const hex = [[1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]][k];
        const sx = Math.round(R0.x + hex[0] * R0.r);
        const sy = Math.round(R0.y + hex[1] * R0.r);
        sch('ritual', { x: sx - 17, y: sy - 12, w: 34, h: 24 }, { v: k }, 20);
        deco('candle', R0.x + hex[0] * 58, R0.y + hex[1] * 58, 0);
      }
      totems.push({ x: R0.x, y: R0.y });
      lights.push({ x: R0.x, y: R0.y, r: 150, kind: 'totem' });
      for (let k = 0; k < 14; k++) {
        const bx = R0.x + rng.int(-260, 260);
        const by = R0.y + rng.int(-300, 300);
        const dd = (bx - R0.x) * (bx - R0.x) + (by - R0.y) * (by - R0.y);
        if (dd < 175 * 175 || bx < A.x + A.w + 60 || bx > C0.x + C0.w - 40) continue;
        schoolBushes.push({ x: bx, y: by, r: rng.int(20, 28), v: rng.int(0, 2) });
      }

      // ---- Zonas pavimentadas y caminos de hormigón entre las puertas
      const landings = [door(aul, 'left'), door(aul, 'right')].map((d) => ({ x: d.x < A.x + 8 ? d.x - 112 : d.x + d.w, y: d.y - 24, w: 112, h: d.h + 48 }));
      Y.paved = [P, Q].concat(landings);
      const inPaved = (x, y) => Y.paved.some((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
      Y.walks = [];
      for (const h of [gym, lib, din, inf, aul]) {
        for (const d of h.doors) {
          const vertical = d.h > d.w;
          const cx = d.x + d.w / 2;
          const cy = d.y + d.h / 2;
          const nx = vertical ? (d.x === h.x ? -1 : 1) : 0;
          const ny = vertical ? 0 : d.y === h.y ? -1 : 1;
          const start = [Math.round(cx + nx * 44), Math.round(cy + ny * 44)];
          if (inPaved(start[0], start[1])) continue;
          let best = null;
          let bestD = Infinity;
          for (const r of Y.paved) {
            const tx = Math.max(r.x + 40, Math.min(r.x + r.w - 40, start[0]));
            const ty = Math.max(r.y + 40, Math.min(r.y + r.h - 40, start[1]));
            const dd = (tx - start[0]) * (tx - start[0]) + (ty - start[1]) * (ty - start[1]);
            if (dd < bestD) {
              bestD = dd;
              best = [tx, ty];
            }
          }
          const knee = vertical ? [best[0], start[1]] : [start[0], best[1]];
          Y.walks.push([[Math.round(cx), Math.round(cy)], start, knee, best]);
        }
      }
      const paint = (x, y) => {
        const cx = Math.floor(x / T);
        const cy = Math.floor(y / T);
        if (cx < 1 || cy < 1 || cx >= cols - 1 || cy >= rows - 1) return;
        const id = cy * cols + cx;
        if (reserved[id] === 3 || reserved[id] === 1) return;
        reserved[id] = 1;
        pathCells.push(id);
      };
      for (const r of Y.paved) for (let y = r.y + 16; y < r.y + r.h; y += T) for (let x = r.x + 16; x < r.x + r.w; x += T) paint(x, y);
      for (const line of Y.walks.concat(Y.trails)) {
        for (let k = 1; k < line.length; k++) {
          const [ax, ay] = line[k - 1];
          const [bx, by] = line[k];
          const len = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
          const steps = Math.max(1, Math.ceil(len / 16));
          for (let s = 0; s <= steps; s++) {
            const px = ax + ((bx - ax) * s) / steps;
            const py = ay + ((by - ay) * s) / steps;
            for (const [ox, oy] of OFFS9) paint(px + ox * 24, py + oy * 24);
          }
        }
      }
      // Troncos huecos en el bosque que rodea la valla (uno por lado, si cabe)
      const ring = Math.round(C0.x / 2);
      for (const [lx, ly] of [[C0.x + Math.round(C0.w * 0.3), ring], [C0.x + Math.round(C0.w * 0.72), H - ring], [ring, C0.y + Math.round(C0.h * 0.25)], [W - ring, C0.y + Math.round(C0.h * 0.7)], [C0.x + Math.round(C0.w * 0.8), ring]]) {
        for (let k = 0; k < 12; k++) {
          const x = lx + j(6);
          const y = ly + j(1);
          const tile = Math.floor(y / T) * cols + Math.floor(x / T);
          if (reserved[tile] !== 0) continue;
          const shape = { t: 'r', x: x - 38, y: y - 14, w: 76, h: 28 };
          if (tryPlace(shape, { type: 'hollowlog', x: shape.x, y: shape.y, w: 76, h: 28 }) >= 0) {
            addHide('hollowlog', shape);
            break;
          }
        }
      }
    }

    pois.forEach((p) => {
      if (p.kind === 'room' || p.kind === 'hall') return; // aulas y cruces: los construye el bloque 'school'
      if (p.kind === 'school') {
        const { plan0 } = schoolPlans;
        // muros
        rectsFromSolid(plan0.solid, plan0.cols, plan0.rows).forEach((r) => {
          const shape = { t: 'r', x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T };
          addObstacle(shape, { type: 'swall', x: shape.x, y: shape.y, w: shape.w, h: shape.h, big: r.w >= 3 && r.h >= 3 });
        });
        // taquillas al fondo de algunas aulas: los pasillos quedan vacíos
        const wantedL = big ? 30 : 20;
        let nLockers = 0;
        const order = rng.shuffle(plan0.rooms.slice());
        for (const r of order) {
          if (nLockers >= wantedL) break;
          if (!rng.chance(0.6)) continue;
          const rx = r.x0 * T;
          const ry = r.y0 * T;
          const rw = (r.x1 - r.x0) * T;
          const rh = (r.y1 - r.y0) * T;
          const k = rng.int(1, 2);
          for (let j = 0; j < k && nLockers < wantedL; j++) {
            const lx = Math.round(rx + rw * (k === 1 ? 0.75 : 0.2 + j * 0.6) - 15);
            const back = r.side === 'up' ? { y: ry, dir: 'down' } : { y: ry + rh - 20, dir: 'up' };
            const shape = { t: 'r', x: lx, y: back.y, w: 30, h: 20 };
            addObstacle(shape, { type: 'locker', x: lx, y: back.y, w: 30, h: 20, dir: back.dir });
            addHide('locker', shape);
            nLockers++;
          }
        }
        // aulas: pizarra en el fondo, mesa del profesor y pupitres
        plan0.rooms.forEach((r) => {
          const rx = r.x0 * T;
          const ry = r.y0 * T;
          const rw = (r.x1 - r.x0) * T;
          const rh = (r.y1 - r.y0) * T;
          const backTop = r.side === 'up';
          indoor.push({ type: 'board', x: Math.round(rx + rw / 2), y: backTop ? ry + 10 : ry + rh - 10, rot: backTop ? 0 : Math.PI });
          const nearDoor = (x, y) => r.doors.some((d) => (x - (d.x * T + (d.w * T) / 2)) ** 2 + (y - (d.y * T + (d.h * T) / 2)) ** 2 < 90 * 90);
          const tx = Math.round(rx + rw / 2 - 32);
          const ty = backTop ? ry + 40 : ry + rh - 70;
          if (!nearDoor(tx + 32, ty + 15)) tryPlace({ t: 'r', x: tx, y: ty, w: 64, h: 30 }, { type: 'tdesk', x: tx, y: ty, w: 64, h: 30 }, 30);
          for (let row = 0; row < 2; row++) {
            for (let col = 0; col < 3; col++) {
              if (rng.chance(0.25)) continue; // pupitres que faltan
              const dx = Math.round(rx + rw * (0.2 + col * 0.3) - 22);
              const fy = backTop ? 0.5 + row * 0.26 : 0.24 + row * 0.26;
              const dy = Math.round(ry + rh * fy - 13);
              if (nearDoor(dx + 22, dy + 13)) continue;
              tryPlace({ t: 'r', x: dx, y: dy, w: 44, h: 26 }, { type: 'desk', x: dx, y: dy, w: 44, h: 26, v: rng.int(0, 2) }, 30);
              if (rng.chance(0.7)) indoor.push({ type: 'chair', x: dx + 22, y: dy + (backTop ? 40 : -14), rot: rng.range(-0.4, 0.4) + (backTop ? 0 : Math.PI) });
            }
          }
          for (let k = 0; k < 2; k++) indoor.push({ type: rng.pick(['paper', 'paper', 'book']), x: Math.round(rx + 20 + rng.next() * (rw - 40)), y: Math.round(ry + 30 + rng.next() * (rh - 50)), rot: rng.range(0, 6) });
          if (rng.chance(0.3)) lights.push({ x: Math.round(rx + rw / 2), y: Math.round(ry + rh / 2), r: 170, kind: 'fluor' });
        });
        // fluorescentes a lo largo de los pasillos (algunos fundidos) y señales de salida
        plan0.junctions.forEach((j) => {
          const roll = rng.next();
          if (roll < 0.55) lights.push({ x: j.x * T + 16, y: j.y * T + 16, r: 210, kind: 'fluor' });
          else if (roll < 0.7) lights.push({ x: j.x * T + 16, y: j.y * T + 16, r: 90, kind: 'exit' });
        });
        // Tótem en el aula más alejada del centro (el "aula maldita")
        const far = plan0.rooms.slice().sort((a, b) => (b.cx - cols / 2) ** 2 + (b.cy - rows / 2) ** 2 - ((a.cx - cols / 2) ** 2 + (a.cy - rows / 2) ** 2))[0];
        if (far) {
          totems.push({ x: Math.round(far.cx * T), y: Math.round(far.cy * T) });
          lights.push({ x: Math.round(far.cx * T), y: Math.round(far.cy * T), r: 140, kind: 'totem' });
        }
      } else if (p.kind === 'house') {
        // Casa de 8x6 casillas con puertas en esquinas opuestas
        const w = 8 * T;
        const h = 6 * T;
        const x = Math.round(p.x - w / 2);
        const y = Math.round(p.y - h / 2);
        if (!placer.canPlace({ t: 'r', x, y, w, h }, 0)) return;
        const flip = rng.chance(0.5);
        const doors = buildWalls(x, y, w, h, [
          { side: 'top', at: flip ? w - 24 - DOOR : 24, len: DOOR },
          { side: 'bottom', at: flip ? 24 : w - 24 - DOOR, len: DOOR },
        ]);
        const r = room(x, y, w, flip);
        // pocos muebles y pegados a la pared: cama abajo a la izquierda, estantería arriba a la derecha
        r.furn('bed', WT, h - WT - 60, 40, 60);
        r.furn('shelf', w - WT - 20, WT, 20, 56);
        r.furn('wardrobe', w - WT - 26, 84, 26, 52);
        r.deco('rug', w / 2, h / 2, 0);
        r.deco('chair', w / 2 + 40, h / 2 - 8, 1.6);
        r.deco('lamp', 70, h - 60, 0);
        r.deco('plant', 150, 34, 0);
        // chest: objeto de superviviente (centro); mchest: objeto de monstruo, junto a la puerta de abajo
        houses.push({ id: houses.length, kind: 'house', x, y, w, h, wt: WT, doors, chest: { x: Math.round(p.x), y: Math.round(p.y) }, mchest: r.pos(180, h - 52), v: rng.int(0, 1) });
        reserveRect(x, y, w, h, 3);
        lights.push({ x: Math.round(p.x), y: Math.round(p.y), r: 190, kind: 'lamp' });
      } else if (p.kind === 'mansion') {
        // Mansión de 12x9 casillas con dos plantas unidas por una escalera
        const w = 12 * T;
        const h = 9 * T;
        const x = Math.round(p.x - w / 2);
        const y = Math.round(p.y - h / 2);
        if (!placer.canPlace({ t: 'r', x, y, w, h }, 0)) return;
        const flip = rng.chance(0.5);
        const doors = buildWalls(x, y, w, h, [
          { side: 'bottom', at: 152, len: DOOR },
          { side: flip ? 'right' : 'left', at: 96, len: DOOR },
        ]);
        const g = room(x, y, w, flip);
        g.furn('fireplace', 40, WT, 64, 18);
        g.furn('table', 120, 96, 112, 44);
        g.furn('sofa', w - WT - 80, h - WT - 30, 80, 30);
        g.furn('bookshelf', w - WT - 20, 40, 20, 80);
        g.deco('rug_big', 176, 118, 0);
        g.deco('chair', 140, 80, -1.57);
        g.deco('chair', 212, 80, -1.57);
        g.deco('chair', 140, 156, 1.57);
        g.deco('chair', 212, 156, 1.57);
        g.deco('candle', 176, 118, 0);
        g.deco('plant', 34, h - 34, 0);
        g.deco('plant', w - 36, 150, 0);
        const groundId = houses.length;
        const upId = groundId + 1;
        const stairRel = { x: 272, y: 24, w: 56, h: 56 };
        const landRel = { x: 300, y: 130 };
        houses.push({
          id: groundId, kind: 'mansion', floor: 0, x, y, w, h, wt: WT, doors,
          chest: g.pos(70, h - 58), mchest: g.pos(250, h - 88), v: 1, upper: upId,
        });
        reserveRect(x, y, w, h, 3);
        lights.push({ x: Math.round(p.x), y: Math.round(p.y), r: 230, kind: 'lamp' });
        lights.push(Object.assign(g.pos(72, 40), { r: 150, kind: 'fire' }));

        // Piso superior: cerrado, solo se llega por la escalera
        const u = room(x, upperY, w, flip);
        buildWalls(x, upperY, w, h, []);
        u.furn('bed', WT, WT, 60, 84);
        u.furn('desk', 120, WT, 84, 28);
        u.furn('wardrobe', WT, h - WT - 72, 30, 72);
        u.deco('rug_big', 200, 150, 0);
        u.deco('armchair', 236, 206, 0.6);
        u.deco('telescope', w - 70, h - 60, -0.7);
        u.deco('plant', w - 36, 120, 0);
        u.deco('lamp', 96, 70, 0);
        houses.push({
          id: upId, kind: 'upper', floor: 1, x, y: upperY, w, h, wt: WT, doors: [],
          chest: u.pos(186, h - 70), v: 1, ground: groundId, offsetY: upperY - y, rare: true,
        });
        lights.push(Object.assign(u.pos(w / 2, h / 2), { r: 260, kind: 'lamp' }));
        lights.push(Object.assign(u.pos(96, 70), { r: 140, kind: 'lamp' }));
        // Escaleras: subir (planta baja) y bajar (piso superior)
        stairs.push(Object.assign({ dir: 'up', house: groundId, to: u.pos(landRel.x, landRel.y) }, g.rect(stairRel.x, stairRel.y, stairRel.w, stairRel.h)));
        stairs.push(Object.assign({ dir: 'down', house: upId, to: g.pos(landRel.x, landRel.y) }, u.rect(stairRel.x, stairRel.y, stairRel.w, stairRel.h)));
      } else if (p.kind === 'plaza') {
        // Plaza del pueblo: fuente en ruinas y braseros encendidos
        tryPlace({ t: 'c', x: p.x, y: p.y, r: 34 }, { type: 'fountain', x: p.x, y: p.y, r: 34 }, 0);
        [[-150, -110], [150, -110], [-150, 110], [150, 110]].forEach(([ox, oy]) => {
          const bx = p.x + ox;
          const by = p.y + oy;
          if (tryPlace({ t: 'c', x: bx, y: by, r: 12 }, { type: 'brazier', x: bx, y: by, r: 12 }, 20) >= 0) lights.push({ x: bx, y: by, r: 170, kind: 'fire' });
        });
        [[-230, -60], [230, -60], [-230, 70], [230, 70]].forEach(([ox, oy], k) => {
          const sx = Math.round(p.x + ox - 35);
          const sy = Math.round(p.y + oy - 20);
          tryPlace({ t: 'r', x: sx, y: sy, w: 70, h: 40 }, { type: 'stall', x: sx, y: sy, w: 70, h: 40, v: k % 2 });
        });
        for (let k = 0; k < 5; k++) indoor.push({ type: 'scorch', x: Math.round(p.x + rng.range(-180, 180)), y: Math.round(p.y + rng.range(-130, 130)), rot: rng.range(0, 3) });
      } else if (p.kind === 'ruinblock') {
        // Manzana con una casa destruida: muros con brechas, sin techo, escombros
        const b = p.block;
        const rw = rng.int(6, 9) * T;
        const rh = rng.int(5, 7) * T;
        const rx = Math.round(b.x + T + rng.range(0, Math.max(0, b.w - rw - 2 * T)));
        const ry = Math.round(b.y + T + rng.range(0, Math.max(0, b.h - rh - 2 * T)));
        const sides = rng.shuffle(['top', 'bottom', 'left', 'right']).slice(0, rng.int(2, 3));
        const gaps = sides.map((side) => {
          const len = side === 'top' || side === 'bottom' ? rw : rh - 2 * WT;
          const g = rng.int(72, 104);
          return { side, at: rng.int(20, Math.max(20, len - g - 20)), len: g };
        });
        const doors = buildWalls(rx, ry, rw, rh, gaps, 'ruin');
        reserveRect(rx, ry, rw, rh, 3);
        // algunas ruinas guardan objetos (uno de cada equipo, como las casas)
        const hasChest = rng.chance(0.4);
        const c = { x: Math.round(rx + rw / 2), y: Math.round(ry + rh / 2) };
        const d0 = doors[0];
        const inward = d0.w > d0.h ? { x: d0.x + d0.w / 2, y: d0.y === ry ? d0.y + 46 : d0.y - 30 } : { x: d0.x === rx ? d0.x + 46 : d0.x - 30, y: d0.y + d0.h / 2 };
        const mc = { x: Math.round(inward.x), y: Math.round(inward.y) };
        houses.push({ id: houses.length, kind: 'ruin', x: rx, y: ry, w: rw, h: rh, wt: WT, doors, chest: hasChest ? c : null, mchest: hasChest ? mc : null, v: 0 });
        // escombros dentro, lejos de los puntos de objeto
        for (let k = 0; k < 4; k++) {
          const ex = Math.round(rx + WT + 20 + rng.next() * (rw - 2 * WT - 40));
          const ey = Math.round(ry + WT + 20 + rng.next() * (rh - 2 * WT - 40));
          const er = rng.int(10, 16);
          const v = rng.int(0, 2);
          if (hasChest && ((ex - c.x) ** 2 + (ey - c.y) ** 2 < 70 * 70 || (ex - mc.x) ** 2 + (ey - mc.y) ** 2 < 70 * 70)) continue;
          // nunca delante de una brecha (por dentro)
          if (doors.some((d) => (ex - (d.x + d.w / 2)) ** 2 + (ey - (d.y + d.h / 2)) ** 2 < 85 * 85)) continue;
          tryPlace({ t: 'c', x: ex, y: ey, r: er }, { type: 'rubble', x: ex, y: ey, r: er, v });
        }
        for (let k = 0; k < 6; k++) indoor.push({ type: rng.pick(['debris', 'debris', 'scorch', 'bricks']), x: Math.round(rx + 24 + rng.next() * (rw - 48)), y: Math.round(ry + 24 + rng.next() * (rh - 48)), rot: rng.range(0, 6) });
        // a veces sigue ardiendo
        if (rng.chance(0.35)) {
          const fx = Math.round(rx + rw * 0.3);
          const fy = Math.round(ry + rh * 0.35);
          props.push({ type: 'burning', x: fx, y: fy });
          lights.push({ x: fx, y: fy, r: 200, kind: 'fire' });
        }
        // arcón quemado dentro de la ruina (escondite), lejos de los objetos
        if (rng.chance(0.55)) {
          for (let k = 0; k < 12; k++) {
            const axp = Math.round(rx + WT + 12 + rng.next() * (rw - 2 * WT - 68));
            const ayp = Math.round(ry + WT + 12 + rng.next() * (rh - 2 * WT - 50));
            if (hasChest && ((axp + 22 - c.x) ** 2 + (ayp + 13 - c.y) ** 2 < 80 * 80 || (axp + 22 - mc.x) ** 2 + (ayp + 13 - mc.y) ** 2 < 80 * 80)) continue;
            if (doors.some((d) => (axp + 22 - (d.x + d.w / 2)) ** 2 + (ayp + 13 - (d.y + d.h / 2)) ** 2 < 85 * 85)) continue;
            const shape = { t: 'r', x: axp, y: ayp, w: 44, h: 26 };
            if (tryPlace(shape, { type: 'arcon', x: axp, y: ayp, w: 44, h: 26 }, 30) >= 0) {
              addHide('arcon', shape);
              break;
            }
          }
        }
        // patio: carro volcado, valla rota, barriles, cajas (más lleno que antes)
        for (let k = 0; k < 6; k++) {
          const roll = rng.next();
          const ox = Math.round(b.x + 20 + rng.next() * (b.w - 120));
          const oy = Math.round(b.y + 20 + rng.next() * (b.h - 60));
          // fuera de la casa (con margen): el patio no debe tapar el interior
          if (ox + 110 > rx - 20 && ox < rx + rw + 20 && oy + 50 > ry - 20 && oy < ry + rh + 20) continue;
          const oc = Math.floor((oy + 10) / T) * cols + Math.floor((ox + 30) / T);
          if (reserved[oc] === 3) continue; // delante de una brecha
          if (roll < 0.35) tryPlace({ t: 'r', x: ox, y: oy, w: 64, h: 34 }, { type: 'cart', x: ox, y: oy, w: 64, h: 34, v: rng.int(0, 1) });
          else if (roll < 0.7) tryPlace({ t: 'r', x: ox, y: oy, w: 96, h: 10 }, { type: 'fence', x: ox, y: oy, w: 96, h: 10 });
          else if (roll < 0.85) tryPlace({ t: 'c', x: ox + 14, y: oy + 14, r: 13 }, { type: 'barrel', x: ox + 14, y: oy + 14, r: 13 });
          else tryPlace({ t: 'r', x: ox, y: oy, w: 28, h: 28 }, { type: 'crate', x: ox, y: oy, w: 28, h: 28 });
        }
      } else if (p.kind === 'cabin') {
        const w = rng.int(4, 5) * T;
        const h = rng.int(3, 4) * T;
        const x = Math.round(p.x - w / 2);
        const y = Math.round(p.y - h / 2);
        const cabinId = tryPlace({ t: 'r', x, y, w, h }, { type: 'cabin', x, y, w, h, v: rng.int(0, 2) }, 0);
        // cajas y barriles pegados a la pared de la cabaña (sin huecos estrechos)
        for (let k = 0; k < 4 && cabinId >= 0; k++) {
          const side = rng.int(0, 3);
          const cx = side === 0 ? x - 28 : side === 1 ? x + w : Math.round(rng.range(x, x + w - 28));
          const cy = side === 2 ? y - 28 : side === 3 ? y + h : Math.round(rng.range(y, y + h - 28));
          const isCrate = rng.chance(0.5);
          if (isCrate) tryPlace({ t: 'r', x: cx, y: cy, w: 28, h: 28 }, { type: 'crate', x: cx, y: cy, w: 28, h: 28 }, GAP, cabinId);
          else tryPlace({ t: 'c', x: cx + 14, y: cy + 14, r: 13 }, { type: 'barrel', x: cx + 14, y: cy + 14, r: 13 }, GAP, cabinId);
        }
        lights.push({ x: Math.round(p.x), y: Math.round(y + h + 10), r: 150, kind: 'lamp' });
      } else if (p.kind === 'camp') {
        tryPlace({ t: 'c', x: p.x, y: p.y, r: 16 }, { type: 'campfire', x: p.x, y: p.y, r: 16 }, 0);
        tryPlace({ t: 'r', x: p.x - 28, y: p.y - 74, w: 56, h: 18 }, { type: 'log', x: p.x - 28, y: p.y - 74, w: 56, h: 18 }, 30);
        tryPlace({ t: 'r', x: p.x - 28, y: p.y + 56, w: 56, h: 18 }, { type: 'log', x: p.x - 28, y: p.y + 56, w: 56, h: 18 }, 30);
        tryPlace({ t: 'r', x: p.x + 60, y: p.y - 22, w: 40, h: 44 }, { type: 'tent', x: p.x + 60, y: p.y - 22, w: 40, h: 44 }, 30);
        lights.push({ x: p.x, y: p.y, r: 280, kind: 'fire' });
      } else if (p.kind === 'ruins') {
        // muros en ruinas alrededor de un pozo
        tryPlace({ t: 'c', x: p.x, y: p.y, r: 22 }, { type: 'well', x: p.x, y: p.y, r: 22 }, 0);
        for (let k = 0; k < 4; k++) {
          const horizontal = rng.chance(0.5);
          const len = rng.int(2, 4) * T;
          const wx = Math.round(p.x + rng.range(-150, 150));
          const wy = Math.round(p.y + rng.range(-150, 150));
          const shape = horizontal ? { t: 'r', x: wx, y: wy, w: len, h: 20 } : { t: 'r', x: wx, y: wy, w: 20, h: len };
          tryPlace(shape, { type: 'wall', x: shape.x, y: shape.y, w: shape.w, h: shape.h, v: rng.int(0, 2) });
        }
      } else {
        // círculo de piedras antiguas
        for (let k = 0; k < 6; k++) {
          // posiciones en hexágono sin trigonometría
          const hex = [[1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]][k];
          const sx = Math.round(p.x + hex[0] * 110);
          const sy = Math.round(p.y + hex[1] * 110);
          tryPlace({ t: 'c', x: sx, y: sy, r: 15 }, { type: 'monolith', x: sx, y: sy, r: 15 }, 20);
        }
        totems.push({ x: p.x, y: p.y });
        lights.push({ x: p.x, y: p.y, r: 140, kind: 'totem' });
      }
    });

    // ---------- 5. Árboles y rocas ----------
    const groves = [];
    for (let g = 0; g < (big ? 14 : 10); g++) groves.push({ x: rng.range(0, W), y: rng.range(0, H), r: rng.range(250, 480) });
    function groveDensity(x, y) {
      let best = 0;
      for (const g of groves) {
        const dx = x - g.x;
        const dy = y - g.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < g.r * g.r) best = Math.max(best, 1 - Math.sqrt(d2) / g.r);
      }
      return best;
    }
    // En el pueblo hay pocos árboles y están quemados
    const treeAttempts = school && !yard ? 0 : Math.floor(cols * rows * (village ? 0.4 : 0.9));
    for (let a = 0; a < treeAttempts; a++) {
      const x = Math.round(rng.range(30, W - 30));
      const y = Math.round(rng.range(30, H - 30));
      const tile = Math.floor(y / T) * cols + Math.floor(x / T);
      const roll = rng.next();
      const r = rng.int(13, 18);
      const v = rng.int(0, 3);
      const extra = rng.int(0, 16);
      if (reserved[tile] !== 0) continue;
      if (roll > 0.3 + groveDensity(x, y) * 0.7) continue;
      tryPlace({ t: 'c', x, y, r }, { type: 'tree', x, y, r, canopy: Math.round(r * 2.5 + extra), v, dead: village });
    }
    const rockAttempts = yard ? (big ? 140 : 100) : school ? 0 : (big ? 260 : 180) * (village ? 3.5 : 1);
    for (let a = 0; a < rockAttempts; a++) {
      const x = Math.round(rng.range(30, W - 30));
      const y = Math.round(rng.range(30, H - 30));
      const r = rng.int(11, 24);
      const v = rng.int(0, 2);
      const tile = Math.floor(y / T) * cols + Math.floor(x / T);
      const onStreet = reserved[tile] === 1;
      if (reserved[tile] === 3 || (yard && reserved[tile] !== 0)) continue;
      // en el pueblo también hay escombros en la calzada (pero no tantos)
      if (onStreet && (!village || rng.next() > 0.45)) continue;
      // en el pueblo, en vez de rocas hay montones de escombros
      tryPlace({ t: 'c', x, y, r }, { type: village ? 'rubble' : 'rock', x, y, r, v });
    }

    if (village) {
      // Barricadas en las calles: cortan el paso en línea recta y obligan a rodear
      const wanted = big ? 22 : 14;
      let placed = 0;
      for (let a = 0; a < 600 && placed < wanted; a++) {
        const cell = pathCells[rng.int(0, pathCells.length - 1)];
        const cx = cell % cols;
        const cy = (cell - cx) / cols;
        const vertical = rng.chance(0.5);
        const bx = cx * T + 8;
        const by = cy * T + 8;
        const shape = vertical ? { t: 'r', x: bx, y: by, w: 16, h: 72 } : { t: 'r', x: bx, y: by, w: 72, h: 16 };
        if (tryPlace(shape, { type: 'barricade', x: shape.x, y: shape.y, w: shape.w, h: shape.h }) >= 0) placed++;
      }
    }
    // Escondites exteriores: troncos huecos (bosque) o pajares (pueblo)
    {
      const wanted = school ? 0 : big ? 7 : 5;
      let placed = 0;
      for (let a = 0; a < 800 && placed < wanted; a++) {
        const x = Math.round(rng.range(80, W - 80));
        const y = Math.round(rng.range(80, H - 80));
        const tile = Math.floor(y / T) * cols + Math.floor(x / T);
        if (reserved[tile] === 1 || reserved[tile] === 3 || (yard && reserved[tile] !== 0)) continue;
        let near = false;
        for (const h of hides) if ((h.x - x) ** 2 + (h.y - y) ** 2 < 500 * 500) near = true;
        if (near) continue;
        if (village) {
          const shape = { t: 'c', x, y, r: 26 };
          if (tryPlace(shape, { type: 'haystack', x, y, r: 26 }) >= 0) {
            addHide('haystack', shape);
            placed++;
          }
        } else {
          const shape = { t: 'r', x: x - 38, y: y - 14, w: 76, h: 28 };
          if (tryPlace(shape, { type: 'hollowlog', x: shape.x, y: shape.y, w: 76, h: 28 }) >= 0) {
            addHide('hollowlog', shape);
            placed++;
          }
        }
      }
    }

    // El mundo es más alto que el bosque: debajo está el piso superior de la
    // mansión. Un muro invisible cierra el borde inferior del bosque.
    const worldHeight = stairs.length ? upperY + 12 * T + 200 : H;
    if (stairs.length) placer.add({ t: 'r', x: -40, y: H, w: W + 80, h: 60 });
    const obstacles = placer.list;
    const index = Collision.buildIndex(obstacles, W, worldHeight);

    // ---------- Arbustos (sin colisión, sirven para esconderse) ----------
    const bushes = schoolBushes;
    const bushCount = yard ? (big ? 80 : 60) : school ? 0 : Math.round((big ? 170 : 115) * (village ? 0.35 : 1));
    for (let a = 0; a < bushCount * 4 && bushes.length < bushCount; a++) {
      const x = Math.round(rng.range(40, W - 40));
      const y = Math.round(rng.range(40, H - 40));
      const r = rng.int(18, 30);
      const v = rng.int(0, 2);
      const tile = Math.floor(y / T) * cols + Math.floor(x / T);
      if (reserved[tile] === 1 || reserved[tile] === 3 || (yard && reserved[tile] !== 0)) continue;
      if (Collision.blocked(index, x, y, r * 0.6)) continue;
      bushes.push({ x, y, r, v });
    }

    // ---------- 6. Celdas alcanzables (flood fill) ----------
    const free = new Uint8Array(cols * rows);
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        free[cy * cols + cx] = Collision.blocked(index, cx * T + T / 2, cy * T + T / 2, PR + 2) ? 0 : 1;
      }
    }
    // Relleno por inundación desde varios puntos de partida: nos quedamos con la
    // zona conectada más grande (un trocito de calle encerrado no sirve de inicio)
    let freeCount = 0;
    for (let i = 0; i < free.length; i++) freeCount += free[i];
    let reachable = new Uint8Array(cols * rows);
    let reachableCount = 0;
    const starts = pathCells.filter((i) => free[i]);
    if (!starts.length) starts.push(free.indexOf(1));
    for (let k = 0; k < starts.length && reachableCount < freeCount * 0.5; k += Math.max(1, Math.floor(starts.length / 12))) {
      const mark = new Uint8Array(cols * rows);
      const stack = [starts[k]];
      mark[starts[k]] = 1;
      let count = 0;
      while (stack.length) {
        const i = stack.pop();
        count++;
        const cx = i % cols;
        const cy = (i - cx) / cols;
        const nb = [cx > 0 ? i - 1 : -1, cx < cols - 1 ? i + 1 : -1, cy > 0 ? i - cols : -1, cy < rows - 1 ? i + cols : -1];
        for (const n of nb) {
          if (n >= 0 && free[n] && !mark[n]) {
            mark[n] = 1;
            stack.push(n);
          }
        }
      }
      if (count > reachableCount) {
        reachable = mark;
        reachableCount = count;
      }
    }
    // Celdas buenas para aparecer: alcanzables y con margen alrededor
    const spawnCells = [];
    for (let i = 0; i < reachable.length; i++) {
      if (!reachable[i] || reserved[i] === 3) continue; // nadie aparece dentro de un edificio
      const cx = i % cols;
      const cy = (i - cx) / cols;
      if (!Collision.blocked(index, cx * T + T / 2, cy * T + T / 2, PR + 12)) spawnCells.push(i);
    }

    // Campanario de los supervivientes: junto a la última hoguera, en un hueco
    // libre y alcanzable (se busca en anillos alrededor, sin usar el azar)
    const bells = [];
    const camps = pois.filter((p) => p.kind === 'camp');
    // bosque: junto a la última hoguera; pueblo: en la plaza
    const bellPoi = school ? pois.find((p) => p.kind === 'hall') : village ? pois.find((p) => p.kind === 'plaza') : camps[camps.length - 1];
    if (bellPoi) {
      const OFFS = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]];
      search: for (let rad = 100; rad <= 220; rad += 30) {
        for (const [ox, oy] of OFFS) {
          const bx = Math.round(bellPoi.x + ox * rad);
          const by = Math.round(bellPoi.y + oy * rad);
          const cell = Math.floor(by / T) * cols + Math.floor(bx / T);
          if (bx < 40 || by < 40 || bx > W - 40 || by > H - 40) continue;
          if (!reachable[cell] || Collision.blocked(index, bx, by, PR + 10)) continue;
          bells.push({ x: bx, y: by });
          lights.push({ x: bx, y: by, r: 130, kind: 'lamp' });
          break search;
        }
      }
    }

    // Checksum de la parte que afecta a la jugabilidad (obstáculos)
    const checksum = RNG.hashString(
      obstacles.map((o) => (o.t === 'c' ? `c${o.x},${o.y},${o.r}` : `r${o.x},${o.y},${o.w},${o.h}`)).join('|') + `#${W}x${H}#${school ? 'school' : village ? 'village' : 'forest'}`
    );

    const map = {
      seed,
      theme: school ? 'school' : village ? 'village' : 'forest',
      ...(yard ? { yard } : {}),
      playerCount,
      cols,
      rows,
      tile: T,
      width: W,
      height: H,
      ground,
      reserved,
      pathCells,
      pois,
      obstacles,
      props,
      bushes,
      lights,
      houses,
      stairs,
      hides,
      totems,
      bells,
      indoor,
      worldHeight,
      index,
      reachable,
      spawnCells,
      stats: { obstacles: obstacles.length, freeCells: freeCount, reachableCells: reachableCount, unreachableFree: freeCount - reachableCount },
      checksum,
    };

    // Objetivo «Ritual» (bosque e instituto del modo normal). Usa su propia semilla:
    // no cambia nada de lo anterior ni el checksum.
    if (!village && (!school || yard)) {
      const ritual = generateRitual(seed, map);
      if (ritual) map.ritual = ritual;
    }
    if (opts.decor) map.decor = generateDecor(seed, map);
    return map;
  }

  /**
   * Reliquias que los supervivientes llevan a un altar:
   *  - bosque: muñecos de paja que se queman en la Gran Hoguera;
   *  - instituto: piezas del autobús escolar (llaves, batería, gasolina, herramientas).
   * 3 reliquias (4 con 4-6 jugadores), separadas entre sí y lejos del altar.
   */
  function generateRitual(seed, map) {
    const rng = RNG.createRng((seed ^ 0x52ee17) >>> 0);
    const count = map.playerCount >= 4 ? 4 : 3;
    const OFFS = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    const d2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
    /** Punto libre y transitable cerca de (x, y); opcionalmente dentro de un edificio. */
    const chests = [];
    for (const h of map.houses) for (const c of [h.chest, h.mchest]) if (c) chests.push(c);
    const freeNear = (x, y, house) => {
      for (let d = 0; d <= 192; d += 16) {
        for (const [u, v] of OFFS) {
          const px = Math.round(x + u * d);
          const py = Math.round(y + v * d);
          if (px < 40 || py < 40 || px > map.width - 40) continue;
          if (Collision.blocked(map.index, px, py, PR + 8)) continue;
          if (house !== undefined && houseAt(map, px, py) !== house) continue;
          // lejos de los cofres: la E no debe confundir la reliquia con un objeto
          if (chests.some((c) => (c.x - px) * (c.x - px) + (c.y - py) * (c.y - py) < 96 * 96)) continue;
          if (py < map.height) {
            const cell = Math.floor(py / T) * map.cols + Math.floor(px / T);
            if (!map.reachable[cell]) continue;
          } else if (house === undefined) continue;
          return { x: px, y: py };
        }
      }
      return null;
    };
    const ground = (pt) => {
      // las plantas de arriba se proyectan sobre su edificio para medir distancias
      const up = pt.y > map.height ? map.houses.find((h) => h.kind === 'upper' && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) : null;
      return up && up.offsetY ? { x: pt.x, y: pt.y - up.offsetY } : pt;
    };
    let altar;
    let wanted = [];
    if (map.yard) {
      const bus = map.props.find((p) => p.type === 'sch' && p.kind === 'bus');
      if (!bus) return null;
      const spot = freeNear(bus.x + bus.w / 2, bus.y - 44) || freeNear(bus.x + bus.w / 2, bus.y + bus.h + 44);
      if (!spot) return null;
      altar = { x: spot.x, y: spot.y, r: 112, bus: { x: bus.x, y: bus.y, w: bus.w, h: bus.h } };
      const wing = (type) => map.houses.find((h) => h.type === type);
      const rooms = (h, type) => (h ? h.rooms.filter((r) => r.type === type) : []);
      const pickRoom = (h, type) => {
        const list = rooms(h, type);
        return list.length ? list[rng.int(0, list.length - 1)] : null;
      };
      const aul = wing('aulario');
      // las llaves, en un aula de la mitad más alejada del autobús
      const far = rooms(aul, 'classroom').sort((u, v) => d2(v, altar) - d2(u, altar)).filter((r, i, all) => i < Math.ceil(all.length / 2));
      const cls = far.length ? far[rng.int(0, far.length - 1)] : pickRoom(aul, 'classroom');
      const gym = wing('gym');
      const din = wing('canteen');
      const shed = map.props.find((p) => p.type === 'sch' && p.kind === 'shed');
      wanted = [
        cls && { type: 'keys', at: freeNear(cls.x + cls.w / 2, cls.y + cls.h / 2, aul.id) },
        gym && { type: 'battery', at: freeNear(gym.x + gym.w * 0.65, gym.y + gym.h * 0.35, gym.id) },
        din && { type: 'fuel', at: freeNear(din.x + 64, din.y + 64, din.id) },
        shed && { type: 'toolbox', at: freeNear(shed.x + shed.w + 44, shed.y + shed.h / 2) },
      ].filter((w) => w && w.at);
    } else {
      const camp = map.pois.find((p) => p.kind === 'camp');
      const fire = camp && map.props.find((p) => p.type === 'campfire' && p.x === camp.x && p.y === camp.y);
      if (!fire) return null;
      altar = { x: fire.x, y: fire.y, r: 104 };
      const far = (pt) => d2(ground(pt), altar) >= 700 * 700;
      const pool = [];
      const upper = map.houses.find((h) => h.kind === 'upper');
      if (upper) pool.push({ type: 'effigy', at: freeNear(upper.x + upper.w * 0.7, upper.y + upper.h * 0.6, upper.id), where: 'upper' });
      for (const t of map.totems) pool.push({ type: 'effigy', at: freeNear(t.x + 70, t.y + 70), where: 'totem' });
      const houses = rng.shuffle(map.houses.filter((h) => h.kind === 'house'));
      if (houses[0]) pool.push({ type: 'effigy', at: freeNear(houses[0].x + houses[0].w / 2 + 40, houses[0].y + houses[0].h / 2, houses[0].id), where: 'house' });
      for (const p of rng.shuffle(map.pois.filter((q) => q.kind === 'ruins' || q.kind === 'cabin' || q.kind === 'stones'))) {
        pool.push({ type: 'effigy', at: freeNear(p.x + rng.int(-1, 1) * 60, p.y + 60), where: p.kind });
      }
      for (const h of houses.slice(1)) pool.push({ type: 'effigy', at: freeNear(h.x + h.w / 2 + 40, h.y + h.h / 2, h.id), where: 'house' });
      wanted = pool.filter((w) => w.at && far(w.at));
    }
    // elegir separadas entre sí (si no caben, se relaja la distancia)
    const chosen = [];
    for (const minD of [560, 380, 0]) {
      for (const w of wanted) {
        if (chosen.length >= count) break;
        if (chosen.includes(w)) continue;
        if (chosen.every((c) => d2(ground(c.at), ground(w.at)) >= minD * minD)) chosen.push(w);
      }
    }
    // relleno de emergencia: puntos lejanos del altar
    for (let a = 0; a < 400 && chosen.length < count; a++) {
      const cell = map.spawnCells[rng.int(0, map.spawnCells.length - 1)];
      const pt = { x: (cell % map.cols) * T + T / 2, y: Math.floor(cell / map.cols) * T + T / 2 };
      if (d2(pt, altar) < 600 * 600 || chosen.some((c) => d2(ground(c.at), pt) < 300 * 300)) continue;
      chosen.push({ type: map.yard ? 'toolbox' : 'effigy', at: pt });
    }
    if (chosen.length < count) return null;
    return {
      kind: map.yard ? 'bus' : 'effigies',
      altar,
      relics: chosen.slice(0, count).map((w, i) => ({ id: i, type: w.type, x: w.at.x, y: w.at.y })),
    };
  }

  function fireflies0(rng, W, H) {
    const out = [];
    for (let a = 0; a < 40; a++) out.push({ x: Math.round(rng.range(0, W)), y: Math.round(rng.range(0, H)) });
    return out;
  }

  /** Decoración puramente visual (solo cliente). Usa otra semilla derivada. */
  function generateDecor(seed, map) {
    const rng = RNG.createRng((seed ^ 0x9e3779b9) >>> 0);
    const decor = [];
    const W = map.width;
    const H = map.height;
    const n = Math.floor((map.cols * map.rows) / 9);
    for (let a = 0; a < n; a++) {
      const x = Math.round(rng.range(10, W - 10));
      const y = Math.round(rng.range(10, H - 10));
      const roll = rng.next();
      const v = rng.int(0, 3);
      const tile = Math.floor(y / T) * map.cols + Math.floor(x / T);
      if (map.reserved[tile] === 3) continue; // dentro de una casa
      const onPath = map.reserved[tile] === 1;
      if (Collision.blocked(map.index, x, y, 6)) continue;
      let type;
      if (map.theme === 'school' && !map.yard) {
        // instituto de HUNTED 67: papeles, cristales rotos, libros y algo de polvo
        if (roll > 0.35 && roll < 0.95 && v !== 0) continue; // menos cosas por el suelo que en el bosque
        if (onPath) type = roll < 0.5 ? 'paper' : roll < 0.75 ? 'glass' : 'pebble';
        else type = roll < 0.5 ? 'paper' : roll < 0.7 ? 'book' : roll < 0.85 ? 'glass' : 'pebble';
        decor.push({ type, x, y, v, s: 1, rot: Math.round(rng.range(0, 628)) / 100 });
        continue;
      }
      if (map.theme === 'village') {
        // pueblo: ceniza, ladrillos sueltos, tablones quemados y hierba seca
        if (onPath) type = roll < 0.5 ? 'pebble' : 'brick';
        else if (roll < 0.32) type = 'ash';
        else if (roll < 0.52) type = 'brick';
        else if (roll < 0.68) type = 'plank';
        else if (roll < 0.85) type = 'grass';
        else if (roll < 0.95) type = 'pebble';
        else type = 'stump';
        decor.push({ type, x, y, v, s: Math.round(rng.range(70, 120)) / 100, rot: Math.round(rng.range(0, 628)) / 100 });
        continue;
      }
      if (onPath && map.yard) type = roll < 0.3 ? 'paper' : roll < 0.45 ? 'glass' : roll < 0.75 ? 'leaf' : 'pebble';
      else if (onPath) type = roll < 0.6 ? 'pebble' : 'leaf';
      else if (roll < 0.42) type = 'grass';
      else if (roll < 0.6) type = 'leaf';
      else if (roll < 0.72) type = 'flower';
      else if (roll < 0.8) type = 'mushroom';
      else if (roll < 0.9) type = 'pebble';
      else if (roll < 0.95) type = 'fern';
      else type = 'stump';
      decor.push({ type, x, y, v, s: Math.round(rng.range(70, 120)) / 100, rot: Math.round(rng.range(0, 628)) / 100 });
    }
    // Manchas de musgo oscuro
    const moss = [];
    for (let a = 0; a < Math.floor((map.cols * map.rows) / 40); a++) {
      moss.push({ x: Math.round(rng.range(0, W)), y: Math.round(rng.range(0, H)), s: Math.round(rng.range(60, 160)) / 100 });
    }
    // Línea de árboles en el borde (marco visual del mapa)
    const border = [];
    if (map.theme === 'school' && !map.yard) return { decor, moss: moss.slice(0, Math.floor(moss.length / 3)), border, fireflies: fireflies0(rng, W, H) };
    for (let x = -40; x < W + 40; x += 56) {
      border.push({ x: x + rng.int(-10, 10), y: rng.int(-30, 0), c: rng.int(44, 64), v: rng.int(0, 3) });
      border.push({ x: x + rng.int(-10, 10), y: H + rng.int(0, 30), c: rng.int(44, 64), v: rng.int(0, 3) });
    }
    for (let y = 20; y < H; y += 56) {
      border.push({ x: rng.int(-30, 0), y: y + rng.int(-10, 10), c: rng.int(44, 64), v: rng.int(0, 3) });
      border.push({ x: W + rng.int(0, 30), y: y + rng.int(-10, 10), c: rng.int(44, 64), v: rng.int(0, 3) });
    }
    // Luciérnagas
    const fireflies = [];
    for (let a = 0; a < 60; a++) fireflies.push({ x: Math.round(rng.range(0, W)), y: Math.round(rng.range(0, H)) });
    return { decor, moss, border, fireflies };
  }

  /** Versión serializable del mapa para enviarla completa si el checksum falla. */
  function serialize(map) {
    return {
      seed: map.seed,
      playerCount: map.playerCount,
      theme: map.theme,
      ...(map.yard ? { yard: map.yard } : {}),
      cols: map.cols,
      rows: map.rows,
      tile: map.tile,
      width: map.width,
      height: map.height,
      ground: Array.from(map.ground),
      reserved: Array.from(map.reserved),
      pathCells: map.pathCells,
      pois: map.pois,
      obstacles: map.obstacles,
      props: map.props,
      bushes: map.bushes,
      lights: map.lights,
      houses: map.houses,
      stairs: map.stairs,
      hides: map.hides,
      totems: map.totems,
      bells: map.bells,
      indoor: map.indoor,
      worldHeight: map.worldHeight,
      ...(map.ritual ? { ritual: map.ritual } : {}),
      checksum: map.checksum,
    };
  }

  /** Reconstruye un mapa recibido por red (fallback). */
  function deserialize(data, withDecor) {
    const map = Object.assign({}, data);
    map.ground = Uint8Array.from(data.ground);
    map.reserved = Uint8Array.from(data.reserved);
    map.index = Collision.buildIndex(map.obstacles, map.width, map.worldHeight || map.height);
    if (withDecor) map.decor = generateDecor(map.seed, map);
    return map;
  }

  /** Escondite al alcance del punto (x, y) (distancia a su superficie), o null. */
  function hideAt(map, x, y, range) {
    let best = null;
    let bestD = range;
    for (const h of map.hides || []) {
      // las taquillas solo se usan desde su propia sala (nunca a través de una pared)
      const a = h.area;
      if (a && !(x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h)) continue;
      const d = Collision.distanceTo(h, x, y);
      if (d <= bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  /** Zona de escalera que contiene el punto (x, y), o null. */
  function stairsAt(map, x, y) {
    const ss = map.stairs || [];
    for (let i = 0; i < ss.length; i++) {
      const s = ss[i];
      if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return s;
    }
    return null;
  }

  /** Índice del edificio CON TECHO en cuyo interior está el punto (x, y), o -1. */
  function houseAt(map, x, y) {
    const hs = map.houses || [];
    for (let i = 0; i < hs.length; i++) {
      const h = hs[i];
      if (h.kind === 'ruin' || h.kind === 'floor') continue; // sin techo / planta entera: no es un refugio
      if (x > h.x + h.wt && x < h.x + h.w - h.wt && y > h.y + h.wt && y < h.y + h.h - h.wt) return i;
    }
    return -1;
  }

  return { generateMap, serialize, deserialize, houseAt, stairsAt, hideAt, GAP };
});
