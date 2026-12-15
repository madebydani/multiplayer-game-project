import { Sound } from '../audio/Sound.js';
import { changePose } from './Change.js';
import { paintActor } from './Cast.js';
import { createOddCapture } from './Capture67.js';

// «El último farol». La cámara se sitúa delante de la carrera, a ras del suelo.
// El lienzo usa coordenadas de cartel, con el centro en (600,320).
const ink = '#0a100f', bone = '#ebd8ad', rust = '#e14d30';
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const ease = t => t * t * (3 - 2 * t);

function layer(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d');
}

function glow(c, x, y, radius, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// Dos planos de pinos y una trama fija de tinta. Se pintan una vez por captura.
function landscape() {
  let seed = 814;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const sky = layer(2400, 640), trees = layer(2400, 640), grain = layer(256, 256);
  const sunset = sky.createLinearGradient(0, 0, 0, 560);
  sunset.addColorStop(0, '#1c2b2b');
  sunset.addColorStop(.85, '#869078');
  sunset.addColorStop(1, '#34473f');
  sky.fillStyle = sunset;
  sky.fillRect(0, 0, 2400, 640);
  sky.fillStyle = rust;
  sky.beginPath();
  sky.arc(1080, 310, 295, 0, Math.PI * 2);
  sky.fill();
  glow(sky, 1110, 400, 290, '#ffab46ab');
  for (let i = 0; i < 145; i++) {
    sky.fillStyle = i % 2 ? '#0e191928' : '#ffcc8f25';
    sky.fillRect(480 + rand() * 1400, rand() * 510, 15 + rand() * 170, 1 + rand() * 3);
  }
  for (let j = 0; j < 3; j++) {
    const c = j ? trees : sky;
    c.fillStyle = ['#43544a', '#263a33', '#15231f'][j];
    for (let x = 0; x < 2430; x += 10 + rand() * 29) {
      const h = 75 + rand() * 170 + j * 36 + Math.abs(x - 1380) * .44;
      const y = 538 + j * 32 - h;
      c.beginPath();
      for (const side of [-1, 1]) {
        c.moveTo(x, y);
        for (let k = 1; k <= 9; k++) {
          const w = side * h * (.012 + k * .012) * (.7 + rand() * .5);
          c.lineTo(x + w, y + h * k / 10);
          c.lineTo(x + w * .4, y + h * (k - .54) / 10);
        }
        c.lineTo(x + side * h * .14, 640);
        c.lineTo(x, 640);
        c.closePath();
      }
      c.fill();
    }
  }
  for (let i = 0; i < 4200; i++) {
    grain.fillStyle = rand() > .5 ? '#f5da9f16' : '#07141128';
    grain.fillRect(rand() * 256, rand() * 256, rand() * 2.8, 1 + rand() * 2);
  }
  return { sky: sky.canvas, trees: trees.canvas, grain: grain.canvas };
}

export function beast(c, fill, t) {
  const rise = 1 - (1 - ramp(t, 0, 500)) ** 3;
  const lunge = ease(ramp(t, 560, 940));
  const size = .58 + rise * .49 + lunge * .79 + .18 * ramp(t, 900, 1340);
  c.save();
  c.translate(300 + 102 * rise + 198 * lunge, 468 - 205 * rise + 12 * lunge);
  c.scale(size, size);
  c.rotate(-.27 * (1 - lunge) + .035 * Math.sin(t / 100));
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    // Manto desgarrado y cornamenta con contraluz en los cantos.
    fill(ink, 'M-4 -132L94 -111 153 -38 137 44 257 98 363 225 307 196 511 584 -4 589Z');
    fill('#23312b', 'M49 103L129 41 245 97 333 201 238 136 267 182 165 112 201 178Z');
    fill('#485043', 'M138 44L251 96 319 177 238 108 187 97 223 122Z');
    fill('#1a2420', 'M53 210L179 160 128 204 225 183 303 354 221 289 244 386 107 289 175 294Z');
    c.scale(1, side < 0 ? 1 : .91);
    fill(ink, 'M69 -46L204 -119 254 -213 245 -337 276 -274 314 -376 299 -246 272 -188 361 -249 405 -359 395 -258 458 -302 391 -213 301 -162 366 -157 460 -205 386 -135 243 -117 106 -7Z');
    fill(ink, 'M181 -90L153 -185 116 -229 102 -308 157 -227 181 -308 181 -204 224 -121Z');
    fill('#495044', 'M130 -77L216 -122 286 -142 241 -120 211 -118Z');
    fill('#ab643f', 'M245 -337L265 -248 253 -210Z M391 -213L335 -182 382 -219 434 -278Z');
    c.restore();
  }
  // La máscara gira hacia cámara justo antes del golpe.
  c.translate(24 * (1 - lunge), -6);
  fill('#85816c', 'M-110 -57L-6 -94 111 -60 96 34 52 72 24 164 -22 161 -52 73 -99 35Z');
  fill(bone, 'M-110 -57L-6 -94 19 157 -18 156 -44 59 -89 29Z');
  fill('#c9b894', 'M-6 -94L111 -60 85 25 43 57 19 157 2 97Z');
  fill('#f9eabe', 'M-110 -57L-6 -94 63 -72 -17 -80 -86 -48 -89 29Z');
  fill('#a39374', 'M-87 30L-30 41 -17 23 -18 80 -42 56Z M-5 -81L22 17 10 92Z');
  fill(ink, 'M-94 -39L-12 -6 -27 32 -64 20Z M94 -39L12 -6 27 32 64 20Z M-17 127L-10 77 -4 120Z M17 127L10 77 4 120Z');
  fill('#655a48', 'M50 -78L42 -50 53 -56 32 -27 47 -52 37 -45Z M-78 50L-63 25 -70 43 -53 45Z');
  const open = ease(ramp(t, 185, 345)) * (1 - ease(ramp(t, 1180, 1320)));
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(46 - 9 * side * (1 - lunge), 0);
    c.scale(1, open);
    glow(c, 0, 0, 36, '#ff341495');
    fill('#ff4220', 'M-14 -1L21 -15 5 11 -7 14Z');
    fill('#ffbf56', 'M-5 0L6 -6 -2 9Z');
    c.restore();
  }
  c.restore();
}

