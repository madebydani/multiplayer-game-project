/**
 * Catálogo de las Crónicas del superviviente (logros). Para añadir uno nuevo:
 *  1. una entrada aquí (id único, nombre, descripción, categoría, rareza y si es secreto);
 *  2. su icono en Badges.js (ICONS[id]);
 *  3. cómo se consigue: `end(ctx)` si se decide al terminar una partida normal (ver
 *     Chronicles.gameEnded), o una llamada a `Chronicles.unlock(id)` donde ocurra.
 * Los secretos no muestran nombre, descripción, icono ni categoría hasta conseguirse.
 * Los textos no deben mencionar a Mergo como jefe ni sus dificultades fuera de los secretos.
 */
export const RARITY = {
  comun: { name: 'Común', order: 0 },
  rara: { name: 'Rara', order: 1 },
  epica: { name: 'Épica', order: 2 },
  legendaria: { name: 'Legendaria', order: 3 },
};

export const CATEGORIES = {
  supervivencia: 'Supervivencia',
  ritual: 'El Ritual',
  infeccion: 'Infección',
  historia: 'La historia',
  secretos: 'Secretos',
  mergo: 'Lo que aguarda',
};

/**
 * ctx (al terminar una partida): { me, players, summary, survivors (iniciales), win, escaped }
 * Solo se evalúa en modo normal y si la partida no usó comandos de depuración.
 */
