// Acabados del instituto de HUNTED 67. El mismo atlas que las casas del
// bosque de 67, sin tocar las texturas compartidas con otras partidas.
import { box, canvas, dot, fade, glow, path, turn } from './NightArt.js';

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

// Dos alas de dos faldones y una crujía transversal sobre el vestíbulo.
// La teja original mide 407 × 271. Evitar ampliarla a los 564 px de fondo.
export function oddRoof(scene, c, hs, w, h) {
  const {type} = hs;
  const sheets = scene.game.registry.get('materials')?.roofs;
  const roof = key => sheets?.[key] || source(scene,key);
  const clay = roof('houseroof0'), slate = roof('houseroof1');
  const main = type === 'canteen' ? roof('cabin0') : type === 'library' ? slate : clay;
  if (!main || (type === 'aulario' && !slate)) return false;
  c.save();
  c.imageSmoothingQuality = 'high';
  box(c,'#10131c',4,4,w-8,h-8,6);
  function bay(tile,x,y,b,d,flip=false) {
    c.save();
    c.translate(x+(flip ? b : 0),y);
    if (flip) c.scale(-1,1);
    c.drawImage(tile,0,0,b,d);
    box(c,fade(c,0,0,0,d,'#a7eaff14','#16263400','#000b2740'),4,5,b-8,d-10);
    c.restore();
  }
  if (type !== 'aulario') {
    bay(main,0,0,w,h);
  } else {
    const center = Math.round(h*.68), wing = (w-center)/2;
    for (const right of [false,true]) {
      const x = right ? w-wing-6 : 0;
      bay(slate,x,0,wing+6,h/2+3,!right);
      bay(clay,x,h/2-3,wing+6,h/2+3,!right);
      box(c,fade(c,0,h/2-7,0,h/2+7,'#00061900','#000818cc','#00061900'),x,h/2-7,wing+6,14);
      glow(c,x+wing/2,h*.138,54,'#77caff48');
    }
    const edge = (w-center)/2;
    box(c,fade(c,edge-18,0,edge+center+18,0,'#00061900','#040a16','#040a16','#00061900'),edge-18,5,center+36,h-10);
    c.save();
    c.translate(edge+center,0);
    c.rotate(Math.PI/2);
    bay(slate,0,0,h,center,true);
    c.restore();
    for (const x of [edge,edge+center]) {
      box(c,fade(c,x-10,0,x+10,0,'#02071300','#020713cc','#02071300'),x-10,5,20,h-10);
      box(c,fade(c,x-3,0,x+3,0,'#20222b','#83949b','#232632'),x-3,5,6,h-10);
      for (let y=21;y<h-10;y+=56) box(c,'#312a2b',x-4,y,8,3);
    }
    // Reloj de latón en la cumbrera y placa alineada con la puerta sur.
    c.save();
    c.translate(w/2,h/2);
    dot(c,'#080914b0',5,9,38);
    dot(c,fade(c,-30,-24,24,30,'#f1cd90','#62452e','#baa17c','#282024'),0,0,35);
    dot(c,'#15222b',0,0,31);
    dot(c,fade(c,0,-29,0,28,'#736451','#f6e1b8','#b19373'),0,0,28);
    for(let i=0;i<60;i++) {
      box(c,'#352926',-.7,-26,1.4,i%5===0?5:1.6);
      c.rotate(turn/60);
    }
    path(c,'#211d20',[-11,-10,0,0,6,-20],2.7);
    dot(c,'#916438',0,0,3);
    c.restore();
    const door=hs.doors.find(d=>d.y+d.h===hs.y+hs.h && d.w>d.h);
    const x=door ? door.x+door.w/2-hs.x+10 : w/2;
    box(c,'#040912bf',x-93,h-52,190,46,5);
    box(c,fade(c,0,h-50,0,h-12,'#e1c299','#43362f','#ae8051'),x-92,h-52,184,39,4);
    box(c,fade(c,0,h-50,0,h-14,'#384a55','#15212a','#11141b'),x-89,h-49,178,33,3);
    for (const side of [-1,1]) dot(c,'#bb9666',x+side*81,h-33,2);
    c.fillStyle='#f0dbaf';
    c.textAlign='center';
    c.font='bold 17px Georgia, serif';
    c.fillText('INSTITUTO 67',x,h-27);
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