// La muñeca arrastra los dedos. Cada falange se cierra con un pequeño retraso.
function claw(c, fill, t) {
  const reach = ease(ramp(t, 220, 575));
  const swipe = ease(ramp(t, 580, 830));
  c.save();
  c.translate(1460 - 445 * reach - 1410 * swipe, -85 + 235 * reach + 560 * swipe);
  c.rotate(-.38 + .24 * reach - .56 * swipe);
  fill(ink, 'M-64 -40L65 -100 494 -170 500 114 155 59 83 92 -10 78Z');
  fill('#344137', 'M41 -71L347 -142 222 -94 309 -96 111 -36Z');
  for (let i = 3; i >= 0; i--) {
    const bend = ease(ramp(t - i * 19, 370, 640));
    c.save();
    c.translate(i * 42 - 36, i * 34 - 68);
    c.rotate(.28 - i * .21 + bend * .32);
    fill(ink, 'M62 -6L-31 -66 -128 -63 -185 -15 -198 58 -157 15 -104 -7 5 58Z');
    fill('#475043', 'M51 -10L-45 -48 -112 -44 -163 -16 -101 -32 -56 -26Z');
    fill('#b09e7b', 'M-22 -63L-121 -62 -180 -15 -115 -47 -36 -52Z');
    c.translate(-164, -10);
    c.rotate(-.42 * bend);
    fill('#927f64', 'M-9 -14L27 8 7 39 15 105 -23 53Z');
    fill(bone, 'M-9 -14L-8 43 15 105 -31 50 -26 6Z');
    c.restore();
  }
  c.restore();
}

