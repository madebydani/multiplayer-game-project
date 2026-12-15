import { prepareLobby } from './Lobby.js';
import { paintTitleHunter } from './TitleHunter.js';
import { registerTitleFrame } from './LobbyEntrance.js';
import { eyeOpenness } from './MenuEyes.js';
import { registerBirds, birdShapes, mergoReaction } from './MenuBirds.js';

// Cartel a dos tintas. La semilla fija conserva la composición al redimensionar.
export function drawTitle(canvas, scene = "title") {
  const output = canvas.getContext('2d');
  function createLayer() {
    const image = document.createElement('canvas');
    image.width = canvas.width;
    image.height = canvas.height;
    return image.getContext('2d');
  }
  let ctx = output;
  const black = '#101615';
  const red = '#e35839';
  let seed = 1219;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function polygon(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fill();
  }
  function pine(x,y,h,color) {
    polygon(color,[[x-h*.022,y],[x,y-h],[x+h*.018,y]]);
    for (const side of [-1,1]) {
      for (let i=0;i<32;i++) {
        const f = i/36;
        const w = h * (.018 + f * .16) * (.55 + random()*.55) * side;
        const tip = y - h + f*h;
        polygon(color,[[x,tip],[x+w,tip+h*(.07+random()*.08)],
          [x+w*.48,tip+h*.095],[x+w*.68,tip+h*.13],[x,tip+h*.085]]);
      }
    }
  }
  if (scene === 'lobby') {
    const panel = canvas.parentElement.querySelector('.lobby-panel');
    let draw;
    const sync = animatePoster(canvas.closest('.screen'), (...args) => draw?.(...args));
    const observer = new ResizeObserver(() => {
      seed = 1219;
      draw = prepareLobby(canvas, panel, {pine, polygon, random, black, red, breath});
      sync();
    });
    canvas.closest('.screen').addEventListener('poster-change', () => {
      if (document.body.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        draw?.(0, false, 1);
      }
    });
    observer.observe(canvas);
    observer.observe(panel);
    return;
  }
  const sky = createLayer();
  const forest = [];
  ctx = sky;
  ctx.fillStyle = '#394741';
  ctx.fillRect(0,0,1200,1000);
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.arc(680,387,284,0,Math.PI*2);
  ctx.fill();
  for (let i=0;i<65;i++) {
    const x=random()*1150, y=random()*600;
    polygon('#282f2a35',[[x,y],[x+random()*260,y-3],[x+30,y+random()*6]]);
  }
  for (let layer=0;layer<3;layer++) {
    ctx = createLayer();
    forest.push(ctx.canvas);
    const color=['#313b35','#222e2b','#192320'][layer];
    for (let x=0;x<1250;x+=7+random()*11) {
      const y=610+layer*110+Math.sin(x*.008+layer)*44;
      pine(x,y,65+random()*130+Math.abs(x-670)*.43,color);
      ctx.fillStyle=color;
      ctx.fillRect(x-14,y-28,32,1000-y+30);
    }
  }
  // La inspiración es algo más corta y hay una pausa al soltar el aire.
  // Los extremos de cada tramo tienen velocidad cero.
  function breath(time) {
    const t = time % 4.9;
    const phase = t < 1.65 ? t / 1.65 : Math.max(0, 1 - (t - 1.65) / 2.45);
    return .5 - .5 * Math.cos(Math.PI * phase);
  }


  const birds = Array.from({length:9}, () => [310+random()*200,260+random()*105]);
  registerBirds(birds);
  const foreground = createLayer();
  ctx = foreground;
  for (const x of [65,210,350,438,930,1040,1150]) pine(x,1020,450+random()*520,black);
  const ground = createLayer();
  ctx = ground;
  polygon(black,[[0,720],[420,833],[610,810],[940,715],[1200,690],[1200,1000],[0,1000]]);
  // Una casa diminuta marca la escala del cazador.
  ctx.fillStyle='#41463a';
  ctx.fillRect(581,778,125,52);
  polygon('#64654e',[[550,781],[609,730],[695,730],[735,780]]);
  polygon(black,[[566,784],[609,741],[651,782],[651,830],[566,830]]);
  ctx.fillStyle='#ffb255';
  const windows=[596,610,672,687];
  for(const x of windows) ctx.fillRect(x,790,10,16);
  // Las cuatro ventanas comparten una bombilla. A veces tarda en volver.
  function dimHouse(target,time) {
    const t=time%47;
    const dip=(center,width)=>Math.max(0,1-Math.abs(t-center)/width);
    const flicker=start=>.86*dip(start,.12)+.64*dip(start+.35,.21);
    const outage=(start,end)=>Math.max(0,Math.min(1,(t-start)/.09,(end-t)/.18));
    const shade=Math.max(flicker(3.2),flicker(12),outage(12.6,15.4),
      flicker(23.7),flicker(33.1),outage(33.7,36),dip(36.3,.14)*.55);
    if (!shade) return;
    target.save();
    target.fillStyle=black;
    target.globalAlpha=shade;
    for (const x of windows) target.fillRect(x,790,10,16);
    target.restore();
  }
  for (let i=0;i<26000;i++) {
    ctx.fillStyle=random()>.5?'#efe3bb17':'#080e0c29';
    ctx.fillRect(random()*1200,random()*1000,1+random()*2,1+random()*2);
  }
  function draw(time, animate, aperture, target = output) {
    target.drawImage(sky.canvas, 0, 0);
    function sway(image, base, amount) {
      // La base apenas se mueve y el balanceo aumenta hacia las copas.
      target.save();
      target.transform(1, 0, -amount, 1, amount * base, 0);
      target.drawImage(image, 0, 0);
      target.restore();
    }
    forest.forEach((image, i) => {
      const wind = animate ? Math.sin(time * (.82 + .11 * i) + .75 * i) * (.009 + .003 * i) : 0;
      sway(image, 630 + 110 * i, wind);
    });
    ctx = target;
    // Si se ha completado el secreto de los pájaros, Mergo se estremece y sus ojos arden.
    const awe = target === output ? mergoReaction() : 0;
    target.save();
    target.translate(680,410);
    if (awe && animate) target.translate(Math.sin(time * 53) * 2.2 * awe, Math.sin(time * 41) * 1.2 * awe);
    paintTitleHunter(target, polygon, breath, animate ? time : 0, side => awe ? 1 : Math.min(aperture, eyeOpenness(side)), black, awe > .3 ? '#ffd2a6' : red);
    target.restore();
    if (awe) {
      target.save();
      target.globalCompositeOperation = 'lighter';
      for (const side of [-1, 1]) {
        const x = 680 + side * 21, y = 423, r = 26 + 70 * awe;
        const g = target.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, `rgba(255,214,160,${.9 * awe})`);
        g.addColorStop(.25, `rgba(255,96,58,${.55 * awe})`);
        g.addColorStop(1, 'rgba(227,56,40,0)');
        target.fillStyle = g;
        target.fillRect(x - r, y - r, r * 2, r * 2);
      }
      target.restore();
    }
    if (target === output) for (const shape of birdShapes()) polygon(black, shape);
    else for (const [x,y] of birds) polygon(black,[[x-17,y-5],[x,y],[x+11,y-10],[x,y+6]]);
    sway(foreground.canvas, 1020, animate ? .018 * Math.sin(time * 1.08 + 1.6) : 0);
    target.drawImage(ground.canvas, 0, 0);
    if (animate) dimHouse(target,time);
  }

  registerTitleFrame(target => draw(0, false, 1, target));
  animatePoster(canvas.parentElement, draw, true);
}

