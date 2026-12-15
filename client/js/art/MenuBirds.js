// Pájaros posados delante del monstruo de la portada (modo normal). Al pulsar uno se
// sobresalta, aletea y vuelve a posarse. La lógica del secreto vive en secret/MergoBirds.js;
// aquí solo está lo que necesita el dibujo: dónde están, cómo se mueven y la reacción de Mergo.
const STARTLE = 0.9; // s que dura el sobresalto de un pájaro
const REACT = 3.2; // s que dura la reacción de Mergo al completar la secuencia

let spots = [];
const hits = new Map(); // índice -> instante del último toque (performance.now)
let reactAt = -Infinity;

/** Title.js registra las posiciones (coordenadas del lienzo de la portada, 1200 × 1000). */
export function registerBirds(list) {
  spots = list.map(([x, y]) => ({ x, y }));
}

/** Índice del pájaro bajo el punto (o -1). Se busca el más cercano dentro de un radio cómodo. */
export function birdAt(x, y) {
  let best = -1, bestD = 26;
  spots.forEach((b, i) => {
    const d = Math.hypot(x - b.x, y - (b.y - 2));
    if (d < bestD) [best, bestD] = [i, d];
  });
  return best;
}

export function startleBird(i, now = performance.now()) {
  hits.set(i, now);
}

export function startMergoReaction(now = performance.now()) {
  reactAt = now;
  spots.forEach((_, i) => hits.set(i, now + 380 + i * 45));
}

/** 0–1: lo intensa que está la reacción de Mergo (sube rápido, aguanta y se apaga). */
export function mergoReaction(now = performance.now()) {
  const t = (now - reactAt) / 1000;
  if (t < 0 || t > REACT) return 0;
  return Math.min(1, t / .25) * Math.min(1, (REACT - t) / 1.1);
}

/** Polígono de cada pájaro según su estado: posado o aleteando en el aire. */
export function birdShapes(now = performance.now()) {
  return spots.map((b, i) => {
    const t = (now - (hits.get(i) ?? -Infinity)) / 1000;
    const { x } = b;
    if (t < 0 || t > STARTLE) return [[x - 17, b.y - 5], [x, b.y], [x + 11, b.y - 10], [x, b.y + 6]];
    const y = b.y - Math.sin(Math.PI * t / STARTLE) * 16;
    const up = Math.floor(t * 14) % 2 === 0; // alas arriba y abajo
    const w = up ? -13 : 5;
    return [[x - 16, y + w], [x - 4, y - 1], [x, y - 4], [x + 4, y - 1], [x + 15, y + w - 2], [x + 4, y + 4], [x, y + 7], [x - 4, y + 4]];
  });
}

/** ¿Hay algo moviéndose? (para repintar con movimiento reducido, donde no hay bucle). */
export function birdsBusy(now = performance.now()) {
  if (mergoReaction(now) > 0) return true;
  for (const at of hits.values()) if ((now - at) / 1000 < STARTLE) return true;
  return false;
}
