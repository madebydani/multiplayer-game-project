// Instituto de ambos modos: un recinto escolar abandonado que el bosque ha
// rodeado. Usa el mismo lenguaje que Forest.js (tinta oscura, tres planos de
// luz y acentos cálidos). Toda la geometría procede de mapgen (map.yard).
import { forestGround } from './Forest.js';
import { chalk67, oddFloor, oddFurniture, oddRoof, oddSurfaces, patina } from './School67.js';
import { box, canvas, dot, fade, glow, leaf, path, seed, turn } from './NightArt.js';

const ink = '#0a1725';
const K = 2; // las piezas pequeñas se pintan al doble para que sigan nítidas con zoom

const P = {
  wood: ['#3b2226', '#6e3f30', '#a0623f', '#cf8d58', '#f0b678'],
  dark: ['#24161c', '#4a2b2a', '#6e4232', '#93603f', '#c08a5c'],
  steel: ['#16242d', '#2e4552', '#4f6d78', '#86a4a6', '#c7d8cf'],
  teal: ['#10262a', '#1f4a48', '#356e64', '#5f9a82', '#a8d3a8'],
  brick: ['#2a1418', '#5e2c28', '#8c4433', '#b8613f', '#e08f62'],
  slate: ['#132233', '#22374c', '#354f69', '#44647a', '#77a3b0'],
  clay: ['#2d2736', '#743742', '#a84b3c', '#c25c42', '#ee9562'],
  rust: ['#2c1716', '#6b3020', '#a5502a', '#d27a3a', '#f2b061'],
  bone: ['#3a3a36', '#77756a', '#b7b29c', '#e6dfc4', '#fff6db'],
  moss: ['#173734', '#2f5a3f', '#558546', '#93ad59'],
};

function poly(c, color, pts, edge = 0) {
  path(c, color, pts);
  if (edge) {
    c.strokeStyle = ink;
    c.lineWidth = edge;
    c.stroke();
  }
}
function rbox(c, color, x, y, w, h, r = 0, edge = 0) {
  c.beginPath();
  if (r && c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.strokeStyle = ink;
    c.lineWidth = edge;
    c.stroke();
  }
}
function line(c, color, width, ...pts) {
  path(c, color, pts.flat(), width);
}
/** Manchas de musgo y hojas, como en los tejados del bosque. */
function mossy(c, r, x, y, w, h, n) {
  for (let k = 0; k < n; k++) {
    const u = x + r() * w;
    const v = y + r() * h;
    dot(c, k % 2 ? '#517045' : '#72904e', u, v, 3 + r() * 5, 1.5 + r() * 2.5, r() * turn);
    if (k % 5 === 0) dot(c, '#93ad59', u + 2, v - 1, 2, 1.2);
  }
}

/** Textura propia; las de cada mapa se borran al salir de la partida. */
function make(scene, key, w, h, draw, { cast = false, keep = true, k = K } = {}) {
  if (scene.textures.exists(key)) return key;
  const c = canvas(Math.max(1, Math.ceil(w * k)), Math.max(1, Math.ceil(h * k)));
  c.scale(k, k);
  c.lineJoin = c.lineCap = 'round';
  draw(c, w, h);
  scene.textures.addCanvas(key, c.canvas);
  if (cast) {
    const s = canvas(c.canvas.width, c.canvas.height);
    s.drawImage(c.canvas, 0, 0);
    s.globalCompositeOperation = 'source-in';
    box(s, '#03091a', 0, 0, c.canvas.width, c.canvas.height);
    scene.textures.addCanvas('cast_' + key, s.canvas);
  }
  if (!keep) {
    scene.events.once('shutdown', () => {
      if (scene.textures.exists(key)) scene.textures.remove(key);
      if (scene.textures.exists('cast_' + key)) scene.textures.remove('cast_' + key);
    });
  }
  return key;
}

// =====================================================================
// Mobiliario y piezas exteriores
// =====================================================================

function deskTop(c, w, h, pal, r, wear) {
  rbox(c, ink, 0, 0, w, h, 4);
  rbox(c, pal[1], 2, 3, w - 4, h - 5, 3);
  rbox(c, pal[2], 3, 2, w - 6, h - 8, 3);
  line(c, pal[4], 2, [5, 4], [w - 7, 4]);
  for (let k = 0; k < w / 6; k++) {
    const x = 5 + r() * (w - 12);
    const y = 6 + r() * (h - 14);
    line(c, k % 3 ? pal[1] + 'aa' : pal[3], 1, [x, y], [x + 3 + r() * 8, y + r() - 0.5]);
  }
  if (wear) line(c, ink + 'cc', 1.2, [w * 0.3, h * 0.35], [w * 0.36, h * 0.55], [w * 0.45, h * 0.4]);
  for (const x of [3, w - 5]) box(c, P.steel[0], x, h - 4, 3, 3);
}

function paintDesk(c, w, h, v) {
  const r = seed(311 + v * 17);
  deskTop(c, w, h, v === 2 ? P.dark : P.wood, r, true);
  line(c, P.dark[0], 1.5, [w / 2, 3], [w / 2, h - 6]);
  if (v !== 1) {
    rbox(c, ink, 8, 6, 14, 9, 1);
    rbox(c, '#e8dcb8', 9, 6, 12, 8, 1);
    line(c, '#7d8a8a', 0.8, [11, 8], [19, 8]);
    line(c, '#7d8a8a', 0.8, [11, 10.5], [18, 10.5]);
  }
  dot(c, ink, w - 14, h / 2 - 1, 3.4);
  dot(c, '#c9a05a', w - 14, h / 2 - 1.5, 2.2);
}

function paintTeacher(c, w, h) {
  const r = seed(913);
  deskTop(c, w, h, P.dark, r, false);
  for (const x of [w * 0.62, w * 0.62 + 10]) box(c, ink, x, h - 9, 7, 2);
  rbox(c, ink, 7, 5, 18, 13, 2);
  rbox(c, '#3f6b62', 8, 6, 16, 5, 1);
  rbox(c, '#a84b3c', 8, 11, 16, 5, 1);
  dot(c, ink, w - 13, 10, 5.5);
  dot(c, '#c2513f', w - 13, 10, 4.2);
  dot(c, '#f39a6a', w - 14.5, 8.5, 1.4);
  line(c, '#6e8d4c', 1.4, [w - 13, 6], [w - 11, 3.5]);
}

function paintPile(c, w, h, v) {
  const r = seed(522 + v * 31);
  // Pupitres y sillas amontonados: una barricada improvisada
  for (let k = 0; k < 7; k++) {
    c.save();
    c.translate(10 + r() * (w - 20), 10 + r() * (h - 20));
    c.rotate((r() - 0.5) * 2.2);
    const dw = 22 + r() * 16;
    const dh = 12 + r() * 5;
    if (k % 3 === 2) {
      rbox(c, ink, -9, -9, 18, 18, 2);
      rbox(c, P.steel[2], -7, -7, 14, 14, 2);
      rbox(c, P.wood[2], -6, -6, 12, 9, 1);
      line(c, P.steel[3], 1.4, [-6, 7], [6, 7]);
    } else {
      rbox(c, ink, -dw / 2, -dh / 2, dw, dh, 3);
      rbox(c, k % 2 ? P.wood[2] : P.dark[3], -dw / 2 + 2, -dh / 2 + 1.5, dw - 4, dh - 4.5, 2);
      line(c, k % 2 ? P.wood[4] : P.dark[4], 1.2, [-dw / 2 + 3, -dh / 2 + 3], [dw / 2 - 4, -dh / 2 + 3]);
      for (const sx of [-1, 1]) line(c, P.steel[3], 1.6, [sx * (dw / 2 - 3), dh / 2 - 2], [sx * (dw / 2 - 1), dh / 2 + 4]);
    }
    c.restore();
  }
  for (let k = 0; k < 5; k++) line(c, P.steel[1], 1.6, [r() * w, r() * h], [r() * w, r() * h]);
}

function paintLocker(c, w, h, v) {
  // Taquilla vista desde arriba: tapa y frente con la puerta (abajo)
  rbox(c, ink, 0, 0, w, h, 2);
  rbox(c, P.teal[2], 1.5, 1.5, w - 3, h - 7, 1.5);
  line(c, P.teal[4], 1.2, [3, 3], [w - 4, 3]);
  box(c, P.teal[1], 1.5, h - 6, w - 3, 4.5);
  for (let x = 4; x < w - 4; x += 4) box(c, ink + 'aa', x, 6, 1.4, 4);
  line(c, ink, 1, [w / 2, h - 6], [w / 2, h - 1.5]);
  if (v) {
    poly(c, '#05090f', [w / 2 + 1, h - 6, w - 2, h - 6, w - 2, h - 1.5, w / 2 + 1, h - 1.5]);
    poly(c, P.teal[3], [w / 2 + 1, h - 1.5, w - 3, h - 1.5, w - 1, h + 0.5, w / 2 + 3, h + 0.5]);
  }
  dot(c, P.rust[2], w * 0.25, h * 0.45, 2.4, 1.6);
  dot(c, P.rust[3] + '99', w * 0.7, h * 0.3, 1.6);
}

