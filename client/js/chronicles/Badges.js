/**
 * Insignias de las Crónicas: cada logro tiene su propia ilustración, pintada por código con la
 * paleta de HUNTED (tinta, hueso, rojo óxido, brasa y luna), dentro de un medallón cuyo metal
 * indica la rareza: bronce (común), plata (rara), oro viejo (épica) y carmesí (legendaria).
 * Los secretos sin descubrir son un sobre lacrado, sin nada que delate lo que guardan.
 */
const TAU = Math.PI * 2;
const INK = '#101615', BONE = '#dbcfac', RED = '#e35839', EMBER = '#ffb35c', MOON = '#e9e1cc', CRIM = '#b3202e';
const PINE = '#1e2a25', MOSS = '#2f4038';

const METALS = {
  comun: ['#a8693f', '#5a3220', '#e0a070'],
  rara: ['#b9c2c8', '#5d666e', '#eef3f5'],
  epica: ['#d6a640', '#6e4b12', '#ffe39a'],
  legendaria: ['#d23a3f', '#5a0c14', '#ff9a8a'],
};

// ------------------------------------------------------------------ utilidades
function tools(c) {
  const poly = (fill, pts, edge = 0) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.lineWidth = edge;
      c.strokeStyle = INK;
      c.stroke();
    }
  };
  const disc = (fill, x, y, r, edge = 0) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.lineWidth = edge;
      c.strokeStyle = INK;
      c.stroke();
    }
  };
  const line = (color, w, ...pts) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
  };
  const glow = (x, y, r, rgb, a) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const pine = (x, y, h, fill = PINE) => {
    for (let i = 0; i < 3; i++) {
      const w = h * (.22 + i * .1), top = y - h + i * h * .26;
      poly(fill, [[x, top], [x + w, top + h * .42], [x - w, top + h * .42]]);
    }
    poly(fill, [[x - h * .04, y - h * .1], [x + h * .04, y - h * .1], [x + h * .04, y], [x - h * .04, y]]);
  };
  const lantern = (x, y, s = 1, light = 1) => {
    if (light) glow(x, y + 2 * s, 22 * s, '255,190,110', .55 * light);
    line(INK, 2.2 * s, [x, y - 13 * s], [x, y - 9 * s]);
    c.beginPath();
    c.arc(x, y - 15 * s, 3 * s, 0, TAU);
    c.strokeStyle = INK;
    c.lineWidth = 2 * s;
    c.stroke();
    poly('#2c2a2e', [[x - 7 * s, y - 9 * s], [x + 7 * s, y - 9 * s], [x + 5 * s, y - 6 * s], [x - 5 * s, y - 6 * s]], 1.6 * s);
    poly('#ffcf6a', [[x - 6 * s, y - 6 * s], [x + 6 * s, y - 6 * s], [x + 6 * s, y + 7 * s], [x - 6 * s, y + 7 * s]], 1.6 * s);
    disc('#fff3c8', x, y + .5 * s, 2.6 * s);
    poly('#2c2a2e', [[x - 7 * s, y + 7 * s], [x + 7 * s, y + 7 * s], [x + 4 * s, y + 10 * s], [x - 4 * s, y + 10 * s]], 1.6 * s);
  };
  // máscara de calavera con astas (el monstruo del juego, como en la portada)
  const mask = (x, y, s = 1, eyes = RED) => {
    for (const side of [-1, 1]) {
      line(INK, 4 * s, [x + side * 7 * s, y - 8 * s], [x + side * 17 * s, y - 20 * s], [x + side * 21 * s, y - 32 * s]);
      line(INK, 3 * s, [x + side * 15 * s, y - 18 * s], [x + side * 26 * s, y - 21 * s]);
      line(INK, 3 * s, [x + side * 19 * s, y - 27 * s], [x + side * 14 * s, y - 35 * s]);
    }
    poly(BONE, [[x - 12 * s, y - 9 * s], [x, y - 13 * s], [x + 12 * s, y - 9 * s], [x + 10 * s, y + 4 * s], [x + 4 * s, y + 8 * s], [x + 3 * s, y + 16 * s], [x - 3 * s, y + 16 * s], [x - 4 * s, y + 8 * s], [x - 10 * s, y + 4 * s]], 1.8 * s);
    for (const side of [-1, 1]) {
      poly(INK, [[x + side * 2.5 * s, y - 3 * s], [x + side * 10 * s, y - 6 * s], [x + side * 8 * s, y + 1 * s], [x + side * 4 * s, y + 2 * s]]);
      disc(eyes, x + side * 6.5 * s, y - 2 * s, 1.6 * s);
    }
    line(INK, 1.4 * s, [x, y - 12 * s], [x - 1 * s, y + 2 * s]);
  };
  const doll = (x, y, s = 1) => {
    // muñeco de paja atado con cordel rojo
    for (let i = -2; i <= 2; i++) line('#c9a05a', 2 * s, [x + i * 1.6 * s, y - 6 * s], [x + i * 3 * s, y + 16 * s]);
    line('#c9a05a', 2.4 * s, [x - 11 * s, y - 2 * s], [x + 11 * s, y - 2 * s]);
    for (const side of [-1, 1]) line('#c9a05a', 1.6 * s, [x + side * 11 * s, y - 2 * s], [x + side * 14 * s, y + 2 * s]);
    disc('#d8b26a', x, y - 11 * s, 6 * s, 1.4 * s);
    line(CRIM, 2.4 * s, [x - 5 * s, y + 3 * s], [x + 5 * s, y + 3 * s]);
    line(CRIM, 2 * s, [x - 4 * s, y - 6 * s], [x + 4 * s, y - 6 * s]);
  };
  const heart = (x, y, s, fill) => {
    const path = () => {
      c.beginPath();
      c.moveTo(x, y + 10 * s);
      c.bezierCurveTo(x - 16 * s, y - 2 * s, x - 9 * s, y - 14 * s, x, y - 6 * s);
      c.bezierCurveTo(x + 9 * s, y - 14 * s, x + 16 * s, y - 2 * s, x, y + 10 * s);
      c.closePath();
    };
    path();
    c.fillStyle = '#3a1418';
    c.fill();
    if (fill > 0) {
      c.save();
      path();
      c.clip();
      c.fillStyle = '#ff5a5a';
      c.fillRect(x - 16 * s, y - 16 * s, 32 * s * fill, 32 * s);
      c.restore();
    }
    path();
    c.strokeStyle = INK;
    c.lineWidth = 2.2 * s;
    c.stroke();
  };
  const crow = (x, y, s = 1, up = false) => {
    if (up) poly(INK, [[x - 12 * s, y - 8 * s], [x - 2 * s, y], [x, y - 3 * s], [x + 2 * s, y], [x + 12 * s, y - 9 * s], [x + 3 * s, y + 4 * s], [x, y + 7 * s], [x - 3 * s, y + 4 * s]]);
    else poly(INK, [[x - 12 * s, y - 3 * s], [x, y], [x + 8 * s, y - 7 * s], [x, y + 5 * s]]);
  };
  return { poly, disc, line, glow, pine, lantern, mask, doll, heart, crow };
}

