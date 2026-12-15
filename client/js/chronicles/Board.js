/**
 * Pantalla «Crónicas del superviviente»: la cabaña (Cabin.js) y el tablón con las insignias.
 *  - conseguidas: a color; bloqueadas: en ceniza; secretas sin descubrir: un sobre lacrado,
 *    sin nombre, descripción, icono ni categoría;
 *  - contador de completado, nota con el detalle de la insignia elegida y, con el 100 %,
 *    el interruptor de la bufanda de Aldren;
 *  - el superviviente mira la insignia que señalas.
 * Entrada: la puerta de la cabaña se abre (una franja de luz que se ensancha). Salida: se cierra.
 */
import { ACHIEVEMENTS, CATEGORIES, RARITY } from './Catalog.js';
import { Chronicles } from './Chronicles.js';
import { badgeURL } from './Badges.js';
import { cabin } from './Cabin.js';
import { synth } from '../audio/Sound.js';
import { Settings } from '../settings.js';

const ORDER = ['supervivencia', 'ritual', 'infeccion', 'historia'];
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const dateFmt = (ms) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

function creak() {
  synth.noise({ filter: 'bandpass', freq: 420, to: 260, dur: .7, vol: .08, q: 6 });
  synth.tone({ type: 'sawtooth', freq: 110, to: 86, dur: .6, vol: .025, attack: .08 });
}

/** Lluvia sobre el tejado mientras la pantalla está abierta (un bucle de ruido filtrado). */
function rain() {
  let on = true, timer;
  const loop = () => {
    if (!on) return;
    synth.noise({ filter: 'lowpass', freq: 1400, to: 1100, dur: 6.4, vol: .035, attack: 1.2 });
    synth.noise({ filter: 'highpass', freq: 5200, dur: 6.4, vol: .008, attack: 1.2 });
    timer = setTimeout(loop, 5600);
  };
  loop();
  return () => {
    on = false;
    clearTimeout(timer);
  };
}

