import { appSize } from '../ui/Viewport.js';
/**
 * Mantiene el área de visión de V8. Solo se reduce el búfer 2D si el tiempo
 * entre fotogramas se mantiene alto. El HUD y el menú siguen a tamaño nativo.
 * No modifica el bucle de Phaser, ni el envío de inputs o el reloj del juego.
 */
export function adaptiveResolution(game) {
  const parent = document.getElementById('game');
  let ratio = 1, started = 0, frames = 0, slow = 0, fast = 0;
  let next = 0;
  function reset() {
    started = 0;
    frames = slow = fast = 0;
  }
  function apply(scale) {
    const w = Math.round(appSize().w * scale);
    const h = Math.round(appSize().h * scale);
    if (w < 2 || h < 2) return;
    ratio = scale;
    parent.style.width = ratio === 1 ? '' : w + 'px';
    parent.style.height = ratio === 1 ? '' : h + 'px';
    game.scale.setParentSize(w, h);
    reset();
  }
  function resize() {
    cancelAnimationFrame(next);
    reset();
    if (ratio !== 1) next = requestAnimationFrame(() => apply(1));
  }
  function sample() {
    const world = game.scene.getScene('Game');
    if (document.hidden || !world?.map || world.mode !== 'play' || world.ended) {
      reset();
      return;
    }
    const now = performance.now();
    if (!started) { started = now; return; }
    frames++;
    if (now - started < 1150) return;
    const fps = frames * 1000 / (now - started);
    started = now;
    frames = 0;
    slow = fps < 34 ? slow + 1 : 0;
    fast = fps > 73 ? fast + 1 : 0;
    let desired = ratio;
    const min = Math.min(1, Math.max(.5, 960 / appSize().w, 540 / appSize().h));
    if (slow >= 2) desired = Math.max(min, ratio * (fps < 26 ? 2 / 3 : .83));
    if (fast >= 8) desired = Math.min(1, ratio * 1.16);
    if (Math.abs(desired - ratio) > .005) {
      next = requestAnimationFrame(() => apply(desired));
      reset();
    }
  }
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', reset);
  game.events.on('postrender', sample);
  game.events.once('destroy', () => {
    cancelAnimationFrame(next);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', reset);
    game.events.off('postrender', sample);
  });
}