function paintShelf(c, w, h, v) {
  const r = seed(140 + v * 9);
  rbox(c, ink, 0, 0, w, h, 3);
  rbox(c, P.dark[2], 2, 2, w - 4, h - 4, 2);
  const spines = ['#a84b3c', '#3f6b62', '#c9a05a', '#5b417a', '#d27a3a', '#77a3b0', '#e6dfc4'];
  for (let y = 5; y < h - 5; y += 15) {
    box(c, P.dark[0], 4, y, w - 8, 12);
    for (let x = 5; x < w - 5;) {
      const bw = 2.5 + r() * 3;
      if (r() < 0.12) {
        x += bw;
        continue;
      }
      box(c, spines[Math.floor(r() * spines.length)], x, y + 1 + r() * 2, Math.min(bw - 0.6, w - 5 - x), 10 - r() * 2);
      x += bw;
    }
    line(c, P.dark[4], 1, [4, y + 12.5], [w - 4, y + 12.5]);
  }
  line(c, P.dark[4], 1.4, [3, 3], [3, h - 3]);
}

function paintCounter(c, w, h, v) {
  const r = seed(600 + w + v);
  const pal = v ? P.wood : P.steel;
  rbox(c, ink, 0, 0, w, h, 3);
  rbox(c, pal[1], 2, 2, w - 4, h - 4, 2);
  rbox(c, pal[2], 3, 3, w - 6, h - 7, 2);
  line(c, pal[4], 1.3, [4, 4], [w - 5, 4]);
  const long = w > h;
  const n = Math.floor((long ? w : h) / 26);
  for (let k = 0; k < n; k++) {
    const x = long ? 12 + k * 26 + r() * 6 : w / 2;
    const y = long ? h / 2 : 12 + k * 26 + r() * 6;
    if (v) {
      rbox(c, ink, x - 6, y - 5, 12, 10, 1);
      rbox(c, ['#a84b3c', '#3f6b62', '#c9a05a'][k % 3], x - 5, y - 4, 10, 8, 1);
    } else {
      rbox(c, ink, x - 7, y - 6, 14, 12, 2);
      rbox(c, P.steel[3], x - 6, y - 5, 12, 10, 2);
      dot(c, P.bone[3], x, y, 3.2);
    }
  }
}

function paintTable(c, w, h, v) {
  const r = seed(700 + v * 3);
  rbox(c, ink, 0, 0, w, h, 4);
  rbox(c, v ? '#b7a982' : '#9aa58c', 2, 2, w - 4, h - 4, 3);
  line(c, '#efe5c4', 1.2, [5, 4], [w - 6, 4]);
  for (let x = 14; x < w - 10; x += 30) {
    for (const y of [h * 0.3, h * 0.72]) {
      if (r() < 0.35) continue;
      rbox(c, ink, x - 8, y - 5, 16, 10, 2);
      rbox(c, r() < 0.5 ? P.teal[3] : P.clay[3], x - 7, y - 4, 14, 8, 2);
      dot(c, P.bone[4], x, y, 2.8);
    }
  }
  dot(c, P.rust[2] + '88', w * 0.6, h * 0.5, 6, 3);
}

function paintBed(c, w, h, v) {
  rbox(c, ink, 0, 0, w, h, 4);
  rbox(c, P.steel[2], 2, 2, w - 4, h - 4, 3);
  rbox(c, '#c8d3c8', 5, 4, w - 10, h - 8, 3);
  rbox(c, '#e9efe2', w - 20, 6, 13, h - 12, 4);
  line(c, '#9fb0a8', 1.2, [8, h * 0.35], [w - 26, h * 0.4]);
  line(c, '#9fb0a8', 1.2, [8, h * 0.65], [w - 26, h * 0.6]);
  if (v) dot(c, '#7a3a2f88', w * 0.4, h * 0.55, 6, 4, 0.4);
}

function paintCabinet(c, w, h) {
  rbox(c, ink, 0, 0, w, h, 2);
  rbox(c, P.bone[2], 2, 2, w - 4, h - 4, 2);
  for (let x = 4; x < w - 4; x += (w - 8) / 2) {
    rbox(c, '#2b4a52', x, 4, (w - 8) / 2 - 2, h - 8, 1);
    for (let k = 0; k < 4; k++) rbox(c, ['#c9873a', '#77a3b0', '#e6dfc4'][k % 3], x + 3 + k * 6, h / 2 - 3, 4, 7, 1);
    line(c, '#cfeeff66', 1, [x + 2, 6], [x + 8, h - 6]);
  }
}

function paintBin(c, w, h, v) {
  rbox(c, ink, 0, 0, w, h, 4);
  rbox(c, v ? '#2f5a47' : '#3c4f61', 2, 2, w - 4, h - 4, 3);
  for (const x of [3, w / 2 + 1]) {
    rbox(c, v ? '#3f7a5a' : '#506a80', x, 3, w / 2 - 4, h - 7, 2);
    line(c, v ? '#7fb08a' : '#8fb0c4', 1.2, [x + 2, 5], [x + w / 2 - 7, 5]);
  }
  dot(c, P.rust[2], w * 0.2, h * 0.7, 5, 3);
  dot(c, P.rust[1], w * 0.78, h * 0.3, 3.5, 2.5);
  line(c, ink, 1.4, [w / 2, 3], [w / 2, h - 3]);
}

function paintBus(c, w, h, v) {
  const r = seed(410 + v);
  // Autobús escolar oxidado visto desde arriba, con hojas y musgo en el techo
  rbox(c, ink, 0, 0, w, h, 14);
  rbox(c, '#7a4a1e', 3, 3, w - 6, h - 6, 12);
  rbox(c, '#c8892f', 5, 4, w - 18, h - 12, 10);
  rbox(c, '#e2a948', 8, 6, w - 26, 9, 5);
  rbox(c, '#8d5622', w - 22, 6, 16, h - 12, 6);
  for (const y of [9, h - 15]) box(c, '#1a2a33', w - 19, y, 10, 6);
  for (let x = 26; x < w - 40; x += 34) {
    rbox(c, ink, x, h / 2 - 7, 22, 14, 3);
    rbox(c, '#9c6a2a', x + 2, h / 2 - 5, 18, 10, 2);
  }
  rbox(c, ink, 34, h / 2 - 12, 30, 24, 3);
  rbox(c, '#2b4a52', 36, h / 2 - 10, 26, 20, 2);
  line(c, '#8fd0d0aa', 1.4, [38, h / 2 - 8], [58, h / 2 + 6]);
  for (let k = 0; k < 16; k++) {
    const x = 12 + r() * (w - 40);
    const y = 8 + r() * (h - 18);
    dot(c, k % 2 ? P.rust[1] + 'cc' : P.rust[2] + 'aa', x, y, 4 + r() * 10, 2 + r() * 4, r() * turn);
  }
  mossy(c, r, 10, 6, w * 0.45, h - 14, 24);
  for (let k = 0; k < 18; k++) {
    const x = 10 + r() * (w - 30);
    const y = 8 + r() * (h - 16);
    leaf(c, x, y, r() * turn, 4 + r() * 4, 1.5 + r(), k % 3 ? '#d76a36' : '#ffac50', ink);
  }
}

function paintShed(c, w, h) {
  const r = seed(77);
  rbox(c, ink, 0, 0, w, h, 4);
  rbox(c, '#2c4c55', 2, 2, w - 4, h - 4, 3);
  for (let y = 4; y < h - 4; y += 8) {
    box(c, '#3d6670', 3, y, w - 6, 5);
    line(c, '#86b6b4', 1, [4, y + 1], [w - 5, y + 1]);
  }
  for (let k = 0; k < 6; k++) dot(c, P.rust[2] + 'aa', 6 + r() * (w - 12), 8 + r() * (h - 16), 3 + r() * 5, 6 + r() * 12);
  poly(c, '#05090f', [w * 0.3, h * 0.55, w * 0.7, h * 0.5, w * 0.65, h * 0.66, w * 0.35, h * 0.64]);
  mossy(c, r, 4, 4, w - 8, h * 0.4, 10);
}

function paintHoop(c, w, h, dir) {
  // Soporte de canasta: poste, tablero y aro hacia la pista
  rbox(c, ink, 0, 0, w, h, 3);
  rbox(c, P.steel[2], 2, 2, w - 4, h - 4, 2);
  rbox(c, '#e6dfc4', 3, 6, w - 6, h - 12, 1);
  box(c, '#a84b3c', w / 2 - 1, h / 2 - 8, 2, 16);
  c.save();
  if (dir === 'left') {
    c.translate(w, 0);
    c.scale(-1, 1);
  }
  c.beginPath();
  c.arc(w + 5, h / 2, 5.5, 0, turn);
  c.strokeStyle = ink;
  c.lineWidth = 3.4;
  c.stroke();
  c.strokeStyle = '#e0702c';
  c.lineWidth = 1.8;
  c.stroke();
  c.restore();
}

function paintBench(c, w, h, v) {
  const vertical = h > w;
  if (vertical) {
    c.translate(w, 0);
    c.rotate(Math.PI / 2);
    [w, h] = [h, w];
  }
  rbox(c, ink, 0, 0, w, h, 3);
  box(c, P.steel[1], 4, 2, 3, h - 4);
  box(c, P.steel[1], w - 7, 2, 3, h - 4);
  for (let k = 0; k < 3; k++) {
    rbox(c, v ? P.wood[2] : P.dark[3], 2, 2 + k * ((h - 4) / 3), w - 4, (h - 4) / 3 - 1, 1);
    line(c, v ? P.wood[4] : P.dark[4], 1, [4, 3 + k * ((h - 4) / 3)], [w - 6, 3 + k * ((h - 4) / 3)]);
  }
  if (!v) line(c, ink, 1.4, [w * 0.55, 2], [w * 0.62, h - 3]);
}

