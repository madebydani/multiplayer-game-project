// Reliquias del Ritual y marcas de los altares, con el lenguaje del bosque:
// tinta oscura, tres planos de luz y acentos cálidos.
import { box, canvas, dot, glow, path, turn } from './NightArt.js';

const ink = '#0a1725';
const K = 2;

function line(c, color, width, ...pts) {
  path(c, color, pts.flat(), width);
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
function make(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return key;
  const c = canvas(w * K, h * K);
  c.scale(K, K);
  c.lineJoin = c.lineCap = 'round';
  draw(c, w, h);
  scene.textures.addCanvas(key, c.canvas);
  return key;
}

/** Muñeco de paja atado con cinta roja y con astas de ramitas: el monstruo en pequeño. */
function effigy(c) {
  const straw = ['#5e4422', '#a8823c', '#d9b25c', '#f3d98a'];
  for (const s of [-1, 1]) {
    line(c, ink, 5, [20, 9], [20 + s * 4, 3], [20 + s * 9, 1]);
    line(c, '#6e4232', 2.6, [20, 9], [20 + s * 4, 3], [20 + s * 9, 1]);
    line(c, '#6e4232', 2, [20 + s * 4, 4], [20 + s * 8, 6]);
  }
  for (const s of [-1, 1]) {
    line(c, ink, 6, [20, 19], [20 + s * 15, 22]);
    line(c, straw[2], 3.6, [20, 19], [20 + s * 15, 22]);
    line(c, straw[3], 1, [20, 18.4], [20 + s * 13, 21]);
  }
  for (const s of [-1, 1]) {
    line(c, ink, 6, [20, 30], [20 + s * 7, 38]);
    line(c, straw[1], 3.6, [20, 30], [20 + s * 7, 38]);
  }
  rbox(c, ink, 13, 15, 14, 19, 6);
  rbox(c, straw[1], 14.5, 16, 11, 17, 5);
  for (let x = 16; x < 25; x += 2.2) line(c, straw[2], 0.9, [x, 17], [x + 0.6, 31]);
  dot(c, ink, 20, 11, 6.4);
  dot(c, straw[2], 20, 11, 5);
  dot(c, straw[3], 18.6, 9.6, 1.8);
  box(c, ink, 13, 22, 14, 4);
  box(c, '#b0303a', 13.5, 22.6, 13, 2.8);
  line(c, '#b0303a', 1.6, [26, 24], [30, 28]);
  dot(c, ink, 18.3, 11.2, 0.9);
  dot(c, ink, 21.7, 11.2, 0.9);
}

function keys(c) {
  c.beginPath();
  c.arc(14, 14, 8, 0, turn);
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = '#c9a05a';
  c.lineWidth = 2;
  c.stroke();
  const key = (x, y, a, color) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    rbox(c, ink, -4, -4, 8, 8, 3);
    rbox(c, color, -3, -3, 6, 6, 2);
    dot(c, ink, 0, 0, 1.2);
    rbox(c, ink, -1.6, 3, 3.2, 14, 1);
    box(c, color, -0.8, 3.5, 1.6, 13);
    box(c, color, 0.8, 12, 3, 1.6);
    box(c, color, 0.8, 15, 2.4, 1.6);
    c.restore();
  };
  key(20, 18, -0.5, '#e0b44c');
  key(12, 21, 0.4, '#b7b29c');
  key(24, 12, -1.2, '#d27a3a');
  rbox(c, ink, 26, 22, 12, 15, 2);
  rbox(c, '#3c6aa8', 27.5, 23.5, 9, 12, 1.5);
  line(c, '#e6dfc4', 1.2, [29, 27], [34, 27]);
  line(c, '#e6dfc4', 1.2, [29, 30], [33, 30]);
}

function battery(c) {
  rbox(c, ink, 5, 9, 30, 24, 3);
  rbox(c, '#2a3236', 6.5, 10.5, 27, 21, 2);
  rbox(c, '#3c474c', 6.5, 10.5, 27, 7, 2);
  box(c, '#e0b44c', 9, 21, 22, 5);
  box(c, ink, 9, 23, 22, 1);
  for (const [x, color] of [[11, '#b0303a'], [27, '#2f6a8a']]) {
    rbox(c, ink, x - 3, 5, 6, 6, 1);
    rbox(c, color, x - 2, 6, 4, 4, 1);
  }
  line(c, '#e6dfc4', 1.2, [9.5, 8], [12.5, 8]);
  line(c, '#e6dfc4', 1.2, [11, 6.5], [11, 9.5]);
  line(c, '#e6dfc4', 1.2, [25.5, 8], [28.5, 8]);
  line(c, '#8fb0b4', 1, [8, 12], [31, 12]);
}

