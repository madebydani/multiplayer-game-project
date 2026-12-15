/**
 * Progreso del secreto de Mergo, guardado en este navegador (localStorage).
 *  - maps: mapas de los que el jugador ha escapado como superviviente (modo normal).
 *  - fighting: hay un combate normal en curso; si la página se cierra a mitad, cuenta como derrota.
 *  - hard: Modo Difícil desbloqueado para siempre (se gana venciendo a Mergo, o con el
 *    atajo secreto de los pájaros de la portada, que no registra ninguna victoria).
 *  - core: Hardcore desbloqueado para siempre (solo venciendo a Mergo en Difícil o en Hardcore).
 * No toca nada del juego en red: es solo del cliente.
 */
const KEY = 'hunted.mergo.v1';
const MAPS = ['forest', 'school', 'city'];

function read() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      maps: Array.isArray(d.maps) ? [...new Set(d.maps.filter((m) => MAPS.includes(m)))] : [],
      fighting: !!d.fighting,
      hard: !!d.hard,
      bestHard: Number.isFinite(d.bestHard) ? d.bestHard : null,
      core: !!d.core,
      bestCore: Number.isFinite(d.bestCore) ? d.bestCore : null,
    };
  } catch (e) {
    return { maps: [], fighting: false, hard: false, bestHard: null, core: false, bestCore: null };
  }
}

function write(d) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch (e) {
    /* sin almacenamiento (incógnito): el progreso dura lo que la pestaña */
  }
}

export const MergoProgress = {
  MAPS,
  get: read,
  count: () => read().maps.length,
  ready: () => read().maps.length >= MAPS.length,
  /** Huida como superviviente en un mapa. Devuelve true si es un mapa nuevo. */
  recordEscape(map) {
    if (!MAPS.includes(map)) return false;
    const d = read();
    if (d.maps.includes(map)) return false;
    d.maps.push(map);
    write(d);
    return true;
  },
  begin(hard) {
    if (hard) return;
    const d = read();
    d.fighting = true;
    write(d);
  },
  /** Derrota (o rendición) en el combate normal: vuelta a 0/3. En Difícil no se pierde nada. */
  lose(hard) {
    if (hard) return;
    const d = read();
    d.maps = [];
    d.fighting = false;
    write(d);
  },
  /**
   * Victoria: Difícil desbloqueado. En normal el contador vuelve a 0/3 para poder repetirlo.
   * Vencer en Difícil (o en Hardcore) desbloquea el Hardcore. core: la victoria fue en Hardcore.
   */
  win(hard, seconds, core = false) {
    const d = read();
    d.fighting = false;
    if (!hard) d.maps = [];
    d.hard = true;
    if (hard) d.core = true;
    if (core) {
      if (d.bestCore === null || seconds < d.bestCore) d.bestCore = seconds;
    } else if (hard && (d.bestHard === null || seconds < d.bestHard)) d.bestHard = seconds;
    write(d);
    return d;
  },
  /** Atajo secreto de la portada: solo abre el Difícil. Ni Hardcore ni victorias. */
  unlockHard() {
    const d = read();
    if (d.hard) return false;
    d.hard = true;
    write(d);
    return true;
  },
  /** Al cargar la página: un combate normal que se quedó a medias cuenta como derrota. */
  recover() {
    const d = read();
    if (!d.fighting) return;
    d.maps = [];
    d.fighting = false;
    write(d);
  },
};