function paintPost(c, w, h, kind) {
  const m = w / 2;
  if (kind === 'lamp') {
    dot(c, ink, m, m, m);
    dot(c, P.steel[1], m, m, m - 2);
    dot(c, '#ffe6a8', m, m, m - 5);
    dot(c, '#fffbe8', m - 1, m - 1, 2);
  } else if (kind === 'flag') {
    poly(c, ink, [m, m - 2, w - 2, m - 6, w - 6, m + 4, m, m + 3]);
    poly(c, '#a3314f', [m + 1, m - 1, w - 4, m - 4, w - 8, m + 2, m + 1, m + 1.5]);
    line(c, '#d96a80', 1, [m + 3, m - 1], [w - 7, m - 3]);
    dot(c, ink, m, m, 4.5);
    dot(c, P.steel[3], m, m, 3);
  } else {
    dot(c, ink, m, m, m - 1);
    dot(c, P.bone[2], m, m, m - 3);
    dot(c, P.bone[1], m, m + 1, m - 6);
    dot(c, '#5fa7c2', m, m + 1, m - 8);
    dot(c, '#cfeeff', m - 2, m - 1, 1.5);
  }
}

function paintRitual(c, w, h, v) {
  const r = seed(990 + v * 7);
  deskTop(c, w, h, P.dark, r, false);
  mossy(c, r, 2, 2, w - 4, h - 6, 6);
  // Astas grabadas a navaja y cera de vela derramada
  line(c, '#e9e4d0cc', 1.2, [w / 2, h * 0.7], [w / 2, h * 0.3]);
  line(c, '#e9e4d0cc', 1.2, [w / 2, h * 0.45], [w / 2 - 7, h * 0.22], [w / 2 - 10, h * 0.3]);
  line(c, '#e9e4d0cc', 1.2, [w / 2, h * 0.45], [w / 2 + 7, h * 0.22], [w / 2 + 10, h * 0.3]);
  dot(c, '#f4ead0', w * 0.2, h * 0.5, 3.5, 2.5);
  dot(c, '#f4ead0', w * 0.82, h * 0.35, 2.5, 2);
}

function paintPyre(c, w) {
  const m = w / 2;
  const r = seed(55);
  dot(c, '#140d10', m, m, m - 1);
  dot(c, '#2d1a18', m, m, m - 5);
  for (let k = 0; k < 7; k++) {
    c.save();
    c.translate(m, m);
    c.rotate((k / 7) * turn + r() * 0.4);
    rbox(c, ink, 2, -4, m - 4, 8, 2);
    rbox(c, k % 2 ? P.dark[2] : P.wood[1], 3, -3, m - 7, 5, 1.5);
    line(c, '#ff9a3c', 1, [m * 0.4, -2.4], [m - 8, -2.4]);
    c.restore();
  }
  for (let k = 0; k < 14; k++) dot(c, k % 2 ? '#ff7a2a' : '#ffd27a', m + (r() - 0.5) * m * 0.9, m + (r() - 0.5) * m * 0.9, 1 + r() * 1.6);
}

function paintFence(c, w, h) {
  const r = seed(w * 7 + h);
  const len = Math.max(w, h);
  if (h > w) {
    c.translate(w, 0);
    c.rotate(Math.PI / 2);
  }
  box(c, ink + 'cc', 0, 3, len, 6);
  c.strokeStyle = '#8a7a66aa';
  c.lineWidth = 0.8;
  c.beginPath();
  for (let x = -6; x < len + 6; x += 5) {
    c.moveTo(x, 3);
    c.lineTo(x + 6, 9);
    c.moveTo(x + 6, 3);
    c.lineTo(x, 9);
  }
  c.stroke();
  line(c, P.rust[2], 1.4, [0, 3.5], [len, 3.5]);
  line(c, P.rust[1], 1.4, [0, 8.5], [len, 8.5]);
  for (let x = 0; x <= len; x += 48) {
    const px = Math.min(len - 5, Math.max(0, x - 5));
    rbox(c, ink, px, 0.5, 10, 11, 2);
    rbox(c, r() < 0.4 ? P.rust[2] : P.steel[2], px + 1.5, 2, 7, 8, 1.5);
  }
  for (let k = 0; k < len / 70; k++) {
    const x = r() * len;
    dot(c, k % 2 ? '#3f6b46' : '#6e8d4c', x, 6 + (r() - 0.5) * 6, 4 + r() * 5, 2.5);
  }
}

const SIZES = {
  desk: [56, 24], tdesk: [64, 28], pile: [66, 54], gbench: [22, 96], plinth: [52, 34], shelf: [28, 128],
  table: [176, 36], bed: [72, 36], cabinet: [64, 26], bin: [60, 38], bus: [232, 76], shed: [48, 176],
  hoop: [16, 56], ritual: [34, 24],
};

/** Clave de la textura de una pieza (se crea la primera vez que se necesita). */
function propTexture(scene, p) {
  if (scene.secret67) {
    const atlas = oddFurniture(p);
    if (atlas && scene.textures.exists(atlas)) return atlas;
  }
  const w = p.w || p.r * 2;
  const h = p.h || p.r * 2;
  const v = p.v || 0;
  switch (p.kind) {
    case 'desk': return make(scene, 'sch_desk' + v, w, h, (c) => paintDesk(c, w, h, v), { cast: true });
    case 'tdesk': return make(scene, 'sch_tdesk', w, h, (c) => paintTeacher(c, w, h), { cast: true });
    case 'pile': return make(scene, 'sch_pile' + v, w, h, (c) => paintPile(c, w, h, v), { cast: true });
    case 'gbench': return make(scene, 'sch_gbench', w, h, (c) => {
      rbox(c, ink, 0, 0, w, h, 3);
      rbox(c, P.wood[2], 2, 2, w - 4, h - 4, 2);
      line(c, P.wood[4], 1.3, [4, 4], [4, h - 5]);
      for (const y of [4, h - 9]) rbox(c, P.steel[2], 1, y, w - 2, 5, 1);
    });
    case 'plinth': return make(scene, 'sch_plinth', w, h, (c) => {
      rbox(c, ink, 0, 0, w, h, 4);
      rbox(c, P.wood[1], 2, 2, w - 4, h - 4, 3);
      rbox(c, '#b65f3b', 4, 3, w - 8, h - 9, 4);
      rbox(c, '#e6c69a', 7, 5, w - 14, 7, 3);
      for (let x = 8; x < w - 6; x += 7) dot(c, P.rust[1], x, h - 8, 0.9);
    }, { cast: true });
    case 'shelf': return make(scene, 'sch_shelf' + v, w, h, (c) => paintShelf(c, w, h, v), { cast: true });
    case 'counter': return make(scene, 'sch_counter' + v + '_' + w + 'x' + h, w, h, (c) => paintCounter(c, w, h, v));
    case 'table': return make(scene, 'sch_table' + v, w, h, (c) => paintTable(c, w, h, v), { cast: true });
    case 'bed': return make(scene, 'sch_bed' + v, w, h, (c) => paintBed(c, w, h, v), { cast: true });
    case 'cabinet': return make(scene, 'sch_cabinet', w, h, (c) => paintCabinet(c, w, h));
    case 'bin': return make(scene, 'sch_bin' + v, w, h, (c) => paintBin(c, w, h, v), { cast: true });
    case 'bus': return make(scene, 'sch_bus' + v, w, h, (c) => paintBus(c, w, h, v), { cast: true });
    case 'shed': return make(scene, 'sch_shed', w, h, (c) => paintShed(c, w, h), { cast: true });
    case 'hoop': return make(scene, 'sch_hoop_' + p.dir, w, h, (c) => paintHoop(c, w, h, p.dir), { cast: true });
    case 'bench': return make(scene, 'sch_bench' + v + (h > w ? 'v' : 'h'), w, h, (c) => paintBench(c, w, h, v), { cast: true });
    case 'lamp': case 'flag': case 'fountain': {
      const size = p.kind === 'flag' ? 30 : w + 2;
      return make(scene, 'sch_' + p.kind, size, size, (c) => paintPost(c, size, size, p.kind), { cast: p.kind !== 'flag' });
    }
    case 'ritual': return make(scene, 'sch_ritual' + v, w, h, (c) => paintRitual(c, w, h, v));
    case 'fence': return make(scene, 'sch_fence_' + w + 'x' + h, w, h, (c) => paintFence(c, w, h), { keep: false });
    default: return null;
  }
}

/** Dibuja una pieza 'sch' del mapa. */
export function yardProp(scene, p, depth) {
  let key = propTexture(scene, p);
  if (!key) return;
  const round = p.r !== undefined;
  const cx = round ? p.x : p.x + p.w / 2;
  const cy = round ? p.y : p.y + p.h / 2;
  const w = round ? (p.kind === 'flag' ? 30 : p.r * 2 + 2) : p.w;
  const h = round ? (p.kind === 'flag' ? 30 : p.r * 2 + 2) : p.h;
  if (scene.secret67 && key.startsWith('sch_') && p.kind !== 'fence') {
    const original = scene.textures.get(key).getSourceImage();
    key = make(scene, key + '_67', w, h, (c) => {
      c.drawImage(original, 0, 0, w, h);
      patina(scene, c, w, h);
    }, { cast: scene.textures.exists('cast_' + key), keep: false });
  }
  const outdoor = { bus: 1, shed: 1, bin: 1, bench: 1, hoop: 1, lamp: 1, fountain: 1, ritual: 1 }[p.kind];
  if (p.kind !== 'fence' && p.kind !== 'flag') {
    scene.add.image(cx + 5, cy + 6, 'shadow').setDisplaySize(w * 1.35 + 8, h * 1.45 + 8).setDepth(3).setAlpha(outdoor ? 0.62 : 0.45);
  }
  const img = scene.add.image(cx, cy, key).setDisplaySize(w, h).setDepth(depth);
  if (p.kind === 'ritual') {
    const k = p.v || 0;
    img.setRotation((k * Math.PI) / 3 + Math.PI / 2);
  }
  if (p.kind === 'flag') img.setDepth(depth + 0.4);
  return img;
}

