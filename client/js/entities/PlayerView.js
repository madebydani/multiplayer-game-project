import { changePose } from '../art/Change.js';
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
  constructor(scene, { id, name, monsterName = name, color, role, isMe = false, isDecoy = false, scarf = false }) {
    this.scene = scene;
    this.id = id;
    this.name = name;
    this.monsterName = monsterName;
    this.color = color;
    this.colorIdx = Math.max(0, C.COLORS.indexOf(color));
    this.isMe = isMe;
    this.isDecoy = isDecoy;
    // recompensa de las Crónicas (solo estética y solo como superviviente)
    this.scarf = !!scarf;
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
  setRole(role, silent, duration=C.TRANSFORM_FREEZE_MS) {
    if (role === this.role) return;
    this.role = role;
    this.doorBreak = null;
    this.lastStrike = null;
    this.woodPose = null;
    this.change = !silent && role==='monster' && !Settings.get('reducedMotion')
      ? { start: performance.now(), duration, paint: changePose(this.scene.actorTheme,this.colorIdx) } : null;
    this.drawPose();
    const monster = role === 'monster';
    const size = this.scene.secret67 ? (monster ? 92 : 59) : (monster ? 76 : 58);
    const s = this.normalScale = size/128;
    this.body.setOrigin(.5, this.scene.secret67 && monster ? .64 : .5);
    this.body.setScale(s).setRotation(0);
    this.shadow.setDisplaySize(role === 'monster' ? 66 : 50, role === 'monster' ? 28 : 23);
    // Icono de equipo en el texto (forma + color, no solo color)
    const icon = role === 'monster' ? '▲' : '●';
    const suffix = this.isDecoy ? ' (señuelo)' : '';
    this.label.setText(`${icon} ${monster ? this.monsterName : this.name}${suffix}`);
    this.label.setColor(role === 'monster' ? '#ff8a9c' : this.isMe ? '#ffffff' : '#bff3ec');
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

  setDoorBreak(door, ms, now = performance.now()) {
    if (!door || this.doorBreak?.door.key !== door.key || ms < this.doorBreak.ms) this.woodHit = null;
    this.doorBreak = door ? { door, ms, now } : null;
  }

  finishDoorBreak(door) {
    this.doorBreak = null;
    this.lastStrike = { door, now: performance.now() };
  }

  updateDoorPose(now) {
    const last = this.lastStrike;
    if (last && now - last.now < 265) {
      return { x: last.door.x, y: last.door.y, pull: 0, strike: (1 - (now - last.now)/265) ** 2, side: 1 };
    }
    this.lastStrike = null;
    if (!this.doorBreak || now - this.doorBreak.now > 225) return null;
    const { door, ms, now: received } = this.doorBreak;
    const elapsed = Math.min(C.PLANKS.BREAK_MS - 1, ms + Math.min(95,now-received));
    const cycle = elapsed / 800;
    const t = cycle % 1;
    const hit = Math.floor(cycle);
    if (t >= .77 && t <= .96 && this.woodHit !== hit) {
      this.woodHit = hit;
      this.scene.hitWood(door);
    }
    const pull = t < .58 ? Math.sin(t/.58 * Math.PI*.5) : Math.max(0,1-(t-.58)/.19);
    const strike = t < .58 ? 0 : t < .79 ? ((t-.58)/.21)**2 : Math.max(0,1-(t-.79)/.21);
    return { x: door.x, y: door.y, pull, strike, side: Math.floor(cycle)%2 ? -1 : 1 };
  }

  drawPose() {
    const ctx = this.canvas.getContext();
    const monster = this.role === 'monster';
    const progress = this.change && (performance.now()-this.change.start)/this.change.duration;
    if (this.change && progress>=1) this.change=null;
    if (this.change) {
      this.change.paint(ctx,progress,this.angle);
    } else if (this.scene.secret67 && monster) {
      paintUsher(ctx,this.angle,this.phase,this.stride,this.woodPose);
    } else if (!this.scene.secret67 || !paintRetro(ctx,this.colorIdx,this.angle,this.phase,this.stride)) {
      this.lanternAt = paintActor(ctx,monster ? this.scene.map.theme : this.scene.actorTheme,this.colorIdx,
        monster,this.angle,this.phase,this.stride,false,this.scene.secret67 ? null : this.woodPose,false,
        this.scarf && !monster && !this.scene.secret67 ? { scarf: true } : null);
    }
    this.canvas.refresh();
    this.placeLamp();
  }

  // El cabezón pivota sobre los pies sin recortar el sprite ni desplazar la colisión.
  headbutt(pose) {
    const {pull,strike} = pose;
    const fx=Math.cos(this.angle), fy=Math.sin(this.angle);
    const tilt=fx*(.59*strike-.24*pull);
    const reach=6*strike-3*pull;
    const squash=.17*strike+.07*pull;
    this.body.setRotation(tilt).setScale(this.normalScale, this.normalScale*(1-squash));
    this.body.setPosition(
      this.x+20*Math.sin(tilt)+fx*reach,
      this.y+20*(1-Math.cos(tilt)*(1-squash))+fy*(13*strike-5*pull)
    );
  }

  animate(moving, delta) {
    this.moving = moving;
    const dt = Math.min(delta, 80) / 1000;
    const reduced = Settings.get('reducedMotion');
    const hadWoodPose = !!this.woodPose;
    const doorPose = this.updateDoorPose(performance.now());
    this.woodPose = reduced ? null : doorPose;
    const pose = this.woodPose;
    const facing = pose ? Math.atan2(pose.y-this.y,pose.x-this.x) : this.targetAngle;
    const diff = facing - this.angle;
    const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.angle += turn * (reduced ? 1 : 1 - Math.exp(-dt * 26));
    if (this.scene.secret67 && this.role==='survivor') {
      if (pose) this.headbutt(pose);
      else if (hadWoodPose) this.body.setRotation(0).setScale(this.normalScale).setPosition(this.x,this.y);
    }
    const walking = moving && this.distance > .01;
    const target = walking ? (reduced || pose ? .55 : 1) : 0;
    this.stride += (target - this.stride) * (1 - Math.exp(-dt * 18));
    const cycle = this.role === 'monster' ? 100 : 84;
    const previousPhase = this.phase;
    this.phase += walking ? this.distance * Math.PI * 2 / cycle : reduced ? 0 : dt * 2.8;
    this.distance = 0;
    // Un apoyo por cada medio ciclo, sin disparar pasos al respirar en reposo.
    this.stepped = walking && Math.floor(previousPhase / Math.PI) !== Math.floor(this.phase / Math.PI);
    if (hadWoodPose !== !!pose || Math.abs(turn) > .005 || this.scene.time.now >= (this.nextPose || 0)) {
      this.drawPose();
      this.nextPose = this.scene.time.now + (this.change || pose || this.stride > .05 ? 24 : 70);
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
    if (!this.change && (f & F.TRANSFORMING)) {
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
