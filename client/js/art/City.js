// Ciudad derrumbada. Mismo lenguaje que Forest.js y School.js:
// tinta oscura, tres planos de luz de luna y acentos cálidos (fuego, ámbar, óxido).
// Toda la geometría procede de mapgen (map.city). Las torres levantan su fachada
// sur sobre la planta (proyección oblicua) y algunas se inclinan o están partidas.
import { forestGround } from './Forest.js';
import { box, canvas, dot, fade, glow, leaf, path, seed, turn } from './NightArt.js';
import { oddCityProp, oddCitySurfaces, oddFinish, oddGround, oddMoon, oddShopFloorReal, oddShopRoofReal, oddTag, oddTowerReal, oddWallReal } from './City67.js';
import { chalk67 } from './School67.js';
import { paintStreet67 } from './Street67.js';

const ink = '#0a1725';
const K = 2; // las piezas pequeñas se pintan al doble para que sigan nítidas con zoom

const P = {
  concrete: ['#141b22', '#26313a', '#3b464e', '#58666a', '#86928e', '#bfc6ba'],
  brick: ['#2a1418', '#4e2526', '#753a30', '#9c5238', '#c9784e'],
  glass: ['#07121c', '#0f2536', '#1b4058', '#3a7290', '#9fd6e8'],
  tile: ['#202528', '#3c4240', '#676a60', '#a09b86', '#d9d1b3'],
  rust: ['#2c1716', '#6b3020', '#a5502a', '#d27a3a', '#f2b061'],
  steel: ['#16242d', '#2e4552', '#4f6d78', '#86a4a6', '#c7d8cf'],
  olive: ['#1b2116', '#323b25', '#4f5a35', '#76804c', '#a9ad72'],
  moss: ['#173734', '#2f5a3f', '#558546', '#93ad59'],
  amber: '#ffbf5a',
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
/** Maleza que asoma entre el hormigón. */
function weeds(c, r, x, y, w, n) {
  for (let k = 0; k < n; k++) {
    const u = x + r() * w;
    for (let s = 0; s < 3; s++) leaf(c, u, y, -1.6 + (s - 1) * 0.6 + (r() - 0.5) * 0.4, 4 + s * 2 + r() * 3, 1.6, s % 2 ? P.moss[2] : P.moss[3], ink);
  }
}
/** Grietas finas con la luz de la luna en el borde. */
function crack(c, r, x, y, len, a) {
  const pts = [x, y];
  for (let s = 0; s < 5; s++) {
    a += (r() - 0.5) * 1.3;
    x += Math.cos(a) * len / 5;
    y += Math.sin(a) * len / 5;
    pts.push(x, y);
  }
  path(c, ink + 'dd', pts, 1.6);
  c.save();
  c.translate(0.8, 0.8);
  path(c, '#8aa0a044', pts, 0.7);
  c.restore();
}

/** Textura propia; las de cada partida se borran al salir. */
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
// Calle: coches, autobús, vallas, sacos, escombros, socavón y mobiliario
// =====================================================================

const CAR = [
  ['#3d1716', '#7a2a24', '#a8423a', '#d9705e'], // rojo
  ['#13222f', '#244560', '#3a6a8a', '#7fb0c8'], // azul
  ['#2b2f31', '#8d918a', '#c5c8bd', '#eef0e4'], // coche patrulla
  ['#120d0c', '#2a2220', '#47362c', '#6b4a34'], // quemado
];
function paintCar(c, w, h, v) {
  const r = seed(71 + v * 13);
  const pal = CAR[v];
  const burnt = v === 3;
  // ruedas que asoman
  for (const x of [w * 0.2, w * 0.74]) for (const y of [1, h - 5]) rbox(c, '#07090c', x - 6, y, 12, 4, 2);
  rbox(c, ink, 2, 2, w - 4, h - 4, 10);
  rbox(c, pal[1], 3.5, 3.5, w - 7, h - 7, 9);
  rbox(c, pal[2], 5, 5, w - 10, h - 12, 8);
  line(c, pal[3], 1.6, [10, 6], [w - 12, 6]);
  // capó y maletero
  line(c, pal[0] + 'aa', 1.2, [w * 0.24, 5], [w * 0.24, h - 6]);
  line(c, pal[0] + 'aa', 1.2, [w * 0.82, 5], [w * 0.82, h - 6]);
  // cristales (luna delantera agrietada) y techo
  rbox(c, ink, w * 0.27, 6, w * 0.13, h - 12, 3);
  rbox(c, burnt ? '#100b0a' : '#1d3a4d', w * 0.28, 7, w * 0.11, h - 14, 2);
  rbox(c, ink, w * 0.63, 6, w * 0.1, h - 12, 3);
  rbox(c, burnt ? '#100b0a' : '#1d3a4d', w * 0.64, 7, w * 0.08, h - 14, 2);
  rbox(c, pal[1], w * 0.41, 7, w * 0.21, h - 14, 2);
  if (!burnt) {
    line(c, '#9fd6e8aa', 1, [w * 0.3, 9], [w * 0.36, 13], [w * 0.33, h - 10]);
    line(c, '#9fd6e8aa', 0.8, [w * 0.36, 13], [w * 0.39, h - 13]);
  }
  if (v === 2) {
    // barra de luces apagada y franja
    rbox(c, ink, w * 0.47, h / 2 - 6, 9, 12, 2);
    box(c, '#2f5fd0', w * 0.475, h / 2 - 5, 3.5, 10);
    box(c, '#c0392b', w * 0.475 + 4, h / 2 - 5, 3.5, 10);
    box(c, '#2b4a8c', 4, h / 2 - 1.5, w * 0.24, 3);
    box(c, '#2b4a8c', w * 0.74, h / 2 - 1.5, w * 0.22, 3);
  }
  // faros y pilotos
  for (const y of [7, h - 11]) {
    rbox(c, burnt ? '#2a2220' : '#e8e2c8', w - 7, y, 4, 4, 1);
    rbox(c, burnt ? '#2a2220' : '#8a2020', 3, y, 3, 4, 1);
  }
  if (burnt) {
    for (let k = 0; k < 26; k++) dot(c, k % 3 ? '#0a0706aa' : P.rust[2] + 'aa', 6 + r() * (w - 12), 5 + r() * (h - 10), 1 + r() * 3.5);
    glow(c, w * 0.5, h * 0.5, w * 0.3, '#ff6a2a22');
  } else {
    for (let k = 0; k < 8; k++) dot(c, pal[0] + '88', 8 + r() * (w - 16), 6 + r() * (h - 12), 0.8 + r() * 1.6);
    // puerta abierta
    if (v === 0) {
      poly(c, ink, [w * 0.42, h - 4, w * 0.6, h - 4, w * 0.62, h + 0, w * 0.44, h + 0]);
      poly(c, pal[2], [w * 0.43, h - 3.5, w * 0.59, h - 3.5, w * 0.6, h - 0.8, w * 0.45, h - 0.8]);
    }
  }
}

function paintBus(c, w, h) {
  const r = seed(4411);
  for (const x of [w * 0.14, w * 0.78]) for (const y of [0, h - 4]) rbox(c, '#07090c', x - 8, y, 16, 4, 2);
  rbox(c, ink, 2, 2, w - 4, h - 4, 8);
  rbox(c, '#6e3220', 3.5, 3.5, w - 7, h - 7, 7);
  rbox(c, '#a84b2c', 5, 5, w - 10, h - 13, 6);
  box(c, '#d8c9a0', 5, h / 2 - 2, w - 10, 4);
  // techo: rejillas del aire y claraboyas rotas
  for (let k = 0; k < 4; k++) {
    const x = 26 + k * (w - 56) / 3;
    rbox(c, ink, x - 10, h / 2 - 9, 20, 18, 2);
    rbox(c, k === 2 ? '#0b1118' : P.steel[2], x - 8.5, h / 2 - 7.5, 17, 15, 1.5);
    if (k !== 2) for (let s = -5; s <= 5; s += 3) line(c, P.steel[0], 0.8, [x - 6, h / 2 + s], [x + 6, h / 2 + s]);
  }
  rbox(c, ink, w - 22, 6, 14, h - 12, 3);
  rbox(c, '#1d3a4d', w - 20.5, 7.5, 11, h - 15, 2);
  line(c, '#9fd6e8aa', 1, [w - 18, 10], [w - 13, 20], [w - 16, h - 12]);
  for (let k = 0; k < 30; k++) dot(c, k % 2 ? P.rust[1] + 'cc' : '#0a0706aa', 8 + r() * (w - 16), 6 + r() * (h - 12), 1 + r() * 4);
  c.font = '700 9px Arial';
  c.fillStyle = '#ffd9a0aa';
  c.fillText('27', 10, h / 2 + 3.5);
}

function paintBarrier(c, w, h) {
  rbox(c, ink, 0, 1, w, h - 2, 3);
  rbox(c, P.concrete[3], 1.5, 2.5, w - 3, h - 5, 2);
  rbox(c, P.concrete[4], 3, 3.5, w - 6, h / 2 - 3, 2);
  for (let x = 4; x < w - 6; x += 14) {
    poly(c, '#b8332b', [x, h / 2 + 1, x + 7, h / 2 + 1, x + 10, h - 4, x + 3, h - 4]);
    poly(c, '#e8e2c8', [x + 7, h / 2 + 1, x + 14, h / 2 + 1, x + 17, h - 4, x + 10, h - 4]);
  }
  poly(c, ink, [w - 9, 1, w - 1, 1, w - 2, 7]);
}

function paintSandbags(c, w, h) {
  const r = seed(w * 3 + 17);
  rbox(c, '#0d0f0b', 0, 0, w, h, 5);
  for (let row = 0; row < 2; row++) {
    for (let x = 3 + row * 8; x < w - 8; x += 16) {
      dot(c, ink, x + 8, 6 + row * 11, 9, 6);
      dot(c, r() < 0.5 ? P.olive[3] : P.olive[2], x + 8, 5.5 + row * 11, 7.5, 4.8);
      line(c, P.olive[4] + 'aa', 1, [x + 3, 3.5 + row * 11], [x + 11, 3 + row * 11]);
      line(c, P.olive[1], 0.8, [x + 8, 2 + row * 11], [x + 8, 9 + row * 11]);
    }
  }
}

function paintFlood(c, w) {
  const m = w / 2;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * turn + 0.5;
    line(c, ink, 3, [m, m], [m + Math.cos(a) * m * 0.9, m + Math.sin(a) * m * 0.9]);
    line(c, P.steel[3], 1.2, [m, m], [m + Math.cos(a) * m * 0.9, m + Math.sin(a) * m * 0.9]);
  }
  rbox(c, ink, m - 8, m - 6, 16, 12, 2);
  rbox(c, P.steel[1], m - 7, m - 5, 14, 10, 1.5);
  rbox(c, '#fff3c8', m - 5, m - 3.5, 10, 7, 1);
  glow(c, m, m, m, '#fff3c855');
}

