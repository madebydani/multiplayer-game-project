/**
 * Tamaño real disponible de la página.
 *
 * En iOS (Safari, Brave…) `100vh`, `inset: 0` y a veces `innerHeight` miden el área «grande» del
 * navegador, sin descontar la barra inferior o la de direcciones, así que parte de los menús
 * quedaba tapada por una franja. `window.visualViewport` da el área que de verdad se ve.
 *
 * Publica `--app-w`, `--app-h` y `--vh` (px) en <html>; la hoja de estilos los usa en #game, #ui, html y
 * body, y marca `data-short` (alto ≤ 440 px) y `data-tiny` (≤ 340 px). Si algo falla, no se definen y el diseño sigue con `100%`, como antes. En escritorio y
 * Android el valor coincide con la ventana, así que no cambia nada.
 */
const root = document.documentElement;
let size = { w: window.innerWidth, h: window.innerHeight };

function measure() {
  const vv = window.visualViewport;
  let w = window.innerWidth;
  let h = window.innerHeight;
  if (vv && vv.width > 1 && vv.height > 1) {
    // con zoom de pellizco, vv.* se reduce: se multiplica por la escala para volver al tamaño de la página
    w = Math.min(w, Math.round(vv.width * vv.scale));
    h = Math.min(h, Math.round(vv.height * vv.scale));
  }
  return { w: Math.max(1, w), h: Math.max(1, h) };
}

/** Tamaño útil actual (el mismo que usan los estilos). */
export function appSize() {
  return size;
}

function apply(notify) {
  const next = measure();
  if (next.w === size.w && next.h === size.h && root.style.getPropertyValue('--app-h')) return;
  const changed = next.w !== size.w || next.h !== size.h;
  size = next;
  root.style.setProperty('--app-w', next.w + 'px');
  root.style.setProperty('--app-h', next.h + 'px');
  root.style.setProperty('--vh', next.h / 100 + 'px'); // 1 «vh» de verdad: el alto visible entre 100
  // Los @media de CSS miden la ventana, no el área visible: estas marcas sirven para compactar
  // la interfaz según el alto que de verdad hay (ver css/mobile.css)
  root.toggleAttribute('data-short', next.h <= 440);
  root.toggleAttribute('data-tiny', next.h <= 340);
  // Phaser, la sala y el combate solo reaccionan al evento de la ventana, y las barras de iOS no
  // siempre lo lanzan: se avisa a mano (el segundo aviso ya no cambia nada, así que no hay bucle)
  if (notify && changed) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}

export function mountViewport() {
  apply(false);
  const later = () => [60, 250, 600, 1200].forEach((ms) => setTimeout(() => apply(true), ms));
  window.addEventListener('resize', () => apply(true));
  // iOS informa tarde de los giros y de las barras que aparecen o se esconden
  window.addEventListener('orientationchange', later);
  window.addEventListener('pageshow', later);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && later());
  window.visualViewport?.addEventListener('resize', () => apply(true));
}
