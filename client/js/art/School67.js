// Acabados del instituto de HUNTED 67. El mismo atlas que las casas del
// bosque de 67, sin tocar las texturas compartidas con otras partidas.
import { box, canvas, fade, glow, turn } from './NightArt.js';

export const oddIndoor = { sch_paper: 'paper', sch_chair: 'chair', sch_board: 'board' };

export function oddFurniture(p) {
  switch (p.kind) {
    case 'desk': return 'desk' + (p.v || 0);
    case 'tdesk': return 'tdesk';
    case 'pile': return 'rubble' + ((p.v || 0) % 3);
    case 'ritual': return 'desk' + (p.v % 3);
    case 'fountain': return 'fountain';
  }
}

function source(scene, key) {
  if (scene.textures.exists(key)) return scene.textures.get(key).getSourceImage();
}

// El pavimento comparte el desgaste del atlas de suelos. La pista conserva
// las marcas, grietas, charcos y sombras que corresponden a su geometría.
export function oddSurfaces(scene, base) {
  const materials = scene.game.registry.get('materials');
  if (!materials?.school) return base;
  const asphalt = canvas(512);
  box(asphalt, asphalt.createPattern(base.asphalt, 'repeat'), 0, 0, 512, 512);
  asphalt.globalAlpha = .52;
  asphalt.drawImage(materials.school[1], 0, 0);
  return { asphalt: asphalt.canvas, concrete: materials.school[0] };
}

export function oddFloor(scene, c, room) {
  const { x, y, w, h, type } = room;
  const stone = scene.game.registry.get('materials')?.school;
  const wood = ['classroom', 'gym', 'library'].includes(type);
  const surface = wood ? source(scene, 'floor') : stone?.[type === 'corridor' ? 1 : 0];
  if (!surface) return;
  c.save();
  c.globalAlpha = type === 'gym' ? .36 : .78;
  box(c, c.createPattern(surface, 'repeat'), x, y, w, h);
  c.globalAlpha = 1;
  box(c, fade(c, x, y, x, y + h, '#04112399', '#17374a11', '#0a0a23aa'), x, y, w, h);
  if (type === 'library') {
    // Tejido granate gastado sobre las tablas. La cenefa se dibuja a escala
    // de la sala para no estirar el pequeño tapiz de las casas del bosque.
    c.translate(x + 25, y + 22);
    const rw = w - 50, rh = h - 44;
    box(c, '#211322ae', 1, 3, rw, rh);
    box(c, '#772e37aa', 0, 0, rw, rh);
    c.strokeStyle = '#d7a56488';
    for (const inset of [3, 11, 14]) c.strokeRect(inset, inset, rw - 2 * inset, rh - 2 * inset);
    for (let u = 9; u < rw - 6; u += 10) {
      for (const v of [7, rh - 7]) {
        c.save();
        c.translate(u, v);
        c.rotate(Math.PI / 4);
        box(c, '#b69256ac', -1.7, -1.7, 3.4, 3.4);
        c.restore();
      }
    }
    for (let v = 1; v < rh; v += 2) {
      box(c, '#0f0b212e', 0, v, rw, .8);
      for (const u of [0, rw]) box(c, '#cfb58877', u, v, (u ? 1 : -1) * (2 + v % 5), .7);
    }
  }
  c.restore();
}

// El aulario es mucho más largo que una casa. Se unen tres cuerpos en vez
// de estirar las tejas y las buhardillas a lo largo de toda la fachada.
export function oddRoof(scene, c, type, w, h) {
  const key = type === 'aulario' ? 'houseroof1' : type === 'canteen' ? 'cabin0' : 'houseroof0';
  const image = source(scene, key);
  if (!image) return false;
  const n = type === 'aulario' ? 3 : 1;
  box(c, '#08121e', 4, 4, w - 8, h - 8, 8);
  c.save();
  c.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) {
    const x = i * w / n, width = w / n;
    c.save();
    if (n === 3 && i === 0) {
      c.translate(width, 0);
      c.scale(-1, 1);
    }
    // Los laterales tienen la chimenea hacia fuera. La entrada central
    // se distingue por su tejado de teja y la espadaña sobre el vestíbulo.
    const tile = n === 3 && i === 1 ? source(scene, 'houseroof0') : null;
    c.drawImage(tile || image, x - 5, -4, width + 10, h + 8);
    c.restore();
    if (i) {
      box(c, fade(c, x - 20, 0, x + 20, 0, '#00061900', '#00081bd9', '#00061900'), x - 20, 2, 40, h - 4);
      box(c, '#657d86', x - 2, 4, 3, h - 8);
    }
    if (type === 'aulario') {
      if (i !== 1) glow(c, x + width / 2, h * .29, 86, '#58cfff44');
    }
  }
  c.restore();
  return true;
}

// Para la chapa del gimnasio y las piezas sin equivalente en el atlas
// se conserva su silueta y se les aplica el desgaste de los materiales V10.
export function patina(scene, c, w, h) {
  const stone = scene.game.registry.get('materials')?.village?.[0];
  if (!stone) return;
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = .34;
  box(c, c.createPattern(stone, 'repeat'), 0, 0, w, h);
  c.globalAlpha = 1;
  box(c, fade(c, 0, 0, 0, h, '#a7eaff14', '#16263400', '#000b2755'), 0, 0, w, h);
  c.restore();
}

// Garabato de tiza en el anillo del tótem. Deja libre el centro interactivo.
export function chalk67(c, x, y) {
  c.save();
  c.translate(x, y);
  c.rotate(-.16);
  c.strokeStyle = '#bbe5dcbd';
  c.lineCap = 'round';
  c.lineWidth = 2;
  for (const r of [69, 76]) {
    c.beginPath();
    c.arc(0, 0, r, .12, turn - .15);
    c.stroke();
  }
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-29, -26);
  c.quadraticCurveTo(-55, -12, -55, 9);
  c.ellipse(-42, 9, 13, 14, 0, Math.PI, Math.PI * 3);
  c.moveTo(29, -21);
  c.lineTo(55, -21);
  c.lineTo(34, 24);
  c.stroke();
  c.restore();
}