// ---------------------------------------------------------------- ilustraciones
// Cada una se pinta en un círculo de radio ~34 centrado en (0, 0).
const ICONS = {
  noche(c, T) {
    c.fillStyle = '#16202a';
    c.fillRect(-40, -40, 80, 80);
    T.glow(10, -12, 26, '233,225,204', .35);
    T.disc(MOON, 10, -12, 11);
    T.disc('#16202a', 15, -16, 10);
    for (const [x, y] of [[-18, -20], [-8, -26], [22, 4], [-24, -6]]) T.disc('#e9e1cc', x, y, 1.1);
    T.pine(-14, 30, 34, MOSS);
    T.pine(4, 32, 42, PINE);
    T.pine(22, 30, 30, MOSS);
  },
  luz(c, T) {
    c.fillStyle = '#1b2320';
    c.fillRect(-40, -40, 80, 80);
    // primera luz: rayos de alba detrás del farolillo
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * .3;
      c.fillStyle = 'rgba(255,190,110,.12)';
      c.beginPath();
      c.moveTo(0, 4);
      c.arc(0, 4, 40, a - .07, a + .07);
      c.closePath();
      c.fill();
    }
    c.restore();
    T.poly(PINE, [[-40, 26], [-20, 18], [0, 24], [22, 16], [40, 22], [40, 40], [-40, 40]]);
    T.lantern(0, 2, 1.45);
  },
  ultimo(c, T) {
    c.fillStyle = '#231515';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, 10, 30, '255,190,110', .3);
    for (const x of [-22, 22]) T.mask(x, 0, .68, '#ff4a3a');
    T.mask(0, -14, .62, '#ff4a3a');
    T.lantern(0, 20, 1.05);
  },
  nadie(c, T) {
    c.fillStyle = '#1b2320';
    c.fillRect(-40, -40, 80, 80);
    // tres farolillos unidos por el mismo cordel
    T.line('#8a7a66', 2, [-30, -16], [-14, -8], [0, -12], [14, -8], [30, -16]);
    const cols = ['#4fc3f7', '#ffa15c', '#8fe07a'];
    [-16, 0, 16].forEach((x, i) => {
      T.lantern(x, 6 + (i === 1 ? -3 : 0), .85);
      T.disc(cols[i], x, 22, 2.6, 1);
    });
  },
  caminos(c, T) {
    c.fillStyle = '#1f2622';
    c.fillRect(-40, -40, 80, 80);
    T.poly('#3a3123', [[-40, 30], [-6, 6], [6, 6], [40, 30], [40, 40], [-40, 40]]);
    T.line('#5a4a33', 4, [0, 34], [0, -24]);
    // tres tablas: árbol, campana del instituto, torre de la ciudad
    const boards = [[-1, -22, 'pine'], [1, -10, 'bell'], [-1, 2, 'tower']];
    for (const [dir, y, kind] of boards) {
      T.poly('#8a6a42', [[0, y - 5], [dir * 24, y - 5], [dir * 29, y], [dir * 24, y + 5], [0, y + 5]], 1.4);
      const x = dir * 14;
      if (kind === 'pine') T.poly(INK, [[x, y - 4], [x + 4, y + 3], [x - 4, y + 3]]);
      if (kind === 'bell') T.poly(INK, [[x - 3, y + 3], [x - 2, y - 3], [x + 2, y - 3], [x + 3, y + 3]]);
      if (kind === 'tower') T.poly(INK, [[x - 3, y + 4], [x - 3, y - 3], [x, y - 5], [x + 3, y - 3], [x + 3, y + 4]]);
    }
  },
  segunda(c, T) {
    c.fillStyle = '#1b2320';
    c.fillRect(-40, -40, 80, 80);
    T.poly('#e8e2d0', [[-18, -12], [18, -12], [18, 18], [-18, 18]], 2);
    T.poly('#c23b3b', [[-4, -8], [4, -8], [4, -1], [11, -1], [11, 7], [4, 7], [4, 14], [-4, 14], [-4, 7], [-11, 7], [-11, -1], [-4, -1]]);
    T.line(INK, 3, [-8, -12], [-8, -18], [8, -18], [8, -12]);
    // zarpazo que no llega a cerrar
    for (let i = 0; i < 3; i++) T.line('rgba(227,88,57,.85)', 2.4, [-30 + i * 6, -30], [-14 + i * 6, -6]);
  },
  cegadora(c, T) {
    c.fillStyle = '#1a1612';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, 0, 38, '255,246,201', .8);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      T.line('rgba(255,240,190,.7)', i % 2 ? 1.5 : 3, [Math.cos(a) * 8, Math.sin(a) * 8], [Math.cos(a) * (i % 2 ? 24 : 34), Math.sin(a) * (i % 2 ? 24 : 34)]);
    }
    c.restore();
    T.disc('#fffbe8', 0, 0, 7);
    // el monstruo, deslumbrado y escarchado, a un lado
    c.save();
    c.globalAlpha = .85;
    T.mask(-20, 18, .42, '#9adfff');
    c.restore();
  },
  campana(c, T) {
    c.fillStyle = '#1c1a17';
    c.fillRect(-40, -40, 80, 80);
    for (const r of [26, 32]) {
      c.beginPath();
      c.arc(0, -2, r, -Math.PI * .85, -Math.PI * .15);
      c.strokeStyle = 'rgba(242,196,90,.45)';
      c.lineWidth = 2;
      c.stroke();
    }
    T.line('#5a4a33', 4, [-22, -22], [22, -22]);
    T.poly('#b98a3c', [[-6, -20], [6, -20], [10, -8], [12, 10], [18, 16], [-18, 16], [-12, 10], [-10, -8]], 2);
    T.poly('#e0b860', [[-4, -18], [0, -18], [-2, 10], [-8, 10]]);
    T.disc('#5a3a14', 0, 20, 3.5, 1.4);
  },
  aturdidor(c, T) {
    c.fillStyle = '#1b2320';
    c.fillRect(-40, -40, 80, 80);
    // una mano alzada frena a unas garras
    for (let i = 0; i < 3; i++) T.line(INK, 4, [10 + i * 6, -30], [4 + i * 6, -12]);
    for (let i = 0; i < 3; i++) T.line(BONE, 1.6, [10 + i * 6, -30], [6 + i * 6, -20]);
    T.poly('#e0b18c', [[-14, 30], [-16, 2], [-12, -10], [-8, -2], [-6, -16], [-2, -4], [1, -16], [4, -3], [8, -12], [10, 2], [14, -4], [12, 16], [4, 30]], 2);
    for (const [x, y] of [[-20, -22], [20, 6], [-26, 6]]) {
      c.save();
      c.translate(x, y);
      T.poly('#ffe39a', [[0, -5], [1.5, -1.5], [5, 0], [1.5, 1.5], [0, 5], [-1.5, 1.5], [-5, 0], [-1.5, -1.5]]);
      c.restore();
    }
  },
  ofrenda(c, T) {
    c.fillStyle = '#1e1813';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, 22, 34, '255,140,60', .5);
    for (let i = 0; i < 5; i++) T.line('#5a3a22', 4, [-18 + i * 9, 34], [-6 + i * 3, 22]);
    T.poly('#ff8a3a', [[-12, 24], [-4, 6], [0, 14], [5, 2], [12, 24]]);
    T.poly('#ffd36a', [[-6, 24], [-1, 12], [3, 18], [6, 24]]);
    T.doll(0, -14, .9);
  },
  portador(c, T) {
    c.fillStyle = '#1b2320';
    c.fillRect(-40, -40, 80, 80);
    T.doll(-12, -4, .75);
    // batería y llave: las otras reliquias
    T.poly('#3c4a52', [[6, -14], [22, -14], [22, 6], [6, 6]], 1.8);
    T.poly('#e3c34a', [[11, -18], [17, -18], [17, -14], [11, -14]], 1.4);
    T.line('#e3c34a', 2, [10, -4], [18, -4]);
    T.disc('#c9a24a', 12, 20, 5, 1.6);
    T.line('#c9a24a', 3, [16, 20], [28, 20]);
    T.line('#c9a24a', 2.4, [24, 20], [24, 25]);
    T.line('rgba(255,190,110,.5)', 1.5, [-30, 30], [30, 30]);
  },
  manos(c, T) {
    c.fillStyle = '#1e1813';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, -6, 24, '255,190,110', .55);
    T.doll(0, -10, .7);
    // dos manos que sostienen la misma reliquia
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      T.poly('#e0b18c', [[6, 14], [14, 8], [22, 10], [30, 22], [26, 34], [12, 30]], 2);
      T.line(INK, 1.4, [14, 12], [18, 16]);
      c.restore();
    }
  },
  presa(c, T) {
    c.fillStyle = '#1c1414';
    c.fillRect(-40, -40, 80, 80);
    for (let i = 0; i < 3; i++) {
      const x = -14 + i * 12;
      T.line('#5a0e12', 8, [x - 8, -26], [x + 8, 26]);
      T.line(RED, 4, [x - 8, -26], [x + 8, 26]);
      T.line('#ff9a7a', 1.2, [x - 7, -24], [x + 2, 6]);
    }
  },
  cambio(c, T) {
    c.fillStyle = '#1b2320';
    c.fillRect(-40, -40, 80, 80);
    // media cara humana y media calavera
    c.save();
    c.beginPath();
    c.rect(-40, -40, 40, 80);
    c.clip();
    T.disc('#e0b18c', 0, 4, 20, 2);
    T.disc(INK, -8, 2, 2.6);
    T.line(INK, 2, [-10, 14], [-3, 15]);
    T.poly('#4fc3f7', [[-24, -6], [0, -22], [0, -12], [-20, -2]], 2);
    c.restore();
    c.save();
    c.beginPath();
    c.rect(0, -40, 40, 80);
    c.clip();
    T.mask(0, 4, 1.15);
    c.restore();
    T.line(RED, 2, [0, -36], [0, 36]);
  },
  manada(c, T) {
    c.fillStyle = '#1c1414';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, 0, 36, '227,88,57', .25);
    T.mask(-18, 12, .5);
    T.mask(18, 12, .5);
    T.mask(0, 0, .62);
  },
  bosque(c, T) {
    c.fillStyle = '#2a1212';
    c.fillRect(-40, -40, 80, 80);
    T.disc('#b8402c', 0, -6, 22);
    T.mask(0, 4, .95, '#ffe0a0');
    T.pine(-26, 38, 40, INK);
    T.pine(-12, 40, 28, INK);
    T.pine(26, 38, 38, INK);
    T.pine(12, 40, 26, INK);
  },
  ecos(c, T) {
    c.fillStyle = '#1e1813';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, 6, 34, '255,190,110', .35);
    T.poly('#5a3a26', [[-30, -12], [0, -6], [30, -12], [30, 18], [0, 24], [-30, 18]], 2);
    T.poly('#efe1bd', [[-27, -10], [-1, -4], [-1, 20], [-27, 15]]);
    T.poly('#e6d6ae', [[27, -10], [1, -4], [1, 20], [27, 15]]);
    for (let i = 0; i < 4; i++) {
      T.line('rgba(60,40,20,.55)', 1.2, [-23, -4 + i * 5], [-5, 0 + i * 5]);
      T.line('rgba(60,40,20,.55)', 1.2, [5, 0 + i * 5], [23, -4 + i * 5]);
    }
    T.line(CRIM, 2.4, [6, -5], [8, 28]);
  },
  fuego(c, T) {
    c.fillStyle = '#140f0c';
    c.fillRect(-40, -40, 80, 80);
    T.glow(6, 12, 30, '255,120,40', .45);
    T.poly('#d9c49a', [[-22, -26], [18, -24], [24, -6], [16, 4], [20, 16], [6, 26], [-8, 20], [-14, 28], [-24, 10]], 0);
    T.poly('#2a1a12', [[10, 2], [24, -6], [26, 8], [20, 16], [6, 26], [0, 14]]);
    T.line('rgba(255,120,40,.9)', 2, [10, 2], [0, 14], [6, 26]);
    for (let i = 0; i < 4; i++) T.line('rgba(60,40,20,.6)', 1.2, [-18, -18 + i * 7], [2 - i * 3, -17 + i * 7]);
    for (const [x, y] of [[22, -14], [28, 4], [14, -22]]) T.disc(EMBER, x, y, 1.4);
  },
  curiosidad(c, T) {
    c.fillStyle = '#2b1d1d';
    c.fillRect(-40, -40, 80, 80);
    T.disc('#b8402c', 6, 10, 24);
    T.crow(-16, -18, 1.55, true);
    T.crow(16, -24, 1.2, true);
    T.crow(-6, 4, 1.45);
    // un ojo que se abre en la luna
    c.save();
    c.translate(14, 20);
    T.poly(INK, [[-9, 0], [0, -5], [9, 0], [0, 5]]);
    T.disc('#ffd2a6', 0, 0, 2.6);
    c.restore();
  },
  interrogante(c, T) {
    // la máscara de cornamenta con los ojos cerrados y una pregunta
    c.fillStyle = '#101a1a';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, 4, 34, '227,88,57', .28);
    for (const side of [-1, 1]) {
      T.line(BONE, 3.4, [side * 9, -12], [side * 15, -22], [side * 13, -32]);
      T.line(BONE, 3, [side * 14, -22], [side * 23, -26], [side * 27, -35]);
      T.line(BONE, 2.6, [side * 15, -17], [side * 24, -14]);
    }
    T.poly(BONE, [[-15, -12], [15, -12], [13, 12], [0, 26], [-13, 12]], 2.4);
    T.poly('#b8aa86', [[3, -12], [15, -12], [13, 12], [0, 26], [3, 4]]);
    for (const side of [-1, 1]) T.line(INK, 2.6, [side * 4, -2], [side * 10, 0], [side * 12, -2]);
    T.line(INK, 1.8, [0, 8], [0, 18]);
    c.save();
    c.font = "bold 30px 'Impact','Arial Narrow Bold',sans-serif";
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 4;
    c.strokeStyle = INK;
    c.strokeText('?', 21, 17);
    c.fillStyle = EMBER;
    c.fillText('?', 21, 17);
    c.restore();
  },
  seisiete(c, T) {
    // la luna que mira, y el número
    c.fillStyle = '#1b1030';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, -8, 38, '255,210,150', .2);
    T.disc(MOON, 0, -8, 22, 2.4);
    T.disc('#d3c9b0', 8, -2, 10);
    for (const x of [-8, 8]) {
      T.poly(INK, [[x - 7, -10], [x, -15], [x + 7, -10], [x, -5]]);
      T.disc('#dbff52', x, -10, 2.3);
    }
    T.line(INK, 1.8, [-8, 5], [0, 8], [8, 5]);
    c.save();
    c.font = "bold 24px 'Impact','Arial Narrow Bold',sans-serif";
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 4;
    c.strokeStyle = INK;
    c.strokeText('67', 0, 29);
    c.fillStyle = '#dbff52';
    c.fillText('67', 0, 29);
    c.restore();
  },
  despertar(c, T) {
    c.fillStyle = '#0a0606';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, 24, 40, '200,40,20', .55);
    T.poly('#1e1610', [[-40, 4], [-24, 0], [-12, 6], [0, 2], [14, 7], [28, 0], [40, 5], [40, 40], [-40, 40]]);
    T.poly('#3a1a12', [[-40, 4], [-24, 0], [-12, 6], [0, 2], [14, 7], [28, 0], [40, 5], [40, 8], [-40, 8]]);
    for (const side of [-1, 1]) {
      T.glow(side * 10, -12, 10, '255,60,40', .8);
      T.poly('#ff4a3a', [[side * 5, -12], [side * 14, -15], [side * 12, -9]]);
    }
  },
  cazador(c, T) {
    c.fillStyle = '#1c1414';
    c.fillRect(-40, -40, 80, 80);
    T.mask(0, 8, 1.25, '#3a1a12');
    // la máscara, partida
    T.line(INK, 3, [2, -10], [-3, 4], [3, 14], [-1, 28]);
    T.line('#ff7a4d', 1.2, [2, -10], [-3, 4], [3, 14], [-1, 28]);
    for (const [x, y, r] of [[-20, 28, .4], [22, 24, -.6], [16, 32, .2]]) {
      c.save();
      c.translate(x, y);
      c.rotate(r);
      T.poly(BONE, [[-4, -2], [3, -3], [2, 3]]);
      c.restore();
    }
  },
  desafio(c, T) {
    c.fillStyle = '#220d0d';
    c.fillRect(-40, -40, 80, 80);
    T.disc('#b8402c', 0, -10, 24);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (i - 2) * .42;
      T.line('rgba(255,140,90,.5)', 3, [0, 6], [Math.cos(a) * 40, 6 + Math.sin(a) * 40]);
    }
    c.restore();
    T.mask(0, 4, 1.05, '#ffcf8a');
  },
  descanso(c, T) {
    c.fillStyle = '#121620';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, -18, 30, '214,220,228', .55);
    T.disc('#d6dce4', 0, -18, 12);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [x, y] of [[-14, -2], [8, -6], [18, 6], [-6, 8], [2, -12]]) T.disc('rgba(255,226,182,.9)', x, y, 1.2);
    c.restore();
    // la bufanda carmesí de Aldren, en el suelo
    T.poly('rgba(0,0,0,.4)', [[-28, 22], [28, 22], [24, 28], [-24, 28]]);
    T.line('#7d141d', 7, [-26, 20], [-14, 12], [-4, 24], [6, 18]);
    T.line(CRIM, 7, [2, 18], [14, 8], [24, 12], [28, 20]);
    T.line('#e3493f', 1.6, [4, 16], [14, 9], [24, 13]);
    for (let i = -1; i <= 1; i++) T.line('#8a1822', 1.2, [28, 20 + i * 2], [33, 22 + i * 2.6]);
  },
  unidos(c, T) {
    c.fillStyle = '#141a1c';
    c.fillRect(-40, -40, 80, 80);
    T.glow(0, 0, 18, '227,88,57', .45);
    T.mask(0, 2, .42);
    const cols = ['#4fc3f7', '#ffa15c', '#8fe07a', '#ff7a9a'];
    cols.forEach((col, i) => {
      const a = -Math.PI / 2 + (i / 4) * TAU + Math.PI / 4;
      const x = Math.cos(a) * 24, y = Math.sin(a) * 24;
      T.glow(x, y, 12, '255,190,110', .4);
      T.disc(col, x, y, 6, 2);
      T.disc('#fff3c8', x, y, 2);
    });
  },
  sinmargen(c, T) {
    c.fillStyle = '#140f12';
    c.fillRect(-40, -40, 80, 80);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const x = Math.cos(a) * 28, y = Math.sin(a) * 28;
      T.disc('rgba(255,110,60,.3)', x, y, 5);
      T.disc('#ff7a45', x, y, 3, 1);
    }
    T.heart(0, 2, 1.25, 1);
    T.line('rgba(255,255,255,.7)', 1.6, [-7, -4], [-4, -7]);
  },
  aliento(c, T) {
    c.fillStyle = '#1c1414';
    c.fillRect(-40, -40, 80, 80);
    T.glow(-4, 2, 22, '255,90,90', .35);
    T.heart(0, 2, 1.3, .5);
    for (const [x, y] of [[14, -20], [20, -10], [10, -28]]) T.disc(EMBER, x, y, 1.3);
  },
};

