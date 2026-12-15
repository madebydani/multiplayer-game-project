import { paintYardGround, prepareSchool, schoolBuilding, yardProp, yardWall } from '../art/School.js';
import { oddIndoor } from '../art/School67.js';
import { cityProp, cityShop, citySkyline, cityTower, cityWall, paintCityGround, prepareCity } from '../art/City.js';
import { prepareForest } from '../art/Forest.js';
import { weather } from './Weather.js';
import { schoolWall } from '../art/Structure.js';
import { projectShadows } from './Projection.js';
import { lightSurfaces } from './SurfaceLight.js';
import { halo, dressScene } from './Atmosphere.js';
import { paintGround } from '../art/Terrain.js';
/**
 * Construye la parte visual del mapa a partir de los datos generados por
 * shared/mapgen.js. No tiene lógica de juego: solo dibuja.
 *
 * Capas (depth):
 *   0 suelo por bloques   1 caminos/musgo   2 decoración   3 sombras
 *   4-6 troncos, rocas, estructuras   7 objetos   10 jugadores
 *   20 arbustos (tapan al jugador)   30 copas de árboles   35 humo   40 efectos
 */
import { Settings } from '../settings.js';

export const DEPTH = {
  GROUND: 0,
  PATH: 1,
  DECOR: 2,
  SHADOW: 3,
  LOW: 4,
  STRUCT: 6,
  ITEM: 7,
  PLAYER: 10,
  BUSH: 20,
  CANOPY: 30,
  SMOKE: 35,
  FX: 40,
};

const DECOR_VARIANTS = { grass: 2, leaf: 4, flower: 3, mushroom: 2, pebble: 2, fern: 2, stump: 1, ash: 2, brick: 2, plank: 2, paper: 2, glass: 2, book: 2 };

/** Hash entero sencillo para variaciones visuales deterministas. */
function h(n) {
  let x = (n * 2654435761) >>> 0;
  x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}