function lantern(c, fill, t) {
  const fall = ramp(t, 700, 1090);
  const bounce = ramp(t, 1090, 1240);
  const light = 1 - ease(ramp(t, 1080, 1170));
  c.save();
  c.translate(765 + 175 * fall + 28 * bounce,
    432 + 122 * fall ** 2 - 200 * fall * (1 - fall) - 74 * bounce * (1 - bounce));
  c.rotate(4.64 * fall + .24 * bounce);
  c.scale(1 + .82 * fall, 1 + .82 * fall);
  glow(c, 0, 0, 18 + 112 * light, '#ff9629aa');
  fill(ink, 'M-18 -26L0 -39 18 -26 15 26 20 33 -20 33 -15 26Z');
  fill('#bf8751', 'M-18 -26L0 -39 9 -32 0 -35Z M-18 29H18V32H-18Z');
  fill(light > 0 ? '#ff8b23' : '#514330', 'M-12 -18H12V23H-12Z');
  c.globalAlpha = light;
  fill('#fff2ab', 'M-9 12L4 -16 8 11 2 20 -6 20Z');
  c.restore();
}

function slash(c, fill, t) {
  // Tres cortes de tinta en perspectiva, nacen bajo las uñas.
  for (let i = 0; i < 3; i++) {
    const cut = ramp(t - i * 18, 605, 810);
    if (!cut) continue;
    c.save();
    c.translate(1280, -160 + 108 * i);
    c.rotate(-.53 + i * .023);
    c.scale(cut, 1 - ease(ramp(t, 810, 985)));
    fill('#b52114', 'M0 0L-455 22 -387 28 -969 49 -889 34 -1610 0 -803 -28 -887 -39 -171 -18Z');
    fill('#ff5630', 'M-61 0L-631 16 -609 26 -1492 1 -734 -23 -766 -14Z');
    fill('#ffdf9c', 'M-84 0L-922 11 -849 5 -1455 0 -646 -6Z');
    c.restore();
  }
}

function normalScene(c, fill, theme, index) {
  const { sky, trees, grain } = landscape();
  const texture = c.createPattern(grain, 'repeat');
  const actor = layer(384, 384);
  actor.scale(3, 3);
  return (t, half) => {
    const run = ramp(t, 0, 690);
    const turn = ease(ramp(t, 300, 555));
    c.drawImage(sky, -600 - run * 34, 0);
    c.drawImage(trees, -520 - run * 168, 0);
    fill(ink, 'M-500 434L221 472 640 554 957 531 1700 417 1700 790 -500 790Z');
    fill('#39433a', 'M408 548L991 533 903 542 1101 539 720 563Z');
    beast(c, fill, t);

    if (t < 700) {
      const x = 660 + 146 * (1 - (1 - run) ** 2);
      c.save();
      c.translate(x, 373);
      c.rotate(.12 - turn * .25);
      c.scale(3.75, 3.75);
      paintActor(actor, theme, index, false, .6 + turn * 1.68, t / 51, 1 - turn * .84);
      c.drawImage(actor.canvas, -64, -64, 128, 128);
      c.restore();
      glow(c, x - 42, 432, 64, '#ffb4407a');
    } else {
      lantern(c, fill, t);
    }
    if (t < 830) claw(c, fill, t);
    if (t < 985) slash(c, fill, t);

    // Pavesas del farol y astillas a contraluz.
    for (let i = 0; i < 84; i++) {
      const phase = i * 2.4;
      const spark = i < 40;
      const travel = ramp(t, 700, 1220);
      if (spark && (!travel || travel === 1)) continue;
      const x = spark ? 788 + Math.sin(phase) * travel * (i * 11) : (i * 281 - t * .16) % 1470 - 120;
      const y = spark ? 390 + Math.cos(phase) * travel * 270 + travel ** 2 * 170 : (i * 183 - t * .09) % 640;
      c.fillStyle = i % 3 ? '#ffac50' : '#f64a23';
      c.fillRect(x, y, spark ? (1 - travel) * 22 : 4, 2 + i % 4);
    }
    c.fillStyle = texture;
    c.fillRect(600 - half, 0, half * 2, 640);
    c.fillStyle = ink;
    c.globalAlpha = ease(ramp(t, 1180, 1330));
    c.fillRect(600 - half, -100, 2 * half, 840);
  };
}

