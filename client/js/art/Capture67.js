import { usherMask } from './OddPoster.js';

// «Pase revocado». La cámara ocupa el lugar del superviviente.
const plum = '#180e2d', ink = '#0c081b', acid = '#dbff52', pink = '#ff4e97', paper = '#fff6db';
const star = 'M0 -28L6 -6 22 0 6 6 0 28 -6 6 -22 0 -6 -6Z';
const phase = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
function ease(t, a, b) {
  const x = phase(t, a, b);
  return x * x * (3 - 2 * x);
}

export function usher(c, fill, t, pull) {
  const lean = 1 - (1 - phase(t, 0, 475)) ** 3;
  const size = .66 + lean * .69 - .19 * pull;
  c.save();
  c.translate(600, 482 - lean * 163 - pull * 49);
  c.scale(size, size);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    // Faldones afilados que se abren al tensar los brazos.
    for (let i = 0; i < 2; i++) {
      c.save();
      c.translate(65, 92);
      c.rotate(.48 * i - .3 * pull + Math.sin(t / 145 + i + side) * .11);
      fill(plum, 'M0 -54L136 -24 288 -171 267 -302 323 -166 153 34 0 63Z');
      fill(i ? acid : pink, 'M118 -28L288 -171 267 -302 300 -169 138 -16Z');
      c.restore();
    }
    fill(ink, 'M-2 -37L169 20 323 183 433 442 -2 458Z');
    fill('#3c255d', 'M62 -10L167 20 321 182 151 73 209 165 114 87Z');
    fill('#9051bc', 'M121 8L167 20 313 171 169 44Z');
    fill(plum, 'M-1 312L164 175 117 141 170 62 47 -23Z');
    fill('#674292', 'M14 259L135 157 93 137 147 58 47 -23Z');
    fill(ink, 'M18 238L114 156 82 135 118 63 47 -23Z');
    fill(paper, 'M-2 -8H69L-2 182Z');
    c.restore();
  }
  c.save();
  c.rotate(.18 * Math.sin(t / 135));
  fill(pink, 'M-23 27L0 9 23 27 9 51 18 153 0 189 -18 153 -9 51Z');
  fill('#ba2666', 'M-9 51H9L-6 69Z');
  c.restore();
  c.rotate(.36 * (1 - lean) - .21 * ease(t, 295, 545) + .43 * pull);
  usherMask(fill);
  c.restore();
}

// Las pinzas cierran por turnos. Las puntas quedan por delante del pase.
function fingers(c, fill, t) {
  for (let i = 2; i >= 0; i--) {
    const curl = ease(t, 260 + 27 * i, 455 + 27 * i);
    c.save();
    c.translate(219 + i * 6, -52 + 49 * i);
    c.rotate(.48 * (1 - curl) - i * .12);
    fill(ink, 'M65 -13L-44 -37 -92 -12 -107 14 -64 19 -38 4 32 39Z');
    fill('#563182', 'M43 -13L-43 -30 -91 -6 -48 -15Z');
    c.translate(-88, -7);
    c.rotate(-.8 * curl);
    fill(plum, 'M-3 -8L24 0 15 34 -30 74 -14 22Z');
    fill(paper, 'M-2 -5L18 2 7 30 -28 71 -7 23Z');
    fill('#af91cb', 'M18 2L7 30 -28 71 0 24Z');
    c.restore();
  }
}

function ticket(c, fill, color) {
  fill(ink, 'M-183 -101H183V101H-183Z');
  fill(paper, 'M-173 -91H173V91H-173Z');
  fill(color, 'M-161 -79H161V-52H-161Z M-149 -43H-16V76H-149Z');
  fill(plum, 'M-121 76Q-112 41 -88 39L-97 15 -95 -10 -78 -26 -54 -21 -42 -3 -46 21 -58 36Q-33 45 -28 76Z');
  fill(paper, 'M-75 -6L-52 4 -58 13 -67 12Z');
  fill(plum, 'M16 -37H146V-20H16Z M16 -9H88V0H16Z M16 11H117V19H16Z M-20 -71H20V-61H-20Z');
  for (let x = 17; x < 148; x += 8) c.fillRect(x, 35, 2 + x % 5, 37);
}

