/**
 * Game: una partida en curso. Es la AUTORIDAD del juego.
 *
 * - Genera el mapa con una semilla y reparte roles y posiciones.
 * - Ejecuta un bucle fijo (30 ticks/s) que:
 *     1. procesa los inputs de movimiento de cada jugador (con colisiones),
 *     2. actualiza energía, señuelos, humo y objetos,
 *     3. comprueba capturas,
 *     4. comprueba condiciones de victoria y el temporizador,
 *     5. envía snapshots (15/s) personalizados a cada jugador.
 * - Al terminar limpia su intervalo y avisa a la sala.
 */
const crypto = require('crypto');
const C = require('../../shared/constants');
const MapGen = require('../../shared/mapgen');
const Collision = require('../../shared/collision');
const { createPlayerState, computeFlags, activeEffects, transformToMonster } = require('./PlayerState');
const { ItemSystem } = require('./ItemSystem');
const { BotBrain } = require('./BotBrain');
const { Nav, steer } = require('./Nav');
const { useAbility, useItem } = require('./Abilities');
const { Ritual } = require('./Ritual');

class Game {
  /**
   * @param {object} opts
   * @param {import('../rooms/Room').Room} opts.room
   * @param {number} opts.durationMs
   * @param {Function} opts.onEnd  callback(summary)
   */
  constructor({ room, io, durationMs, onEnd, seed, mapType, monsterId = null }) {
    this.forcedMonsterId = monsterId; // monstruo inicial elegido en la sala (null = al azar)
    this.mapType = C.MAP_TYPES[mapType] ? mapType : 'forest';
    this.room = room;
    this.io = io;
    this.durationMs = durationMs;
    this.onEnd = onEnd;
    this.seed = seed || crypto.randomInt(1, 2 ** 31 - 1);
    this.players = new Map();
    this.decoys = new Map();
    this.clones = new Map(); // clones de la Manada (monstruos temporales)
    this.smokes = new Map();
    this.blockedDoors = new Map(); // "casa:puerta" -> {rect, until}
    this.bellReadyAt = 0; // Campanario: recarga compartida
    this.traps = new Map(); // Cepos de los monstruos
    this.trail = []; // Rastro: huellas recientes
    this.frenzy = false;
    this.nextFxId = 1;
    this.tickCount = 0;
    this.ended = false;
    this.interval = null;
    this.events = []; // registro de capturas para la pantalla final
    this.ritual = new Ritual(this); // sin mapa todavía: inactivo hasta start()
  }

