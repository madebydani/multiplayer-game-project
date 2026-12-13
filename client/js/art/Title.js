import { prepareLobby } from './Lobby.js';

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

  function drawMonster(time, aperture) {
    const chest = breath(time);
    const head = 3.8 * breath(Math.max(0, time - .14));
    const lift = 7 * chest, spread = 2.6 * chest;
    ctx.save();
    ctx.translate(680,410);
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      // Solo se elevan los hombros y el cuello. El manto sigue anclado al suelo.
      polygon(black,[[0,-63-head],[47,-48-head],[67,8-head],[60,66-head],
        [132+spread,117-lift],[156+spread,176-lift*.7],[203,308],
        [157,259],[196,447],[-2,445],[-2,-63-head]]);
      polygon('#242c26',[[55,80-head],[122+spread,126-lift],[138+spread,196-lift*.6],
        [112,156-lift*.8],[91,183-lift*.6],[95,140-lift*.8]]);
      // Máscara, ojos y astas se desplazan como una sola pieza.
      ctx.translate(0,-head);
      polygon(black,[[22,-25],[106,-95],[128,-172],[165,-225],[147,-165],[139,-114],
        [191,-150],[223,-215],[215,-151],[176,-108],[123,-72],[51,3]]);
      polygon(black,[[83,-71],[77,-139],[52,-182],[87,-156],[93,-219],[104,-160],[96,-89]]);
      polygon(black,[[143,-126],[187,-219],[167,-144]]);
      polygon('#dbcfac',[[0,-28],[43,-13],[38,27],[20,42],[10,79],[-1,80],[-1,-28]]);
      polygon(black,[[7,11],[36,-2],[27,23],[15,26]]);
      polygon(black,[[2,59],[6,42],[9,60]]);
      polygon('#837f6a',[[39,4],[33,27],[16,34],[12,53],[22,40],[38,26]]);
      ctx.translate(0,13);
      ctx.scale(1,aperture);
      polygon(red,[[17,-1],[25,-5],[21,5]]);
      ctx.restore();
    }
    ctx.restore();
  }

  const birds = Array.from({length:9}, () => [310+random()*200,260+random()*105]);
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
  for(const x of [596,610,672,687]) ctx.fillRect(x,790,10,16);
  for (let i=0;i<26000;i++) {
    ctx.fillStyle=random()>.5?'#efe3bb17':'#080e0c29';
    ctx.fillRect(random()*1200,random()*1000,1+random()*2,1+random()*2);
  }
  function draw(time, animate, aperture) {
    output.drawImage(sky.canvas, 0, 0);
    function sway(image, base, amount) {
      // La base apenas se mueve y el balanceo aumenta hacia las copas.
      output.save();
      output.transform(1, 0, -amount, 1, amount * base, 0);
      output.drawImage(image, 0, 0);
      output.restore();
    }
    forest.forEach((image, i) => {
      const wind = animate ? Math.sin(time * (.82 + .11 * i) + .75 * i) * (.009 + .003 * i) : 0;
      sway(image, 630 + 110 * i, wind);
    });
    ctx = output;
    drawMonster(animate ? time : 0, aperture);
    for (const [x,y] of birds) polygon(black,[[x-17,y-5],[x,y],[x+11,y-10],[x,y+6]]);
    sway(foreground.canvas, 1020, animate ? .018 * Math.sin(time * 1.08 + 1.6) : 0);
    output.drawImage(ground.canvas, 0, 0);
  }

  animatePoster(canvas.parentElement, draw);
}

// Compartimos el ritmo del parpadeo y detenemos el dibujo al abandonar la pantalla.
function animatePoster(menu, draw) {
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
    if (document.hidden || menu.hidden) return;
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
  sync();
  return sync;
}
