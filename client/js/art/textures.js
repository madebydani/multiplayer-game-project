/**
 * Arte procedural de HUNTED.
 *
 * Todos los sprites se dibujan con Canvas 2D al arrancar (BootScene) y se
 * registran como texturas de Phaser. Ventajas: no hay archivos con derechos,
 * el estilo es coherente y cada textura tiene una "clave" (key).
 *
 * Para sustituir un sprite por una imagen real basta con añadirla a
 * assets/manifest.json con la misma clave: BootScene la carga antes y este
 * generador NO sobrescribe texturas que ya existen.
 *
 * Los sprites V8 del manifest tienen cuatro orientaciones para mostrar frente, espalda y perfiles.
 * Los fallbacks conservan el mismo tamaño y orientación.
 */
const RNG = window.HuntedShared.RNG;
const C = window.HuntedShared.C;

const TAU = Math.PI * 2;

// ---------- utilidades de color ----------
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
}
function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function blob(ctx, x, y, r, rng, points = 9, wobble = 0.18) {
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * TAU;
    const rr = r * (1 - wobble / 2 + rng.next() * wobble);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.quadraticCurveTo(x + Math.cos(a - Math.PI / points) * rr * 1.08, y + Math.sin(a - Math.PI / points) * rr * 1.08, px, py);
  }
  ctx.closePath();
}