function paintTent(c, w, h) {
  const r = seed(611);
  rbox(c, ink, 2, 4, w - 4, h - 8, 6);
  poly(c, P.olive[2], [4, 6, w / 2, 4, w / 2, h - 4, 4, h - 6]);
  poly(c, P.olive[3], [w / 2, 4, w - 4, 6, w - 4, h - 6, w / 2, h - 4]);
  line(c, P.olive[4], 2, [w / 2, 5], [w / 2, h - 5]);
  for (let k = 0; k < 4; k++) line(c, P.olive[1] + 'aa', 1, [8 + k * 9, 8], [6 + k * 9, h - 8]);
  // cruz roja de puesto sanitario
  rbox(c, '#e8e2c8', w * 0.7 - 9, h / 2 - 9, 18, 18, 2);
  box(c, '#b8332b', w * 0.7 - 2.5, h / 2 - 7, 5, 14);
  box(c, '#b8332b', w * 0.7 - 7, h / 2 - 2.5, 14, 5);
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) line(c, '#c9b98a88', 0.8, [x, y], [w / 2 + (x ? 8 : -8), y ? h - 8 : 8]);
  for (let k = 0; k < 10; k++) dot(c, P.olive[0] + '66', 6 + r() * (w - 12), 8 + r() * (h - 16), 1 + r() * 3);
}

function paintCrate(c, w, h, v) {
  rbox(c, ink, 0, 0, w, h, 2);
  rbox(c, v ? P.olive[2] : '#5a4a2c', 2, 2, w - 4, h - 4, 1.5);
  rbox(c, v ? P.olive[3] : '#7a6236', 4, 4, w - 8, h - 8, 1);
  line(c, ink, 1.4, [4, 4], [w - 4, h - 4]);
  c.font = '700 7px Arial';
  c.fillStyle = '#e8e2c8bb';
  c.fillText(v ? 'MÉD' : 'AGUA', 6, h / 2 + 2);
}

function paintDebris(c, w, v) {
  const r = seed(901 + v * 29);
  const m = w / 2;
  dot(c, '#262b2c', m, m + 2, m * 0.92, m * 0.76);
  dot(c, '#3a3f3d', m - 2, m, m * 0.8, m * 0.62);
  for (let k = 0; k < 9; k++) {
    const a = r() * turn;
    const d = r() * m * 0.55;
    const x = m + Math.cos(a) * d;
    const y = m + Math.sin(a) * d;
    const s = m * (0.22 + r() * 0.25);
    const pts = [];
    for (let q = 0; q < 5; q++) {
      const b = (q / 5) * turn + r() * 0.6;
      pts.push(x + Math.cos(b) * s * (0.7 + r() * 0.5), y + Math.sin(b) * s * (0.6 + r() * 0.5));
    }
    poly(c, ink, pts.map((p, i) => p + (i % 2 ? 1.5 : 1)));
    poly(c, k % 3 === 0 ? P.brick[2] : r() < 0.5 ? P.concrete[3] : P.concrete[4], pts);
    line(c, P.concrete[5] + '88', 1, [pts[0], pts[1]], [pts[2], pts[3]]);
  }
  // varillas de hierro retorcidas
  for (let k = 0; k < 3; k++) {
    const x = m + (r() - 0.5) * m;
    const y = m + (r() - 0.5) * m;
    line(c, ink, 2.4, [x, y], [x + (r() - 0.5) * m, y - r() * m * 0.6], [x + (r() - 0.5) * m * 1.2, y - m * 0.5]);
    line(c, P.rust[2], 1, [x, y], [x + (r() - 0.5) * m, y - r() * m * 0.6]);
  }
  weeds(c, r, m - m * 0.6, m + m * 0.55, m * 1.2, 2);
}

function paintCrater(c, w) {
  const r = seed(3301);
  const m = w / 2;
  // placas de asfalto hundidas alrededor del agujero
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * turn + r() * 0.3;
    const d = m * (0.62 + r() * 0.12);
    const x = m + Math.cos(a) * d;
    const y = m + Math.sin(a) * d;
    const s = m * 0.24;
    const pts = [x - s * 0.6, y - s * 0.4, x + s * 0.5, y - s * 0.6, x + s * 0.7, y + s * 0.4, x - s * 0.4, y + s * 0.6];
    poly(c, ink, pts.map((p) => p + 1.5));
    poly(c, r() < 0.5 ? '#2b3a40' : '#34464c', pts);
    line(c, '#5d727466', 1, [pts[0], pts[1]], [pts[2], pts[3]]);
  }
  const g = c.createRadialGradient(m, m + 4, 2, m, m, m * 0.62);
  g.addColorStop(0, '#000000');
  g.addColorStop(0.7, '#05080c');
  g.addColorStop(1, '#16222a');
  dot(c, g, m, m, m * 0.6, m * 0.55);
  // agua estancada al fondo y una tubería rota
  dot(c, '#0d2633', m + 3, m + 6, m * 0.25, m * 0.14);
  line(c, '#9fe6ff55', 1, [m - 4, m + 4], [m + 8, m + 3]);
  line(c, ink, 6, [m - m * 0.6, m - 4], [m - m * 0.2, m - 2]);
  line(c, P.rust[2], 3, [m - m * 0.6, m - 4], [m - m * 0.2, m - 2]);
}

function paintFireBarrel(c, w) {
  const m = w / 2;
  dot(c, ink, m, m, m - 1);
  dot(c, P.rust[2], m, m, m - 3);
  c.beginPath();
  c.arc(m, m, m - 5, 0, turn);
  c.strokeStyle = P.rust[1];
  c.lineWidth = 1.6;
  c.stroke();
  dot(c, '#140806', m, m, m - 6.5);
  for (let k = 0; k < 7; k++) dot(c, k % 2 ? '#ff8a3a' : '#ffd27a', m + Math.cos(k * 2.4) * 4, m + Math.sin(k * 2.4) * 4, 1.6);
  glow(c, m, m, m - 4, '#ff6a2a88');
}

function paintLamp(c, w, lit) {
  const m = w / 2;
  dot(c, ink, m, m, 5.5);
  dot(c, P.steel[2], m, m, 4);
  line(c, ink, 4.5, [m, m], [m + 14, m - 10]);
  line(c, P.steel[3], 2, [m, m], [m + 14, m - 10]);
  rbox(c, ink, m + 10, m - 15, 12, 9, 3);
  rbox(c, lit ? '#ffe2a0' : P.steel[1], m + 11.5, m - 13.5, 9, 6, 2);
  if (lit) glow(c, m + 16, m - 10, 10, '#ffd27a66');
}

function paintFountain(c, w) {
  const r = seed(812);
  const m = w / 2;
  dot(c, ink, m, m, m - 1);
  dot(c, P.concrete[4], m, m, m - 3);
  dot(c, P.concrete[3], m, m, m - 8);
  dot(c, '#0f2430', m, m, m - 10);
  // agua estancada con hojas y musgo
  for (let k = 0; k < 18; k++) {
    const a = r() * turn;
    const d = r() * (m - 14);
    leaf(c, m + Math.cos(a) * d, m + Math.sin(a) * d, r() * turn, 4 + r() * 4, 1.6, r() < 0.5 ? '#d76a36aa' : '#9fa74588');
  }
  line(c, '#9fe6ff55', 1.4, [m - 14, m - 12], [m - 4, m - 16]);
  // estatua cubierta de musgo
  dot(c, ink, m, m, 10);
  dot(c, P.concrete[3], m, m, 8.5);
  dot(c, P.concrete[4], m - 2, m - 2, 4.5);
  for (let k = 0; k < 6; k++) dot(c, k % 2 ? P.moss[2] : P.moss[3], m + (r() - 0.5) * 14, m + (r() - 0.5) * 14, 1.5 + r() * 2);
}

function paintBench(c, w, h, v) {
  rbox(c, ink, 0, 0, w, h, 3);
  for (let k = 0; k < 3; k++) {
    rbox(c, v ? P.steel[2] : '#7a4a2c', 2, 2 + k * (h - 4) / 3, w - 4, (h - 4) / 3 - 1, 1);
    line(c, v ? P.steel[4] : '#b07648', 0.8, [4, 3 + k * (h - 4) / 3], [w - 5, 3 + k * (h - 4) / 3]);
  }
  for (const x of [4, w - 7]) box(c, '#14181c', x, 1, 3, h - 2);
  if (!v) box(c, ink, w * 0.55, 3, 6, h - 6); // un listón partido
}

function paintDumpster(c, w, h, v) {
  const r = seed(51 + v);
  const pal = v ? ['#0f2033', '#1f3e5e', '#2f5d86', '#6c9cc0'] : ['#0f2618', '#1f4a2c', '#2f6b3c', '#6ca878'];
  rbox(c, ink, 1, 1, w - 2, h - 2, 3);
  rbox(c, pal[1], 2.5, 2.5, w - 5, h - 5, 2);
  rbox(c, pal[2], 4, 4, w / 2 - 5, h - 8, 1.5);
  rbox(c, pal[2], w / 2 + 1, 4, w / 2 - 5, h - 8, 1.5);
  line(c, pal[3], 1.1, [6, 5.5], [w / 2 - 3, 5.5]);
  line(c, pal[3], 1.1, [w / 2 + 3, 5.5], [w - 6, 5.5]);
  line(c, ink, 1.4, [w / 2, 3], [w / 2, h - 3]);
  // tapa medio abierta con bolsas asomando
  poly(c, '#0b0f12', [w / 2 + 3, 4, w - 5, 4, w - 7, 11, w / 2 + 5, 11]);
  for (let k = 0; k < 3; k++) dot(c, k % 2 ? '#1c1f22' : '#2a2e30', w / 2 + 10 + k * 7, 8, 4, 3);
  // pintadas
  c.save();
  c.globalAlpha = 0.75;
  line(c, r() < 0.5 ? '#e8c36a' : '#d24a6a', 1.4, [8, h - 9], [12, h - 13], [16, h - 8], [21, h - 13]);
  c.restore();
  for (let k = 0; k < 10; k++) dot(c, P.rust[1] + '99', 4 + r() * (w - 8), 4 + r() * (h - 8), 0.6 + r() * 1.6);
}

