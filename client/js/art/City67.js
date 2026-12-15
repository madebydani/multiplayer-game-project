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
    case 'firebarrel': return 'brazier';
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


// =====================================================================
// Edificios del 67 con los materiales realistas de sus atlas (V10): tejados
// de teja y pizarra, ladrillo y sillería, baldosas y madera, como el bosque
// y el instituto de 67. El ácido, el rosa y el 67 quedan como acentos.
// =====================================================================

function img(scene, key) {
  const raw = scene.game.registry.get('materials')?.roofs?.[key === 'cabin1' ? 'houseroof0' : key];
  if (raw) return raw;
  return scene.textures.exists(key) ? scene.textures.get(key).getSourceImage() : null;
}
function patternOf(c, image, scale = 1) {
  const p = c.createPattern(image, 'repeat');
  if (scale !== 1 && p.setTransform) p.setTransform(new DOMMatrix().scale(scale));
  return p;
}
function quadPath(c, pts) {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
}

/**
 * Tejado del atlas repartido en tramos (como el aulario de 67) para no
 * deformar las tejas en las plantas alargadas.
 */
function atlasRoof(c, image, x, y, w, h, flipAll) {
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  const n = Math.max(1, Math.round(long / (short * 1.33)));
  const horiz = w >= h;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) {
    const sx = horiz ? x + (i * w) / n : x;
    const sy = horiz ? y : y + (i * h) / n;
    const sw = horiz ? w / n : w;
    const sh = horiz ? h : h / n;
    c.save();
    c.translate(sx + sw / 2, sy + sh / 2);
    if ((i % 2 === 1) !== !!flipAll) c.scale(-1, 1);
    if (!horiz) c.rotate(Math.PI/2);
    const tw = horiz ? sw : sh, th = horiz ? sh : sw;
    c.drawImage(image, -tw / 2 - 5, -th / 2 - 4, tw + 10, th + 8);
    c.restore();
    if (i) {
      // limahoya entre tramos
      const g = horiz ? c.createLinearGradient(sx - 16, 0, sx + 16, 0) : c.createLinearGradient(0, sy - 16, 0, sy + 16);
      g.addColorStop(0, '#00061900');
      g.addColorStop(0.5, '#00081bd0');
      g.addColorStop(1, '#00061900');
      c.fillStyle = g;
      if (horiz) c.fillRect(sx - 16, y, 32, h);
      else c.fillRect(x, sy - 16, w, 32);
    }
  }
  c.restore();
}

/** Cubierta plana de piedra con cajas, barriles y una claraboya del atlas. */
function flatRoof(scene, c, r, x, y, w, h) {
  const m = scene.game.registry.get('materials');
  c.fillStyle = m?.village ? patternOf(c, m.village[1], 0.5) : '#2a3036';
  c.fillRect(x, y, w, h);
  c.fillStyle = '#05091a66';
  c.fillRect(x, y, w, h);
  const wall = img(scene, 'wall');
  if (wall) {
    c.save();
    c.lineWidth = 7;
    c.strokeStyle = patternOf(c, wall, 0.4);
    c.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
    c.restore();
  }
  const crate = img(scene, 'crate');
  const barrel = img(scene, 'barrel');
  const n = Math.max(2, Math.floor((w * h) / 20000));
  for (let k = 0; k < n; k++) {
    const ax = x + 16 + r() * (w - 60);
    const ay = y + 16 + r() * (h - 60);
    const it = k % 2 ? barrel : crate;
    if (!it) continue;
    const size = k % 2 ? 26 : 34;
    c.save();
    c.shadowColor = '#000000aa';
    c.shadowBlur = 6;
    c.shadowOffsetX = 4;
    c.shadowOffsetY = 5;
    c.drawImage(it, ax, ay, size, size * (it.height / it.width));
    c.restore();
  }
  // claraboya rota con la luna reflejada
  const sx = x + w * 0.55;
  const sy = y + h * 0.3;
  c.fillStyle = '#0b1622';
  c.fillRect(sx, sy, 40, 26);
  c.strokeStyle = '#8c8a80';
  c.lineWidth = 3;
  c.strokeRect(sx, sy, 40, 26);
  c.strokeStyle = '#9fd6e877';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(sx + 6, sy + 6);
  c.lineTo(sx + 18, sy + 18);
  c.stroke();
}

