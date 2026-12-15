/**
 * Crónicas del superviviente: progreso de los logros, guardado en este navegador.
 *
 *  - unlock(id): concede un logro (una sola vez) y lanza su notificación.
 *  - gameEnded(summary, myId): decide los logros de una partida normal al terminarla.
 *  - Recompensa al 100 %: la bufanda carmesí de Aldren (solo estética).
 *
 * Nada cuenta en modo depuración: ni con `?debug` en la dirección ni en partidas en las que
 * el servidor de pruebas ha usado comandos de depuración (`summary.debugged`). HUNTED 67 no
 * participa: es un modo aparte.
 */
import { ACHIEVEMENTS, BY_ID } from './Catalog.js';

const KEY = 'hunted.chronicles.v1';
const MAPS = ['forest', 'school', 'city'];
const listeners = new Set();

/** ¿Está esta página en modo depuración? Entonces no se concede nada. */
export const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

function read() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      got: d.got && typeof d.got === 'object' ? d.got : {},
      maps: Array.isArray(d.maps) ? d.maps.filter((m) => MAPS.includes(m)) : [],
      scarf: !!d.scarf,
      wear: d.wear !== false,
      seen: d.seen && typeof d.seen === 'object' ? d.seen : {},
    };
  } catch (e) {
    return { got: {}, maps: [], scarf: false, wear: true, seen: {} };
  }
}

function write(d) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch (e) {
    /* sin almacenamiento: dura lo que la pestaña */
  }
}

function emit(type, detail) {
  for (const fn of listeners) fn(type, detail);
}

export const Chronicles = {
  get: read,
  total: () => ACHIEVEMENTS.length,
  count: () => Object.keys(read().got).filter((id) => BY_ID.has(id)).length,
  has: (id) => !!read().got[id],
  /** Lleva puesta la bufanda (solo si la tiene). */
  wearingScarf: () => {
    const d = read();
    return d.scarf && d.wear;
  },
  setWear(on) {
    const d = read();
    d.wear = !!on;
    write(d);
    emit('wear', d.wear);
  },
  /** Logros nuevos que aún no se han visto en el tablón (para destacarlos). */
  markSeen() {
    const d = read();
    for (const id of Object.keys(d.got)) d.seen[id] = true;
    write(d);
  },
  on(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  /** Concede un logro. Devuelve true si es nuevo. */
  unlock(id) {
    if (DEBUG || !BY_ID.has(id)) return false;
    const d = read();
    if (d.got[id]) return false;
    d.got[id] = Date.now();
    const done = ACHIEVEMENTS.every((a) => d.got[a.id]);
    const reward = done && !d.scarf;
    if (reward) {
      d.scarf = true;
      d.wear = true;
    }
    write(d);
    emit('unlock', { def: BY_ID.get(id), reward });
    return true;
  },

  /** Final de una partida normal: los logros que dependen del resultado y lo que pasó en ella. */
  gameEnded(summary, myId, during = []) {
    if (DEBUG || !summary || summary.debugged || summary.mode === '67') return;
    const me = summary.players?.find((p) => p.id === myId);
    if (!me || summary.reason === 'server_error') return;
    const survivors = summary.players.filter((p) => p.initialRole === 'survivor');
    // huir de verdad: ganar como superviviente inicial sin que el resto abandone la sala
    const escaped = !!me.won && me.initialRole === 'survivor' && summary.winner === 'survivors' && summary.reason !== 'players_left';
    const ctx = { me, summary, players: summary.players, survivors, escaped };
    const monsterWin = summary.reason !== 'players_left';
    for (const a of ACHIEVEMENTS) {
      if (!a.end) continue;
      if (a.cat === 'infeccion' && !monsterWin) continue;
      try {
        if (a.end(ctx)) this.unlock(a.id);
      } catch (e) {
        /* un logro mal definido no debe romper el final de la partida */
      }
    }
    // Tres caminos: huidas por mapa (se guardan aunque se pierda después)
    if (escaped && MAPS.includes(summary.mapType)) {
      const d = read();
      if (!d.maps.includes(summary.mapType)) {
        d.maps.push(summary.mapType);
        write(d);
      }
      if (MAPS.every((m) => read().maps.includes(m))) this.unlock('caminos');
    }
    // lo que ocurrió durante la partida (Destello, botiquín, campanario) cuenta al final
    for (const id of during) this.unlock(id);
  },
};
