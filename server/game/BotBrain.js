/**
 * "Cerebro" de los bots. Funciona en el servidor, dentro del bucle de la
 * partida, y controla a los bots igual que un jugador: envía inputs de
 * movimiento a su cola y usa las mismas acciones (habilidades, objetos, E).
 * No hace trampas de visibilidad: un bot monstruo solo persigue a quien un
 * jugador monstruo también vería.
 *
 * Niveles (C.BOT_LEVELS):
 *  - easy: reacciona más tarde, detecta menos, duda más y pierde antes el rastro.
 *  - normal: piensa más despacio, ve menos, se mueve con algo de imprecisión
 *    y usa habilidades y objetos solo a veces.
 *  - expert: reacciona rápido, ve más lejos y usa habilidades más a menudo que Normal.
 */
const C = require('../../shared/constants');
const MapGen = require('../../shared/mapgen');
const { Nav, steer } = require('./Nav');

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

class BotBrain {
  constructor(game) {
    this.game = game;
    this.nav = new Nav(game.map);
  }

  init(p, level, now) {
    const cfg = C.BOT_LEVELS[level] || C.BOT_LEVELS.normal;
    p.bot = {
      level: C.BOT_LEVELS[level] ? level : 'normal',
      cfg,
      role: p.role,
      fleeing: false,
      seq: 0,
      path: [],
      goal: null,
      repathAt: 0,
      nextThink: now + 300 + Math.random() * 400,
      lastPos: { x: p.x, y: p.y },
      pauseUntil: 0,
      jitter: 0,
      lastSeen: null,
      lastSeenAt: 0,
      stayHidden: false,
    };
  }

  update(p, now) {
    const b = p.bot;
    if (!b) return;
    if (b.role !== p.role) {
      b.role = p.role; b.path = []; b.goal = null; b.lastSeen = null;
      b.pauseUntil = 0; b.fleeing = false; b.nextThink = now;
    }
    if (now >= b.nextThink) {
      const cfg = p.role === 'survivor' ? b.cfg.survivor : b.cfg;
      b.nextThink = now + cfg.thinkMs * (0.8 + Math.random() * 0.4);
      try {
        this.think(p, now);
      } catch (err) {
        // un fallo de un bot nunca debe parar la partida
        b.path = [];
      }
    }
    this.move(p, now);
  }

  // ------------------------------------------------------------ movimiento
  goTo(p, target, now, force) {
    const b = p.bot;
    if (!force && b.goal && dist(b.goal, target) < 48 && now < b.repathAt && b.path.length) return;
    b.goal = { x: target.x, y: target.y };
    b.repathAt = now + 700;
    // la navegación sabe cambiar de planta: si el destino está en otra, lleva a la escalera
    b.path = this.nav.path(p, target) || [];
  }

  move(p, now) {
    const b = p.bot;
    if (now < p.frozenUntil || p.hiddenIn !== null) return;
    if (now < b.pauseUntil) return; // "duda" (según dificultad)
    let dir = steer(p, b.path, !(p.role === 'survivor' && b.fleeing));
    if (!dir) return;
    if (b.jitter) {
      const a = Math.atan2(dir.y, dir.x) + b.jitter;
      dir = { x: Math.cos(a), y: Math.sin(a) };
    }
    if (p.inputQueue.length < 2) p.inputQueue.push({ seq: ++b.seq + 1e8, dx: dir.x, dy: dir.y });
  }

  // ------------------------------------------------------------ decisiones
  think(p, now) {
    const b = p.bot;
    const cfg = p.role === 'survivor' ? b.cfg.survivor : b.cfg;
    b.jitter = (Math.random() - 0.5) * cfg.jitter;
    if (cfg.hesitate && Math.random() < cfg.hesitate) b.pauseUntil = now + 250 + Math.random() * 350;
    // atascado: si casi no se ha movido, cambiar de rumbo
    if (b.path.length && dist(p, b.lastPos) < 6 && now >= p.frozenUntil && p.hiddenIn === null) {
      b.path = [];
      b.goal = null;
      if (!b.fleeing) this.goTo(p, this.nav.randomPoint(), now, true);
    }
    b.lastPos = { x: p.x, y: p.y };
    if (now < p.frozenUntil) return;
    if (p.role === 'monster') this.thinkMonster(p, now);
    else this.thinkSurvivor(p, now);
  }

