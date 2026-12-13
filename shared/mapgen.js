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

  function planCampus(rng,W,H) {
    const plaza={x:Math.round(W*.51),y:Math.round(H*.49),r:Math.round(H*.127)};
    const buildings=[
      ['classroom',.35,.20,326,179,'bottom'],
      ['library',.65,.20,312,175,'bottom'],
      ['gym',.78,.51,308,241,'left'],
      ['canteen',.62,.76,308,169,'top'],
      ['classroom',.32,.76,306,177,'top'],
      ['lab',.22,.48,294,173,'right'],
    ].map(([type,u,v,w,h,entry])=>{
      w+=rng.int(-2,2)*16;
      h+=rng.int(-2,2)*16;
      const x=Math.round((W*u-w/2+rng.int(-30,30))/8)*8;
      const y=Math.round((H*v-h/2+rng.int(-24,24))/8)*8;
      return {type,x,y,w,h,entry};
    });
    const paths=buildings.map(({x,y,w,h,entry})=>{
      const ex=entry==='left'?x:entry==='right'?x+w:x+w*.5;
      const ey=entry==='top'?y:entry==='bottom'?y+h:y+h*.5;
      const dx=ex-plaza.x,dy=ey-plaza.y;
      const scale=plaza.r/Math.hypot(dx,dy);
      return [[ex,ey],[ex-dx*.23+rng.int(-43,43),ey-dy*.23+rng.int(-43,43)],
        [plaza.x+dx*scale,plaza.y+dy*scale]];
    });
    const ring=buildings.map(({x,y,w,h,entry})=>{
      const horizontal=entry==='top'||entry==='bottom';
      const span=horizontal?w:h;
      const offset=Math.round(span*.64);
      const gate=horizontal?[x+offset,entry==='bottom'?y:y+h]:
        [entry==='left'?x+w:x,y+offset];
      const outward=entry==='bottom'?[0,-1]:entry==='top'?[0,1]:entry==='left'?[1,0]:[-1,0];
      const verge=[gate[0]+outward[0]*80,gate[1]+outward[1]*80];
      paths.push([gate,[(gate[0]+verge[0])/2,(gate[1]+verge[1])/2],verge]);
      return verge;
    });
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
      paths.push([a,[mx+(mx-W/2)*.21,my+(my-H/2)*.21],b]);
    }
    return {plaza,buildings,paths};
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
    const isCampus=opts.type==='school' && opts.mode!=='67';
    const cols = isCampus ? (big?76:69) : big ? 100 : 80;
    const rows = isCampus ? (big?56:51) : big ? 75 : 60;
    const W = cols * T;
    const H = rows * T;

    // 0 libre, 1 camino, 2 claro/estructura
    const reserved = new Uint8Array(cols * rows);
    const ground = new Uint8Array(cols * rows);
    for (let i = 0; i < ground.length; i++) ground[i] = rng.int(0, 3);

    // Tipo de mapa: 'forest' (bosque oscuro) o 'village' (pueblo en ruinas)
    const village = opts.type === 'village';
    const school = opts.type === 'school';
    const campus = school && opts.mode !== '67' ? planCampus(rng,W,H) : null;
    const pois = [];
    const pathCells = [];
    let schoolPlans = null;

    if (campus) {
      const {plaza,paths}=campus;
      const mark=(x,y)=>{
        const id=y*cols+x;
        if(x>0 && y>0 && x<cols-1 && y<rows-1 && !reserved[id]) {
          reserved[id]=1;
          pathCells.push(id);
        }
      };
      for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) {
        if(Math.hypot((x+.5)*T-plaza.x,(y+.5)*T-plaza.y)<plaza.r) mark(x,y);
      }
      for(const path of paths) for(let j=1;j<path.length;j++){
        const [ax,ay]=path[j-1],[bx,by]=path[j];
        const steps=Math.ceil(Math.hypot(bx-ax,by-ay)/16);
        for(let i=0;i<=steps;i++){
          const x=Math.floor((ax+(bx-ax)*i/steps)/T),y=Math.floor((ay+(by-ay)*i/steps)/T);
          for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) mark(x+a,y+b);
        }
      }
      pois.push({x:plaza.x,y:plaza.y,kind:'hall'});
      campus.buildings.forEach(b=>pois.push({x:b.x+b.w/2,y:b.y+b.h/2,kind:'room'}));
    } else if (school) {
      // ---------- Instituto: planta baja (todo el mapa) y primera planta (más pequeña) ----------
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
    const campusHeight = H+5600;
    const placer = makePlacer(W, campus ? campusHeight : H);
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

    if(campus) {
      const {plaza,buildings}=campus;
      for(let i=0;i<buildings.length;i++) {
        const facade=buildings[i];
        const ground=houses.length;
        houses.push({id:ground,kind:'campusFacade',x:facade.x,y:facade.y,w:facade.w,h:facade.h,type:facade.type,v:i%2});
        addObstacle({t:'r',x:facade.x,y:facade.y,w:facade.w,h:facade.h});
        reserveRect(facade.x,facade.y,facade.w,facade.h,3);
        const {type,entry}=facade;
        // Cada interior está en su propia zona del mundo, separado por espacio vacío.
        const x=Math.round(W/2)-288,y=H+512+i*896;
        const w=type==='library'?576:512,height=type==='gym'?448:384;
        const cx=x+w/2,cy=y+height/2;
        const house={id:houses.length,ground,kind:'upper',campusRoom:true,type,x,y,w,h:height,wt:WT,doors:[],v:i%2};
        houses.push(house);
        buildWalls(x,y,w,height,[],'campus');
        const sides={top:[0,-1],bottom:[0,1],left:[-1,0],right:[1,0]};
        const opposite={top:'bottom',bottom:'top',left:'right',right:'left'};
        const portals=[];
        for(const [j,side] of [entry,opposite[entry]].entries()) {
          const [dx,dy]=sides[side];
          const offset=j===0?.5:.64;
          const ex=dx ? facade.x+facade.w*(dx>0?1:0) : facade.x+Math.round(facade.w*offset);
          const ey=dy ? facade.y+facade.h*(dy>0?1:0) : facade.y+Math.round(facade.h*offset);
          const outside={x:ex+dx*37,y:ey+dy*37};
          const sign=j===0?1:-1;
          const inside={x:cx,y:sign>0?y+height-49:y+49};
          const trigger=(point,width,height)=>({x:point.x-width/2,y:point.y-height/2,w:width,h:height});
          const doorOut=trigger(outside,dx?44:86,dy?44:86);
          const doorIn=trigger(inside,96,44);
          stairs.push({...doorOut,dir:'in',house:ground,room:house.id,to:{x:cx,y:inside.y-sign*61}});
          stairs.push({...doorIn,dir:'out',house:house.id,room:house.id,to:{x:outside.x+dx*52,y:outside.y+dy*52}});
          reserveRect(outside.x-96,outside.y-96,192,192,3);
          portals.push(inside,{x:cx,y:inside.y-sign*61});
          lights.push({...outside,r:103,kind:'lamp'});
        }
        const zones={
          classroom:[[-.54,-.58,78,32,'teacher'],[-.38,-.04,49,32,'desk'],[.33,-.21,49,30,'desk'],[-.39,.51,53,30,'desk']],
          library:[[-.72,-.15,34,132,'shelf'],[-.36,-.18,34,145,'shelf'],[0,0,34,72,'shelf'],
            [.36,-.14,34,148,'shelf'],[.72,-.21,34,132,'shelf'],
            [-.6,.58,98,33,'table'],[.57,.58,98,33,'table']],
          gym:[[-.58,.2,24,106,'bench'],[.38,-.55,86,36,'mat'],[.52,.38,26,94,'bench'],[-.29,-.48,65,26,'mat']],
          canteen:[[-.25,-.58,138,33,'counter'],[-.55,-.03,76,45,'table'],[.47,.05,79,40,'table'],[-.2,.53,87,36,'table']],
          lab:[[-.39,-.39,96,39,'counter'],[.4,-.17,64,28,'counter'],[-.3,.46,87,37,'table']],
        };
        const blockedDoor=shape=>portals.some(p=>Collision.distanceTo(shape,p.x,p.y)<34);
        function furnish(u,v,w,h,style) {
          const fx=Math.round(cx+u*(cx-x)-w/2+rng.int(-9,9));
          const fy=Math.round(cy+v*(cy-y)-h/2+rng.int(-8,8));
          const shape={t:'r',x:fx,y:fy,w,h};
          if(blockedDoor(shape)) return;
          tryPlace(shape,{type:'schoolFurniture',style,x:fx,y:fy,w,h,v:rng.int(0,3)},42);
        }
        zones[type].forEach(args=>furnish(...args));
        for(const [u,v] of [[.13,.09],[.29,.09],[.72,.09],[.87,.09],[.13,.81],[.86,.81]]) {
          const shape={t:'r',x:Math.round(x+w*u-15),y:Math.round(y+height*v),w:30,h:21};
          if(!blockedDoor(shape) && tryPlace(shape,{type:'locker',...shape,dir:'down'},8)>=0) addHide('locker',{...shape,houseId:house.id});
        }
        function lootSpot(originX,originY,away) {
          for(const d of [0,32,58,84,108]) for(const [u,v] of [[0,0],[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]) {
            const x1=Math.round(originX+u*d),y1=Math.round(originY+v*d);
            if(x1<x+38||y1<y+38||x1>x+w-38||y1>y+height-38) continue;
            if(away && Math.hypot(x1-away.x,y1-away.y)<76) continue;
            if(placer.canPlace({t:'c',x:x1,y:y1,r:22},0)) return {x:x1,y:y1};
          }
        }
        house.chest=lootSpot(cx,cy);
        house.mchest=lootSpot(x+w*.76,y+height*.72,house.chest);
        for(let j=0;j<20;j++){
          const px=rng.int(x+26,x+w-26),py=rng.int(y+30,y+height-30);
          if(!placer.canPlace({t:'c',x:px,y:py,r:8},0)) continue;
          indoor.push({type:rng.pick(['paper','book','chair']),x:px,y:py,rot:rng.range(-Math.PI,Math.PI)});
        }
        if(type==='classroom'||type==='lab') indoor.push({type:'board',x:Math.round(x+w*.33),y:y+17,rot:0});
        lights.push({x:cx-25,y:cy-34,r:161,kind:'lamp'});
      }
      // El patio es una plaza abierta. Árboles y bancos cortan la visión sin cerrar la vuelta.
      for(const [u,v] of [[-.61,-.45],[.59,-.48],[.5,.57],[-.64,.52]]) {
        const x=Math.round(plaza.x+u*plaza.r),y=Math.round(plaza.y+v*plaza.r);
        tryPlace({t:'c',x,y,r:22},{type:'tree',x,y,r:22,canopy:rng.int(53,76),v:rng.int(0,3)},28);
      }
      const fountain={t:'c',x:plaza.x,y:plaza.y,r:39};
      addObstacle(fountain,{type:'fountain',x:plaza.x,y:plaza.y,r:39});
      lights.push({x:plaza.x,y:plaza.y,r:238,kind:'moon'});
      totems.push({x:plaza.x+72,y:plaza.y+48});
      lights.push({x:plaza.x+72,y:plaza.y+48,r:125,kind:'totem'});
      // Senderos exteriores y zonas arboladas, con espacio alrededor de cada pabellón.
      for(let i=0;i<350;i++) {
        const x=rng.int(50,W-50),y=rng.int(50,H-50);
        if(Math.hypot(x-plaza.x,y-plaza.y)<plaza.r+35) continue;
        if(buildings.some(b=>x>b.x-75 && y>b.y-75 && x<b.x+b.w+75 && y<b.y+b.h+75)) continue;
        const cell=Math.floor(y/T)*cols+Math.floor(x/T);
        if(reserved[cell]===1 || reserved[cell]===3) continue;
        const closeBorder=x<W*.15 || x>W*.85 || y<H*.13 || y>H*.87;
        if(!closeBorder && !rng.chance(.42)) continue;
        const r=rng.int(13,25);
        if(tryPlace({t:'c',x,y,r},{type:'tree',x,y,r,canopy:rng.int(38,63),v:rng.int(0,3)},43)<0) continue;
        if(i%3===0) schoolBushes.push({x:x+23,y:y+31,r:23,v:rng.int(0,2)});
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
    const treeAttempts = school ? 0 : Math.floor(cols * rows * (village ? 0.4 : 0.9));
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
    const rockAttempts = school ? 0 : (big ? 260 : 180) * (village ? 3.5 : 1);
    for (let a = 0; a < rockAttempts; a++) {
      const x = Math.round(rng.range(30, W - 30));
      const y = Math.round(rng.range(30, H - 30));
      const r = rng.int(11, 24);
      const v = rng.int(0, 2);
      const tile = Math.floor(y / T) * cols + Math.floor(x / T);
      const onStreet = reserved[tile] === 1;
      if (reserved[tile] === 3) continue;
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
        if (reserved[tile] === 1 || reserved[tile] === 3) continue;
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
    const worldHeight = campus ? campusHeight : stairs.length ? upperY + 12 * T + 200 : H;
    if(campus) placer.add({t:'r',x:-40,y:H,w:W+80,h:60});
    else if (stairs.length) placer.add({ t: 'r', x: -40, y: H, w: W + 80, h: 60 });
    const obstacles = placer.list;
    const index = Collision.buildIndex(obstacles, W, worldHeight);

    // ---------- Arbustos (sin colisión, sirven para esconderse) ----------
    const bushes = schoolBushes;
    const bushCount = school ? 0 : Math.round((big ? 170 : 115) * (village ? 0.35 : 1));
    for (let a = 0; a < bushCount * 4 && bushes.length < bushCount; a++) {
      const x = Math.round(rng.range(40, W - 40));
      const y = Math.round(rng.range(40, H - 40));
      const r = rng.int(18, 30);
      const v = rng.int(0, 2);
      const tile = Math.floor(y / T) * cols + Math.floor(x / T);
      if (reserved[tile] === 1 || reserved[tile] === 3) continue;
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
      ...(campus ? { campus } : {}),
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

    if (opts.decor) map.decor = generateDecor(seed, map);
    return map;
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
      if (map.theme === 'school') {
        // instituto: papeles, cristales rotos, libros y algo de polvo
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
      if (onPath) type = roll < 0.6 ? 'pebble' : 'leaf';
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
    if (map.theme === 'school') return { decor, moss: moss.slice(0, Math.floor(moss.length / 3)), border, fireflies: fireflies0(rng, W, H) };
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
      ...(map.campus ? { campus:map.campus } : {}),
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
    const inside = map.campus ? houseAt(map,x,y) : -1;
    for (const h of map.hides || []) {
      if(h.houseId !== undefined && h.houseId !== inside) continue;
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
      if (h.kind === 'ruin' || h.kind === 'floor' || h.kind === 'campusFacade') continue; // sin techo / planta entera: no es un refugio
      if (x > h.x + h.wt && x < h.x + h.w - h.wt && y > h.y + h.wt && y < h.y + h.h - h.wt) return i;
    }
    return -1;
  }

  return { generateMap, serialize, deserialize, houseAt, stairsAt, hideAt, GAP };
});