  // ---------------------------------------------------------------- inicio
  start(lobbyPlayers) {
    const now = Date.now();
    this.map = MapGen.generateMap(this.seed, lobbyPlayers.length, { type: this.mapType, mode: this.room.settings?.mode });
    this.items = new ItemSystem(this);

    // Rol aleatorio: un monstruo
    const forced = lobbyPlayers.findIndex((lp) => lp.id === this.forcedMonsterId);
    const monsterIdx = forced >= 0 ? forced : crypto.randomInt(0, lobbyPlayers.length);
    const spawns = this.pickSpawns(lobbyPlayers.length);
    lobbyPlayers.forEach((lp, i) => {
      const role = i === monsterIdx ? 'monster' : 'survivor';
      // el monstruo usa el primer spawn (alejado del resto)
      const s = i === monsterIdx ? spawns[0] : spawns[i < monsterIdx ? i + 1 : i];
      // los bots no tienen socket: usan un canal propio al que no escucha nadie
      const ps = createPlayerState(Object.assign({}, lp, { socketId: lp.socketId || `bot:${lp.id}` }), role, s.x, s.y, now);
      ps.isBot = !!lp.isBot;
      if (role === 'monster') {
        ps.frozenUntil = now + C.START_FREEZE_MS;
        ps.noCaptureUntil = now + C.START_FREEZE_MS;
      }
      this.players.set(lp.id, ps);
    });
    this.items.spawnInitial();
    this.ritual = new Ritual(this); // objetivo del mapa (solo bosque e instituto normales)
    // cerebro de los bots (navegación por la rejilla del mapa)
    this.brain = new BotBrain(this);
    this.nav = this.brain.nav;
    for (const p of this.players.values()) if (p.isBot) this.brain.init(p, (lobbyPlayers.find((l) => l.id === p.id) || {}).level, now);

    this.startedAt = now;
    this.initialCount = lobbyPlayers.length;
    this.endsAt = now + this.durationMs;
    this.ritual.schedule(now, this.durationMs);

    const roster = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      // La etiqueta del monstruo recupera el apodo o el nombre original del bot.
      monsterName: this.room.settings?.mode === '67' ? this.room.players.get(p.id).name : p.name,
      color: p.color,
      role: p.role,
      x: Math.round(p.x),
      y: Math.round(p.y),
      // bufanda de Aldren (recompensa estética de las Crónicas); el 67 no la usa
      scarf: this.room.settings?.mode !== '67' && !!this.room.players?.get?.(p.id)?.scarf,
    }));
    for (const p of this.players.values()) {
      this.io.to(p.socketId).emit('game:started', {
        seed: this.seed,
        mapType: this.mapType,
        mode: this.room.settings?.mode || 'normal',
        playerCount: lobbyPlayers.length,
        checksum: this.map.checksum,
        durationMs: this.durationMs,
        startFreezeMs: C.START_FREEZE_MS,
        you: p.id,
        players: roster,
        items: this.items.list(),
        ritual: this.ritual.active ? { kind: this.ritual.kind, relics: this.ritual.list() } : null,
      });
    }
    // Bucle de paso fijo guiado por el tiempo real: en Windows el reloj de
    // setInterval tiene poca precisión (un intervalo de 33 ms se convierte en
    // ~47 ms, es decir, 21 ticks/s). Por eso se llama más a menudo y se ejecutan
    // tantos ticks como correspondan al tiempo transcurrido: siempre 30 por segundo.
    this.lastLoop = performance.now();
    this.acc = 0;
    this.interval = setInterval(() => this.loop(), 1000 / (C.TICK_RATE * 2));
  }

  /** Posiciones iniciales válidas: monstruo lejos, supervivientes separados. */
  pickSpawns(n) {
    const map = this.map;
    const cellPos = (cell) => {
      const cx = cell % map.cols;
      const cy = (cell - cx) / map.cols;
      return { x: cx * map.tile + map.tile / 2, y: cy * map.tile + map.tile / 2 };
    };
    const rand = () => cellPos(map.spawnCells[crypto.randomInt(0, map.spawnCells.length)]);
    const out = [rand()];
    const minMonster = Math.min(map.width, map.height) * 0.45;
    for (let i = 1; i < n; i++) {
      let best = null;
      let bestScore = -1;
      for (let a = 0; a < 80; a++) {
        const c = rand();
        const dm = Math.hypot(c.x - out[0].x, c.y - out[0].y);
        let dOther = Infinity;
        for (let k = 1; k < out.length; k++) dOther = Math.min(dOther, Math.hypot(c.x - out[k].x, c.y - out[k].y));
        if (dm >= minMonster && dOther >= 260) {
          best = c;
          break;
        }
        const score = Math.min(dm / minMonster, dOther / 260);
        if (score > bestScore) {
          bestScore = score;
          best = c;
        }
      }
      out.push(best);
    }
    return out;
  }

  // ---------------------------------------------------------------- bucle
  loop() {
    const STEP_MS = 1000 / C.TICK_RATE;
    const now = performance.now();
    this.acc += now - this.lastLoop;
    this.lastLoop = now;
    let n = 0;
    while (this.acc >= STEP_MS && !this.ended) {
      this.acc -= STEP_MS;
      this.safeTick();
      // si el servidor se ha quedado muy atrás (por ejemplo, el PC se ha dormido), no intentar recuperar todo
      if (++n >= 5) {
        this.acc = 0;
        break;
      }
    }
  }

  safeTick() {
    try {
      this.tick();
    } catch (err) {
      // Un error en una partida no debe tumbar el servidor entero
      console.error('[game] error en tick:', err);
      this.end('none', 'server_error');
    }
  }

  tick() {
    if (this.ended) return;
    const now = Date.now();
    const dt = C.STEP_SECONDS;
    this.tickCount++;

    // 0. Los bots deciden y meten sus inputs en la cola (como un jugador)
    for (const p of this.players.values()) if (p.bot) this.brain.update(p, now);

    // 1. Movimiento
    for (const p of this.players.values()) {
      p.inputBudget = Math.min(C.INPUT_BUDGET_MAX, p.inputBudget + 1);
      let moved = false;
      while (p.inputBudget >= 1 && p.inputQueue.length) {
        const inp = p.inputQueue.shift();
        p.inputBudget -= 1;
        if (p.hiddenIn !== null && (inp.dx !== 0 || inp.dy !== 0)) this.exitHide(p, now, 'move');
        const speed = C.getSpeed(p.role, computeFlags(p, now));
        if (speed > 0 && (inp.dx !== 0 || inp.dy !== 0)) {
          Collision.move(this.map.index, p, C.PLAYER_RADIUS, inp.dx * speed * dt, inp.dy * speed * dt);
          p.angle = Math.atan2(inp.dy, inp.dx);
          moved = true;
        }
        p.lastSeq = inp.seq;
      }
      p.moving = moved;
      // 1b. Escaleras de la mansión: al pisar la zona, el servidor te lleva
      // al otro piso (con una pequeña espera para no rebotar)
      const st = MapGen.stairsAt(this.map, p.x, p.y);
      if (st && now >= (p.stairsCd || 0)) {
        p.x = st.to.x;
        p.y = st.to.y;
        p.stairsCd = now + 700;
        // Al subir al piso de arriba nadie puede capturarte durante unos segundos (no se indica en pantalla): tiempo para
        // ver si hay un monstruo esperando, coger el objeto y volver a bajar.
        if (st.dir === 'up' && p.role === 'survivor') p.stairGraceUntil = now + C.STAIRS_GRACE_MS;
        this.io.to(p.socketId).emit('game:stairs', { dir: st.dir });
      }
      // 2. Energía
      // ¿Está dentro de una casa? (-1 si no)
      p.house = MapGen.houseAt(this.map, p.x, p.y);
      this.updateShelter(p, now);
      this.applyEnergy(p, now, dt);
      this.checkBell(p, now);
      this.updateTrail(p, now);
      if (p.role === 'monster') this.monsterPerks(p, now);
      if (p.spectral && now >= p.spectral.until) this.endSpectral(p, now);
      else if (p.spectral) this.updateHaunting(p, now);
      // humo: los monstruos dentro de la nube van más lentos
      p.smoked = p.role === 'monster' && this.inSmoke(p);
      // escondite: salida automática al agotar el tiempo
      if (p.hiddenIn !== null && now >= p.hideUntil) this.exitHide(p, now, 'time');
    }

    // 2a. Maderas del monstruo que caducan, y rotura manteniendo E
    for (const [key, d] of this.blockedDoors) if (now >= d.until) this.unplankDoor(key, null, true);
    this.updateBreaking(now, dt);

    // 2a2. Frenesí, cepos y limpieza de huellas viejas
    this.updateFrenzy(now);
    this.updateTraps(now);
    while (this.trail.length && now - this.trail[0].t > C.MONSTER.TRAIL_MS) this.trail.shift();

    // 2b. Señuelos, humo y objetos
    this.updateDecoys(now, dt);
    this.updateClones(now, dt);
    for (const [id, s] of this.smokes) if (now >= s.until) this.smokes.delete(id);
    this.items.update(now);
    this.ritual.update(now, dt);
    if (this.ended) return;

    // 3. Capturas
    this.checkCaptures(now);
    if (this.ended) return;

    // 4. Temporizador
    if (now >= this.endsAt) {
      // Con Ritual en el mapa no se escapa sin completarlo: al acabar el tiempo ganan los monstruos.
      this.end(this.countRole('survivor') > 0 && !this.ritual.active ? 'survivors' : 'monsters', 'time_up');
      return;
    }

    // 5. Snapshots
    if (this.tickCount % C.SNAPSHOT_EVERY === 0) this.broadcastState(now);
  }

  /**
   * Olfato: el refugio solo oculta durante SHELTER_MS seguidos en el mismo
   * edificio (los dos pisos de la mansión cuentan como uno). Si se agota, hay
   * que pasar SHELTER_RECHARGE_MS fuera para que vuelva a funcionar.
   */
  updateShelter(p, now) {
    const h = p.house >= 0 ? this.map.houses[p.house] : null;
    const building = h ? (h.ground !== undefined ? h.ground : h.id) : -1;
    if (building !== p.building) {
      if (p.building >= 0 && p.shelterExpired) p.shelterBlockedUntil = now + C.HOUSE.SHELTER_RECHARGE_MS;
      p.shelterExpired = false;
      p.building = building;
      p.buildingSince = now;
    }
    if (building < 0) {
      p.shelterActive = false;
      return;
    }
    if (now - p.buildingSince >= C.HOUSE.SHELTER_MS) p.shelterExpired = true;
    p.shelterActive = !p.shelterExpired && now >= (p.shelterBlockedUntil || 0);
  }

  /** Energía de los supervivientes: x3 dentro de un edificio, sin regenerar mientras esprinta. */
  applyEnergy(p, now, dt) {
    if (p.role !== 'survivor' || now < p.fx.sprint) return;
    const regen = C.ENERGY_REGEN * (p.house >= 0 ? C.HOUSE.ENERGY_REGEN_MULT : 1);
    p.energy = Math.min(C.ENERGY_MAX, p.energy + regen * dt);
  }

  /** Guarida (mansión) y Tótem: rellena embestidas desde una reserva de 3 por monstruo. */
  monsterPerks(p, now) {
    const M = C.MONSTER;
    // Guarida: el monstruo inicial recibe un Rastreo gratis la primera vez que entra en la mansión
    if (p.initialRole === 'monster' && !p.lairUsed && p.house >= 0 && this.map.houses[p.house].kind !== 'house') {
      p.lairUsed = true;
      p.fx.track = now + M.LAIR_TRACK_MS;
      p.fx.trackRange = M.LAIR_TRACK_RANGE;
      this.io.to(p.socketId).emit('game:notice', { kind: 'lair', text: 'Guarida: Rastreo gratis durante 6 s' });
    }
    // El Tótem también limpia el debuff del Campanario (aunque ya no le queden cargas)
    if (now < p.fx.slow) {
      for (const t of this.map.totems || []) {
        if ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 > M.TOTEM_RANGE * M.TOTEM_RANGE) continue;
        p.fx.slow = 0;
        this.io.to(p.socketId).emit('game:notice', { kind: 'totem', text: 'Tótem: te libras de la lentitud del Campanario' });
        break;
      }
    }
    if (!p.dashUses || !(p.totemCharges > 0)) return;
    for (const t of this.map.totems || []) {
      if ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 > M.TOTEM_RANGE * M.TOTEM_RANGE) continue;
      const give = Math.min(p.dashUses, p.totemCharges);
      p.dashUses -= give;
      p.totemCharges -= give;
      const left = p.totemCharges ? `le quedan ${p.totemCharges}` : 'ya no le quedan más';
      this.io.to(p.socketId).emit('game:notice', { kind: 'totem', text: `Tótem: +${give} embestida${give > 1 ? 's' : ''} (${left})` });
      return;
    }
  }

  /** Puerta (sin maderas) más cercana a `p`, dentro del alcance, o null. */
  nearestFreeDoor(p) {
    let best = null;
    let bestD = C.MONSTER.DOOR_RANGE * C.MONSTER.DOOR_RANGE;
    (this.map.houses || []).forEach((h) => {
      h.doors.forEach((d, i) => {
        const dist = (p.x - (d.x + d.w / 2)) ** 2 + (p.y - (d.y + d.h / 2)) ** 2;
        if (dist < bestD && !this.blockedDoors.has(`${h.id}:${i}`)) {
          bestD = dist;
          best = { house: h.id, door: i, d };
        }
      });
    });
    return best;
  }

  /** Puerta con maderas más cercana a `p`, dentro del alcance, o null. */
  nearestPlankedDoor(p) {
    const mine = p.role;
    let best = null;
    let bestD = C.MONSTER.DOOR_RANGE * C.MONSTER.DOOR_RANGE;
    for (const [key, b] of this.blockedDoors) {
      // el superviviente solo rompe las maderas de su bando; el monstruo, cualquiera
      if (mine === 'survivor' && b.team !== 'survivor') continue;
      const dist = (p.x - (b.rect.x + b.rect.w / 2)) ** 2 + (p.y - (b.rect.y + b.rect.h / 2)) ** 2;
      if (dist < bestD) {
        bestD = dist;
        best = key;
      }
    }
    return best;
  }

  /** Pone maderas en una puerta. Las del monstruo caducan; las del superviviente duran hasta que alguien las rompa. */
  plankDoor(p, best, now) {
    const rect = { t: 'r', x: best.d.x, y: best.d.y, w: best.d.w, h: best.d.h };
    this.map.index.dynamic.push(rect);
    this.blockedDoors.set(`${best.house}:${best.door}`, { house: best.house, door: best.door, rect, until: p.role === 'monster' ? now + C.PLANKS.MONSTER_MS : Infinity, team: p.role, by: p.id });
    // quien esté justo en el hueco sale empujado por las colisiones
    for (const q of this.players.values()) Collision.resolve(this.map.index, q, C.PLAYER_RADIUS);
    this.emitAll('game:door', { house: best.house, door: best.door, blocked: true, by: p.id, ms: p.role === 'monster' ? C.PLANKS.MONSTER_MS : 0 });
  }

  /** Quita las maderas de una puerta. */
  unplankDoor(key, by, expired = false) {
    const d = this.blockedDoors.get(key);
    if (!d) return;
    this.blockedDoors.delete(key);
    const i = this.map.index.dynamic.indexOf(d.rect);
    if (i >= 0) this.map.index.dynamic.splice(i, 1);
    this.emitAll('game:door', { house: d.house, door: d.door, blocked: false, broken: !expired, by });
  }

  /** Atrancar puerta (monstruos, tecla E): sin recarga y sin recoger nada. null = no hay puerta cerca. */
  tryBlockDoor(p, now) {
    const best = this.nearestFreeDoor(p);
    if (!best) return null; // no hay puerta cerca: que el cliente muestre el mensaje normal
    this.plankDoor(p, best, now);
    return { ok: true, door: true };
  }

  /** Maderas del superviviente (tecla F): sin recarga, gasta una de la mochila (máx. 3). */
  placePlank(p, now) {
    if (p.role === 'monster') {
      const res = this.tryBlockDoor(p, now);
      return res ? { ...res, ability: 'planks' } : { ok: false, reason: 'No hay ninguna puerta libre cerca' };
    }
    if (p.planks <= 0) return { ok: false, reason: 'No tienes maderas: recógelas en el mapa' };
    const best = this.nearestFreeDoor(p);
    if (!best) return { ok: false, reason: 'No hay ninguna puerta libre cerca' };
    p.planks--;
    this.plankDoor(p, best, now);
    return { ok: true };
  }

  /** Romper maderas: mantener E junto a la puerta C.PLANKS.BREAK_MS (monstruos: cualquiera; supervivientes: las suyas). */
  updateBreaking(now, dt) {
    const send = this.tickCount % C.SNAPSHOT_EVERY === 0;
    for (const p of this.players.values()) {
      const key = p.holdE && now >= p.frozenUntil && p.hiddenIn === null ? this.nearestPlankedDoor(p) : null;
      if (!key) {
        if (p.breakKey) {
          p.breakKey = null;
          p.breakMs = 0;
          if (!p.isBot) this.io.to(p.socketId).emit('game:breaking', { pct: 0 });
        }
        continue;
      }
      if (p.breakKey !== key) {
        p.breakKey = key;
        p.breakMs = 0;
      }
      p.breakMs += dt * 1000;
      if (p.breakMs >= C.PLANKS.BREAK_MS) {
        p.breakKey = null;
        p.breakMs = 0;
        this.unplankDoor(key, p.id);
        if (!p.isBot) this.io.to(p.socketId).emit('game:breaking', { pct: 0, done: true });
      } else if (send && !p.isBot) {
        this.io.to(p.socketId).emit('game:breaking', { pct: Math.round(p.breakMs / C.PLANKS.BREAK_MS * 100) });
      }
    }
  }

  /** E mantenida o soltada (solo cuenta para romper maderas). */
  handleHold(playerId, on) {
    const p = this.players.get(playerId);
    if (!p || this.ended) return { ok: false };
    p.holdE = !!on;
    return { ok: true };
  }

  countRole(role) {
    let n = 0;
    for (const p of this.players.values()) if (p.role === role) n++;
    return n;
  }

  // ---------------------------------------------------------------- capturas
  /**
   * Validación de capturas (todo en el servidor):
   *  - distancia entre centros < CAPTURE_DISTANCE
   *  - uno es monstruo y otro superviviente
   *  - el monstruo no está congelado ni protegido (recién transformado)
   * Como el servidor procesa los supervivientes de uno en uno y el superviviente
   * cambia de rol inmediatamente, dos monstruos NUNCA pueden capturar al
   * mismo superviviente a la vez.
   */
  checkCaptures(now) {
    const monsters = [];
    for (const p of this.players.values()) if (p.role === 'monster' && !p.spectral && now >= p.noCaptureUntil && now >= p.frozenUntil) monsters.push(p);
    // los clones de la Manada también capturan (la captura cuenta para su dueño)
    for (const c of this.clones.values()) if (now >= c.frozenUntil) monsters.push(c);
    if (!monsters.length) return;
    const d2max = C.CAPTURE_DISTANCE * C.CAPTURE_DISTANCE;

    for (const s of this.players.values()) {
      if (s.role !== 'survivor' || now < s.shieldUntil || now < (s.stairGraceUntil || 0) || s.hiddenIn !== null) continue; // Botiquín, recién subido o escondido
      let captor = null;
      let best = d2max;
      for (const m of monsters) {
        if (now < m.frozenUntil) continue; // aturdido por un Botiquín en este mismo tick
        const d2 = (m.x - s.x) ** 2 + (m.y - s.y) ** 2;
        if (d2 < best) {
          best = d2;
          captor = m;
        }
      }
      if (!captor) continue;
      const kit = s.inventory.indexOf('medkit');
      if (kit >= 0) this.saveWithMedkit(s, captor, kit, now);
      else this.capture(s, this.captorOf(captor), now);
    }

    // Monstruos que tocan un señuelo lo hacen estallar
    for (const [id, d] of this.decoys) {
      for (const m of monsters) {
        if ((m.x - d.x) ** 2 + (m.y - d.y) ** 2 < d2max) {
          this.decoys.delete(id);
          // El monstruo que muerde un señuelo queda aturdido
          const owner = this.players.get(d.ownerId);
          if (owner && !m.isClone) this.creditStun(owner,m,now + C.DECOY_STUN_MS);
          else m.frozenUntil = Math.max(m.frozenUntil, now + C.DECOY_STUN_MS);
          this.emitAll('game:decoyGone', { id, x: Math.round(d.x), y: Math.round(d.y), popped: true, by: m.id });
          if (m.socketId) this.io.to(m.socketId).emit('game:notice', { kind: 'decoyStun', text: '¡Era un señuelo! Aturdido 2 s' });
          break;
        }
      }
    }
  }

  /** Quién se apunta una captura: el propio monstruo, o el dueño de un clon. */
  captorOf(c) {
    if (!c.isClone) return c;
    return this.players.get(c.ownerId) || { id: null, name: c.name, captures: 0, fx: { boost: 0 }, socketId: null };
  }

  // ------------------------------------------------------------ Manada (clones)
  /** La Manada se desbloquea a mitad de partida. */
  packUnlockIn(now) {
    const def = C.ABILITIES.monster[3];
    return Math.max(0, this.endsAt - now - this.durationMs * (1 - def.unlockAt));
  }

  /** Solo el monstruo original, sin capturas, puede desbloquear Manada. */
  packBlockReason(p) {
    if (p.role !== 'monster' || p.initialRole !== 'monster') return 'initialOnly';
    if (p.captures > 0) return 'captured';
    return null;
  }

  packReady(p, now) {
    return !this.packBlockReason(p) && !p.used.pack && this.packUnlockIn(now) === 0 && now >= p.frozenUntil && p.hiddenIn === null;
  }

  /** Manada: el monstruo se "multiplica por 3" (2 clones) durante unos segundos. */
  spawnPack(p, def, now) {
    const ids = [];
    for (let k = 0; k < def.clones; k++) {
      const id = `c${this.nextFxId++}`;
      const ang = (k / def.clones) * Math.PI * 2 + Math.random();
      const c = { id, isClone: true, ownerId: p.id, name: p.name, x: p.x, y: p.y, angle: ang, until: now + def.duration, frozenUntil: now + 250, noCaptureUntil: 0, path: [], repathAt: 0 };
      Collision.move(this.map.index, c, C.PLAYER_RADIUS, Math.cos(ang) * 40, Math.sin(ang) * 40);
      this.clones.set(id, c);
      ids.push(id);
    }
    this.emitAll('game:pack', { owner: p.id, name: p.name, ids, ms: def.duration, x: Math.round(p.x), y: Math.round(p.y) });
  }

  updateClones(now, dt) {
    for (const [id, c] of this.clones) {
      if (now >= c.until || !this.players.has(c.ownerId)) {
        this.clones.delete(id);
        this.emitAll('game:cloneGone', { id, x: Math.round(c.x), y: Math.round(c.y) });
        continue;
      }
      if (now < c.frozenUntil) continue;
      // persiguen al superviviente visible más cercano (mismas reglas que un monstruo)
      if (now >= c.repathAt) {
        c.repathAt = now + 350;
        let best = null;
        let bestD = 1100;
        const viewer = { role: 'monster', x: c.x, y: c.y, house: MapGen.houseAt(this.map, c.x, c.y) };
        for (const s of this.players.values()) {
          if (s.role !== 'survivor' || !this.visibleTo(viewer, s, now)) continue;
          const d = Math.hypot(s.x - c.x, s.y - c.y);
          if (d < bestD) {
            bestD = d;
            best = s;
          }
        }
        if (best) c.path = this.nav.path(c, best) || [];
        else if (!c.path.length) c.path = this.nav.path(c, this.nav.randomPoint()) || [];
      }
      const dir = steer(c, c.path);
      if (!dir) continue;
      const step = C.SPEED.monster * dt;
      Collision.move(this.map.index, c, C.PLAYER_RADIUS, dir.x * step, dir.y * step);
      c.angle = Math.atan2(dir.y, dir.x);
    }
  }

  /** Destello: congela un momento a los monstruos (y clones) cercanos. */
  flash(p, def, now) {
    const r2 = def.range * def.range;
    let hit = 0;
    for (const m of this.players.values()) {
      if (m.role !== 'monster' || (m.x - p.x) ** 2 + (m.y - p.y) ** 2 > r2) continue;
      this.creditStun(p,m,now + def.stunMs);
      hit++;
    }
    for (const c of this.clones.values()) {
      if ((c.x - p.x) ** 2 + (c.y - p.y) ** 2 <= r2) c.frozenUntil = Math.max(c.frozenUntil, now + def.stunMs);
    }
    this.emitAll('game:flash', { id: p.id, x: Math.round(p.x), y: Math.round(p.y), r: def.range, hit });
  }

  /** Cuenta impactos efectivos sobre jugadores monstruo, nunca sobre clones. */
  creditStun(by, monster, until) {
    if (until <= monster.frozenUntil) return;
    monster.frozenUntil = until;
    by.stuns = (by.stuns || 0) + 1;
  }

  /** Teletransporte: a un punto aleatorio transitable del mapa. */
  teleportRandom(p, now) {
    const from = { x: Math.round(p.x), y: Math.round(p.y) };
    let to = null;
    for (let a = 0; a < 30 && !to; a++) {
      const cand = this.nav.randomPoint();
      if (!Collision.blocked(this.map.index, cand.x, cand.y, C.PLAYER_RADIUS)) to = cand;
    }
    if (!to) return;
    if (p.hiddenIn !== null) this.exitHide(p, now, 'teleport');
    this.ritual.drop(p, 'teleport'); // la reliquia no viaja contigo
    p.x = to.x;
    p.y = to.y;
    p.inputQueue.length = 0;
    // los supervivientes ven adónde va; los monstruos solo dónde desaparece
    this.emitTeam('survivor', 'game:teleport', { id: p.id, from, to: { x: Math.round(to.x), y: Math.round(to.y) } });
    this.emitTeam('monster', 'game:teleport', { id: p.id, from });
  }

  /** Botiquín: en vez de transformarse, el superviviente queda protegido y el monstruo aturdido. */
  saveWithMedkit(s, m, slot, now) {
    const def = C.ITEMS.medkit;
    s.inventory.splice(slot, 1);
    s.shieldUntil = now + def.protectMs;
    s.fx.sprint = Math.max(s.fx.sprint, now + 1500); // pequeño impulso para escapar
    if (m.isClone) m.frozenUntil = now + def.stunMs;
    else this.creditStun(s,m,now + def.stunMs);
    this.emitAll('game:saved', { victimId: s.id, monsterId: m.id, x: Math.round(s.x), y: Math.round(s.y) });
  }

  /**
   * Multiplicador de recarga según el número de monstruos. Con más monstruos,
   * las habilidades de ellos tardan más y las de los supervivientes menos.
   */
  cooldownMult(role) {
    const extra = Math.max(0, this.countRole('monster') - 1);
    const S = C.COOLDOWN_SCALE;
    if (role === 'monster') return Math.min(S.MONSTER_MAX, 1 + S.MONSTER_PER * extra);
    return Math.max(S.SURVIVOR_MIN, 1 - S.SURVIVOR_PER * extra);
  }

  /** Esconderse (superviviente, tecla E junto a un escondite libre). */
  tryHide(p, now) {
    const h = MapGen.hideAt(this.map, p.x, p.y, C.HIDE.RANGE);
    if (!h) return null;
    if (this.ritual.carriedBy(p)) return { ok: false, reason: 'No puedes esconderte con la reliquia (E para soltarla)' };
    if (now < p.hideCd) return { ok: false, reason: `Espera ${Math.ceil((p.hideCd - now) / 1000)} s para volver a esconderte` };
    for (const q of this.players.values()) if (q.hiddenIn === h.id) return { ok: false, reason: 'Ya hay alguien escondido ahí' };
    p.hiddenIn = h.id;
    p.hideFrom = { x: p.x, y: p.y };
    p.x = h.t === 'c' ? h.x : h.x + h.w / 2;
    p.y = h.t === 'c' ? h.y : h.y + h.h / 2;
    p.hideUntil = now + C.HIDE.MAX_MS;
    p.inputQueue.length = 0;
    this.emitTeam('survivor', 'game:hidden', { id: p.id, hide: h.id, kind: h.kind, on: true });
    return { ok: true, hide: true, kind: h.kind };
  }

  exitHide(p, now, reason) {
    if (p.hiddenIn === null) return;
    const h = this.map.hides[p.hiddenIn];
    p.hiddenIn = null;
    // salir por donde entró (o por el hueco libre más cercano)
    if (p.hideFrom) {
      let out = p.hideFrom;
      if (Collision.blocked(this.map.index, out.x, out.y, C.PLAYER_RADIUS)) {
        out = null;
        for (let r = 30; r <= 90 && !out; r += 10) {
          for (let k = 0; k < 16 && !out; k++) {
            const x = p.x + Math.cos((k / 16) * Math.PI * 2) * r;
            const y = p.y + Math.sin((k / 16) * Math.PI * 2) * r;
            if (!Collision.blocked(this.map.index, x, y, C.PLAYER_RADIUS)) out = { x, y };
          }
        }
      }
      if (out) {
        p.x = out.x;
        p.y = out.y;
      }
      p.hideFrom = null;
    }
    p.hideCd = now + C.HIDE.COOLDOWN_MS;
    this.emitTeam('survivor', 'game:hidden', { id: p.id, hide: h ? h.id : null, on: false, reason });
  }

  /** Registrar (monstruo, tecla E): si hay alguien dentro, sale aturdido. */
  searchHide(m, now) {
    const h = MapGen.hideAt(this.map, m.x, m.y, C.HIDE.RANGE + 6);
    if (!h) return null;
    if (now < m.searchCd) return { ok: false, reason: 'Espera un momento para registrar otra vez' };
    const name = C.HIDE.NAMES[h.kind] || 'escondite';
    let found = null;
    for (const q of this.players.values()) if (q.hiddenIn === h.id) found = q;
    if (!found) {
      m.searchCd = now + C.HIDE.SEARCH_CD_MS;
      this.emitTeam('survivor', 'game:searched', { by: m.name, kind: h.kind });
      return { ok: true, search: true, found: false, reason: `El ${name} está vacío` };
    }
    this.exitHide(found, now, 'found');
    found.frozenUntil = Math.max(found.frozenUntil, now + C.HIDE.FOUND_STUN_MS);
    this.emitAll('game:found', { victimId: found.id, by: m.id, kind: h.kind, x: Math.round(found.x), y: Math.round(found.y) });
    return { ok: true, search: true, found: true };
  }

  /** Frenesí: último minuto o 1 superviviente → todos los monstruos más rápidos. */
  updateFrenzy(now) {
    // con 2 jugadores siempre hay 1 superviviente: ahí solo cuenta el último minuto
    const lastOne = this.initialCount >= 3 && this.countRole('survivor') <= C.MONSTER.FRENZY_SURVIVORS;
    const on = this.endsAt - now <= C.MONSTER.FRENZY_LAST_MS || lastOne;
    if (on && !this.frenzy) this.emitAll('game:frenzy', {});
    this.frenzy = on;
    for (const p of this.players.values()) p.frenzy = on && p.role === 'monster';
  }

  /** Rastro: los supervivientes que esprintan (y no están ocultos) dejan huellas. */
  updateTrail(p, now) {
    if (p.role !== 'survivor' || !p.moving || now - p.lastTrail < C.MONSTER.TRAIL_EVERY_MS) return;
    const fast = now < p.fx.sprint || now < p.fx.boost;
    if (!fast || now < p.fx.invis || p.house >= 0) return;
    p.lastTrail = now;
    this.trail.push({ x: Math.round(p.x), y: Math.round(p.y), a: Math.round(p.angle * 100) / 100, t: now });
  }

  trailFor(m, now) {
    const out = [];
    const r2 = C.MONSTER.TRAIL_RANGE * C.MONSTER.TRAIL_RANGE;
    for (let i = this.trail.length - 1; i >= 0 && out.length < 40; i--) {
      const f = this.trail[i];
      if ((f.x - m.x) ** 2 + (f.y - m.y) ** 2 <= r2) out.push([f.x, f.y, f.a, now - f.t]);
    }
    return out;
  }

  /** Cepo: trampa invisible para los supervivientes. */
  placeTrap(p, def, now) {
    const id = `t${this.nextFxId++}`;
    const t = { id, x: Math.round(p.x), y: Math.round(p.y), until: now + def.lifeMs, owner: p.id };
    this.traps.set(id, t);
    this.emitTeam('monster', 'game:trapPlaced', { id, x: t.x, y: t.y });
  }

  updateTraps(now) {
    const def = C.ITEMS.trap;
    for (const [id, t] of this.traps) {
      if (now >= t.until) {
        this.traps.delete(id);
        this.emitTeam('monster', 'game:trapGone', { id, x: t.x, y: t.y, sprung: false });
        continue;
      }
      for (const s of this.players.values()) {
        if (s.role !== 'survivor' || now < s.shieldUntil || s.hiddenIn !== null) continue;
        if ((s.x - t.x) ** 2 + (s.y - t.y) ** 2 > def.radius * def.radius) continue;
        this.traps.delete(id);
        s.frozenUntil = Math.max(s.frozenUntil, now + def.stunMs);
        const event = { id, x: t.x, y: t.y, sprung: true, victimId: s.id };
        // Solo el dueño recibe la posición al pisar el cepo, sin rastreo posterior.
        const hit = { x: Math.round(s.x), y: Math.round(s.y), ms: def.alertMs };
        for (const viewer of this.players.values()) {
          if (viewer.isBot) continue;
          this.io.to(viewer.socketId).emit('game:trapGone', viewer.id === t.owner ? { ...event, hit } : event);
        }
        const owner = this.players.get(t.owner);
        if (owner?.bot) {
          owner.bot.lastSeen = { x: hit.x, y: hit.y };
          owner.bot.lastSeenAt = now;
        }
        break;
      }
    }
  }

  /** Campanario: un superviviente lo toca y todos los monstruos van más lentos unos segundos. */
  checkBell(p, now) {
    if (p.role !== 'survivor' || now < this.bellReadyAt) return;
    for (const b of this.map.bells || []) {
      if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 > C.BELL.RANGE * C.BELL.RANGE) continue;
      this.bellReadyAt = now + C.BELL.COOLDOWN_MS;
      for (const m of this.players.values()) if (m.role === 'monster') m.fx.slow = now + C.BELL.SLOW_MS;
      this.emitAll('game:bell', { x: b.x, y: b.y, by: p.name, byId: p.id, ms: C.BELL.SLOW_MS, readyAt: this.bellReadyAt - now });
      return;
    }
  }

  capture(survivor, monster, now) {
    this.ritual.drop(survivor, 'captured'); // la reliquia cae donde le atrapan
    transformToMonster(survivor, now);
    survivor.capturedBy = monster.name;
    // Sed de sangre: el monstruo que captura gana velocidad unos segundos
    monster.fx.boost = Math.max(monster.fx.boost, now + C.MONSTER.BLOODLUST_MS);
    this.io.to(monster.socketId).emit('game:notice', { kind: 'bloodlust', text: 'Sed de sangre: velocidad extra 4 s' });
    survivor.capturedAtMs = now - this.startedAt;
    monster.captures++;
    monster.firstCaptureAt ??= survivor.capturedAtMs;
    // cada captura devuelve una embestida (al monstruo o al dueño del clon)
    if (monster.dashUses > 0) monster.dashUses = Math.max(0, monster.dashUses - C.MONSTER.CAPTURE_DASH);
    // los señuelos del capturado desaparecen
    for (const [id, d] of this.decoys) {
      if (d.ownerId === survivor.id) {
        this.decoys.delete(id);
        this.emitAll('game:decoyGone', { id, x: Math.round(d.x), y: Math.round(d.y), popped: false });
      }
    }
    const survivorsLeft = this.countRole('survivor');
    this.events.push({ victim: survivor.name, by: monster.name, atMs: survivor.capturedAtMs });
    this.emitAll('game:playerTransformed', {
      victimId: survivor.id,
      monsterId: monster.id,
      x: Math.round(survivor.x),
      y: Math.round(survivor.y),
      survivorsLeft,
      monstersCount: this.countRole('monster'),
    });
    if (survivorsLeft === 0) this.end('monsters', 'all_captured', survivor.id);
  }

  // ---------------------------------------------------------------- efectos
  spawnDecoy(owner, duration, now) {
    const id = `d${this.nextFxId++}`;
    let ang = owner.angle;
    const d = {
      id,
      ownerId: owner.id,
      name: owner.name,
      color: owner.color,
      x: owner.x,
      y: owner.y,
      dx: Math.cos(ang),
      dy: Math.sin(ang),
      angle: ang,
      until: now + duration,
      nextTurn: now + 1500 + Math.random() * 1500,
    };
    // Si delante hay un obstáculo, probamos otras direcciones
    for (let k = 0; k < 8; k++) {
      const tx = owner.x + d.dx * 40;
      const ty = owner.y + d.dy * 40;
      if (!Collision.blocked(this.map.index, tx, ty, C.PLAYER_RADIUS)) break;
      ang += Math.PI / 4;
      d.dx = Math.cos(ang);
      d.dy = Math.sin(ang);
    }
    this.decoys.set(id, d);
    this.emitAll('game:decoySpawned', { id, name: d.name, color: d.color, ownerId: owner.id, x: Math.round(d.x), y: Math.round(d.y) });
  }

  updateDecoys(now, dt) {
    for (const [id, d] of this.decoys) {
      if (now >= d.until) {
        this.decoys.delete(id);
        this.emitAll('game:decoyGone', { id, x: Math.round(d.x), y: Math.round(d.y), popped: false });
        continue;
      }
      const ox = d.x;
      const oy = d.y;
      const step = C.DECOY_SPEED * dt;
      Collision.move(this.map.index, d, C.PLAYER_RADIUS, d.dx * step, d.dy * step);
      const movedSq = (d.x - ox) ** 2 + (d.y - oy) ** 2;
      // si se atasca o toca girar, cambia de dirección
      if (movedSq < step * step * 0.25 || now >= d.nextTurn) {
        const ang = Math.atan2(d.dy, d.dx) + (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2 + Math.random() * 0.8);
        d.dx = Math.cos(ang);
        d.dy = Math.sin(ang);
        d.nextTurn = now + 1200 + Math.random() * 1800;
      }
      d.angle = Math.atan2(d.dy, d.dx);
    }
  }

  spawnSmoke(p, def, now) {
    const id = `s${this.nextFxId++}`;
    const s = { id, x: p.x, y: p.y, r: def.radius, until: now + def.duration };
    this.smokes.set(id, s);
    this.emitAll('game:smoke', { id, x: Math.round(s.x), y: Math.round(s.y), r: s.r, ms: def.duration });
  }

  inSmoke(p) {
    for (const s of this.smokes.values()) if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 < s.r * s.r) return true;
    return false;
  }

  // El tronco del bosque protege también de las pistas de posición.
  inHollowLog(p) {
    return p.hiddenIn != null && this.map.hides[p.hiddenIn]?.kind === 'hollowlog';
  }

  /** Aullido sombrío: los supervivientes cercanos ven la pantalla oscurecida unos segundos. */
  dread(p, def, now) {
    const r2 = def.radius * def.radius;
    for (const s of this.players.values()) {
      if (s.role !== 'survivor' || s.isBot || (s.x - p.x) ** 2 + (s.y - p.y) ** 2 > r2) continue;
      this.io.to(s.socketId).emit('game:dread', { ms: def.duration });
    }
    this.emitAll('game:dreadHowl', { x: Math.round(p.x), y: Math.round(p.y), r: def.radius });
  }

  /** Modo espectral: el cuerpo se queda quieto (inofensivo) y el jugador pasa a ser un fantasma muy rápido. */
  startSpectral(p, now) {
    const def = C.ITEMS.spectral;
    const id = `h${this.nextFxId++}`;
    // el cuerpo reutiliza la entidad de los clones, pero inmóvil y sin capturar (frozenUntil infinito)
    this.clones.set(id, { id, isClone: true, husk: true, ownerId: p.id, name: p.name, x: p.x, y: p.y, angle: p.angle, until: Infinity, frozenUntil: Infinity, noCaptureUntil: 0, path: [], repathAt: 0 });
    p.spectral = { bodyX: p.x, bodyY: p.y, until: now + def.duration, huskId: id };
    p.fx.sprint = 0;
    this.emitAll('game:husk', { id, owner: p.id, name: p.name, x: Math.round(p.x), y: Math.round(p.y) });
  }

  /** El fantasma atormenta al primer superviviente sobre el que pasa (solo uno): mitad de velocidad y vuelve al cuerpo. */
  updateHaunting(p, now) {
    const S = C.ITEMS.spectral;
    const r2 = S.hauntRange * S.hauntRange;
    for (const s of this.players.values()) {
      if (s.role !== 'survivor' || s.hiddenIn !== null || now < s.fx.hauntImmune || (s.x - p.x) ** 2 + (s.y - p.y) ** 2 > r2) continue;
      s.fx.haunt = now + S.hauntMs;
      s.fx.hauntImmune = s.fx.haunt + S.hauntGraceMs; // tras recuperar la velocidad, unos segundos sin poder atormentarlo de nuevo
      if (!s.bot) this.io.to(s.socketId).emit('game:notice', { kind: 'haunt', text: 'Un espectro te atormenta: vas a la mitad de velocidad' });
      this.io.to(p.socketId).emit('game:notice', { kind: 'haunt', text: `Has atormentado a ${s.name}` });
      this.endSpectral(p, now);
      return;
    }
  }

  /** Vuelve al cuerpo (tecla E o se acaba el tiempo). */
  endSpectral(p, now) {
    const sp = p.spectral;
    if (!sp) return;
    p.spectral = null;
    const husk = this.clones.get(sp.huskId);
    if (husk) {
      this.clones.delete(sp.huskId);
      this.emitAll('game:cloneGone', { id: sp.huskId, x: Math.round(husk.x), y: Math.round(husk.y) });
    }
    p.x = sp.bodyX;
    p.y = sp.bodyY;
    p.inputQueue.length = 0;
    p.noCaptureUntil = Math.max(p.noCaptureUntil, now + 400);
    Collision.resolve(this.map.index, p, C.PLAYER_RADIUS);
  }

  /** Radar: posición aproximada con ruido. */
  sendRadar(p, duration) {
    const points = [];
    for (const s of this.players.values()) {
      if (s.role !== 'survivor' || this.inHollowLog(s)) continue;
      points.push({ x: Math.round(s.x + (Math.random() - 0.5) * 140), y: Math.round(s.y + (Math.random() - 0.5) * 140) });
    }
    this.io.to(p.socketId).emit('game:radar', { points, ms: duration });
  }

  /** Rastreo: dirección aproximada de supervivientes dentro del alcance. */
  trackingFor(m, now) {
    if (now >= m.fx.track) return undefined;
    const out = [];
    const range2 = m.fx.trackRange * m.fx.trackRange;
    // ruido que cambia cada segundo para que sea "aproximado"
    const sec = Math.floor(now / 1000);
    for (const s of this.players.values()) {
      if (s.role !== 'survivor' || this.inHollowLog(s)) continue;
      const d2 = (s.x - m.x) ** 2 + (s.y - m.y) ** 2;
      if (d2 > range2) continue;
      const jitter = ((((sec * 9301 + s.id.charCodeAt(0) * 49297) % 233280) / 233280) - 0.5) * 0.35;
      out.push([Math.round((Math.atan2(s.y - m.y, s.x - m.x) + jitter) * 100) / 100, d2 < 380 * 380 ? 1 : 0]);
    }
    return out;
  }

  // ---------------------------------------------------------------- red
  emitAll(event, data) {
    this.io.to(this.room.channel).emit(event, data);
  }

  emitTeam(role, event, data) {
    for (const p of this.players.values()) if (p.role === role) this.io.to(p.socketId).emit(event, data);
  }

  /** ¿Puede el destinatario (monstruo) ver a este superviviente? */
  visibleTo(viewer, target, now) {
    if (viewer.role !== 'monster' || target.role !== 'survivor' || viewer === target) return true;
    // Escondido en un armario, tronco, pajar o arcón: el monstruo tiene que registrarlo
    if (target.hiddenIn !== null) return false;
    // Refugio: un superviviente dentro de una casa solo es visible para los
    // monstruos que también están dentro de ESA casa (o muy cerca).
    const sheltered = target.shelterActive && viewer.house !== target.house;
    const hidden = sheltered || now < target.fx.invis || this.inSmoke(target);
    if (!hidden) return true;
    return (viewer.x - target.x) ** 2 + (viewer.y - target.y) ** 2 < C.REVEAL_DISTANCE * C.REVEAL_DISTANCE;
  }

  /**
   * Snapshot personalizado para cada jugador. Se envía solo lo necesario:
   * posición entera, ángulo con 2 decimales y una máscara de flags.
   * Los monstruos NO reciben a los supervivientes ocultos (invisibles, en
   * humo o refugiados en una casa en la que el monstruo no está) y ven los
   * señuelos como si fueran supervivientes reales.
   */
  broadcastState(now) {
    const timeLeft = Math.max(0, this.endsAt - now);
    const survivors = this.countRole('survivor');
    const monsters = this.players.size - survivors;
    const base = [];
    for (const p of this.players.values()) {
      base.push({
        p,
        e: {
          i: p.id,
          x: Math.round(p.x),
          y: Math.round(p.y),
          a: Math.round(p.angle * 100) / 100,
          r: p.role === 'monster' ? 1 : 0,
          m: p.moving ? 1 : 0,
          f: computeFlags(p, now),
          b: p.breakKey ? [p.breakKey, Math.round(p.breakMs)] : undefined,
        },
      });
    }
    const decoyEntries = Array.from(this.decoys.values()).map((d) => ({
      i: d.id,
      x: Math.round(d.x),
      y: Math.round(d.y),
      a: Math.round(d.angle * 100) / 100,
      r: 0,
      m: 1,
      f: 0,
    }));

    for (const viewer of this.players.values()) {
      const list = [];
      for (const b of base) if (this.visibleTo(viewer, b.p, now)) list.push(b.e);
      for (const c of this.clones.values()) list.push({ i: c.id, x: Math.round(c.x), y: Math.round(c.y), a: Math.round(c.angle * 100) / 100, r: 1, m: now >= c.frozenUntil ? 1 : 0, f: now < c.frozenUntil ? C.F.FROZEN : 0 });
      if (viewer.role === 'monster') for (const d of decoyEntries) list.push(d);
      else for (const d of decoyEntries) list.push(Object.assign({}, d, { f: C.F.DECOY }));

      const me = {
        s: viewer.lastSeq,
        x: Math.round(viewer.x * 100) / 100,
        y: Math.round(viewer.y * 100) / 100,
        r: viewer.role === 'monster' ? 1 : 0,
        f: computeFlags(viewer, now),
        b: viewer.breakKey ? [viewer.breakKey, Math.round(viewer.breakMs)] : undefined,
        en: Math.round(viewer.energy),
        c1: Math.max(0, viewer.cd[1] - now, viewer.role === 'monster' ? viewer.fx.sprint - now : 0),
        dashLeft: viewer.role === 'monster' ? C.ABILITIES.monster[4].maxUses - viewer.dashUses : null,
        c2: Math.max(0, viewer.cd[2] - now),
        c4: viewer.role === 'monster' ? Math.max(0, viewer.cd[4] - now) : 0,
        tc: viewer.role === 'monster' ? viewer.totemCharges : undefined, // reserva del Tótem
        packBlocked: viewer.role === 'monster' ? this.packBlockReason(viewer) : null,
        r3: viewer.role === 'monster' && !viewer.used.pack && !this.packBlockReason(viewer) ? this.packUnlockIn(now) : 0, // cuenta atrás solo si puede desbloquearse
        cm: Math.round(this.cooldownMult(viewer.role) * 100) / 100, // multiplicador de recarga actual
        inv: viewer.inventory,
        pk: viewer.role === 'survivor' ? viewer.planks : 0, // maderas en la mochila
        u3: viewer.used[C.ABILITIES[viewer.role][3].id] ? 1 : 0, // habilidad R ya usada
        bell: Math.max(0, this.bellReadyAt - now),
        fx: activeEffects(viewer, now),
      };
      if (viewer.hiddenIn !== null) me.fx.push(['hidden', Math.max(1, viewer.hideUntil - now)]);
      if (viewer.smoked) me.fx.push(['smoked', 0]);
      if (viewer.role === 'survivor' && viewer.house >= 0) {
        // Refugio con cuenta atrás (Olfato) o aviso de que ya no te oculta
        if (viewer.shelterActive) me.fx.push(['shelter', Math.max(1, C.HOUSE.SHELTER_MS - (now - viewer.buildingSince))]);
        else me.fx.push(['exposed', 0]);
      }
      if (viewer.role === 'monster' && this.trail.length) me.pr = this.trailFor(viewer, now);
      const tr = viewer.role === 'monster' ? this.trackingFor(viewer, now) : undefined;
      if (tr) me.tr = tr;
      const state = { t: timeLeft, sv: survivors, mc: monsters, p: list, me };
      if (this.ritual.active) state.ob = this.ritual.snapshot();
      this.io.to(viewer.socketId).emit('state', state);
    }
  }

  // ---------------------------------------------------------------- acciones
  handleInput(playerId, input) {
    const p = this.players.get(playerId);
    if (!p || this.ended) return;
    if (input.seq <= p.lastQueuedSeq) return; // duplicado o desordenado
    p.lastQueuedSeq = input.seq;
    p.inputQueue.push(input);
    if (p.inputQueue.length > 10) p.inputQueue.shift(); // no acumular lag infinito
  }

  handleAbility(playerId, slot) {
    const p = this.players.get(playerId);
    if (!p || this.ended) return { ok: false, reason: 'Sin partida' };
    return useAbility(this, p, slot, Date.now());
  }

  handleUseItem(playerId, slot) {
    const p = this.players.get(playerId);
    if (!p || this.ended) return { ok: false, reason: 'Sin partida' };
    return useItem(this, p, slot, Date.now());
  }

  handlePickup(playerId) {
    const p = this.players.get(playerId);
    if (!p || this.ended) return { ok: false, reason: 'Sin partida' };
    if (Date.now() < p.frozenUntil) return { ok: false, reason: 'No puedes actuar ahora' };
    const now = Date.now();
    // E en modo espectral: volver al cuerpo
    if (p.spectral) {
      this.endSpectral(p, now);
      return { ok: true, spectral: false };
    }
    // E dentro de un escondite: salir
    if (p.hiddenIn !== null) {
      this.exitHide(p, now, 'key');
      return { ok: true, hide: false };
    }
    // reliquia del ritual: tiene prioridad sobre los objetos
    const relic = this.ritual.tryTake(p, now);
    if (relic) return relic;
    const res = this.items.tryPickup(p, now);
    if (res.ok || res.reason === 'Espera un momento') return res;
    // con una reliquia encima y nada que recoger: soltarla (para pasársela a otro)
    if (p.role === 'survivor' && res.reason === 'No hay ningún objeto cerca' && this.ritual.drop(p, 'manual')) return { ok: true, relicDrop: true };
    // esconderse solo si no hay ningún objeto al alcance (con el inventario lleno, mejor avisar)
    if (p.role === 'survivor') return res.reason === 'No hay ningún objeto cerca' ? this.tryHide(p, now) || res : res;
    // Monstruo sin objeto cerca: registrar un escondite o atrancar una puerta
    return this.searchHide(p, now) || res;
  }

  /** Un jugador se desconecta o abandona en mitad de la partida. */
  removePlayer(playerId) {
    const p = this.players.get(playerId);
    if (!p || this.ended) return;
    this.ritual.drop(p, 'left');
    this.players.delete(playerId);
    for (const [id, d] of this.decoys) if (d.ownerId === playerId) this.decoys.delete(id);
    for (const [id, c] of this.clones) if (c.ownerId === playerId) this.clones.delete(id);
    this.emitAll('game:playerLeft', { id: playerId, name: p.name });

    if (this.players.size < C.MIN_PLAYERS) {
      const last = this.players.values().next().value;
      this.end(last ? (last.role === 'survivor' ? 'survivors' : 'monsters') : 'none', 'players_left');
      return;
    }
    const now = Date.now();
    if (this.countRole('monster') === 0) {
      // Si se va el último monstruo, un superviviente al azar ocupa su lugar
      const survivorsArr = Array.from(this.players.values());
      const chosen = survivorsArr[crypto.randomInt(0, survivorsArr.length)];
      transformToMonster(chosen, now, C.REPLACEMENT_FREEZE_MS);
      this.emitAll('game:playerTransformed', {
        victimId: chosen.id,
        monsterId: null,
        x: Math.round(chosen.x),
        y: Math.round(chosen.y),
        survivorsLeft: this.countRole('survivor'),
        monstersCount: this.countRole('monster'),
        reason: 'monster_left',
      });
    }
    if (this.countRole('survivor') === 0) this.end('monsters', 'all_captured');
  }

  /** Mapa completo (si el checksum del cliente no coincide). */
  fullMap() {
    return MapGen.serialize(this.map);
  }

  // ---------------------------------------------------------------- fin
  end(winner, reason, lastSurvivorId = null) {
    if (this.ended) return;
    this.ended = true;
    clearInterval(this.interval);
    this.interval = null;
    const durationMs = Math.min(Date.now() - this.startedAt, this.durationMs);
    const players = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      role: p.role,
      initialRole: p.initialRole,
      captures: p.captures,
      stuns: p.stuns || 0,
      deliveries: p.ritualDone || 0,
      assists: p.ritualAssists || 0,
      firstCaptureAt: p.firstCaptureAt ?? null,
      capturedBy: p.capturedBy,
      capturedAtMs: p.capturedAtMs,
      // Gana quien empezó en el bando vencedor y sigue en él: un superviviente convertido no gana nunca.
      won: (winner === 'monsters' && p.initialRole === 'monster') || (winner === 'survivors' && p.initialRole === 'survivor' && p.role === 'survivor'),
    }));
    const podiumRole = winner === 'survivors' ? 'survivor' : winner === 'monsters' ? 'monster' : null;
    // La última víctima termina la partida antes de poder jugar como monstruo.
    const podium = podiumRole ? players.filter((p) => p.role === podiumRole && p.id !== lastSurvivorId) : [];
    const contribution = (a,b) => b.deliveries-a.deliveries || b.assists-a.assists || b.stuns-a.stuns;
    podium.sort((a,b) => {
      if (podiumRole === 'survivor') return contribution(a,b);
      if (a.captures !== b.captures) return b.captures-a.captures;
      if (!a.captures) return contribution(a,b) || Number(b.won)-Number(a.won);
      return (a.firstCaptureAt ?? Infinity)-(b.firstCaptureAt ?? Infinity) || Number(b.won)-Number(a.won);
    });
    const summary = {
      code: this.room.code,
      winner,
      reason,
      durationMs,
      players,
      mapType: this.mapType,
      mode: this.room.settings?.mode,
      podium: podium.slice(0,3).map((p) => p.id),
      lastSurvivorId,
      captures: this.events,
      // si se usó un comando de depuración (servidor de pruebas), la partida no cuenta para las Crónicas
      debugged: !!this.debugged,
      ritual: this.ritual.active ? { kind: this.ritual.kind, done: this.ritual.done, total: this.ritual.total } : null,
    };
    this.emitAll('game:ended', summary);
    this.decoys.clear();
    this.smokes.clear();
    this.traps.clear();
    this.clones.clear();
    this.trail.length = 0;
    if (this.onEnd) this.onEnd(summary);
  }

  /** Detiene la partida sin resultado (por ejemplo, al cerrar el servidor). */
  destroy() {
    this.ended = true;
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
  }

  // ---------------------------------------------------------------- test
  debug(playerId, cmd, data) {
    const p = this.players.get(playerId);
    if (!p) return { ok: false };
    if (cmd !== 'info') this.debugged = true;
    const now = Date.now();
    if (cmd === 'teleport') {
      p.x = Number(data.x);
      p.y = Number(data.y);
      p.inputQueue.length = 0;
    } else if (cmd === 'skipFreeze') {
      for (const q of this.players.values()) {
        q.frozenUntil = Math.min(q.frozenUntil, now);
        q.noCaptureUntil = Math.min(q.noCaptureUntil, now);
        q.transformUntil = Math.min(q.transformUntil, now);
      }
    } else if (cmd === 'setTimeLeft') {
      this.endsAt = now + Number(data.ms);
    } else if (cmd === 'setEnergy') {
      p.energy = Number(data.value);
    } else if (cmd === 'wakeRelics') {
      for (const r of this.ritual.relics) r.wakeAt = Math.min(r.wakeAt, now);
    } else if (cmd === 'ritualSpeed') {
      this.ritual.speed = Number(data.value) || 1;
    } else if (cmd === 'ritualWin') {
      // depuración: completar el Ritual ya (victoria de los supervivientes)
      if (!this.ended) this.end('survivors', 'ritual');
    } else if (cmd === 'giveItem') {
      if (data.type === 'wood') p.planks = C.PLANKS.MAX;
      else if (C.ITEMS[data.type] && p.inventory.length < C.INVENTORY_SIZE) p.inventory.push(data.type);
    } else if (cmd === 'info') {
      return {
        ok: true,
        players: Array.from(this.players.values()).map((q) => ({ id: q.id, role: q.role, x: q.x, y: q.y, inv: q.inventory, energy: q.energy, house: q.house, shelterActive: !!q.shelterActive, hiddenIn: q.hiddenIn, cd: { 1: q.cd[1] - now, 2: q.cd[2] - now, 4: q.cd[4] - now }, cd1: q.cd[1] - now, track: q.fx.track - now, frozen: q.frozenUntil - now, boost: q.fx.boost - now, frenzy: !!q.frenzy, dashUses: q.dashUses, totemCharges: q.totemCharges, carrying: q.carrying })),
        traps: this.traps.size,
        houses: this.map.houses,
        totems: this.map.totems,
        hides: this.map.hides,
        clones: this.clones.size,
        bots: Array.from(this.players.values()).filter((q) => q.isBot).map((q) => ({ id: q.id, role: q.role, level: q.bot && q.bot.level })),
        bells: this.map.bells,
        ritual: this.ritual.active ? { altar: this.ritual.altar, done: this.ritual.done, total: this.ritual.total, progress: this.ritual.progress, relics: this.ritual.relics.map((r) => ({ id: r.id, type: r.type, x: r.x, y: r.y, home: r.home, state: r.state, carrier: r.carrier })) } : null,
        blockedDoors: Array.from(this.blockedDoors.keys()),
        planks: Array.from(this.players.values()).map((q) => ({ id: q.id, planks: q.planks })),
        items: this.items.list(),
        map: { width: this.map.width, height: this.map.height, checksum: this.map.checksum, spawnCells: this.map.spawnCells.length },
      };
    }
    return { ok: true };
  }
}

module.exports = { Game };