// Compartimos el ritmo del parpadeo y detenemos el dibujo al abandonar la pantalla.
function animatePoster(menu, draw, isMenuCover = false) {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let previous = 0;
  let start = 0;

  function tick(now) {
    if (now - previous >= 32) {
      const time = (now - start) / 1000;
      const blinkTime = (time + 3.3) % 7.4;
      const aperture = blinkTime < .24 ? 1 - .98 * Math.sin(Math.PI * blinkTime / .24) : 1;
      draw(time, true, aperture);
      previous = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    // La portada normal se pausa en modo 67; la sala conserva su dibujo siempre.
    if (document.hidden || menu.hidden || (isMenuCover && document.body.classList.contains('mode67'))) return;
    draw(0, false, 1);
    if (!preference.matches && !document.body.classList.contains('reduced')) {
      start = performance.now();
      previous = start;
      frame = requestAnimationFrame(tick);
    }
  }

  const observer = new MutationObserver(sync);
  observer.observe(menu, { attributes: true, attributeFilter: ['hidden'] });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  preference.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  // Al cerrar un ojo con movimiento reducido no hay bucle: se repinta a mano.
  if (isMenuCover) menu.addEventListener('eyes-change', () => { if (!frame && !menu.hidden) draw(0, false, 1); });
  sync();
  return sync;
}