function paintFridge(c, w, h) {
  const r = seed(w + 91);
  rbox(c, ink, 0, 0, w, h, 2);
  rbox(c, '#c7d1cc', 1.5, 1.5, w - 3, h - 3, 1.5);
  for (let x = 4; x < w - 26; x += 28) {
    rbox(c, ink, x, 4, 26, h - 10, 1);
    rbox(c, '#1c3a48', x + 1, 5, 24, h - 12, 1);
    for (let k = 0; k < 5; k++) rbox(c, ['#c0392b', '#e8c36a', '#2f6b9a', '#e8e2c8'][Math.floor(r() * 4)] + 'cc', x + 3 + r() * 16, 7 + r() * (h - 18), 4, 3, 0.5);
    line(c, '#cfeeff88', 1, [x + 3, 6], [x + 9, 6]);
  }
}

function paintShelf(c, w, h, v) {
  const r = seed(201 + v * 7 + w);
  rbox(c, ink, 0, 0, w, h, 2);
  rbox(c, P.steel[2], 1.5, 1.5, w - 3, h - 3, 1.5);
  line(c, P.steel[0], 1.2, [2, h / 2], [w - 2, h / 2]);
  const cols = v === 2 ? ['#e8e2c8', '#7fc08a', '#e8e2c8', '#c0d8e0'] : ['#c0392b', '#e8c36a', '#2f6b9a', '#d27a3a', '#7fc08a'];
  for (let x = 3; x < w - 4; x += 5) {
    if (r() < 0.3) continue; // estantes saqueados
    for (const y of [3, h / 2 + 1]) rbox(c, cols[Math.floor(r() * cols.length)], x, y, 4, h / 2 - 4, 0.6);
  }
}

function paintCounter(c, w, h, v) {
  rbox(c, ink, 0, 0, w, h, 2);
  rbox(c, v ? '#5a3424' : '#d9ddd2', 1.5, 1.5, w - 3, h - 3, 1.5);
  rbox(c, v ? '#7a4a2c' : '#eef0e4', 3, 3, w - 6, h - 10, 1);
  box(c, v ? '#3a2016' : '#3f8a64', 2, h - 6, w - 4, 3);
  if (v) {
    // cafetera de bar
    rbox(c, ink, 10, 4, 26, 14, 2);
    rbox(c, P.steel[3], 11, 5, 24, 12, 1.5);
    for (const x of [16, 24, 32]) dot(c, ink, x, 13, 1.6);
  } else {
    rbox(c, ink, w - 30, 5, 18, 12, 1.5);
    rbox(c, '#1d3a4d', w - 29, 6, 16, 10, 1);
    line(c, '#7fc08a', 1, [w - 26, 11], [w - 16, 11]);
  }
}

function paintDesk(c, w, h, v) {
  const r = seed(41 + v);
  rbox(c, ink, 0, 0, w, h, 3);
  rbox(c, v ? '#5a4a3c' : '#4a5560', 1.5, 1.5, w - 3, h - 3, 2);
  rbox(c, ink, 6, 4, 18, 12, 1.5);
  rbox(c, '#0e1d28', 7, 5, 16, 10, 1);
  line(c, '#4fd2ff55', 1, [9, 8], [19, 8]);
  for (let k = 0; k < 3; k++) {
    c.save();
    c.translate(32 + k * 6, 8 + r() * 6);
    c.rotate((r() - 0.5) * 0.8);
    rbox(c, '#e8dcb8', -5, -4, 10, 8, 0.6);
    c.restore();
  }
}

function paintTable(c, w) {
  const m = w / 2;
  dot(c, ink, m, m, m - 1);
  dot(c, '#5a3424', m, m, m - 3);
  dot(c, '#7a4a2c', m - 1, m - 1, m - 6);
  dot(c, '#e8e2c8', m + 3, m - 2, 3);
}

const DIMS = { car: [72, 34], bus: [176, 54], tent: [96, 72], dumpster: [60, 32] };
const TURNS = { car: 1, bus: 1, barrier: 1, sandbag: 1, bench: 1, shelf: 1 }; // se pintan en horizontal y se giran

/** Clave de la textura de una pieza 'cty' (se crea la primera vez). */
function propTexture(scene, p) {
  const v = p.v || 0;
  const L = p.r !== undefined ? 0 : Math.max(p.w, p.h);
  const S = p.r !== undefined ? 0 : Math.min(p.w, p.h);
  switch (p.kind) {
    case 'car': return make(scene, 'cty_car' + v, 72, 34, (c) => paintCar(c, 72, 34, v), { cast: true });
    case 'bus': return make(scene, 'cty_bus', 176, 54, (c) => paintBus(c, 176, 54), { cast: true });
    case 'barrier': return make(scene, 'cty_barrier_' + L, L, S, (c) => paintBarrier(c, L, S), { cast: true });
    case 'sandbag': return make(scene, 'cty_sand_' + L, L, S, (c) => paintSandbags(c, L, S), { cast: true });
    case 'flood': return make(scene, 'cty_flood', 30, 30, (c) => paintFlood(c, 30));
    case 'tent': return make(scene, 'cty_tent', p.w, p.h, (c) => paintTent(c, p.w, p.h), { cast: true });
    case 'crate': return make(scene, 'cty_crate' + v, p.w, p.h, (c) => paintCrate(c, p.w, p.h, v), { cast: true });
    case 'debris': return make(scene, 'cty_debris' + v, 64, 64, (c) => paintDebris(c, 64, v), { cast: true });
    case 'crater': return make(scene, 'cty_crater', 120, 120, (c) => paintCrater(c, 120));
    case 'firebarrel': return make(scene, 'cty_firebarrel', 32, 32, (c) => paintFireBarrel(c, 32), { cast: true });
    case 'lamp': return make(scene, 'cty_lamp' + (p.lit ? 1 : 0), 44, 44, (c) => paintLamp(c, 44, p.lit));
    case 'fountain': return make(scene, 'cty_fountain', 84, 84, (c) => paintFountain(c, 84), { cast: true });
    case 'bench': return make(scene, 'cty_bench' + v, L, S, (c) => paintBench(c, L, S, v), { cast: true });
    case 'dumpster': return make(scene, 'cty_dumpster' + v, 60, 32, (c) => paintDumpster(c, 60, 32, v), { cast: true });
    case 'fridge': return make(scene, 'cty_fridge_' + L, L, S, (c) => paintFridge(c, L, S));
    case 'shelf': return make(scene, 'cty_shelf' + v + '_' + L, L, S, (c) => paintShelf(c, L, S, v), { cast: true });
    case 'counter': return make(scene, 'cty_counter' + v + '_' + L, L, S, (c) => paintCounter(c, L, S, v));
    case 'desk': return make(scene, 'cty_desk' + v, p.w, p.h, (c) => paintDesk(c, p.w, p.h, v), { cast: true });
    case 'table': return make(scene, 'cty_table', 36, 36, (c) => paintTable(c, 36), { cast: true });
    default: return null;
  }
}

/** HUNTED 67: atlas clásico y piezas de calle con materiales propios. */
function oddProp(scene, p, key) {
  const classic = oddCityProp(p);
  if (classic && scene.textures.exists(classic)) return classic;
  const src = scene.textures.get(key).getSourceImage();
  return make(scene, key + '_67', src.width / K, src.height / K, (c, w, h) => {
    paintStreet67(scene, c, p, w, h, src);
    oddFinish(scene, c, w, h);
  }, { cast: scene.textures.exists('cast_' + key), keep: false, k: 3 });
}

/** Dibuja una pieza 'cty' del mapa. Devuelve la llama si la tiene (bidones). */
export function cityProp(scene, p, DEPTH, lights) {
  if (p.kind === 'lamp') p.lit = (lights || []).some((l) => l.kind === 'lamp' && l.x === p.x && l.y === p.y);
  let key = propTexture(scene, p);
  if (!key) return null;
  if (scene.secret67) key = oddProp(scene, p, key);
  const round = p.r !== undefined;
  const cx = round ? p.x : p.x + p.w / 2;
  const cy = round ? p.y : p.y + p.h / 2;
  const turned = !round && TURNS[p.kind] && p.h > p.w;
  let w = round ? p.r * 2 : Math.max(p.w, p.h);
  let h = round ? p.r * 2 : Math.min(p.w, p.h);
  if (!round && !TURNS[p.kind]) {
    w = p.w;
    h = p.h;
  }
  const size = { debris: 2.6, crater: 2.85, firebarrel: 2.5, lamp: 3.6, fountain: 2.8, flood: 3.3, table: 2.25 }[p.kind];
  if (round && size) w = h = p.r * size;
  const ground = p.kind === 'crater';
  if (!ground && p.kind !== 'lamp' && p.kind !== 'flood') {
    const big = p.kind === 'bus' || p.kind === 'tent';
    scene.add.image(cx + 5, cy + 7, 'shadow').setDisplaySize((turned ? h : w) * 1.3 + 8, (turned ? w : h) * 1.45 + 8).setDepth(DEPTH.SHADOW).setAlpha(big ? 0.7 : 0.55);
  }
  const img = scene.add.image(cx, cy, key).setDisplaySize(w, h).setDepth(ground ? DEPTH.DECOR + 0.4 : p.kind === 'lamp' ? DEPTH.STRUCT + 0.6 : DEPTH.STRUCT);
  if (turned) img.setRotation(Math.PI / 2);
  if (p.flip) img.setFlipX(true);
  if (p.kind === 'lamp') img.setRotation(((p.x * 7 + p.y * 3) % 628) / 100);
  if (p.kind === 'flood') img.setRotation(Math.atan2(-(p.sy || 0), -(p.sx || 0)));
  if (p.kind === 'firebarrel') return scene.add.image(cx, cy - 2, 'flame').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.FX).setScale(0.75);
  return null;
}

// =====================================================================
// Decoración pequeña de los interiores (sin colisión)
// =====================================================================

