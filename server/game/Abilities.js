/**
 * Habilidades de cada rol y uso de objetos del inventario.
 * Todo se valida en el servidor: tiempos de reutilización, energía, rol...
 */
const C = require('../../shared/constants');

function useAbility(game, p, slot, now) {
  if (now < p.frozenUntil) return { ok: false, reason: 'No puedes actuar ahora' };
  if (p.spectral) {
    // el fantasma solo puede poner tablones (F, sin recarga)
    if (slot === 6) return game.tryBlockDoor(p, now) || { ok: false, reason: 'No hay ninguna puerta libre cerca' };
    return { ok: false, reason: 'Modo espectral: F pone tablones, E vuelve a tu cuerpo' };
  }
  if (p.hiddenIn !== null) return { ok: false, reason: 'Estás escondido (muévete o pulsa E para salir)' };
  const def = C.ABILITIES[p.role][slot];
  if (!def) return { ok: false, reason: 'Habilidad desconocida' };
  // Maderas (superviviente, tecla F): sin recarga
  if (def.id === 'planks') {
    const res = game.placePlank(p, now);
    return res.ok ? { ...res, ok: true, ability: 'planks', left: p.planks } : res;
  }
  // Habilidades de un solo uso por partida (tecla R): Destello y Manada
  if (def.once) {
    if (p.used[def.id]) return { ok: false, reason: `${def.name}: ya lo has usado en esta partida` };
    if (def.id === 'pack') {
      const blocked = game.packBlockReason(p);
      if (blocked === 'initialOnly') return { ok: false, reason: 'Manada: solo para el monstruo inicial' };
      if (blocked === 'captured') return { ok: false, reason: 'Manada: ya has capturado a un superviviente' };
      if (game.packUnlockIn(now) > 0) {
        return { ok: false, reason: `Manada: disponible en ${Math.ceil(game.packUnlockIn(now) / 1000)} s (a mitad de partida)` };
      }
    }
    p.used[def.id] = true;
    if (def.id === 'flash') game.flash(p, def, now);
    else if (def.id === 'pack') game.spawnPack(p, def, now);
    game.emitAll('game:abilityUsed', { id: p.id, ability: def.id });
    return { ok: true, ability: def.id };
  }
  if (def.id === 'dash' && p.dashUses >= def.maxUses) {
    return { ok: false, reason: 'Sin embestidas: captura a alguien o pisa el Tótem' };
  }
  if (def.id === 'sprint' && p.role === 'monster' && now < p.fx.sprint) return { ok: false, reason: 'Sprint todavía activo' };
  if (now < p.cd[slot]) return { ok: false, reason: 'En recarga' };

  if (def.id === 'sprint') {
    if (p.role === 'survivor') {
      if (p.energy < def.energyCost) return { ok: false, reason: 'Sin energía suficiente' };
      p.energy -= def.energyCost;
    }
    p.fx.sprint = now + def.duration;
  } else if (def.id === 'lure') {
    game.spawnDecoy(p, def.duration, now);
  } else if (def.id === 'dash') {
    p.dashUses++;
    p.fx.dash = now + def.duration;
  } else if (def.id === 'track') {
    p.fx.track = now + def.duration;
    p.fx.trackRange = def.range;
  }
  // la recarga depende de cuántos monstruos haya (más monstruos: ellos más lentos, supervivientes más rápidos)
  p.cd[slot] = now + Math.round(def.cooldown * game.cooldownMult(p.role));
  game.emitAll('game:abilityUsed', { id: p.id, ability: def.id });
  return { ok: true, ability: def.id };
}

function useItem(game, p, slot, now) {
  if (now < p.frozenUntil) return { ok: false, reason: 'No puedes actuar ahora' };
  if (p.hiddenIn !== null) return { ok: false, reason: 'Estás escondido (muévete o pulsa E para salir)' };
  if (p.spectral) return { ok: false, reason: 'Modo espectral: pulsa E para volver a tu cuerpo' };
  if (now < p.cd.item) return { ok: false, reason: 'Espera un momento' };
  const type = p.inventory[slot];
  if (!type) return { ok: false, reason: 'Ranura vacía' };
  const def = C.ITEMS[type];
  if (type === 'medkit') return { ok: false, reason: 'El botiquín se activa solo cuando te atrapan' };
  if (def.team !== p.role) {
    // Por ejemplo, objeto de superviviente tras ser transformado (no debería pasar)
    p.inventory.splice(slot, 1);
    return { ok: false, reason: 'Este objeto ya no te sirve' };
  }
  if (type === 'recall' && !(game.ritual && game.ritual.hasDropped(now))) return { ok: false, reason: 'No hay ninguna reliquia tirada en el suelo' };
  p.inventory.splice(slot, 1);
  p.cd.item = now + C.ITEM_USE_COOLDOWN;

  switch (type) {
    case 'boots':
    case 'speed':
      p.fx.boost = now + def.duration;
      break;
    case 'energy':
      p.energy = C.ENERGY_MAX;
      p.cd[1] = now; // sprint listo al instante
      p.used.flash = false; // y vuelve a tener el Destello (R)
      break;
    case 'smoke':
      game.spawnSmoke(p, def, now);
      break;
    case 'decoy':
      game.spawnDecoy(p, def.duration, now);
      break;
    case 'invis':
      p.fx.invis = now + def.duration;
      break;
    case 'tracker':
      p.fx.track = now + def.duration;
      p.fx.trackRange = def.range;
      break;
    case 'teleport':
      game.teleportRandom(p, now);
      break;
    case 'trap':
      game.placeTrap(p, def, now);
      break;
    case 'radar':
      game.sendRadar(p, def.duration);
      break;
    case 'recall':
      game.ritual.recall(p, now);
      game.items.recallReadyAt = now + C.RECALL.COOLDOWN_MS;
      break;
    case 'dread':
      game.dread(p, def, now);
      break;
    case 'spectral':
      game.startSpectral(p, now);
      break;
    default:
      break;
  }
  // Solo lo ve tu equipo: no queremos delatar al superviviente que se vuelve invisible
  game.emitTeam(p.role, 'game:itemUsed', { id: p.id, type, x: Math.round(p.x), y: Math.round(p.y) });
  return { ok: true, type };
}

module.exports = { useAbility, useItem };
