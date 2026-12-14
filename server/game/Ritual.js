/**
 * Objetivo «Ritual» (bosque e instituto del modo normal).
 *
 * Los supervivientes llevan reliquias al altar del mapa:
 *  - bosque: muñecos de paja que se queman en la Gran Hoguera;
 *  - instituto: piezas que hacen arrancar el autobús escolar.
 * Si se entregan todas, ganan los supervivientes al instante.
 *
 * Reglas (todas en el servidor):
 *  - E junto a una reliquia libre: cargarla (solo una a la vez). Quien carga va
 *    algo más lento (flag CARRY), no puede esconderse y la reliquia «late»: cada
 *    pocos segundos los monstruos reciben su posición.
 *  - Si atrapan a quien carga (o se va, o se teletransporta) la reliquia cae ahí.
 *    Un monstruo que se queda encima de una reliquia caída la «profana»: vuelve
 *    a su sitio de origen.
 *  - Dentro del altar la entrega avanza; con otro superviviente dentro, el doble
 *    de rápido. Cada entrega da Rastreo a todos los monstruos. La última dura más
 *    y mientras tanto la reliquia late muy a menudo: es el clímax de la partida.
 *  - Las reliquias despiertan por turnos a lo largo de la partida: la caza se va
 *    moviendo por el mapa y no se puede ganar en el primer minuto.
 */
const C = require('../../shared/constants');

class Ritual {
  constructor(game) {
    this.game = game;
    const def = game.map && game.map.ritual;
    this.active = !!def;
    this.relics = [];
    this.done = 0;
    this.progress = 0;
    this.channeler = null;
    this.nextPing = 0;
    this.speed = 1; // solo las pruebas lo cambian (debug ritualSpeed)
    if (!def) return;
    this.kind = def.kind;
    this.altar = def.altar;
    this.relics = def.relics.map((q) => ({ droppedAt: 0, id: q.id, type: q.type, home: { x: q.x, y: q.y }, x: q.x, y: q.y, state: 'dormant', carrier: null, defile: null, wakeAt: 0 }));
    this.total = this.relics.length;
  }

  /** Programa el despertar de cada reliquia (se llama al empezar la partida). */
  schedule(startedAt, durationMs) {
    const R = C.RITUAL;
    this.relics.forEach((r, i) => {
      r.wakeAt = startedAt + Math.round(durationMs * (R.AWAKEN_FIRST + R.AWAKEN_EVERY * i));
    });
  }

  finalRound() {
    return this.done === this.total - 1;
  }

  /** Estado inicial para el cliente (game:started). */
  list(now = Date.now()) {
    return this.relics.map((r) => ({ id: r.id, type: r.type, away: this.away(r), x: Math.round(r.x), y: Math.round(r.y), state: r.state, carrier: r.carrier, wakeIn: Math.max(0, r.wakeAt - now) }));
  }

  /** ¿Está tirada en el suelo lejos de su sitio de origen? */
  away(r) {
    return r.state === 'rest' && (r.x !== r.home.x || r.y !== r.home.y);
  }

  /** ¿Hay una reliquia tirada desde hace al menos `ms`? */
  hasDropped(now = Date.now(), ms = 0) {
    return this.active && this.relics.some((r) => this.away(r) && now - r.droppedAt >= ms);
  }

  /** Reclamo: la reliquia tirada más antigua aparece en los pies de quien lo usa (y la carga si puede). */
  recall(p, now) {
    const r = this.relics.filter((q) => this.away(q)).sort((a, b) => a.droppedAt - b.droppedAt)[0];
    if (!r) return false;
    r.recalledBy = p.id;
    r.x = p.x;
    r.y = p.y;
    r.defile = null;
    r.droppedAt = now;
    this.emit(r, { recalled: true, by: p.id, name: p.name });
    this.tryTake(p, now);
    return true;
  }

  carriedBy(p) {
    return p.carrying === null || p.carrying === undefined ? null : this.relics[p.carrying] || null;
  }

  emit(r, extra) {
    this.game.emitAll('game:relic', Object.assign({ id: r.id, away: this.away(r), state: r.state, x: Math.round(r.x), y: Math.round(r.y), carrier: r.carrier, done: this.done, total: this.total }, extra));
  }

