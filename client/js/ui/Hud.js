/**
 * HUD de partida (HTML sobre el canvas): temporizador, contadores, equipo,
 * energía, efectos activos, inventario, habilidades con cooldown y minimapa.
 */
import { Input } from '../systems/Input.js';

const C = window.HuntedShared.C;
const $ = (id) => document.getElementById(id);

const EFFECT_NAMES = {
  sprint: 'Sprint',
  boots: 'Botas',
  speed: 'Velocidad',
  invis: 'Invisible',
  track: 'Rastreo',
  transforming: 'Transformándote',
  frozen: 'Inmóvil',
  dash: 'Embestida',
  frenzy: 'Frenesí: más velocidad',
  protected: 'Protegido',
  shelter: 'Refugio: oculto y energía x3',
  exposed: '¡Olfateado! El refugio ya no te oculta: sal 10 s',
  lookout: 'Vigía: ves a los monstruos en el minimapa',
  saved: 'Botiquín: protegido',
  slow: 'Campanario: vas más lento',
  hidden: 'Escondido (muévete o E para salir)',
  smoked: 'Humo: vas más lento',
};

export class Hud {
  constructor() {
    this.root = $('hud');
    this.icons = {};
    this.lastTick = 0;
    this.role = null;
    this.minimap = $('minimap');
    this.mctx = this.minimap.getContext('2d');
    this.mapLayer = null;
    this.radar = [];
    this.bannerTimer = null;

    // Botones táctiles / clic: se traducen a acciones de Input
    const press = (el, fn) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.classList.add('pressed');
        fn();
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => el.classList.remove('pressed')));
    };
    press($('act-ab1'), () => Input.trigger('ability', 1));
    press($('act-ab2'), () => Input.trigger('ability', 2));
    press($('act-ab3'), () => Input.trigger('ability', 3));
    press($('act-ab4'), () => Input.trigger('ability', 4));
    press($('act-pickup'), () => Input.trigger('pickup'));
    press($('act-item0'), () => Input.trigger('item', 0));
    press($('act-item1'), () => Input.trigger('item', 1));
    Input.setupJoystick($('joystick'));
  }

  setIcons(icons) {
    this.icons = icons;
  }

  show(on) {
    this.root.hidden = !on;
    document.body.classList.toggle('touch', on && Input.isTouch());
    if (!on) {
      this.showBanner('');
      $('hud-feed').innerHTML = '';
    }
  }

  setRole(role) {
    if (role === this.role) return;
    this.role = role;
    const mon = role === 'monster';
    $('hud-team').classList.toggle('monster', mon);
    $('hud-team-name').textContent = mon ? 'MONSTRUO' : 'SUPERVIVIENTE';
    document.body.classList.toggle('monster-team', mon);
    $('ab2-label').textContent = C.ABILITIES[role][2].name.toUpperCase();
    $('ab3-label').textContent = C.ABILITIES[role][3].name.toUpperCase();
    $('act-ab3').title = role === 'monster' ? 'Manada (R, una vez): a mitad de partida te multiplicas por 3 durante 10 s' : 'Destello (R, una vez): congela 3 s a los monstruos cercanos (la Energía lo recarga)';
    $('energy').hidden = mon;
  }

  /** Prepara el minimapa: dibuja los obstáculos una sola vez. */
  setMap(map) {
    this.map = map;
    const w = this.minimap.width;
    const h = this.minimap.height;
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    const ctx = layer.getContext('2d');
    const sx = w / map.width;
    const sy = h / map.height;
    ctx.fillStyle = '#101c16';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = map.theme === 'school' ? 'rgba(110,120,125,0.6)' : 'rgba(120,96,60,0.75)';
    map.pathCells.forEach((cell) => {
      const cx = cell % map.cols;
      const cy = (cell - cx) / map.cols;
      ctx.fillRect(cx * map.tile * sx, cy * map.tile * sy, Math.max(1, map.tile * sx), Math.max(1, map.tile * sy));
    });
    map.obstacles.forEach((o) => {
      if (o.t === 'c') {
        ctx.fillStyle = o.r > 20 ? 'rgba(110,120,130,0.8)' : 'rgba(40,80,55,0.95)';
        ctx.beginPath();
        ctx.arc(o.x * sx, o.y * sy, Math.max(1, o.r * sx * 2.2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = map.theme === 'school' ? 'rgba(70,80,78,0.95)' : 'rgba(150,110,80,0.95)';
        ctx.fillRect(o.x * sx, o.y * sy, Math.max(1.5, o.w * sx), Math.max(1.5, o.h * sy));
      }
    });
    this.mapLayer = layer;
  }

  /** Marcas temporales en el minimapa (radar, aullido, silbato). */
  setRadar(points, ms, color = '#ff5a72') {
    const until = performance.now() + ms;
    this.radar = this.radar.concat(points.map((p) => ({ ...p, until, color })));
  }

  /** Dibuja el minimapa: tu posición y la de tus compañeros visibles. */
  drawMinimap(me, allies) {
    if (!this.mapLayer) return;
    const ctx = this.mctx;
    const w = this.minimap.width;
    const h = this.minimap.height;
    const sx = w / this.map.width;
    const sy = h / this.map.height;
    ctx.drawImage(this.mapLayer, 0, 0);
    const now = performance.now();
    this.radar = this.radar.filter((r) => r.until > now);
    for (const r of this.radar) {
      const pulse = 3 + ((now / 120) % 4);
      ctx.strokeStyle = r.color || '#ff5a72';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x * sx, r.y * sy, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const a of allies) {
      ctx.fillStyle = a.color;
      ctx.beginPath();
      if (a.role === 'monster') {
        ctx.moveTo(a.x * sx, a.y * sy - 3.5);
        ctx.lineTo(a.x * sx + 3.5, a.y * sy + 3);
        ctx.lineTo(a.x * sx - 3.5, a.y * sy + 3);
      } else ctx.arc(a.x * sx, a.y * sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(me.x * sx, me.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  update(state) {
    const t = Math.ceil(state.t / 1000);
    const m = Math.floor(t / 60);
    const s = t % 60;
    const timer = $('hud-timer');
    timer.textContent = `${m}:${String(s).padStart(2, '0')}`;
    timer.classList.toggle('urgent', t <= 30);
    $('hud-surv').textContent = state.sv;
    $('hud-mon').textContent = state.mc;

    const me = state.me;
    this.setRole(me.r === 1 ? 'monster' : 'survivor');
    // energía
    const en = Math.max(0, Math.min(100, me.en));
    $('energy-fill').style.width = `${en}%`;
    $('energy').classList.toggle('low', en < C.ABILITIES.survivor[1].energyCost);
    // habilidades
    // la recarga total depende de cuántos monstruos haya (me.cm)
    const cm = me.cm || 1;
    this.setCooldown($('act-ab1'), me.c1, C.ABILITIES[this.role][1].cooldown * cm);
    this.setCooldown($('act-ab2'), me.c2, C.ABILITIES[this.role][2].cooldown * cm);
    $('act-ab3').classList.toggle('used', !!me.u3);
    // la Manada se desbloquea a mitad de partida: hasta entonces, candado con cuenta atrás
    const lock = this.role === 'monster' && !me.u3 && me.r3 > 0 ? me.r3 : 0;
    $('act-ab3').classList.toggle('locked', lock > 0);
    $('act-ab3').querySelector('.cd').style.setProperty('--p', lock > 0 ? '100%' : '0%');
    $('act-ab3').querySelector('.cd-text').textContent = lock > 0 ? Math.ceil(lock / 1000) : '';
    if (this.role === 'monster') this.setCooldown($('act-ab4'), me.c4 || 0, C.ABILITIES.monster[4].cooldown * cm);
    // inventario
    for (let i = 0; i < 2; i++) {
      const el = $(`act-item${i}`);
      const type = me.inv[i];
      if (el.dataset.type !== (type || '')) {
        el.dataset.type = type || '';
        el.classList.toggle('filled', !!type);
        let img = el.querySelector('img');
        if (type) {
          if (!img) {
            img = document.createElement('img');
            img.alt = '';
            el.prepend(img);
          }
          img.src = this.icons[type] || '';
          el.setAttribute('aria-label', `Usar ${C.ITEMS[type].name}`);
          el.title = `${C.ITEMS[type].name}: ${C.ITEMS[type].desc}`;
        } else {
          if (img) img.remove();
          el.setAttribute('aria-label', `Ranura ${i + 1} vacía`);
          el.title = 'Ranura vacía';
        }
      }
    }
    // efectos activos (texto + icono + tiempo: no depende solo del color)
    const fx = $('effects');
    const html = me.fx
      .map(([name, ms]) => {
        const icon = this.icons[name === 'track' ? 'tracker' : name];
        return `<span class="effect">${icon ? `<img src="${icon}" alt="">` : '<span class="dot"></span>'}${EFFECT_NAMES[name] || name}${ms > 0 ? ` <b>${Math.ceil(ms / 1000)}s</b>` : ''}</span>`;
      })
      .join('');
    if (fx.innerHTML !== html) fx.innerHTML = html;
  }

  setCooldown(el, remaining, total) {
    const p = remaining > 0 ? Math.min(100, (remaining / total) * 100) : 0;
    el.querySelector('.cd').style.setProperty('--p', `${p}%`);
    el.classList.toggle('on-cd', remaining > 0);
    const txt = el.querySelector('.cd-text');
    if (txt) txt.textContent = remaining > 0 ? Math.ceil(remaining / 1000) : '';
  }

  setPickupHint(item) {
    const el = $('pickup-hint');
    const btn = $('act-pickup');
    btn.classList.toggle('available', !!item);
    if (!item) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    let html;
    if (item.door) html = '<kbd>E</kbd>Atrancar la puerta <strong>5 s</strong> (recarga 20 s)';
    else if (item.hideAction === 'exit') html = '<kbd>E</kbd>Salir del escondite (o muévete)';
    else if (item.hideAction) {
      const name = C.HIDE.NAMES[item.kind] || 'escondite';
      html = item.hideAction === 'search' ? `<kbd>E</kbd>Registrar el <strong>${name}</strong>` : `<kbd>E</kbd>Esconderte en el <strong>${name}</strong>`;
    }
    else {
      const def = C.ITEMS[item.type];
      html = `<kbd>E</kbd>Recoger <strong>${def.name}</strong>: ${def.desc}`;
    }
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  showBanner(html, cls = '', ms = 2500) {
    const el = $('hud-banner');
    clearTimeout(this.bannerTimer);
    if (!html) {
      el.classList.remove('show');
      return;
    }
    el.className = `banner show ${cls}`;
    el.innerHTML = html;
    if (ms) this.bannerTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  feed(text) {
    const box = $('hud-feed');
    const d = document.createElement('div');
    d.textContent = text;
    box.appendChild(d);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => d.remove(), 6000);
  }
}