/** Ventana realista: marco de piedra, cristal con reflejo, alguna encendida o tapiada. */
function realWindow(scene, c, r, x, y, w, h) {
  const roll = r();
  c.fillStyle = '#9a958a';
  c.fillRect(x - 2, y - 2, w + 4, h + 4);
  c.fillStyle = '#5c5a54';
  c.fillRect(x - 2, y + h, w + 4, 2.5); // alféizar en sombra
  if (roll < 0.16 && img(scene, 'floor')) {
    // tapiada con tablones
    c.fillStyle = patternOf(c, img(scene, 'floor'), 0.18);
    c.fillRect(x, y, w, h);
    c.strokeStyle = '#2a1a12';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y + h * 0.3);
    c.lineTo(x + w, y + h * 0.36);
    c.moveTo(x, y + h * 0.72);
    c.lineTo(x + w, y + h * 0.66);
    c.stroke();
    return;
  }
  const g = c.createLinearGradient(x, y, x + w, y + h);
  const lit = roll < 0.22;
  const neon = roll < 0.18 + 0.025 && roll >= 0.16;
  if (lit) {
    const warm = neon ? (r() < 0.5 ? ODD.acid : ODD.pink) : '#ffc46a';
    g.addColorStop(0, warm);
    g.addColorStop(1, neon ? warm + '99' : '#a8622a');
  } else {
    g.addColorStop(0, '#1d3a4d');
    g.addColorStop(1, '#070e16');
  }
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  if (lit) glow(c, x + w / 2, y + h / 2, w * 1.6, (neon ? ODD.acid : '#ffb45a') + '33');
  else {
    c.strokeStyle = '#a8e0ee55';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x + 1, y + h * 0.7);
    c.lineTo(x + w * 0.6, y + 1);
    c.stroke();
  }
  c.fillStyle = '#4a463e';
  c.fillRect(x + w / 2 - 0.6, y, 1.2, h);
}

/**
 * Torre del 67 con materiales del atlas: fachada de ladrillo, sillería o
 * azulejo, ventanas con marco de piedra, bajos con puestos de mercado y
 * tablones, y tejado de teja o pizarra (o cubierta plana de piedra).
 */
