/**
 * LightScene: capa de oscuridad e iluminación, dibujada encima del mundo.
 *
 * Funciona como una "linterna": se rellena la pantalla de un azul casi negro
 * y se BORRAN círculos suaves donde hay luz (alrededor del jugador, de las
 * hogueras y de los faroles). También dibuja los indicadores que deben verse
 * aunque estén a oscuras: flechas de rastreo y pulsos del radar.
 *
 * Es una escena aparte (sin zoom propio) para que la oscuridad cubra siempre
 * la pantalla completa; convierte coordenadas del mundo a pantalla usando la
 * cámara de GameScene.
 */
import { Settings } from '../settings.js';

const DARK = 0x040912;
// La oscuridad se calcula a media resolución y se estira: al ser degradados
// suaves no se nota, y el navegador pinta 4 veces menos píxeles por fotograma.
const RS = 0.5;

export class LightScene extends Phaser.Scene {
  constructor() {
    super('Light');
  }

  create() {
    const { width, height } = this.scale;
    this.rt = this.makeLayer(width, height);
    this.lightImg = this.make.image({ key: 'light', add: false });
    this.vignette = this.add.image(0, 0, 'light').setVisible(false);
    this.trapGuide = this.add.graphics().setDepth(6);
    this.arrows = [];
    this.pings = [];
    // Al cambiar el tamaño (girar el móvil, redimensionar la ventana) se crea
    // una capa nueva: con resize() la RenderTexture dejaba de "borrar" la luz.
    const onResize = (size) => {
      const old = this.rt;
      this.rt = this.makeLayer(size.width, size.height);
      this.children.moveDown(this.rt);
      old.destroy();
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));
  }

  makeLayer(w, h) {
    return this.add.renderTexture(0, 0, Math.ceil(w * RS), Math.ceil(h * RS)).setOrigin(0, 0).setScale(1 / RS);
  }

  /** Borra un círculo de luz (coordenadas de pantalla; se pasan a la capa reducida). */
  erase(sx, sy, radiusPx, strength = 1) {
    this.lightImg.setScale((radiusPx * 2 * RS) / 256);
    this.lightImg.setAlpha(strength);
    this.rt.erase(this.lightImg, sx * RS, sy * RS);
  }

  pool(list, key, i) {
    if (!list[i]) list[i] = this.add.image(0, 0, key).setDepth(5);
    return list[i];
  }

  update(time) {
    const game = this.scene.get('Game');
    const rt = this.rt;
    rt.clear();
    this.trapGuide.clear();
    if (!game || !game.map || !game.sys.isActive()) {
      this.hideIndicators(0, 0);
      return;
    }
    const cam = game.cameras.main;
    const z = cam.zoom;
    const ratio = this.scale.width / Math.max(1, window.innerWidth);
    const wv = cam.worldView;
    const toScreen = (x, y) => [(x - wv.x) * z, (y - wv.y) * z];
    const focus = game.lightFocus();
    const reduced = Settings.get('reducedMotion');

    rt.fill(focus.tint || DARK, focus.darkness);

    // luz del jugador (o del centro de cámara en el menú)
    const [fx, fy] = toScreen(focus.x, focus.y);
    this.erase(fx, fy, focus.r * z);
    this.erase(fx, fy, focus.r * 0.55 * z);

    // luces fijas del mapa dentro de la vista
    const lights = game.world ? game.world.lights : [];
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      if (l.x < wv.x - l.r || l.x > wv.right + l.r || l.y < wv.y - l.r || l.y > wv.bottom + l.r) continue;
      let flicker = l.kind === 'fire' && !reduced ? 0.92 + Math.sin(time / 90 + i) * 0.05 + Math.sin(time / 37 + i * 3) * 0.03 : 1;
      // fluorescentes viejos: de vez en cuando se apagan un instante
      if (l.kind === 'fluor' && !reduced && Math.sin(time / 47 + i * 13) * Math.sin(time / 311 + i) > 0.93) flicker = 0.15;
      const [sx, sy] = toScreen(l.x, l.y);
      this.erase(sx, sy, l.r * z * flicker, 0.95);
      if (l.reflection) l.reflection.setAlpha(.46 * flicker);
      if (l.kind === 'fire') l.glow.setAlpha(.46 * flicker);
      if (l.kind === 'fluor') l.glow.setAlpha(.23 * flicker);
    }

    // linternas de los compañeros supervivientes
    if (game.views && game.myRole === 'survivor') {
      for (const [id, v] of game.views) {
        if (id === game.meId || !v.visibleNow || v.role !== 'survivor') continue;
        if (v.x < wv.x - 100 || v.x > wv.right + 100 || v.y < wv.y - 100 || v.y > wv.bottom + 100) continue;
        const [sx, sy] = toScreen(v.x, v.y);
        this.erase(sx, sy, 110 * z, 0.8);
      }
    }

    // ---- indicadores: flechas de rastreo
    let ai = 0;
    if (game.tracks && game.meView) {
      for (const [angle, near] of game.tracks) {
        const a = this.pool(this.arrows, 'arrow', ai++);
        const R = 64 * z + 20 * ratio;
        a.setVisible(true);
        a.setPosition(fx + Math.cos(angle) * R, fy + Math.sin(angle) * R);
        a.setRotation(angle);
        const pulse = reduced ? 1 : 0.85 + Math.sin(time / 120) * 0.15;
        a.setScale((near ? 0.9 : 0.6) * pulse * ratio);
        a.setAlpha(near ? 1 : 0.7);
      }
    }
    for (let i = ai; i < this.arrows.length; i++) this.arrows[i].setVisible(false);

    // El cepo señala el punto del impacto, incluso fuera del campo de visión.
    if (game.mode === 'play' && game.myRole === 'monster' && game.trapMarks?.length) {
      const me = game.toForest(focus.x, focus.y);
      const guide = this.trapGuide;
      const gold = 0xffcb53;
      for (const mark of game.trapMarks) {
        if (game.time.now >= mark.until) continue;
        const sameInterior=game.map.campus && focus.y>game.map.height
          && window.HuntedShared.MapGen.houseAt(game.map,focus.x,focus.y)===window.HuntedShared.MapGen.houseAt(game.map,mark.worldX,mark.worldY);
        const dx = sameInterior ? mark.worldX-focus.x : mark.x-me.x;
        const dy = sameInterior ? mark.worldY-focus.y : mark.y-me.y;
        const distance = Math.hypot(dx,dy)*z;
        const [tx,ty] = toScreen(mark.worldX,mark.worldY);
        const ring = (18 + (reduced ? 0 : 3*Math.sin(time/130))) * ratio;
        guide.lineStyle(5*ratio,0x211428,.92).strokeCircle(tx,ty,ring);
        guide.lineStyle(2.5*ratio,gold,1).strokeCircle(tx,ty,ring);
        if (distance < 32*ratio) continue;
        const angle = Math.atan2(dy,dx);
        const radius = Math.min(distance-14*ratio, 77*z+26*ratio);
        const cos = Math.cos(angle), sin = Math.sin(angle);
        const point = (r,offset) => ({
          x: fx + cos*(radius+r*ratio) - sin*offset*ratio,
          y: fy + sin*(radius+r*ratio) + cos*offset*ratio,
        });
        const arrow = [point(0,0),point(-25,-13),point(-19,0),point(-25,13)];
        guide.fillStyle(gold,1).fillPoints(arrow,true);
        guide.lineStyle(2*ratio,0x221427,1).strokePoints(arrow,true);
      }
    }

    // ---- pulsos del radar (posición aproximada de supervivientes)
    let pi = 0;
    if (game.radarPings) {
      const nowT = game.time.now;
      game.radarPings = game.radarPings.filter((p) => p.until > nowT);
      for (const p of game.radarPings) {
        const img = this.pool(this.pings, 'ring', pi++);
        const [sx, sy] = toScreen(p.x, p.y);
        const k = reduced ? 0.5 : (time % 900) / 900;
        img.setVisible(true).setPosition(sx, sy).setTint(0xff5a72).setScale((0.4 + k * 0.8) * z).setAlpha(1 - k * 0.7);
      }
    }
    for (let i = pi; i < this.pings.length; i++) this.pings[i].setVisible(false);
  }

  hideIndicators() {
    this.arrows.forEach((a) => a.setVisible(false));
    this.pings.forEach((p) => p.setVisible(false));
  }
}
