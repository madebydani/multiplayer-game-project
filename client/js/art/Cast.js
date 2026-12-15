import { SKINS, costume, classicHead } from './Classic.js';
// El mismo dibujo sirve para retratos, señuelos y jugadores de ambos equipos.
export const cast = {
  forest: [
    ['Vega · guía', 'brim'], ['Bruno · rescate', 'helmet'], ['Yara · guarda', 'cap'],
    ['Lúa · escalada', 'bun'], ['Gael · rastreo', 'beanie'], ['Sol · refugio', 'hood']
  ],
  school: [
    ['Leo · equipo azul', 'cap'], ['Nora · laboratorio', 'goggles'], ['Dani · radio', 'phones'],
    ['Maia · atletismo', 'ponytail'], ['Álex · teatro', 'beret'], ['Iris · dibujo', 'pencil']
  ],
  // Ciudad derrumbada: oficios de la calle preparados para el apocalipsis
  city: [
    ['Rita · paramédica', 'cap'], ['Teo · repartidor', 'beanie'], ['Iker · bombero', 'firehelm'],
    ['Noa · skater', 'hood'], ['Ciro · obrero', 'hardhat'], ['Lía · radioaficionada', 'phones']
  ]
};

const ink = '#10141f';
const cream = '#fff1c5';
const skin = ['#d98d63','#ffcb92','#a56146','#f7a476','#c5835c','#8e5039'];
const hair = ['#242237','#8a3624','#171827','#482537','#ead7ab','#241722'];
const coats = ['#28628b','#b24b20','#336445','#a3314f','#5b417a','#b37e20'];
// ciudad: verde sanitario, chaqueta de reparto, ignífugo, sudadera, chaleco y vaquera
const cityCoats = ['#2f6b4a','#c0562a','#4a3e2a','#4b3a6e','#d8c23a','#2b5a86'];

/** Colores de manga, codera y mano del personaje (para dibujar sus brazos aparte, como en el podio). */
export function actorLook(theme, index, monster) {
  const accent = window.HuntedShared.C.COLORS[index];
  if (monster) return { coat: '#322537', trim: '#e54c39', skin: '#a08887', ink, claw: cream };
  return { coat: theme === 'city' ? cityCoats[index] : coats[index], trim: accent, skin: skin[index], ink };
}