export function buildWorld(scene, map) {
  const firstChild = scene.children.list.length; // para saber qué objetos crea esta función
  const reduced = Settings.get('reducedMotion');
  const village = map.theme === 'village';
  const school = map.theme === 'school';

  const forest = map.theme === 'forest' && !scene.secret67;
  const yard = !!map.yard;
  const city = map.theme === 'city';
  const grove = forest || ((yard || city) && !scene.secret67);
  if (grove) prepareForest(scene);
  if (yard) prepareSchool(scene);
  if (city) prepareCity(scene);
  const art = key => grove && scene.textures.exists('grove_' + key) ? 'grove_' + key : key;
  if (yard) paintYardGround(scene, map);
  else if (city) paintCityGround(scene, map);
  else paintGround(scene, map);

  // ---- decoración menuda
  if (map.decor) {
    const deco = scene.add.blitter(0, 0, 'decor').setDepth(DEPTH.DECOR);
    map.decor.decor.forEach((d) => {
      const frame = `${d.type}${d.v % (DECOR_VARIANTS[d.type] || 1)}`;
      const bob = deco.create(d.x - 12, d.y - 12, frame);
      if (bob && d.v % 2) bob.flipX = true;
    });
  }

  // ---- casas: suelo interior, cofre, felpudos y tejado (que se aclara al entrar)
  const roofs = []; // roofs[id de la casa] (null en el piso superior, que no tiene tejado visible)
  (map.houses || []).forEach((hs) => {
    if (hs.kind === 'shop') {
      // local de la ciudad: suelo, escalones y cubierta con rótulo
      roofs[hs.id] = cityShop(scene, hs, DEPTH);
      if (hs.chest) scene.add.image(hs.chest.x, hs.chest.y + 2, 'chest').setDepth(DEPTH.DECOR + 0.7).setTint(hs.rare ? 0xd8b8ff : 0xffffff);
      return;
    }
    if (hs.kind === 'wing') {
      // pabellón del instituto: suelo por zonas, escalones y tejado propio
      roofs[hs.id] = schoolBuilding(scene, hs, DEPTH);
      if (hs.chest) scene.add.image(hs.chest.x, hs.chest.y + 2, 'chest').setDepth(DEPTH.DECOR + 0.7).setTint(hs.rare ? 0xd8b8ff : 0xffffff);
      return;
    }
    if (hs.kind === 'upper' || hs.kind === 'floor') {
      // piso superior: un "recorte" iluminado flotando en la oscuridad
      scene.add.rectangle(hs.x + hs.w / 2, hs.y + hs.h / 2, hs.w + 60, hs.h + 60, 0x050807).setDepth(DEPTH.GROUND);
    } else {
      scene.add.image(hs.x + hs.w / 2 + 18, hs.y + hs.h / 2 + 20, 'shadow').setDisplaySize(hs.w * 1.45, hs.h * 1.55).setDepth(DEPTH.SHADOW).setAlpha(0.8);
    }
    const ruin = hs.kind === 'ruin';
    scene.add.tileSprite(hs.x + hs.w / 2, hs.y + hs.h / 2, hs.w, hs.h, hs.kind === 'floor' ? 'floor_school' : ruin ? 'floor_burnt' : art('floor')).setDepth(DEPTH.DECOR + 0.5);
    if (hs.chest) scene.add.image(hs.chest.x, hs.chest.y + 2, 'chest').setDepth(DEPTH.DECOR + 0.7).setTint(hs.rare ? 0xd8b8ff : ruin ? 0x9a8a7a : 0xffffff);
    if (ruin) {
      roofs[hs.id] = null; // casa destruida: sin techo
      return;
    }
    hs.doors.forEach((d) => {
      const vertical = d.h > d.w;
      let mx = d.x + d.w / 2;
      let my = d.y + d.h / 2;
      if (vertical) mx = d.x === hs.x ? d.x - 14 : d.x + d.w + 14;
      else my = d.y === hs.y ? d.y - 14 : d.y + d.h + 14;
      scene.add.image(mx, my, 'doormat').setRotation(vertical ? Math.PI / 2 : 0).setDepth(DEPTH.DECOR + 0.6).setAlpha(0.9);
    });
    if (hs.kind === 'upper' || hs.kind === 'floor') {
      roofs[hs.id] = null;
      return;
    }
    const roof = scene.add
      .image(hs.x + hs.w / 2, hs.y + hs.h / 2, art(`houseroof${hs.v}`))
      .setDisplaySize(hs.w + 20, hs.h + 20)
      .setDepth(DEPTH.CANOPY + 1);
    roofs[hs.id] = roof;
  });
  // Tótem del bosque (centro del círculo de piedras)
  const totems = (map.totems || []).map((t) => {
    scene.add.image(t.x, t.y, 'shadow').setDisplaySize(70, 60).setDepth(DEPTH.SHADOW);
    return scene.add.image(t.x, t.y, 'totem').setDepth(DEPTH.STRUCT);
  });
  // Campanario (supervivientes)
  const bells = (map.bells || []).map((b) => {
    scene.add.image(b.x + 4, b.y + 8, 'shadow').setDisplaySize(64, 50).setDepth(DEPTH.SHADOW);
    return scene.add.image(b.x, b.y, 'bell').setDepth(DEPTH.STRUCT);
  });
  // escaleras y decoración interior (sin colisión)
  (map.stairs || []).forEach((s) => {
    scene.add.image(s.x + s.w / 2, s.y + s.h / 2, 'stairs_' + s.dir).setDisplaySize(s.w, s.h).setDepth(DEPTH.DECOR + 0.62);
  });
  const INDOOR_DEPTH = { rug: 0.55, rug_big: 0.55, candle: 0.8, scorch: 0.52 };
  (map.indoor || []).forEach((d) => {
    let key = (yard && scene.secret67 && oddIndoor[d.type]) || d.type;
    if (city && scene.secret67 && key.startsWith('cty_')) {
      const variant = {cty_chair:'chair',cty_paper:'paper'}[key] || key+'_67';
      if (scene.textures.exists(variant)) key = variant;
    }
    const img = scene.add.image(d.x, d.y, key).setRotation(d.rot).setDepth(DEPTH.DECOR + (INDOOR_DEPTH[d.type] || 0.65));
    if (key.startsWith('sch_') || key.startsWith('cty_')) img.setScale(0.5); // instituto y ciudad pintan sus piezas al doble de resolución
    if (d.type === 'candle' || d.type === 'lamp') img.setBlendMode(Phaser.BlendModes.ADD);
    if (d.type === 'candle') img.setDepth(DEPTH.STRUCT + 0.5);
  });

  // ---- props con colisión
  const canopies = new Map(); // obstáculo -> imagen de copa
  const lights = [];
  const flames = [];
  const towers = []; // torres de la ciudad: se aclaran si el jugador queda detrás
  map.props.forEach((p, i) => {
    const rot = h(i + 1) * Math.PI * 2;
    switch (p.type) {
      case 'tree': {
        const size = p.canopy * 2;
        if (p.dead) {
          // árbol quemado: sin hojas, se ve a través
          scene.add.image(p.x + 10, p.y + 12, 'shadow').setDisplaySize(size * 0.8, size * 0.75).setDepth(DEPTH.SHADOW).setAlpha(0.5);
          scene.add.image(p.x, p.y, art('trunk')).setDisplaySize(p.r * 2.5, p.r * 2.5).setDepth(DEPTH.LOW).setRotation(rot).setTint(0x6a6058);
          const dc = scene.add.image(p.x, p.y, `deadcanopy${p.v % 2}`).setDisplaySize(size, size).setRotation(rot).setDepth(DEPTH.CANOPY + h(i + 99));
          canopies.set(map.obstacles[p.o], dc);
          break;
        }
        scene.add.image(p.x + 12, p.y + 14, 'shadow').setDisplaySize(size * 1.08, size * 1.02).setDepth(DEPTH.SHADOW).setAlpha(0.75);
        scene.add.image(p.x, p.y, art('trunk')).setDisplaySize(p.r * 2.5, p.r * 2.5).setDepth(DEPTH.LOW).setRotation(rot);
        const canopy = scene.add
          .image(p.x, p.y - 4, art(`canopy${p.v}`))
          .setDisplaySize(size, size)
          .setRotation(forest ? (h(i + 1) - .5) * .85 : rot)
          .setDepth(DEPTH.CANOPY + h(i + 99));
        canopy.baseScale = canopy.scaleX;
        canopies.set(map.obstacles[p.o], canopy);
        break;
      }
      case 'rock':
        scene.add.image(p.x + 5, p.y + 6, 'shadow').setDisplaySize(p.r * 2.8, p.r * 2.4).setDepth(DEPTH.SHADOW);
        scene.add.image(p.x, p.y, art(`rock${p.v}`)).setDisplaySize(p.r * 2.25, p.r * 2.25).setRotation(rot).setDepth(DEPTH.LOW);
        break;
      case 'cabin':
        scene.add.image(p.x + p.w / 2 + 14, p.y + p.h / 2 + 16, 'shadow').setDisplaySize(p.w * 1.5, p.h * 1.6).setDepth(DEPTH.SHADOW);
        scene.add.image(p.x + p.w / 2, p.y + p.h / 2, art(`cabin${p.v}`)).setDisplaySize(p.w + 6, p.h + 6).setDepth(DEPTH.STRUCT);
        break;
      case 'crate':
      case 'tent':
        scene.add.image(p.x + p.w / 2 + 4, p.y + p.h / 2 + 5, 'shadow').setDisplaySize(p.w * 1.5, p.h * 1.5).setDepth(DEPTH.SHADOW);
        scene.add.image(p.x + p.w / 2, p.y + p.h / 2, art(p.type)).setDisplaySize(p.w, p.h).setDepth(DEPTH.STRUCT);
        break;
      case 'log':
        scene.add.image(p.x + p.w / 2 + 3, p.y + p.h / 2 + 5, 'shadow').setDisplaySize(p.w * 1.3, p.h * 2).setDepth(DEPTH.SHADOW);
        scene.add.image(p.x + p.w / 2, p.y + p.h / 2, art('log')).setDisplaySize(p.w, p.h + 4).setDepth(DEPTH.STRUCT);
        break;
      case 'barrel':
      case 'well':
      case 'monolith':
        scene.add.image(p.x + 4, p.y + 6, 'shadow').setDisplaySize(p.r * 3, p.r * 3).setDepth(DEPTH.SHADOW);
        scene.add.image(p.x, p.y, art(p.type)).setDisplaySize(p.r * 2.4, p.r * 2.4).setRotation(p.type === 'well' ? 0 : rot).setDepth(DEPTH.STRUCT);
        break;
      case 'campfire': {
        scene.add.image(p.x, p.y, p.school && grove ? 'sch_pyre' : 'campfire').setDisplaySize(p.r * 3.3, p.r * 3.3).setDepth(DEPTH.STRUCT);
        const flame = scene.add.image(p.x, p.y, 'flame').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.FX).setScale(1.3);
        flames.push(flame);
        break;
      }
      case 'rubble':
        scene.add.image(p.x + 4, p.y + 6, 'shadow').setDisplaySize(p.r * 2.8, p.r * 2.4).setDepth(DEPTH.SHADOW);
        scene.add.image(p.x, p.y, `rubble${p.v % 3}`).setDisplaySize(p.r * 2.6, p.r * 2.6).setRotation(rot).setDepth(DEPTH.LOW);
        break;
      case 'fountain':
      case 'brazier':
        scene.add.image(p.x + 4, p.y + 6, 'shadow').setDisplaySize(p.r * 3, p.r * 3).setDepth(DEPTH.SHADOW);
        scene.add.image(p.x, p.y, art(p.type)).setDisplaySize(p.r * 2.4, p.r * 2.4).setDepth(DEPTH.STRUCT);
        if (p.type === 'brazier') flames.push(scene.add.image(p.x, p.y, 'flame').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.FX).setScale(0.9));
        break;
      case 'swall':
        // paredes del instituto (los bloques macizos se ven como techo oscuro)
        schoolWall(scene, p, DEPTH.STRUCT);
        break;
      case 'locker': {
        const rotBy = { down: 0, up: Math.PI, right: -Math.PI / 2, left: Math.PI / 2 }[p.dir] || 0;
        const vertical = p.h > p.w;
        scene.add
          .image(p.x + p.w / 2, p.y + p.h / 2, grove ? (city ? 'cty_locker' : 'sch_locker') + ((p.x + p.y) % 3 === 0 ? 1 : 0) : 'locker')
          .setDisplaySize(vertical ? p.h : p.w, vertical ? p.w : p.h)
          .setRotation(rotBy)
          .setDepth(DEPTH.STRUCT + 0.2);
        break;
      }
      case 'sch':
        yardProp(scene, p, DEPTH.STRUCT);
        break;
      case 'tower':
        towers.push(cityTower(scene, p, DEPTH));
        break;
      case 'cty': {
        const flame = cityProp(scene, p, DEPTH, map.lights);
        if (flame) flames.push(flame);
        break;
      }
      case 'desk':
      case 'tdesk':
        scene.add.image(p.x + p.w / 2 + 3, p.y + p.h / 2 + 4, 'shadow').setDisplaySize(p.w * 1.3, p.h * 1.6).setDepth(DEPTH.SHADOW).setAlpha(0.5);
        scene.add.image(p.x + p.w / 2, p.y + p.h / 2, p.type === 'desk' ? `desk${p.v || 0}` : 'tdesk').setDisplaySize(p.w, p.h).setDepth(DEPTH.STRUCT);
        break;
      case 'hollowlog':
      case 'arcon':
      case 'barricade':
        scene.add.image(p.x + p.w / 2 + 4, p.y + p.h / 2 + 5, 'shadow').setDisplaySize(p.w * 1.3, p.h * 2).setDepth(DEPTH.SHADOW).setAlpha(0.6);
      {
        // la barricada vertical es la horizontal girada 90°
        const vertical = p.h > p.w;
        scene.add
          .image(p.x + p.w / 2, p.y + p.h / 2, art(p.type))
          .setDisplaySize(vertical ? p.h : p.w, vertical ? p.w : p.h)
          .setRotation(vertical ? Math.PI / 2 : 0)
          .setDepth(DEPTH.STRUCT);
        break;
      }
      case 'haystack':
        scene.add.image(p.x + 5, p.y + 7, 'shadow').setDisplaySize(p.r * 3, p.r * 2.6).setDepth(DEPTH.SHADOW);
        scene.add.image(p.x, p.y, 'haystack').setDisplaySize(p.r * 2.4, p.r * 2.4).setRotation(rot).setDepth(DEPTH.STRUCT);
        break;
      case 'stall':
        scene.add.image(p.x + p.w / 2 + 5, p.y + p.h / 2 + 6, 'shadow').setDisplaySize(p.w * 1.4, p.h * 1.6).setDepth(DEPTH.SHADOW).setAlpha(0.6);
        scene.add.image(p.x + p.w / 2, p.y + p.h / 2, `stall${p.v || 0}`).setDisplaySize(p.w, p.h).setDepth(DEPTH.STRUCT);
        break;
      case 'cart':
      case 'fence':
        scene.add.image(p.x + p.w / 2 + 4, p.y + p.h / 2 + 5, 'shadow').setDisplaySize(p.w * 1.3, p.h * 2.2).setDepth(DEPTH.SHADOW).setAlpha(0.6);
        scene.add.image(p.x + p.w / 2, p.y + p.h / 2, art(p.type)).setDisplaySize(p.w, p.h).setFlipX(!!p.v).setDepth(DEPTH.STRUCT);
        break;
      case 'burning':
        // ruina que sigue ardiendo (sin colisión)
        scene.add.image(p.x, p.y, 'scorch').setScale(1.1).setDepth(DEPTH.DECOR + 0.8);
        flames.push(scene.add.image(p.x, p.y, 'flame').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.FX).setScale(1.6));
        break;
      case 'furn':
        scene.add.image(p.x + p.w / 2, p.y + p.h / 2, `furn_${p.sub}`).setDisplaySize(p.w, p.h).setFlipX(!!p.flip).setDepth(DEPTH.STRUCT);
        break;
      case 'hwall': {
        if (p.style === 'brick' || p.style === 'inner') {
          yardWall(scene, p, DEPTH.STRUCT);
          break;
        }
        if (p.style === 'city') {
          cityWall(scene, p, DEPTH.STRUCT);
          break;
        }
        // paredes de troncos de las casas
        const vertical = p.h > p.w;
        const ts = scene.add.tileSprite(p.x + p.w / 2, p.y + p.h / 2, vertical ? p.h : p.w, 16, p.style === 'ruin' ? 'brickwall' : art('logwall')).setDepth(DEPTH.STRUCT);
        if (vertical) ts.setRotation(Math.PI / 2);
        break;
      }
      case 'wall': {
        const vertical = p.h > p.w;
        const len = vertical ? p.h : p.w;
        const ts = scene.add.tileSprite(p.x + p.w / 2, p.y + p.h / 2, len, 20, 'wall').setDepth(DEPTH.STRUCT);
        if (vertical) ts.setRotation(Math.PI / 2);
        scene.add
          .image(p.x + p.w / 2 + 4, p.y + p.h / 2 + 6, 'shadow')
          .setDisplaySize(p.w * 1.3 + 10, p.h * 1.3 + 10)
          .setDepth(DEPTH.SHADOW)
          .setAlpha(0.6);
        break;
      }
      default:
        break;
    }
  });

  // luces del mapa (hogueras, faroles, piedras rúnicas)
  map.lights.forEach((l) => {
    const glow = halo(scene, l);
    lights.push({ x: l.x, y: l.y, r: l.r, kind: l.kind, glow });
  });

  // ---- arbustos (sin colisión: tapan a quien se esconde dentro)
  const bushes = map.bushes.map((b, i) =>
    scene.add
      .image(b.x, b.y, art(`bush${b.v}`))
      .setDisplaySize(b.r * 2.6, b.r * 2.6)
      .setRotation(h(i + 555) * Math.PI * 2)
      .setDepth(DEPTH.BUSH)
      .setTint(village ? 0xe7a571 : 0xffffff) // en el pueblo: matorrales secos
      .setData('r', b.r)
  );

  // ---- árboles del borde (marco visual, sin colisión); en la ciudad, más azoteas
  if (city) citySkyline(scene, map, DEPTH.CANOPY - 0.5);
  else if (map.decor) {
    map.decor.border.forEach((b, i) => {
      scene.add
        .image(b.x, b.y, village ? `deadcanopy${b.v % 2}` : art(`canopy${b.v}`))
        .setDisplaySize(b.c * 2.4, b.c * 2.4)
        .setRotation(h(i + 3) * 6.28)
        .setDepth(DEPTH.CANOPY);
    });
  }
  // oscurecer lo que queda fuera del mapa
  const pad = 600;
  const outside = scene.add.graphics().setDepth(DEPTH.CANOPY - 1);
  outside.fillStyle(0x050907, 1);
  outside.fillRect(-pad, -pad, map.width + pad * 2, pad);
  outside.fillRect(-pad, map.height, map.width + pad * 2, 240); // no tapar el piso superior (más abajo)
  outside.fillRect(-pad, 0, pad, map.height);
  outside.fillRect(map.width, 0, pad, map.height);

  // ---- luciérnagas
  const fireflies = [];
  const dusty = school && !map.yard; // en el instituto del bosque vuelven las luciérnagas
  const embers = village || city; // pueblo y ciudad: brasas que suben en vez de luciérnagas
  if (map.decor && !reduced) {
    map.decor.fireflies.forEach((f, i) => {
      const s = scene.add
        .image(f.x, f.y, dusty ? 'spark' : embers ? 'cinder' : 'mote')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(dusty ? 0xbfc8d0 : embers ? (i % 3 ? 0xff8a3a : 0xffc070) : i % 3 ? 0xd8ff8a : 0x9affe0)
        .setScale(dusty ? 0.3 : embers ? 0.76 : 0.89)
        .setDepth(DEPTH.FX)
        .setAlpha(0);
      if (dusty) {
        // instituto de HUNTED 67: motas de polvo que flotan despacio
        scene.tweens.add({
          targets: s,
          x: f.x + (h(i) - 0.5) * 50,
          y: f.y + (h(i + 1) - 0.5) * 50,
          alpha: { from: 0, to: 0.5 },
          duration: 4000 + h(i + 2) * 3000,
          yoyo: true,
          repeat: -1,
          delay: h(i + 3) * 3000,
          ease: 'Sine.easeInOut',
        });
      } else if (embers) {
        // pueblo y ciudad: brasas que suben y se apagan (en vez de luciérnagas)
        scene.tweens.add({
          targets: s,
          x: f.x + (h(i) - 0.5) * 60,
          y: f.y - 90 - h(i + 1) * 60,
          alpha: { from: 0.9, to: 0 },
          duration: 2600 + h(i + 2) * 2000,
          repeat: -1,
          delay: h(i + 3) * 3000,
          ease: 'Sine.easeOut',
        });
      } else {
        scene.tweens.add({
          targets: s,
          x: f.x + (h(i) - 0.5) * 120,
          y: f.y + (h(i + 1) - 0.5) * 120,
          alpha: { from: 0, to: 0.9 },
          duration: 2200 + h(i + 2) * 2600,
          yoyo: true,
          repeat: -1,
          delay: h(i + 3) * 3000,
          ease: 'Sine.easeInOut',
        });
      }
      fireflies.push(s);
    });
  }

  // Índice espacial simple para los arbustos (para el efecto de transparencia)
  const bushGrid = new Map();
  bushes.forEach((b) => {
    const key = `${Math.floor(b.x / 128)},${Math.floor(b.y / 128)}`;
    if (!bushGrid.has(key)) bushGrid.set(key, []);
    bushGrid.get(key).push(b);
  });
  function bushesNear(x, y) {
    const out = [];
    const cx = Math.floor(x / 128);
    const cy = Math.floor(y / 128);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const arr = bushGrid.get(`${cx + dx},${cy + dy}`);
      if (arr) out.push(...arr);
    }
    return out;
  }

  const scenery = scene.children.list.slice(firstChild);
  const cull = createCuller(scenery);
  projectShadows(scene, scenery, lights);
  dressScene(scene, map, lights, flames);
  weather(scene, map, flames, lights);
  lightSurfaces(scene);
  return { canopies, bushes, bushesNear, lights, flames, fireflies, roofs, totems, bells, cull, towers };
}

