/**
 * Estado global mínimo del cliente compartido entre módulos.
 * (Sala actual, si hay partida en curso y referencias a la UI.)
 */
export const store = {
  room: null, // última información de la sala (room:update)
  playerId: null,
  name: '',
  inGame: false,
  lastSummary: null,
  hud: null,
  screens: null,
  game: null, // instancia de Phaser.Game
};