export function paintActor(ctx, theme, index, monster, angle, phase, stride, headOnly = false, wood = null, hideArms = false, extra = null) {
  const accent = window.HuntedShared.C.COLORS[index];
  const hat = theme === '67' ? SKINS[index].style : cast[theme][index][1];
  const forward = Math.cos(angle), south = Math.sin(angle);
  const swing = Math.sin(phase) * stride;
  const sway = Math.sin(phase - .45) * stride;
  const bob = Math.cos(phase * 2) * stride * 1.7 + Math.sin(phase) * (1 - stride) * 1.3;
  const classic = !monster && theme === '67' ? SKINS[index] : null;
  const coat = monster ? '#322537' : classic?.jacket ?? (theme === 'city' ? cityCoats[index] : coats[index]);
  const trim = monster ? '#e54c39' : accent;
  ctx.clearRect(0, 0, 128, 128);
  ctx.save();
  ctx.translate(64, 64);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  function shape(fill, points, edge = 0) {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.lineWidth = edge;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
  }
  function oval(fill, x, y, w, h, edge = 0) {
    ctx.beginPath();
    ctx.ellipse(x,y,w,h,0,0,Math.PI*2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = edge;
      ctx.stroke();
    }
  }
  function line(color, width, ...points) {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // Proyección oblicua. Los pies y las manos opuestas avanzan juntos.
  function point(side, step, height) {
    return [side * south + step * forward, height + (step * south - side * forward) * .54];
  }
  const sides = forward > 0 ? [1,-1] : [-1,1];
  for (const side of sides) {
    const lift = Math.max(0, side * Math.cos(phase)) * stride;
    const foot = point(side * 10, side * swing * 20, 38 - lift * 9);
    const knee = point(side * 10, side * swing * 10 + lift * 7, 26 - lift * 7);
    line(ink, 15, point(side * 8, 0, 10), knee, foot);
    line('#394055', 9, point(side * 8, 0, 10), knee, foot);
    line(ink, 14, foot, [foot[0]+forward*6,foot[1]+south*4]);
    line(monster ? '#927479' : accent, 3, [foot[0]-3,foot[1]-3], [foot[0]+3,foot[1]-3]);
  }
  const lean = wood ? (monster ? 15 : 9)*wood.strike - 6*wood.pull : 0;
  const leanX = forward*(stride*4 + lean);
  const leanY = bob + south*lean*.54 + (wood ? 4*wood.pull : 0);
  ctx.translate(leanX,leanY);
  function arm(side) {
    const reach = -side * sway;
    const shoulder = point(side * 17, 0, -6);
    const power = wood && monster && side !== wood.side ? .36 : 1;
    const pull = (wood?.pull ?? 0)*power, strike = (wood?.strike ?? 0)*power;
    const elbow = point(side*(24 + pull*10 - strike*6),reach*11 - pull*11 + strike*13,6-pull*12);
    const hand = point(side*(monster ? 32 : 23) - side*strike*13,
      reach*21 + 7 - pull*24 + strike*(monster ? 39 : 27),
      (monster ? 24 : 15) - reach*10 - pull*36 - strike*15);
    line(ink, 16, shoulder, elbow, hand);
    line(coat, 10, shoulder, elbow, hand);
    oval(trim,...elbow,6,5);
    oval(monster ? '#a08887' : (classic?.skin ?? skin[index]),...hand,6,6,3);
    if (monster) {
      for (let i=-1;i<=1;i++) line(cream,2,[hand[0]+i*3,hand[1]+3],[hand[0]+i*5+forward*(4+strike*9),hand[1]+12+south*strike*6]);
    }
  }
  if (!monster && theme === 'school' && index === 3) {
    const trail = -forward * 15 - 17;
    line(ink,15,[-9,-33],[trail,-23],[trail+3+sway*6,1]);
    line('#ae5634',10,[-9,-33],[trail,-23],[trail+3+sway*6,1]);
  }
  // true oculta ambos brazos, +1 o -1 solo el que sujeta la copa.
  if (hideArms !== true && hideArms !== sides[0]) arm(sides[0]);
  const width = 17 + Math.abs(south)*4;
  // Farolillo colgado del cinturón (lado izquierdo). Se balancea al andar y,
  // cuando ese costado da la espalda a la cámara, queda detrás del cuerpo.
  let lanternAt = null;
  const lanternSide = -1;
  const hasLantern = !monster && theme !== '67' && !headOnly;
  function lantern() {
    // pegado a la cadera, a la altura del cinturón y por debajo del brazo
    const [bx, by] = point(lanternSide * (width - 3), 0, 12);
    const lx = bx + sway * 1.2, ly = by + 5;
    lanternAt = { x: lx + leanX, y: ly + leanY };
    const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, 11);
    halo.addColorStop(0, '#ffd98a55');
    halo.addColorStop(1, '#ffd98a00');
    ctx.fillStyle = halo;
    ctx.fillRect(lx - 16, ly - 16, 32, 32);
    line(ink, 3.4, [bx, by], [lx, ly - 7]);
    line('#8a7a66', 1.6, [bx, by], [lx, ly - 7]);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.scale(0.8, 0.8);
    ctx.translate(-lx, -ly);
    ctx.beginPath();
    ctx.arc(lx, ly - 8, 2.4, 0, Math.PI * 2);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    shape('#2c2a2e', [[lx - 5, ly - 6], [lx + 5, ly - 6], [lx + 4, ly - 3], [lx - 4, ly - 3]], 2);
    shape('#ffcf6a', [[lx - 4.5, ly - 3], [lx + 4.5, ly - 3], [lx + 4.5, ly + 6], [lx - 4.5, ly + 6]], 2);
    oval('#fff3c8', lx, ly + 1.4, 2.2, 3);
    line('#b06a2a', 1.2, [lx, ly - 3], [lx, ly + 6]);
    shape('#2c2a2e', [[lx - 5, ly + 6], [lx + 5, ly + 6], [lx + 3, ly + 9], [lx - 3, ly + 9]], 2);
    ctx.restore();
  }
  if (hasLantern && sides[0] === lanternSide) lantern(); // lado oculto: detrás del cuerpo
  if (monster) {
    const tail = -forward * 12 * stride + sway * 5;
    shape('#241c2a',[[-22,-15],[22,-15],[30+tail,31],[15+tail,22],[10+tail,41],
      [tail,31],[-14+tail,42],[-17+tail,24],[-30+tail,32]],4);
    shape('#61303e',[[-20,-5],[6,9],[tail-12,31]],0);
  }
  shape(coat,[[-width,-12],[width,-12],[width+1,19],[0,24],[-width-1,19]],4);
  if (!monster && theme === 'city' && (index === 0 || index === 2 || index === 4)) {
    // bandas reflectantes (paramédica, bombero y chaleco del obrero)
    const band = index === 4 ? '#3a3f44' : index === 2 ? '#e8e070' : '#d9e2d0';
    line(ink,6,[-width+1,1],[width-1,1]);
    line(band,3.4,[-width+1,1],[width-1,1]);
    if (index !== 0) { line(ink,6,[-width+1,11],[width-1,11]); line(band,3.4,[-width+1,11],[width-1,11]); }
  }
  if (classic) line(trim,3,[-width+3,18],[0,21],[width-3,18]);
  else line(trim,5,[-width+3,15],[0,18],[width-3,15]);
  if (hasLantern && sides[0] !== lanternSide) lantern(); // lado visible: sobre el abrigo, bajo el brazo
  if (south >= 0) {
    const zip = forward * 13;
    line(ink,3,[zip,-3],[zip,15]);
    if (theme === 'school' && !monster) {
      shape(cream,[[zip-9,-6],[zip+8,-6],[zip,8]]);
      line(ink,4,[zip,-3],[zip,9]);
    }
  }
  if (classic) costume(classic,ctx,forward,south,{line,oval,shape});
  if (!monster && !classic && theme === 'city' && index === 1 && south < .8) {
    // mochila cúbica de reparto
    const x = -forward * 15;
    shape('#2aa39a',[[x-17,-14],[x+17,-14],[x+17,20],[x-17,20]],3);
    line('#7fe0d0',2,[x-14,-11],[x+14,-11]);
    oval(cream,x,3,6,6,2);
    line(ink,2,[x-3,3],[x+3,3]);
  } else if (!monster && !classic && south < .6) {
    const x = -forward * 16;
    ctx.fillStyle = theme === 'school' ? '#293458' : theme === 'city' ? '#2b2f33' : '#513429';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x-13,-8,26,29,6);
    ctx.fill();
    ctx.stroke();
    line(accent,5,[x-9,3],[x+9,3]);
    if (theme === 'forest') line('#99a585',8,[x-14,-7],[x+14,-7]);
  }
  if (!monster && theme === 'school' && index === 1) {
    shape('#e2e8de',[[-18,-9],[-6,0],[-3,21],[-19,24]],2);
    shape('#e2e8de',[[18,-9],[6,0],[3,21],[19,24]],2);
  }
  if (!monster && theme === 'forest' && index === 1) {
    line(cream,5,[-14,10],[14,10]);
    line(cream,5,[0,3],[0,17]);
  }
  if (hideArms !== true && hideArms !== sides[1]) arm(sides[1]);
  if (!monster && theme === 'forest' && index === 3) {
    for (const radius of [10,6]) oval('#da962f',-16,13,radius,radius+4,2);
    oval(ink,-16,13,4,8);
  }
  if (!monster && theme === 'school' && index === 3 && south >= 0) {
    shape(cream,[[-10,1],[9,1],[9,17],[-10,17]],2);
    line(ink,3,[-5,5],[4,5],[-1,14]);
  }
  if (headOnly) ctx.clearRect(-96, -96, 192, 192);
  // Cuello y cabeza se desplazan con un pequeño desfase respecto al tronco.
  ctx.translate(forward * 4 + swing * 1.4,-19 + south * 5 + bob * .4);
  if (!classic) {
    line(ink,13,[-15,15],[0,18],[15,15]);
    line(trim,8,[-15,15],[0,18],[15,15]);
  }
  // Recompensa de las Crónicas (solo estética): la bufanda carmesí de Aldren al cuello,
  // con una punta que cuelga por el lado contrario a la cara y ondea al andar.
  if (extra?.scarf && !monster && !classic) {
    line(ink,15,[-16,13],[0,19],[16,13]);
    line('#b3202e',10,[-16,13],[0,19],[16,13]);
    line('#e3493f',2.4,[-13,12],[0,17],[9,14]);
    const side = forward > .2 ? -1 : forward < -.2 ? 1 : (south < 0 ? -1 : 1);
    const tail = side * 10, wave = sway * 3;
    line(ink,10,[tail,17],[tail + side * 3 + wave,28],[tail + side * 2 + wave * 1.6,38]);
    line('#b3202e',6,[tail,17],[tail + side * 3 + wave,28],[tail + side * 2 + wave * 1.6,38]);
    line('#8a1822',2,[tail + side * 2 + wave * 1.6 - 3,38],[tail + side * 2 + wave * 1.6 + 3,38]);
  }
  const face = forward * (south < 0 ? 18 : 12);
  const rear = south < -.32;
  if (monster) {
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      line(ink,8,[13,-11],[29,-24],[35,-37]);
      line('#bfa68b',4,[13,-11],[29,-24],[35,-37]);
      line(cream,3,[24,-21],[22,-35],[26,-40]);
      line(cream,3,[30,-26],[42,-29]);
      ctx.restore();
    }
    shape('#423145',[[-27,9],[-21,-17],[-6,-28],[12,-24],[24,-12],[28,14],[0,22]],4);
    if (rear) {
      shape('#271e32',[[-19,1],[0,-19],[19,1],[3,16]]);
      if (Math.abs(forward) > .3) {
        const edge = Math.sign(forward);
        shape(cream,[[edge*20,-11],[edge*30,-6],[edge*22,9]]);
      }
    } else {
      ctx.translate(face,3);
      ctx.scale(.62 + south * .38,1);
      shape('#ebd6b1',[[-17,-10],[0,-14],[17,-10],[14,5],[6,10],[4,21],[-5,21],[-8,10],[-15,6]],3);
      for (const side of [-1,1]) {
        if (side * forward > .84) continue;
        oval(ink,side*9,0,6,7);
        oval('#ff3923',side*9,1,2.7,3.8);
      }
      shape(ink,[[-3,14],[0,8],[3,14]]);
    }
  } else if (classic) {
    classicHead(classic,ctx,forward,rear,{line,oval,shape});
  } else {
    if (hat === 'bun') oval(hair[index],-forward*14,-22,13,11,4);
    oval(hat === 'hood' ? coat : hair[index],0,-3,24,24,4);
    if (rear) {
      if (Math.abs(forward) > .3) oval(skin[index],Math.sign(forward)*21,4,5,8,2);
      line('#ffffff26',3,[-13,-4],[-5,4],[6,7]);
    } else {
      oval(skin[index],face,3,18-Math.abs(forward)*5,16,3);
      for (const side of [-1,1]) {
        if (side * forward > .84) continue;
        const x = face + side*8 + forward*4;
        oval(ink,x,4,2.6,4.4);
        line(ink,2.5,[x-side*3,0],[x+side*3,-2]);
      }
      if (hat === 'goggles') {
        line(ink,12,[face-13,3],[face+13,3]);
        line('#97d6da',5,[face-11,2],[face-4,2]);
        line('#97d6da',5,[face+4,2],[face+11,2]);
      }
      if (hat === 'scarf') line(accent,9,[face-12,11],[face+12,11]);
      if (theme === 'city' && index === 3) {
        // pañuelo sobre la boca contra el polvo
        shape(accent,[[face-13,7],[face+13,7],[face+9,17],[face,21],[face-9,17]],2);
        line(ink,1.4,[face-4,12],[face+4,12]);
      }
      if (theme === 'city' && index === 5) {
        // máscara antigás con dos filtros
        oval('#2a3236',face,11,11,8,2);
        for (const side of [-1,1]) oval('#4f6d78',face+side*8,14,4.5,4.5,2);
        oval('#97d6da',face,6,7,3,1.5);
      }
    }
    if (hat === 'ponytail') {
      line('#fcdbc3',7,[-20,-7],[0,-10],[20,-7]);
      line(accent,3,[-20,-7],[0,-10],[20,-7]);
    } else if (hat === 'pencil') {
      line('#efa845',5,[18,5],[25,-18]);
      line(cream,3,[25,-18],[26,-23]);
      line(accent,5,[-19,-8],[0,-13],[17,-10]);
    } else if (hat === 'hood') {
      line(accent,6,[-19,7],[-18,-9],[0,-20],[19,-8],[20,6]);
    } else if (hat === 'phones') {
      // Los auriculares siguen la orientación: las almohadillas van a los lados de la cabeza (perpendiculares a la
      // mirada) y la diadema las une por encima; la del lado lejano queda oculta tras la cabeza.
      const ears = [-1,1].map((side) => ({ x: -south*side*20, y: forward*side*8 + 1, far: forward*side < -.35 }));
      const near = ears.filter((e) => !e.far);
      if (near.length === 2) line(accent,5,[-21,-5],[-14,-19],[0,-23],[15,-18],[21,-4]);
      else {
        const e = near[0];
        line(accent,5,[e.x,e.y-5],[e.x*.5,-15],[0,-20],[-e.x*.5,-15],[-e.x*.8,-8]);
      }
      for (const e of near) oval(accent,e.x,e.y,7,10,3);
    } else if (hat === 'bun') {
      line(accent,5,[-21,-5],[-14,-19],[0,-23],[15,-18],[21,-4]);
    } else {
      if (hat === 'firehelm' || hat === 'hardhat') oval(ink,0,-8,30,9,3); // ala ancha del casco
      oval(hat === 'helmet' ? '#ffe4a0' : hat === 'firehelm' ? '#b8332b' : hat === 'hardhat' ? '#f2c230' : coat,hat === 'beret' ? -6 : 0,-16,24,12,3);
      if (hat === 'firehelm') { line('#e8e070',4,[-20,-14],[20,-14]); if (!rear) oval('#e8c36a',face,-15,6,5,2); }
      if (hat === 'hardhat') line('#fff0a0',3,[-8,-26],[8,-26]);
      if (hat === 'brim') oval(coat,0,-10,33,8,3);
      if (hat === 'cap') oval(accent,forward*16,-10+south*4,19,5,2);
      if (hat === 'beanie') oval(accent,0,-29,7,7,2);
      line(accent,5,[-17,-12],[0,-10],[17,-12]);
      if (hat === 'helmet' && !rear) oval(cream,face,-12,6,6,3);
      if (hat === 'scarf') {
        oval(cream,0,-23,21,11,3);
        oval(cream,-16,-20,11,9,2);
        oval(cream,16,-20,11,9,2);
      }
      if (hat === 'beret') line(cream,4,[-16,-25],[-20,-32]);
      if (hat === 'cap' && theme === 'school') {
        line(cream,3,[-5,-21],[4,-21],[4,-16],[-5,-16]);
      }
    }
  }
  ctx.restore();
  return lanternAt;
}

const portraits = new Map();
export function portrait(theme,index) {
  const key = theme + index;
  if (!portraits.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1.38,0,0,1.38,-24,0);
    paintActor(ctx,theme,index,false,Math.PI/2,0,0);
    portraits.set(key,canvas.toDataURL());
  }
  return portraits.get(key);
}

