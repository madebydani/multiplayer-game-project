/**
 * HUNTED - Constantes compartidas entre servidor y cliente.
 *
 * Este archivo funciona tanto en Node.js (module.exports) como en el
 * navegador (window.HuntedShared.C). Así ambos lados usan exactamente los
 * mismos valores de velocidad, radios, tiempos, etc.
 */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else {
    root.HuntedShared = root.HuntedShared || {};
    root.HuntedShared.C = mod;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const C = {
    // --- Red / simulación ---
    TICK_RATE: 30, // ticks de simulación por segundo en el servidor
    SNAPSHOT_EVERY: 2, // se envía un snapshot cada N ticks (=> 15 por segundo)
    STEP_SECONDS: 1 / 30, // cada "input" del cliente equivale a un paso de 1/30 s
    INPUT_BUDGET_MAX: 4, // ráfaga máxima de inputs por tick (absorbe lag)

    // --- Salas ---
    MIN_PLAYERS: 2,
    MAX_PLAYERS: 6,
    DURATIONS_MIN: [5, 7, 10], // sin partidas de menos de 5 minutos: el Ritual necesita tiempo
    DEFAULT_DURATION_MIN: 5,
    MAP_TYPES: { forest: 'Bosque oscuro', school: 'Instituto abandonado', city: 'Ciudad derrumbada' },
    // Mapas que todavía no existen en HUNTED 67 (la sala no los ofrece en ese modo).
    // Vacío desde que la ciudad tiene sus gráficos de 67.
    NORMAL_ONLY_MAPS: [],
    NAME_MAX: 16,
    CODE_LENGTH: 5,
    CODE_ALPHABET: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    COLORS: ['#4fc3f7', '#ffb74d', '#81c784', '#f06292', '#ba68c8', '#fff176'],

    // --- Mapa ---
    TILE: 32,
    PLAYER_RADIUS: 14,

    // --- Movimiento ---
    SPEED: { survivor: 160, monster: 182 }, // el monstruo es claramente más rápido
    ENERGY_MAX: 100,
    ENERGY_REGEN: 7, // por segundo

    // --- Capturas ---
    CAPTURE_DISTANCE: 38, // distancia entre centros para capturar (algo de margen contra el lag)
    START_FREEZE_MS: 4000, // el monstruo inicial espera (ventaja de salida)
    STAIRS_GRACE_MS: 5000, // inmunidad oculta al subir al piso de arriba de la mansión
    TRANSFORM_FREEZE_MS: 3100, // zarpazo, transformación y regreso al mapa
    REPLACEMENT_FREEZE_MS: 1600, // sustitución sin cinemática por abandono
    TRANSFORM_PROTECT_MS: 3500, // no puede capturar durante este tiempo
    REVEAL_DISTANCE: 85, // a esta distancia un superviviente oculto se ve igualmente

    // --- Flags de estado (bitmask enviada en cada snapshot) ---
    F: {
      SPRINT: 1,
      BOOST: 2, // botas o velocidad
      INVIS: 4,
      FROZEN: 8,
      PROTECTED: 16,
      TRANSFORMING: 32,
      DECOY: 64, // la entidad es un señuelo (solo lo ven así los supervivientes)
      SLOW: 128, // ralentizado por el Campanario
      DASH: 256, // Embestida del monstruo
      FRENZY: 512, // Frenesí del monstruo
      SMOKED: 1024, // monstruo dentro de una nube de humo (más lento)
      HIDDEN: 2048, // superviviente metido en un escondite
      CARRY: 4096, // superviviente cargando una reliquia del ritual
      HAUNTED: 16384, // superviviente atormentado por un espectro: va a la mitad de velocidad
      SPECTRAL: 8192, // monstruo en modo espectral: fantasma muy rápido y casi transparente
    },

    // Reclamo: objeto que solo aparece cuando una reliquia lleva tiempo tirada lejos de su sitio (p. ej. campeada)
    RECALL: { DELAY_MS: 15000, COOLDOWN_MS: 20000 },

    // --- Ritual (objetivo del bosque y del instituto): reliquias que se llevan a un altar ---
    RITUAL: {
      RANGE: 52, // distancia para cargar una reliquia (tecla E)
      CARRY_MULT: 0.9, // quien carga va un 10 % más lento
      PING_MS: 5000, // cada cuánto «late» la reliquia para los monstruos
      PING_SHOW_MS: 1800,
      FINAL_PING_MS: 1500, // durante la última entrega late mucho más a menudo
      AWAKEN_FIRST: 0.06, // la 1.ª reliquia despierta al 6 % de la partida...
      AWAKEN_EVERY: 0.15, // ...y cada siguiente, un 15 % más tarde
      CHANNEL_MS: 5000, // tiempo de entrega en el altar
      FINAL_CHANNEL_MS: 8000, // la última entrega es el clímax
      HELP_MULT: 2, // con otro superviviente en el altar, el doble de rápido
      DEFILE_RANGE: 44, // un monstruo encima de una reliquia caída...
      DEFILE_MS: 2500, // ...la devuelve a su sitio tras este tiempo
      DEFILE_LEAVE: 1.6, // se cancela solo si se aleja claramente (×radio)
      TRACK_MS: 5000, // cada entrega da Rastreo a todos los monstruos
      TRACK_RANGE: 900,
      // Anti-acampada: un monstruo que se queda cerca del altar se congela. El radio es amplio (≈3,5 veces el del
      // altar) pero hace falta aguantar mucho tiempo dentro; salir hace bajar el contador al doble de velocidad.
      CAMP_RADIUS: 380,
      CAMP_MS: 8000, // tiempo acumulado dentro del radio para congelarse
      CAMP_WARN_MS: 4000, // aviso privado al llegar a la mitad
      CAMP_FREEZE_MS: 5000, // congelado (sin moverse ni capturar)
      CAMP_GRACE_MS: 15000, // tras congelarse, no vuelve a contar durante este tiempo
      NAMES: { effigy: 'muñeco de paja', keys: 'llaves del autobús', battery: 'batería', fuel: 'bidón de gasolina', toolbox: 'caja de herramientas', radio: 'radio de emergencia', antenna: 'antena', flare: 'bengalas' },
    },

    // --- Habilidades por rol (1 = ESPACIO, 2 = Q, 3 = R: una vez por partida, 4 = Shift: embestida del monstruo, 6 = F: maderas) ---
    ABILITIES: {
      survivor: {
        1: { id: 'sprint', name: 'Sprint', cooldown: 6000, duration: 3000, mult: 1.6, energyCost: 35 },
        2: { id: 'lure', name: 'Señuelo', cooldown: 40000, duration: 7000 }, // habilidad de distracción
        3: { id: 'flash', name: 'Destello', once: true, stunMs: 3000, range: 500 }, // congela 3 s a los monstruos cercanos (la Energía lo recarga)
        6: { id: 'planks', name: 'Maderas' }, // F: pone una madera en la puerta más cercana (sin recarga; máx. 3 en la mochila)
      },
      monster: {
        1: { id: 'sprint', name: 'Sprint', cooldown: 6000, duration: 3000, mult: 1.6 },
        2: { id: 'track', name: 'Rastreo', cooldown: 20000, duration: 5000, range: 700 },
        3: { id: 'pack', name: 'Manada', once: true, unlockAt: 0.5, clones: 2, duration: 10000 }, // a mitad de partida: 2 clones 10 s
        // acelerón corto contra el toreo. Las cargas se recuperan capturando (+1) y en el Tótem
        4: { id: 'dash', name: 'Embestida', cooldown: 7000, duration: 350, mult: 2.6, maxUses: 3 }, // tecla Shift
        6: { id: 'planks', name: 'Maderas' }, // F: pone maderas en la puerta más cercana (sin recarga ni recoger nada)
      },
    },

    // --- Objetos ---
    INVENTORY_SIZE: 2,
    // Maderas: los supervivientes las recogen (máx. 3, tecla F para ponerlas, sin recarga) y duran hasta que un
    // superviviente o un monstruo las rompa. Los monstruos ponen las que quieran sin recoger nada (tecla E junto a
    // una puerta) y las suyas caducan a los 15 s. Romper: mantener E 4 s (el superviviente solo las de su bando).
    PLANKS: { MAX: 3, BREAK_MS: 4000, MONSTER_MS: 15000 },
    PICKUP_RANGE: 52,
    ITEM_USE_COOLDOWN: 800,
    ITEM_RESPAWN_MS: 10000,
    ITEMS: {
      boots: { team: 'survivor', name: 'Botas', desc: 'Más velocidad durante unos segundos', duration: 6000, mult: 1.35 },
      energy: { team: 'survivor', name: 'Energía', desc: 'Recupera la energía, el sprint y el Destello' },
      smoke: { team: 'survivor', name: 'Humo', desc: 'Nube que te oculta y frena a los monstruos', duration: 9000, radius: 200, monsterMult: 0.7 },
      decoy: { team: 'survivor', name: 'Señuelo', desc: 'Un doble que corre y hace ruido', duration: 9000 },
      invis: { team: 'survivor', name: 'Invisibilidad', desc: 'Casi indetectable unos segundos', duration: 6000 },
      speed: { team: 'monster', name: 'Velocidad', desc: 'Más velocidad durante unos segundos', duration: 6000, mult: 1.35 },
      tracker: { team: 'monster', name: 'Rastreo', desc: 'Flechas hacia supervivientes cercanos', duration: 8000, range: 1100 },
      radar: { team: 'monster', name: 'Radar', desc: 'Revela por un instante dónde están todos', duration: 3500 },
      trap: { team: 'monster', name: 'Cepo', desc: 'Trampa invisible: inmoviliza 2 s y marca el impacto 5 s', stunMs: 2000, alertMs: 5000, lifeMs: 60000, radius: 24 },
      wood: { team: 'survivor', name: 'Maderas', desc: 'Tablones para atrancar puertas (máx. 3, tecla F)' },
      dread: { team: 'monster', name: 'Aullido sombrío', desc: 'Un aullido que deja a los supervivientes cercanos con un círculo de visión mínimo 7 s: fuera de él no ven nada', radius: 600, duration: 7000 },
      spectral: { team: 'monster', name: 'Modo espectral', desc: 'Fantasma muy rápido y casi transparente. Pasa sobre un superviviente para atormentarlo (mitad de velocidad 15 s) y volver al cuerpo; F pone tablones; E vuelve al cuerpo', duration: 10000, mult: 2.3, alpha: 0.2, hauntMs: 15000, hauntMult: 0.5, hauntRange: 42, hauntGraceMs: 8000 },
      recall: { team: 'survivor', name: 'Reclamo', desc: 'Trae a tus pies la reliquia que se quedó tirada en el suelo' },
      teleport: { team: 'survivor', name: 'Teletransporte', desc: 'Te lleva a un punto aleatorio del mapa' },
      medkit: { team: 'survivor', name: 'Botiquín', desc: 'Te salva de una captura (se activa solo)', protectMs: 2500, stunMs: 1500 },
    },
    DECOY_SPEED: 120,
    DECOY_STUN_MS: 2000, // el monstruo que muerde un señuelo queda aturdido

    // --- Casas (refugios en los que se puede entrar) ---
    HOUSE: {
      ENERGY_REGEN_MULT: 3, // los supervivientes recuperan energía el triple de rápido dentro
      CHEST_RESPAWN_MS: 20000, // el cofre vuelve a tener un objeto 20 s después de vaciarse
      MONSTER_CHEST_RESPAWN_MS: 25000, // objeto de monstruo dentro de las casas
      SHELTER_MS: 20000, // Olfato: el refugio solo oculta 20 s seguidos en el mismo edificio
      SHELTER_RECHARGE_MS: 10000, // ...y luego hay que estar 10 s fuera para que vuelva a funcionar
    },

    // --- Campanario (supervivientes): ralentiza a todos los monstruos ---
    BELL: { RANGE: 46, SLOW_MS: 4000, MULT: 0.8, COOLDOWN_MS: 60000 },

    // --- Ventajas de los monstruos ---
    MONSTER: {
      DOOR_RANGE: 64, // distancia a la puerta para poner o romper maderas
      LAIR_TRACK_MS: 6000, // Guarida: Rastreo gratis al entrar en la mansión (monstruo inicial, 1 vez)
      LAIR_TRACK_RANGE: 900,
      TOTEM_RANGE: 46, // Tótem: rellena las embestidas que falten...
      TOTEM_CHARGES: 3, // ...hasta 3 cargas en total por monstruo y partida
      CAPTURE_DASH: 1, // cada captura devuelve una embestida
      BLOODLUST_MS: 4000, // Sed de sangre: velocidad extra tras capturar
      FRENZY_LAST_MS: 60000, // Frenesí: en el último minuto...
      FRENZY_SURVIVORS: 1, // ...o cuando queda 1 superviviente
      FRENZY_MULT: 1.1,
      TRAIL_MS: 3000, // Rastro: huellas de los supervivientes que esprintan
      TRAIL_RANGE: 900,
      TRAIL_EVERY_MS: 250,
    },
    LOOSE_MONSTER_SHARE: 0.5,

    // --- Recargas según el número de monstruos ---
    // Cada monstruo de más: +12 % de recarga a los monstruos, -10 % a los supervivientes
    COOLDOWN_SCALE: { MONSTER_PER: 0.12, MONSTER_MAX: 1.6, SURVIVOR_PER: 0.1, SURVIVOR_MIN: 0.55 },

    // --- Bots ---
    HUNTED_67_NAMES: ['Elon Musk', 'elXokas', 'Mbappé', 'Pedro Sánchez', 'Anotop at', 'Falete'],
    BOT_NAMES: ['Lince', 'Búho', 'Zorro', 'Tejón', 'Cuervo', 'Lobo', 'Ciervo', 'Halcón'],
    BOT_LEVELS: {
      // thinkMs: cada cuánto decide; sight: hasta dónde "ve"; fear: a qué distancia huye
      // jitter: imprecisión al moverse; skill: probabilidad de usar bien habilidades y objetos
      // risk (supervivientes): probabilidad de jugársela por un objeto con un monstruo cerca (usa Destello o Señuelo para cubrirse)
      easy: { name: 'Fácil', thinkMs: 1250, sight: 240, fear: 190, jitter: 0.88, skill: 0.08, hesitate: 0.40, memoryMs: 1400, survivor: { thinkMs: 330, fear: 520, skill: 0.85, jitter: 0.08, risk: 0 } },
      normal: { name: 'Normal', thinkMs: 800, sight: 420, fear: 290, jitter: 0.55, skill: 0.25, hesitate: 0.23, memoryMs: 2700, survivor: { thinkMs: 280, fear: 560, skill: 0.92, jitter: 0.06, risk: 0.3 } },
      expert: { name: 'Experto', thinkMs: 450, sight: 565, fear: 390, jitter: 0.30, skill: 0.52, hesitate: 0.12, memoryMs: 3700, survivor: { thinkMs: 230, fear: 600, skill: 0.98, jitter: 0.04, risk: 0.9 } },
    },

    // --- Escondites (armarios, troncos huecos, pajares, arcones) ---
    HIDE: {
      RANGE: 34, // distancia a la superficie del escondite para usarlo (tecla E)
      MAX_MS: 20000, // tiempo máximo seguido dentro
      COOLDOWN_MS: 6000, // espera para volver a esconderse
      FOUND_STUN_MS: 1300, // si el monstruo te encuentra, te quedas aturdido
      SEARCH_CD_MS: 2500, // registrar un escondite vacío hace perder tiempo al monstruo
      NAMES: { wardrobe: 'armario', hollowlog: 'tronco hueco', haystack: 'pajar', arcon: 'arcón', locker: 'taquilla', dumpster: 'contenedor' },
    }, // proporción de objetos sueltos que son de monstruo
  };

  /**
   * Velocidad en píxeles/segundo según rol y flags. Lo usan servidor (autoridad)
   * y cliente (predicción) para que ambos calculen lo mismo.
   */
  C.getSpeed = function (role, flags) {
    if (flags & C.F.FROZEN) return 0;
    let speed = C.SPEED[role] || C.SPEED.survivor;
    if (flags & C.F.SPRINT) speed *= C.ABILITIES[role][1].mult;
    if (flags & C.F.BOOST) speed *= role === 'monster' ? C.ITEMS.speed.mult : C.ITEMS.boots.mult;
    if (flags & C.F.SLOW) speed *= C.BELL.MULT;
    if (flags & C.F.DASH) speed *= C.ABILITIES.monster[4].mult;
    if (flags & C.F.FRENZY) speed *= C.MONSTER.FRENZY_MULT;
    if (flags & C.F.SMOKED) speed *= C.ITEMS.smoke.monsterMult;
    if (flags & C.F.CARRY) speed *= C.RITUAL.CARRY_MULT;
    if (flags & C.F.HAUNTED) speed *= C.ITEMS.spectral.hauntMult;
    if (flags & C.F.SPECTRAL) speed *= C.ITEMS.spectral.mult;
    return speed;
  };

  return C;
});
