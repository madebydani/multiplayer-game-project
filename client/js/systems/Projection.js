/**
 * Sombras sobre el suelo. Solo se consulta la iluminación del mapa y la posición
 * del jugador local. Un escondite nunca delata a otro jugador mediante su sombra.
 */
import { Settings } from '../settings.js';

const F = window.HuntedShared.C.F;
const depths = { canopy: .65, deadcanopy: .45, bush: .27, rock: .34, rubble: .21, desk: .25,
  tdesk: .28, crate: .38, tent: .38, well: .34, fountain: .26, stall: .47, arcon: .21, log: .13, hollowlog: .14, barricade: .11, cart: .2, brazier: .2 };

export function projectShadows(scene, objects, lights) {
  if (scene.mode !== 'play') return;
  const cells = new Map(), pool = [];
  for (const obj of objects) {
    if (obj.type !== 'Image') continue;
    const name = obj.texture.key, key = 'cast_' + name;
    if (!scene.textures.exists(key)) continue;
    const kind = name.replace(/^grove_/, '').replace(/[0-9]+$/, '');
    const size = Math.max(obj.displayWidth, obj.displayHeight);
    const x = obj.x, y = obj.y + (kind === 'canopy' ? 4 : 0);
    const cell = Math.floor(y / 256) * 128 + Math.floor(x / 256);
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push({ x, y, key, obj, reach: size * (depths[kind] || .3), crown: kind === 'canopy', angle: obj.rotation });
  }

  // La silueta sigue el fotograma y la orientación del personaje.
  const silhouette = scene.game.renderer.type === Phaser.WEBGL ?
    scene.add.image(0, 0, 'shadowFoot').setOrigin(.5, .88).setTintFill(0x020515).setDepth(3.65).setVisible(false) : null;

  function playerShadow(me) {
    if (!silhouette) return;
    if (!me.visibleNow || me.flags & (F.HIDDEN | F.INVIS)) {
      silhouette.setVisible(false);
      return;
    }
    const sprite = me.body;
    let dx = .36, dy = .62, power = 0;
    for (const l of lights) {
      const u = sprite.x - l.x, v = sprite.y - l.y;
      const d = Math.hypot(u, v);
      if (d >= l.r) continue;
      const a = 1 - d / l.r;
      dx += u * a * 1.65 / (d + 8);
      dy += v * a * 1.65 / (d + 8);
      power += a;
    }
    const strength = Math.min(1, Math.hypot(dx, dy));
    const h = sprite.displayHeight;
    silhouette.setVisible(true).setTexture(sprite.texture.key, sprite.frame.name)
      .setPosition(sprite.x, sprite.y + h * .36)
      .setDisplaySize(sprite.displayWidth * .88, h * (.46 + strength * .44))
      .setRotation(Math.atan2(dx, -dy)).setAlpha((.34 + Math.min(.19, power * .2)) * strength * sprite.alpha);
  }

  const draw = ms => {
    const me = scene.meView;
    if (!me) return;
    const {x, y, r} = scene.lightFocus(), radius = r * .93;
    const reduced = Settings.get('reducedMotion');
    let count = 0;
    for (let j = Math.floor((y-radius)/256); j <= Math.floor((y+radius)/256); j++) {
      for (let i = Math.floor((x-radius)/256); i <= Math.floor((x+radius)/256); i++) {
        const batch = cells.get(j * 128 + i);
        if (!batch) continue;
        for (const s of batch) {
          const u = s.x - x, v = s.y - y, d2 = u*u + v*v;
          if (!s.obj.visible || d2 >= radius * radius) continue;
          const d = Math.sqrt(d2);
          const f = 1 - d / radius;
          const shift = s.reach * (.53 + .77*d/radius) / (d + 4);
          if (!pool[count]) pool[count] = scene.add.image(0,0,s.key).setDepth(2.94);
          const shade = pool[count++];
          if (shade.texture.key !== s.key) shade.setTexture(s.key);
          const sway = reduced || !s.crown ? 0 : .021 * Math.sin(s.x * .015 + ms * .0014);
          if (s.crown) s.obj.setRotation(s.angle + sway);
          const width = s.obj.displayWidth;
          shade.setPosition(s.x + u * shift, s.y + v * shift + 2)
            .setDisplaySize(width * 1.06, s.obj.displayHeight * .99)
            .setRotation(s.angle + sway).setVisible(true)
            .setAlpha(Math.min(.53, f * (s.crown ? .65 : .55)));
        }
      }
    }
    for (let i = count; i < pool.length; i++) pool[i].setVisible(false);
    playerShadow(me);
  };
  scene.events.on('postupdate', draw);
  scene.events.once('shutdown', () => scene.events.off('postupdate', draw));
}
