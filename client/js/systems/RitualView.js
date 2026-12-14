/**
 * Parte visual del objetivo «Ritual». El servidor decide todo; aquí solo se
 * dibujan las reliquias, el altar, el progreso de la entrega y los avisos.
 */
import { prepareRelics } from '../art/Relics.js';
import { DEPTH } from './WorldRenderer.js';
import { Settings } from '../settings.js';

const C = window.HuntedShared.C;

export const RITUAL_TEXT = {
  effigies: { altar: 'la Gran Hoguera', title: 'MUÑECOS DE PAJA', done: '¡UN MUÑECO ARDE!', win: '¡LOS MUÑECOS ARDEN!<small>La bestia huye del fuego</small>', verb: 'Quemando' },
  bus: { altar: 'el autobús', title: 'AUTOBÚS', done: '¡UNA PIEZA MÁS!', win: '¡EL AUTOBÚS ARRANCA!<small>Los supervivientes escapan del instituto</small>', verb: 'Reparando' },
  evac: { altar: 'el helipuerto', title: 'EVACUACIÓN', done: '¡LA RADIO GANA SEÑAL!', win: '¡EL HELICÓPTERO LLEGA!<small>Los supervivientes escapan de la ciudad</small>', verb: 'Montando la radio' },
};

export class RitualView {
  constructor(scene, map, start) {
    this.scene = scene;
    this.def = map.ritual;
    this.kind = this.def.kind;
    this.text = RITUAL_TEXT[this.kind];
    this.altar = this.def.altar;
    this.ob = [0, this.def.relics.length, 0];
    prepareRelics(scene);
    const a = this.altar;
    scene.add.image(a.x, a.y, 'altar_' + this.kind).setDisplaySize(a.r * 2, a.r * 2).setDepth(DEPTH.DECOR + 0.7).setAlpha(0.9);
    this.ring = scene.add.graphics().setDepth(DEPTH.FX);
    this.relics = new Map();
    for (const r of start.relics) this.add(r);
    // Bosque: la Gran Hoguera crece con cada muñeco
    if (this.kind === 'effigies') {
      const near = (o) => (o.x - a.x) ** 2 + (o.y - a.y) ** 2 < 40 * 40;
      this.fire = scene.world.lights.find((l) => l.kind === 'fire' && near(l));
      this.fireR = this.fire ? this.fire.r : 0;
      this.flame = scene.world.flames.find(near);
      this.flameScale = this.flame ? this.flame.scaleX : 1;
    } else if (a.pad) {
      // Ciudad: los focos del helipuerto se encienden pieza a pieza y apuntan al centro
      const floods = (map.city && map.city.floods) || [];
      this.beams = floods.map((f) => scene.add.image(f.x, f.y, 'bus_beam').setOrigin(0, 0.5).setRotation(Math.atan2(a.y - f.y, a.x - f.x)).setDisplaySize(170, 80)
        .setDepth(DEPTH.FX - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
      this.cabin = scene.add.image(a.x, a.y, 'relic_glow').setDisplaySize(a.r * 2.2, a.r * 2.2).setDepth(DEPTH.FX - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    } else if (a.bus) {
      // Instituto: los faros del autobús se encienden pieza a pieza
      const b = a.bus;
      this.beams = [b.y + 12, b.y + b.h - 12].map((y) => scene.add.image(b.x + b.w - 2, y, 'bus_beam').setOrigin(0, 0.5).setDepth(DEPTH.FX - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
      this.cabin = scene.add.image(b.x + b.w / 2, b.y + b.h / 2, 'relic_glow').setDisplaySize(b.w * 1.1, b.h * 2).setDepth(DEPTH.FX - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    }
  }

  add(r) {
    const s = this.scene;
    const glow = s.add.image(r.x, r.y, 'relic_glow').setDepth(DEPTH.ITEM - 0.1).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(84, 84);
    const sprite = s.add.image(r.x, r.y, 'relic_' + r.type).setDisplaySize(40, 40).setDepth(DEPTH.ITEM + 0.3);
    this.relics.set(r.id, { data: Object.assign({}, r), sprite, glow, defileUntil: 0, defileMs: 0, phase: r.id * 1.7 });
  }

  name(type) {
    return C.RITUAL.NAMES[type] || 'reliquia';
  }

  article(type) {
    return { effigy: 'un muñeco de paja', keys: 'las llaves del autobús', battery: 'la batería', fuel: 'el bidón de gasolina', toolbox: 'la caja de herramientas', radio: 'la radio de emergencia', antenna: 'la antena', flare: 'las bengalas' }[type] || 'una reliquia';
  }

  /** Evento game:relic. Devuelve el estado anterior (para los avisos). */
  onRelic(e) {
    const v = this.relics.get(e.id);
    if (!v) return null;
    const prev = v.data.state;
    Object.assign(v.data, { state: e.state, x: e.x, y: e.y, carrier: e.carrier, away: !!e.away });
    if (e.defile !== undefined) {
      v.defileMs = e.defile;
      v.defileUntil = e.defile ? performance.now() + e.defile : 0;
    }
    if (e.returned || e.state !== 'rest') v.defileUntil = 0;
    this.ob[0] = e.done;
    return prev;
  }

  setState(ob) {
    if (ob) this.ob = ob;
  }

  carrying(id) {
    for (const v of this.relics.values()) if (v.data.state === 'carried' && v.data.carrier === id) return v.data;
    return null;
  }

  /** Reliquia libre al alcance (para la pista de la E). */
  near(x, y) {
    let best = null;
    let bestD = C.RITUAL.RANGE * C.RITUAL.RANGE;
    for (const v of this.relics.values()) {
      if (v.data.state !== 'rest') continue;
      const d = (v.data.x - x) ** 2 + (v.data.y - y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = v.data;
      }
    }
    return best;
  }

  /** Datos para el HUD y el minimapa. */
  summary() {
    return {
      kind: this.kind,
      done: this.ob[0],
      total: this.ob[1],
      progress: this.ob[2],
      altar: this.altar,
      relics: Array.from(this.relics.values()).map((v) => v.data),
    };
  }

  update(time) {
    const s = this.scene;
    const quiet = Settings.get('reducedMotion');
    const t = time / 1000;
    for (const v of this.relics.values()) {
      const r = v.data;
      if (r.state === 'done') {
        v.sprite.setVisible(false);
        v.glow.setVisible(false);
        continue;
      }
      if (r.state === 'carried') {
        const view = r.carrier === s.meId ? s.meView : s.views.get(r.carrier);
        const show = !!view && (view === s.meView || view.visibleNow);
        v.sprite.setVisible(show);
        v.glow.setVisible(show);
        if (show) {
          const bob = quiet ? 0 : Math.sin(t * 5 + v.phase) * 2;
          v.sprite.setPosition(view.x + 15, view.y - 20 + bob).setDisplaySize(30, 30);
          v.glow.setPosition(view.x + 15, view.y - 20).setDisplaySize(70, 70).setAlpha(0.7 + (quiet ? 0 : 0.25 * Math.sin(t * 8)));
        }
        continue;
      }
      const dormant = r.state === 'dormant';
      const bob = quiet || dormant ? 0 : Math.sin(t * 2.2 + v.phase) * 3;
      v.sprite.setVisible(true).setPosition(r.x, r.y - 4 + bob).setDisplaySize(40, 40)
        .setAlpha(dormant ? 0.55 : 1).setTint(dormant ? 0x55606a : 0xffffff);
      v.glow.setVisible(!dormant).setPosition(r.x, r.y).setDisplaySize(84, 84).setAlpha(0.45 + (quiet ? 0 : 0.3 * Math.sin(t * 3 + v.phase)));
    }
    // progreso de entrega y de profanación
    const g = this.ring.clear();
    const a = this.altar;
    if (this.ob[2] > 0) {
      const p = this.ob[2] / 100;
      g.lineStyle(9, 0x140d10, 0.8).beginPath().arc(a.x, a.y, a.r * 0.62, -Math.PI / 2, Math.PI * 1.5).strokePath();
      g.lineStyle(6, this.kind === 'effigies' ? 0xff8a3a : 0xffd166, 1).beginPath().arc(a.x, a.y, a.r * 0.62, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2).strokePath();
    }
    const now = performance.now();
    for (const v of this.relics.values()) {
      if (!v.defileUntil || v.data.state !== 'rest') continue;
      const p = 1 - Math.max(0, v.defileUntil - now) / v.defileMs;
      g.lineStyle(5, 0x140d10, 0.8).beginPath().arc(v.data.x, v.data.y, 28, 0, Math.PI * 2).strokePath();
      g.lineStyle(3, 0xff3d64, 1).beginPath().arc(v.data.x, v.data.y, 28, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2).strokePath();
    }
    // el altar reacciona a las entregas
    const k = this.ob[1] ? this.ob[0] / this.ob[1] : 0;
    if (this.fire) {
      this.fire.r = this.fireR * (1 + 0.55 * k) * (this.ob[2] > 0 && !quiet ? 1 + 0.05 * Math.sin(t * 20) : 1);
      if (this.flame) this.flame.setScale(this.flameScale * (1 + 0.6 * k));
    }
    if (this.beams) {
      const flick = this.ob[2] > 0 && !quiet ? 0.6 + 0.4 * Math.abs(Math.sin(t * 13)) : 1;
      for (const b of this.beams) b.setAlpha(Math.min(1, k * 1.1) * flick * 0.85);
      this.cabin.setAlpha(k * 0.35 * flick);
    }
  }

  /** Destello en el mundo (despertar, entrega, caída...). */
  flare(x, y, tint) {
    this.scene.ringPulse(x, y, tint);
    this.scene.burst(x, y, [tint, 0xffffff], 22);
  }
}