export function enterChronicles(screen, back) {
  const canvas = screen.querySelector('#cabin');
  const board = screen.querySelector('#chron-board');
  const grid = board.querySelector('.chron-grid');
  const note = board.querySelector('.chron-note');
  const reduced = !!Settings.get('reducedMotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = cabin(canvas);
  const events = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: events.signal });
  const stopRain = rain();
  const data = Chronicles.get();
  const fresh = new Set(Object.keys(data.got).filter((id) => !data.seen[id]));
  let selected = null, look = -.45, lookTarget = -.45, raf = 0, last = 0;
  let door = reduced ? 1 : 0, doorDir = 1, resolveExit = null;
  const start = performance.now();

  // ------------------------------------------------------------------ tablón
  function render() {
    const d = Chronicles.get();
    const got = (a) => !!d.got[a.id];
    const n = ACHIEVEMENTS.filter(got).length, total = ACHIEVEMENTS.length;
    const pct = Math.round((n / total) * 100);
    board.querySelector('.chron-count').innerHTML = `<b>${n}</b> / ${total} · ${pct} %`;
    board.querySelector('.chron-rope i').style.width = `${pct}%`;
    const groups = ORDER.map((cat) => [CATEGORIES[cat], ACHIEVEMENTS.filter((a) => a.cat === cat && !a.secret)]);
    // los secretos van juntos y sin categoría hasta que se descubren
    groups.push(['Sellados', ACHIEVEMENTS.filter((a) => a.secret)]);
    grid.innerHTML = groups.map(([label, list]) => `<li class="chron-cat" aria-hidden="true">${esc(label)}</li>` + list.map((a) => {
      const state = got(a) ? 'got' : a.secret ? 'sealed' : 'locked';
      const label2 = state === 'sealed' ? 'Crónica sellada' : `${a.name}${state === 'got' ? '' : ' (bloqueada)'}`;
      return `<li><button type="button" class="chron-badge ${state} rar-${a.rarity}${fresh.has(a.id) ? ' new' : ''}" data-id="${a.id}" aria-label="${esc(label2)}"><img src="${badgeURL(a, state, 128)}" alt=""></button></li>`;
    }).join('')).join('');
    const scarf = board.querySelector('.chron-scarf');
    scarf.hidden = !d.scarf;
    scarf.querySelector('input').checked = d.scarf && d.wear;
    if (!selected) showNote(null);
  }

  function showNote(a) {
    selected = a;
    const d = Chronicles.get();
    if (!a) {
      const n = Object.keys(d.got).length;
      note.innerHTML = `<p class="cn-hint">${n ? 'Elige una insignia para leer su crónica.' : 'El tablón está vacío. Cada huida, cada caída y cada secreto dejarán aquí su marca.'}</p>`;
      return;
    }
    const got = !!d.got[a.id], sealed = a.secret && !got;
    const rar = RARITY[a.rarity];
    note.className = `chron-note rar-${sealed ? 'sealed' : a.rarity}`;
    note.innerHTML = sealed
      ? `<img src="${badgeURL(a, 'sealed', 128)}" alt=""><div><small>Crónica sellada</small><h3>???</h3><p>Hay cosas en este bosque que solo se cuentan a quien las vive.</p></div>`
      : `<img src="${badgeURL(a, got ? 'got' : 'locked', 128)}" alt=""><div><small>${esc(CATEGORIES[a.cat])} · ${rar.name}</small><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p><em>${got ? `Conseguida el ${dateFmt(d.got[a.id])}` : 'Aún no la has conseguido'}</em></div>`;
  }

  /** El superviviente gira la cabeza hacia la insignia señalada. */
  function aimAt(el) {
    if (!el) return (lookTarget = -.45);
    const r = el.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
    const narrow = cr.width < cr.height * 1.05;
    const hx = cr.left + cr.width * (narrow ? .55 : .31), hy = cr.top + cr.height * (narrow ? .66 : .64);
    const a = Math.atan2(r.top + r.height / 2 - hy, r.left + r.width / 2 - hx);
    lookTarget = Math.max(-2.6, Math.min(-.15, a)); // siempre de espaldas, hacia el tablón
  }

  on(grid, 'click', (e) => {
    const b = e.target.closest('.chron-badge');
    if (!b) return;
    const a = ACHIEVEMENTS.find((x) => x.id === b.dataset.id);
    grid.querySelectorAll('.chron-badge.sel').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    b.classList.remove('new');
    showNote(a);
    synth.noise({ filter: 'bandpass', freq: 1800, to: 900, dur: .05, vol: .03, q: 3 });
  });
  for (const type of ['pointerover', 'focusin']) {
    on(grid, type, (e) => {
      const b = e.target.closest('.chron-badge');
      if (b) aimAt(b);
    });
  }
  on(grid, 'pointerleave', () => aimAt(selected ? grid.querySelector(`[data-id="${selected.id}"]`) : null));
  on(board.querySelector('.chron-scarf input'), 'change', (e) => Chronicles.setWear(e.target.checked));
  on(window, 'keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('.chron-reward')) {
      e.preventDefault();
      back();
    }
  });
  const unsub = Chronicles.on((type) => {
    if (type === 'unlock' || type === 'wear') render();
  });

  // ------------------------------------------------------------------ escena
  function measure() {
    const cr = canvas.getBoundingClientRect(), br = board.getBoundingClientRect();
    scene.layout({ x: br.left - cr.left, y: br.top - cr.top, w: br.width, h: br.height });
  }
  const ro = new ResizeObserver(measure);
  ro.observe(screen);

  function frame(now) {
    const t = (now - start) / 1000;
    if (now - last >= 32 || door < 1) {
      last = now;
      look += (lookTarget - look) * .12;
      scene.draw(reduced ? 0 : t, { angle: look, scarf: Chronicles.wearingScarf(), still: reduced });
      // la puerta: una franja de luz que se ensancha (o se cierra al salir)
      if (door < 1 || doorDir < 0) {
        door = Math.max(0, Math.min(1, door + doorDir * (doorDir > 0 ? .045 : .07)));
        const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
        const k = 1 - (1 - door) ** 3, gap = W * k;
        c.fillStyle = '#060504';
        c.fillRect(0, 0, (W - gap) / 2, H);
        c.fillRect((W + gap) / 2, 0, (W - gap) / 2, H);
        if (door < 1) {
          const g = c.createLinearGradient((W - gap) / 2 - 30, 0, (W - gap) / 2 + 30, 0);
          g.addColorStop(0, 'rgba(255,190,120,0)');
          g.addColorStop(.5, `rgba(255,190,120,${.5 * (1 - door)})`);
          g.addColorStop(1, 'rgba(255,190,120,0)');
          c.fillStyle = g;
          c.fillRect((W - gap) / 2 - 30, 0, 60, H);
          c.fillRect((W + gap) / 2 - 30, 0, 60, H);
        }
        screen.style.setProperty('--door', door.toFixed(3));
        if (doorDir < 0 && door <= 0 && resolveExit) {
          const r = resolveExit;
          resolveExit = null;
          r();
          return;
        }
      }
    }
    raf = requestAnimationFrame(frame);
  }

  render();
  requestAnimationFrame(() => {
    measure();
    if (!reduced) creak();
    raf = requestAnimationFrame(frame);
    board.querySelector('.chron-badge')?.focus({ preventScroll: true });
  });
  screen.style.setProperty('--door', reduced ? '1' : '0');
  Chronicles.markSeen();

  function stop() {
    cancelAnimationFrame(raf);
    events.abort();
    ro.disconnect();
    unsub();
    stopRain();
    screen.style.removeProperty('--door');
  }

  return {
    stop,
    exit() {
      if (reduced) {
        stop();
        return Promise.resolve();
      }
      creak();
      doorDir = -1;
      return new Promise((resolve) => {
        resolveExit = () => {
          stop();
          resolve();
        };
        setTimeout(() => resolveExit?.(), 900);
      });
    },
  };
}
