import { bindEyes, reaction } from '../ui/Secret67.js';
import { sharedOddPoster } from './OddPoster.js';
import { coils, holdBoard, ruptureCover } from './Rupture67.js';
import { lobbyEntrance, drawLobbyCut } from './LobbyEntrance.js';

// La sala comparte la paleta y los pinos de la portada. Las manos se anclan
// a los bordes reales del panel para conservar el agarre al cambiar de tamaño.
export function prepareLobby(canvas, panel, {pine, polygon, random, black, red, breath}) {
  const box = canvas.getBoundingClientRect();
  // Los offsets conservan la posición final del marco durante el deslizamiento.
  const w = box.width, h = box.height;
  if (!w || !h) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2, 3200 / Math.max(w,h), Math.sqrt(3500000/(w*h)));
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width/w, canvas.height/h);
  const x = panel.offsetLeft, y = panel.offsetTop;
  const pw = panel.offsetWidth, ph = panel.offsetHeight;
  const portrait = pw > w * .85;
  const unit = h/1000;
  const scale = portrait ? Math.min(y/590, w/950) : Math.min(unit, x/650);
  const cx = portrait ? w*.5 : x - scale*268;
  const cy = portrait ? y - scale*213 : h*.40;
  const bone = '#dbcfac', shade = '#837f6a', ink = '#0c1110';
  // Solo se construyen las capas y los trazados al abrir o redimensionar la sala.
  function snapshot() {
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    layer.getContext('2d').drawImage(canvas,0,0);
    ctx.clearRect(0,0,w,h);
    return layer;
  }
  const paths = new Map();
  function path(color,d) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    ctx.fillStyle = color;
    ctx.fill(paths.get(d));
  }
  function rect(color, left, top, width, height) {
    ctx.fillStyle = color;
    ctx.fillRect(left,top,width,height);
  }
  rect('#394741',0,0,w,h);
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.arc(cx - (portrait ? 0 : 146)*scale,cy-66*scale,395*scale,0,Math.PI*2);
  ctx.fill();
  for(let i=0;i<130;i++){
    const a=random()*w,b=random()*h*.62;
    polygon('#282f2a40',[[a,b],[a+random()*260*unit,b-2*unit],[a+35*unit,b+random()*5*unit]]);
  }
  const forest = [];
  const horizon = portrait ? y*1.25 : h;
  for (const [layer,color] of ['#303a33','#222e2b','#192320',black].entries()) {
    for(let i=0;i<w+50;i+=(10+random()*26)*horizon/1000) {
      const base = horizon*(.8+layer*.095+.045*Math.sin(i/horizon*9+layer));
      const height = horizon*(.12+random()*.32+Math.min(.26,Math.abs(i-cx)/w*.5));
      pine(i,base,height,color);
      rect(color,i-horizon*.035,base-height*.1,horizon*.071,h);
    }
    if (layer !== 1) forest.push(snapshot());
  }
  let headLift = 0;
  function drawHunter(time, move) {
    headLift = 5 * breath(Math.max(0, time - .14));
    for(const [a,b] of [[-410,-79],[-360,-47],[-389,-18],[-465,-57]]) {
      const bx=cx+a*scale, by=cy+b*scale;
      polygon(black,[[bx-19*scale,by-9*scale],[bx,by],[bx+15*scale,by-13*scale],[bx,by+7*scale]]);
    }

    ctx.save();
    ctx.translate(move?.x ?? cx, move?.y ?? cy);
    ctx.scale(move?.scale ?? scale, move?.scale ?? scale);
    if (move) ctx.rotate(move.lean);
    // El hombro sube y se abre un poco, con el manto anclado por debajo del panel.
    const chest = breath(time);
    ctx.save();
    ctx.translate(0, 760);
    ctx.scale(1 + .007 * chest, 1 + .012 * chest);
    ctx.translate(0, -760);
    if (portrait) {
      path(ink,'M48 132L178 84 268 134 234 124 355 233 100 238Z');
      path('#303a33','M113 131L178 84 268 134 219 115 251 158 174 104Z');
    }
    path(ink,'M-156 -80L-286 12 -425 194 -362 173 -612 463 -515 433 -827 1050 435 1400 321 287 120 90Z');
    path('#303a33','M-110 -57L-267 36 -393 168 -295 118 -443 312 -306 199 -178 170 -272 129 -164 96 -53 132 -127 43Z');
    path(shade,'M-122 -60L-297 23 -429 194 -316 123 -368 144 -271 42Z');
    path(bone,'M-294 23L-429 194 -391 162 -341 92Z');
    path('#303a33','M-270 209L-439 313 -543 456 -471 394 -510 489 -339 317 -392 338Z');
    path('#1e2824','M-176 166L-233 256 -186 238 -315 484 -227 390 -278 536 -34 232Z');
    ctx.restore();
    // El antebrazo y las garras permanecen apoyados en la tabla.
    if (!move || move.reach < .22) {
      ctx.save();
      if (move) ctx.globalAlpha = 1 - move.reach/.22;
      path('#101615','M-402 806L-175 440 151 272 241 212 267 278 277 784Z');
      path('#29332c','M-430 775L-193 438 52 326 -91 436 -36 417 -205 578 -164 496Z');
      path('#59604e','M-335 638L-193 438 86 305 -21 380 -7 355 -173 459Z');
      path('#303a33','M-94 719L52 483 19 501 151 351 221 313 71 552 101 485Z');
      ctx.restore();
    }
    ctx.translate(0, -headLift);
    path(ink,'M-189 5L-134 -122 -38 -168 84 -133 151 -43 138 70 197 183 69 162 -23 201 -126 129Z');
    path('#232d28','M-192 7L-134 -122 -38 -168 84 -133 -41 -140 -116 -89Z');
    path('#222c27','M-153 33L-39 119 35 158 -66 139Z');
    // Astas desiguales, con las puntas recortadas contra el sol.
    path(ink,'M-79 -68L-237 -129 -341 -202 -381 -311 -360 -252 -332 -236 -347 -377 -312 -293 -293 -347 -300 -233 -248 -184 -275 -287 -227 -232 -207 -150 -84 -105Z');
    path(ink,'M-166 -86L-356 -134 -482 -143 -562 -238 -489 -182 -427 -180 -499 -242 -515 -337 -470 -252 -380 -194 -415 -282 -350 -211 -327 -176 -179 -137Z');
    path('#29332c','M-493 -230L-472 -219 -435 -188 -476 -210 -458 -192 -488 -206Z');
    path(ink,'M29 -112L104 -224 108 -325 127 -277 162 -409 163 -292 209 -334 243 -407 235 -317 161 -236 139 -186 218 -232 263 -297 249 -212 160 -143 71 -68Z');
    path(ink,'M119 -197L54 -265 7 -368 61 -300 37 -406 83 -293 122 -247Z');
    path('#303a33','M45 -334L76 -293 97 -251 70 -279Z');
    // Máscara tallada. El hocico apunta hacia el borde que sujeta.
    ctx.rotate(angle + (move?.turn ?? 0));
    path(bone,'M-110 -27L-8 -86 104 -58 101 21 62 68 45 169 6 163 -29 84 -96 54Z');
    path('#b5ad8f','M-8 -86L104 -58 101 21 62 68 45 169 33 168 17 26Z');
    path('#f0e2bd','M-110 -27L-8 -86 17 26 -20 -53Z');
    path(shade,'M102 -32L101 21 62 68 45 169 51 58 86 18Z');
    path(shade,'M-96 54L-30 70 -14 42 5 103 -23 82Z');
    path(ink,'M-91 -12L-17 19 -28 48 -68 36ZM33 2L87 -43 71 13 40 33ZM9 124L13 73 24 126ZM33 125L30 71 43 112Z');
    ctx.restore();
  }

  const edge = Math.max(2,unit*5);
  function drawBoard(panelX) {
    ctx.save();
    ctx.translate(panelX, 0);
    rect(red,x-edge*1.6,y+edge*1.5,pw+edge*3,ph);
    rect('#101615',x,y,pw,ph);
    ctx.strokeStyle=bone;
    ctx.lineWidth=edge;
    ctx.strokeRect(x,y,pw,ph);
    ctx.restore();
  }

  // La muñeca queda detrás del marco. Las falanges lo cruzan por delante.
  function grip(left,top,size,turn,time,phase,flip=1,reach=0) {
    ctx.save();
    ctx.translate(left,top);
    ctx.rotate(turn);
    ctx.scale(size*flip,size);
    path(ink,'M-162 -3L-108 -46 -54 -53 2 -45 30 -55 98 -34 142 6 116 11 31 1 -66 5 -103 25 -120 9Z');
    path('#41483b','M-158 -5L-102 -40 -56 -46 -91 -27 -64 -24 -123 -14Z');
    for (const [dx,dy,k] of [[80,9,.72],[27,-3,.98],[-31,-8,1.08],[-86,2,.92]]) {
      ctx.save();
      // Los nudillos se mantienen en el canto. Los dedos se cierran uno tras otro.
      const wave = time * 1.65 + phase + dx * .009;
      const flex = time === null ? 0 : (.5 + .5*Math.sin(wave)) ** 3;
      ctx.translate(dx*(1 + .26*reach),dy - 3*flex);
      ctx.rotate(.075*flex + dx*.004*reach);
      ctx.scale(k,k*(1 - .09*flex));
      path('#070b0a','M-51 -6L-7 -45 38 -34 55 5 45 41 13 62 20 24 6 2Z');
      path('#273029','M-44 -9L-6 -44 35 -32 48 4 25 -17 -7 -28Z');
      path(shade,'M-47 -9L-7 -45 35 -34 48 -3 25 -26 -7 -35Z');
      path(bone,'M-47 -9L-7 -45 19 -39 -6 -37Z');
      ctx.rotate(-.16*flex);
      path('#9e977b','M-8 -13L19 0 32 22 25 43 5 65 15 28Z');
      path(bone,'M-8 -13L11 7 22 29 5 65 15 28Z');
      ctx.restore();
    }
    ctx.restore();
  }
  const pad = getComputedStyle(panel);
  const topSize = Math.min(y/60,parseFloat(pad.paddingTop)/70,pw/(portrait ? 700 : 410));
  const sideSize = Math.min(scale*1.27,parseFloat(pad.paddingLeft)/70);
  for(let i=0;i<Math.min(80000,w*h*.032);i++){
    ctx.fillStyle=random()>.5?'#efe3bb17':'#080e0c29';
    const a=random()*w, b=random()*h;
    if (a>x && a<x+pw && b>y && b<y+ph && i%4) continue;
    ctx.fillRect(a,b,(1+random()*2)*unit,(1+random()*2)*unit);
  }
  const foreground = snapshot();
  const screen = canvas.closest('.screen');
  const angle = -.30;
  const eyes = [[-50,20,-1],[61,-2,1]];
  bindEyes((clientX,clientY) => {
    if (panel.classList.contains('lobby-arriving')) return 0;
    const bounds = canvas.getBoundingClientRect();
    const dx = clientX-bounds.left-cx, dy = clientY-bounds.top-cy + headLift*scale;
    const px = dx*Math.cos(angle)+dy*Math.sin(angle);
    const py = dy*Math.cos(angle)-dx*Math.sin(angle);
    let best = Math.max(19,scale*39), side = 0;
    for (const [ex,ey,id] of eyes) {
      const dist = Math.hypot(px-ex*scale,py-ey*scale);
      if (dist < best) { best = dist; side = id; }
    }
    return side;
  });

  let odd;
  function drawOdd(time, move) {
    odd ||= sharedOddPoster();
    const rupture=move?.entry.odd;
    if (rupture && !move.board) {
      ruptureCover(ctx,move,odd,box);
      coils(ctx,move.elapsed,w,h);
      return;
    }
    const size = portrait ? y*1.52 : Math.max(h,x*.92);
    const left = portrait ? (w-size*1.4)/2 : x*.50-size*.70;
    rect('#351952',0,0,w,h);
    ctx.save();
    if (move && !rupture) {
      ctx.translate(move.x,move.y);
      ctx.scale(move.scale/scale,move.scale/scale);
      ctx.translate(-cx,-cy);
    }
    ctx.translate(left,0);
    ctx.scale(size/1000,size/1000);
    odd(ctx,time,-left*1000/size,(w-left)*1000/size);
    ctx.restore();
    if (!move || move.board) {
      const boardX = x + (move?.panelX ?? 0);
      rect('#ff4e97',boardX-edge*1.6,y+edge*1.5,pw+edge*3,ph);
      rect('#180e2d',boardX,y,pw,ph);
      ctx.strokeStyle='#dbff52';
      ctx.lineWidth=edge;
      ctx.strokeRect(boardX,y,pw,ph);
      holdBoard(ctx,time,boardX,y,pw,ph,left,size,portrait,move?.elapsed ?? 1500);
    }
    if (rupture) coils(ctx,move.elapsed,w,h);
    else if (move) drawLobbyCut(ctx, move, w, h, black, red);
  }
  return function draw(time, animate, aperture) {
    const move = lobbyEntrance(animate, box, cx, cy, scale, portrait);
    if (screen.classList.contains('odd')) {
      drawOdd(animate ? time : 0, move);
      return;
    }
    odd = null;
    ctx.drawImage(forest[0],0,0,w,h);
    for(let i=1;i<forest.length;i++) {
      const wind = animate ? Math.sin(time*(.82+.11*i)+.75*i)*(.009+.004*i) : 0;
      // El margen evita que al inclinarse aparezca un corte en los extremos.
      const margin = horizon*.018;
      ctx.save();
      ctx.transform(1,0,-wind,1,wind*horizon,0);
      ctx.drawImage(forest[i],-margin,0,w+2*margin,h);
      ctx.restore();
    }
    const size = move?.scale ?? scale;
    const t = animate ? time : null;
    drawHunter(move ? 0 : (t ?? 0), move);
    ctx.save();
    ctx.translate(move?.x ?? cx,(move?.y ?? cy) - headLift*size);
    ctx.scale(size,size);
    if (move) ctx.rotate(move.lean + move.turn);
    ctx.rotate(angle);
    const {side,amount,stare} = reaction();
    for (const [ex,center,id] of eyes) {
      if (stare) {
        ctx.fillStyle=red;
        ctx.beginPath();
        ctx.arc(ex,center,16,0,Math.PI*2);
        ctx.fill();
        ctx.fillStyle=ink;
        ctx.beginPath();
        ctx.arc(ex-id*3,center,8,0,Math.PI*2);
        ctx.fill();
        rect('#fff6de',ex-5,center-5,5,5);
        continue;
      }
      const open = aperture * (1 - (side === id ? .99 : .32)*amount);
      const eye = id < 0 ? 'M-66 7L-32 21 -45 31Z' : 'M47 6L74 -20 62 8Z';
      ctx.save();
      ctx.translate(0,center*(1-open));
      ctx.scale(1,open);
      path(red,eye);
      ctx.restore();
    }
    ctx.restore();
    const slide = move?.panelX ?? 0;
    const reach = move?.reach ?? 0;
    const hands = [
      { x: x + pw*(portrait ? .78 : .45) + slide, y: y - 86*scale*reach, size: topSize, turn: -.32*reach, flip: 1 },
      portrait
        ? { x: x + pw*.22 + slide, y: y - 64*scale*reach, size: topSize, turn: .39*reach, flip: -1 }
        : { x: x + slide - 145*scale*reach, y: y + ph*.64 + 56*scale*reach, size: sideSize, turn: -Math.PI/2 - .46*reach, flip: 1 },
    ];
    if (move?.board && move.handOpacity > 0 && reach > 0) {
      hands.forEach((hand,i) => {
        // La mano se recoge hacia el hombro al soltar, mientras el panel sigue su recorrido.
        const shoulderX = move.x + (i ? -100 : 102)*size;
        const shoulderY = move.y + (i ? 216 : 152)*size;
        hand.x += (move.x + (i ? -136 : 214)*size - hand.x)*reach;
        hand.y += (move.y + (i ? 253 : 142)*size - hand.y)*reach;
        const wristX = hand.x - Math.cos(hand.turn)*100*hand.size*hand.flip;
        const wristY = hand.y - Math.sin(hand.turn)*100*hand.size*hand.flip;
        const dx = wristX-shoulderX, dy = wristY-shoulderY;
        const length = Math.hypot(dx,dy) || 1;
        const nx = -dy/length, ny = dx/length;
        const fold = (i ? 1 : -1)*Math.min(83*size,length*.34);
        const elbowX = shoulderX + dx*.42 + nx*fold;
        const elbowY = shoulderY + dy*.42 + ny*fold;
        const cuff = hand.size*31;
        const sleeve = size*49;
        ctx.save();
        ctx.globalAlpha = Math.min(1,reach/.22)*move.handOpacity;
        ctx.beginPath();
        ctx.moveTo(shoulderX + nx*sleeve,shoulderY + ny*sleeve);
        ctx.quadraticCurveTo(elbowX + nx*sleeve,elbowY + ny*sleeve,wristX + nx*cuff,wristY + ny*cuff);
        ctx.lineTo(wristX - nx*cuff,wristY - ny*cuff);
        ctx.quadraticCurveTo(elbowX - nx*sleeve*.5,elbowY - ny*sleeve*.5,shoulderX - nx*sleeve,shoulderY - ny*sleeve);
        ctx.fillStyle = '#141d19';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(shoulderX + nx*sleeve*.49,shoulderY + ny*sleeve*.49);
        ctx.quadraticCurveTo(elbowX + nx*sleeve*.6,elbowY + ny*sleeve*.6,wristX,wristY);
        ctx.quadraticCurveTo(elbowX + nx*sleeve*.28,elbowY + ny*sleeve*.28,shoulderX,shoulderY);
        ctx.fillStyle = '#323d34';
        ctx.fill();
        ctx.restore();
      });
    }
    if (!move || move.board) drawBoard(slide);
    ctx.drawImage(foreground,0,0,w,h);
    if (!move || (move.board && move.handOpacity > 0)) {
      ctx.save();
      if (move) ctx.globalAlpha = move.handOpacity;
      hands.forEach((hand,i) => grip(hand.x,hand.y,hand.size,hand.turn,move ? null : t,i*2.4,hand.flip,reach));
      ctx.restore();
    }
    if (move && move.impact > 0 && move.impact < 1) {
      // Trazos en los dos puntos de apoyo para marcar el impacto.
      ctx.save();
      const p = move.impact;
      ctx.globalAlpha = (1-p)**1.4;
      for (const {x: hx,y: hy} of hands) {
        for (const [dx,dy] of [[-.96,-.55],[.23,-1],[.89,-.62]]) {
          const length = (49 + 66*p)*scale;
          const px = hx + dx*length, py = hy + dy*length;
          polygon(bone,[[px,py],[px - dy*13*scale,py + dx*13*scale],[px + dx*length*.68,py + dy*length*.68]]);
        }
      }
      ctx.restore();
    }
    if (move) drawLobbyCut(ctx, move, w, h, black, red);
  };
}
