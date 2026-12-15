import { appSize } from '../ui/Viewport.js';
/**
 * Avisos de las Crónicas: al conseguir un logro aparece, abajo a la izquierda, una nota clavada
 * con su insignia, su rareza y su nombre, con un sonido propio según la rareza. No recibe clics
 * ni tapa el centro de la pantalla. Se ponen en cola y salen de uno en uno.
 * Al completar el 100 %, después de los avisos, la entrega de la bufanda de Aldren.
 */
import { Chronicles } from './Chronicles.js';
import { RARITY } from './Catalog.js';
import { badgeURL } from './Badges.js';
import { synth } from '../audio/Sound.js';
import { Settings } from '../settings.js';
import { paintActor } from '../art/Cast.js';

const queue = [];
let busy = false;
let pendingReward = false;
let mounted = false;

const reduced = () => !!Settings.get('reducedMotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Campanilla según la rareza: cuanto más rara, más grave el bronce y más larga la cola. */
function chime(rarity) {
  const nf = (m) => 440 * 2 ** ((m - 69) / 12);
  const sets = {
    comun: [74, 78, 81],
    rara: [74, 78, 81, 86],
    epica: [69, 74, 78, 81, 86],
    legendaria: [62, 69, 74, 77, 81, 86],
  };
  const notes = sets[rarity] || sets.comun;
  notes.forEach((m, i) => {
    synth.note({ type: 'triangle', freq: nf(m), dur: 1.1, vol: .05, attack: .004, cutoff: 5200, delay: i * .085 });
    synth.note({ type: 'sine', freq: nf(m + 12), dur: .8, vol: .02, attack: .004, cutoff: 9000, delay: i * .085 + .02 });
  });
  if (rarity === 'epica' || rarity === 'legendaria') {
    // una campanada lejana debajo
    for (const [ratio, vol, dur] of [[1, .07, 2.6], [2.76, .025, 1.6], [5.4, .012, 1]]) {
      synth.note({ type: 'sine', freq: (rarity === 'legendaria' ? 146.83 : 196) * ratio, dur, vol, attack: .004, cutoff: 7000 });
    }
  }
  synth.noise({ filter: 'bandpass', freq: 2600, to: 1400, dur: .08, vol: .03, q: 3 }); // el clavo en la madera
}

function show(def) {
  const el = document.createElement('div');
  el.className = `chron-toast rar-${def.rarity}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `<img src="${badgeURL(def, 'got', 96)}" alt=""><div><small>Crónica desbloqueada · ${RARITY[def.rarity].name}</small><b></b></div><i class="pin" aria-hidden="true"></i>`;
  el.querySelector('b').textContent = def.name;
  document.body.appendChild(el);
  chime(def.rarity);
  // si hay varios esperando, cada uno se queda menos (sin perder ninguno)
  const stay = queue.length >= 2 ? 2200 : queue.length ? 3200 : reduced() ? 3600 : 4300;
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => {
    el.classList.remove('in');
    el.classList.add('out');
    setTimeout(() => {
      el.remove();
      next();
    }, reduced() ? 50 : 420);
  }, stay);
}

/** ¿Hay un combate contra Mergo en marcha (sin su tarjeta final)? Entonces los avisos esperan. */
function fighting() {
  const f = document.querySelector('.mergo-fight');
  return !!f && !f.querySelector('.mf-card:not([hidden])');
}

function next() {
  if (queue.length && fighting()) {
    setTimeout(next, 800);
    return;
  }
  const item = queue.shift();
  if (item) return show(item);
  busy = false;
  if (pendingReward) {
    if (fighting()) {
      busy = true;
      setTimeout(next, 800);
      return;
    }
    pendingReward = false;
    playScarfReward();
  }
}

export function mountChronicleToasts() {
  if (mounted) return;
  mounted = true;
  Chronicles.on((type, d) => {
    if (type !== 'unlock') return;
    queue.push(d.def);
    if (d.reward) pendingReward = true;
    if (!busy) {
      busy = true;
      next();
    }
  });
}

// ------------------------------------------------------------------- recompensa
/**
 * La bufanda de Aldren: cae desde la oscuridad, ondeando, y se anuda al cuello del superviviente
 * azul, que la recibe en silencio. Se cierra con un clic o una tecla.
 */
export function playScarfReward() {
  const root = document.createElement('div');
  root.className = 'chron-reward';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'La bufanda de Aldren');
  root.innerHTML = `<canvas aria-hidden="true"></canvas>
    <div class="cr-text"><small>Crónicas completas</small><h2>LA BUFANDA DE ALDREN</h2>
    <p>Lo último que quedó del guardián. Ahora la llevas tú. Es solo un recuerdo: no da ninguna ventaja.<br>Puedes quitártela o volver a ponértela desde las Crónicas.</p>
    <button type="button" class="btn btn-primary">LLEVARLA CON HONOR</button></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('canvas'), c = cv.getContext('2d');
  const actor = document.createElement('canvas');
  actor.width = actor.height = 128;
  const ax = actor.getContext('2d');
  const still = reduced();
  const t0 = performance.now();
  let raf = 0;
  const motes = Array.from({ length: 46 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: .6 + Math.random() * 1.6, v: .02 + Math.random() * .05, p: i }));
  // música: el motivo del réquiem, muy breve, en re mayor
  const nf = (m) => 440 * 2 ** ((m - 69) / 12);
  [[0, 62], [.5, 66], [1, 69], [1.6, 74], [2.6, 78]].forEach(([at, m]) => synth.note({ type: 'sine', freq: nf(m + 12), dur: 2.2, vol: .04, attack: .004, cutoff: 8000, delay: at + .6 }));
  [62, 66, 69].forEach((m) => synth.note({ type: 'triangle', freq: nf(m - 12), dur: 5, vol: .025, attack: .8, cutoff: 1100, delay: .6 }));

  function frame(now) {
    const t = still ? 6 : (now - t0) / 1000;
    const w = (cv.width = appSize().w * Math.min(2, devicePixelRatio || 1));
    const h = (cv.height = appSize().h * Math.min(2, devicePixelRatio || 1));
    const u = Math.min(w, h) / 600;
    c.fillStyle = '#07090b';
    c.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h * .33;
    // luz cálida que crece desde el superviviente
    const lit = Math.min(1, t / 2.2);
    const g = c.createRadialGradient(cx, cy, 10 * u, cx, cy, 300 * u);
    g.addColorStop(0, `rgba(255,190,120,${.32 * lit})`);
    g.addColorStop(1, 'rgba(255,190,120,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // motas que suben
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const y = (m.y - t * m.v) % 1;
      c.fillStyle = 'rgba(255,226,182,.6)';
      c.beginPath();
      c.arc(m.x * w + Math.sin(t + m.p) * 8 * u, (y < 0 ? y + 1 : y) * h, m.s * u * 1.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    // el superviviente (la bufanda aparece puesta cuando termina de caer)
    const landed = t > 3.4;
    paintActor(ax, 'forest', 0, false, Math.PI / 2, t * .6, 0, false, null, false, landed ? { scarf: true } : null);
    const size = 128 * 2 * u;
    c.drawImage(actor, cx - size / 2, cy - size / 2, size, size);
    // la bufanda cae ondeando hasta el cuello
    if (!landed) {
      const k = Math.min(1, t / 3.4), e = 1 - (1 - k) ** 2;
      const sx = cx + Math.sin(t * 2.2) * 60 * u * (1 - k), sy = -40 * u + (cy - 6 * u + 40 * u) * e;
      c.save();
      c.translate(sx, sy);
      c.rotate(Math.sin(t * 3) * .5 * (1 - k));
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const path = (off) => {
        c.beginPath();
        for (let i = 0; i <= 12; i++) {
          const x = (-48 + i * 8) * u;
          c.lineTo(x, off * u + Math.sin(i * .8 + t * 6) * 9 * u * (1 - k * .5));
        }
      };
      // tela: el revés más oscuro, el derecho carmesí con su brillo y los flecos
      path(4);
      c.strokeStyle = '#6a1018';
      c.lineWidth = 20 * u;
      c.stroke();
      path(0);
      c.strokeStyle = '#b3202e';
      c.lineWidth = 18 * u;
      c.stroke();
      path(-4);
      c.strokeStyle = '#e3493f';
      c.lineWidth = 3 * u;
      c.stroke();
      for (const end of [-1, 1]) {
        const ex = end * 50 * u, ey = Math.sin((end < 0 ? 0 : 12) * .8 + t * 6) * 9 * u * (1 - k * .5);
        c.strokeStyle = '#8a1822';
        c.lineWidth = 2.4 * u;
        for (let j = -2; j <= 2; j++) {
          c.beginPath();
          c.moveTo(ex, ey + j * 3.4 * u);
          c.lineTo(ex + end * 9 * u, ey + j * 4.2 * u + 2 * u);
          c.stroke();
        }
      }
      c.restore();
    } else if (t < 4.2 && !still) {
      // destello al anudarse
      const f = 1 - (t - 3.4) / .8;
      c.fillStyle = `rgba(255,236,210,${.35 * f})`;
      c.fillRect(0, 0, w, h);
    }
    root.classList.toggle('show-text', t > 3.8);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  const close = () => {
    cancelAnimationFrame(raf);
    root.classList.add('closing');
    setTimeout(() => root.remove(), still ? 0 : 450);
    window.removeEventListener('keydown', key, true);
  };
  const key = (e) => {
    if (!root.classList.contains('show-text')) return;
    if (['Enter', 'Escape', ' '].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  root.querySelector('button').addEventListener('click', close);
  window.addEventListener('keydown', key, true);
  setTimeout(() => root.querySelector('button')?.focus({ preventScroll: true }), still ? 50 : 4000);
}
