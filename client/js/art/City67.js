// Acabados de la ciudad derrumbada en HUNTED 67. Mismo trazado que en Normal;
// aquí solo cambian los materiales (atlas V10, como el bosque y el instituto de 67)
// y los acentos de su identidad: luna macabra, ácido, rosa y ciruela, y el 67.
import { patina } from './School67.js';
import { box, canvas, fade, glow } from './NightArt.js';

export const ODD = { acid: '#dbff52', pink: '#ff4e97', plum: '#8f59ba', night: '#180e2d', bone: '#fff6db' };

/** Pieza del atlas clásico que sustituye a una pieza pintada de la ciudad. */
export function oddCityProp(p) {
  switch (p.kind) {
    case 'debris': return 'rubble' + ((p.v || 0) % 3);
    case 'crate': return 'crate';
    case 'barrier': return 'barricade';
    case 'fountain': return 'fountain';
    case 'desk': return 'desk' + ((p.v || 0) % 3);
    case 'tent': return 'tent';
    default: return null;
  }
}

/** Calzada, aceras y solares con el desgaste de los atlas de suelos de 67. */
export function oddCitySurfaces(scene, base) {
  const m = scene.game.registry.get('materials');
  if (!m?.school || !m?.village) return base;
  const mix = (under, over, alpha, size) => {
    const c = canvas(size);
    box(c, c.createPattern(under, 'repeat'), 0, 0, size, size);
    c.globalAlpha = alpha;
    box(c, c.createPattern(over, 'repeat'), 0, 0, size, size);
    return c.canvas;
  };
  return {
    asphalt: mix(base.asphalt, m.school[1], 0.52, 512),
    walk: mix(base.walk, m.school[0], 0.45, 256),
    lot: m.village[1],
    pad: mix(base.pad, m.village[0], 0.4, 256),
  };
}

/** Hierba y tierra del bosque de 67 (atlas), si están cargadas. */
export function oddGround(scene) {
  return scene.game.registry.get('materials')?.forest || null;
}

/** Rótulos de los locales en 67: neón ácido y rosa. */
export const ODD_SIGNS = {
  market: { text: 'SÚPER 67', color: ODD.acid, bg: '#1f0f2e' },
  pharmacy: { text: 'FARMACIA 67', color: ODD.acid, bg: '#16102a', cross: true },
  police: { text: 'POLICÍA 67', color: ODD.pink, bg: '#1c0e2c' },
  cafe: { text: 'BAR SEIS SIETE', color: ODD.pink, bg: '#21102a' },
};

/** Ventana encendida en 67: ácido o rosa en vez de ámbar. */
export function oddWindow(r) {
  return r() < 0.5 ? ODD.acid : ODD.pink;
}

/** Pátina de piedra V10 y luz de luna ciruela sobre una textura entera. */
export function oddFinish(scene, c, w, h) {
  patina(scene, c, w, h);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  box(c, fade(c, 0, 0, w, h, '#8f59ba22', '#18082a00', '#dbff5210'), 0, 0, w, h);
  c.restore();
}

/** Pintada «67» con espray (calles, persianas, contenedores). */
export function oddTag(c, x, y, a, size = 22) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.globalAlpha = 0.62;
  c.font = `900 ${size}px Georgia, serif`;
  c.textAlign = 'center';
  c.fillStyle = ODD.night;
  c.fillText('67', 1.5, 1.5);
  c.fillStyle = Math.abs(a) < 0.15 ? ODD.pink : ODD.acid;
  c.fillText('67', 0, 0);
  c.restore();
}

/** Luna macabra pintada con espray en el santuario, con sus dos ojos abiertos. */
export function oddMoon(c, x, y) {
  c.save();
  c.translate(x, y);
  c.globalAlpha = 0.55;
  glow(c, 0, 0, 96, '#dbff5233');
  c.strokeStyle = ODD.acid;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, 0, 84, 0.2, Math.PI * 2 - 0.2);
  c.stroke();
  c.strokeStyle = ODD.pink;
  c.lineWidth = 3;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(s * 34, -38, 12, 6, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}