function grab(c, fill, color, t, pull) {
  const reach = 1 - ease(t, 95, 420);
  const tension = ease(t, 430, 680);
  c.save();
  c.translate(600, 530 - 65 * (1 - reach) - 43 * tension);
  c.rotate(-.14 * reach + .055 * tension);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * pull * 281, pull * (27 + 54 * side));
    c.rotate(side * pull * .43);
    c.save();
    c.scale(side, 1);
    c.translate(390 * reach, -121 * reach);
    fill(ink, 'M133 -45L226 -98 349 -70 668 146 651 337 319 115 205 92 139 33Z');
    fill('#4b2d70', 'M304 -70L351 -70 664 139 399 17 426 59Z');
    fill(paper, 'M315 -61L356 -38 320 84 287 63Z');
    fill(pink, 'M317 -57L339 -47 304 73 287 63Z');
    c.restore();

    c.save();
    if (pull) {
      // La misma arista en ambas mitades evita la costura antes del tirón.
      c.beginPath();
      c.moveTo(6, -105);
      for (const [x, y] of [[-9, -53], [11, -34], [-13, 12], [8, 24], [-8, 61], [4, 105]]) c.lineTo(x, y);
      c.lineTo(side * 190, 105);
      c.lineTo(side * 190, -105);
      c.clip();
    }
    if (pull || side < 0) ticket(c, fill, color);
    c.restore();
    c.scale(side, 1);
    c.translate(390 * reach, -121 * reach);
    fingers(c, fill, t);
    c.restore();
  }
  c.restore();
}

function stamp(c, fill, t) {
  const pop = 1 - (1 - phase(t, 766, 975)) ** 3;
  c.save();
  c.translate(600, 406 - pop * 29);
  c.scale(.91, .91);
  c.rotate(-.13);
  c.save();
  c.scale(pop, pop);
  const burst = 'M-389 -16L-227 -65 -315 -180 -125 -117 -65 -238 29 -129 192 -218 170 -125 382 -155 255 -26 412 61 199 73 240 203 53 130 -38 219 -116 126 -350 173 -236 61Z';
  fill(ink, burst);
  c.scale(.93, .93);
  fill(pink, burst);
  c.scale(.85, .86);
  fill(paper, burst);
  c.restore();
  // El seis y el siete entran en dos tiempos, sincronizados con Sound.oddStrike.
  for (const side of [-1, 1]) {
    const p = phase(t, side < 0 ? 792 : 950, side < 0 ? 997 : 1155);
    if (!p) continue;
    const k = 1 + 2.9 * (p - 1) ** 3 + 1.9 * (p - 1) ** 2;
    c.save();
    c.translate(side * 98, 0);
    c.scale(k, k);
    c.transform(1, 0, -.16, 1, 0, 0);
    const digit = side < 0
      ? 'M83 -124H-27Q-96 -124 -96 -42V55Q-96 129 -13 129H19Q94 129 94 52V19Q94 -46 31 -46H-28Q-28 -66 -4 -66H83Z M-28 12H24V68H-28Z'
      : 'M-87 -124H103V-63L13 127H-68L26 -57H-87Z';
    c.lineJoin = 'round';
    c.lineWidth = 27;
    c.strokeStyle = ink;
    c.translate(0, 16);
    const outline = new Path2D(digit);
    c.stroke(outline);
    c.translate(0, -16);
    c.stroke(outline);
    fill(acid, digit);
    c.restore();
  }
  c.restore();
  const fly = phase(t, 682, 1440);
  for (let i = 0; i < 56; i++) {
    const a = i * 2.4, range = (1 - (1 - fly) ** 3) * (360 + i % 9 * 55);
    c.save();
    c.translate(600 + Math.cos(a) * range, 372 + Math.sin(a) * range * .78 + fly ** 2 * 151);
    c.rotate(a + fly * 5);
    const k = (1 - fly) * (i % 3 ? .45 : 1.3);
    c.scale(k, k);
    fill(i % 3 ? (i % 2 ? acid : pink) : paper, i % 3 ? 'M-12 -26H12V26H-12Z' : star);
    c.restore();
  }
}

export function createOddCapture(c, fill, index) {
  const color = window.HuntedShared.C.COLORS[index] || acid;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 24;
  const dots = tile.getContext('2d');
  dots.fillStyle = '#16062848';
  dots.beginPath();
  dots.arc(6, 6, 4, 0, Math.PI * 2);
  dots.arc(18, 18, 4, 0, Math.PI * 2);
  dots.fill();
  const pattern = c.createPattern(tile, 'repeat');
  return (t, half) => {
    const pull = ease(t, 622, 815);
    c.fillStyle = '#592687';
    c.fillRect(600 - half, -100, 2 * half, 840);
    c.save();
    c.translate(600, 326);
    c.rotate(t * .00016);
    for (let i = 0; i < 24; i++) {
      c.rotate(Math.PI / 12);
      fill('#873cac', 'M0 0L-140 -2250H132Z');
      fill(i % 3 ? pink : paper, 'M0 -298L-21 -1020 15 -897Z');
    }
    c.restore();
    c.fillStyle = pattern;
    c.fillRect(600 - half, -100, 2 * half, 840);
    usher(c, fill, t, pull);
    grab(c, fill, color, t, pull);
    if (t > 680) stamp(c, fill, t);
  };
}