export function prepareCity(scene) {
  prepareIndoor(scene);
  // Taquillas de la comisaría (vista cenital; la puerta mira hacia abajo). Variante 1: con la puerta entornada.
  for (const v of [0, 1]) {
    make(scene, `cty_locker${v}`, 30, 20, (c, w, h) => {
      c.fillStyle = '#0d141b';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#4d6670';
      c.fillRect(1.5, 1.5, w - 3, h - 7);
      c.fillStyle = '#7f9aa3';
      c.fillRect(3, 2.5, w - 6, 1.4);
      c.fillStyle = '#2c3d46';
      c.fillRect(1.5, h - 6, w - 3, 4.5);
      c.fillStyle = '#0d141baa';
      for (let x = 4; x < w - 4; x += 4) c.fillRect(x, 6, 1.4, 4);
      c.fillStyle = '#0d141b';
      c.fillRect(w / 2 - 0.5, h - 6, 1, 4.5);
      c.fillStyle = '#a9b4b8';
      c.fillRect(w * 0.72, h - 5, 2.5, 2);
      if (v) {
        c.fillStyle = '#05090f';
        c.fillRect(w / 2 + 1, h - 6, w / 2 - 3, 4.5);
      }
      c.fillStyle = '#b4503a99';
      c.fillRect(w * 0.2, h * 0.4, 3, 2);
    });
  }
  if (!scene.secret67) return;
  for (const kind of ['can','box','cart','pills','cup','board','step']) {
    const key = 'cty_' + kind;
    const src = scene.textures.get(key).getSourceImage();
    make(scene,key+'_67',src.width/K,src.height/K,(c,w,h)=>{
      if (kind==='box' && scene.textures.exists('crate')) c.drawImage(scene.textures.get('crate').getSourceImage(),0,0,w,h);
      else c.drawImage(src,0,0,w,h);
      oddFinish(scene,c,w,h);
    });
  }
}

function prepareIndoor(scene) {
  if (scene.textures.exists('cty_paper')) return;
  make(scene, 'cty_paper', 16, 12, (c) => {
    poly(c, ink, [1, 2, 14, 0.5, 15, 10, 2, 11.5]);
    poly(c, '#e8dcb8', [2, 3, 13.5, 1.5, 14, 9.5, 3, 10.5]);
    for (let k = 0; k < 3; k++) line(c, '#8a9a9a', 0.7, [4, 4 + k * 2.2], [12, 3.2 + k * 2.2]);
  });
  make(scene, 'cty_can', 12, 12, (c) => {
    rbox(c, ink, 2, 3, 9, 6, 3);
    rbox(c, '#c0392b', 3, 4, 7, 4, 2);
    box(c, '#e8e2c8', 5, 4, 2, 4);
  });
  make(scene, 'cty_box', 18, 16, (c) => {
    rbox(c, ink, 1, 1, 16, 14, 1.5);
    rbox(c, '#a07a4a', 2.5, 2.5, 13, 11, 1);
    line(c, '#6b4a2a', 1, [9, 2.5], [9, 13.5]);
    poly(c, '#c99a5a', [2.5, 2.5, 9, 2.5, 6, 0, 1, 0]);
  });
  make(scene, 'cty_cart', 30, 22, (c) => {
    rbox(c, ink, 2, 3, 24, 16, 2);
    rbox(c, P.steel[3], 3.5, 4.5, 21, 13, 1.5);
    for (let x = 6; x < 24; x += 4) line(c, P.steel[1], 0.8, [x, 5], [x, 17]);
    line(c, ink, 2.4, [26, 5], [29, 3]);
    line(c, ink, 2.4, [26, 17], [29, 19]);
  });
  make(scene, 'cty_pills', 14, 12, (c) => {
    rbox(c, ink, 1, 1, 12, 10, 1.5);
    rbox(c, '#e8e2c8', 2, 2, 10, 8, 1);
    box(c, '#3f8a64', 2, 5, 10, 2);
    dot(c, '#d24a6a', 11, 10, 1.4);
  });
  make(scene, 'cty_cup', 12, 12, (c) => {
    dot(c, ink, 6, 6, 4.8);
    dot(c, '#e8e2c8', 6, 6, 3.6);
    dot(c, '#4a2a1a', 6, 6, 2.2);
  });
  make(scene, 'cty_chair', 22, 22, (c) => {
    rbox(c, ink, 3, 4, 16, 15, 3);
    rbox(c, '#7a4a2c', 4.5, 5.5, 13, 11, 2);
    rbox(c, ink, 2, 1, 18, 5, 2);
    rbox(c, P.steel[2], 3, 2, 16, 3, 1);
  });
  make(scene, 'cty_board', 96, 12, (c, w, h) => {
    rbox(c, ink, 0, 0, w, h, 2);
    rbox(c, '#6a5a44', 1.5, 1.5, w - 3, h - 3, 1.5);
    const r = seed(77);
    for (let k = 0; k < 9; k++) {
      rbox(c, r() < 0.3 ? '#d9b25c' : '#e8dcb8', 4 + k * 10 + r() * 2, 2.5 + r() * 2, 7, 6, 0.5);
      dot(c, '#c0392b', 7.5 + k * 10, 3, 0.8);
    }
  });
  make(scene, 'cty_step', 104, 34, (c, w, h) => {
    rbox(c, ink, 0, 0, w, h, 4);
    rbox(c, P.concrete[3], 2, 2, w - 4, h - 4, 3);
    rbox(c, P.concrete[4], 4, 3, w - 8, h - 12, 2);
    line(c, P.concrete[5], 1.2, [6, 5], [w - 7, 5]);
    for (let x = 16; x < w - 8; x += 22) line(c, P.concrete[1], 1, [x, 4], [x - 2, h - 9]);
  });
}

// =====================================================================
// Paredes y locales con interior (planta baja)
// =====================================================================

/** Paredes de los locales: hormigón con remate claro y escaparates en la fachada. */
export function cityWall(scene, p, depth) {
  const vertical = p.h > p.w;
  const len = vertical ? p.h : p.w;
  const odd = scene.secret67;
  const key = make(scene, 'cty_wall_' + (odd ? '67_' : '') + len, len, 16, (c) => {
    if (odd) {
      oddWallReal(scene, c, len); // 67: ladrillo del atlas
      return;
    }
    const r = seed(len * 131 + 5);
    box(c, ink, 0, 0, len, 16);
    box(c, P.concrete[2], 1, 2, len - 2, 12);
    box(c, P.concrete[3], 1, 2, len - 2, 5);
    box(c, P.concrete[5], 1, 2, len - 2, 1.4);
    box(c, P.concrete[1], 1, 12, len - 2, 2);
    for (let k = 0; k < len / 26; k++) dot(c, P.concrete[1] + 'aa', r() * len, 5 + r() * 6, 2 + r() * 6, 1 + r());
    for (let x = 30; x < len - 30; x += 70) {
      rbox(c, ink, x, 4, 30, 8, 1);
      rbox(c, r() < 0.3 ? '#071018' : '#2f5a6e', x + 1.5, 5, 27, 6, 1);
      line(c, '#a8e0ee', 0.8, [x + 3, 6.5], [x + 11, 6.5]);
    }
  }, { keep: false, k: 1 });
  const img = scene.add.image(p.x + p.w / 2, p.y + p.h / 2, key).setDepth(depth);
  if (vertical) img.setRotation(Math.PI / 2);
}

function shopFloor(c, room, r) {
  const { x, y, w, h, type } = room;
  if (type === 'cafe') {
    box(c, ink, x, y, w, h);
    for (let yy = 0; yy < h; yy += 20) for (let xx = 0; xx < w; xx += 20) box(c, (xx + yy) / 20 % 2 ? '#c9c2a8' : '#1e2224', x + xx, y + yy, 20, 20);
  } else {
    const base = { market: ['#9aa29a', '#b4b9ae'], pharmacy: ['#c8ccc0', '#dadccf'], police: ['#4d5960', '#58656b'] }[type] || ['#777', '#888'];
    const s = type === 'police' ? 40 : 28;
    for (let yy = 0; yy < h; yy += s) for (let xx = 0; xx < w; xx += s) box(c, r() < 0.5 ? base[0] : base[1], x + xx, y + yy, s, s);
    for (let yy = 0; yy <= h; yy += s) box(c, '#0a121866', x, y + yy, w, 1.2);
    for (let xx = 0; xx <= w; xx += s) box(c, '#0a121866', x + xx, y, 1.2, h);
    if (type === 'pharmacy') box(c, '#3f8a64aa', x, y + h - 26, w, 5);
    if (type === 'police') box(c, '#2f5fd088', x, y + h / 2 - 2, w, 4);
  }
  // suciedad, hojas que han entrado y huellas
  for (let k = 0; k < (w * h) / 900; k++) dot(c, '#141a1c44', x + r() * w, y + r() * h, 4 + r() * 16, 2 + r() * 8, r() * turn);
  for (let k = 0; k < 8; k++) leaf(c, x + r() * w, y + h - r() * 40, r() * turn, 4 + r() * 4, 1.6, r() < 0.5 ? '#d76a36aa' : '#9fa74588');
  for (let k = 0; k < 3; k++) crack(c, r, x + r() * w, y + r() * h, 30 + r() * 40, r() * turn);
}

const SIGNS = {
  market: { text: 'SUPERMERCADO', color: '#ff6a5a', bg: '#3a1418' },
  pharmacy: { text: 'FARMACIA', color: '#5aff9a', bg: '#0f2a1c', cross: true },
  police: { text: 'POLICÍA', color: '#7ab8ff', bg: '#101e3a' },
  cafe: { text: 'CAFÉ BAR', color: '#ffbf5a', bg: '#2e1a10' },
};

