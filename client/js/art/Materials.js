/**
 * Atlas de la V10. Las dimensiones visuales se desacoplan de la geometría
 * de cada objeto. El atlas solo sustituye las texturas que se hayan cargado.
 */
import { canvas, box, fade, seed, path, glow } from './NightArt.js';

const files = ['trees', 'ground', 'props10', 'interiors', 'floors', 'relics', 'ashes'];
export function preloadMaterials(scene) {
  files.forEach(name => scene.load.image('sheet_' + name, 'assets/ultra/' + name + '.png'));
}

// Ventanas del atlas en píxeles. La última pareja fija la resolución de muestreo.
const regions = {
  ashes: [
    ['deadcanopy0', 0, 0, 627, 627, 200, 200],
    ['deadcanopy1', 627, 0, 627, 627, 200, 200],
    ['rubble1', 0, 627, 627, 627, 128, 128],
    ['rubble2', 627, 627, 627, 627, 128, 128],
  ],

  relics: [
    ['hollowlog', 1, 84, 414, 214, 190, 70],
    ['log', 419, 109, 414, 181, 168, 60],
    ['barricade', 836, 108, 418, 189, 180, 48],
    ['barrel', 19, 385, 378, 405, 86, 86],
    ['haystack', 416, 371, 415, 427, 150, 150],
    ['cart', 832, 425, 422, 344, 172, 92],
    ['bell', 4, 791, 410, 441, 48, 48],
    ['totem', 414, 803, 420, 400, 48, 48],
    ['brazier', 837, 791, 417, 429, 84, 84],
  ],
  trees: [
    ['canopy0', 0, 0, 418, 418, 180, 180],
    ['canopy1', 418, 0, 418, 418, 180, 180],
    ['canopy2', 836, 0, 418, 418, 180, 180],
    ['canopy3', 0, 418, 418, 418, 180, 180],
    ['bush0', 418, 418, 418, 418, 140, 140],
    ['bush1', 836, 418, 418, 418, 140, 140],
    ['bush2', 0, 836, 418, 418, 140, 140],
    ['rock0', 418, 836, 418, 418, 128, 128],
    ['rock1', 836, 836, 418, 418, 128, 128],
    ['rock2', 418, 836, 418, 418, 128, 128],
  ],
  props10: [
    ['houseroof0', 10, 76, 407, 271, 520, 390],
    ['houseroof1', 427, 66, 399, 284, 520, 390],
    ['cabin0', 836, 69, 412, 282, 300, 225],
    ['cabin1', 10, 76, 407, 271, 300, 225],
    ['cabin2', 836, 69, 412, 282, 300, 225],
    ['fountain', 10, 416, 398, 404, 224, 224],
    ['campfire', 423, 419, 400, 399, 120, 120],
    ['well', 834, 418, 416, 400, 144, 144],
    ['rubble0', 4, 828, 410, 410, 125, 125],
    ['rubble1', 4, 828, 410, 410, 125, 125],
    ['rubble2', 4, 828, 410, 410, 125, 125],
    ['crate', 432, 837, 383, 388, 96, 96],
    ['tent', 834, 837, 416, 390, 142, 142],
  ],
  interiors: [
    ['desk0', 6, 96, 405, 237, 110, 65],
    ['desk1', 425, 93, 404, 240, 110, 65],
    ['desk2', 425, 93, 404, 240, 110, 65],
    ['tdesk', 839, 62, 407, 294, 160, 75],
    ['locker', 5, 440, 406, 372, 112, 82],
    ['chair', 470, 430, 317, 387, 22, 22],
    ['paper', 837, 441, 412, 375, 22, 20],
    ['chest', 4, 914, 409, 282, 44, 32],
    ['arcon', 4, 914, 409, 282, 120, 78],
    ['stall0', 421, 836, 414, 411, 168, 96],
    ['stall1', 837, 836, 415, 411, 168, 96],
    ['furn_table', 839, 62, 407, 294, 180, 80],
    ['furn_desk', 839, 62, 407, 294, 160, 75],
  ],
};

const tints = {
  deadcanopy0: '#0c234728', deadcanopy1: '#0b1c3884', canopy0: '#055d785f', canopy1: '#00746354', canopy2: '#1b5b9744',
  canopy3: '#703b4845', bush0: '#03485445', bush1: '#0958564f', bush2: '#115c7150',
  rock2: '#12353b45', desk2: '#52222952', cabin2: '#0752434a',
  rubble1: '#1920304d', rubble2: '#44202637',
};

