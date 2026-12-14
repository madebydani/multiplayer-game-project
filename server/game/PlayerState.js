/**
 * Estado de un jugador DENTRO de una partida (lo que el servidor simula).
 * Es independiente del jugador de la sala (nombre, socket, color).
 */
const C = require('../../shared/constants');

function createPlayerState(lobbyPlayer, role, x, y, now) {
  return {
    id: lobbyPlayer.id,
    socketId: lobbyPlayer.socketId,
    name: lobbyPlayer.name,
    color: lobbyPlayer.color,
    role, // 'survivor' | 'monster'
    initialRole: role,
    x,
    y,
    angle: 0,
    moving: false,
    house: -1, // índice de la casa en la que está (-1 = fuera)
    building: -1, // edificio (los dos pisos de la mansión cuentan como uno)
    buildingSince: 0,
    shelterActive: false,
    shelterExpired: false,
    shelterBlockedUntil: 0,
    // movimiento
    inputQueue: [],
    lastQueuedSeq: -1,
    lastSeq: -1,
    inputBudget: C.INPUT_BUDGET_MAX,
    // recursos y efectos (marcas de tiempo "hasta cuándo")
    energy: C.ENERGY_MAX,
    dashUses: 0, // cargas de embestida gastadas (pendientes de recuperar)
    totemCharges: C.MONSTER.TOTEM_CHARGES, // embestidas que aún puede devolverle el Tótem
    fx: { sprint: 0, boost: 0, invis: 0, track: 0, trackRange: 0, slow: 0, dash: 0, haunt: 0, hauntImmune: 0 },
    frozenUntil: 0,
    transformUntil: 0,
    noCaptureUntil: 0,
    shieldUntil: 0, // Botiquín: no se le puede capturar hasta este momento
    hiddenIn: null, // escondite en el que está metido (id) o null
    hideUntil: 0, // salida automática del escondite
    hideCd: 0, // espera para volver a esconderse
    searchCd: 0, // monstruo: espera tras registrar un escondite vacío
    smoked: false, // monstruo dentro de una nube de humo
    used: { flash: false, pack: false }, // habilidades de un solo uso por partida (tecla R)
    hideFrom: null, // dónde estaba antes de meterse en el escondite
    // tiempos de reutilización: momento en que vuelve a estar disponible
    cd: { 1: now, 2: now, 4: now, item: now, pickup: now },
    frenzy: false, // Frenesí (lo activa la partida)
    lastTrail: 0, // Rastro: última huella dejada
    inventory: [],
    planks: 0, // maderas en la mochila (superviviente, máx. C.PLANKS.MAX)
    holdE: false, // E mantenida (romper maderas)
    spectral: null, // modo espectral: {bodyX, bodyY, until, huskId} o null
    carrying: null, // reliquia del ritual que lleva (id) o null
    // estadísticas
    captures: 0,
    stuns: 0,
    ritualDone: 0,
    ritualAssists: 0,
    capturedBy: null,
    capturedAtMs: null,
  };
}

/** Calcula la máscara de flags que se envía a los clientes. */
function computeFlags(p, now) {
  let f = 0;
  if (now < p.fx.sprint) f |= C.F.SPRINT;
  if (now < p.fx.boost) f |= C.F.BOOST;
  if (now < p.fx.invis) f |= C.F.INVIS;
  if (now < p.frozenUntil) f |= C.F.FROZEN;
  if (now < p.transformUntil) f |= C.F.TRANSFORMING;
  if (now < p.noCaptureUntil || now < p.shieldUntil) f |= C.F.PROTECTED;
  if (now < p.fx.slow) f |= C.F.SLOW;
  if (now < p.fx.haunt) f |= C.F.HAUNTED;
  if (now < p.fx.dash) f |= C.F.DASH;
  if (p.frenzy && p.role === 'monster') f |= C.F.FRENZY;
  if (p.smoked && p.role === 'monster') f |= C.F.SMOKED;
  if (p.hiddenIn !== null && p.hiddenIn !== undefined) f |= C.F.HIDDEN;
  if (p.carrying !== null && p.carrying !== undefined) f |= C.F.CARRY;
  if (p.spectral) f |= C.F.SPECTRAL;
  return f;
}

/** Lista de efectos activos con el tiempo restante, para el HUD. */
function activeEffects(p, now) {
  const out = [];
  if (now < p.fx.sprint) out.push(['sprint', p.fx.sprint - now]);
  if (now < p.fx.boost) out.push([p.role === 'monster' ? 'speed' : 'boots', p.fx.boost - now]);
  if (now < p.fx.invis) out.push(['invis', p.fx.invis - now]);
  if (now < p.fx.track) out.push(['track', p.fx.track - now]);
  if (now < p.frozenUntil) out.push([now < p.transformUntil ? 'transforming' : 'frozen', p.frozenUntil - now]);
  else if (now < p.noCaptureUntil && p.role === 'monster') out.push(['protected', p.noCaptureUntil - now]);
  if (now < p.shieldUntil) out.push(['saved', p.shieldUntil - now]);
  if (now < p.fx.slow) out.push(['slow', p.fx.slow - now]);
  if (now < p.fx.haunt) out.push(['haunt', p.fx.haunt - now]);
  if (p.spectral) out.push(['spectral', Math.max(1, p.spectral.until - now)]);
  if (p.frenzy && p.role === 'monster') out.push(['frenzy', 0]);
  return out;
}

/** Convierte a un superviviente en monstruo (transformación). */
function transformToMonster(p, now) {
  p.role = 'monster';
  p.inventory = [];
  p.planks = 0;
  p.spectral = null;
  p.hiddenIn = null;
  p.carrying = null; // la reliquia ya se ha soltado antes (Game.capture)
  p.fx = { sprint: 0, boost: 0, invis: 0, track: 0, trackRange: 0, slow: 0, dash: 0, haunt: 0, hauntImmune: 0 };
  p.shieldUntil = 0;
  p.energy = C.ENERGY_MAX;
  p.frozenUntil = now + C.TRANSFORM_FREEZE_MS;
  p.transformUntil = now + C.TRANSFORM_FREEZE_MS;
  p.noCaptureUntil = now + C.TRANSFORM_PROTECT_MS;
  p.cd[1] = now + C.TRANSFORM_FREEZE_MS;
  p.cd[2] = now + C.TRANSFORM_FREEZE_MS;
  p.cd[4] = now + C.TRANSFORM_FREEZE_MS;
  p.dashUses = 0;
  p.totemCharges = C.MONSTER.TOTEM_CHARGES; // cada monstruo tiene su propia reserva del Tótem
  p.inputQueue.length = 0;
}

module.exports = { createPlayerState, computeFlags, activeEffects, transformToMonster };