function shopRoof(c, w, h, r, hs, scene) {
  if (scene.secret67) {
    oddShopRoofReal(scene, c, w, h, r, hs); // 67: tejado del atlas y neón del 67
    return;
  }
  // cubierta plana de grava con peto, máquinas del aire y el rótulo hacia la calle
  rbox(c, ink, 4, 4, w - 8, h - 8, 4);
  rbox(c, P.concrete[3], 6, 6, w - 12, h - 12, 3);
  rbox(c, '#2d363b', 12, 12, w - 24, h - 30, 2);
  for (let k = 0; k < (w * h) / 40; k++) dot(c, r() < 0.5 ? '#3a454a' : '#222a2e', 12 + r() * (w - 24), 12 + r() * (h - 30), 0.6 + r());
  line(c, P.concrete[5], 1.4, [8, 8], [w - 8, 8]);
  for (let k = 0; k < 2 + (w > 300 ? 1 : 0); k++) {
    const ax = 30 + k * 70 + r() * 20;
    const ay = 22 + r() * 20;
    rbox(c, ink, ax, ay, 38, 28, 2);
    rbox(c, P.steel[2], ax + 1.5, ay + 1.5, 35, 25, 1.5);
    dot(c, P.steel[0], ax + 19, ay + 14, 9);
    for (let a = 0; a < 4; a++) line(c, P.steel[3], 1.4, [ax + 19, ay + 14], [ax + 19 + Math.cos(a * 1.57 + 0.4) * 8, ay + 14 + Math.sin(a * 1.57 + 0.4) * 8]);
  }
  // charcos y un agujero en la cubierta
  dot(c, '#0d2633', w * 0.7, h * 0.45, 18, 8);
  line(c, '#9fe6ff55', 1.2, [w * 0.7 - 10, h * 0.45 - 2], [w * 0.7 + 4, h * 0.45 - 4]);
  const hx = w * (hs.left ? 0.78 : 0.22);
  poly(c, '#05080c', [hx - 16, h * 0.3, hx + 10, h * 0.26, hx + 18, h * 0.4, hx - 4, h * 0.46, hx - 18, h * 0.4]);
  weeds(c, r, 14, h - 22, w - 28, 6);
  // rótulo con letras de neón, alguna fundida
  const s = SIGNS[hs.type];
  rbox(c, ink, 14, h - 24, w - 28, 18, 2);
  rbox(c, s.bg, 15.5, h - 22.5, w - 31, 15, 1.5);
  c.font = '800 12px Arial';
  c.textAlign = 'center';
  const letters = s.text.split('');
  const step = Math.min(14, (w - 60) / letters.length);
  const x0 = w / 2 - (step * (letters.length - 1)) / 2;
  letters.forEach((ch, i) => {
    const dead = r() < 0.18;
    c.fillStyle = dead ? '#2a2a2a' : s.color;
    if (!dead) {
      c.shadowColor = s.color;
      c.shadowBlur = 6;
    }
    c.fillText(ch, x0 + i * step, h - 10.5);
    c.shadowBlur = 0;
  });
  if (s.cross) {
    for (const cx of [26, w - 26]) {
      glow(c, cx, h - 15, 14, s.color + '55');
      box(c, s.color, cx - 2.5, h - 22, 5, 14);
      box(c, s.color, cx - 7, h - 17.5, 14, 5);
    }
  }
}