function paintProp(scene, sheet, [key, x, y, sw, sh, w, h]) {
  if (scene.textures.exists(key)) return;
  const c = canvas(w, h);
  c.imageSmoothingQuality = 'high';
  if (key === 'rock2' || key === 'cabin2' || key === 'desk2') {
    c.translate(w, 0);
    c.scale(-1, 1);
  }
  c.drawImage(sheet, x, y, sw, sh, 0, 0, w, h);
  if (/^(canopy|bush|rock)/.test(key)) {
    // Degradado de un par de píxeles para separar las puntas contiguas.
    c.globalCompositeOperation = 'destination-in';
    const g = c.createRadialGradient(w/2,h/2,w*.46,w/2,h/2,w*.517);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, '#ffffff00');
    box(c, g, 0, 0, w, h);
  }
  c.globalCompositeOperation = 'source-atop';
  if (tints[key]) box(c, tints[key], 0, 0, w, h);
  box(c, fade(c, 0, 0, 0, h, '#a7eaff14', '#16263400', '#000b273d'), 0, 0, w, h);
  c.globalCompositeOperation = 'source-over';
  scene.textures.addCanvas(key, c.canvas);

  if (/^(canopy|bush|rock|deadcanopy|hollowlog|log|barrel|barricade|haystack|cart|bell|totem|brazier|rubble|desk|tdesk|crate|stall|tent|well|fountain|arcon)/.test(key)) {
    const s = canvas(96);
    s.drawImage(c.canvas, 0, 0, 96, 96);
    s.globalCompositeOperation = 'source-in';
    box(s, '#020819', 0, 0, 96, 96);
    scene.textures.addCanvas('cast_' + key, s.canvas);
  }
}

// Las dos mitades se reflejan para que coincidan los bordes de la textura.
function surface(source, cell, side, tint, glaze) {
  const x = (cell % 2) * 627, y = (cell >> 1) * 627;
  const c = canvas(side);
  c.imageSmoothingQuality = 'high';
  const size = side / 2;
  for (const dx of [1, -1]) for (const dy of [1, -1]) {
    c.save();
    c.translate(size, size);
    c.scale(dx, dy);
    c.drawImage(source, x + 3, y + 3, 621, 621, 0, 0, size, size);
    c.restore();
  }
  c.globalCompositeOperation = 'multiply';
  box(c, tint, 0, 0, side, side);
  c.globalCompositeOperation = 'screen';
  box(c, glaze, 0, 0, side, side);
  return c.canvas;
}


// Ladrillo erosionado con una segunda hilada y canto de mortero.
function masonry(scene) {
  if(scene.textures.exists('brickwall'))return;
  const r=seed(9093), c=canvas(256,16);
  box(c,'#211d26',0,0,256,16);
  for(let j=0;j<2;j++)for(let i=-1;i<17;i++) {
    const x=i*16+(j?8:0), y=j*6;
    const g=fade(c,x,y,x+2,y+5.7,'#b77d63',j?'#7b5043':'#855341','#412831');
    box(c,g,x,y,15.3,5.7,1);
    box(c,'rgba(16,18,30,'+(r()*.62)+')',x,y,15.3,5.7,1);
    if(j)box(c,fade(c,0,12,0,16,'#482529','#151522'),x,12,15.4,4);
    if(r()<.7)path(c,'#1c1a298f',[x+4,y,x+8,y+2,x+7,y+3,x+12,y+5],.8);
  }
  for(let i=0;i<1100;i++)box(c,i%3?'#1a13294a':'#ffe1a854',r()*256,r()*15,r()*2+.3,r()+.2);
  for(let i=0;i<15;i++)glow(c,r()*256,r()*14,r()*12+3,'#060d18a1');
  scene.textures.addCanvas('brickwall',c.canvas);
}

export function prepareMaterials(scene) {
  masonry(scene);
  const textures = scene.textures;
  const fields = {};
  for (const [name, entries] of Object.entries(regions)) {
    if (!textures.exists('sheet_' + name)) continue;
    const sheet = textures.get('sheet_' + name).getSourceImage();
    for (const entry of entries) {
      paintProp(scene, sheet, entry);
      // Conservar los tres originales sin reescalado para cubiertas grandes.
      if (name === 'props10' && ['houseroof0','houseroof1','cabin0'].includes(entry[0])) {
        const [key,x,y,w,h] = entry;
        const tile = canvas(w,h);
        tile.drawImage(sheet,x,y,w,h,0,0,w,h);
        (fields.roofs ||= {})[key] = tile.canvas;
      }
    }
  }
  if (textures.exists('sheet_ground')) {
    const sheet = textures.get('sheet_ground').getSourceImage();
    fields.forest = [
      surface(sheet, 0, 768, '#79ccda', '#002537'),
      surface(sheet, 1, 768, '#e3e7ed', '#0d1924'),
    ];
    fields.village = [
      surface(sheet, 3, 768, '#ded5ed', '#090d21'),
      surface(sheet, 2, 768, '#c7dcff', '#111226'),
    ];
  }
  if (textures.exists('sheet_floors')) {
    const sheet = textures.get('sheet_floors').getSourceImage();
    fields.school = [
      surface(sheet, 0, 512, '#aec5d8', '#061125'),
      surface(sheet, 1, 512, '#98cce0', '#051b2e'),
    ];
    for (const [name, frame, light] of [['floor', 2, '#fff1de'], ['floor_burnt', 3, '#d7e4ff'], ['floor_school', 0, '#b3cde4']]) {
      if (!textures.exists(name)) textures.addCanvas(name, surface(sheet, frame, 512, light, '#090d1e'));
    }
  }
  scene.game.registry.set('materials', fields);
  // El juego mantiene en memoria las piezas, ya no necesita los atlas.
  files.forEach(name => {
    if (textures.exists('sheet_' + name)) textures.remove('sheet_' + name);
  });
}