export function oddTowerReal(scene, c, p, x0, top, s, r) {
  const { w, h, lift, v } = p;
  const m = scene.game.registry.get('materials');
  const yTop = top + h;
  const yBot = top + lift + h;
  const facadeImg = v === 3 ? img(scene, 'wall') : v === 1 ? m?.school?.[1] : img(scene, 'brickwall');
  const facadeFill = (cc) => (facadeImg ? patternOf(cc, facadeImg, v === 3 ? 0.55 : v === 1 ? 0.3 : 1) : '#5a3a34');
  // cara lateral cuando se inclina
  if (s) {
    const bx = s > 0 ? x0 : x0 + w;
    quadPath(c, [bx + s, top, bx + s, top + h, bx, yBot, bx, top + lift]);
    c.fillStyle = facadeFill(c);
    c.fill();
    c.fillStyle = '#000a1c99';
    c.fill();
  }
  // fachada sur
  const quad = [x0 + s, yTop, x0 + s + w, yTop, x0 + w, yBot, x0, yBot];
  c.save();
  quadPath(c, quad);
  c.clip();
  c.fillStyle = facadeFill(c);
  c.fillRect(x0 - Math.abs(s), yTop, w + 2 * Math.abs(s), lift);
  c.fillStyle = fade(c, 0, yTop, 0, yBot, '#a7c4ff1a', '#00000044', '#000000a0');
  c.fillRect(x0 - Math.abs(s), yTop, w + 2 * Math.abs(s), lift);
  c.fillStyle = fade(c, x0, 0, x0 + w, 0, '#b8d0ff22', '#00000000', '#00051855');
  c.fillRect(x0 - Math.abs(s), yTop, w + 2 * Math.abs(s), lift);
  const floorH = 22;
  const floors = Math.max(1, Math.floor((lift - 30) / floorH));
  const at = (u, k) => [x0 + s * (1 - k) + u * w, yTop + k * lift];
  for (let f = 0; f < floors; f++) {
    const k = (5 + f * floorH) / lift;
    const [lx, ly] = at(0, k);
    // imposta de piedra entre plantas
    c.fillStyle = '#8a857a';
    c.fillRect(lx, ly - 4, w, 2.5);
    c.fillStyle = '#00000066';
    c.fillRect(lx, ly - 1.5, w, 1.5);
    const cols = Math.max(1, Math.floor((w - 16) / 22));
    const gap = (w - 16) / cols;
    for (let q = 0; q < cols; q++) {
      const [wx, wy] = at((8 + q * gap + 4) / w, k);
      realWindow(scene, c, r, wx, wy, gap - 10, floorH - 10);
    }
  }
  // bajos: puestos de mercado del atlas, puertas tapiadas y alguna pintada del 67
  const gy = yBot - 32;
  c.fillStyle = '#100c0c';
  c.fillRect(x0, gy - 2, w, 3);
  const stall = img(scene, 'stall' + (v % 2));
  const wood = img(scene, 'floor');
  for (let x = x0 + 6; x < x0 + w - 40; x += 52) {
    const roll = r();
    if (roll < 0.35 && stall) c.drawImage(stall, x, gy + 1, 44, 30);
    else if (wood) {
      c.fillStyle = patternOf(c, wood, 0.2);
      c.fillRect(x + 4, gy + 4, 36, 26);
      c.strokeStyle = '#1a100c';
      c.lineWidth = 1.5;
      c.strokeRect(x + 4, gy + 4, 36, 26);
      if (roll > 0.72) oddTag(c, x + 22, gy + 24, (r() - 0.5) * 0.4, 14);
    }
  }
  // hiedra que trepa desde la acera
  for (let k = 0; k < w / 60; k++) {
    let vx = x0 + r() * w;
    let vy = yBot;
    const len = 20 + r() * lift * 0.7;
    for (let q = 0; q < len; q += 5) {
      vx += (r() - 0.5) * 4;
      vy -= 5;
      c.fillStyle = r() < 0.5 ? '#3d6b34' : '#26472a';
      c.beginPath();
      c.ellipse(vx, vy, 3.2, 2, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.fillStyle = fade(c, 0, yTop, 0, yTop + 14, '#000000aa', '#00000000');
  c.fillRect(x0 - Math.abs(s), yTop, w + 2 * Math.abs(s), 14);
  c.restore();
  c.strokeStyle = '#05060a';
  c.lineWidth = 2;
  quadPath(c, quad);
  c.stroke();
  // tejado
  const X = x0 + s;
  c.fillStyle = '#05070c';
  c.fillRect(X - 2, top - 2, w + 4, h + 4);
  const roofImg = v === 1 ? null : img(scene, v === 0 ? 'houseroof1' : v === 2 ? 'houseroof0' : 'cabin1');
  if (roofImg) atlasRoof(c, roofImg, X, top, w, h, (p.x + p.y) % 2);
  else flatRoof(scene, c, r, X, top, w, h);
  // luz de luna sobre el alero norte y sombra al sur
  c.fillStyle = fade(c, 0, top, 0, top + h, '#c8dcff18', '#00000000', '#00000055');
  c.fillRect(X, top, w, h);
}

/** Suelo de los locales del 67 con las baldosas y la madera del atlas. */
export function oddShopFloorReal(scene, c, room) {
  const m = scene.game.registry.get('materials');
  const { x, y, w, h, type } = room;
  const surface = type === 'cafe' ? img(scene, 'floor') : type === 'police' ? m?.school?.[1] : m?.school?.[0];
  if (!surface) return false;
  c.fillStyle = patternOf(c, surface, type === 'cafe' ? 0.5 : 0.45);
  c.fillRect(x, y, w, h);
  c.fillStyle = fade(c, x, y, x, y + h, '#04112366', '#17374a11', '#0a0a23aa');
  c.fillRect(x, y, w, h);
  return true;
}

/** Cubierta de un local del 67: tejado del atlas y su rótulo de neón del 67. */
export function oddShopRoofReal(scene, c, w, h, r, hs) {
  const key = { market: 'cabin1', pharmacy: 'houseroof1', police: 'houseroof1', cafe: 'cabin0' }[hs.type];
  const roofImg = img(scene, key);
  c.fillStyle = '#05070c';
  c.fillRect(3, 3, w - 6, h - 6);
  if (roofImg) atlasRoof(c, roofImg, 5, 5, w - 10, h - 32, hs.left);
  // marquesina de piedra con el rótulo de neón
  const wall = img(scene, 'wall');
  c.fillStyle = wall ? patternOf(c, wall, 0.4) : '#6a665c';
  c.fillRect(8, h - 30, w - 16, 24);
  c.fillStyle = '#0a0a12dd';
  c.fillRect(14, h - 27, w - 28, 18);
  const s = ODD_SIGNS[hs.type];
  c.font = '800 12px Arial';
  c.textAlign = 'center';
  const letters = s.text.split('');
  const step = Math.min(14, (w - 60) / letters.length);
  const x0 = w / 2 - (step * (letters.length - 1)) / 2;
  letters.forEach((ch, i) => {
    const dead = r() < 0.15;
    c.fillStyle = dead ? '#2a2a2a' : s.color;
    c.shadowColor = s.color;
    c.shadowBlur = dead ? 0 : 7;
    c.fillText(ch, x0 + i * step, h - 13.5);
    c.shadowBlur = 0;
  });
  if (s.cross) {
    for (const cx of [26, w - 26]) {
      glow(c, cx, h - 18, 14, s.color + '55');
      c.fillStyle = s.color;
      c.fillRect(cx - 2.5, h - 25, 5, 14);
      c.fillRect(cx - 7, h - 20.5, 14, 5);
    }
  }
}

/** Pared de los locales del 67: ladrillo del atlas con remate de piedra. */
export function oddWallReal(scene, c, len) {
  const brick = img(scene, 'brickwall');
  c.fillStyle = '#05060a';
  c.fillRect(0, 0, len, 16);
  c.fillStyle = brick ? patternOf(c, brick, 0.9) : '#6a3a30';
  c.fillRect(1, 2, len - 2, 12);
  c.fillStyle = '#9a958a';
  c.fillRect(1, 2, len - 2, 2);
  c.fillStyle = '#00000055';
  c.fillRect(1, 11, len - 2, 3);
}