// =====================================================================
// Decoración interior (sin colisión) y piezas que comparten otros sistemas
// =====================================================================

export function prepareSchool(scene) {
  if (scene.textures.exists('sch_board')) return;
  make(scene, 'sch_board', 120, 14, (c, w, h) => {
    const r = seed(808);
    rbox(c, ink, 0, 0, w, h, 2);
    rbox(c, P.dark[2], 1.5, 1.5, w - 3, h - 3, 1.5);
    rbox(c, '#1f3a32', 3, 2.5, w - 6, h - 6, 1);
    box(c, P.dark[3], 4, h - 3.5, w - 8, 1.5);
    c.globalAlpha = 0.7;
    for (let k = 0; k < 6; k++) line(c, '#d8e0cf', 0.6, [8 + r() * 40, 4 + r() * 5], [20 + r() * 40, 4 + r() * 5]);
    // Garabato de las astas del monstruo en tiza
    line(c, '#e9e4d0', 0.8, [w * 0.74, h - 5], [w * 0.74, 4], [w * 0.7, 3]);
    line(c, '#e9e4d0', 0.8, [w * 0.74, 6.5], [w * 0.8, 3.2], [w * 0.83, 4.4]);
    line(c, '#e9e4d0', 0.8, [w * 0.74, 6.5], [w * 0.68, 3.2], [w * 0.65, 4.4]);
    poly(c, '#e9e4d0', [w * 0.71, 7.5, w * 0.77, 7.5, w * 0.74, 10.5]);
    c.globalAlpha = 1;
  });
  make(scene, 'sch_chair', 22, 22, (c) => {
    rbox(c, ink, 3, 4, 16, 15, 3);
    rbox(c, P.wood[2], 4.5, 5.5, 13, 11, 2);
    line(c, P.wood[4], 1, [6, 7], [15, 7]);
    rbox(c, ink, 2, 1, 18, 5, 2);
    rbox(c, P.steel[2], 3, 2, 16, 3, 1);
    for (const x of [4, 17]) line(c, P.steel[3], 1.4, [x, 18], [x + (x < 10 ? -1.5 : 1.5), 21]);
  });
  make(scene, 'sch_paper', 16, 12, (c) => {
    poly(c, ink, [1, 2, 14, 0.5, 15, 10, 2, 11.5]);
    poly(c, '#e8dcb8', [2, 3, 13.5, 1.5, 14, 9.5, 3, 10.5]);
    for (let k = 0; k < 3; k++) line(c, '#8a9a9a', 0.7, [4, 4 + k * 2.2], [12, 3.2 + k * 2.2]);
  });
  make(scene, 'sch_book', 16, 12, (c) => {
    rbox(c, ink, 1, 1, 14, 10, 1.5);
    rbox(c, '#a84b3c', 2, 2, 6, 8, 1);
    rbox(c, '#3f6b62', 8, 2, 6, 8, 1);
    line(c, '#efe5c4', 1, [8, 2], [8, 10]);
  });
  make(scene, 'sch_mat', 90, 50, (c, w, h) => {
    rbox(c, ink, 0, 0, w, h, 5);
    rbox(c, '#4d6a8a', 2, 2, w - 4, h - 4, 4);
    for (let x = 30; x < w; x += 30) line(c, '#33496a', 1.6, [x, 3], [x, h - 3]);
    line(c, '#8fb0d0', 1.2, [5, 5], [w - 6, 5]);
    dot(c, '#2c3d55', w * 0.7, h * 0.6, 9, 5);
  });
  make(scene, 'sch_hoop', 40, 16, (c, w, h) => {
    rbox(c, ink, 4, 0, w - 8, 7, 1.5);
    rbox(c, '#e6dfc4', 5.5, 1, w - 11, 5, 1);
    box(c, '#a84b3c', w / 2 - 5, 2, 10, 3);
    c.beginPath();
    c.arc(w / 2, 10.5, 4.5, 0, turn);
    c.strokeStyle = '#e0702c';
    c.lineWidth = 1.8;
    c.stroke();
  });
  make(scene, 'sch_ball', 14, 14, (c) => {
    dot(c, ink, 7, 7, 6.5);
    dot(c, '#d8732f', 7, 7, 5.3);
    line(c, ink, 0.8, [1.8, 7], [12.2, 7]);
    line(c, ink, 0.8, [7, 1.8], [7, 12.2]);
    dot(c, '#f5a86a', 5, 5, 1.2);
  });
  make(scene, 'sch_tray', 22, 16, (c) => {
    rbox(c, ink, 1, 1, 20, 14, 2);
    rbox(c, '#77a3b0', 2, 2, 18, 12, 2);
    dot(c, P.bone[4], 8, 8, 4);
    dot(c, '#c9a05a', 8, 8, 2);
    rbox(c, '#e6dfc4', 14, 4, 4, 8, 1);
  });
  make(scene, 'sch_bottle', 10, 14, (c) => {
    rbox(c, ink, 2, 3, 6, 10, 2);
    rbox(c, '#c9873a', 3, 4, 4, 8, 1.5);
    rbox(c, '#e6dfc4', 3, 1, 4, 3, 1);
  });
  make(scene, 'sch_trophy', 48, 24, (c, w, h) => {
    rbox(c, ink, 0, 0, w, h, 2);
    rbox(c, P.dark[2], 2, 2, w - 4, h - 4, 1.5);
    rbox(c, '#1d3540', 4, 4, w - 8, h - 8, 1);
    for (let k = 0; k < 4; k++) {
      dot(c, '#e0b44c', 10 + k * 9.5, h / 2, 3);
      box(c, '#a3792e', 9 + k * 9.5, h / 2 + 2, 2, 4);
    }
    line(c, '#cfeeff55', 1, [6, 6], [14, h - 6]);
  });
  make(scene, 'sch_pyre', 44, 44, (c, w) => paintPyre(c, w));
  make(scene, 'sch_locker0', 30, 20, (c, w, h) => paintLocker(c, w, h, 0));
  make(scene, 'sch_locker1', 30, 20, (c, w, h) => paintLocker(c, w, h, 1));
  make(scene, 'sch_step', 104, 34, (c, w, h) => {
    rbox(c, ink, 0, 0, w, h, 4);
    rbox(c, '#5f6c66', 2, 2, w - 4, h - 4, 3);
    rbox(c, '#7f8b80', 4, 3, w - 8, h - 12, 2);
    line(c, '#b8c3a6', 1.2, [6, 5], [w - 7, 5]);
    for (let x = 16; x < w - 8; x += 22) line(c, '#3e4a47', 1, [x, 4], [x - 2, h - 9]);
    mossy(c, seed(4), 4, h - 12, w - 8, 8, 6);
  });
}

// =====================================================================
// Paredes, suelos interiores y tejados
// =====================================================================

/** Paredes del instituto: ladrillo por fuera, yeso por dentro. */
export function yardWall(scene, p, depth) {
  const vertical = p.h > p.w;
  const len = vertical ? p.h : p.w;
  const brick = p.style === 'brick';
  const key = make(scene, 'sch_wall_' + p.style + '_' + len, len, 16, (c) => {
    const r = seed(len * 131 + (brick ? 7 : 3));
    box(c, ink, 0, 0, len, 16);
    if (brick) {
      if (scene.secret67) {
        const brickwork = scene.textures.get('brickwall').getSourceImage();
        box(c, c.createPattern(brickwork, 'repeat'), 0, 0, len, 16);
      } else for (let x = 1, k = 0; x < len - 1; x += 14, k++) {
        rbox(c, r() < 0.5 ? P.brick[2] : P.brick[3], x, 2 + (k % 2), Math.min(13, len - 1 - x), 6, 1);
        rbox(c, r() < 0.5 ? P.brick[1] : P.brick[2], x + 6 - (k % 2) * 6, 8, Math.min(13, len - 1 - x), 6, 1);
      }
      box(c, '#a5998a', 1, 1, len - 2, 1.5);
      // ventanas: cristal frío en el grosor del muro, alguno roto
      for (let x = 40; x < len - 40; x += 88) {
        rbox(c, ink, x, 3, 40, 10, 1);
        rbox(c, r() < 0.25 ? '#071018' : '#3d6f84', x + 2, 4.5, 36, 7, 1);
        line(c, '#a8e0ee', 1, [x + 4, 6], [x + 14, 6]);
        line(c, ink, 1, [x + 20, 4], [x + 20, 12]);
      }
    } else {
      box(c, '#55706a', 1, 2, len - 2, 12);
      box(c, '#7e9b88', 1, 2, len - 2, 5);
      box(c, '#b8c7a4', 1, 2, len - 2, 1.4);
      box(c, '#2f4744', 1, 12, len - 2, 2);
      for (let k = 0; k < len / 30; k++) dot(c, '#3c5550aa', r() * len, 5 + r() * 6, 2 + r() * 6, 1 + r());
    }
  }, { keep: false, k: 1 });
  const img = scene.add.image(p.x + p.w / 2, p.y + p.h / 2, key).setDepth(depth);
  if (vertical) img.setRotation(Math.PI / 2);
}