function fuel(c) {
  rbox(c, ink, 7, 7, 26, 30, 4);
  rbox(c, '#8a2a26', 8.5, 8.5, 23, 27, 3);
  rbox(c, '#b8352c', 8.5, 8.5, 23, 22, 3);
  line(c, '#8a2a26', 2.2, [11, 12], [28, 31]);
  line(c, '#8a2a26', 2.2, [28, 12], [11, 31]);
  rbox(c, ink, 11, 3, 12, 7, 2);
  rbox(c, '#d84a3c', 12, 4, 10, 5, 1.5);
  rbox(c, ink, 25, 2, 7, 8, 1.5);
  rbox(c, '#c9a05a', 26, 3, 5, 6, 1);
  line(c, '#f08a6a', 1.3, [10, 10.5], [29, 10.5]);
}

function toolbox(c) {
  rbox(c, ink, 4, 12, 32, 22, 3);
  rbox(c, '#2f6a6a', 5.5, 13.5, 29, 19, 2);
  rbox(c, '#3f8a84', 5.5, 13.5, 29, 7, 2);
  box(c, ink, 5, 20, 30, 1.4);
  rbox(c, ink, 14, 6, 12, 8, 3);
  rbox(c, '#2a3236', 15.5, 7.5, 9, 6, 2);
  box(c, '#2f6a6a', 17, 9, 6, 6);
  rbox(c, '#c9a05a', 17, 23, 6, 4, 1);
  line(c, ink, 3, [8, 10], [12, 4]);
  line(c, '#b7b29c', 1.6, [8, 10], [12, 4]);
  line(c, ink, 3.4, [28, 11], [32, 5]);
  line(c, '#b0303a', 2, [28, 11], [32, 5]);
}

/** Radio de emergencia militar con su auricular. */
function radio(c) {
  rbox(c, ink, 6, 10, 28, 24, 3);
  rbox(c, '#3f4a2c', 7.5, 11.5, 25, 21, 2);
  rbox(c, '#58653c', 7.5, 11.5, 25, 7, 2);
  rbox(c, ink, 10, 20, 12, 9, 1.5);
  rbox(c, '#10261c', 11, 21, 10, 7, 1);
  line(c, '#7fff9a', 1, [12.5, 24.5], [15, 22.5], [17, 26], [19.5, 23.5]);
  for (const [x, y] of [[26, 22], [26, 28]]) {
    dot(c, ink, x, y, 3);
    dot(c, '#b7b29c', x, y, 2);
  }
  line(c, ink, 3, [30, 10], [35, 2]);
  line(c, '#b7b29c', 1.4, [30, 10], [35, 2]);
  line(c, ink, 2.4, [8, 30], [3, 35], [6, 38]);
  rbox(c, ink, 2, 34, 8, 5, 2);
  rbox(c, '#2a3236', 3, 35, 6, 3, 1);
  dot(c, '#c0392b', 30, 15, 1.4);
}

/** Antena plegable con su cable enrollado. */
function antenna(c) {
  line(c, ink, 5, [8, 34], [30, 6]);
  line(c, '#b7b29c', 2.4, [8, 34], [30, 6]);
  for (let k = 0; k < 4; k++) {
    const x = 12 + k * 5;
    const y = 29 - k * 6.4;
    line(c, ink, 3.4, [x - 6, y - 4], [x + 6, y + 4]);
    line(c, '#e6dfc4', 1.4, [x - 6, y - 4], [x + 6, y + 4]);
  }
  dot(c, '#c0392b', 30, 6, 2.4);
  c.beginPath();
  c.arc(24, 30, 6, 0, turn);
  c.strokeStyle = ink;
  c.lineWidth = 3.4;
  c.stroke();
  c.strokeStyle = '#2f2f2f';
  c.lineWidth = 1.8;
  c.stroke();
  rbox(c, ink, 4, 31, 10, 7, 2);
  rbox(c, '#4f6d78', 5, 32, 8, 5, 1.5);
}

