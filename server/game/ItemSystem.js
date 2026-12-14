/**
 * Sistema de objetos: aparición en el mapa, recogida y reaparición.
 * El uso de cada objeto está en Abilities.js (useItem).
 */
const C = require('../../shared/constants');

// Pesos por equipo, compartidos por la primera aparición y las reposiciones.
function pool(weights) {
  return Object.entries(weights).flatMap(([type, count]) => Array(count).fill(type));
}
const SURVIVOR_ITEMS = pool({boots: 31, energy: 31, smoke: 15, invis: 15, decoy: 3, teleport: 5});
// los cofres de las casas también pueden dar maderas (además de las sueltas por el mapa)
const SURVIVOR_CHEST_ITEMS = pool({boots: 26, energy: 26, smoke: 13, invis: 13, decoy: 3, teleport: 4, wood: 30});
const MONSTER_ITEMS = pool({speed: 2, tracker: 1, radar: 1, trap: 2, dread: 2, spectral: 2});
const RARE_ITEMS = pool({invis: 28, smoke: 28, medkit: 34, decoy: 5, teleport: 5});

class ItemSystem {
  constructor(game) {
    this.game = game;
    this.items = new Map(); // id -> {id, type, x, y}
    this.nextId = 1;
    this.pendingRespawns = []; // marcas de tiempo
    this.recallReadyAt = 0; // el Reclamo no vuelve a aparecer antes de esta hora
    this.pendingWood = []; // reposición de las maderas sueltas
    this.woodTarget = game.map.playerCount >= 4 ? 9 : 6; // maderas sueltas garantizadas por el mapa
    this.target = game.map.playerCount >= 4 ? 18 : 12;
    // Puntos fijos dentro de los edificios. Cada equipo solo ve los suyos:
    //  - superviviente: cofre del centro (reaparece a los 20 s; arriba en la mansión, objetos raros)
    //  - monstruo: junto a la puerta (reaparece a los 35 s; no hay en el piso de arriba)
    this.chests = [];
    (game.map.houses || []).forEach((h) => {
      if (h.chest) this.chests.push({ house: h.id, team: 'survivor', x: h.chest.x, y: h.chest.y, rare: !!h.rare, respawnMs: C.HOUSE.CHEST_RESPAWN_MS, itemId: null, respawnAt: 0 });
      if (h.mchest) {
        this.chests.push({ house: h.id, team: 'monster', x: h.mchest.x, y: h.mchest.y, rare: false, respawnMs: C.HOUSE.MONSTER_CHEST_RESPAWN_MS, itemId: null, respawnAt: 0 });
      }
    });
  }

  spawnInitial() {
    for (let i = 0; i < this.target; i++) this.spawn(false);
    for (let i = 0; i < this.woodTarget; i++) this.spawn(false, 'wood');
    this.chests.forEach((c) => this.fillChest(c, false));
  }

  /** Número de objetos "sueltos" (sin contar los de los cofres). */
  get looseCount() {
    let n = 0;
    for (const it of this.items.values()) if (it.chest === undefined && it.type !== 'wood') n++;
    return n;
  }

  fillChest(chest, announce) {
    const pool = chest.team === 'monster' ? MONSTER_ITEMS : chest.rare ? RARE_ITEMS : SURVIVOR_CHEST_ITEMS;
    const type = pool[Math.floor(Math.random() * pool.length)];
    const item = { id: this.nextId++, type, x: chest.x, y: chest.y, chest: chest.house };
    chest.itemId = item.id;
    this.items.set(item.id, item);
    if (announce) this.game.emitAll('game:itemSpawned', item);
  }

  randomType() {
    // la mitad de los objetos sueltos son de monstruo (C.LOOSE_MONSTER_SHARE)
    const list = Math.random() < C.LOOSE_MONSTER_SHARE ? MONSTER_ITEMS : SURVIVOR_ITEMS;
    return list[Math.floor(Math.random() * list.length)];
  }