function plank(c, x, y, w, h, pal, r) {
  // Tarima de tablas largas: juntas finas y vetas, no ladrillos
  box(c, pal[1], x, y, w, h);
  for (let yy = y; yy < y + h; yy += 10) {
    const tone = r() < 0.5 ? pal[2] : pal[1];
    box(c, tone, x, yy, w, 10);
    box(c, pal[3] + '55', x, yy, w, 1.2);
    box(c, pal[0] + 'aa', x, yy + 9, w, 1);
    for (let xx = x + r() * 180; xx < x + w; xx += 150 + r() * 110) box(c, pal[0] + 'cc', xx, yy, 1.2, 10);
    for (let k = 0; k < w / 50; k++) {
      const vx = x + r() * w;
      box(c, pal[0] + '44', vx, yy + 3 + r() * 4, 12 + r() * 26, 0.8);
    }
  }
}
function checker(c, x, y, w, h, a, b, s) {
  box(c, ink, x, y, w, h);
  for (let yy = 0; yy < h; yy += s) for (let xx = 0; xx < w; xx += s) {
    box(c, ((xx + yy) / s) % 2 ? a : b, x + xx + 1, y + yy + 1, Math.min(s, w - xx) - 2, Math.min(s, h - yy) - 2);
  }
}

function paintRoomFloor(c, room, r) {
  const { x, y, w, h, type } = room;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  if (type === 'corridor') {
    box(c, '#33423f', x, y, w, h);
    for (let k = 0; k < (w * h) / 60; k++) dot(c, k % 3 ? '#4a5c56' : '#7a8a7a', x + r() * w, y + r() * h, 0.8 + r() * 1.6);
    for (const yy of [y + 6, y + h - 10]) for (let xx = x; xx < x + w; xx += 32) box(c, ((xx - x) / 32) % 2 ? '#2a3633' : '#5d6e62', xx, yy, 31, 4);
    box(c, '#ffffff08', x, y + h / 2 - 14, w, 28);
  } else if (type === 'classroom') {
    plank(c, x, y, w, h, ['#37272c', '#764537', '#87523c', '#b67750'], r);
  } else if (type === 'hall') {
    checker(c, x, y, w, h, '#9aa58c', '#3d5552', 32);
  } else if (type === 'gym') {
    plank(c, x, y, w, h, ['#4a2f22', '#a0623f', '#b8743f', '#e6a66a'], r);
    c.strokeStyle = '#ece0a8aa';
    c.lineWidth = 2;
    c.strokeRect(x + 30, y + 26, w - 60, h - 52);
    c.beginPath();
    c.arc(x + w / 2, y + h / 2, 44, 0, turn);
    c.stroke();
    line(c, '#ece0a8aa', 2, [x + w / 2, y + 26], [x + w / 2, y + h - 26]);
    for (const sx of [x + 30, x + w - 30]) {
      c.beginPath();
      c.arc(sx, y + h / 2, 70, sx < x + w / 2 ? -1.2 : Math.PI - 1.2, sx < x + w / 2 ? 1.2 : Math.PI + 1.2);
      c.stroke();
    }
  } else if (type === 'library') {
    box(c, '#24392f', x, y, w, h);
    for (let k = 0; k < (w * h) / 40; k++) dot(c, k % 2 ? '#2f4a3a' : '#1c2e26', x + r() * w, y + r() * h, 1 + r() * 2.5);
    c.strokeStyle = '#a8864a55';
    c.lineWidth = 3;
    c.strokeRect(x + 14, y + 14, w - 28, h - 28);
  } else if (type === 'canteen') {
    checker(c, x, y, w, h, '#b4a683', '#6e7f73', 28);
  } else {
    checker(c, x, y, w, h, '#8fa6a6', '#6f8a8e', 24);
  }
  // Suciedad, hojas que ha metido el viento y agua bajo las goteras
  for (let k = 0; k < (w * h) / 5000; k++) glow(c, x + r() * w, y + r() * h, 20 + r() * 40, '#0610188a');
  for (let k = 0; k < (w * h) / 2600; k++) leaf(c, x + r() * w, y + r() * h, r() * turn, 3 + r() * 4, 1 + r() * 1.5, k % 3 ? '#9fa74588' : '#d76a3688');
  if (r() < 0.6) {
    const px = x + w * (0.2 + r() * 0.6);
    const py = y + h * (0.2 + r() * 0.6);
    dot(c, '#0b2a3a99', px, py, 18 + r() * 14, 9 + r() * 7);
    line(c, '#9fe6ff55', 1, [px - 8, py - 2], [px + 5, py - 3]);
  }
  c.restore();
}

/** Luz de luna que entra por las ventanas del muro exterior. */
function moonShafts(c, hs, r) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const room of hs.rooms) {
    if (room.type === 'corridor') continue;
    const top = room.y - hs.y <= hs.wt + 1;
    const bottom = room.y + room.h >= hs.y + hs.h - hs.wt - 1;
    if (!top && !bottom) continue;
    for (let x = room.x + 30; x < room.x + room.w - 40; x += 88) {
      if (r() < 0.3) continue;
      const y0 = top ? room.y : room.y + room.h;
      const dir = top ? 1 : -1;
      const g = fade(c, 0, y0, 0, y0 + dir * 120, '#9fd6ff26', '#9fd6ff00');
      poly(c, g, [x + 4, y0, x + 40, y0, x + 70, y0 + dir * 120, x + 30, y0 + dir * 120]);
    }
  }
  c.restore();
}

function hole(c, r, x, y, s) {
  const pts = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * turn;
    const d = s * (0.65 + r() * 0.45);
    pts.push(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7);
  }
  poly(c, '#04080d', pts, 4);
  for (let k = -1; k <= 1; k++) line(c, P.dark[2], 3, [x - s * 0.8, y + k * s * 0.35], [x + s * 0.8, y + k * s * 0.35]);
  line(c, P.dark[1], 2.4, [x - s * 0.2, y - s * 0.6], [x - s * 0.1, y + s * 0.6]);
}

function tileRows(c, x, y, w, h, pal, r, flip) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  box(c, pal[0], x, y, w, h);
  for (let row = 0; row * 23 < h + 23; row++) {
    for (let jx = -1; jx * 40 < w + 40; jx++) {
      const tx = x + jx * 40 + (row % 2) * 20;
      const ty = y + row * 23 + r() * 4;
      const col = flip ? 1 : 2;
      poly(c, pal[col + (r() > 0.6 ? 1 : 0)], [tx, ty + 32, tx + 1, ty + 4, tx + 7, ty, tx + 37, ty + 1, tx + 40, ty + 6, tx + 40, ty + 32], 3);
      path(c, pal[col + 2], [tx + 5, ty + 7, tx + 8, ty + 3, tx + 36, ty + 4, tx + 19, ty + 6], 2);
      if (r() < 0.18) path(c, pal[0], [tx + 18, ty + 1, tx + 21, ty + 12, tx + 24, ty + 9, tx + 27, ty + 17], 2);
    }
  }
  c.restore();
}

/** Tejado a dos aguas con la cumbrera a lo largo del pabellón (como las casas del bosque). */
function gable(c, w, h, pal, r) {
  rbox(c, ink, 0, 0, w, h, 9);
  const ridge = h / 2;
  for (const side of [0, 1]) {
    c.save();
    if (side) {
      c.translate(0, h);
      c.scale(1, -1);
    }
    tileRows(c, 7, 7, w - 14, ridge - 7, pal, r, side === 1);
    c.restore();
  }
  for (let x = 4; x < w - 8; x += 39) {
    box(c, ink, x, ridge - 12, 43, 24);
    box(c, pal[2], x + 2, ridge - 9, 39, 16);
    box(c, pal[4], x + 4, ridge - 8, 35, 4);
  }
  for (const x of [6, w - 6]) {
    path(c, ink, [x, 6, x, h - 6], 12);
    path(c, '#704339', [x, 7, x, h - 7], 6);
  }
}

function skylight(c, x, y, w, h) {
  rbox(c, ink, x - 3, y - 3, w + 6, h + 6, 4);
  rbox(c, '#2b5a6a', x, y, w, h, 2);
  for (let k = 1; k < 3; k++) line(c, ink, 1.4, [x + (w * k) / 3, y], [x + (w * k) / 3, y + h]);
  line(c, '#9fd6d0aa', 1.6, [x + 3, y + 3], [x + w * 0.3, y + h - 3]);
  glow(c, x + w / 2, y + h / 2, w * 0.7, '#7fd8ff22');
}

function chimney(c, x, y) {
  box(c, ink, x, y, 40, 46);
  box(c, P.brick[2], x + 4, y + 4, 32, 38);
  box(c, P.brick[3], x + 4, y + 4, 32, 10);
  box(c, ink, x + 10, y + 16, 20, 18);
  box(c, P.bone[3], x + 2, y + 1, 36, 5);
}