  chance(p, base) {
    return Math.random() < base * (p.role === 'survivor' ? p.bot.cfg.survivor.skill : p.bot.cfg.skill);
  }

  ability(p, slot) {
    return this.game.handleAbility(p.id, slot);
  }

  useItem(p, type) {
    const i = p.inventory.indexOf(type);
    if (i >= 0) this.game.handleUseItem(p.id, i);
  }

  /** Objeto de su equipo cerca: ir a por él y recogerlo. */
  seekItem(p, now, radius) {
    if (p.inventory.length >= C.INVENTORY_SIZE) return false;
    let best = null;
    let bestD = radius;
    for (const it of this.game.items.items.values()) {
      if (C.ITEMS[it.type].team !== p.role || ['wood', 'dread', 'spectral', 'recall'].includes(it.type)) continue; // los bots no usan maderas ni los objetos espectrales
      const d = dist(it, p);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    if (!best) return false;
    if (bestD <= C.PICKUP_RANGE) this.game.handlePickup(p.id);
    else this.goTo(p, best, now);
    return true;
  }

  wander(p, now) {
    const b = p.bot;
    if (b.goal && b.path.length && dist(p, b.goal) > 40) return;
    const map = this.game.map;
    const roll = Math.random();
    let target;
    if (roll < 0.45 && map.pois.length) {
      const poi = map.pois[Math.floor(Math.random() * map.pois.length)];
      target = { x: poi.x + (Math.random() - 0.5) * 200, y: poi.y + (Math.random() - 0.5) * 200 };
    } else target = this.nav.randomPoint();
    this.goTo(p, target, now, true);
  }

  // ------------------------------------------------------------ monstruo
  thinkMonster(p, now) {
    const b = p.bot;
    const cfg = b.cfg;
    const g = this.game;
    // 1. ¿Ve a algún superviviente? (mismas reglas de visibilidad que un jugador)
    let target = null;
    let td = cfg.sight;
    let score = Infinity;
    for (const s of g.players.values()) {
      if (s.role !== 'survivor' || !g.visibleTo(p, s, now)) continue;
      const d = dist(p, s);
      // quien carga una reliquia es la presa prioritaria
      const carry = s.carrying !== null && s.carrying !== undefined;
      if (d < cfg.sight * (carry ? 1.3 : 1) && d * (carry ? 0.6 : 1) < score) {
        score = d * (carry ? 0.6 : 1);
        td = d;
        target = s;
      }
    }
    if (target) {
      b.lastSeen = { x: target.x, y: target.y };
      b.lastSeenAt = now;
      // los expertos se adelantan un poco a la dirección de huida
      const lead = cfg.skill > 0.6 && target.moving ? 40 : 0;
      this.goTo(p, { x: target.x + Math.cos(target.angle) * lead, y: target.y + Math.sin(target.angle) * lead }, now, true);
      if (td < 150 && p.dashUses < C.ABILITIES.monster[4].maxUses && now >= p.cd[4] && this.chance(p, 1)) this.ability(p, 4); // Embestida
      else if (td < 380 && now >= p.cd[1] && now >= p.fx.sprint && this.chance(p, 0.9)) this.ability(p, 1); // Sprint
      if (td < 700 && g.packReady(p, now) && this.chance(p, 0.8)) this.ability(p, 3); // Manada
      if (td < 500 && p.inventory.includes('speed') && this.chance(p, 1)) this.useItem(p, 'speed');
      return;
    }
    // 2. Objetos de rastreo en el inventario
    if (p.inventory.includes('radar') && this.chance(p, 0.8)) this.useItem(p, 'radar');
    if (p.inventory.includes('tracker') && this.chance(p, 0.8)) this.useItem(p, 'tracker');
    if (p.inventory.includes('trap') && Math.random() < 0.1) this.useItem(p, 'trap');
    // 3. Última posición vista
    if (b.lastSeen && now - b.lastSeenAt < (cfg.memoryMs ?? 5000)) {
      if (dist(p, b.lastSeen) < 40) {
        // ¿se habrá escondido cerca? registrar
        const h = MapGen.hideAt(g.map, p.x, p.y, C.HIDE.RANGE + 6);
        if (h && this.chance(p, 1)) g.handlePickup(p.id);
        b.lastSeen = null;
      } else this.goTo(p, b.lastSeen, now);
      return;
    }
    // 4. Rastreo: flechas hacia supervivientes
    if (now >= p.cd[2] && this.chance(p, 0.7)) this.ability(p, 2);
    const tracks = g.trackingFor(p, now);
    if (tracks && tracks.length) {
      const [ang] = tracks[0];
      this.goTo(p, { x: p.x + Math.cos(ang) * 350, y: p.y + Math.sin(ang) * 350 }, now);
      return;
    }
    // 5. Ritual: profanar reliquias caídas, recargar en el Tótem y vigilar el altar
    if (this.monsterRitual(p, now)) return;
    // 6. Objetos de monstruo cercanos
    if (this.seekItem(p, now, 300)) return;
    // 6. Registrar escondites que pille de camino
    const h = MapGen.hideAt(g.map, p.x, p.y, C.HIDE.RANGE + 6);
    if (h && now >= p.searchCd && this.chance(p, 0.5)) g.handlePickup(p.id);
    // 7. Patrullar
    this.wander(p, now);
  }

  /** Monstruo sin presa a la vista: reliquias caídas, Tótem y altar. */
  monsterRitual(p, now) {
    const g = this.game;
    const R = g.ritual;
    if (R && R.active) {
      let best = null;
      let bestD = 900;
      for (const r of R.relics) {
        if (r.state !== 'rest' || (r.x === r.home.x && r.y === r.home.y)) continue;
        const d = dist(p, r);
        if (d < bestD) {
          bestD = d;
          best = r;
        }
      }
      if (best && this.chance(p, 1.2)) {
        if (bestD > C.RITUAL.DEFILE_RANGE * 0.6) this.goTo(p, best, now);
        else p.bot.path = []; // quieto encima hasta profanarla
        return true;
      }
    }
    if (p.dashUses > 0 && p.totemCharges > 0) {
      const t = (g.map.totems || [])[0];
      if (t && dist(p, t) < 1000 && this.chance(p, 0.8)) {
        this.goTo(p, t, now);
        return true;
      }
    }
    if (R && R.active && Math.random() < 0.18 * p.bot.cfg.skill + 0.04) {
      const a = R.altar;
      this.goTo(p, { x: a.x + (Math.random() - 0.5) * a.r * 2.4, y: a.y + (Math.random() - 0.5) * a.r * 2.4 }, now, true);
      return true;
    }
    return false;
  }

  /** Superviviente sin peligro cerca: cumplir el ritual. */
  survivorRitual(p, now) {
    const g = this.game;
    const R = g.ritual;
    if (!R || !R.active) return false;
    const b = p.bot;
    const a = R.altar;
    const goAltar = () => {
      if (dist(p, a) > a.r * 0.55) this.goTo(p, { x: a.x + (b.altarDx ??= (Math.random() - 0.5) * a.r * 0.6), y: a.y + (b.altarDy ??= (Math.random() - 0.5) * a.r * 0.6) }, now);
      else b.path = []; // dentro del altar: quieto mientras se entrega
      return true;
    };
    if (R.carriedBy(p)) return goAltar();
    // un compañero está entregando cerca: ir a ayudar (va el doble de rápido)
    const ch = R.channeler && g.players.get(R.channeler);
    if (ch && dist(p, a) < 700) return goAltar();
    if (Math.random() > 0.55 + 0.4 * b.cfg.survivor.skill) return false;
    // reliquia libre más cercana que no tenga ya asignada otro bot
    let best = null;
    let bestD = 1700;
    for (const r of R.relics) {
      if (r.state !== 'rest') continue;
      let taken = false;
      for (const q of g.players.values()) if (q !== p && q.bot && q.role === 'survivor' && q.bot.relicGoal === r.id && dist(q, r) < dist(p, r)) taken = true;
      if (taken) continue;
      const d = dist(p, r);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    if (!best) return false;
    b.relicGoal = best.id;
    if (bestD <= C.RITUAL.RANGE - 6) g.handlePickup(p.id);
    else this.goTo(p, best, now);
    return true;
  }

  // ------------------------------------------------------------ superviviente
  thinkSurvivor(p, now) {
    const b = p.bot;
    const cfg = b.cfg.survivor;
    const g = this.game;
    const threats = [];
    let td = cfg.fear;
    const consider = m => {
      const d = dist(p,m);
      if (d < cfg.fear && this.nav.gridOf(m) === this.nav.gridOf(p)) {
        threats.push(m); td = Math.min(td,d);
      }
    };
    for (const m of g.players.values()) if (m.role === 'monster') consider(m);
    for (const c of g.clones.values()) consider(c);
    if (p.hiddenIn !== null) return;

    const carrying = !!(g.ritual && g.ritual.carriedBy(p));
    if (threats.length) {
      if (!carrying && td > 95 && td < 350 && now >= p.hideCd && MapGen.hideAt(g.map,p.x,p.y,C.HIDE.RANGE)) {
        g.handlePickup(p.id);
        if (p.hiddenIn !== null) { b.path=[]; b.goal=null; b.fleeing=false; return; }
      }
      if (!b.fleeing || !b.path.length || now >= b.repathAt) {
        const path = this.nav.escapePath(p, threats);
        if (path && path.length) {
          b.path = path; b.goal = path[path.length-1]; b.repathAt = now + (td < 220 ? 380 : 650);
        } else { b.path=[]; b.goal=null; this.wander(p,now); }
      }
      b.fleeing = true;
      b.pauseUntil = 0;
      if (td < 170 && !p.used.flash && this.chance(p, 1)) this.ability(p, 3); // Destello
      if (td < 320 && now >= p.cd[1] && now >= p.fx.sprint && p.energy >= C.ABILITIES.survivor[1].energyCost && this.chance(p, 1)) this.ability(p, 1); // Sprint
      if (td < 360 && now >= p.cd[2] && this.chance(p, 0.8)) this.ability(p, 2); // Señuelo
      if (td < 180 && p.inventory.includes('teleport') && this.chance(p, 1)) this.useItem(p, 'teleport');
      else if (td < 220 && p.inventory.includes('smoke') && this.chance(p, 1)) this.useItem(p, 'smoke');
      else if (td < 260 && p.inventory.includes('invis') && this.chance(p, 1)) this.useItem(p, 'invis');
      else if (td < 300 && p.inventory.includes('boots') && this.chance(p, 1)) this.useItem(p, 'boots');
      if (p.energy < 30 && p.inventory.includes('energy')) this.useItem(p, 'energy');
      return;
    }
    // sin peligro: ritual, objetos, escondites y paseo
    b.fleeing = false;
    if (this.survivorRitual(p, now)) return;
    if (this.seekItem(p, now, 400)) return;
    const h = MapGen.hideAt(g.map, p.x, p.y, C.HIDE.RANGE);
    if (h && !carrying && now >= p.hideCd && this.chance(p, 0.35)) {
      g.handlePickup(p.id);
      return;
    }
    if (Math.random() < 0.05 * cfg.skill + 0.03 && (g.map.hides || []).length && !b.path.length) {
      // ir a un escondite cercano
      const near = g.map.hides.filter((x) => x.y < g.map.height).sort((a, c) => dist(a, p) - dist(c, p))[0];
      if (near && dist(near, p) < 600) {
        const cx = near.t === 'c' ? near.x : near.x + near.w / 2;
        const cy = near.t === 'c' ? near.y + near.r + 20 : near.y + near.h + 20;
        this.goTo(p, { x: cx, y: cy }, now, true);
        return;
      }
    }
    this.wander(p, now);
  }
}

module.exports = { BotBrain };