// ------------------------------------------------------------------ medallón
function medallion(c, rarity, S) {
  const [base, dark, light] = METALS[rarity] || METALS.comun;
  const R = S * .46;
  c.save();
  c.translate(S / 2, S / 2);
  // sombra y aro de metal
  c.fillStyle = 'rgba(0,0,0,.45)';
  c.beginPath();
  c.arc(2, 4, R, 0, TAU);
  c.fill();
  const g = c.createLinearGradient(-R, -R, R, R);
  g.addColorStop(0, light);
  g.addColorStop(.45, base);
  g.addColorStop(1, dark);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = S * .025;
  c.stroke();
  // muescas en el aro
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    c.strokeStyle = 'rgba(16,22,21,.45)';
    c.lineWidth = S * .012;
    c.beginPath();
    c.moveTo(Math.cos(a) * R * .86, Math.sin(a) * R * .86);
    c.lineTo(Math.cos(a) * R * .97, Math.sin(a) * R * .97);
    c.stroke();
  }
  c.restore();
  return R * .8;
}

function paint(id, rarity, S, state) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  if (state === 'sealed') {
    sealed(c, S);
    return cv;
  }
  const inner = medallion(c, rarity, S);
  c.save();
  c.translate(S / 2, S / 2);
  c.beginPath();
  c.arc(0, 0, inner, 0, TAU);
  c.clip();
  c.scale(inner / 40, inner / 40);
  (ICONS[id] || ICONS.noche)(c, tools(c));
  // viñeta interior
  const v = c.createRadialGradient(0, 0, 20, 0, 0, 42);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = v;
  c.fillRect(-42, -42, 84, 84);
  c.restore();
  c.save();
  c.translate(S / 2, S / 2);
  c.beginPath();
  c.arc(0, 0, inner, 0, TAU);
  c.strokeStyle = INK;
  c.lineWidth = S * .03;
  c.stroke();
  if (rarity === 'legendaria') {
    c.strokeStyle = 'rgba(255,120,110,.55)';
    c.lineWidth = S * .012;
    c.beginPath();
    c.arc(0, 0, inner + S * .02, 0, TAU);
    c.stroke();
  }
  c.restore();
  if (state === 'locked') {
    // bloqueado: ceniza (se ve qué representa, pero apagado)
    const out = document.createElement('canvas');
    out.width = out.height = S;
    const o = out.getContext('2d');
    o.filter = 'grayscale(1) brightness(.42) contrast(.9)';
    o.drawImage(cv, 0, 0);
    return out;
  }
  return cv;
}

