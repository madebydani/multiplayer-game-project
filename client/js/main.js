import { drawTitle } from './art/Title.js';
import { adaptiveResolution } from './systems/Resolution.js';
/**
 * Punto de entrada del cliente de HUNTED.
 * Crea el juego Phaser, la interfaz HTML y conecta los eventos de partida.
 */
import { Net } from './net.js';
import { store } from './store.js';
import { applyBodyClasses } from './settings.js';
import { Sound } from './audio/Sound.js';
import { Screens } from './ui/Screens.js';
import { mountMergoMenu } from './secret/MergoMenu.js';
import { mountMergoDebug } from './secret/MergoDebug.js';
import { mountChronicleToasts } from './chronicles/Toast.js';
import { Hud } from './ui/Hud.js';
import { mountViewport, appSize } from './ui/Viewport.js';
import { mountPauseMenu } from './ui/PauseMenu.js';
import { BootScene } from './scenes/BootScene.js';
import { GameScene } from './scenes/GameScene.js';
import { LightScene } from './scenes/LightScene.js';

applyBodyClasses();
mountViewport();
drawTitle(document.getElementById('cover'));
drawTitle(document.getElementById('lobby-art'), 'lobby');

const screens = new Screens();
mountMergoMenu();
mountChronicleToasts();
mountPauseMenu();
mountMergoDebug();
const hud = new Hud();
store.screens = screens;
store.hud = hud;

let game = null;
let pendingStart = null; // partida que llega antes de que Phaser esté listo

/**
 * Comprueba que WebGL funciona de verdad (algunos navegadores/GPU antiguas
 * crean el contexto pero fallan al crear framebuffers). Si no, usamos Canvas.
 * También se puede forzar con ?render=canvas en la URL.
 */
function rendererType() {
  if (new URLSearchParams(location.search).get('render') === 'canvas') return Phaser.CANVAS;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl');
    if (!gl) return Phaser.CANVAS;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    if (!ok) console.warn('[HUNTED] WebGL no soporta framebuffers: se usa Canvas');
    return ok ? Phaser.WEBGL : Phaser.CANVAS;
  } catch (e) {
    return Phaser.CANVAS;
  }
}

/**
 * Crea Phaser solo cuando la ventana tiene tamaño real. Si la página se abre
 * en una pestaña oculta (tamaño 0x0), WebGL no puede crear sus buffers.
 */
function createPhaser() {
  const { w: vw, h: vh } = appSize();
  if (vw < 2 || vh < 2) {
    setTimeout(createPhaser, 200);
    return;
  }
  game = new Phaser.Game({
    type: rendererType(),
    parent: 'game',
    backgroundColor: '#07100c',
    scale: { mode: Phaser.Scale.RESIZE, width: vw, height: vh },
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { keyboard: false, mouse: false, touch: false }, // la entrada la gestiona Input.js
    scene: [BootScene, GameScene, LightScene],
    banner: false,
  });
  adaptiveResolution(game);
  store.game = game;
  window.HUNTED.game = game;
  game.events.once('hunted:ready', () => {
    if (pendingStart) startPlay(pendingStart);
    pendingStart = null;
  });
}

function startPlay(data) {
  game.scene.start('Game', { mode: 'play', start: data });
  screens.loading(false);
}

/** Vuelve al fondo animado del menú. */
function toAttract() {
  hud.show(false);
  store.inGame = false;
  if (game) game.scene.start('Game', { mode: 'attract' });
}

screens.onLeave = toAttract;
screens.onDisconnected = () => {
  toAttract();
  screens.show('screen-menu');
};

// Inicio de partida: el servidor envía la semilla, roles y posiciones.
Net.on('game:started', (data) => {
  store.inGame = true;
  store.chronDuring = new Set(); // logros que ocurren durante la partida (cuentan al terminar)
  screens.hideAll();
  screens.loading(true);
  // dejamos que el navegador pinte el aviso de carga antes de generar el mapa
  setTimeout(() => {
    if (game && game.scene.getScene('Boot') && game.textures.exists('light')) startPlay(data);
    else pendingStart = data;
  }, 30);
});

// Primer gesto del usuario: desbloquear el audio
const unlock = () => {
  Sound.unlock();
  window.removeEventListener('pointerup', unlock);
  window.removeEventListener('keydown', unlock);
};
window.addEventListener('pointerup', unlock);
window.addEventListener('keydown', unlock);

// Evita gestos del navegador (zoom con doble toque, menú contextual) durante el juego
document.addEventListener('contextmenu', (e) => {
  if (store.inGame) e.preventDefault();
});
document.addEventListener('gesturestart', (e) => e.preventDefault());

// Útil para depurar desde la consola del navegador
window.HUNTED = { store, Net, game: null };
createPhaser();