  /** Reliquia libre al alcance de un superviviente (o null). */
  nearest(p, range = C.RITUAL.RANGE) {
    let best = null;
    let bestD = range * range;
    for (const r of this.relics) {
      if (r.state !== 'rest') continue;
      const d = (r.x - p.x) ** 2 + (r.y - p.y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = r;
      }
    }
    return best;
  }

  /** E: cargar una reliquia. Devuelve null si no hay ninguna al alcance. */
  tryTake(p, now) {
    if (!this.active || p.role !== 'survivor' || p.hiddenIn !== null || this.carriedBy(p)) return null;
    const r = this.nearest(p);
    if (!r) return null;
    r.state = 'carried';
    r.carrier = p.id;
    r.defile = null;
    r.droppedAt = 0;
    p.carrying = r.id;
    // empieza a latir enseguida
    this.nextPing = Math.min(this.nextPing, now + 1000);
    this.emit(r, { by: p.id, name: p.name });
    return { ok: true, relic: true, type: r.type };
  }

  /** La reliquia cae donde está quien la carga. */
  drop(p, reason) {
    const r = this.carriedBy(p);
    if (!r) return false;
    p.carrying = null;
    r.state = 'rest';
    r.carrier = null;
    r.x = p.x;
    r.y = p.y;
    r.droppedAt = Date.now();
    if (this.channeler === p.id) {
      this.channeler = null;
      this.progress = 0;
    }
    this.emit(r, { dropped: true, by: p.id, name: p.name, reason });
    return true;
  }

  updateCamping(players, now, dt) {
    const R = C.RITUAL;
    const a = this.altar;
    for (const m of players) {
      if (m.role !== 'monster' || m.spectral) continue;
      const near = now >= m.frozenUntil && now >= (m.campGraceUntil || 0) && (m.x - a.x) ** 2 + (m.y - a.y) ** 2 <= R.CAMP_RADIUS * R.CAMP_RADIUS;
      const before = m.campMs || 0;
      // dentro suma; fuera baja al doble de rápido (no se resetea de golpe, para que salir un instante no sirva de nada)
      m.campMs = near ? before + dt * 1000 : Math.max(0, before - dt * 2000);
      if (near && before < R.CAMP_WARN_MS && m.campMs >= R.CAMP_WARN_MS && !m.isBot) {
        this.game.io.to(m.socketId).emit('game:notice', { kind: 'camp', text: 'Estás acampando junto al altar: aléjate o quedarás congelado' });
      }
      if (m.campMs >= R.CAMP_MS) {
        m.campMs = 0;
        m.campGraceUntil = now + R.CAMP_FREEZE_MS + R.CAMP_GRACE_MS;
        m.frozenUntil = now + R.CAMP_FREEZE_MS;
        m.noCaptureUntil = Math.max(m.noCaptureUntil, now + R.CAMP_FREEZE_MS);
        m.inputQueue.length = 0;
        this.game.emitAll('game:notice', { kind: 'camp', text: 'Monstruo congelado 5 s por acampar junto al altar' });
      }
    }
  }