function roofAulario(c, w, h, r, hs) {
  gable(c, w, h, P.slate, r);
  const ridge = h / 2;
  for (let x = 90; x < w - 90; x += 150) {
    for (const y of [ridge - 120, ridge + 70]) if (r() < 0.75) skylight(c, x + r() * 30, y, 54, 42);
  }
  chimney(c, 60, ridge - 70);
  chimney(c, w - 100, ridge + 28);
  for (let k = 0; k < 3; k++) hole(c, r, 120 + r() * (w - 240), 50 + r() * (h - 100), 22 + r() * 18);
  mossy(c, r, 10, 10, w - 20, h - 20, Math.round(w / 6));
  // Espadaña con la campana sobre el vestíbulo
  const cx = hs.rooms.filter((q) => q.type === 'hall').reduce((s, q) => s + q.x + q.w / 2, 0) / 2 - hs.x;
  box(c, ink, cx - 26, ridge - 30, 52, 60);
  box(c, P.brick[2], cx - 22, ridge - 26, 44, 52);
  box(c, P.brick[3], cx - 22, ridge - 26, 44, 10);
  box(c, '#05090f', cx - 12, ridge - 12, 24, 26);
  dot(c, ink, cx, ridge, 9);
  dot(c, '#d6a645', cx, ridge, 7);
  dot(c, '#ffe7a3', cx - 2, ridge - 2, 2.5);
  // Rótulo cerámico sobre la entrada principal
  const sw = 172;
  rbox(c, ink, cx - sw / 2, h - 40, sw, 30, 4);
  rbox(c, '#e8dcb5', cx - sw / 2 + 3, h - 37, sw - 6, 24, 3);
  c.strokeStyle = '#2c4a7a';
  c.lineWidth = 1.5;
  c.strokeRect(cx - sw / 2 + 7, h - 33, sw - 14, 16);
  c.font = '800 15px Georgia, serif';
  c.textAlign = 'center';
  c.fillStyle = '#2c4a7a';
  c.fillText('INSTITUTO', cx, h - 19.5);
  dot(c, '#7a3a2f66', cx + 40, h - 24, 9, 5);
}

function roofGym(c, w, h, r, odd) {
  rbox(c, ink, 0, 0, w, h, 10);
  // Bóveda de chapa: degradado de cilindro, nervios y óxido
  box(c, fade(c, 0, 6, 0, h - 6, '#8fb0b4', '#5d7a86', '#3b5160', '#24343f', '#16222b'), 6, 6, w - 12, h - 12);
  for (let x = 10; x < w - 8; x += 14) {
    line(c, '#0c161ecc', 2, [x, 7], [x, h - 7]);
    line(c, '#b7d0ce66', 1, [x + 2, 8], [x + 2, h * 0.45]);
  }
  for (let k = 0; k < 22; k++) {
    const x = 10 + r() * (w - 20);
    box(c, fade(c, 0, 0, 0, h, '#a5502a00', '#a5502a77', '#6b302055'), x, 8 + r() * h * 0.3, 4 + r() * 8, h * (0.3 + r() * 0.5));
  }
  rbox(c, ink, 16, h / 2 - 16, w - 32, 32, 4);
  rbox(c, '#3f7a7a88', 19, h / 2 - 13, w - 38, 26, 3);
  for (let x = 30; x < w - 30; x += 28) line(c, '#0b161c', 1.6, [x, h / 2 - 13], [x, h / 2 + 13]);
  line(c, '#bff0eeaa', 1.4, [22, h / 2 - 10], [w - 24, h / 2 - 10]);
  if (odd) {
    // Chapa vieja y cristal armado. El cielo se refleja en los paños intactos.
    for (let x=20; x<w-42; x+=28) {
      const y=h/2-12;
      box(c,fade(c,x,y,x+12,y+24,'#142433','#588693','#192f44'),x,y,25,24);
      path(c,'#d7f6ff42',[x,y+18,x+15,y,x+22,y,x+2,y+24,x,y+24]);
      if(r()<.25) path(c,'#0c1820',[x+3,y,x+18,y+12,x+11,y+15,x+16,y+24],1);
    }
    for (const x of [w*.23,w*.68]) {
      const y=h*.24;
      box(c,'#05081377',x+6,y+9,52,40,4);
      box(c,fade(c,x,y,x,y+40,'#99a5a4','#3d515d','#111c28'),x,y,52,40,3);
      for(let j=5;j<37;j+=5) {
        box(c,'#101c24',x+4,y+j,44,3);
        box(c,'#b3c5cb',x+4,y+j+3,44,.8);
      }
    }
    return;
  }
  hole(c, r, w * 0.72, h * 0.28, 20);
  mossy(c, r, 8, h * 0.6, w - 16, h * 0.35, Math.round(w / 9));
}

function roofLibrary(c, w, h, r) {
  // Tejado a cuatro aguas de teja
  rbox(c, ink, 0, 0, w, h, 9);
  const d = h / 2 - 6;
  const shapes = [
    [[6, 6], [w - 6, 6], [w - 6 - d, h / 2], [6 + d, h / 2]],
    [[6, h - 6], [w - 6, h - 6], [w - 6 - d, h / 2], [6 + d, h / 2]],
  ];
  shapes.forEach((pts, side) => {
    c.save();
    c.beginPath();
    pts.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    c.clip();
    if (side) {
      c.translate(0, h);
      c.scale(1, -1);
    }
    tileRows(c, 6, 6, w - 12, h / 2 - 6, P.clay, r, side === 1);
    c.restore();
  });
  for (const [sx, sign] of [[6, 1], [w - 6, -1]]) {
    c.save();
    c.beginPath();
    c.lineTo(sx, 6);
    c.lineTo(sx + sign * d, h / 2);
    c.lineTo(sx, h - 6);
    c.closePath();
    c.clip();
    c.translate(sx, h / 2);
    c.rotate(sign > 0 ? -Math.PI / 2 : Math.PI / 2);
    tileRows(c, -h / 2, -1, h, d + 2, P.clay, r, sign < 0);
    c.restore();
  }
  for (const [a, b] of [[[6, 6], [6 + d, h / 2]], [[w - 6, 6], [w - 6 - d, h / 2]], [[6, h - 6], [6 + d, h / 2]], [[w - 6, h - 6], [w - 6 - d, h / 2]], [[6 + d, h / 2], [w - 6 - d, h / 2]]]) {
    line(c, ink, 10, a, b);
    line(c, P.clay[2], 5, a, b);
    line(c, P.clay[4], 1.4, a, b);
  }
  for (const x of [w * 0.32, w * 0.62]) {
    rbox(c, ink, x - 20, h - 64, 40, 34, 4);
    rbox(c, P.clay[1], x - 17, h - 61, 34, 28, 3);
    rbox(c, '#1d3540', x - 11, h - 52, 22, 16, 2);
    glow(c, x, h - 44, 22, '#ffc05433');
  }
  mossy(c, r, 10, 10, w - 20, h - 20, Math.round(w / 7));
}

function roofFlat(c, w, h, r) {
  rbox(c, ink, 0, 0, w, h, 6);
  // Pretil de ladrillo y cubierta de tela asfáltica con grava
  for (let x = 4, k = 0; x < w - 4; x += 14, k++) {
    box(c, k % 2 ? P.brick[2] : P.brick[3], x, 4, 13, 8);
    box(c, k % 2 ? P.brick[1] : P.brick[2], x, h - 12, 13, 8);
  }
  for (let y = 12, k = 0; y < h - 12; y += 14, k++) {
    box(c, k % 2 ? P.brick[2] : P.brick[1], 4, y, 8, 13);
    box(c, k % 2 ? P.brick[1] : P.brick[2], w - 12, y, 8, 13);
  }
  box(c, '#1f2a30', 12, 12, w - 24, h - 24);
  for (let y = 14; y < h - 14; y += 26) box(c, '#26343a', 12, y, w - 24, 2);
  for (let k = 0; k < (w * h) / 26; k++) dot(c, ['#2e3c42', '#3d4b4e', '#6b5a48', '#2a363c'][k % 4], 12 + r() * (w - 24), 12 + r() * (h - 24), 0.8 + r() * 1.4);
  line(c, P.bone[2], 1.4, [6, 5], [w - 7, 5]);
  for (let k = 0; k < 4; k++) dot(c, '#1a242a', 30 + r() * (w - 60), 30 + r() * (h - 60), 20 + r() * 30, 10 + r() * 14, r() * turn);
  // Extractores de la cocina y una máquina de aire con su ventilador
  for (const [x, y] of [[40, 34], [96, 34]]) {
    rbox(c, ink, x, y, 40, 30, 3);
    rbox(c, P.steel[2], x + 2, y + 2, 36, 26, 2);
    for (let k = 0; k < 5; k++) line(c, P.steel[0], 1.4, [x + 6, y + 6 + k * 4.5], [x + 34, y + 6 + k * 4.5]);
  }
  rbox(c, ink, w - 110, h - 90, 70, 56, 4);
  rbox(c, P.steel[3], w - 107, h - 87, 64, 50, 3);
  dot(c, ink, w - 75, h - 62, 19);
  dot(c, P.steel[1], w - 75, h - 62, 16);
  for (let k = 0; k < 4; k++) line(c, P.steel[3], 3, [w - 75, h - 62], [w - 75 + Math.cos(k * 1.57 + 0.4) * 14, h - 62 + Math.sin(k * 1.57 + 0.4) * 14]);
  for (let k = 0; k < 2; k++) {
    const px = 60 + r() * (w - 140);
    const py = h * 0.45 + r() * h * 0.3;
    dot(c, '#0c2a3a', px, py, 30, 14);
    line(c, '#9fe6ff66', 1.2, [px - 14, py - 3], [px + 6, py - 5]);
  }
  chimney(c, w * 0.45, 22);
  mossy(c, r, 12, 12, w - 24, h - 24, Math.round(w / 8));
}

