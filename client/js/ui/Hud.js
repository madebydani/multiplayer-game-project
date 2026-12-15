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
  spectral: 'Modo espectral (E: volver)',
  protected: 'Protegido',
  shelter: 'Refugio: oculto y energía x3',
  exposed: '¡Olfateado! El refugio ya no te oculta: sal 10 s',
  saved: 'Botiquín: protegido',
  slow: 'Campanario: vas más lento',
  haunt: 'Atormentado: mitad de velocidad',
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
        if (el.disabled) return;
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
    // E mantenida en pantalla táctil: romper maderas
    const pk = $('act-pickup');
    pk.addEventListener('pointerdown', () => Input.trigger('hold', true));
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => pk.addEventListener(ev, () => Input.trigger('hold', false)));
    press($('act-planks'), () => Input.trigger('ability', 6));
    press($('act-item0'), () => Input.trigger('item', 0));
    press($('act-item1'), () => Input.trigger('item', 1));
    Input.setupJoystick($('joystick'));
  }

  setIcons(icons) {
    this.icons = icons;
    this.effectsKey = null;
  }

  show(on) {
    this.root.hidden = !on;
    $('hud-toast').replaceChildren();
    if (on) $('toasts').replaceChildren();
    this.radar = [];
    document.body.classList.toggle('touch', on && Input.isTouch());
    if (!on) {
      this.showBanner('');
      $('hud-feed').innerHTML = '';
    }
  }

  setRole(role) {
    if (role === this.role) return;
    this.role = role;
    this.radar = [];
    if (this.map) this.setMap(this.map);
    const mon = role === 'monster';
    $('hud-team').classList.toggle('monster', mon);
    $('hud-team-name').textContent = mon ? 'MONSTRUO' : 'SUPERVIVIENTE';
    document.body.classList.toggle('monster-team', mon);
    $('ab2-label').textContent = C.ABILITIES[role][2].name.toUpperCase();
    $('ab3-label').textContent = C.ABILITIES[role][3].name.toUpperCase();
    $('act-ab3').title = role === 'monster' ? 'Manada (R): solo monstruo inicial sin capturas, una vez desde mitad de partida (10 s)' : 'Destello (R, una vez): congela 3 s a los monstruos cercanos (la Energía lo recarga)';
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
    const yard = !!map.yard; // instituto del modo normal: recinto dentro del bosque
    const city = map.theme === 'city';
    ctx.fillStyle = city ? '#141a1e' : yard ? '#0a1f1d' : map.theme === 'school' ? '#1e3547' : '#081c26';
    ctx.fillRect(0, 0, w, h);
    if (yard) {
      const c0 = map.yard.compound;
      ctx.fillStyle = '#12302a';
      ctx.fillRect(c0.x * sx, c0.y * sy, c0.w * sx, c0.h * sy);
      ctx.fillStyle = '#2c2630';
      map.houses.forEach((hs) => ctx.fillRect(hs.x * sx, hs.y * sy, hs.w * sx, hs.h * sy));
    }
    if (city) {
      // la plaza en verde y los locales en los que se entra, más claros
      const pz = map.city.blocks[map.city.plaza];
      ctx.fillStyle = '#16362a';
      ctx.fillRect(pz.x * sx, pz.y * sy, pz.w * sx, pz.h * sy);
      ctx.fillStyle = '#4a3f34';
      map.houses.forEach((hs) => ctx.fillRect(hs.x * sx, hs.y * sy, hs.w * sx, hs.h * sy));
    }
    ctx.fillStyle = city ? '#3d464c' : yard ? '#5c6a64' : map.theme === 'school' ? '#396276' : '#816346';
    map.pathCells.forEach((cell) => {
      const cx = cell % map.cols;
      const cy = (cell - cx) / map.cols;
      ctx.fillRect(cx * map.tile * sx, cy * map.tile * sy, Math.max(1, map.tile * sx), Math.max(1, map.tile * sy));
    });
    map.obstacles.forEach((o) => {
      if (o.t === 'c') {
        if (this.role !== 'monster') return;
        ctx.fillStyle = o.r > 20 ? '#69878b' : '#1f5750';
        ctx.beginPath();
        ctx.arc(o.x * sx, o.y * sy, Math.max(1, o.r * sx * 2.2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = city ? '#7a6a60' : yard ? '#c9a47a' : map.theme === 'school' ? '#10212d' : '#b58359';
        ctx.fillRect(o.x * sx, o.y * sy, Math.max(1.5, o.w * sx), Math.max(1.5, o.h * sy));
      }
    });
    this.mapLayer = layer;
  }

  /** Progreso de romper maderas (0-100); 0 lo oculta. */
  setBreaking(pct) {
    const box = $('hud-break');
    if (!box) return;
    box.hidden = !pct;
    $('break-fill').style.width = (pct || 0) + '%';
  }

  /** Objetivo del mapa (Ritual): una ranura por reliquia. */
  setRitual(sum, scene) {
    const box = $('hud-ritual');
    this.ritual = sum;
    box.hidden = !sum;
    if (!sum) return;
    const titles = { effigies: 'MUÑECOS DE PAJA', bus: 'AUTOBÚS', evac: 'EVACUACIÓN' };
    box.dataset.kind = sum.kind;
    $('ritual-title').dataset.base = titles[sum.kind];
    $('ritual-slots').innerHTML = sum.relics
      .map((r) => `<i class="slot" data-id="${r.id}" title="${C.RITUAL.NAMES[r.type]}"><img alt="" src="${scene.textures.getBase64('relic_' + r.type)}"></i>`)
      .join('');
    this.ritualKey = '';
  }

  updateRitual(sum, carrying, role) {
    if (!sum) return;
    this.ritual = sum;
    const key = sum.relics.map((r) => r.state).join() + '|' + sum.done + '|' + sum.progress + '|' + carrying + role;
    if (key === this.ritualKey) return;
    this.ritualKey = key;
    const title = $('ritual-title');
    title.textContent = `${title.dataset.base} ${sum.done}/${sum.total}`;
    for (const r of sum.relics) {
      const el = document.querySelector(`#ritual-slots [data-id="${r.id}"]`);
      if (el) el.className = 'slot ' + r.state;
    }
    $('ritual-fill').style.width = sum.progress + '%';
    const box = $('hud-ritual');
    box.classList.toggle('channel', sum.progress > 0);
    box.classList.toggle('carrying', carrying);
    box.classList.toggle('mon', role === 'monster');
  }

  /** Marcas temporales en el minimapa (radar, aullido, silbato). */
  setRadar(points, ms, color = '#ff5a72') {
    if (this.role !== 'monster') return;
    const until = performance.now() + ms;
    this.radar = this.radar.concat(points.map((p) => ({ ...p, until, color })));
  }

  /** Dibuja el minimapa: tu posición y la de tus compañeros visibles. */
  drawMinimap(me, allies, trapMarks = [], ritual = null, woods = []) {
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
    // maderas sueltas: pequeños tablones marrones para encontrarlas (solo supervivientes)
    ctx.fillStyle = '#c98f4f';
    for (const wd of woods) ctx.fillRect(wd.x * sx - 2.5, wd.y * sy - 1.5, 5, 3);
    if (ritual) {
      // altar del Ritual y reliquias libres (las que alguien lleva no se marcan)
      const ax = ritual.altar.x * sx;
      const ay = ritual.altar.y * sy;
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ax, ay, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff9a3c';
      ctx.fillRect(ax - 1.5, ay - 1.5, 3, 3);
      if (ritual.carrying) {
        // llevas una reliquia: el destino late en el minimapa y una línea te guía hasta él
        const beat = (now / 90) % 12;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, ay, 7 + beat, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(me.x * sx, me.y * sy);
        ctx.lineTo(ax, ay);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const r of ritual.relics) {
        ctx.fillStyle = r.state === 'dormant' ? '#6b7680' : '#ffd166';
        ctx.beginPath();
        ctx.moveTo(r.x * sx, r.y * sy - 4);
        ctx.lineTo(r.x * sx + 3.5, r.y * sy);
        ctx.lineTo(r.x * sx, r.y * sy + 4);
        ctx.lineTo(r.x * sx - 3.5, r.y * sy);
        ctx.fill();
      }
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
    ctx.beginPath();
    ctx.strokeStyle = this.role === 'monster' ? '#ff676e' : '#70ffe6';
    ctx.lineWidth = 1.5;
    ctx.arc(me.x*sx, me.y*sy, 7, 0, Math.PI*2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(me.x * sx, me.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (this.role === 'monster' && trapMarks.length) {
      ctx.save();
      ctx.font = 'bold 15px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const mark of trapMarks) {
        const x = Math.max(10,Math.min(w-10,mark.x*sx));
        const y = Math.max(10,Math.min(h-10,mark.y*sy));
        ctx.beginPath();
        ctx.arc(x,y,9,0,Math.PI*2);
        ctx.fillStyle = '#ffcb53';
        ctx.fill();
        ctx.strokeStyle = '#271617';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#271617';
        ctx.fillText('!',x,y+1);
      }
      ctx.restore();
    }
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
    const sprint = $('act-ab1');
    const mon = this.role === 'monster';
    this.setCooldown(sprint, me.c1, C.ABILITIES[this.role][1].cooldown * cm);
    this.setCooldown($('act-ab2'), me.c2, C.ABILITIES[this.role][2].cooldown * cm);
    const ab3 = $('act-ab3');
    const blocked = mon && !me.u3 ? me.packBlocked : null;
    const lock = mon && !me.u3 && !blocked && me.r3 > 0 ? me.r3 : 0;
    const reason = blocked === 'initialOnly' ? 'Solo el monstruo inicial puede usar Manada' :
      blocked === 'captured' ? 'Manada bloqueada: ya has capturado a alguien' : '';
    ab3.classList.toggle('used', !!me.u3);
    ab3.classList.toggle('unavailable', !!blocked);
    ab3.classList.toggle('locked', lock > 0);
    ab3.disabled = mon && (!!blocked || !!me.u3 || lock > 0);
    $('ab3-label').textContent = mon ? 'MANADA' : 'DESTELLO';
    ab3.title = mon ? (me.u3 ? 'Manada ya utilizada' : reason || (lock ? `Manada disponible en ${Math.ceil(lock / 1000)} s` : 'Manada: 2 clones durante 10 s, un único uso')) :
      'Destello (R, una vez): congela 3 s a los monstruos cercanos (la Energía lo recarga)';
    ab3.setAttribute('aria-label', ab3.title);
    ab3.querySelector('.cd').style.setProperty('--p', lock > 0 ? '100%' : '0%');
    ab3.querySelector('.cd-text').textContent = lock > 0 ? Math.ceil(lock / 1000) : blocked ? 'NO' : '';
    if (mon) {
      const dash = $('act-ab4');
      const def = C.ABILITIES.monster[4];
      const left = me.dashLeft ?? def.maxUses;
      dash.disabled = left === 0;
      dash.title = 'Embestida · ' + left + ' de ' + def.maxUses + ' disponibles · se recuperan capturando o en el Tótem (reserva: ' + (me.tc ?? 0) + ')';
      dash.setAttribute('aria-label', dash.title);
      dash.querySelector('.charges').textContent = left + '/' + def.maxUses;
      this.setCooldown(dash, left ? me.c4 || 0 : 0, def.cooldown * cm);
    }
    // maderas (superviviente, tecla F)
    const pl = $('act-planks');
    const planks = me.pk ?? 0;
    const monPl = this.role === 'monster';
    pl.disabled = !monPl && planks === 0;
    pl.title = monPl ? 'Maderas (F): ponlas en la puerta más cercana, sin recarga ni recoger nada (duran 15 s). Se rompen manteniendo E 4 s' : 'Maderas (F): ' + planks + ' de ' + C.PLANKS.MAX + ' · ponlas en una puerta, sin recarga. Se rompen manteniendo E 4 s (un monstruo, o tú)';
    pl.setAttribute('aria-label', pl.title);
    pl.querySelector('.charges').textContent = monPl ? '∞' : planks + '/' + C.PLANKS.MAX;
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
    const key = JSON.stringify(me.fx.map(([name, ms]) => [name, ms > 0 ? Math.ceil(ms / 1000) : 0]));
    if (key === this.effectsKey) return;
    const html = me.fx
      .map(([name, ms]) => {
        const icon = this.icons[name === 'track' ? 'tracker' : name];
        return `<span class="effect">${icon ? `<img src="${icon}" alt="">` : '<span class="dot"></span>'}${EFFECT_NAMES[name] || name}${ms > 0 ? ` <b>${Math.ceil(ms / 1000)}s</b>` : ''}</span>`;
      })
      .join('');
    fx.innerHTML = html;
    this.effectsKey = key;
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
    if (item.relic) html = `<kbd>E</kbd>Cargar <strong>${C.RITUAL.NAMES[item.relic]}</strong> y llevarlo a ${item.altar}`;
    else if (item.relicDrop) html = '<kbd>E</kbd>Soltar la reliquia (para que la lleve otro)';
    else if (item.door) html = '<kbd>F</kbd>Poner maderas en la puerta (15 s, sin recarga)';
    else if (item.spectralReturn) html = '<kbd>E</kbd>Volver a tu cuerpo';
    else if (item.breakDoor) html = '<kbd>E</kbd>Mantén para <strong>romper las maderas</strong> (4 s)';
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
