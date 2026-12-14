// Ojos del monstruo de la portada: cada uno se cierra al pulsarlo (en el menú
// principal) y, cuando están cerrados los dos, se pasa a HUNTED 67.
const CLOSE_MS = 240;
const eyes = { '-1': { closed: false, since: 0 }, 1: { closed: false, since: 0 } };

/** 1 = abierto, casi 0 = cerrado (animado durante CLOSE_MS). */
export function eyeOpenness(side, now = performance.now()) {
  const e = eyes[side];
  return e.closed ? Math.max(.02, 1 - (now - e.since) / CLOSE_MS) : 1;
}

/** Cierra un ojo. Devuelve false si ya estaba cerrado. */
export function closeMenuEye(side) {
  const e = eyes[side];
  if (e.closed) return false;
  e.closed = true;
  e.since = performance.now();
  return true;
}

export const menuEyesClosed = () => eyes[-1].closed && eyes[1].closed;

export function resetMenuEyes() {
  for (const e of Object.values(eyes)) e.closed = false;
}
