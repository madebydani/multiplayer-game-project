/**
 * Escena de las Crónicas: el interior de una cabaña del bosque, de noche. Lluvia en la ventana
 * (con algún relámpago), un farol colgado que se mece, una vela y el libro de la historia sobre
 * la mesa, motas de polvo en la luz y el superviviente azul de pie, de espaldas, mirando el
 * tablón donde clava sus insignias (el tablón es HTML, a la derecha; aquí solo su sombra).
 */
import { paintActor } from '../art/Cast.js';

const TAU = Math.PI * 2;
const INK = '#101615';

function rng(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function cabin(canvas) {
  const c = canvas.getContext('2d');
  const actor = document.createElement('canvas');
  actor.width = actor.height = 128;
  const ax = actor.getContext('2d');
  let W = 0, H = 0, u = 1, wall = null, drops = [], motes = [], boardBox = null;
  let flash = 0, nextFlash = 6;

  function layout(boardRect) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.width = Math.round(canvas.clientWidth * dpr);
    H = canvas.height = Math.round(canvas.clientHeight * dpr);
    u = Math.min(W / 1280, H / 720);
    boardBox = boardRect ? { x: boardRect.x * dpr, y: boardRect.y * dpr, w: boardRect.w * dpr, h: boardRect.h * dpr } : null;
    wall = paintStatic();
    const r = rng(7);
    drops = Array.from({ length: 60 }, () => ({ x: r(), y: r(), v: .8 + r() * .8, l: .03 + r() * .04 }));
    motes = Array.from({ length: 40 }, () => ({ x: r(), y: r(), v: .006 + r() * .015, p: r() * TAU, s: .6 + r() * 1.4 }));
  }

  // dónde está cada cosa (en píxeles del lienzo)
  const geo = () => {
    const narrow = W < H * 1.05;
    return {
      narrow,
      floor: H * (narrow ? .8 : .78),
      win: narrow ? { x: W * .08, y: H * .06, w: W * .3, h: H * .2 } : { x: W * .07, y: H * .12, w: W * .2, h: H * .3 },
      lamp: narrow ? { x: W * .62, y: H * .06 } : { x: W * .36, y: H * .08 },
      table: narrow ? { x: W * .06, y: H * .62, w: W * .32 } : { x: W * .04, y: H * .62, w: W * .2 },
      hero: narrow ? { x: W * .55, y: H * .7, s: H * .24 } : { x: W * .31, y: H * .7, s: H * .33 },
    };
  };

  function paintStatic() {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    const G = geo(), r = rng(31);
    // pared de tablones verticales
    const pw = 64 * u;
    for (let x = 0, i = 0; x < W; x += pw, i++) {
      g.fillStyle = ['#2b1e15', '#271b13', '#2e2117', '#251a12'][i % 4];
      g.fillRect(x, 0, pw, G.floor);
      g.fillStyle = '#140d09';
      g.fillRect(x, 0, 3 * u, G.floor);
      // vetas y nudos
      g.strokeStyle = 'rgba(0,0,0,.25)';
      g.lineWidth = 1.2 * u;
      for (let k = 0; k < 4; k++) {
        const vx = x + (8 + r() * (pw - 16));
        g.beginPath();
        g.moveTo(vx, 0);
        for (let y = 0; y < G.floor; y += 40 * u) g.lineTo(vx + Math.sin(y * .01 + k) * 3 * u, y);
        g.stroke();
      }
      if (r() < .5) {
        g.fillStyle = 'rgba(10,6,4,.5)';
        g.beginPath();
        g.ellipse(x + r() * pw, r() * G.floor, 5 * u, 8 * u, 0, 0, TAU);
        g.fill();
      }
    }
    // viga del techo
    g.fillStyle = '#1a110b';
    g.fillRect(0, 0, W, 26 * u);
    g.fillStyle = '#3a2a1c';
    g.fillRect(0, 26 * u, W, 4 * u);
    // suelo de tablas
    for (let y = G.floor, i = 0; y < H; y += 26 * u, i++) {
      g.fillStyle = ['#3a2819', '#33231a', '#3d2b1c'][i % 3];
      g.fillRect(0, y, W, 26 * u);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(0, y, W, 2 * u);
      for (let x = (i % 2) * 120 * u; x < W; x += 240 * u) g.fillRect(x, y, 2 * u, 26 * u);
    }
    g.fillStyle = '#120c08';
    g.fillRect(0, G.floor - 10 * u, W, 10 * u);
    // marco de la ventana (el cristal se pinta en cada fotograma)
    const wn = G.win;
    g.fillStyle = '#1a110b';
    g.fillRect(wn.x - 12 * u, wn.y - 12 * u, wn.w + 24 * u, wn.h + 24 * u);
    // mesa con el libro y la vela
    const t = G.table;
    g.fillStyle = '#4a3220';
    g.fillRect(t.x, t.y, t.w, 14 * u);
    g.fillStyle = '#2a1b11';
    g.fillRect(t.x, t.y + 14 * u, t.w, 5 * u);
    for (const lx of [t.x + 10 * u, t.x + t.w - 22 * u]) {
      g.fillStyle = '#2f2015';
      g.fillRect(lx, t.y + 19 * u, 12 * u, G.floor - t.y - 19 * u);
    }
    // el libro de la historia, cerrado, con su cinta
    g.fillStyle = '#5a2a1e';
    g.fillRect(t.x + t.w * .45, t.y - 14 * u, t.w * .36, 14 * u);
    g.fillStyle = '#e6d6ae';
    g.fillRect(t.x + t.w * .45 + 3 * u, t.y - 11 * u, t.w * .36 - 6 * u, 3 * u);
    g.fillStyle = '#b3202e';
    g.fillRect(t.x + t.w * .62, t.y - 14 * u, 3 * u, 22 * u);
    // vela
    g.fillStyle = '#e8dcc0';
    g.fillRect(t.x + t.w * .2, t.y - 26 * u, 9 * u, 26 * u);
    return cv;
  }

  function draw(time, look = {}) {
    if (!wall) return;
    const G = geo();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(wall, 0, 0);
    // ventana: noche, luna, pinos y lluvia
    const wn = G.win;
    c.save();
    c.beginPath();
    c.rect(wn.x, wn.y, wn.w, wn.h);
    c.clip();
    const sky = c.createLinearGradient(0, wn.y, 0, wn.y + wn.h);
    sky.addColorStop(0, '#1b2a36');
    sky.addColorStop(1, '#0d1519');
    c.fillStyle = sky;
    c.fillRect(wn.x, wn.y, wn.w, wn.h);
    c.fillStyle = '#d9dfe6';
    c.beginPath();
    c.arc(wn.x + wn.w * .7, wn.y + wn.h * .28, Math.min(wn.w, wn.h) * .12, 0, TAU);
    c.fill();
    c.fillStyle = '#0c1210';
    for (let i = 0; i < 7; i++) {
      const px = wn.x + (i / 6) * wn.w, ph = wn.h * (.45 + (i % 3) * .12);
      c.beginPath();
      c.moveTo(px - wn.w * .09, wn.y + wn.h);
      c.lineTo(px, wn.y + wn.h - ph);
      c.lineTo(px + wn.w * .09, wn.y + wn.h);
      c.fill();
    }
    c.strokeStyle = 'rgba(190,210,230,.35)';
    c.lineWidth = 1.2 * u;
    for (const d of drops) {
      const y = ((d.y + time * d.v) % 1) * wn.h;
      const x = d.x * wn.w;
      c.beginPath();
      c.moveTo(wn.x + x, wn.y + y);
      c.lineTo(wn.x + x - 3 * u, wn.y + y + d.l * wn.h * 3);
      c.stroke();
    }
    if (flash > 0) {
      c.fillStyle = `rgba(230,240,255,${.7 * flash})`;
      c.fillRect(wn.x, wn.y, wn.w, wn.h);
    }
    c.restore();
    // cruceta y alféizar
    c.fillStyle = '#1a110b';
    c.fillRect(wn.x + wn.w / 2 - 4 * u, wn.y, 8 * u, wn.h);
    c.fillRect(wn.x, wn.y + wn.h / 2 - 4 * u, wn.w, 8 * u);
    c.fillStyle = '#3a2a1c';
    c.fillRect(wn.x - 16 * u, wn.y + wn.h + 10 * u, wn.w + 32 * u, 8 * u);
    // relámpagos de vez en cuando
    if (!look.still) {
      if (time > nextFlash) {
        flash = 1;
        nextFlash = time + 9 + Math.random() * 12;
      }
      flash = Math.max(0, flash - .045);
    }

    // farol colgado que se mece
    const sway = look.still ? 0 : Math.sin(time * .9) * .06;
    const lp = G.lamp, rope = 60 * u;
    const lx = lp.x + Math.sin(sway) * rope, ly = lp.y + Math.cos(sway) * rope;
    const flick = look.still ? 1 : .92 + .08 * Math.sin(time * 13) * Math.sin(time * 7.3);
    // luz cálida del farol y de la vela, sobre todo
    const light = (x, y, r, a) => {
      const g = c.createRadialGradient(x, y, 4 * u, x, y, r);
      g.addColorStop(0, `rgba(255,186,110,${a})`);
      g.addColorStop(1, 'rgba(255,186,110,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    c.save();
    c.globalCompositeOperation = 'lighter';
    light(lx, ly + 20 * u, 560 * u * flick, .26);
    const cand = { x: G.table.x + G.table.w * .2 + 4.5 * u, y: G.table.y - 30 * u };
    light(cand.x, cand.y, 170 * u, .16 * flick);
    c.restore();
    c.strokeStyle = '#0f0a07';
    c.lineWidth = 2 * u;
    c.beginPath();
    c.moveTo(lp.x, lp.y);
    c.lineTo(lx, ly - 14 * u);
    c.stroke();
    c.save();
    c.translate(lx, ly);
    c.rotate(sway);
    c.scale(1.7, 1.7);
    c.fillStyle = '#2c2a2e';
    c.fillRect(-11 * u, -14 * u, 22 * u, 5 * u);
    c.fillStyle = `rgba(255,207,106,${flick})`;
    c.fillRect(-9 * u, -9 * u, 18 * u, 22 * u);
    c.fillStyle = '#fff3c8';
    c.beginPath();
    c.ellipse(0, 2 * u, 3.5 * u, 5 * u, 0, 0, TAU);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.5 * u;
    c.strokeRect(-9 * u, -9 * u, 18 * u, 22 * u);
    c.fillStyle = '#2c2a2e';
    c.fillRect(-11 * u, 13 * u, 22 * u, 5 * u);
    c.restore();
    // llama de la vela
    c.fillStyle = '#ffd36a';
    c.beginPath();
    c.ellipse(cand.x, cand.y + Math.sin(time * 9) * u, 3.2 * u, 7 * u * flick, Math.sin(time * 5) * .15, 0, TAU);
    c.fill();

    // sombra del tablón sobre la pared
    if (boardBox && !G.narrow) {
      c.fillStyle = 'rgba(0,0,0,.35)';
      c.fillRect(boardBox.x + 14 * u, boardBox.y + 18 * u, boardBox.w, boardBox.h);
    }

    // el superviviente, de pie y de espaldas, mira hacia el tablón
    const hero = G.hero;
    const breathe = look.still ? 0 : Math.sin(time * 1.3) * .5 + .5;
    paintActor(ax, 'forest', 0, false, look.angle ?? -.45, 0, 0, false, null, false, look.scarf ? { scarf: true } : null);
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.beginPath();
    c.ellipse(hero.x, hero.y + hero.s * .3, hero.s * .2, hero.s * .06, 0, 0, TAU);
    c.fill();
    c.save();
    c.translate(hero.x, hero.y - breathe * 2 * u);
    c.scale(1, 1 + breathe * .006);
    c.drawImage(actor, -hero.s / 2, -hero.s / 2, hero.s, hero.s);
    c.restore();

    // motas de polvo en la luz
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const y = ((m.y - time * m.v) % 1 + 1) % 1;
      const x = m.x + Math.sin(time * .4 + m.p) * .01;
      const px = lx + (x - .5) * 700 * u, py = y * G.floor;
      c.fillStyle = 'rgba(255,220,170,.35)';
      c.beginPath();
      c.arc(px, py, m.s * u * 1.4, 0, TAU);
      c.fill();
    }
    c.restore();
    // viñeta
    const v = c.createRadialGradient(W * .45, H * .5, Math.min(W, H) * .3, W * .45, H * .5, Math.max(W, H) * .75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,.6)');
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
  }

  return { layout, draw };
}