function compose(c, theme, index, compact, converts, duration) {
  const change = converts && changePose(theme,index,4);
  let cracked=false;
  const figure = converts && layer(512,512);
  if(figure)figure.scale(4,4);
  const paths = new Map();
  function fill(color, d) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    c.fillStyle = color;
    c.fill(paths.get(d));
  }

  const scene = theme === '67' ? createOddCapture(c, fill, index) : normalScene(c, fill, theme, index);
  return t => {
    const w = c.canvas.width, h = c.canvas.height;
    const scale = Math.min(w / 990, h / 640);
    const half = w / scale / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(scale, 0, 0, scale, w / 2 - 600 * scale, h / 2 - 320 * scale);
    c.save();
    // Se abre como un tajo. Los bordes oscuros cubren el HUD en formato vertical.
    const aperture = ease(ramp(t, 0, 155)) * (1 - ease(ramp(t, duration-230, duration)));
    if (!compact) {
      c.fillStyle = ink;
      c.globalAlpha = aperture;
      c.fillRect(600 - half, 320 - h / scale / 2, 2 * half, h / scale);
      c.globalAlpha = 1;
    }
    const edge = compact ? 292 : 330;
    c.translate(600, 320);
    c.transform(1, -.065, 0, aperture, 0, 0);
    c.beginPath();
    c.moveTo(-half, -edge);
    c.lineTo(-170, -edge + 17);
    c.lineTo(-260, -edge + 24);
    c.lineTo(half, -edge + 6);
    c.lineTo(half, edge - 5);
    c.lineTo(82, edge - 12);
    c.lineTo(147, edge - 25);
    c.lineTo(-half, edge - 6);
    c.closePath();
    c.clip();
    // La apertura solo afecta al recorte, sin aplastar la ilustración.
    c.setTransform(scale, 0, 0, scale, w / 2 - 600 * scale, h / 2 - 320 * scale);
    c.fillStyle = ink;
    c.fillRect(600 - half, -100, 2 * half, 840);
    if (!change || t<910) scene(t, half);
    if (change && t>745) {
      const p=ramp(t,745,duration-210);
      c.globalAlpha=ease(ramp(t,745,910));
      c.fillStyle=ink;
      c.fillRect(600-half,-100,2*half,840);
      const fire=theme==='67'?'#ff289a':'#e64c27';
      const burst=ramp(p,.67,.95);
      if(!cracked && burst>0 && burst<1){
        cracked=true;
        Sound.shadowBreak(theme==='67');
      }
      const impact=Math.sin(Math.PI*burst);
      glow(c,600,330,530+impact*170,fire);
      if(burst>0 && burst<1){
        c.save();
        c.translate(600,330);
        c.globalAlpha=impact;
        for(let i=0;i<36;i++){
          c.rotate(Math.PI/18);
          const x=75+burst*(290+150*Math.sin(i*9));
          c.fillStyle=i%3?ink:bone;
          c.beginPath();c.moveTo(x,-9);c.lineTo(x+65+i%5*31,0);c.lineTo(x-51,6);c.fill();
        }
        c.restore();
      }
      for(let i=0;i<60;i++){
        const age=(i*.417+p)%1;
        c.fillStyle=i%4?fire:bone;
        c.fillRect(600+Math.sin(i*37)*420+age*38,610-age*580,3,14*(1-age));
      }
      change(figure,p,Math.PI/2);
      const size=608+impact*58;
      c.drawImage(figure.canvas,600-size/2,320-size/2,size,size);
    }
    c.restore();
  };
}

export function playCapture(theme, index, compact, converts=false) {
  const c = layer(1, 1);
  const canvas = c.canvas;
  canvas.className = compact ? 'capture-art compact' : 'capture-art';
  canvas.setAttribute('aria-hidden', 'true');
  document.getElementById('hud').append(canvas);
  const start = performance.now();
  const duration = converts ? window.HuntedShared.C.TRANSFORM_FREEZE_MS-80 : 1510;
  let draw = compose(c, theme, index, compact, converts, duration);
  let frame;
  function stop() {
    cancelAnimationFrame(frame);
    canvas.remove();
    draw = null;
    canvas.width = canvas.height = 1;
  }
  function tick(now) {
    const t = now - start;
    if (t >= duration || document.hidden) return stop();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return stop();
    const k = Math.min(devicePixelRatio, 1920 / w, 1080 / h);
    const width = Math.round(w * k), height = Math.round(h * k);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    draw(t);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return stop;
}