  /** Busca una celda alcanzable lejos de jugadores y de otros objetos. */
  findSpot() {
    const map = this.game.map;
    for (let a = 0; a < 60; a++) {
      const cell = map.spawnCells[Math.floor(Math.random() * map.spawnCells.length)];
      const cx = cell % map.cols;
      const cy = (cell - cx) / map.cols;
      const x = cx * map.tile + map.tile / 2;
      const y = cy * map.tile + map.tile / 2;
      let ok = true;
      for (const it of this.items.values()) {
        if ((it.x - x) ** 2 + (it.y - y) ** 2 < 160 * 160) {
          ok = false;
          break;
        }
      }
      if (ok) {
        for (const p of this.game.players.values()) {
          if ((p.x - x) ** 2 + (p.y - y) ** 2 < 140 * 140) {
            ok = false;
            break;
          }
        }
      }
      if (ok) return { x, y };
    }
    return null;
  }

  spawn(announce, type = null) {
    const spot = this.findSpot();
    if (!spot) return null;
    const item = { id: this.nextId++, type: type || this.randomType(), x: spot.x, y: spot.y };
    this.items.set(item.id, item);
    if (announce) this.game.emitAll('game:itemSpawned', item);
    return item;
  }

  /** Reclamo: solo existe mientras una reliquia lleva ≥15 s tirada lejos de su sitio. */
  updateRecall(now) {
    const rit = this.game.ritual;
    if (!rit || !rit.active) return;
    const existing = Array.from(this.items.values()).filter((it) => it.type === 'recall');
    if (!rit.hasDropped(now)) {
      for (const it of existing) {
        this.items.delete(it.id);
        this.game.emitAll('game:itemCollected', { id: it.id, by: null, type: 'recall' });
      }
      return;
    }
    if (!existing.length && now >= this.recallReadyAt && rit.hasDropped(now, C.RECALL.DELAY_MS)) this.spawn(true, 'recall');
  }

  update(now) {
    this.updateRecall(now);
    while (this.pendingRespawns.length && this.pendingRespawns[0] <= now) {
      this.pendingRespawns.shift();
      if (this.looseCount < this.target) this.spawn(true);
    }
    while (this.pendingWood.length && this.pendingWood[0] <= now) {
      this.pendingWood.shift();
      this.spawn(true, 'wood');
    }
    for (const c of this.chests) if (c.itemId === null && now >= c.respawnAt) this.fillChest(c, true);
  }

  /**
   * Intenta recoger el objeto más cercano. Todas las comprobaciones se hacen
   * aquí: distancia, equipo del objeto, inventario lleno, objeto existente.
   */
  tryPickup(p, now) {
    if (now < p.cd.pickup) return { ok: false, reason: 'Espera un momento' };
    p.cd.pickup = now + 150; // anti-spam

    let best = null;
    let bestD = (C.PICKUP_RANGE + 8) ** 2;
    for (const it of this.items.values()) {
      if (C.ITEMS[it.type].team !== p.role) continue;
      const d = (it.x - p.x) ** 2 + (it.y - p.y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = it;
      }
    }
    if (!best) return { ok: false, reason: 'No hay ningún objeto cerca' };
    // las maderas no ocupan ranura: van a su propia reserva (máx. 3)
    if (best.type === 'wood') {
      if (p.planks >= C.PLANKS.MAX) return { ok: false, reason: `Ya llevas ${C.PLANKS.MAX} maderas` };
    } else if (p.inventory.length >= C.INVENTORY_SIZE) return { ok: false, reason: 'Inventario lleno (máx. 2)' };
    // Se borra inmediatamente: aunque lleguen dos peticiones a la vez,
    // la segunda ya no lo encontrará (el servidor procesa una por una).
    this.items.delete(best.id);
    if (best.type === 'recall') this.recallReadyAt = now + C.RECALL.COOLDOWN_MS;
    if (best.type === 'wood') p.planks++;
    else p.inventory.push(best.type);
    if (best.chest !== undefined) {
      const chest = this.chests.find((c) => c.itemId === best.id);
      chest.itemId = null;
      chest.respawnAt = now + chest.respawnMs;
    } else if (best.type === 'wood') this.pendingWood.push(now + C.ITEM_RESPAWN_MS);
    else this.pendingRespawns.push(now + C.ITEM_RESPAWN_MS);
    this.game.emitAll('game:itemCollected', { id: best.id, by: p.id, type: best.type });
    return { ok: true, type: best.type };
  }

  list() {
    return Array.from(this.items.values());
  }
}

module.exports = { ItemSystem };