/**
 * Recorte por zonas: los objetos fijos del mapa se agrupan en celdas de 256 px
 * y solo se dejan visibles los de las celdas cercanas a la cámara. Phaser no
 * tiene que preparar miles de objetos que están fuera de la pantalla.
 * (El suelo y las manchas usan Tilemap/Blitter, que ya son baratos.)
 */
function createCuller(objects) {
  const CELL = 256;
  const cells = new Map();
  objects.forEach((o) => {
    if (o.type === 'TilemapLayer' || o.type === 'Blitter' || o.type === 'Graphics' || !o.getBounds) return;
    const b = o.getBounds();
    // los objetos enormes (fondos de los pisos de arriba) se quedan siempre visibles
    if (b.width > 1200 || b.height > 1200) return;
    const x0 = Math.floor(b.x / CELL);
    const x1 = Math.floor((b.x + b.width) / CELL);
    const y0 = Math.floor(b.y / CELL);
    const y1 = Math.floor((b.y + b.height) / CELL);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const k = cx + ',' + cy;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(o);
      }
    }
    o.setVisible(false);
  });
  let shown = new Set();
  let previousBounds = null;
  return function cull(cam, margin = 220) {
    const v = cam.worldView;
    const x0 = Math.floor((v.x - margin) / CELL);
    const x1 = Math.floor((v.right + margin) / CELL);
    const y0 = Math.floor((v.y - margin) / CELL);
    const y1 = Math.floor((v.bottom + margin) / CELL);
    // Sin cambio de celdas, el conjunto visible es idéntico.
    if (previousBounds && previousBounds[0] === x0 && previousBounds[1] === x1 && previousBounds[2] === y0 && previousBounds[3] === y1) return shown.size;
    previousBounds = [x0, x1, y0, y1];
    const now = new Set();
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const list = cells.get(cx + ',' + cy);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) now.add(list[i]);
      }
    }
    for (const o of shown) if (!now.has(o)) o.setVisible(false);
    for (const o of now) if (!shown.has(o)) o.setVisible(true);
    shown = now;
    return now.size;
  };
}