/** Bengalas de señales atadas con cinta. */
function flare(c) {
  for (const [x, a] of [[13, -0.25], [20, 0], [27, 0.25]]) {
    c.save();
    c.translate(x, 22);
    c.rotate(a);
    rbox(c, ink, -4, -14, 8, 28, 2.5);
    rbox(c, '#c0392b', -2.8, -12.8, 5.6, 25.6, 2);
    box(c, '#e6dfc4', -2.8, -2, 5.6, 4);
    rbox(c, ink, -3.4, -17, 6.8, 5, 1.5);
    rbox(c, '#2a3236', -2.4, -16, 4.8, 3, 1);
    c.restore();
  }
  box(c, ink, 9, 26, 22, 4);
  box(c, '#e0b44c', 9.5, 26.6, 21, 2.6);
  glow(c, 20, 6, 8, '#ff8a3a55');
}

const PAINTERS = { effigy, keys, battery, fuel, toolbox, radio, antenna, flare };

export function prepareRelics(scene) {
  for (const [type, paint] of Object.entries(PAINTERS)) make(scene, 'relic_' + type, 40, 40, paint);
  make(scene, 'relic_glow', 64, 64, (c) => {
    glow(c, 32, 32, 32, '#ffd27a88');
    glow(c, 32, 32, 16, '#fff0c0aa');
  });
  // Gran Hoguera: círculo de estacas con cintas rojas alrededor del fuego
  make(scene, 'altar_effigies', 220, 220, (c, w) => {
    const m = w / 2;
    c.save();
    c.translate(m, m);
    c.strokeStyle = '#e9e4d044';
    c.lineWidth = 2;
    c.setLineDash([10, 8]);
    c.beginPath();
    c.arc(0, 0, m - 8, 0, turn);
    c.stroke();
    c.setLineDash([]);
    for (let k = 0; k < 10; k++) {
      c.save();
      c.rotate((k / 10) * turn);
      c.translate(m - 14, 0);
      dot(c, ink, 0, 0, 6.5);
      dot(c, '#6e4232', 0, 0, 5);
      dot(c, '#cf8d58', -1, -1, 2.2);
      line(c, ink, 3.4, [2, 2], [10, 9]);
      line(c, '#b0303a', 1.8, [2, 2], [10, 9]);
      c.restore();
    }
    c.restore();
  });
  // Autobús: zona de reparación pintada en el asfalto
  make(scene, 'altar_bus', 240, 240, (c, w) => {
    const m = w / 2;
    c.save();
    c.translate(m, m);
    c.strokeStyle = '#e8c36a66';
    c.lineWidth = 4;
    c.setLineDash([18, 12]);
    c.beginPath();
    c.arc(0, 0, m - 10, 0, turn);
    c.stroke();
    c.setLineDash([]);
    for (let k = 0; k < 4; k++) {
      c.save();
      c.rotate((k / 4) * turn + turn / 8);
      path(c, '#e8c36a55', [m - 34, -7, m - 20, 0, m - 34, 7]);
      c.restore();
    }
    c.restore();
  });
  // Helipuerto: anillo de balizas que marca la zona de montaje de la radio
  make(scene, 'altar_evac', 240, 240, (c, w) => {
    const m = w / 2;
    c.save();
    c.translate(m, m);
    c.strokeStyle = '#ffd16655';
    c.lineWidth = 3;
    c.setLineDash([14, 10]);
    c.beginPath();
    c.arc(0, 0, m - 8, 0, turn);
    c.stroke();
    c.setLineDash([]);
    for (let k = 0; k < 8; k++) {
      c.save();
      c.rotate((k / 8) * turn);
      dot(c, ink, m - 8, 0, 5);
      dot(c, k % 2 ? '#ff6a3a' : '#ffd166', m - 8, 0, 3.4);
      c.restore();
    }
    c.restore();
  });
  make(scene, 'bus_beam', 160, 70, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#fff3c8cc');
    g.addColorStop(1, '#fff3c800');
    path(c, g, [0, h / 2 - 6, w, 0, w, h, 0, h / 2 + 6]);
  });
}

/** Icono para el HUD (data URL). */
export function relicIcon(scene, type) {
  return scene.textures.getBase64('relic_' + type);
}