function roofInfirmary(c, w, h, r, atlas) {
  if (!atlas) gable(c, w, h, P.clay, r);
  mossy(c, r, 10, 10, w - 20, h - 20, 26);
  const x = 40;
  const y = h / 2 + 30;
  rbox(c, ink, x - 4, y - 4, 48, 48, 5);
  rbox(c, P.bone[3], x, y, 40, 40, 3);
  box(c, '#2f7a4c', x + 15, y + 6, 10, 28);
  box(c, '#2f7a4c', x + 6, y + 15, 28, 10);
  box(c, '#7fc89a', x + 16, y + 7, 3, 26);
}

/**
 * Pabellón: sombra, suelo interior (zona por zona), escalones de las puertas y
 * tejado. Devuelve el tejado, que se aclara al entrar (como en el bosque).
 */
export function schoolBuilding(scene, hs, DEPTH) {
  const { x, y, w, h } = hs;
  scene.add.image(x + w / 2 + 22, y + h / 2 + 26, 'shadow').setDisplaySize(w * 1.18, h * 1.4).setDepth(DEPTH.SHADOW).setAlpha(0.85);
  const floor = make(scene, 'sch_floor_' + hs.id + '_' + x + '_' + y, w, h, (c) => {
    const r = seed(x * 31 + y * 17 + hs.id);
    box(c, '#0a1218', 0, 0, w, h);
    c.save();
    c.translate(-x, -y);
    for (const room of hs.rooms) {
      paintRoomFloor(c, room, r);
      if (scene.secret67) oddFloor(scene, c, room);
    }
    moonShafts(c, hs, r);
    c.restore();
  }, { keep: false, k: 1 });
  scene.add.image(x + w / 2, y + h / 2, floor).setDepth(DEPTH.DECOR + 0.5);
  for (const d of hs.doors) {
    const vertical = d.h > d.w;
    let mx = d.x + d.w / 2;
    let my = d.y + d.h / 2;
    let rot = 0;
    if (vertical) {
      const left = d.x === x;
      mx = left ? d.x - 17 : d.x + d.w + 17;
      rot = left ? -Math.PI / 2 : Math.PI / 2;
    } else {
      const top = d.y === y;
      my = top ? d.y - 17 : d.y + d.h + 17;
      rot = top ? Math.PI : 0;
    }
    scene.add.image(mx, my, 'sch_step').setDisplaySize((vertical ? d.h : d.w) + 8, 30).setRotation(rot).setDepth(DEPTH.DECOR + 0.6);
  }
  const rw = w + 20;
  const rh = h + 20;
  const detail = scene.secret67 ? Math.min(2,2048/rw) : 1;
  const roof = make(scene, 'sch_roof_' + (scene.secret67 ? '67_' : '') + hs.type + '_' + hs.id + '_' + w + 'x' + h + '_' + x, rw, rh, (c) => {
    const r = seed(w * 127 + h * 61 + hs.id * 7 + x);
    const atlas = scene.secret67 && hs.type !== 'gym' && oddRoof(scene, c, hs, rw, rh);
    if (hs.type === 'aulario' && !atlas) roofAulario(c, rw, rh, r, { ...hs, x: x - 10 });
    else if (hs.type === 'gym') {
      roofGym(c, rw, rh, r, scene.secret67);
      if (scene.secret67) patina(scene, c, rw, rh);
    } else if (hs.type === 'infirmary') roofInfirmary(c, rw, rh, r, atlas);
    else if (!atlas && hs.type === 'library') roofLibrary(c, rw, rh, r);
    else if (!atlas && hs.type === 'canteen') roofFlat(c, rw, rh, r);
  }, { keep: false, k: detail });
  return scene.add.image(x + w / 2, y + h / 2, roof).setDisplaySize(rw,rh).setDepth(DEPTH.CANOPY + 1);
}

// =====================================================================
// Suelo exterior: hierba del bosque, senderos, asfalto y hormigón
// =====================================================================

function pattern(size, draw) {
  const c = canvas(size);
  draw(c, size);
  return c.canvas;
}
let surfaces;
function yardSurfaces() {
  return (surfaces ||= {
    asphalt: pattern(256, (c, s) => {
      const r = seed(5151);
      box(c, '#26343a', 0, 0, s, s);
      for (let k = 0; k < 2600; k++) dot(c, k % 4 ? '#1d2a30' : '#3a4a4e', r() * s, r() * s, 0.6 + r() * 1.3);
      for (let k = 0; k < 18; k++) {
        const x = r() * s;
        const y = r() * s;
        for (const dx of [0, x < 40 ? s : -s]) for (const dy of [0, y < 40 ? s : -s]) dot(c, '#2f3f45aa', x + dx, y + dy, 10 + r() * 30, 6 + r() * 14, r() * turn);
      }
    }),
    concrete: pattern(128, (c, s) => {
      const r = seed(717);
      box(c, '#5a6461', 0, 0, s, s);
      for (let k = 0; k < 700; k++) dot(c, k % 3 ? '#4c5653' : '#77817a', r() * s, r() * s, 0.6 + r());
    }),
  });
}

function strokeLine(c, pts) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 3) c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
  else for (let k = 1; k < pts.length; k++) c.lineTo(pts[k][0], pts[k][1]);
  c.stroke();
}

function chalkSigil(c, x, y) {
  c.save();
  c.translate(x, y);
  c.globalAlpha = 0.5;
  c.strokeStyle = '#e9e4d0';
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, 78, 0, turn);
  c.stroke();
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(0, 0, 70, 0, turn);
  c.stroke();
  // Máscara geométrica y cornamenta del monstruo, trazadas con tiza
  c.lineWidth = 2.6;
  strokeLine(c, [[-16, -6], [16, -6], [0, 26], [-16, -6]]);
  for (const s of [-1, 1]) {
    strokeLine(c, [[s * 10, -8], [s * 22, -34], [s * 40, -48]]);
    strokeLine(c, [[s * 20, -30], [s * 34, -28]]);
    strokeLine(c, [[s * 30, -42], [s * 28, -60]]);
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * turn;
    strokeLine(c, [[Math.cos(a) * 70, Math.sin(a) * 70], [Math.cos(a) * 60, Math.sin(a) * 60]]);
  }
  c.restore();
}