/** Local: suelo, escalones de las puertas y cubierta (se aclara al entrar). */
export function cityShop(scene, hs, DEPTH) {
  const { x, y, w, h } = hs;
  scene.add.image(x + w / 2 + 20, y + h / 2 + 24, 'shadow').setDisplaySize(w * 1.18, h * 1.4).setDepth(DEPTH.SHADOW).setAlpha(0.8);
  const floor = make(scene, 'cty_floor_' + hs.id + '_' + x + '_' + y, w, h, (c) => {
    const r = seed(x * 31 + y * 17 + hs.id + 1);
    box(c, '#0a1218', 0, 0, w, h);
    c.save();
    c.translate(-x, -y);
    for (const room of hs.rooms) if (!(scene.secret67 && oddShopFloorReal(scene, c, room))) shopFloor(c, room, r);
    // luz de la luna que entra por la puerta del escaparate
    for (const d of hs.doors) {
      const cx = d.x + d.w / 2;
      const cy = d.y + d.h / 2;
      glow(c, cx, cy, 90, '#9fd6ff22');
    }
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
    scene.add.image(mx, my, scene.secret67 ? 'cty_step_67' : 'cty_step').setDisplaySize((vertical ? d.h : d.w) + 8, 30).setRotation(rot).setDepth(DEPTH.DECOR + 0.6);
  }
  const rw = w + 20;
  const rh = h + 20;
  const roof = make(scene, 'cty_roof_' + (scene.secret67 ? '67_' : '') + hs.id + '_' + x + '_' + y, rw, rh, (c) => shopRoof(c, rw, rh, seed(w * 127 + h * 61 + hs.id * 7 + 3), hs, scene), { keep: false, k: scene.secret67 ? 2 : 1 });
  return scene.add.image(x + w / 2, y + h / 2, roof).setDisplaySize(rw,rh).setDepth(DEPTH.CANOPY + 1);
}

// =====================================================================
// Torres: fachada sur levantada sobre la planta, azotea y derrumbes
// =====================================================================

const FACADE = [
  { wall: P.brick, win: 'apartment' }, // bloque de pisos con balcones
  { wall: P.glass, win: 'office' }, // oficinas de cristal
  { wall: ['#1d1a1c', '#3a3034', '#5a4a48', '#7a665c', '#a08a74'], win: 'old' }, // edificio antiguo
  { wall: P.tile, win: 'hotel' }, // hotel alicatado
];

function windowCell(c, r, kind, x, y, w, h) {
  const lit = r() < 0.05;
  const warm = P.amber;
  const broken = r() < 0.3;
  const dark = broken ? '#04070b' : kind === 'office' ? '#12304a' : '#0e1c28';
  rbox(c, ink, x - 1, y - 1, w + 2, h + 2, 1);
  if (lit) {
    box(c, warm, x, y, w, h);
    glow(c, x + w / 2, y + h / 2, w * 1.4, warm + '44');
  } else {
    box(c, dark, x, y, w, h);
    if (!broken) line(c, '#9fd6e866', 0.8, [x + 1, y + 1.5], [x + w * 0.6, y + 1.5]);
    else line(c, '#9fd6e844', 0.8, [x + 1, y + h - 1], [x + w * 0.4, y + 2], [x + w * 0.7, y + h - 2]);
  }
  if (kind === 'apartment' && r() < 0.35) {
    // balcón con barandilla y algo colgado
    box(c, ink, x - 3, y + h, w + 6, 3);
    box(c, P.concrete[4], x - 3, y + h, w + 6, 1.4);
    if (r() < 0.3) box(c, ['#c0392b', '#e8e2c8', '#2f6b9a'][Math.floor(r() * 3)] + 'cc', x + 2, y + h + 2, 5, 5);
  }
  if (!lit && r() < 0.12) {
    // hollín de un incendio por encima de la ventana
    c.save();
    c.globalAlpha = 0.55;
    path(c, '#050505', [x - 2, y, x + w / 2, y - 14 - r() * 10, x + w + 2, y]);
    c.restore();
  }
}

function paintFacade(c, r, p, x0, top, s, kind) {
  // cuadrilátero de la fachada sur: del borde inferior de la azotea al suelo
  const st = FACADE[p.v];
  const { w, h, lift } = p;
  const yTop = top + h; // borde inferior de la azotea
  const yBot = top + lift + h; // pie de la fachada
  const quad = [x0 + s, yTop, x0 + s + w, yTop, x0 + w, yBot, x0, yBot];
  poly(c, ink, quad);
  c.save();
  path(c, '#000', quad);
  c.clip();
  box(c, fade(c, 0, yTop, 0, yBot, st.wall[2], st.wall[1]), x0 - Math.abs(s), yTop, w + 2 * Math.abs(s), lift);
  // plantas y ventanas (siguen la inclinación de la fachada)
  const floorH = 22;
  const floors = Math.max(1, Math.floor((lift - 30) / floorH));
  const at = (u, v) => [x0 + s * (1 - v) + u * w, yTop + v * lift];
  for (let f = 0; f < floors; f++) {
    const v0 = (4 + f * floorH) / lift;
    const [lx, ly] = at(0, v0);
    line(c, st.wall[0] + 'aa', 1.2, [lx, ly - 3], [lx + w, ly - 3]);
    const cols = Math.max(1, Math.floor((w - 16) / 22));
    const gap = (w - 16) / cols;
    for (let k = 0; k < cols; k++) {
      const [wx, wy] = at((8 + k * gap + 4) / w, v0);
      if (kind === 'office') {
        box(c, k % 2 ? '#12304a' : '#0f2638', wx - 4, wy - 2, gap, floorH - 2);
        if (r() < 0.06) box(c, P.amber + 'cc', wx - 4, wy - 2, gap, floorH - 2);
        if (r() < 0.25) line(c, '#9fd6e866', 0.8, [wx - 2, wy], [wx + gap * 0.6, wy + floorH * 0.7]);
      } else windowCell(c, r, st.win, wx, wy, gap - 9, floorH - 9);
    }
    if (kind === 'office') for (let k = 0; k <= cols; k++) {
      const [mx, my] = at((8 + k * gap) / w - 4 / w, v0);
      box(c, P.steel[2], mx, my - 2, 1.6, floorH);
    }
  }
  if (kind === 'hotel') {
    // rótulo vertical de HOTEL, con una letra caída
    const [hx, hy] = at(0.08, 0.08);
    rbox(c, ink, hx, hy, 14, Math.min(64, lift * 0.6), 2);
    c.font = '800 10px Arial';
    c.textAlign = 'center';
    'HOTEL'.split('').forEach((ch, i) => {
      if (i === 3) return;
      c.fillStyle = r() < 0.7 ? '#ff6a5a' : '#3a1a1a';
      c.fillText(ch, hx + 7, hy + 11 + i * 11);
    });
  }
  // planta baja: persianas metálicas con pintadas
  const gy = yBot - 30;
  box(c, '#0c1116', x0, gy - 2, w, 3);
  for (let x = x0 + 6; x < x0 + w - 30; x += 44) {
    rbox(c, ink, x, gy + 2, 34, 26, 1);
    rbox(c, P.steel[2], x + 1, gy + 3, 32, 24, 1);
    for (let yy = gy + 5; yy < gy + 26; yy += 3) box(c, P.steel[1], x + 1, yy, 32, 1);
    if (r() < 0.5) {
      c.save();
      c.globalAlpha = 0.8;
      const col = ['#d24a6a', '#e8c36a', '#7ab8ff', '#e8e2c8'][Math.floor(r() * 4)];
      line(c, col, 2, [x + 4, gy + 18], [x + 9, gy + 10], [x + 14, gy + 20], [x + 20, gy + 9], [x + 26, gy + 17]);
      c.restore();
    } else if (r() < 0.3) box(c, '#04070b', x + 4, gy + 14, 26, 13); // persiana reventada
  }
  // grietas y manchas de humedad
  for (let k = 0; k < Math.max(2, w / 80); k++) crack(c, r, x0 + r() * w, yTop + r() * lift, 20 + r() * 40, 1.2 + r());
  for (let k = 0; k < 4; k++) dot(c, '#00000033', x0 + r() * w, yTop + r() * lift, 6 + r() * 20, 10 + r() * 30);
  // enredaderas que suben desde la acera
  for (let k = 0; k < w / 70; k++) {
    let vx = x0 + r() * w;
    let vy = yBot;
    const len = 20 + r() * lift * 0.6;
    for (let q = 0; q < len; q += 5) {
      vx += (r() - 0.5) * 4;
      vy -= 5;
      leaf(c, vx, vy, -1.6 + (r() - 0.5) * 2, 5 + r() * 3, 2, r() < 0.5 ? P.moss[2] : P.moss[1], ink);
    }
  }
  // sombra de la cornisa y luz rasante en la base
  box(c, fade(c, 0, yTop, 0, yTop + 14, '#000000aa', '#00000000'), x0 - Math.abs(s), yTop, w + 2 * Math.abs(s), 14);
  box(c, fade(c, 0, yBot - 10, 0, yBot, '#00000000', '#00000066'), x0 - Math.abs(s), yBot - 10, w + 2 * Math.abs(s), 10);
  c.restore();
  line(c, ink, 2, [quad[0], quad[1]], [quad[6], quad[7]]);
  line(c, ink, 2, [quad[2], quad[3]], [quad[4], quad[5]]);
}

function paintRoofTop(c, r, p, x0, top, s) {
  const { w, h, v } = p;
  const X = x0 + s;
  rbox(c, ink, X - 2, top - 2, w + 4, h + 4, 2);
  const tone = [P.concrete[2], '#2a3540', '#2e2a2c', P.tile[1]][v];
  rbox(c, tone, X, top, w, h, 1);
  // peto con luz de luna en el borde norte y oeste
  c.save();
  c.lineWidth = 5;
  c.strokeStyle = [P.concrete[3], P.steel[2], '#4a3e3c', P.tile[2]][v];
  c.strokeRect(X + 2.5, top + 2.5, w - 5, h - 5);
  c.restore();
  line(c, P.concrete[5] + 'aa', 1.4, [X + 2, top + h - 2], [X + 2, top + 2], [X + w - 2, top + 2]);
  // grava y manchas
  for (let k = 0; k < (w * h) / 60; k++) dot(c, r() < 0.5 ? '#ffffff0d' : '#0000001a', X + 6 + r() * (w - 12), top + 6 + r() * (h - 12), 0.6 + r() * 1.2);
  for (let k = 0; k < 3; k++) dot(c, '#0d2633', X + 20 + r() * (w - 40), top + 20 + r() * (h - 40), 8 + r() * 16, 4 + r() * 8);
  // instalaciones de la azotea según el tipo de edificio
  const things = Math.max(2, Math.floor((w * h) / 22000));
  for (let k = 0; k < things; k++) {
    const ax = X + 16 + r() * (w - 70);
    const ay = top + 16 + r() * (h - 64);
    const pick = (k + v) % 4;
    if (pick === 0) {
      // depósito de agua
      dot(c, ink, ax + 18, ay + 18, 17);
      dot(c, P.rust[1], ax + 18, ay + 18, 15);
      dot(c, P.rust[2], ax + 16, ay + 16, 11);
      c.beginPath();
      c.arc(ax + 18, ay + 18, 15, 0, turn);
      c.strokeStyle = P.rust[0];
      c.lineWidth = 1.2;
      c.stroke();
    } else if (pick === 1) {
      // máquina del aire acondicionado
      rbox(c, ink, ax, ay, 40, 28, 2);
      rbox(c, P.steel[2], ax + 1.5, ay + 1.5, 37, 25, 1.5);
      dot(c, P.steel[0], ax + 20, ay + 14, 9);
      for (let a = 0; a < 4; a++) line(c, P.steel[3], 1.3, [ax + 20, ay + 14], [ax + 20 + Math.cos(a * 1.57 + 0.4) * 8, ay + 14 + Math.sin(a * 1.57 + 0.4) * 8]);
    } else if (pick === 2) {
      // caseta de la escalera
      rbox(c, ink, ax, ay, 44, 34, 2);
      rbox(c, P.concrete[3], ax + 1.5, ay + 1.5, 41, 31, 1.5);
      box(c, P.concrete[1], ax + 1.5, ay + 26, 41, 6);
      rbox(c, '#04070b', ax + 14, ay + 26, 14, 7, 1);
    } else {
      // antena y parabólica
      line(c, ink, 3, [ax, ay + 30], [ax + 26, ay + 4]);
      line(c, P.steel[3], 1.2, [ax, ay + 30], [ax + 26, ay + 4]);
      for (let q = 0; q < 4; q++) line(c, P.steel[3], 1, [ax + 6 + q * 5, ay + 24 - q * 5], [ax + 12 + q * 5, ay + 30 - q * 5]);
      dot(c, ink, ax + 34, ay + 26, 9, 7, 0.6);
      dot(c, '#c9cfc4', ax + 34, ay + 26, 7.5, 5.5, 0.6);
    }
  }
  if (v === 3 && w > 150 && h > 150) {
    // piscina vacía del hotel con agua de lluvia en el fondo
    const px = X + w * 0.5 - 40;
    const py = top + h * 0.5 - 26;
    rbox(c, ink, px - 3, py - 3, 86, 58, 4);
    rbox(c, '#7aa0a0', px, py, 80, 52, 3);
    rbox(c, '#2a4a52', px + 5, py + 5, 70, 42, 2);
    dot(c, '#0d2633', px + 50, py + 34, 22, 9);
    line(c, '#9fe6ff66', 1.2, [px + 36, py + 32], [px + 54, py + 30]);
  }
  for (let k = 0; k < 4; k++) leaf(c, X + 8 + r() * (w - 16), top + h - 8 - r() * 20, -1.6 + (r() - 0.5), 6 + r() * 6, 2, r() < 0.5 ? P.moss[2] : P.moss[3], ink);
}

/** Esquina derrumbada: hueco dentado con forjados a la vista y escombros. */
function paintBreak(c, r, p, x0, top, s, rubble) {
  const { w, h, lift } = p;
  const right = (p.x + p.y) % 2 === 0;
  const X = x0 + s;
  const bw = w * (0.35 + r() * 0.2);
  const bh = h * (0.4 + r() * 0.25);
  const cx = right ? X + w : X;
  const sx = right ? -1 : 1;
  const pts = [cx, top - 2];
  const n = 7;
  for (let k = 1; k < n; k++) {
    const t = k / n;
    pts.push(cx + sx * bw * t * (0.8 + r() * 0.4), top + bh * (1 - t) * (0.7 + r() * 0.5) + r() * 6);
  }
  pts.push(cx + sx * bw, top - 2);
  // el hueco deja ver los forjados de abajo, más oscuros
  c.save();
  path(c, '#000', [cx, top - 2, ...pts.slice(2), cx, top + bh]);
  c.globalCompositeOperation = 'destination-out';
  path(c, '#000', [cx, top - 2, ...pts.slice(2)]);
  c.restore();
  c.save();
  path(c, '#000', [cx, top - 2, ...pts.slice(2)]);
  c.clip();
  box(c, '#11161b', Math.min(cx, cx + sx * bw) - 4, top - 4, bw + 8, bh + lift);
  for (let k = 1; k < 5; k++) {
    const yy = top + k * 18;
    box(c, P.concrete[2], Math.min(cx, cx + sx * bw), yy, bw, 4);
    for (let q = 0; q < bw; q += 9) line(c, P.rust[2], 0.8, [Math.min(cx, cx + sx * bw) + q, yy], [Math.min(cx, cx + sx * bw) + q + (r() - 0.5) * 6, yy - 6]);
  }
  for (let k = 0; k < 14; k++) dot(c, r() < 0.5 ? P.concrete[3] : P.brick[2], cx + sx * r() * bw * 0.8, top + bh * 0.2 + r() * bh * 0.6, 2 + r() * 5, 1.5 + r() * 3, r() * turn);
  if (rubble) {
    c.drawImage(rubble,Math.min(cx,cx+sx*bw),top-8,bw,bh);
    box(c,fade(c,0,top,0,top+bh,'#120b2033','#05091ada'),Math.min(cx,cx+sx*bw),top,bw,bh);
  }
  c.restore();
  path(c, ink, pts, 2.4);
  path(c, P.concrete[5] + '88', pts.map((v, i) => v + (i % 2 ? 1.5 : 0)), 1);
}

/** Cara lateral que aparece cuando la torre se inclina. */
function paintSide(c, p, x0, top, s) {
  if (!s) return;
  const { w, h, lift } = p;
  const leftSide = s > 0;
  const bx = leftSide ? x0 : x0 + w;
  const quad = [bx + s, top, bx + s, top + h, bx, top + lift + h, bx, top + lift];
  poly(c, ink, quad);
  path(c, FACADE[p.v].wall[1], quad.map((v, i) => v + (i % 2 ? 0 : leftSide ? 1 : -1)));
  for (let f = 1; f < lift / 22; f++) line(c, '#00000066', 1, [bx + s * (1 - f * 22 / lift), top + f * 22], [bx + s * (1 - f * 22 / lift), top + h + f * 22]);
}

/**
 * Torre: una textura con azotea y fachada. La franja inferior de la fachada se
 * dibuja bajo los jugadores; el resto, por encima (tapa lo que hay detrás).
 * Devuelve la zona que se aclara cuando el jugador local queda detrás.
 */
export function cityTower(scene, p, DEPTH) {
  const pad = 6;
  const s = Math.round(p.lean * p.lift * 0.28);
  const x0 = pad + Math.max(0, -s);
  const TW = p.w + Math.abs(s) + 2 * pad;
  const TH = p.h + p.lift + 2 * pad;
  const kind = FACADE[p.v].win;
  const odd = scene.secret67;
  const key = make(scene, 'cty_tower_' + (odd ? '67_' : '') + p.x + '_' + p.y, TW, TH, (c) => {
    const r = seed(p.x * 73 + p.y * 37 + p.v * 11 + 1);
    if (odd) {
      // 67: ladrillo, sillería y tejados de teja o pizarra de sus atlas
      oddTowerReal(scene, c, p, x0, pad, s, r);
      if (p.broken) paintBreak(c, r, p, x0, pad, s, scene.textures.exists('rubble0') && scene.textures.get('rubble0').getSourceImage());
      return;
    }
    paintSide(c, p, x0, pad, s);
    paintFacade(c, r, p, x0, pad, s, kind);
    paintRoofTop(c, r, p, x0, pad, s);
    if (p.broken) paintBreak(c, r, p, x0, pad, s);
  }, { keep: false, k: 1 });
  const left = p.x - x0;
  const top = p.y - p.lift - pad;
  // sombra larga hacia el sureste (la luna está al noroeste)
  scene.add.image(p.x + p.w / 2 + 28, p.y + p.h / 2 + 30, 'shadow').setDisplaySize(p.w * 1.3 + 30, p.h * 1.3 + 40).setDepth(DEPTH.SHADOW).setAlpha(0.85);
  const strip = Math.min(48, p.h - 8);
  const cut = pad + p.lift + p.h - strip;
  scene.add.image(left, top, key).setOrigin(0, 0).setCrop(0, cut, TW, TH - cut).setDepth(DEPTH.STRUCT);
  const upper = scene.add.image(left, top, key).setOrigin(0, 0).setCrop(0, 0, TW, cut).setDepth(DEPTH.CANOPY + 0.5 + (p.y + p.h) / 100000);
  return { img: upper, x0: left - 10, x1: left + TW + 10, y0: top - 14, y1: p.y + 18 };
}

// =====================================================================
// Suelo: asfalto, aceras, plaza, helipuerto y solares
// =====================================================================

function pattern(size, draw) {
  const c = canvas(size);
  draw(c, size);
  return c.canvas;
}
let surfaces;
function citySurfaces() {
  return (surfaces ||= {
    asphalt: pattern(256, (c, s) => {
      const r = seed(6161);
      box(c, '#1f2b31', 0, 0, s, s);
      for (let k = 0; k < 2800; k++) dot(c, k % 4 ? '#18242a' : '#33434a', r() * s, r() * s, 0.6 + r() * 1.3);
      for (let k = 0; k < 16; k++) {
        const x = r() * s;
        const y = r() * s;
        for (const dx of [0, x < 40 ? s : -s]) for (const dy of [0, y < 40 ? s : -s]) dot(c, '#2a3a40aa', x + dx, y + dy, 10 + r() * 30, 6 + r() * 14, r() * turn);
      }
    }),
    walk: pattern(64, (c, s) => {
      const r = seed(818);
      box(c, '#4d5856', 0, 0, s, s);
      for (let y = 0; y < s; y += 16) for (let x = 0; x < s; x += 16) {
        box(c, r() < 0.5 ? '#56625f' : '#4a5553', x + 1, y + 1, 14, 14);
        if (r() < 0.12) box(c, '#2f3836', x + 1, y + 1, 14, 14); // baldosa suelta
      }
    }),
    lot: pattern(128, (c, s) => {
      const r = seed(919);
      box(c, '#2c2f2e', 0, 0, s, s);
      for (let k = 0; k < 600; k++) dot(c, k % 3 ? '#252827' : '#3d413f', r() * s, r() * s, 0.6 + r() * 1.6);
      for (let k = 0; k < 40; k++) dot(c, k % 2 ? '#5a3a30aa' : '#46504eaa', r() * s, r() * s, 1 + r() * 3, 1 + r() * 2, r() * turn);
    }),
    pad: pattern(128, (c, s) => {
      const r = seed(929);
      box(c, '#454e4c', 0, 0, s, s);
      for (let k = 0; k < 500; k++) dot(c, k % 3 ? '#3e4745' : '#58625f', r() * s, r() * s, 0.6 + r());
      box(c, '#2a3231', 0, 0, s, 1.5);
      box(c, '#2a3231', 0, 0, 1.5, s);
    }),
  });
}

function strokeLine(c, pts) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k < pts.length; k++) c.lineTo(pts[k][0], pts[k][1]);
  c.stroke();
}

