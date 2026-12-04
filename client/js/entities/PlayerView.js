/**
 * Representación visual de un jugador (o de un señuelo).
 *
 * Contiene: sombra, cuerpo animado (rota según la dirección), etiqueta con
 * nombre e icono de equipo, anillo del jugador propio y escudo de protección.
 * La posición la decide el servidor; aquí solo se dibuja.
 */
import { DEPTH } from '../systems/WorldRenderer.js';
import { Settings } from '../settings.js';

const C = window.HuntedShared.C;

export class PlayerView {
  constructor(scene, { id, name, color, role, isMe = false, isDecoy = false }) {
    this.scene = scene;
    this.id = id;
    this.name = name;
    this.color = color;
    this.colorIdx = Math.max(0, C.COLORS.indexOf(color));
    this.isMe = isMe;
    this.isDecoy = isDecoy;
    this.role = null;
    this.moving = false;
    this.flags = 0;
    this.x = 0;
    this.y = 0;
    this.visibleNow = true;

    this.shadow = scene.add.image(0, 0, 'shadow').setDepth(DEPTH.PLAYER - 1).setAlpha(0.7);
    this.ring = isMe ? scene.add.image(0, 0, 'me_ring').setDepth(DEPTH.PLAYER - 1).setAlpha(0.8) : null;
    this.shield = scene.add.image(0, 0, 'shield').setDepth(DEPTH.PLAYER + 1).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    this.body = scene.add.sprite(0, 0, `surv${this.colorIdx}_i0`).setDepth(DEPTH.PLAYER);
    const big = Settings.get('bigLabels');
    this.label = scene.add
      .text(0, 0, '', {
        fontFamily: 'Segoe UI, system-ui, sans-serif',
        fontSize: big ? '15px' : '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: big ? 5 : 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.FX + 2)
      .setResolution(2);
    this.setRole(role, true);
  }

  /** Cambia el aspecto según el rol (superviviente / monstruo). */
  setRole(role, silent) {
    if (role === this.role) return;
    this.role = role;
    const prefix = role === 'monster' ? 'mon' : `surv${this.colorIdx}`;
    this.animWalk = `${prefix}_walk`;
    this.animIdle = `${prefix}_idle`;
    this.body.play(this.moving ? this.animWalk : this.animIdle, true);
    const s = role === 'monster' ? 0.95 : 0.85;
    this.body.setScale(s);
    this.shadow.setDisplaySize(role === 'monster' ? 56 : 40, role === 'monster' ? 50 : 36);
    // Icono de equipo en el texto (forma + color, no solo color)
    const icon = role === 'monster' ? '▲' : '●';
    const suffix = this.isDecoy ? ' (señuelo)' : '';
    this.label.setText(`${icon} ${this.name}${suffix}`);
    this.label.setColor(role === 'monster' ? '#ff8a9c' : this.isMe ? '#ffffff' : '#bff3ec');
    if (!silent && !Settings.get('reducedMotion')) {
      this.scene.tweens.add({ targets: this.body, scale: { from: s * 1.6, to: s }, duration: 450, ease: 'Back.easeOut' });
    }
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
    this.body.setPosition(x, y);
    this.shadow.setPosition(x + 3, y + 5);
    this.shield.setPosition(x, y);
    if (this.ring) this.ring.setPosition(x, y);
    this.label.setPosition(x, y - (this.role === 'monster' ? 30 : 24));
  }

  setAngle(a) {
    this.body.setRotation(a);
  }

  setMoving(m) {
    if (m === this.moving) return;
    this.moving = m;
    this.body.play(m ? this.animWalk : this.animIdle, true);
  }

  /** Aplica efectos visuales de los flags enviados por el servidor. */
  setFlags(f, viewerRole) {
    this.flags = f;
    const F = C.F;
    let alpha = 1;
    if (f & F.INVIS) alpha = this.isMe || viewerRole === 'survivor' ? 0.35 : 0.12;
    if (this.isDecoy && viewerRole === 'survivor') alpha = 0.45;
    if (f & F.HIDDEN) alpha = 0.25;
    const showShield = !!(f & F.PROTECTED) && this.role === 'monster';
    this.shield.setVisible(showShield && this.visibleNow);
    if (f & F.TRANSFORMING) {
      // parpadeo durante la transformación
      alpha *= 0.55 + 0.45 * Math.abs(Math.sin(this.scene.time.now / 90));
    }
    this.body.setAlpha(alpha);
    this.body.anims.timeScale = f & F.SPRINT || f & F.BOOST ? 1.8 : 1;
  }

  setVisible(v) {
    this.visibleNow = v;
    this.body.setVisible(v);
    this.shadow.setVisible(v);
    this.label.setVisible(v);
    if (!v) this.shield.setVisible(false);
    if (this.ring) this.ring.setVisible(v);
  }

  destroy() {
    [this.body, this.shadow, this.label, this.shield, this.ring].forEach((o) => o && o.destroy());
  }
}