export function generateTextures(scene) {
  const tex = scene.textures;
  const rng = RNG.createRng(1337);

  function make(key, w, h, draw) {
    if (tex.exists(key)) return; // respetar imágenes reales cargadas desde manifest.json
    const c = tex.createCanvas(key, w, h);
    const ctx = c.getContext();
    draw(ctx, w, h);
    c.refresh();
  }

  // ======================================================== efectos básicos
  make('soft', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  make('light', 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
  make('shadow', 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  make('ring', 128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 5;
    circle(ctx, 64, 64, 58);
    ctx.stroke();
  });
  make('spark', 16, 16, (ctx) => {
    const g = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 16);
  });
  make('puff', 96, 96, (ctx) => {
    const r2 = RNG.createRng(77);
    for (let i = 0; i < 14; i++) {
      const x = 48 + (r2.next() - 0.5) * 40;
      const y = 48 + (r2.next() - 0.5) * 40;
      const r = 14 + r2.next() * 16;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(200,210,215,0.55)');
      g.addColorStop(1, 'rgba(200,210,215,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 96, 96);
    }
  });
  make('arrow', 48, 48, (ctx) => {
    ctx.fillStyle = '#ff5a72';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(44, 24);
    ctx.lineTo(10, 8);
    ctx.lineTo(18, 24);
    ctx.lineTo(10, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
  make('dust', 24, 24, (ctx) => {
    const g = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
    g.addColorStop(0, 'rgba(170,150,120,0.7)');
    g.addColorStop(1, 'rgba(170,150,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 24, 24);
  });

  // ======================================================== suelo
  // Tileset de hierba: 4 variantes de 32x32 en una tira
  make('tiles_grass', 128, 32, (ctx) => {
    const bases = ['#1b2b22', '#1c2d23', '#1a2a21', '#1d2e24'];
    for (let t = 0; t < 4; t++) {
      const ox = t * 32;
      ctx.fillStyle = '#1b2c23';
      ctx.fillRect(ox, 0, 32, 32);
      ctx.fillStyle = bases[t];
      ctx.fillRect(ox + 2, 2, 28, 28);
      for (let i = 0; i < 26; i++) {
        const x = ox + 1 + rng.next() * 30;
        const y = 1 + rng.next() * 30;
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(70,110,80,0.35)' : 'rgba(10,20,14,0.35)';
        ctx.fillRect(x, y, 1 + rng.next() * 2, 1 + rng.next() * 3);
      }
    }
  });
  make('dirt', 72, 72, (ctx) => {
    const g = ctx.createRadialGradient(36, 36, 4, 36, 36, 36);
    g.addColorStop(0, 'rgba(78,62,44,0.95)');
    g.addColorStop(0.6, 'rgba(66,54,38,0.75)');
    g.addColorStop(1, 'rgba(60,50,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 72, 72);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(110,92,66,0.5)' : 'rgba(40,32,22,0.5)';
      const a = rng.next() * TAU;
      const d = rng.next() * 22;
      ctx.fillRect(36 + Math.cos(a) * d, 36 + Math.sin(a) * d, 2, 2);
    }
  });
  make('clearing', 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(60,84,58,0.55)');
    g.addColorStop(1, 'rgba(60,84,58,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  make('moss', 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(12,24,18,0.6)');
    g.addColorStop(1, 'rgba(12,24,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });

  // ======================================================== pueblo en ruinas
  // Suelo de tierra y ceniza (4 variantes, mismo formato que la hierba)
  make('tiles_village', 128, 32, (ctx) => {
    const bases = ['#1d1b1a', '#201d1b', '#1b1a1a', '#221f1c'];
    for (let t = 0; t < 4; t++) {
      const ox = t * 32;
      ctx.fillStyle = '#1e1c1b';
      ctx.fillRect(ox, 0, 32, 32);
      ctx.fillStyle = bases[t];
      ctx.fillRect(ox + 2, 2, 28, 28);
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(90,80,70,0.3)' : 'rgba(5,5,8,0.4)';
        ctx.fillRect(ox + 1 + rng.next() * 30, 1 + rng.next() * 30, 1 + rng.next() * 2, 1 + rng.next() * 2);
      }
    }
  });
  // adoquines de las calles (mancha suave, como la tierra de los caminos)
  make('cobble', 72, 72, (ctx) => {
    const g = ctx.createRadialGradient(36, 36, 6, 36, 36, 36);
    g.addColorStop(0, 'rgba(58,58,62,0.95)');
    g.addColorStop(0.7, 'rgba(50,50,54,0.8)');
    g.addColorStop(1, 'rgba(45,45,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 72, 72);
    for (let y = 10; y < 62; y += 9) {
      for (let x = 10 + (y % 18 ? 4 : 0); x < 62; x += 10) {
        if ((x - 36) ** 2 + (y - 36) ** 2 > 26 * 26) continue;
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(85,85,90,0.75)' : 'rgba(70,70,76,0.75)';
        roundRect(ctx, x, y, 8, 7, 2);
        ctx.fill();
      }
    }
  });
  // árbol quemado (solo ramas)
  for (let v = 0; v < 2; v++) {
    make(`deadcanopy${v}`, 160, 160, (ctx) => {
      const r2 = RNG.createRng(700 + v);
      ctx.strokeStyle = v ? '#2a2420' : '#241f1c';
      ctx.lineCap = 'round';
      const branch = (x, y, ang, len, w, depth) => {
        if (depth === 0 || len < 8) return;
        const x2 = x + Math.cos(ang) * len;
        const y2 = y + Math.sin(ang) * len;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        branch(x2, y2, ang - 0.5 + r2.next() * 0.3, len * 0.7, w * 0.65, depth - 1);
        branch(x2, y2, ang + 0.4 + r2.next() * 0.3, len * 0.65, w * 0.65, depth - 1);
      };
      for (let i = 0; i < 6; i++) branch(80, 80, (i / 6) * TAU + r2.next() * 0.4, 30 + r2.next() * 12, 7, 4);
      ctx.fillStyle = '#1a1614';
      circle(ctx, 80, 80, 10);
      ctx.fill();
      // brasas en algunas ramas
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = 'rgba(255,120,40,0.55)';
        circle(ctx, 30 + r2.next() * 100, 30 + r2.next() * 100, 1.5);
        ctx.fill();
      }
    });
  }
  for (let v = 0; v < 3; v++) {
    make(`rubble${v}`, 64, 64, (ctx) => {
      const r2 = RNG.createRng(800 + v);
      for (let i = 0; i < 14; i++) {
        const x = 32 + (r2.next() - 0.5) * 40;
        const y = 32 + (r2.next() - 0.5) * 40;
        ctx.fillStyle = ['#6b4038', '#7a4a3e', '#4d4a48', '#5c5753', '#3a2a22'][i % 5];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r2.next() * TAU);
        ctx.fillRect(-7, -4, 14, 8);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      circle(ctx, 34, 36, 20);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = ['#8a5446', '#6a6560'][i % 2];
        ctx.fillRect(18 + r2.next() * 28, 18 + r2.next() * 28, 9, 5);
      }
    });
  }
  make('brickwall', 64, 16, (ctx) => {
    ctx.fillStyle = '#2a1a16';
    ctx.fillRect(0, 0, 64, 16);
    for (let row = 0; row < 2; row++) {
      for (let x = row ? -8 : 0; x < 64; x += 16) {
        ctx.fillStyle = (x + row * 3) % 3 ? '#6b3d33' : '#5a332b';
        ctx.fillRect(x + 1, row * 8 + 1, 14, 6);
      }
    }
    // quemado arriba
    const g = ctx.createLinearGradient(0, 0, 0, 16);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 16);
  });
  make('floor_burnt', 32, 32, (ctx) => {
    ctx.fillStyle = '#1f1812';
    ctx.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#2e241a' : '#33281d';
      ctx.fillRect(0, i * 8 + 1, 32, 6);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    for (let i = 0; i < 5; i++) ctx.fillRect(rng.next() * 32, rng.next() * 32, 6, 3);
  });
  make('scorch', 96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 4, 48, 48, 48);
    g.addColorStop(0, 'rgba(0,0,0,0.65)');
    g.addColorStop(0.6, 'rgba(10,6,4,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  });
  make('debris', 40, 30, (ctx) => {
    ctx.fillStyle = '#4a3322';
    ctx.save();
    ctx.translate(20, 15);
    ctx.rotate(0.4);
    ctx.fillRect(-16, -3, 32, 6);
    ctx.rotate(-0.9);
    ctx.fillRect(-12, -2, 24, 5);
    ctx.restore();
    ctx.fillStyle = '#2a1d14';
    ctx.fillRect(6, 20, 10, 4);
  });
  make('bricks', 36, 28, (ctx) => {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#6b3d33' : '#7a463a';
      ctx.fillRect(4 + (i % 3) * 10, 4 + Math.floor(i / 3) * 10, 9, 6);
    }
  });
  make('fountain', 80, 80, (ctx) => {
    ctx.fillStyle = '#3e3d42';
    circle(ctx, 40, 40, 38);
    ctx.fill();
    ctx.fillStyle = '#55545a';
    circle(ctx, 40, 40, 33);
    ctx.fill();
    const g = ctx.createRadialGradient(40, 40, 2, 40, 40, 28);
    g.addColorStop(0, '#0c1418');
    g.addColorStop(1, '#16262c');
    ctx.fillStyle = g;
    circle(ctx, 40, 40, 27);
    ctx.fill();
    ctx.fillStyle = '#4a494e';
    circle(ctx, 40, 40, 9);
    ctx.fill();
    // grieta y pedazo caído
    ctx.strokeStyle = '#1b1b1f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(62, 14);
    ctx.lineTo(54, 28);
    ctx.lineTo(60, 36);
    ctx.stroke();
  });
  make('brazier', 32, 32, (ctx) => {
    ctx.fillStyle = '#2a2624';
    circle(ctx, 16, 16, 14);
    ctx.fill();
    ctx.fillStyle = '#4a4542';
    circle(ctx, 16, 16, 11);
    ctx.fill();
    ctx.fillStyle = '#1a0e08';
    circle(ctx, 16, 16, 8);
    ctx.fill();
  });
  make('cart', 64, 34, (ctx) => {
    ctx.fillStyle = '#3a2716';
    ctx.fillRect(2, 4, 50, 26);
    ctx.fillStyle = '#5e4028';
    for (let x = 4; x < 50; x += 8) ctx.fillRect(x, 6, 6, 22);
    ctx.fillStyle = '#2a2a2e';
    circle(ctx, 14, 31, 5);
    ctx.fill();
    circle(ctx, 40, 3, 5);
    ctx.fill();
    ctx.strokeStyle = '#3a2716';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(52, 17);
    ctx.lineTo(63, 12);
    ctx.stroke();
  });
  make('fence', 96, 10, (ctx) => {
    ctx.fillStyle = '#3a2716';
    ctx.fillRect(0, 3, 40, 4);
    ctx.fillRect(56, 3, 40, 4);
    ctx.fillStyle = '#4e3520';
    for (let x = 2; x < 96; x += 12) if (x < 40 || x > 56) ctx.fillRect(x, 0, 4, 10);
  });

  // ======================================================== instituto abandonado
  // linóleo a cuadros, sucio y gastado (4 variantes)
  make('tiles_school', 128, 32, (ctx) => {
    for (let t = 0; t < 4; t++) {
      const ox = t * 32;
      for (let q = 0; q < 4; q++) {
        const qx = ox + (q % 2) * 16;
        const qy = Math.floor(q / 2) * 16;
        ctx.fillStyle = (q === 0 || q === 3) !== (t % 2 === 1) ? '#2a2e30' : '#23272a';
        ctx.fillRect(qx, qy, 16, 16);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, 0.5, 31, 31);
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(80,90,85,0.25)' : 'rgba(0,0,0,0.3)';
        ctx.fillRect(ox + rng.next() * 30, rng.next() * 30, 2 + rng.next() * 3, 1 + rng.next() * 2);
      }
    }
  });
  make('floor_school', 32, 32, (ctx) => {
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = q === 0 || q === 3 ? '#2a2e30' : '#23272a';
      ctx.fillRect((q % 2) * 16, Math.floor(q / 2) * 16, 16, 16);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.strokeRect(0.5, 0.5, 31, 31);
  });
  // franja más clara por el centro de los pasillos (desgaste de pisadas)
  make('corrfloor', 72, 72, (ctx) => {
    const g = ctx.createRadialGradient(36, 36, 4, 36, 36, 36);
    g.addColorStop(0, 'rgba(70,78,76,0.6)');
    g.addColorStop(1, 'rgba(70,78,76,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 72, 72);
  });
  // pared vista desde arriba: borde superior iluminado y pintura desconchada
  make('schoolwall', 32, 32, (ctx) => {
    ctx.fillStyle = '#4a5552';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#5d6b67';
    ctx.fillRect(2, 2, 28, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(2, 2, 28, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(2, 26, 28, 4);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(40,30,25,0.35)';
      ctx.fillRect(4 + rng.next() * 22, 6 + rng.next() * 18, 3 + rng.next() * 4, 2);
    }
  });
  // relleno de los bloques macizos (techo oscuro, no se puede entrar)
  make('wallfill', 32, 32, (ctx) => {
    ctx.fillStyle = '#15191b';
    ctx.fillRect(0, 0, 32, 32);
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.lineTo(32, 0);
    ctx.stroke();
  });
  // taquilla metálica (la puerta mira hacia abajo)
  make('locker', 30, 20, (ctx) => {
    ctx.fillStyle = '#24403a';
    ctx.fillRect(0, 0, 30, 20);
    ctx.fillStyle = '#2f5a50';
    ctx.fillRect(1, 1, 28, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    for (let k = 0; k < 4; k++) ctx.fillRect(5 + k * 5, 4, 3, 1.5); // rejilla de ventilación
    ctx.fillStyle = '#9aa7b2';
    ctx.fillRect(23, 9, 3, 4); // tirador
    ctx.fillStyle = '#15241f';
    ctx.fillRect(0, 17, 30, 3); // puerta (frente)
  });
  for (let v = 0; v < 3; v++) {
    make(`desk${v}`, 44, 26, (ctx) => {
      ctx.fillStyle = '#3a2c20';
      ctx.fillRect(0, 0, 44, 26);
      ctx.fillStyle = ['#8a6a48', '#7a5e40', '#6d5640'][v];
      ctx.fillRect(2, 2, 40, 22);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(2, 18, 40, 6);
      if (v === 2) {
        // pupitre rayado y con un libro
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.moveTo(6, 6);
        ctx.lineTo(20, 14);
        ctx.stroke();
        ctx.fillStyle = '#7a2e2e';
        ctx.fillRect(26, 5, 10, 8);
      }
    });
  }
  make('tdesk', 64, 30, (ctx) => {
    ctx.fillStyle = '#2a1d14';
    ctx.fillRect(0, 0, 64, 30);
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(2, 2, 60, 26);
    ctx.fillStyle = '#efe6cf';
    ctx.fillRect(10, 8, 14, 10);
    ctx.fillRect(14, 10, 14, 10);
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(40, 8, 14, 10); // un viejo flexo
  });
  make('board', 110, 14, (ctx) => {
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(0, 0, 110, 14);
    ctx.fillStyle = '#1f3a2c';
    ctx.fillRect(3, 2, 104, 10);
    ctx.strokeStyle = 'rgba(230,230,220,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, 6);
    ctx.lineTo(40, 6);
    ctx.moveTo(14, 9);
    ctx.lineTo(60, 8);
    ctx.stroke();
  });
  make('stain', 96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 4, 48, 48, 48);
    g.addColorStop(0, 'rgba(20,30,28,0.55)');
    g.addColorStop(1, 'rgba(20,30,28,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  });
  make('paper', 18, 14, (ctx) => {
    ctx.fillStyle = '#d8d2bf';
    ctx.fillRect(1, 1, 16, 12);
    ctx.strokeStyle = 'rgba(80,80,90,0.5)';
    ctx.beginPath();
    ctx.moveTo(3, 5);
    ctx.lineTo(14, 5);
    ctx.moveTo(3, 8);
    ctx.lineTo(12, 8);
    ctx.stroke();
  });
  make('book', 16, 20, (ctx) => {
    ctx.fillStyle = '#5a2e3a';
    ctx.fillRect(1, 1, 14, 18);
    ctx.fillStyle = '#d8d2bf';
    ctx.fillRect(12, 2, 2, 16);
  });

  // ======================================================== decoración (atlas)
  // Cada decoración ocupa una celda de 24x24 del atlas "decor".
  const decorFrames = [];
  const DECOR = [
    ['grass', 2],
    ['leaf', 4],
    ['flower', 3],
    ['mushroom', 2],
    ['pebble', 2],
    ['fern', 2],
    ['stump', 1],
    ['ash', 2],
    ['brick', 2],
    ['plank', 2],
    ['paper', 2],
    ['glass', 2],
    ['book', 2],
  ];
  DECOR.forEach(([type, n]) => {
    for (let v = 0; v < n; v++) decorFrames.push(`${type}${v}`);
  });
  make('decor', decorFrames.length * 24, 24, (ctx) => {
    decorFrames.forEach((name, i) => {
      const ox = i * 24 + 12;
      const oy = 12;
      const type = name.replace(/\d+$/, '');
      const v = Number(name.slice(type.length));
      ctx.save();
      if (type === 'grass') {
        ctx.strokeStyle = v ? '#3f6b47' : '#355c3d';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 6; k++) {
          ctx.beginPath();
          ctx.moveTo(ox + (k - 3) * 2, oy + 7);
          ctx.quadraticCurveTo(ox + (k - 3) * 3, oy - 2, ox + (k - 3) * 4 + (v ? 2 : -2), oy - 8 + (k % 2) * 3);
          ctx.stroke();
        }
      } else if (type === 'leaf') {
        ctx.fillStyle = ['#6b4f2a', '#7c5a2c', '#4f5f2c', '#8a3f2a'][v];
        ellipse(ctx, ox, oy, 6, 3, 0.6 * v);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(ox - 5, oy);
        ctx.lineTo(ox + 5, oy);
        ctx.stroke();
      } else if (type === 'flower') {
        const col = ['#b9a7ff', '#8fd3ff', '#ffd27a'][v];
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU;
          ctx.fillStyle = col;
          circle(ctx, ox + Math.cos(a) * 3, oy + Math.sin(a) * 3, 2.4);
          ctx.fill();
        }
        ctx.fillStyle = '#fff6c9';
        circle(ctx, ox, oy, 1.6);
        ctx.fill();
      } else if (type === 'mushroom') {
        ctx.shadowColor = v ? 'rgba(120,220,255,0.7)' : 'rgba(255,120,120,0.5)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = v ? '#6fd6ff' : '#c9463d';
        circle(ctx, ox - 3, oy, 4.5);
        ctx.fill();
        circle(ctx, ox + 4, oy + 3, 3);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        circle(ctx, ox - 4, oy - 1, 1);
        ctx.fill();
        circle(ctx, ox - 1, oy + 1, 0.8);
        ctx.fill();
      } else if (type === 'pebble') {
        ctx.fillStyle = v ? '#59606a' : '#4b525b';
        ellipse(ctx, ox, oy, 4, 3);
        ctx.fill();
        ctx.fillStyle = '#6c737c';
        ellipse(ctx, ox + 5, oy + 4, 2.5, 2);
        ctx.fill();
      } else if (type === 'fern') {
        ctx.strokeStyle = v ? '#2f5c3a' : '#3b6a3e';
        ctx.lineWidth = 2;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU + v;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.quadraticCurveTo(ox + Math.cos(a + 0.4) * 6, oy + Math.sin(a + 0.4) * 6, ox + Math.cos(a) * 11, oy + Math.sin(a) * 11);
          ctx.stroke();
        }
      } else if (type === 'ash') {
        ctx.fillStyle = v ? 'rgba(120,115,110,0.45)' : 'rgba(90,85,80,0.5)';
        blob(ctx, ox, oy, 8, RNG.createRng(50 + v), 7, 0.5);
        ctx.fill();
      } else if (type === 'brick') {
        ctx.fillStyle = v ? '#6b3d33' : '#7a463a';
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(v ? 0.5 : -0.3);
        ctx.fillRect(-6, -3, 12, 6);
        ctx.restore();
      } else if (type === 'plank') {
        ctx.fillStyle = v ? '#3a2716' : '#2a1c10';
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(v ? 0.8 : -0.6);
        ctx.fillRect(-10, -2, 20, 4);
        ctx.restore();
      } else if (type === 'paper') {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(v ? 0.6 : -0.4);
        ctx.fillStyle = v ? 'rgba(150,145,128,0.8)' : 'rgba(170,164,148,0.8)';
        ctx.fillRect(-7, -5, 14, 10);
        ctx.restore();
      } else if (type === 'glass') {
        ctx.fillStyle = 'rgba(190,220,230,0.65)';
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(ox + (k - 2) * 4, oy - 2 + v);
          ctx.lineTo(ox + (k - 2) * 4 + 3, oy + 3);
          ctx.lineTo(ox + (k - 2) * 4 - 1, oy + 4);
          ctx.closePath();
          ctx.fill();
        }
      } else if (type === 'book') {
        ctx.fillStyle = v ? '#2e4a6a' : '#6a2e2e';
        ctx.fillRect(ox - 5, oy - 6, 10, 12);
      } else if (type === 'stump') {
        ctx.fillStyle = '#4a3624';
        circle(ctx, ox, oy, 8);
        ctx.fill();
        ctx.fillStyle = '#8a6a45';
        circle(ctx, ox, oy, 6.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(70,50,30,0.8)';
        ctx.lineWidth = 0.8;
        circle(ctx, ox, oy, 4);
        ctx.stroke();
        circle(ctx, ox, oy, 2);
        ctx.stroke();
      }
      ctx.restore();
    });
  });
  const decorTex = tex.get('decor');
  if (decorTex && decorTex.source[0] && decorTex.source[0].width === decorFrames.length * 24) {
    decorFrames.forEach((name, i) => {
      if (!decorTex.has(name)) decorTex.add(name, 0, i * 24, 0, 24, 24);
    });
  }

  // ======================================================== árboles
  const CANOPY = [
    ['#183429', '#24493a', '#36654f', '#4f8569'], // pino verde azulado
    ['#1a3324', '#264a32', '#3a6a45', '#5a8c5c'], // roble
    ['#1d2f2c', '#2b4744', '#3e625c', '#5f8780'], // abeto frío
    ['#2a2f1f', '#3d4729', '#57643a', '#7d8a4f'], // otoñal apagado
  ];
  CANOPY.forEach((pal, v) => {
    make(`canopy${v}`, 160, 160, (ctx) => {
      const r2 = RNG.createRng(100 + v);
      const cx = 80;
      const cy = 80;
      ctx.save();
      if (v === 0 || v === 2) {
        // conífera: estrellas superpuestas
        for (let layer = 0; layer < 4; layer++) {
          const R = 72 - layer * 15;
          const spikes = 9 + layer;
          ctx.fillStyle = pal[layer];
          ctx.beginPath();
          for (let i = 0; i <= spikes * 2; i++) {
            const a = (i / (spikes * 2)) * TAU + layer * 0.3;
            const rr = i % 2 === 0 ? R : R * 0.72;
            const px = cx + Math.cos(a) * rr - layer * 3;
            const py = cy + Math.sin(a) * rr - layer * 3;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = pal[3];
        circle(ctx, cx - 10, cy - 10, 7);
        ctx.fill();
      } else {
        // frondoso: grupos de hojas
        ctx.fillStyle = pal[0];
        blob(ctx, cx, cy, 70, r2, 11, 0.2);
        ctx.fill();
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + r2.next();
          const d = 30 + r2.next() * 18;
          ctx.fillStyle = pal[1];
          blob(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 26 + r2.next() * 8, r2, 8, 0.25);
          ctx.fill();
        }
        for (let i = 0; i < 7; i++) {
          const a = r2.next() * TAU;
          const d = r2.next() * 34;
          ctx.fillStyle = pal[2];
          blob(ctx, cx - 10 + Math.cos(a) * d, cy - 10 + Math.sin(a) * d, 16 + r2.next() * 8, r2, 7, 0.3);
          ctx.fill();
        }
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = rgba(pal[3].length === 7 ? pal[3] : '#5a8c5c', 0.7);
          circle(ctx, cx - 22 + r2.next() * 30, cy - 26 + r2.next() * 30, 5 + r2.next() * 5);
          ctx.fill();
        }
      }
      // textura de hojas
      for (let i = 0; i < 220; i++) {
        const a = r2.next() * TAU;
        const d = r2.next() * 66;
        ctx.fillStyle = r2.chance(0.5) ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 2);
      }
      // sombreado inferior derecho para dar volumen
      const sh = ctx.createRadialGradient(cx - 26, cy - 26, 10, cx, cy, 80);
      sh.addColorStop(0, 'rgba(255,255,255,0.05)');
      sh.addColorStop(0.7, 'rgba(0,0,0,0)');
      sh.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, 160, 160);
      ctx.restore();
    });
  });
  make('trunk', 40, 40, (ctx) => {
    ctx.fillStyle = '#2f2216';
    circle(ctx, 20, 20, 18);
    ctx.fill();
    ctx.fillStyle = '#4a3522';
    circle(ctx, 19, 19, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,12,0.6)';
    ctx.lineWidth = 1;
    for (let r = 4; r < 14; r += 3.5) {
      circle(ctx, 19, 19, r);
      ctx.stroke();
    }
    // raíces
    ctx.strokeStyle = '#2f2216';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      ctx.beginPath();
      ctx.moveTo(20 + Math.cos(a) * 14, 20 + Math.sin(a) * 14);
      ctx.lineTo(20 + Math.cos(a) * 19, 20 + Math.sin(a) * 19);
      ctx.stroke();
    }
  });

  // ======================================================== rocas, arbustos
  for (let v = 0; v < 3; v++) {
    make(`rock${v}`, 64, 64, (ctx) => {
      const r2 = RNG.createRng(200 + v);
      const base = ['#4a525c', '#535a54', '#4b4f5e'][v];
      ctx.fillStyle = shade(base, -0.35);
      blob(ctx, 32, 33, 29, r2, 7, 0.22);
      ctx.fill();
      ctx.fillStyle = base;
      blob(ctx, 30, 30, 26, r2, 7, 0.22);
      ctx.fill();
      ctx.fillStyle = shade(base, 0.18);
      blob(ctx, 25, 24, 13, r2, 6, 0.3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(22, 36);
      ctx.lineTo(32, 30);
      ctx.lineTo(40, 40);
      ctx.stroke();
      if (v !== 1) {
        ctx.fillStyle = 'rgba(70,110,70,0.55)';
        blob(ctx, 38, 40, 8, r2, 6, 0.4);
        ctx.fill();
      }
    });
  }
  for (let v = 0; v < 3; v++) {
    make(`bush${v}`, 80, 80, (ctx) => {
      const r2 = RNG.createRng(300 + v);
      const pal = [['#1f3f2b', '#2d5a3a', '#3f7a4c'], ['#22402e', '#30603f', '#46805a'], ['#1d3b30', '#2a5446', '#3c7462']][v];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        ctx.fillStyle = pal[0];
        circle(ctx, 40 + Math.cos(a) * 18, 40 + Math.sin(a) * 18, 18);
        ctx.fill();
      }
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = pal[1];
        circle(ctx, 34 + r2.next() * 14, 34 + r2.next() * 14, 12 + r2.next() * 5);
        ctx.fill();
      }
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = pal[2];
        circle(ctx, 28 + r2.next() * 18, 28 + r2.next() * 18, 5 + r2.next() * 4);
        ctx.fill();
      }
      if (v === 1) {
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = '#9b5bd6';
          circle(ctx, 18 + r2.next() * 44, 18 + r2.next() * 44, 2.2);
          ctx.fill();
        }
      } else if (v === 2) {
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = '#e8e3c7';
          circle(ctx, 18 + r2.next() * 44, 18 + r2.next() * 44, 1.8);
          ctx.fill();
        }
      }
    });
  }

  // ======================================================== estructuras
  for (let v = 0; v < 3; v++) {
    make(`cabin${v}`, 160, 128, (ctx) => {
      const r2 = RNG.createRng(400 + v);
      const roof = ['#5a3b2a', '#4a3a33', '#3f4a3d'][v];
      // pared visible (borde)
      ctx.fillStyle = '#2b1d14';
      roundRect(ctx, 0, 0, 160, 128, 6);
      ctx.fill();
      // dos aguas del tejado
      const grad1 = ctx.createLinearGradient(0, 0, 0, 64);
      grad1.addColorStop(0, shade(roof, 0.1));
      grad1.addColorStop(1, shade(roof, -0.1));
      ctx.fillStyle = grad1;
      ctx.fillRect(5, 5, 150, 59);
      const grad2 = ctx.createLinearGradient(0, 64, 0, 124);
      grad2.addColorStop(0, shade(roof, -0.3));
      grad2.addColorStop(1, shade(roof, -0.45));
      ctx.fillStyle = grad2;
      ctx.fillRect(5, 64, 150, 59);
      // tablas
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      for (let y = 14; y < 124; y += 10) {
        if (Math.abs(y - 64) < 4) continue;
        ctx.beginPath();
        ctx.moveTo(5, y);
        ctx.lineTo(155, y);
        ctx.stroke();
        for (let x = 5 + r2.int(0, 30); x < 155; x += r2.int(26, 44)) {
          ctx.beginPath();
          ctx.moveTo(x, y - 10);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
      // cumbrera
      ctx.fillStyle = shade(roof, -0.55);
      ctx.fillRect(3, 60, 154, 8);
      // musgo
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = `rgba(70,110,70,${0.25 + r2.next() * 0.3})`;
        blob(ctx, 10 + r2.next() * 140, 10 + r2.next() * 108, 6 + r2.next() * 10, r2, 6, 0.5);
        ctx.fill();
      }
      // chimenea
      ctx.fillStyle = '#3a3a3f';
      ctx.fillRect(112, 22, 20, 20);
      ctx.fillStyle = '#111';
      ctx.fillRect(116, 26, 12, 12);
      if (v === 2) {
        // agujero en el tejado
        ctx.fillStyle = '#0d0907';
        blob(ctx, 50, 92, 14, r2, 7, 0.5);
        ctx.fill();
        ctx.strokeStyle = '#6a4a30';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(38, 84);
        ctx.lineTo(62, 98);
        ctx.stroke();
      }
    });
  }
  // ---- casa en la que se puede entrar
  make('floor', 32, 32, (ctx) => {
    // tablones de madera del suelo interior (se repite como tileSprite)
    ctx.fillStyle = '#3e2c1d';
    ctx.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#56402a' : '#5d4630';
      ctx.fillRect(0, i * 8 + 1, 32, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect((i * 13) % 32, i * 8 + 1, 1, 6);
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(255,230,190,0.05)';
      ctx.fillRect(rng.next() * 32, rng.next() * 32, 3, 1);
    }
  });
  make('logwall', 64, 16, (ctx) => {
    ctx.fillStyle = '#2a1c11';
    ctx.fillRect(0, 0, 64, 16);
    const g = ctx.createLinearGradient(0, 0, 0, 16);
    g.addColorStop(0, '#7a5634');
    g.addColorStop(0.5, '#5b3e25');
    g.addColorStop(1, '#3a2716');
    ctx.fillStyle = g;
    ctx.fillRect(0, 2, 64, 12);
    ctx.strokeStyle = 'rgba(30,18,10,0.6)';
    ctx.lineWidth = 1;
    for (let x = 8; x < 64; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 3);
      ctx.lineTo(x + 3, 13);
      ctx.stroke();
    }
  });
  for (let v = 0; v < 2; v++) {
    make(`houseroof${v}`, 256, 192, (ctx) => {
      const r2 = RNG.createRng(500 + v);
      const tile = ['#6b3a2e', '#3f4f5a'][v];
      ctx.fillStyle = '#1c120c';
      roundRect(ctx, 0, 0, 256, 192, 8);
      ctx.fill();
      // cuatro aguas: trapecios con distinta luz
      const faces = [
        { pts: [[6, 6], [250, 6], [190, 96], [66, 96]], s: 0.12 },
        { pts: [[6, 186], [250, 186], [190, 96], [66, 96]], s: -0.35 },
        { pts: [[6, 6], [66, 96], [6, 186]], s: -0.1 },
        { pts: [[250, 6], [190, 96], [250, 186]], s: -0.22 },
      ];
      faces.forEach((f) => {
        ctx.fillStyle = shade(tile, f.s);
        ctx.beginPath();
        f.pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fill();
      });
      // tejas
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.2;
      for (let y = 14; y < 186; y += 9) {
        ctx.beginPath();
        ctx.moveTo(6, y);
        ctx.lineTo(250, y);
        ctx.stroke();
      }
      // caballete
      ctx.strokeStyle = shade(tile, -0.6);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(66, 96);
      ctx.lineTo(190, 96);
      ctx.stroke();
      // musgo y chimenea
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = `rgba(70,110,70,${0.2 + r2.next() * 0.3})`;
        blob(ctx, 14 + r2.next() * 228, 14 + r2.next() * 164, 6 + r2.next() * 12, r2, 6, 0.5);
        ctx.fill();
      }
      ctx.fillStyle = '#44403d';
      ctx.fillRect(170, 36, 24, 24);
      ctx.fillStyle = '#121010';
      ctx.fillRect(175, 41, 14, 14);
    });
  }
  make('chest', 44, 32, (ctx) => {
    ctx.fillStyle = '#3a2414';
    roundRect(ctx, 2, 4, 40, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#7a4f2a';
    roundRect(ctx, 4, 6, 36, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#c9a24a';
    ctx.fillRect(4, 14, 36, 3);
    ctx.fillRect(19, 11, 6, 9);
    ctx.fillStyle = '#2a1a0e';
    ctx.fillRect(21, 15, 2, 3);
  });
  // ---- muebles (con colisión): se dibujan "de frente" y se escalan al rectángulo
  const WOOD = '#6b4a2e';
  make('furn_bed', 40, 60, (ctx) => {
    ctx.fillStyle = '#3b2716';
    roundRect(ctx, 0, 0, 40, 60, 4);
    ctx.fill();
    ctx.fillStyle = '#e8e1d2';
    roundRect(ctx, 4, 4, 32, 14, 4); // almohada
    ctx.fill();
    ctx.fillStyle = '#5a6f8c';
    roundRect(ctx, 3, 20, 34, 37, 3); // manta
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    for (let y = 26; y < 56; y += 6) {
      ctx.beginPath();
      ctx.moveTo(5, y);
      ctx.lineTo(35, y);
      ctx.stroke();
    }
  });
  const shelf = (ctx, w, h) => {
    ctx.fillStyle = '#2e1f12';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = WOOD;
    ctx.fillRect(2, 2, w - 4, h - 4);
    const cols = ['#8c3b3b', '#3b6d8c', '#c9a24a', '#4f7a4a', '#7a5a8c'];
    for (let y = 4; y < h - 6; y += 7) {
      for (let x = 4; x < w - 4; x += 3) {
        ctx.fillStyle = cols[(x * 7 + y) % cols.length];
        ctx.fillRect(x, y, 2, 5);
      }
    }
  };
  make('furn_shelf', 20, 56, (ctx) => shelf(ctx, 20, 56));
  make('furn_bookshelf', 20, 80, (ctx) => shelf(ctx, 20, 80));
  make('furn_wardrobe', 30, 72, (ctx) => {
    ctx.fillStyle = '#3a2716';
    ctx.fillRect(0, 0, 30, 72);
    ctx.fillStyle = WOOD;
    ctx.fillRect(2, 2, 26, 33);
    ctx.fillRect(2, 37, 26, 33);
    ctx.fillStyle = '#c9a24a';
    ctx.fillRect(13, 30, 4, 2);
    ctx.fillRect(13, 40, 4, 2);
  });
  make('furn_table', 112, 44, (ctx) => {
    ctx.fillStyle = '#3a2716';
    roundRect(ctx, 0, 0, 112, 44, 6);
    ctx.fill();
    const g = ctx.createLinearGradient(0, 0, 0, 44);
    g.addColorStop(0, '#80583a');
    g.addColorStop(1, '#5e3f27');
    ctx.fillStyle = g;
    roundRect(ctx, 3, 3, 106, 38, 5);
    ctx.fill();
    ctx.fillStyle = '#e8e1d2';
    for (const x of [24, 56, 88]) {
      circle(ctx, x, 14, 5);
      ctx.fill();
      circle(ctx, x, 30, 5);
      ctx.fill();
    }
  });
  make('furn_desk', 84, 28, (ctx) => {
    ctx.fillStyle = '#3a2716';
    ctx.fillRect(0, 0, 84, 28);
    ctx.fillStyle = '#74502f';
    ctx.fillRect(2, 2, 80, 24);
    ctx.fillStyle = '#efe6cf';
    ctx.fillRect(14, 8, 18, 13); // papeles
    ctx.fillStyle = '#2b3540';
    ctx.fillRect(50, 6, 4, 16); // pluma / libro
    ctx.fillStyle = '#8c3b3b';
    ctx.fillRect(58, 8, 14, 11);
  });
  make('furn_fireplace', 64, 18, (ctx) => {
    ctx.fillStyle = '#4a4f56';
    ctx.fillRect(0, 0, 64, 18);
    ctx.fillStyle = '#5e656e';
    for (let x = 0; x < 64; x += 8) ctx.fillRect(x + 1, 1, 6, 4);
    ctx.fillStyle = '#140c08';
    ctx.fillRect(14, 6, 36, 12);
    const g = ctx.createRadialGradient(32, 14, 0, 32, 14, 14);
    g.addColorStop(0, 'rgba(255,220,140,1)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(14, 6, 36, 12);
  });
  make('furn_sofa', 80, 30, (ctx) => {
    ctx.fillStyle = '#4a2430';
    roundRect(ctx, 0, 0, 80, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#7a3a4c';
    roundRect(ctx, 6, 6, 32, 20, 5);
    ctx.fill();
    roundRect(ctx, 42, 6, 32, 20, 5);
    ctx.fill();
  });
  // ---- decoración interior (sin colisión)
  make('rug', 96, 64, (ctx) => {
    ctx.fillStyle = '#6e2f2f';
    roundRect(ctx, 0, 0, 96, 64, 6);
    ctx.fill();
    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 2;
    roundRect(ctx, 6, 6, 84, 52, 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(201,162,74,0.5)';
    ctx.beginPath();
    ctx.moveTo(48, 14);
    ctx.lineTo(80, 32);
    ctx.lineTo(48, 50);
    ctx.lineTo(16, 32);
    ctx.closePath();
    ctx.stroke();
  });
  make('rug_big', 160, 96, (ctx) => {
    ctx.fillStyle = '#2f4a5e';
    roundRect(ctx, 0, 0, 160, 96, 8);
    ctx.fill();
    ctx.strokeStyle = '#d8c48a';
    ctx.lineWidth = 3;
    roundRect(ctx, 8, 8, 144, 80, 6);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    roundRect(ctx, 16, 16, 128, 64, 4);
    ctx.stroke();
  });
  make('chair', 22, 22, (ctx) => {
    ctx.fillStyle = '#3a2716';
    roundRect(ctx, 1, 1, 20, 20, 3);
    ctx.fill();
    ctx.fillStyle = '#74502f';
    roundRect(ctx, 3, 5, 16, 14, 2);
    ctx.fill();
    ctx.fillStyle = '#5a3d25';
    ctx.fillRect(2, 1, 18, 4); // respaldo
  });
  make('armchair', 36, 34, (ctx) => {
    ctx.fillStyle = '#4a2430';
    roundRect(ctx, 0, 0, 36, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#7a3a4c';
    roundRect(ctx, 6, 8, 24, 22, 5);
    ctx.fill();
  });
  make('plant', 30, 30, (ctx) => {
    ctx.fillStyle = '#7a4a2a';
    circle(ctx, 15, 15, 9);
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      ctx.fillStyle = i % 2 ? '#3f7a4c' : '#2d5a3a';
      ellipse(ctx, 15 + Math.cos(a) * 7, 15 + Math.sin(a) * 7, 7, 3.5, a);
      ctx.fill();
    }
  });
  make('lamp', 24, 24, (ctx) => {
    const g = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
    g.addColorStop(0, 'rgba(255,236,170,1)');
    g.addColorStop(0.5, 'rgba(242,196,90,0.9)');
    g.addColorStop(1, 'rgba(242,196,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 24, 24);
    ctx.strokeStyle = '#5a3d25';
    ctx.lineWidth = 2;
    circle(ctx, 12, 12, 6);
    ctx.stroke();
  });
  make('candle', 16, 16, (ctx) => {
    const g = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, 'rgba(255,240,190,1)');
    g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 16);
  });
  make('telescope', 40, 20, (ctx) => {
    ctx.fillStyle = '#8a6a3a';
    roundRect(ctx, 2, 6, 30, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#c9a24a';
    roundRect(ctx, 28, 4, 10, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#9fd3ff';
    circle(ctx, 36, 10, 3);
    ctx.fill();
  });
  // escalera vista desde arriba: peldaños y flecha (arriba / abajo)
  ['up', 'down'].forEach((dir) => {
    make(`stairs_${dir}`, 56, 56, (ctx) => {
      ctx.fillStyle = '#2a1c11';
      ctx.fillRect(0, 0, 56, 56);
      for (let i = 0; i < 7; i++) {
        const shadeK = dir === 'up' ? i / 7 : 1 - i / 7;
        ctx.fillStyle = shade('#8a6a45', -0.5 + shadeK * 0.6);
        ctx.fillRect(3, 3 + i * 7.4, 50, 6);
      }
      ctx.fillStyle = 'rgba(242,196,90,0.9)';
      ctx.beginPath();
      if (dir === 'up') {
        ctx.moveTo(28, 12);
        ctx.lineTo(40, 26);
        ctx.lineTo(16, 26);
      } else {
        ctx.moveTo(28, 44);
        ctx.lineTo(40, 30);
        ctx.lineTo(16, 30);
      }
      ctx.closePath();
      ctx.fill();
    });
  });

  // puerta atrancada por un monstruo: tablones cruzados con marcas de garras
  make('planks', 80, 20, (ctx) => {
    ctx.fillStyle = '#4a2f1a';
    ctx.fillRect(0, 2, 80, 16);
    ctx.fillStyle = '#7a5232';
    ctx.save();
    ctx.translate(40, 10);
    ctx.rotate(0.12);
    ctx.fillRect(-40, -6, 80, 5);
    ctx.rotate(-0.24);
    ctx.fillRect(-40, 1, 80, 5);
    ctx.restore();
    ctx.strokeStyle = '#ff5a72';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(30 + i * 7, 3);
      ctx.lineTo(24 + i * 7, 17);
      ctx.stroke();
    }
  });
  // huella de superviviente (Rastro, solo la ven los monstruos)
  make('footprint', 16, 12, (ctx) => {
    ctx.fillStyle = 'rgba(255,120,140,0.9)';
    ellipse(ctx, 6, 6, 5, 3.2);
    ctx.fill();
    circle(ctx, 13, 6, 2.2);
    ctx.fill();
  });
  // Campanario de los supervivientes (ralentiza a los monstruos)
  make('bell', 48, 48, (ctx) => {
    ctx.fillStyle = '#3a2716';
    ctx.fillRect(6, 6, 6, 36);
    ctx.fillRect(36, 6, 6, 36);
    ctx.fillRect(4, 4, 40, 7);
    const g = ctx.createRadialGradient(20, 20, 2, 24, 26, 16);
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(1, '#b8862e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(15, 34);
    ctx.quadraticCurveTo(14, 13, 24, 12);
    ctx.quadraticCurveTo(34, 13, 33, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a5a1e';
    circle(ctx, 24, 36, 3);
    ctx.fill();
  });
  // Tótem del bosque (recarga el Sprint de los monstruos)
  make('totem', 48, 48, (ctx) => {
    ctx.fillStyle = '#1d1420';
    circle(ctx, 24, 24, 20);
    ctx.fill();
    ctx.fillStyle = '#3a2440';
    circle(ctx, 24, 24, 15);
    ctx.fill();
    ctx.shadowColor = '#ff2a55';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#ff5a72';
    ctx.lineWidth = 2.5;
    // runa en forma de garra
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(24 + i * 6, 13);
      ctx.lineTo(20 + i * 6, 35);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd0d8';
    circle(ctx, 24, 24, 3);
    ctx.fill();
  });

  // ---- escondites
  make('hollowlog', 76, 28, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 28);
    g.addColorStop(0, '#6a4a2e');
    g.addColorStop(0.5, '#553a22');
    g.addColorStop(1, '#3a2716');
    ctx.fillStyle = g;
    roundRect(ctx, 2, 2, 72, 24, 11);
    ctx.fill();
    // boca del tronco (hueco oscuro) y musgo
    ctx.fillStyle = '#8a6a45';
    ellipse(ctx, 66, 14, 7, 11);
    ctx.fill();
    ctx.fillStyle = '#120c08';
    ellipse(ctx, 66, 14, 4.5, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(70,110,70,0.6)';
    blob(ctx, 22, 8, 8, RNG.createRng(31), 6, 0.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,18,10,0.6)';
    ctx.lineWidth = 1;
    for (let x = 10; x < 56; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.lineTo(x + 4, 22);
      ctx.stroke();
    }
  });
  make('haystack', 64, 64, (ctx) => {
    const r2 = RNG.createRng(41);
    ctx.fillStyle = '#6b5528';
    blob(ctx, 32, 33, 29, r2, 10, 0.15);
    ctx.fill();
    ctx.fillStyle = '#9a7c3a';
    blob(ctx, 31, 31, 25, r2, 10, 0.15);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,175,90,0.7)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) {
      const a = r2.next() * TAU;
      const d = r2.next() * 22;
      const x = 31 + Math.cos(a) * d;
      const y = 31 + Math.sin(a) * d;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a + 1) * 6, y + Math.sin(a + 1) * 6);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    blob(ctx, 40, 40, 10, r2, 6, 0.4);
    ctx.fill();
  });
  // paja que tapa al jugador escondido en un pajar (con huecos para que se le vea dentro)
  make('hay_cover', 64, 64, (ctx) => {
    const r2 = RNG.createRng(43);
    ctx.strokeStyle = 'rgba(214,180,95,0.95)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const a = r2.next() * TAU;
      const d = 12 + r2.next() * 18;
      const x = 32 + Math.cos(a) * d;
      const y = 32 + Math.sin(a) * d;
      ctx.lineWidth = 1 + r2.next() * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a + 1.3) * 8, y + Math.sin(a + 1.3) * 8);
      ctx.stroke();
    }
    // briznas sueltas por encima del jugador
    ctx.strokeStyle = 'rgba(230,200,120,0.85)';
    for (let i = 0; i < 12; i++) {
      const x = 22 + r2.next() * 20;
      const y = 22 + r2.next() * 20;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r2.next() - 0.5) * 12, y + (r2.next() - 0.5) * 12);
      ctx.stroke();
    }
  });
  make('arcon', 44, 26, (ctx) => {
    ctx.fillStyle = '#20150d';
    roundRect(ctx, 0, 0, 44, 26, 3);
    ctx.fill();
    ctx.fillStyle = '#4a3020';
    roundRect(ctx, 2, 2, 40, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#6a6560';
    ctx.fillRect(2, 8, 40, 3);
    ctx.fillRect(2, 16, 40, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(28, 3, 12, 6); // quemadura
  });
  make('barricade', 72, 16, (ctx) => {
    ctx.fillStyle = '#3a2716';
    ctx.fillRect(0, 4, 72, 8);
    ctx.fillStyle = '#5e4028';
    for (let x = 2; x < 70; x += 14) {
      ctx.save();
      ctx.translate(x + 6, 8);
      ctx.rotate(x % 28 ? 0.5 : -0.5);
      ctx.fillRect(-7, -2, 14, 4);
      ctx.restore();
    }
    ctx.fillStyle = '#6b3d33';
    ctx.fillRect(30, 2, 10, 12);
  });
  for (let v = 0; v < 2; v++) {
    make(`stall${v}`, 70, 40, (ctx) => {
      ctx.fillStyle = '#2a1c11';
      ctx.fillRect(0, 0, 70, 40);
      // toldo a rayas rasgado
      for (let x = 0; x < 70; x += 10) {
        ctx.fillStyle = (x / 10) % 2 ? (v ? '#7a2e2e' : '#2e4a6a') : '#c9b98a';
        ctx.fillRect(x, 0, 10, 24);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(56, 24);
      ctx.lineTo(48, 24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5e4028';
      ctx.fillRect(2, 26, 66, 12);
    });
  }

  make('doormat', 64, 24, (ctx) => {
    ctx.fillStyle = 'rgba(120,70,40,0.85)';
    roundRect(ctx, 2, 2, 60, 20, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,190,120,0.5)';
    ctx.lineWidth = 2;
    roundRect(ctx, 6, 6, 52, 12, 3);
    ctx.stroke();
  });

  make('crate', 32, 32, (ctx) => {
    ctx.fillStyle = '#5a4026';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#7a5833';
    ctx.fillRect(3, 3, 26, 26);
    ctx.strokeStyle = '#4a321d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(28, 28);
    ctx.moveTo(28, 4);
    ctx.lineTo(4, 28);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, 31, 31);
  });
  make('barrel', 32, 32, (ctx) => {
    ctx.fillStyle = '#3b2a1a';
    circle(ctx, 16, 16, 15);
    ctx.fill();
    ctx.fillStyle = '#6b4a2b';
    circle(ctx, 16, 16, 12);
    ctx.fill();
    ctx.strokeStyle = '#2c2f33';
    ctx.lineWidth = 2;
    circle(ctx, 16, 16, 13.5);
    ctx.stroke();
    circle(ctx, 16, 16, 7);
    ctx.stroke();
  });
  make('campfire', 64, 64, (ctx) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      ctx.fillStyle = i % 2 ? '#5a5f66' : '#4a4f56';
      ellipse(ctx, 32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20, 6, 5, a);
      ctx.fill();
    }
    ctx.fillStyle = '#2a1a10';
    circle(ctx, 32, 32, 15);
    ctx.fill();
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(20, 24);
    ctx.lineTo(44, 40);
    ctx.moveTo(44, 24);
    ctx.lineTo(20, 40);
    ctx.stroke();
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 12);
    g.addColorStop(0, 'rgba(255,230,150,1)');
    g.addColorStop(0.5, 'rgba(255,140,50,0.9)');
    g.addColorStop(1, 'rgba(200,60,20,0)');
    ctx.fillStyle = g;
    circle(ctx, 32, 32, 12);
    ctx.fill();
  });
  make('flame', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,240,180,1)');
    g.addColorStop(0.4, 'rgba(255,150,60,0.9)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
  make('log', 64, 24, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 24);
    g.addColorStop(0, '#6a4a2e');
    g.addColorStop(0.5, '#5a3d25');
    g.addColorStop(1, '#3a2716');
    ctx.fillStyle = g;
    roundRect(ctx, 2, 2, 60, 20, 9);
    ctx.fill();
    ctx.fillStyle = '#9a7448';
    ellipse(ctx, 56, 12, 5, 9);
    ctx.fill();
    ctx.strokeStyle = '#5a3d25';
    ctx.lineWidth = 1;
    ellipse(ctx, 56, 12, 2.5, 5);
    ctx.stroke();
  });
  make('tent', 48, 48, (ctx) => {
    ctx.fillStyle = '#2e4a3a';
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(44, 4);
    ctx.lineTo(44, 44);
    ctx.lineTo(4, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f6a52';
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(24, 4);
    ctx.lineTo(24, 44);
    ctx.lineTo(4, 44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1a2a20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 2);
    ctx.lineTo(24, 46);
    ctx.stroke();
    ctx.fillStyle = '#d2a24c';
    ctx.fillRect(22, 40, 4, 6);
  });
  make('well', 64, 64, (ctx) => {
    ctx.fillStyle = '#4c525a';
    circle(ctx, 32, 32, 28);
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.fillStyle = i % 2 ? '#5e656e' : '#555b63';
      ellipse(ctx, 32 + Math.cos(a) * 23, 32 + Math.sin(a) * 23, 7, 5, a + Math.PI / 2);
      ctx.fill();
    }
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 17);
    g.addColorStop(0, '#04080c');
    g.addColorStop(1, '#10222c');
    ctx.fillStyle = g;
    circle(ctx, 32, 32, 17);
    ctx.fill();
    ctx.fillStyle = '#5a3d25';
    ctx.fillRect(4, 29, 56, 6);
  });
  make('wall', 64, 20, (ctx) => {
    ctx.fillStyle = '#3d4249';
    ctx.fillRect(0, 0, 64, 20);
    for (let row = 0; row < 2; row++) {
      for (let x = row ? -8 : 0; x < 64; x += 16) {
        ctx.fillStyle = (x + row) % 3 ? '#5a6068' : '#4f555d';
        roundRect(ctx, x + 1, row * 10 + 1, 14, 8, 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(80,120,80,0.35)';
    ctx.fillRect(10, 0, 12, 3);
  });
  make('monolith', 40, 40, (ctx) => {
    ctx.fillStyle = '#22262e';
    blob(ctx, 20, 21, 17, RNG.createRng(9), 6, 0.15);
    ctx.fill();
    ctx.fillStyle = '#323844';
    blob(ctx, 19, 19, 14, RNG.createRng(10), 6, 0.15);
    ctx.fill();
    ctx.shadowColor = '#6fe3ff';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#8beeff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(15, 12);
    ctx.lineTo(20, 20);
    ctx.lineTo(15, 27);
    ctx.moveTo(24, 13);
    ctx.lineTo(24, 26);
    ctx.stroke();
  });

  // ======================================================== personajes
  // Caricaturas originales, dibujadas por código. No se utilizan fotografías.
  const SKINS = [
    { skin: '#e8b99a', hair: '#624534', jacket: '#24262a', style: 'tech' }, // Elon Musk
    { skin: '#e1b395', hair: '#3e281c', jacket: '#323b44', style: 'streamer' }, // El Xokas
    { skin: '#9a6246', hair: '#211815', jacket: '#f0f3f5', style: 'football' }, // Mbappé
    { skin: '#d8a383', hair: '#352a26', jacket: '#263347', style: 'tie' }, // Pedro Sánchez
    { skin: '#dfb598', hair: '#77685b', jacket: '#263347', style: 'glasses' }, // Anotop at
    { skin: '#d8a481', hair: '#21171c', jacket: '#a72b71', style: 'stage' }, // La Falete
  ];

  function drawSurvivor(ctx, color, idx, step, breath, ghost) {
    const a = SKINS[idx % SKINS.length];
    const cx = 32, cy = 32;
    ctx.save();
    if (ghost) ctx.globalAlpha = 0.9;
    // Zapatos, brazos y mochila conservan la dirección de movimiento original.
    ctx.fillStyle = '#171a20';
    ellipse(ctx, cx - 9 + step * 6, cy - 7, 7, 4); ctx.fill();
    ellipse(ctx, cx - 9 - step * 6, cy + 7, 7, 4); ctx.fill();
    ctx.fillStyle = '#50473b';
    roundRect(ctx, cx - 17, cy - 8, 9, 16, 3); ctx.fill();
    const g = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy, 17);
    g.addColorStop(0, shade(a.jacket, 0.22));
    g.addColorStop(1, shade(a.jacket, -0.30));
    ctx.fillStyle = g;
    ellipse(ctx, cx - 2, cy, 12 + breath, 14 + breath); ctx.fill();
    ctx.lineWidth = 1.3; ctx.strokeStyle = '#171b20'; ctx.stroke();
    // Detalles de vestuario de cada personaje.
    ctx.fillStyle = '#f5f0e8';
    if (a.style === 'tie' || a.style === 'glasses') {
      ctx.beginPath(); ctx.moveTo(cx + 7, cy - 6); ctx.lineTo(cx - 8, cy); ctx.lineTo(cx + 7, cy + 6); ctx.closePath(); ctx.fill();
      if (a.style === 'tie' || a.style === 'glasses') { ctx.fillStyle = a.style === 'tie' ? '#a22235' : '#395681'; ellipse(ctx, cx - 2, cy, 6, 2); ctx.fill(); }
    } else if (a.style === 'football') {
      ctx.fillStyle = '#2c3d66'; ctx.fillRect(cx - 9, cy - 12, 4, 24);
      ctx.save(); ctx.translate(cx - 1, cy); ctx.rotate(Math.PI / 2);
      ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('9', 0, 3); ctx.restore();
    } else if (a.style === 'stage') {
      ctx.fillStyle = '#e6bc67';
      for (let k = -1; k <= 1; k++) { circle(ctx, cx - 5, cy + k * 5, 1.6); ctx.fill(); }
      ctx.fillRect(cx - 1, cy - 10, 3, 20);
    } else if (a.style === 'tech') {
      ctx.fillStyle = '#d5dae0'; ctx.fillRect(cx - 6, cy - 4, 3, 8);
    } else {
      ctx.strokeStyle = '#78828d'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - 9, cy); ctx.lineTo(cx + 6, cy); ctx.stroke();
    }
    // Color original de la sala como bandas en hombros, para conservar identificación.
    for (const sign of [-1, 1]) {
      const armX = cx + 3 + sign * step * 3, armY = cy + sign * 13;
      ctx.fillStyle = a.jacket; circle(ctx, armX, armY, 4.5); ctx.fill();
      ctx.fillStyle = color; circle(ctx, armX, armY, 2.5); ctx.fill();
      ctx.fillStyle = a.skin; circle(ctx, armX + 4, armY, 2.5); ctx.fill();
    }
    ctx.fillStyle = '#30363a'; ctx.fillRect(cx + 8 - step * 3, cy + 10, 7, 4);
    ctx.fillStyle = '#fff2b8'; ctx.fillRect(cx + 14 - step * 3, cy + 10, 2, 4);
    // Cabeza, pelo, ojos y accesorios: vista cenital estilizada, hacia la derecha.
    const hx = cx + 6, hy = cy;
    ctx.fillStyle = a.skin; ellipse(ctx, hx, hy, 8.5, 8); ctx.fill();
    ctx.fillStyle = a.hair;
    const hairR = a.style === 'stage' ? 10 : a.style === 'football' ? 7.7 : 8.5;
    ctx.beginPath(); ctx.arc(hx - 1, hy, hairR, Math.PI * 0.53, Math.PI * 1.47); ctx.closePath(); ctx.fill();
    if (a.style === 'tech') { ctx.fillStyle = a.hair; ellipse(ctx, hx + 2, hy - 4, 5, 2.4, -0.4); ctx.fill(); }
    if (a.style === 'streamer') {
      ctx.strokeStyle = '#15181e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(hx, hy, 9, Math.PI * 0.55, Math.PI * 1.45); ctx.stroke();
      ctx.fillStyle = '#252b33'; ellipse(ctx, hx, hy - 8, 3.2, 2.5); ctx.fill(); ellipse(ctx, hx, hy + 8, 3.2, 2.5); ctx.fill();
      ctx.fillStyle = '#65452f'; ellipse(ctx, hx + 6, hy, 2.1, 4); ctx.fill();
    }
    if (a.style === 'tie') { ctx.fillStyle = a.skin; ellipse(ctx, hx + 1, hy, 6, 6); ctx.fill(); }
    if (a.style === 'glasses' || a.style === 'streamer') { ctx.strokeStyle = '#17171b'; ctx.lineWidth = 1.2; for (const sign of [-1, 1]) { roundRect(ctx, hx + 1, hy + sign * 3 - 2.4, 5, 4.8, 1); ctx.stroke(); } }
    if (a.style === 'stage') {
      ctx.fillStyle = '#eac56e'; circle(ctx, hx + 1, hy - 8, 2); ctx.fill(); circle(ctx, hx + 1, hy + 8, 2); ctx.fill();
      ctx.fillStyle = '#9b285b'; ellipse(ctx, hx + 7, hy, 1.7, 2.5); ctx.fill();
    }
    ctx.fillStyle = '#29232a'; circle(ctx, hx + 4, hy - 3, 1); ctx.fill(); circle(ctx, hx + 4, hy + 3, 1); ctx.fill();
    ctx.restore();
  }

  function drawMonster(ctx, step, breath, eye) {
    const cx = 40, cy = 40;
    ctx.save();
    // Monstruo de terror con máscara de hockey, ropa oscura y sin sangre.
    ctx.fillStyle = '#17191b';
    ellipse(ctx, cx - 11 + step * 7, cy - 10, 11, 6); ctx.fill();
    ellipse(ctx, cx - 11 - step * 7, cy + 10, 11, 6); ctx.fill();
    const g = ctx.createRadialGradient(cx - 3, cy - 5, 2, cx, cy, 23);
    g.addColorStop(0, '#56605b'); g.addColorStop(1, '#242923');
    ctx.fillStyle = g; ellipse(ctx, cx - 2, cy, 15 + breath, 19 + breath); ctx.fill();
    ctx.strokeStyle = '#171b19'; ctx.lineWidth = 2; ctx.stroke();
    for (const sign of [-1, 1]) {
      const ax = cx + 7 + sign * step * 6, ay = cy + sign * 17;
      ctx.strokeStyle = '#3e4840'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 4, cy + sign * 13); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.fillStyle = '#918c7e'; ellipse(ctx, ax + 4, ay, 4, 4); ctx.fill();
    }
    ctx.fillStyle = '#24231f'; ellipse(ctx, cx + 9, cy, 13, 12); ctx.fill();
    // Máscara de hockey marfil, perforaciones y detalles rojos decorativos.
    const mx = cx + 13;
    ctx.fillStyle = '#e5dec6'; ellipse(ctx, mx, cy, 11, 10.5); ctx.fill();
    ctx.strokeStyle = '#777260'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#24231f';
    ellipse(ctx, mx + 2, cy - 4.5, 3.3, 2.4); ctx.fill();
    ellipse(ctx, mx + 2, cy + 4.5, 3.3, 2.4); ctx.fill();
    for (const [dx, dy] of [[-5,-5],[-5,0],[-5,5],[6,-4],[6,0],[6,4],[9,0]]) { circle(ctx, mx + dx, cy + dy, 0.8); ctx.fill(); }
    ctx.strokeStyle = '#a33c36'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(mx - 7, cy - 4); ctx.lineTo(mx - 3, cy); ctx.lineTo(mx - 7, cy + 4); ctx.stroke();
    ctx.restore();
  }

  // Todos los frames, también los de respaldo, comparten la textura 128x128.
  const drawFallback = (ctx, size, draw) => {
    ctx.save();
    ctx.translate(64, 64);
    ctx.rotate(Math.PI / 2);
    ctx.scale(128 / size, 128 / size);
    ctx.translate(-size / 2, -size / 2);
    draw(ctx);
    ctx.restore();
  };
  C.COLORS.forEach((color, idx) => {
    for (let f = 0; f < 4; f++) {
      const step = [0, 1, 0, -1][f];
      make(`surv${idx}_w${f}`, 128, 128, (ctx) => drawFallback(ctx, 64, c => drawSurvivor(c, color, idx, step, 0, false)));
    }
    for (let f = 0; f < 2; f++) make(`surv${idx}_i${f}`, 128, 128, (ctx) => drawFallback(ctx, 64, c => drawSurvivor(c, color, idx, 0, f * 0.7, false)));
  });
  for (let f = 0; f < 4; f++) make(`mon_w${f}`, 128, 128, (ctx) => drawFallback(ctx, 80, c => drawMonster(c, [0, 1, 0, -1][f], 0)));
  for (let f = 0; f < 2; f++) make(`mon_i${f}`, 128, 128, (ctx) => drawFallback(ctx, 80, c => drawMonster(c, 0, f * 0.9)));

  // ======================================================== objetos
  const ITEM_DRAW = {
    wood(ctx) {
      // tres tablones cruzados con clavos
      [[-.35, '#8a6238'], [.3, '#a47845'], [0, '#6f4c2b']].forEach(([rot, col], i) => {
        ctx.save();
        ctx.translate(20, 20 + (i - 1) * 6);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        roundRect(ctx, -14, -3.5, 28, 7, 1.5);
        ctx.fill();
        ctx.strokeStyle = '#2b1a0d';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#d9d2c0';
        ctx.fillRect(-11, -1, 1.6, 1.6);
        ctx.fillRect(9.5, -1, 1.6, 1.6);
        ctx.restore();
      });
    },
    boots(ctx) {
      ctx.fillStyle = '#7a5a3a';
      roundRect(ctx, 9, 8, 10, 20, 4);
      ctx.fill();
      roundRect(ctx, 9, 22, 20, 9, 4);
      ctx.fill();
      ctx.fillStyle = '#5ad1c4';
      ctx.fillRect(9, 12, 10, 3);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(23, 10);
      ctx.lineTo(33, 10);
      ctx.moveTo(25, 15);
      ctx.lineTo(35, 15);
      ctx.stroke();
    },
    energy(ctx) {
      ctx.fillStyle = '#2b3540';
      roundRect(ctx, 10, 6, 20, 28, 4);
      ctx.fill();
      ctx.fillStyle = '#9aa7b2';
      ctx.fillRect(16, 3, 8, 4);
      ctx.fillStyle = '#f2c45a';
      ctx.beginPath();
      ctx.moveTo(22, 9);
      ctx.lineTo(14, 21);
      ctx.lineTo(20, 21);
      ctx.lineTo(17, 31);
      ctx.lineTo(26, 18);
      ctx.lineTo(20, 18);
      ctx.closePath();
      ctx.fill();
    },
    smoke(ctx) {
      ctx.fillStyle = '#5a6470';
      roundRect(ctx, 12, 12, 16, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#3a424c';
      ctx.fillRect(15, 8, 10, 5);
      ctx.fillStyle = 'rgba(220,225,230,0.85)';
      circle(ctx, 26, 9, 5);
      ctx.fill();
      circle(ctx, 31, 6, 4);
      ctx.fill();
      circle(ctx, 33, 12, 3.5);
      ctx.fill();
    },
    decoy(ctx) {
      ctx.fillStyle = '#c9d6df';
      ctx.globalAlpha = 0.55;
      circle(ctx, 14, 20, 8);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e9f0f5';
      circle(ctx, 22, 20, 8);
      ctx.fill();
      ctx.strokeStyle = '#5ad1c4';
      ctx.lineWidth = 2;
      for (let r = 10; r <= 16; r += 6) {
        ctx.beginPath();
        ctx.arc(22, 20, r, -0.6, 0.6);
        ctx.stroke();
      }
    },
    invis(ctx) {
      ctx.fillStyle = 'rgba(140,200,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(20, 6);
      ctx.quadraticCurveTo(34, 12, 30, 30);
      ctx.quadraticCurveTo(20, 36, 10, 30);
      ctx.quadraticCurveTo(6, 12, 20, 6);
      ctx.fill();
      ctx.strokeStyle = '#bfe6ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(10, 30);
      ctx.lineTo(30, 10);
      ctx.stroke();
    },
    speed(ctx) {
      ctx.strokeStyle = '#ff5a72';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(10 + i * 7, 32);
        ctx.quadraticCurveTo(12 + i * 7, 16, 22 + i * 6, 7);
        ctx.stroke();
      }
    },
    recall(ctx) {
      // mano de paja que tira de un hilo hacia quien la usa
      ctx.strokeStyle = '#8ff0c8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(20, 20, 14, 0.4, 5.6);
      ctx.stroke();
      ctx.fillStyle = '#e8c66a';
      circle(ctx, 20, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#8ff0c8';
      ctx.beginPath();
      ctx.moveTo(31, 12);
      ctx.lineTo(35, 22);
      ctx.lineTo(26, 19);
      ctx.fill();
    },
    dread(ctx) {
      // boca abierta que aúlla bajo una luna oscura
      ctx.fillStyle = '#2a1a4a';
      circle(ctx, 20, 20, 14);
      ctx.fill();
      ctx.strokeStyle = '#a58bff';
      ctx.lineWidth = 2;
      for (const r of [8, 12, 16]) {
        ctx.beginPath();
        ctx.arc(20, 20, r, -0.9, 0.9);
        ctx.stroke();
      }
      ctx.fillStyle = '#e9e2ff';
      ellipse(ctx, 15, 20, 4, 7);
      ctx.fill();
    },
    spectral(ctx) {
      // fantasma
      ctx.fillStyle = '#cfe8ff';
      ctx.beginPath();
      ctx.moveTo(10, 30);
      ctx.lineTo(10, 17);
      ctx.arc(20, 17, 10, Math.PI, 0);
      ctx.lineTo(30, 30);
      ctx.lineTo(26, 26);
      ctx.lineTo(23, 31);
      ctx.lineTo(20, 26);
      ctx.lineTo(17, 31);
      ctx.lineTo(14, 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#10243a';
      circle(ctx, 16, 17, 2);
      ctx.fill();
      circle(ctx, 24, 17, 2);
      ctx.fill();
    },
    tracker(ctx) {
      ctx.fillStyle = '#ffe3e8';
      ellipse(ctx, 20, 20, 15, 9);
      ctx.fill();
      ctx.fillStyle = '#ff3d64';
      circle(ctx, 20, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#1a0a10';
      ellipse(ctx, 20, 20, 1.8, 5);
      ctx.fill();
    },
    trap(ctx) {
      ctx.strokeStyle = '#b8c0c8';
      ctx.lineWidth = 3;
      circle(ctx, 20, 20, 13);
      ctx.stroke();
      ctx.fillStyle = '#b8c0c8';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(20 + Math.cos(a) * 13, 20 + Math.sin(a) * 13);
        ctx.lineTo(20 + Math.cos(a) * 7, 20 + Math.sin(a) * 7);
        ctx.lineTo(20 + Math.cos(a + 0.25) * 13, 20 + Math.sin(a + 0.25) * 13);
        ctx.fill();
      }
      ctx.fillStyle = '#ff5a72';
      circle(ctx, 20, 20, 3);
      ctx.fill();
    },
    teleport(ctx) {
      // portal: espiral violeta
      const g = ctx.createRadialGradient(20, 20, 2, 20, 20, 16);
      g.addColorStop(0, '#f0e6ff');
      g.addColorStop(0.5, '#b48cff');
      g.addColorStop(1, 'rgba(90,40,160,0.2)');
      ctx.fillStyle = g;
      circle(ctx, 20, 20, 15);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let a = 0; a < 12; a += 0.2) {
        const r = 2 + a * 1.05;
        const x = 20 + Math.cos(a) * r;
        const y = 20 + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    },
    medkit(ctx) {
      ctx.fillStyle = '#e9eef2';
      roundRect(ctx, 6, 9, 28, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#7a8790';
      ctx.fillRect(15, 5, 10, 5);
      ctx.fillStyle = '#e04a5a';
      ctx.fillRect(17, 13, 6, 14);
      ctx.fillRect(13, 17, 14, 6);
    },
    radar(ctx) {
      ctx.strokeStyle = '#ff5a72';
      ctx.lineWidth = 2;
      for (let r = 5; r <= 15; r += 5) {
        circle(ctx, 20, 20, r);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(20, 20);
      ctx.lineTo(32, 10);
      ctx.stroke();
      ctx.fillStyle = '#ffd0d8';
      circle(ctx, 27, 24, 2.5);
      ctx.fill();
    },
  };
  Object.keys(ITEM_DRAW).forEach((type) => {
    make(`item_${type}`, 80, 80, (ctx) => {
      ctx.save();
      ctx.scale(2, 2);
      const backing = ctx.createLinearGradient(0, 3, 0, 38);
      backing.addColorStop(0, '#264354');
      backing.addColorStop(1, '#07101f');
      ctx.fillStyle = backing;
      circle(ctx, 20, 20, 17);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#d7ffee66';
      ctx.stroke();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 3;
      ITEM_DRAW[type](ctx);
      ctx.restore();
    });
  });
  make('item_base_surv', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(90,209,196,0.55)');
    g.addColorStop(1, 'rgba(90,209,196,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(160,255,240,0.8)';
    ctx.lineWidth = 2;
    circle(ctx, 32, 32, 19);
    ctx.stroke();
  });
  make('item_base_mon', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,90,114,0.55)');
    g.addColorStop(1, 'rgba(255,90,114,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    // forma de rombo (no solo color)
    ctx.strokeStyle = 'rgba(255,180,190,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 12);
    ctx.lineTo(52, 32);
    ctx.lineTo(32, 52);
    ctx.lineTo(12, 32);
    ctx.closePath();
    ctx.stroke();
  });
  make('shield', 80, 80, (ctx) => {
    const g = ctx.createRadialGradient(40, 40, 20, 40, 40, 38);
    g.addColorStop(0, 'rgba(242,196,90,0)');
    g.addColorStop(0.8, 'rgba(242,196,90,0.35)');
    g.addColorStop(1, 'rgba(242,196,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 80, 80);
  });
}

/** Animaciones de los personajes (frames generados arriba). */
export function createAnimations(scene) {
  const anims = scene.anims;
  const add = (key, frames, rate) => {
    if (!anims.exists(key)) anims.create({ key, frames: frames.map((k) => ({ key: k })), frameRate: rate, repeat: -1 });
  };
  C.COLORS.forEach((_c, idx) => {
    add(`surv${idx}_walk`, [0, 1, 2, 3].map((f) => `surv${idx}_w${f}`), 9);
    add(`surv${idx}_idle`, [0, 1].map((f) => `surv${idx}_i${f}`), 2);
  });
  add('mon_walk', [0, 1, 2, 3].map((f) => `mon_w${f}`), 8);
  add('mon_idle', [0, 1].map((f) => `mon_i${f}`), 2);
  // V8: las cuatro orientaciones utilizan sus propios fotogramas.
  for (const prefix of [...C.COLORS.map((_, i) => `surv${i}`), 'mon']) {
    for (const dir of ['down', 'up', 'left', 'right']) {
      const p = `${prefix}_${dir}`;
      const walk = [0, 1, 2, 3].map(f => `${p}_w${f}`);
      const idle = [0, 1].map(f => `${p}_i${f}`);
      // Si falla la carga, siguen disponibles las animaciones base.
      if ([...walk, ...idle].every(k => scene.textures.exists(k))) {
        add(`${p}_walk`, walk, prefix === 'mon' ? 8 : 9);
        add(`${p}_idle`, idle, 2);
      }
    }
  }
}

/** Devuelve un dataURL de una textura (para usarla como <img> en el HUD). */
export function textureDataURL(scene, key) {
  const t = scene.textures.get(key);
  const src = t && t.getSourceImage();
  if (src && src.toDataURL) return src.toDataURL();
  if (src && src.src) return src.src; // imagen real cargada desde manifest.json
  return '';
}