  update(now, dt) {
    if (!this.active || this.game.ended) return;
    const R = C.RITUAL;
    const players = Array.from(this.game.players.values());
    // despertar por turnos
    for (const r of this.relics) {
      if (r.state === 'dormant' && now >= r.wakeAt) {
        r.state = 'rest';
        this.emit(r, { awake: true });
      }
    }
    // la reliquia sigue a quien la carga
    for (const r of this.relics) {
      if (r.state !== 'carried') continue;
      const p = this.game.players.get(r.carrier);
      if (!p || p.role !== 'survivor') {
        r.state = 'rest';
        r.carrier = null;
        this.emit(r, { dropped: true });
        continue;
      }
      r.x = p.x;
      r.y = p.y;
    }
    // latido: los monstruos notan a quien carga una reliquia
    if (now >= this.nextPing) {
      this.nextPing = now + (this.finalRound() && this.channeler ? R.FINAL_PING_MS : R.PING_MS);
      const points = this.relics.filter((r) => r.state === 'carried').map((r) => ({ x: Math.round(r.x), y: Math.round(r.y) }));
      if (points.length) {
        this.game.emitTeam('monster', 'game:relicPing', { points, ms: R.PING_SHOW_MS });
        for (const m of players) {
          if (m.role !== 'monster' || !m.bot) continue;
          let best = null;
          let bestD = Infinity;
          for (const pt of points) {
            const d = (pt.x - m.x) ** 2 + (pt.y - m.y) ** 2;
            if (d < bestD) {
              bestD = d;
              best = pt;
            }
          }
          m.bot.lastSeen = best;
          m.bot.lastSeenAt = now;
        }
      }
    }
    // profanar: un monstruo encima de una reliquia caída la devuelve a su sitio
    for (const r of this.relics) {
      if (r.state !== 'rest' || (r.x === r.home.x && r.y === r.home.y)) {
        r.defile = null;
        continue;
      }
      // quien ya la está profanando sigue haciéndolo mientras no se aleje claramente
      const near = (q, k) => q && q.role === 'monster' && !q.spectral && now >= q.frozenUntil && (q.x - r.x) ** 2 + (q.y - r.y) ** 2 <= (R.DEFILE_RANGE * k) ** 2;
      const current = r.defile && this.game.players.get(r.defile.by);
      const m = near(current, R.DEFILE_LEAVE) ? current : players.find((q) => near(q, 1));
      if (!m) {
        if (r.defile) this.emit(r, { defile: 0 });
        r.defile = null;
        continue;
      }
      if (!r.defile || r.defile.by !== m.id) {
        r.defile = { by: m.id, since: now };
        this.emit(r, { defile: R.DEFILE_MS, by: m.id });
      } else if (now - r.defile.since >= R.DEFILE_MS) {
        r.defile = null;
        r.recalledBy = null;
        r.droppedAt = 0;
        r.x = r.home.x;
        r.y = r.home.y;
        this.emit(r, { returned: true, by: m.id, name: m.name });
      }
    }
    // anti-acampada: monstruos que se quedan cerca del altar esperando a los supervivientes
    this.updateCamping(players, now, dt);
    // entrega en el altar
    const a = this.altar;
    const inside = (p) => p.role === 'survivor' && p.hiddenIn === null && (p.x - a.x) ** 2 + (p.y - a.y) ** 2 <= a.r * a.r;
    let ch = this.channeler ? this.game.players.get(this.channeler) : null;
    if (!ch || !inside(ch) || !this.carriedBy(ch)) ch = players.find((p) => inside(p) && this.carriedBy(p)) || null;
    if (!ch) {
      this.channeler = null;
      this.progress = 0;
      return;
    }
    if (ch.id !== this.channeler) {
      this.channeler = ch.id;
      this.progress = 0;
      // la última entrega empieza a latir enseguida
      if (this.finalRound()) this.nextPing = Math.min(this.nextPing, now + 300);
    }
    if (now < ch.frozenUntil) return;
    const helpers = players.some((p) => p !== ch && inside(p));
    this.progress += dt * 1000 * (helpers ? R.HELP_MULT : 1) * this.speed;
    if (this.progress >= this.channelMs()) this.deliver(ch, now);
  }

  channelMs() {
    return this.finalRound() ? C.RITUAL.FINAL_CHANNEL_MS : C.RITUAL.CHANNEL_MS;
  }

  deliver(p, now) {
    const r = this.carriedBy(p);
    if (!r) return;
    p.carrying = null;
    r.state = 'done';
    r.carrier = null;
    r.x = this.altar.x;
    r.y = this.altar.y;
    this.done++;
    this.progress = 0;
    this.channeler = null;
    p.ritualDone = (p.ritualDone || 0) + 1;
    const helper = r.recalledBy && r.recalledBy !== p.id && this.game.players.get(r.recalledBy);
    if (helper) helper.ritualAssists = (helper.ritualAssists || 0) + 1;
    // el ritual delata: todos los monstruos reciben unos segundos de Rastreo
    for (const m of this.game.players.values()) {
      if (m.role !== 'monster') continue;
      m.fx.track = Math.max(m.fx.track, now + C.RITUAL.TRACK_MS);
      m.fx.trackRange = Math.max(m.fx.trackRange || 0, C.RITUAL.TRACK_RANGE);
    }
    this.emit(r, { by: p.id, name: p.name });
    if (this.done >= this.total) this.game.end('survivors', 'ritual');
  }

  /** Lo que todos reciben en cada snapshot: [entregadas, total, progreso 0-100]. */
  snapshot() {
    return [this.done, this.total, Math.min(100, Math.round((this.progress / this.channelMs()) * 100))];
  }
}

module.exports = { Ritual };