export const ACHIEVEMENTS = [
  // ------------------------------------------------------------- supervivencia
  { id: 'noche', name: 'Primera noche', cat: 'supervivencia', rarity: 'comun',
    desc: 'Termina tu primera partida en el bosque maldito.',
    end: () => true },
  { id: 'luz', name: 'Primera luz', cat: 'supervivencia', rarity: 'comun',
    desc: 'Escapa por primera vez.',
    end: (c) => c.escaped },
  { id: 'ultimo', name: 'Contra todo pronóstico', cat: 'supervivencia', rarity: 'epica',
    desc: 'Escapa siendo el último superviviente que queda en pie.',
    end: (c) => c.escaped && c.survivors.length >= 2 && c.survivors.every((p) => p === c.me || p.role !== 'survivor') },
  { id: 'nadie', name: 'Nadie se queda atrás', cat: 'supervivencia', rarity: 'rara',
    desc: 'Escapad sin que capturen a ningún superviviente (al menos dos).',
    end: (c) => c.escaped && c.survivors.length >= 2 && c.survivors.every((p) => p.role === 'survivor') },
  { id: 'caminos', name: 'Tres caminos', cat: 'supervivencia', rarity: 'epica',
    desc: 'Escapa del bosque, del instituto y de la ciudad.' },
  { id: 'segunda', name: 'Segunda oportunidad', cat: 'supervivencia', rarity: 'comun',
    desc: 'Un botiquín te salva de unas garras.' },
  { id: 'cegadora', name: 'Luz cegadora', cat: 'supervivencia', rarity: 'comun',
    desc: 'Congela a un monstruo con el Destello.' },
  { id: 'campana', name: 'Lo que la campana recuerda', cat: 'supervivencia', rarity: 'comun',
    desc: 'Haz sonar el campanario.' },
  { id: 'aturdidor', name: 'Ni un paso más', cat: 'supervivencia', rarity: 'rara',
    desc: 'Detén tres veces a los monstruos en una misma partida.',
    end: (c) => c.me.stuns >= 3 },
  // ---------------------------------------------------------------------- ritual
  { id: 'ofrenda', name: 'La primera ofrenda', cat: 'ritual', rarity: 'comun',
    desc: 'Entrega una reliquia en el altar.',
    end: (c) => c.me.deliveries >= 1 },
  { id: 'portador', name: 'Portador de reliquias', cat: 'ritual', rarity: 'rara',
    desc: 'Entrega dos reliquias en una misma partida.',
    end: (c) => c.me.deliveries >= 2 },
  { id: 'manos', name: 'Muchas manos', cat: 'ritual', rarity: 'comun',
    desc: 'Ayuda a otro superviviente a completar una entrega.',
    end: (c) => c.me.assists >= 1 },
  // ------------------------------------------------------------------- infección
  { id: 'presa', name: 'Primera presa', cat: 'infeccion', rarity: 'comun',
    desc: 'Atrapa a un superviviente.',
    end: (c) => c.me.captures >= 1 },
  { id: 'cambio', name: 'Cambio de bando', cat: 'infeccion', rarity: 'rara',
    desc: 'Cae en las garras y, ya convertido, atrapa a otro.',
    end: (c) => c.me.initialRole === 'survivor' && c.me.role === 'monster' && c.me.captures >= 1 },
  { id: 'manada', name: 'La manada crece', cat: 'infeccion', rarity: 'rara',
    desc: 'Atrapa a tres supervivientes en una misma partida.',
    end: (c) => c.me.captures >= 3 },
  { id: 'bosque', name: 'El bosque es mío', cat: 'infeccion', rarity: 'epica',
    desc: 'Empieza como monstruo y no dejes a ningún superviviente en pie.',
    end: (c) => c.me.initialRole === 'monster' && c.summary.winner === 'monsters' && c.summary.reason === 'all_captured' },
  // --------------------------------------------------------------------- historia
  { id: 'ecos', name: 'Ecos del pasado', cat: 'historia', rarity: 'rara',
    desc: 'Lee la historia del monstruo hasta la última página.' },
  { id: 'fuego', name: 'Lo que el fuego ocultó', cat: 'historia', rarity: 'rara', secret: true,
    desc: 'Encuentra la página que alguien quiso quemar.' },
  // --------------------------------------------------------------------- secretos
  { id: 'curiosidad', name: 'Curiosidad peligrosa', cat: 'secretos', rarity: 'rara', secret: true,
    desc: 'Molesta a los pájaros que vigilan al guardián.' },
  { id: 'interrogante', name: '¿HUNTED?', cat: 'secretos', rarity: 'rara', secret: true,
    desc: 'Cierra los ojos de la máscara y comprueba que este lugar también tiene otro nombre.' },
  { id: 'seisiete', name: '67', cat: 'secretos', rarity: 'epica', secret: true,
    desc: 'Seis latidos a la izquierda, siete a la derecha: la luna te estaba mirando.' },
  // ------------------------------------------------- lo que aguarda (jefe secreto)
  { id: 'despertar', name: 'Más allá de la hoguera', cat: 'mergo', rarity: 'rara', secret: true,
    desc: 'Descubre lo que esperaba tras tu última huida.' },
  { id: 'cazador', name: 'El cazador cazado', cat: 'mergo', rarity: 'epica', secret: true,
    desc: 'Derrota a Mergo por primera vez.' },
  { id: 'desafio', name: 'Desafiando a la muerte', cat: 'mergo', rarity: 'epica', secret: true,
    desc: 'Derrota a Mergo en el Modo Difícil.' },
  { id: 'descanso', name: 'Descanso eterno', cat: 'mergo', rarity: 'legendaria', secret: true,
    desc: 'Derrota a Mergo en Hardcore y libera al guardián.' },
  { id: 'unidos', name: 'Unidos contra la oscuridad', cat: 'mergo', rarity: 'epica', secret: true,
    desc: 'Derrota a Mergo en cooperativo.' },
  { id: 'sinmargen', name: 'Sin margen de error', cat: 'mergo', rarity: 'legendaria', secret: true,
    desc: 'Derrota a Mergo sin recibir ni un golpe.' },
  { id: 'aliento', name: 'Hasta el último aliento', cat: 'mergo', rarity: 'rara', secret: true,
    desc: 'Derrota a Mergo con medio corazón.' },
];

export const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));