/** Símbolo de Mergo pintado con espray rojo alrededor del Tótem. */
function spraySigil(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = '#b8243acc';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, 0, 80, 0, turn);
  c.stroke();
  c.lineWidth = 5;
  strokeLine(c, [[-18, -6], [18, -6], [0, 28], [-18, -6]]);
  for (const s of [-1, 1]) {
    strokeLine(c, [[s * 10, -8], [s * 22, -34], [s * 42, -50]]);
    strokeLine(c, [[s * 20, -30], [s * 36, -28]]);
    strokeLine(c, [[s * 30, -42], [s * 28, -62]]);
  }
  // goterones de pintura
  for (let k = 0; k < 14; k++) {
    const a = r() * turn;
    const px = Math.cos(a) * 80;
    const py = Math.sin(a) * 80;
    line(c, '#b8243a99', 2, [px, py], [px, py + 4 + r() * 10]);
  }
  c.restore();
}

/** Flecha pintada con espray hacia el punto de evacuación. */
function sprayArrow(c, x, y, a) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.globalAlpha = 0.85;
  c.strokeStyle = '#ff8a3a';
  c.lineWidth = 6;
  strokeLine(c, [[-26, 0], [20, 0]]);
  strokeLine(c, [[8, -12], [22, 0], [8, 12]]);
  c.restore();
  c.save();
  c.globalAlpha = 0.8;
  c.font = '800 13px Arial';
  c.textAlign = 'center';
  c.fillStyle = '#ff8a3a';
  c.fillText('EVAC', x, y + 26);
  c.restore();
}