/** Sobre lacrado: el aspecto de un secreto sin descubrir. */
function sealed(c, S) {
  c.save();
  c.translate(S / 2, S / 2);
  const w = S * .72, h = S * .5;
  c.rotate(-.05);
  c.fillStyle = 'rgba(0,0,0,.4)';
  c.fillRect(-w / 2 + 3, -h / 2 + 5, w, h);
  c.fillStyle = '#5b4a36';
  c.fillRect(-w / 2, -h / 2, w, h);
  c.strokeStyle = INK;
  c.lineWidth = S * .02;
  c.strokeRect(-w / 2, -h / 2, w, h);
  c.beginPath();
  c.moveTo(-w / 2, -h / 2);
  c.lineTo(0, h * .1);
  c.lineTo(w / 2, -h / 2);
  c.strokeStyle = 'rgba(16,22,21,.7)';
  c.stroke();
  // lacre con la marca de las astas
  const r = S * .13;
  c.fillStyle = '#7d141d';
  c.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, rr = r * (i % 2 ? .92 : 1.05);
    c.lineTo(Math.cos(a) * rr, h * .1 + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = '#3a060b';
  c.lineWidth = S * .012;
  c.beginPath();
  c.moveTo(0, h * .1 + r * .55);
  c.lineTo(0, h * .1 - r * .2);
  c.moveTo(0, h * .1 - r * .05);
  c.lineTo(-r * .55, h * .1 - r * .6);
  c.moveTo(0, h * .1 - r * .05);
  c.lineTo(r * .55, h * .1 - r * .6);
  c.stroke();
  c.restore();
}

const cache = new Map();
/** Imagen (dataURL) de una insignia: state = 'got' | 'locked' | 'sealed'. */
export function badgeURL(def, state = 'got', S = 128) {
  const key = `${def.id}:${state}:${S}`;
  if (!cache.has(key)) cache.set(key, paint(def.id, def.rarity, S, state).toDataURL());
  return cache.get(key);
}
/** Lienzo de una insignia (para escenas animadas). */
export function badgeCanvas(def, state = 'got', S = 128) {
  return paint(def.id, def.rarity, S, state);
}
export const ICON_IDS = Object.keys(ICONS);
