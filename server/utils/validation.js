/**
 * Validación de datos que llegan desde los clientes.
 * Nunca confiamos en lo que manda el navegador: todo se limpia aquí.
 */
const C = require('../../shared/constants');

/** Limpia un nombre de jugador: sin caracteres de control, longitud limitada. */
function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, C.NAME_MAX);
  return name.length >= 1 ? name : null;
}

/** Normaliza un código de sala (mayúsculas, solo caracteres válidos). */
function cleanCode(raw) {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (code.length !== C.CODE_LENGTH) return null;
  for (const ch of code) if (!C.CODE_ALPHABET.includes(ch)) return null;
  return code;
}

/** Input de movimiento: [seq, dx, dy]. Devuelve null si no es válido. */
function cleanInput(raw) {
  if (!Array.isArray(raw) || raw.length < 3) return null;
  const seq = raw[0];
  let dx = raw[1];
  let dy = raw[2];
  if (!Number.isInteger(seq) || seq < 0 || seq > 1e9) return null;
  if (typeof dx !== 'number' || typeof dy !== 'number' || !Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len > 1) {
    dx /= len;
    dy /= len;
  }
  return { seq, dx, dy };
}

function cleanSlot(raw, allowed) {
  return allowed.includes(raw) ? raw : null;
}

module.exports = { cleanName, cleanCode, cleanInput, cleanSlot };