export function paintYardGround(scene, map) {
  prepareSchool(scene);
  const Y = map.yard;
  const { width, height } = map;
  const classic = scene.secret67 && scene.game.registry.get('materials')?.forest;
  const [grass, dirt] = classic || forestGround();
  const { asphalt, concrete } = scene.secret67 ? oddSurfaces(scene, yardSurfaces()) : yardSurfaces();
  const rnd = seed((map.seed ^ 0x5c4f3a) >>> 0 || 7);
  const cracks = [];
  for (const rect of Y.paved) {
    const n = Math.round((rect.w * rect.h) / 26000);
    for (let k = 0; k < n; k++) {
      let x = rect.x + 20 + rnd() * (rect.w - 40);
      let y = rect.y + 20 + rnd() * (rect.h - 40);
      const pts = [[x, y]];
      let a = rnd() * turn;
      for (let s = 0; s < 5 + rnd() * 6; s++) {
        a += (rnd() - 0.5) * 1.4;
        x = Math.max(rect.x + 6, Math.min(rect.x + rect.w - 6, x + Math.cos(a) * (14 + rnd() * 22)));
        y = Math.max(rect.y + 6, Math.min(rect.y + rect.h - 6, y + Math.sin(a) * (14 + rnd() * 22)));
        pts.push([x, y]);
      }
      cracks.push(pts);
    }
  }
  const puddles = Y.paved.flatMap((rect) => Array.from({ length: Math.max(1, Math.round((rect.w * rect.h) / 160000)) }, () => ({
    x: rect.x + 50 + rnd() * (rect.w - 100), y: rect.y + 40 + rnd() * (rect.h - 80), rx: 22 + rnd() * 30, ry: 10 + rnd() * 12,
  })));
  const leaves = Array.from({ length: Math.round((width * height) / 9000) }, () => ({ x: rnd() * width, y: rnd() * height, a: rnd() * turn, s: rnd() }));
  const P0 = Y.court;
  const Q = Y.patio;
  const S = 512;
  const pad = 2;
  const keys = [];
  for (let Y0 = 0; Y0 < height; Y0 += S) {
    for (let X0 = 0; X0 < width; X0 += S) {
      const w = Math.min(S, width - X0);
      const h = Math.min(S, height - Y0);
      const near = (x, y, d) => x + d >= X0 - pad && x - d <= X0 + w + pad && y + d >= Y0 - pad && y - d <= Y0 + h + pad;
      const key = 'sch_ground_' + X0 + '_' + Y0;
      make(scene, key, w + pad * 2, h + pad * 2, (c) => {
        c.translate(pad - X0, pad - Y0);
        box(c, c.createPattern(grass, 'repeat'), X0 - pad, Y0 - pad, w + pad * 2, h + pad * 2);
        for (const m of map.decor?.moss || []) if (near(m.x, m.y, 160)) glow(c, m.x, m.y, 62 * m.s, '#9da74840');
        // Senderos de tierra del bosque
        c.lineCap = c.lineJoin = 'round';
        for (const t of Y.trails) {
          c.strokeStyle = '#253630';
          c.lineWidth = 98;
          strokeLine(c, t);
          c.strokeStyle = c.createPattern(dirt, 'repeat');
          c.lineWidth = 84;
          strokeLine(c, t);
          c.strokeStyle = '#c992602e';
          c.lineWidth = 10;
          strokeLine(c, t);
        }
        // Círculo ritual: tierra pisada y el símbolo en tiza
        const R = Y.ritual;
        if (near(R.x, R.y, 220)) {
          const edge = seed(R.x * 7 + R.y);
          const rim = Array.from({ length: 28 }, (_, k) => {
            const a = (k / 28) * turn;
            const d = 0.84 + edge() * 0.24;
            return [R.x + Math.cos(a) * (R.r + 48) * d, R.y + Math.sin(a) * (R.r + 40) * d];
          });
          poly(c, '#1d2b28', rim.flatMap(([x, y]) => [x + (x - R.x) * 0.06, y + (y - R.y) * 0.06]));
          c.save();
          c.beginPath();
          rim.forEach(([x, y]) => c.lineTo(x, y));
          c.closePath();
          c.clip();
          box(c, c.createPattern(dirt, 'repeat'), R.x - 200, R.y - 200, 400, 400);
          glow(c, R.x, R.y, R.r + 40, '#3a0d1a55');
          c.restore();
          for (const [x, y] of rim) for (let s = 0; s < 3; s++) leaf(c, x, y, -1.6 + (s - 1) * 0.6 + edge() * 0.4, 5 + s * 3, 1.8, s % 2 ? '#558546' : '#2f5a3f', ink);
          if (scene.secret67) chalk67(c, R.x, R.y);
          else chalkSigil(c, R.x, R.y);
        }
        // Caminos de hormigón entre las puertas
        for (const wk of Y.walks) {
          c.strokeStyle = '#14202a';
          c.lineWidth = 76;
          strokeLine(c, wk);
          c.strokeStyle = c.createPattern(concrete, 'repeat');
          c.lineWidth = 66;
          strokeLine(c, wk);
        }
        for (const wk of Y.walks) {
          for (let k = 1; k < wk.length; k++) {
            const [ax, ay] = wk[k - 1];
            const [bx, by] = wk[k];
            const len = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);
            if (!len) continue;
            const ux = (bx - ax) / len;
            const uy = (by - ay) / len;
            for (let s = 24; s < len; s += 44) {
              const px = ax + ux * s;
              const py = ay + uy * s;
              if (!near(px, py, 40)) continue;
              line(c, '#3a4442', 2, [px - uy * 31, py + ux * 31], [px + uy * 31, py - ux * 31]);
            }
          }
        }
        // Asfalto: pista, patio y rellanos
        for (const rect of Y.paved) {
          if (!near(rect.x + rect.w / 2, rect.y + rect.h / 2, Math.max(rect.w, rect.h))) continue;
          rbox(c, '#0f1a20', rect.x - 6, rect.y - 6, rect.w + 12, rect.h + 12, 18);
          c.save();
          c.beginPath();
          if (c.roundRect) c.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
          else c.rect(rect.x, rect.y, rect.w, rect.h);
          c.clip();
          box(c, c.createPattern(asphalt, 'repeat'), rect.x, rect.y, rect.w, rect.h);
          glow(c, rect.x + rect.w * 0.3, rect.y + rect.h * 0.3, Math.max(rect.w, rect.h) * 0.6, '#5f8a9a14');
          c.restore();
          line(c, '#4a5a5a', 2, [rect.x + 10, rect.y + 2], [rect.x + rect.w - 10, rect.y + 2]);
        }
        // Líneas de la pista, desgastadas
        if (near(P0.x + P0.w / 2, P0.y + P0.h / 2, Math.max(P0.w, P0.h))) {
          c.save();
          c.strokeStyle = '#d9c78a8c';
          c.lineWidth = 3;
          c.setLineDash([46, 7, 18, 5]);
          const ix = P0.x + 28;
          const iy = P0.y + 26;
          const iw = P0.w - 56;
          const ih = P0.h - 52;
          c.strokeRect(ix, iy, iw, ih);
          strokeLine(c, [[ix + iw / 2, iy], [ix + iw / 2, iy + ih]]);
          c.beginPath();
          c.arc(ix + iw / 2, iy + ih / 2, 58, 0, turn);
          c.stroke();
          for (const sx of [ix, ix + iw]) {
            const s = sx === ix ? 1 : -1;
            c.strokeRect(s > 0 ? sx : sx - 110, iy + ih / 2 - 52, 110, 104);
            c.beginPath();
            c.arc(sx, iy + ih / 2, Math.min(ih / 2 - 6, 170), s > 0 ? -1.3 : Math.PI - 1.3, s > 0 ? 1.3 : Math.PI + 1.3);
            c.stroke();
          }
          c.restore();
        }
        // Rayuela pintada junto a la entrada del aulario
        const hx = Q.x + Q.w * 0.6;
        const hy = Q.y + 60;
        if (near(hx, hy, 200)) {
          c.save();
          c.strokeStyle = '#e8c36a66';
          c.lineWidth = 2.2;
          c.font = '700 15px Georgia, serif';
          c.fillStyle = '#e8c36a55';
          c.textAlign = 'center';
          let n = 1;
          for (const [col, row, pair] of [[0, 0], [0, 1], [0, 2, 1], [0, 3], [0, 4, 1], [0, 5]]) {
            for (const k of pair ? [-1, 1] : [0]) {
              const bx = hx + k * 20 + col - 20;
              const by = hy + row * 40;
              c.strokeRect(bx, by, 40, 40);
              c.fillText(String(n++), bx + 20, by + 26);
            }
          }
          c.restore();
        }
        // Grietas con hierbas, hojas y charcos que reflejan la luna
        for (const pts of cracks) {
          if (!near(pts[0][0], pts[0][1], 200)) continue;
          c.strokeStyle = '#0a1218';
          c.lineWidth = 2.6;
          strokeLine(c, pts);
          c.strokeStyle = '#4b5d5f88';
          c.lineWidth = 1;
          c.save();
          c.translate(1, 1);
          strokeLine(c, pts);
          c.restore();
          for (let k = 1; k < pts.length; k += 2) {
            const [x, y] = pts[k];
            for (let s = 0; s < 3; s++) leaf(c, x, y, -1.6 + (s - 1) * 0.7, 4 + s * 2, 1.6, s % 2 ? '#558546' : '#93ad59', ink);
          }
        }
        for (const p of puddles) {
          if (!near(p.x, p.y, 80)) continue;
          dot(c, '#0b1c26', p.x, p.y, p.rx + 3, p.ry + 2);
          dot(c, '#173846', p.x, p.y, p.rx, p.ry);
          line(c, '#9fe6ff66', 1.4, [p.x - p.rx * 0.5, p.y - p.ry * 0.2], [p.x + p.rx * 0.2, p.y - p.ry * 0.35]);
        }
        // Alcorques de hormigón bajo los árboles del patio
        for (const t of map.props) {
          if (!t.planter || !near(t.x, t.y, 60)) continue;
          rbox(c, ink, t.x - 36, t.y - 36, 72, 72, 6);
          rbox(c, '#6d756e', t.x - 33, t.y - 33, 66, 66, 5);
          rbox(c, '#2b1f1c', t.x - 26, t.y - 26, 52, 52, 3);
          for (let k = 0; k < 9; k++) leaf(c, t.x - 22 + (k % 3) * 22, t.y - 20 + Math.floor(k / 3) * 20, -1.6 + k * 0.3, 7, 2, k % 2 ? '#558546' : '#93ad59', ink);
          line(c, '#a4ab9c', 1.2, [t.x - 31, t.y - 31], [t.x + 30, t.y - 31]);
        }
        for (const l of leaves) {
          if (!near(l.x, l.y, 20)) continue;
          leaf(c, l.x, l.y, l.a, 3 + l.s * 6, 1 + l.s * 2, l.s < 0.35 ? '#d76a36aa' : l.s < 0.6 ? '#ffac5088' : '#9fa74588');
        }
        // Sombra de los pabellones sobre el suelo
        for (const hs of map.houses) {
          if (!near(hs.x + hs.w / 2, hs.y + hs.h / 2, Math.max(hs.w, hs.h))) continue;
          box(c, fade(c, 0, hs.y + hs.h, 0, hs.y + hs.h + 34, '#010a20aa', '#06132a00'), hs.x + 10, hs.y + hs.h, hs.w + 10, 34);
          box(c, fade(c, hs.x + hs.w, 0, hs.x + hs.w + 26, 0, '#00071a88', '#06132a00'), hs.x + hs.w, hs.y + 10, 26, hs.h + 10);
        }
        // Luz cálida de farolas y hoguera sobre el suelo
        for (const l of map.lights) {
          if (!near(l.x, l.y, l.r)) continue;
          if (map.houses.some((hs) => l.x > hs.x && l.x < hs.x + hs.w && l.y > hs.y && l.y < hs.y + hs.h)) continue;
          const warm = l.kind === 'fire' || l.kind === 'lamp';
          glow(c, l.x, l.y, l.r * 0.8, warm ? '#ff8b3348' : l.kind === 'totem' ? '#fb305830' : '#40c7ff2c');
        }
      }, { keep: false, k: 1 });
      scene.add.image(X0 - pad, Y0 - pad, key).setOrigin(0, 0).setDepth(0);
      keys.push(key);
    }
  }
  return keys;
}