export function paintCityGround(scene, map) {
  prepareCity(scene);
  const Cc = map.city;
  const { width, height } = map;
  const odd = scene.secret67;
  const [grass, dirt] = (odd && oddGround(scene)) || forestGround();
  const S = odd ? oddCitySurfaces(scene, citySurfaces()) : citySurfaces();
  const rnd = seed((map.seed ^ 0x6c17a3) >>> 0 || 11);
  const SW = Cc.SW;
  const evac = Cc.blocks[Cc.evac];
  const pad = Cc.pad || { x: evac.x + evac.w / 2, y: evac.y + evac.h / 2 };
  // grietas, baches, manchas de aceite y alcantarillas en las calles
  const marks = [];
  for (const st of Cc.streets) {
    const n = Math.round((st.w * st.h) / 30000);
    for (let k = 0; k < n; k++) marks.push({ kind: rnd() < 0.6 ? 'crack' : rnd() < 0.5 ? 'oil' : 'hole', x: st.x + 12 + rnd() * (st.w - 24), y: st.y + 12 + rnd() * (st.h - 24), a: rnd() * turn, s: rnd() });
  }
  const covers = [];
  for (const x of Cc.xs) for (const y of Cc.ys) if (rnd() < 0.6) covers.push({ x: x + 30 + rnd() * 68, y: y + 30 + rnd() * 68 });
  const puddles = Array.from({ length: Math.round((width * height) / 160000) }, () => {
    const st = Cc.streets[Math.floor(rnd() * Cc.streets.length)];
    return { x: st.x + 20 + rnd() * (st.w - 40), y: st.y + 20 + rnd() * (st.h - 40), rx: 18 + rnd() * 26, ry: 8 + rnd() * 10 };
  });
  // flechas EVAC en algunos cruces, apuntando al helipuerto
  const arrows = [];
  for (const x of Cc.xs) for (const y of Cc.ys) {
    if (rnd() > 0.42) continue;
    const cx = x + SW / 2;
    const cy = y + SW / 2;
    if ((cx - pad.x) * (cx - pad.x) + (cy - pad.y) * (cy - pad.y) < 400 * 400) continue;
    arrows.push({ x: cx + (rnd() - 0.5) * 30, y: cy + (rnd() - 0.5) * 30, a: Math.atan2(pad.y - cy, pad.x - cx) });
  }
  const leaves = Array.from({ length: Math.round((width * height) / 12000) }, () => ({ x: rnd() * width, y: rnd() * height, a: rnd() * turn, s: rnd() }));
  const tags = Array.from({ length: 6 }, () => {
    const st = Cc.streets[Math.floor(rnd() * Cc.streets.length)];
    return { x: st.x + 30 + rnd() * (st.w - 60), y: st.y + 30 + rnd() * (st.h - 60), a: (rnd() - 0.5) * 0.6 };
  });
  const scorch = map.props.filter((p) => p.type === 'cty' && ((p.kind === 'car' && p.v === 3) || p.kind === 'bus' || p.kind === 'firebarrel'));
  const shrine = Cc.shrineAt;

  const SZ = 512;
  const edge = 2;
  for (let Y0 = 0; Y0 < height; Y0 += SZ) {
    for (let X0 = 0; X0 < width; X0 += SZ) {
      const w = Math.min(SZ, width - X0);
      const h = Math.min(SZ, height - Y0);
      const near = (x, y, d) => x + d >= X0 - edge && x - d <= X0 + w + edge && y + d >= Y0 - edge && y - d <= Y0 + h + edge;
      const nearRect = (r, d = 0) => r.x + r.w + d >= X0 && r.x - d <= X0 + w && r.y + r.h + d >= Y0 && r.y - d <= Y0 + h;
      const key = 'cty_ground_' + X0 + '_' + Y0;
      make(scene, key, w + edge * 2, h + edge * 2, (c) => {
        c.translate(edge - X0, edge - Y0);
        c.lineCap = c.lineJoin = 'round';
        // calzada
        box(c, c.createPattern(S.asphalt, 'repeat'), X0 - edge, Y0 - edge, w + edge * 2, h + edge * 2);
        // manzanas: acera, bordillo y lo que haya dentro
        for (const B of Cc.blocks) {
          if (!nearRect(B, 10)) continue;
          rbox(c, '#0d1418', B.x - 4, B.y - 4, B.w + 8, B.h + 8, 10);
          rbox(c, '#6d7672', B.x - 2, B.y - 2, B.w + 4, B.h + 4, 9); // bordillo
          box(c, c.createPattern(S.walk, 'repeat'), B.x, B.y, B.w, B.h);
          const I = { x: B.x + 24, y: B.y + 24, w: B.w - 48, h: B.h - 48 };
          if (B.role === 'plaza') {
            rbox(c, '#16241e', I.x - 3, I.y - 3, I.w + 6, I.h + 6, 12);
            c.save();
            c.beginPath();
            if (c.roundRect) c.roundRect(I.x, I.y, I.w, I.h, 10);
            else c.rect(I.x, I.y, I.w, I.h);
            c.clip();
            box(c, c.createPattern(grass, 'repeat'), I.x, I.y, I.w, I.h);
            c.restore();
            c.lineCap = 'butt'; // los paseos acaban en el bordillo, sin invadir la calle
            for (const wk of Cc.walks || []) {
              c.strokeStyle = '#1c2622';
              c.lineWidth = 64;
              strokeLine(c, wk);
              c.strokeStyle = c.createPattern(S.walk, 'repeat');
              c.lineWidth = 56;
              strokeLine(c, wk);
            }
            const cx = B.x + Math.round(B.w / 32) * 16;
            const cy = B.y + Math.round(B.h / 32) * 16;
            dot(c, '#1c2622', cx, cy, 78);
            dot(c, c.createPattern(S.walk, 'repeat'), cx, cy, 72);
            c.lineCap = 'round';
          } else if (B.role === 'evac') {
            box(c, c.createPattern(S.pad, 'repeat'), I.x, I.y, I.w, I.h);
            // helipuerto: círculo amarillo, la H y el texto de evacuación
            c.save();
            c.strokeStyle = '#e8c36acc';
            c.lineWidth = 8;
            c.beginPath();
            c.arc(pad.x, pad.y, 92, 0, turn);
            c.stroke();
            c.fillStyle = '#e8e2c8d0';
            box(c, '#e8e2c8d0', pad.x - 30, pad.y - 40, 14, 80);
            box(c, '#e8e2c8d0', pad.x + 16, pad.y - 40, 14, 80);
            box(c, '#e8e2c8d0', pad.x - 16, pad.y - 7, 32, 14);
            c.font = '800 18px Arial';
            c.textAlign = 'center';
            c.fillStyle = '#e8c36aaa';
            c.fillText('EVACUACIÓN', pad.x, pad.y + 132);
            c.restore();
            // plazas de aparcamiento borradas
            for (let x = I.x + 12; x < I.x + I.w - 12; x += 52) line(c, '#d9d1b344', 2, [x, I.y + 6], [x, I.y + 50]);
          } else if (B.role === 'shrine' || B.role === 'ruin') {
            box(c, c.createPattern(dirt, 'repeat'), I.x, I.y, I.w, I.h);
            for (let k = 0; k < (I.w * I.h) / 2200; k++) dot(c, rnd() < 0.5 ? '#3d464888' : '#5a3a30aa', I.x + rnd() * I.w, I.y + rnd() * I.h, 2 + rnd() * 6, 1.5 + rnd() * 4, rnd() * turn);
            weeds(c, rnd, I.x, I.y + I.h - 4, I.w, Math.round(I.w / 30));
          } else {
            box(c, c.createPattern(S.lot, 'repeat'), I.x, I.y, I.w, I.h);
          }
          // malas hierbas en la junta del bordillo
          weeds(c, rnd, B.x + 4, B.y + B.h - 2, B.w - 8, Math.round(B.w / 90));
        }
        // líneas de la calzada y pasos de cebra
        for (const st of Cc.streets) {
          if (!nearRect(st, 20)) continue;
          const vert = st.dir === 'v';
          c.save();
          c.strokeStyle = '#d9c78a77';
          c.lineWidth = 3;
          c.setLineDash([26, 22]);
          if (vert) strokeLine(c, [[st.x + SW / 2, st.y], [st.x + SW / 2, st.y + st.h]]);
          else strokeLine(c, [[st.x, st.y + SW / 2], [st.x + st.w, st.y + SW / 2]]);
          c.restore();
        }
        // los cruces se limpian (sin líneas) y llevan pasos de cebra
        for (const x of Cc.xs) for (const y of Cc.ys) {
          if (!near(x + SW / 2, y + SW / 2, SW + 40)) continue;
          box(c, c.createPattern(S.asphalt, 'repeat'), x + 4, y + 4, SW - 8, SW - 8);
          for (let k = 0; k < 6; k++) {
            const o = 12 + k * 18;
            box(c, '#d9d1b355', x + o, y - 26, 10, 22);
            box(c, '#d9d1b355', x + o, y + SW + 4, 10, 22);
            box(c, '#d9d1b355', x - 26, y + o, 22, 10);
            box(c, '#d9d1b355', x + SW + 4, y + o, 22, 10);
          }
        }
        for (const m of marks) {
          if (!near(m.x, m.y, 60)) continue;
          if (m.kind === 'crack') crack(c, rnd, m.x, m.y, 40 + m.s * 50, m.a);
          else if (m.kind === 'oil') dot(c, '#0a0f12aa', m.x, m.y, 10 + m.s * 18, 6 + m.s * 9, m.a);
          else {
            dot(c, '#0b1116', m.x, m.y, 9 + m.s * 10, 6 + m.s * 7, m.a);
            dot(c, '#33434a', m.x - 1, m.y - 1, 9 + m.s * 10, 6 + m.s * 7, m.a);
            dot(c, '#0b1116', m.x, m.y, 7 + m.s * 9, 4.5 + m.s * 6, m.a);
          }
        }
        for (const m of covers) {
          if (!near(m.x, m.y, 20)) continue;
          dot(c, ink, m.x, m.y, 11);
          dot(c, '#3e4a4c', m.x, m.y, 9.5);
          for (let k = -6; k <= 6; k += 3) line(c, '#2a3436', 1, [m.x - 7, m.y + k], [m.x + 7, m.y + k]);
        }
        for (const p of puddles) {
          if (!near(p.x, p.y, 60)) continue;
          dot(c, '#0b1c26', p.x, p.y, p.rx + 3, p.ry + 2);
          dot(c, '#173846', p.x, p.y, p.rx, p.ry);
          line(c, '#9fe6ff66', 1.4, [p.x - p.rx * 0.5, p.y - p.ry * 0.2], [p.x + p.rx * 0.2, p.y - p.ry * 0.35]);
        }
        for (const p of scorch) {
          const cx = p.r !== undefined ? p.x : p.x + p.w / 2;
          const cy = p.r !== undefined ? p.y : p.y + p.h / 2;
          if (!near(cx, cy, 120)) continue;
          glow(c, cx, cy, p.kind === 'bus' ? 120 : 52, '#050505aa');
        }
        if (Cc.crater && near(Cc.crater.x, Cc.crater.y, 140)) {
          for (let k = 0; k < 7; k++) crack(c, rnd, Cc.crater.x, Cc.crater.y, 80 + rnd() * 50, (k / 7) * turn);
        }
        for (const t of tags) {
          if (!near(t.x, t.y, 60)) continue;
          if (odd) {
            oddTag(c, t.x, t.y, t.a, 30);
            continue;
          }
          c.save();
          c.translate(t.x, t.y);
          c.rotate(t.a);
          c.globalAlpha = 0.5;
          c.font = '900 22px Georgia, serif';
          c.textAlign = 'center';
          c.fillStyle = '#b8243a';
          c.fillText('MERGO', 0, 0);
          c.restore();
        }
        for (const a of arrows) if (near(a.x, a.y, 60)) sprayArrow(c, a.x, a.y, a.a);
        if (shrine && near(shrine.x, shrine.y, 140)) {
          if (odd) {
            oddMoon(c, shrine.x, shrine.y);
            chalk67(c, shrine.x, shrine.y);
          } else spraySigil(c, shrine.x, shrine.y, rnd);
        }
        for (const l of leaves) {
          if (!near(l.x, l.y, 20)) continue;
          leaf(c, l.x, l.y, l.a, 3 + l.s * 6, 1 + l.s * 2, l.s < 0.35 ? '#d76a36aa' : l.s < 0.6 ? '#ffac5088' : '#9fa74588');
        }
        // luz cálida de farolas, bidones y focos sobre el suelo
        for (const l of map.lights) {
          if (!near(l.x, l.y, l.r)) continue;
          if (map.houses.some((hs) => l.x > hs.x && l.x < hs.x + hs.w && l.y > hs.y && l.y < hs.y + hs.h)) continue;
          glow(c, l.x, l.y, l.r * 0.8, l.kind === 'fire' ? '#ff7a2a40' : l.kind === 'totem' ? '#fb305838' : '#ffd88a2c');
        }
        // sombra de contacto de las torres y los locales
        for (const p of map.props) {
          if (p.type !== 'tower' || !nearRect(p, 60)) continue;
          box(c, fade(c, 0, p.y + p.h, 0, p.y + p.h + 30, '#010a20bb', '#06132a00'), p.x + 8, p.y + p.h, p.w, 30);
          box(c, fade(c, p.x + p.w, 0, p.x + p.w + 24, 0, '#00071a88', '#06132a00'), p.x + p.w, p.y + 8, 24, p.h);
        }
        for (const hs of map.houses) {
          if (!nearRect(hs, 60)) continue;
          box(c, fade(c, 0, hs.y + hs.h, 0, hs.y + hs.h + 30, '#010a20aa', '#06132a00'), hs.x + 10, hs.y + hs.h, hs.w + 10, 30);
        }
      }, { keep: false, k: 1 });
      scene.add.image(X0 - edge, Y0 - edge, key).setOrigin(0, 0).setDepth(0);
    }
  }
}

/** Más ciudad más allá del borde: siluetas de azoteas que enmarcan el mapa. */
export function citySkyline(scene, map, depth) {
  const r = seed((map.seed ^ 0x5b1e) >>> 0 || 3);
  const key = make(scene, scene.secret67 ? 'cty_skyroof_67' : 'cty_skyroof', 128, 128, (c) => {
    if (scene.secret67 && scene.textures.exists('houseroof1')) {
      c.drawImage(scene.textures.get('houseroof1').getSourceImage(),-2,-2,132,132);
      box(c,'#120e26aa',0,0,128,128);
      return;
    }
    rbox(c, ink, 0, 0, 128, 128, 3);
    rbox(c, '#1a2228', 3, 3, 122, 122, 2);
    c.lineWidth = 4;
    c.strokeStyle = '#26323a';
    c.strokeRect(5, 5, 118, 118);
    for (let k = 0; k < 6; k++) rbox(c, '#11181d', 14 + (k % 3) * 36, 20 + Math.floor(k / 3) * 50, 26, 20, 2);
  }, { keep: false, k: 1 });
  const odd = scene.secret67; // 67: azoteas teñidas de ciruela bajo la luna
  const place = (x, y, w, h) => scene.add.image(x, y, key).setDisplaySize(w, h).setDepth(depth).setTint(odd ? (r() < 0.5 ? 0xb49ad0 : 0x8c78aa) : r() < 0.5 ? 0xbfc8d0 : 0x9aa6b0);
  for (let x = -80; x < map.width + 80; x += 150) {
    const w = 120 + r() * 60;
    place(x, -90 - r() * 30, w, 150);
    place(x, map.height + 90 + r() * 30, w, 150);
  }
  for (let y = 40; y < map.height; y += 150) {
    const h = 120 + r() * 60;
    place(-90 - r() * 30, y, 150, h);
    place(map.width + 90 + r() * 30, y, 150, h);
  }
}
