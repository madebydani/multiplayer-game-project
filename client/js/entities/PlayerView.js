import { paintRetro } from '../art/Retro.js';
import { paintUsher } from '../art/Usher.js';
import { paintActor } from '../art/Cast.js';
let actorSerial = 0;
/**
 * Representación visual de un jugador (o de un señuelo).
 *
 * Contiene: sombra, cuerpo animado (orientación continua), etiqueta con
 * nombre e icono de equipo, escudo de protección.
 * La posición la decide el servidor; aquí solo se dibuja.
 */
import { DEPTH } from '../systems/WorldRenderer.js';
import { Settings } from '../settings.js';

const C = window.HuntedShared.C;

export class PlayerView {
  constructor(scene, { id, name, monsterName = name, color, role, isMe = false, isDecoy = false }) {
    this.scene = scene;
    this.id = id;
    this.name = name;
    this.monsterName = monsterName;
    this.color = color;
    this.colorIdx = Math.max(0, C.COLORS.indexOf(color));
    this.isMe = isMe;
    this.isDecoy = isDecoy;
    this.role = null;
    this.moving = false;
    this.angle = this.targetAngle = Math.PI / 2;
    this.phase = 0;
    this.stride = 0;
    this.distance = 0;
    this.placed = false;
    this.textureKey = 'actor-' + actorSerial++;
    this.canvas = scene.textures.createCanvas(this.textureKey, 128, 128);
    this.releaseTexture = () => scene.textures.remove(this.textureKey);
    scene.events.once('shutdown', this.releaseTexture);
    this.flags = 0;
    this.x = 0;
    this.y = 0;
    this.visibleNow = true;

    this.shadow = scene.add.image(0, 0, 'shadowFoot').setDepth(DEPTH.PLAYER - 1).setAlpha(0.7);
    this.shield = scene.add.image(0, 0, 'shield').setDepth(DEPTH.PLAYER + 1).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    this.body = scene.add.image(0, 0, this.textureKey).setDepth(DEPTH.PLAYER);
    const big = Settings.get('bigLabels');
    this.label = scene.add
      .text(0, 0, '', {
        fontFamily: 'Segoe UI, system-ui, sans-serif',
        fontSize: big ? '30px' : '24px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#041021',
        strokeThickness: big ? 7 : 6,
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.FX + 2)
      .setScale(.5);
    this.setRole(role, true);
  }

  /** Cambia el aspecto según el rol (superviviente / monstruo). */
  setRole(role, silent) {
    if (role === this.role) return;
    this.role = role;
    this.drawPose();
    const monster = role === 'monster';
    const size = this.scene.secret67 ? (monster ? 92 : 59) : (monster ? 76 : 58);
    const s = this.normalScale = size/128;
    this.body.setOrigin(.5, this.scene.secret67 && monster ? .64 : .5);
    this.body.setScale(s);
    this.shadow.setDisplaySize(role === 'monster' ? 66 : 50, role === 'monster' ? 28 : 23);
    // Icono de equipo en el texto (forma + color, no solo color)
    const icon = role === 'monster' ? '▲' : '●';
    const suffix = this.isDecoy ? ' (señuelo)' : '';
    this.label.setText(`${icon} ${monster ? this.monsterName : this.name}${suffix}`);
    this.label.setColor(role === 'monster' ? '#ff8a9c' : this.isMe ? '#ffffff' : '#bff3ec');
    if (!silent && !Settings.get('reducedMotion')) {
      this.scene.tweens.add({ targets: this.body, scale: { from: s * 1.6, to: s }, duration: 450, ease: 'Back.easeOut' });
    }
  }

  /** Resplandor cálido del farolillo del cinturón (solo supervivientes visibles). */
  placeLamp() {
    const at = this.role === 'survivor' && this.lanternAt;
    const scene = this.scene;
    if (!at) {
      if (this.lamp) this.lamp.setVisible(false);
      return;
    }
    if (!this.lamp) {
      if (!scene.textures.exists('lantern_glow')) {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, '#ffe2a0cc');
        grad.addColorStop(0.35, '#ffb24f55');
        grad.addColorStop(1, '#ff8a2a00');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        scene.textures.addCanvas('lantern_glow', c);
      }
      this.lamp = scene.add.image(0, 0, 'lantern_glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.PLAYER + 0.2).setDisplaySize(38, 38);
    }
    const s = this.body.scaleX || this.normalScale || 0.45;
    const hidden = this.flags & (C.F.HIDDEN | C.F.INVIS);
    const flicker = Settings.get('reducedMotion') ? 1 : 0.85 + 0.15 * Math.sin(scene.time.now / 70 + this.colorIdx);
    this.lamp.setVisible(!!this.visibleNow && !hidden && this.body.visible)
      .setPosition(this.x + at.x * s, this.y + at.y * s)
      .setAlpha(0.45 * flicker * (this.body.alpha ?? 1));
  }

  setPosition(x, y) {
    if (this.placed) {
      const travel = Math.hypot(x - this.x, y - this.y);
      if (travel < 48) this.distance += travel;
    }
    this.placed = true;
    this.x = x;
    this.y = y;
    this.body.setPosition(x, y);
    this.shadow.setPosition(x + 2, y + (this.role === 'monster' ? 26 : 20));
    this.shield.setPosition(x, y);
    this.label.setPosition(x, y - (this.role === 'monster' ? (this.scene.secret67 ? 59 : 37) : 29));
    this.placeLamp();
  }

  setAngle(angle) {
    if (Number.isFinite(angle)) this.targetAngle = angle;
  }

  drawPose() {
    const ctx = this.canvas.getContext();
    const monster = this.role === 'monster';
    if (this.scene.secret67 && monster) {
      paintUsher(ctx,this.angle,this.phase,this.stride);
    } else if (!this.scene.secret67 || !paintRetro(ctx,this.colorIdx,this.angle,this.phase,this.stride)) {
      this.lanternAt = paintActor(ctx,monster ? this.scene.map.theme : this.scene.actorTheme,this.colorIdx,
        monster,this.angle,this.phase,this.stride);
    }
    this.canvas.refresh();
    this.placeLamp();
  }

  animate(moving, delta) {
    this.moving = moving;
    const dt = Math.min(delta, 80) / 1000;
    const reduced = Settings.get('reducedMotion');
    const diff = this.targetAngle - this.angle;
    const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.angle += turn * (reduced ? 1 : 1 - Math.exp(-dt * 26));
    const walking = moving && this.distance > .01;
    const target = walking ? (reduced ? .55 : 1) : 0;
    this.stride += (target - this.stride) * (1 - Math.exp(-dt * 18));
    const cycle = this.role === 'monster' ? 100 : 84;
    const previousPhase = this.phase;
    this.phase += walking ? this.distance * Math.PI * 2 / cycle : reduced ? 0 : dt * 2.8;
    this.distance = 0;
    // Un apoyo por cada medio ciclo, sin disparar pasos al respirar en reposo.
    this.stepped = walking && Math.floor(previousPhase / Math.PI) !== Math.floor(this.phase / Math.PI);
    if (Math.abs(turn) > .005 || this.scene.time.now >= (this.nextPose || 0)) {
      this.drawPose();
      this.nextPose = this.scene.time.now + (this.stride > .05 ? 24 : 70);
    }
  }

  /** Aplica efectos visuales de los flags enviados por el servidor. */
  setFlags(f, viewerRole) {
    this.flags = f;
    const F = C.F;
    let alpha = 1;
    if (f & F.INVIS) alpha = this.isMe || viewerRole === 'survivor' ? 0.35 : 0.12;
    if (this.isDecoy && viewerRole === 'survivor') alpha = 0.45;
    // modo espectral: fantasma azulado; los supervivientes apenas lo distinguen
    const ghost = !!(f & F.SPECTRAL);
    if (ghost) alpha = this.isMe || viewerRole === 'monster' ? 0.5 : C.ITEMS.spectral.alpha;
    if (ghost !== this.ghostTint) {
      this.ghostTint = ghost;
      if (ghost) this.body.setTint(0x9fd8ff);
      else this.body.clearTint();
    }
    if (f & F.HIDDEN) alpha = 0.25;
    const showShield = !!(f & F.PROTECTED) && this.role === 'monster';
    this.shield.setVisible(showShield && this.visibleNow);
    if (f & F.TRANSFORMING) {
      // parpadeo durante la transformación
      alpha *= 0.55 + 0.45 * Math.abs(Math.sin(this.scene.time.now / 90));
    }
    this.body.setAlpha(alpha);
    this.shadow.setAlpha(.88 * alpha);
  }

  setVisible(v) {
    if (this.visibleNow === v) return;
    this.visibleNow = v;
    this.body.setVisible(v);
    this.shadow.setVisible(v);
    if (this.lamp && !v) this.lamp.setVisible(false);
    this.label.setVisible(v);
    if (!v) this.shield.setVisible(false);
  }

  destroy() {
    [this.body, this.shadow, this.label, this.shield, this.lamp, this.peek?.head, this.peek?.dive].forEach((o) => o && o.destroy());
    this.scene.events.off('shutdown', this.releaseTexture);
    this.releaseTexture();
  }
}
