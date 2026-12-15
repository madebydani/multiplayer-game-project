// Genera docs/presentacion/HUNTED_presentacion.pptx
// Uso: NODE_PATH=<carpeta con node_modules de pptxgenjs, react-icons, sharp> node docs/presentacion/build.js
// Para actualizar la presentación basta con editar el contenido de este archivo y volver a ejecutarlo.
const path = require('path');
const React = require('react');
const RDS = require('react-dom/server');
const sharp = require('sharp');
const PptxGenJS = require('pptxgenjs');
const fa = require('react-icons/fa');

const ROOT = path.join(__dirname, '..', '..');
const IMG = (...p) => path.join(ROOT, 'docs', 'comparativa', ...p);
const OTHER = (f) => path.join(__dirname, 'img', f);
const OUT = process.env.OUT || path.join(__dirname, 'HUNTED_presentacion.pptx');

// ---- Paleta de HUNTED: noche del bosque, crema, rojo de la portada y ámbar de las hogueras
const INK = '0A1725', PANEL = '16293B', CREAM = 'FFF6DB', SAND = 'F3E2B5', MUTED = '9FB2BF';
const RED = 'E35839', TEAL = '2A8C9A', AMBER = 'FFAC50';
const THEME = {
  name: 'HUNTED', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: INK, lt1: CREAM, dk2: PANEL, lt2: SAND, accent1: RED, accent2: AMBER, accent3: TEAL, accent4: '68A77D', accent5: '5FA7C2', accent6: '93AD59', hlink: AMBER, folHlink: MUTED },
};

async function icon(name, color = CREAM) {
  const svg = RDS.renderToStaticMarkup(React.createElement(fa[name], { color: '#' + color, size: 256 }));
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return 'image/png;base64,' + png.toString('base64');
}

// Latencia del servidor (ms). Rellenar con las medidas reales para que salgan en la diapositiva del hosting:
//   cifras medidas por los autores (null = la diapositiva solo dice «alta» y «baja», sin cifras)
// FULL=1 genera la versión con las diapositivas de «Llista de la compra»; sin ella, solo HUNTED.
const FULL = !!process.env.FULL;
const LAT = { before: 250, after: 35 };

(async () => {
  // Recortes de las capturas (se regeneran en cada ejecución)
  await sharp(OTHER('mergo.png')).extract({ left: 160, top: 0, width: 960, height: 720 }).toFile(OTHER('mergo-4x3.png'));
  await sharp(OTHER('ciudad.jpg')).extract({ left: 0, top: 75, width: 800, height: 450 }).toFile(OTHER('ciudad-16x9.png'));

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 in
  pres.title = 'HUNTED: cómo está hecho';
  pres.author = 'Daniel Chorro y Manel Molinera';
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

  pres.defineSlideMaster({
    title: 'PORTADA',
    background: { color: INK },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 1.8, w: 6.2, h: 2.0, fontFace: 'Cambria', fontSize: 54, bold: true, color: CREAM, margin: 0, valign: 'top' }, text: '' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 4.0, w: 5.9, h: 1.5, fontFace: 'Calibri', fontSize: 22, color: SAND, margin: 0, valign: 'top' }, text: '' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'CONTENIDO',
    background: { color: INK },
    slideNumber: { x: 12.2, y: 6.98, w: 0.6, h: 0.3, color: MUTED, fontSize: 11, align: 'right' },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 12.1, h: 0.95, fontFace: 'Cambria', fontSize: 34, bold: true, color: CREAM, margin: 0, valign: 'middle' }, text: '' } },
      { text: { text: 'HUNTED · Proyecto de 2.º DAM', options: { x: 0.6, y: 6.98, w: 6, h: 0.3, fontFace: 'Calibri', fontSize: 11, color: MUTED, margin: 0 } } },
    ],
  });

  pres.defineSlideMaster({
    title: 'CONTENIDO_APP', // igual que CONTENIDO pero sin el pie «HUNTED» (diapositivas de la app)
    background: { color: INK },
    slideNumber: { x: 12.2, y: 6.98, w: 0.6, h: 0.3, color: MUTED, fontSize: 11, align: 'right' },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 12.1, h: 0.95, fontFace: 'Cambria', fontSize: 34, bold: true, color: CREAM, margin: 0, valign: 'middle' }, text: '' } },
    ],
  });

  const card = (s, x, y, w, h, name) =>
    s.addShape(pres.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.12, fill: { color: PANEL }, line: { color: PANEL, width: 0 }, objectName: name || 'Tarjeta' });
  const badge = async (s, ic, x, y, d = 0.7, bg = RED) => {
    s.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: bg }, line: { color: bg, width: 0 }, objectName: 'Círculo de icono' });
    const p = d * 0.22;
    s.addImage({ data: await icon(ic), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: ic.replace(/^Fa/, '') });
  };
  const txt = (s, t, o) => s.addText(t, Object.assign({ isTextBox: true, fontFace: 'Calibri', color: CREAM, margin: 0, valign: 'top' }, o));
  const content = (title, section, master = 'CONTENIDO') => {
    const s = pres.addSlide({ masterName: master, sectionTitle: section });
    s.addText(title, { placeholder: 'title' });
    return s;
  };

  const arrow = (s, x, y, w, h, color = AMBER) =>
    s.addShape(pres.ShapeType.line, { x, y, w, h, line: { color, width: 3, endArrowType: 'triangle' }, objectName: 'Flecha' });
  const demo = async (title, items, note, section, footer = true, master = 'CONTENIDO') => {
    const d = content(title, section, master);
    for (let i = 0; i < items.length; i++) {
      const [ic, h, t, bg] = items[i];
      const x = 0.6 + i * 3.07;
      card(d, x, 1.7, 2.9, 3.9, 'Demo ' + (i + 1));
      await badge(d, ic, x + 0.25, 2.0, 0.8, bg);
      txt(d, String(i + 1), { x: x + 2.0, y: 2.0, w: 0.65, h: 0.8, fontSize: 40, bold: true, color: MUTED, fontFace: 'Cambria', align: 'right', valign: 'middle' });
      txt(d, h, { x: x + 0.25, y: 3.1, w: 2.4, h: 0.8, fontSize: 20, bold: true });
      txt(d, t, { x: x + 0.25, y: 3.95, w: 2.45, h: 1.5, fontSize: 14, color: SAND });
    }
    if (footer) txt(d, 'Mientras se juega, fijaos en lo que se acaba de explicar.', { x: 0.6, y: 5.95, w: 12.13, h: 0.6, fontSize: 18, italic: true, color: AMBER, align: 'center' });
    d.addNotes(note);
    return d;
  };

  // Tiempo total del PowerPoint: unos 5 min 50 s con la app (FULL=1) y unos 4 min 45 s solo con HUNTED (el resto de los 15 minutos es para los vídeos, los menús en directo y la voz de los autores).

  let s;
  const cover = (section, title, line1, line2) => {
    const c = pres.addSlide({ masterName: 'PORTADA', sectionTitle: section });
    c.addText(title, { placeholder: 'title' });
    c.addText([{ text: line1, options: { breakLine: true, bold: true, color: CREAM } }, { text: line2, options: { color: SAND, fontSize: 18 } }], { placeholder: 'body' });
    return c;
  };
  if (FULL) {
  // ============ 1. Portada ============
  pres.addSection({ title: 'Presentación' });
  s = pres.addSlide({ masterName: 'PORTADA', sectionTitle: 'Presentación' });
  s.addText('Cómo se hizo', { placeholder: 'title' });
  s.addText([
    { text: 'Dos proyectos de 2.º DAM', options: { breakLine: true, bold: true, color: CREAM } },
    { text: 'Daniel Chorro · Manel Molinera', options: { color: SAND, fontSize: 18 } },
  ], { placeholder: 'body' });
  const agenda = [['FaMobileAlt', '1', 'Llista de la compra', 'App Android', RED], ['FaGamepad', '2', 'HUNTED', 'Videojuego multijugador', TEAL]];
  for (let i = 0; i < agenda.length; i++) {
    const [ic, n, name, sub, bg] = agenda[i];
    const y = 1.9 + i * 1.95;
    card(s, 7.25, y, 5.5, 1.65, 'Proyecto ' + n);
    await badge(s, ic, 7.55, y + 0.4, 0.85, bg);
    txt(s, name, { x: 8.65, y: y + 0.3, w: 3.9, h: 0.6, fontSize: 24, bold: true, fontFace: 'Cambria', valign: 'middle' });
    txt(s, sub, { x: 8.65, y: y + 0.95, w: 3.9, h: 0.4, fontSize: 16, color: SAND });
  }
  s.addNotes('[0:20] Contamos cómo están hechos los dos proyectos, qué decisiones tomamos y qué problemas tuvimos. Primero la app de Manel (con vídeo) y después HUNTED: los menús los enseñamos en directo y la jugabilidad, en vídeo.');

  // ============ Llista de la compra (sin el pie «HUNTED») ============
  pres.addSection({ title: 'La app' });
  s = cover('La app', 'Llista de la compra', 'App Android para compartir la compra', 'Kotlin · Jetpack Compose · Firebase');
  { const d = require('image-size').imageSize(require('fs').readFileSync(OTHER('cerca-productes.png'))); const h = 5.2; s.addImage({ path: OTHER('cerca-productes.png'), x: 8.9, y: 1.1, w: h * d.width / d.height, h, altText: 'Búsqueda de productos en la app' }); }
  s.addNotes('[0:10] Portada de la app de Manel.');

  s = content('Llista de la compra: cómo está hecha', 'La app', 'CONTENIDO_APP');
  const layers = [
    ['FaMobileAlt', 'La pantalla', 'App Android con Kotlin y Jetpack Compose', RED],
    ['FaGoogle', 'El acceso', 'Inicio de sesión con Google (Firebase Authentication)', TEAL],
    ['FaCloud', 'Los datos', 'Listas guardadas y sincronizadas en Cloud Firestore', RED],
  ];
  for (let i = 0; i < layers.length; i++) {
    const [ic, h, d, bg] = layers[i];
    const y = 1.55 + i * 1.6;
    card(s, 0.6, y, 7.4, 1.35, h);
    await badge(s, ic, 0.85, y + 0.33, 0.7, bg);
    txt(s, h, { x: 1.8, y: y + 0.18, w: 6.0, h: 0.45, fontSize: 20, bold: true });
    txt(s, d, { x: 1.8, y: y + 0.7, w: 6.0, h: 0.5, fontSize: 15, color: SAND });
    if (i < layers.length - 1) arrow(s, 4.3, y + 1.37, 0, 0.22);
  }
  card(s, 8.4, 1.55, 4.33, 2.35, 'Open Food Facts');
  await badge(s, 'FaSearch', 8.65, 1.8, 0.7, TEAL);
  txt(s, 'El buscador', { x: 9.5, y: 1.85, w: 3.1, h: 0.6, fontSize: 20, bold: true, valign: 'middle' });
  txt(s, 'Consulta Open Food Facts, un catálogo público, y añade el producto con un toque.', { x: 8.65, y: 2.65, w: 3.85, h: 1.2, fontSize: 15, color: SAND });
  card(s, 8.4, 4.15, 4.33, 2.5, 'Decisiones');
  await badge(s, 'FaUsers', 8.65, 4.4, 0.7, RED);
  txt(s, 'Compartir', { x: 9.5, y: 4.45, w: 3.1, h: 0.6, fontSize: 20, bold: true, valign: 'middle' });
  txt(s, 'Una lista se comparte por correo y los cambios llegan al instante, sin servidor propio.', { x: 8.65, y: 5.25, w: 3.85, h: 1.3, fontSize: 15, color: SAND });
  s.addNotes('[0:30] Proyecto de Manel. De arriba abajo: la interfaz moderna con Compose, el acceso con Google y los datos en Firestore. Al usar Firebase no hace falta montar un servidor propio. Funciona en Android 7.0 o posterior. Repositorio: github.com/manelmolimanso-bit/Llista-de-la-compra');

  await demo('Vídeo de la app: Llista de la compra', [
    ['FaGoogle', 'Entrar', 'Iniciar sesión con Google.', RED],
    ['FaListUl', 'Crear lista', 'Crear una lista y añadir productos a mano.', TEAL],
    ['FaSearch', 'Buscar', 'Buscar un alimento y añadirlo con un toque.', RED],
    ['FaEyeSlash', 'Ocultar comprados', 'Centrarse solo en lo pendiente.', TEAL],
  ], '[0:05 en diapositivas + vídeo] Poner el vídeo de la app: acceso, lista compartida, buscador y ocultar comprados.', 'La app', false, 'CONTENIDO_APP');

  }

  // ============ HUNTED ============
  pres.addSection({ title: 'HUNTED' });
  s = cover('HUNTED', 'HUNTED', 'Videojuego multijugador de persecución', FULL ? 'JavaScript · Node.js · Phaser' : 'Daniel Chorro · Manel Molinera · 2.º DAM');
  s.addImage({ path: IMG('actual', 'menu.png'), x: 7.25, y: 1.9, w: 5.5, h: 3.094, altText: 'Menú principal de HUNTED con el monstruo de cornamenta' });
  s.addNotes('[0:10] Portada del juego. «Si te atrapan, cambias de bando.»');

  // ---- De la idea al juego (evolución)
  s = content('De la idea al juego', 'HUNTED');
  s.addImage({ path: IMG('v1', 'partida-2.png'), x: 0.6, y: 1.45, w: 5.33, h: 3.0, altText: 'Partida en la primera versión' });
  s.addImage({ path: IMG('actual', 'bosque-altar.png'), x: 7.4, y: 1.45, w: 5.33, h: 3.0, altText: 'Partida actual en el bosque' });
  for (const [t, x, c] of [['V1 · 4 de diciembre', 0.6, MUTED], ['Hoy', 7.4, AMBER]]) {
    s.addShape(pres.ShapeType.roundRect, { x: x + 0.15, y: 1.6, w: 2.5, h: 0.4, rectRadius: 0.08, fill: { color: INK, transparency: 20 }, line: { color: c, width: 1 }, objectName: 'Etiqueta ' + t });
    txt(s, t, { x: x + 0.15, y: 1.6, w: 2.5, h: 0.4, fontSize: 14, bold: true, color: c, align: 'center', valign: 'middle' });
  }
  await badge(s, 'FaArrowRight', 6.1, 2.65, 0.7, RED);
  const miles = [
    ['V1', 'Juego completo: salas, infección y bots'],
    ['V2–V6', 'Equilibrio y mejores bots'],
    ['V7–V10', 'Personajes ilustrados y salto gráfico'],
    ['V11', 'Identidad propia: terror folclórico'],
    ['Hoy', 'Ritual, tres mapas, Mergo y Crónicas'],
  ];
  s.addShape(pres.ShapeType.line, { x: 1.8, y: 5.4, w: 9.7, h: 0, line: { color: MUTED, width: 3 }, objectName: 'Línea del tiempo' });
  miles.forEach(([v, d], i) => {
    const cx = 0.6 + 2.426 * (i + 0.5);
    txt(s, v, { x: cx - 1.1, y: 4.8, w: 2.2, h: 0.45, fontSize: 20, bold: true, color: i === 4 ? AMBER : CREAM, fontFace: 'Cambria', align: 'center', valign: 'middle' });
    s.addShape(pres.ShapeType.ellipse, { x: cx - 0.17, y: 5.23, w: 0.34, h: 0.34, fill: { color: i === 4 ? AMBER : RED }, line: { color: INK, width: 3 }, objectName: 'Hito ' + v });
    txt(s, d, { x: cx - 1.1, y: 5.75, w: 2.2, h: 0.9, fontSize: 14, color: SAND, align: 'center' });
  });
  s.addNotes('[0:30] En diez días, de un juego completo pero de aspecto genérico (V1, 4 de diciembre) a un juego con identidad propia. Las reglas se estabilizaron pronto; después fue pulir, equilibrar y darle un estilo propio.');

  // ---- Funcionalidades principales
  s = content('Qué es HUNTED', 'HUNTED');
  const maps = [['bosque-entrega.png', 'Bosque oscuro', 'actual'], ['instituto-aulario.png', 'Instituto abandonado', 'actual'], ['ciudad-16x9.png', 'Ciudad derrumbada', 'img']];
  maps.forEach(([f, name, where], i) => {
    const x = 0.6 + i * 4.14;
    s.addImage({ path: where === 'img' ? OTHER(f) : IMG('actual', f), x, y: 1.45, w: 3.85, h: 2.166, altText: name });
    txt(s, name, { x, y: 3.7, w: 3.85, h: 0.4, fontSize: 17, bold: true, align: 'center', color: AMBER });
  });
  const feats = [
    ['FaUsers', '2–6 jugadores', 'Salas online; los huecos los rellenan bots.', RED],
    ['FaSkull', 'Si te atrapan, cambias de bando', 'Cada captura suma un monstruo a la cacería.', TEAL],
    ['FaFire', 'El Ritual', 'Para ganar, el equipo debe cumplir un objetivo.', RED],
    ['FaMagic', 'Objetos y habilidades', 'Distintos para supervivientes y monstruos.', TEAL],
  ];
  for (let i = 0; i < feats.length; i++) {
    const [ic, h, d, bg] = feats[i];
    const x = 0.6 + i * 3.07;
    card(s, x, 4.35, 2.9, 2.3, h);
    await badge(s, ic, x + 0.25, 4.55, 0.65, bg);
    txt(s, h, { x: x + 1.05, y: 4.5, w: 1.75, h: 0.8, fontSize: 15, bold: true, valign: 'middle' });
    txt(s, d, { x: x + 0.25, y: 5.45, w: 2.45, h: 1.1, fontSize: 14, color: SAND });
  }
  s.addNotes('[0:35] Un pilla-pilla con infección y terror folclórico: los supervivientes huyen, completan el Ritual y, si los atrapan, se pasan al bando de los monstruos. Tres mapas distintos: bosque, instituto y ciudad. Los detalles se ven en el vídeo.');

  // ---- Personajes
  s = content('Diseño de personajes', 'HUNTED');
  { const w = 10.6, h = w * 700 / 1600; s.addImage({ path: OTHER('personajes.png'), x: (13.333 - w) / 2, y: 1.45, w, h, altText: 'Los seis supervivientes del bosque y Mergo, el monstruo' }); }
  txt(s, 'Dibujados por código: cada personaje tiene su oficio, su color y su forma de moverse.', { x: 0.6, y: 6.2, w: 12.13, h: 0.55, fontSize: 19, italic: true, color: AMBER, align: 'center', valign: 'middle' });
  s.addNotes('[0:25] 18 supervivientes (seis por mapa, cada uno con su oficio: guía, rescate, paramédica, bombero…) y Mergo, el monstruo. Se pintan con código al abrir el juego, así que no hay imágenes de bancos de recursos ni problemas de licencias. Cada uno se reconoce por su color y su sombrero. Siguen una paleta común: tinta oscura, colores vivos para los supervivientes y rojo para el monstruo.');

  // ---- Mergo
  s = content('Mergo, el combate secreto', 'HUNTED');
  s.addImage({ path: OTHER('mergo-4x3.png'), x: 0.6, y: 1.5, w: 6.0, h: 4.5, altText: 'Combate contra Mergo' });
  const mer = [
    ['FaSkull', 'Un combate de jefe aparte', 'Distinto del juego principal, con su propia música y mecánicas.', RED],
    ['FaBullseye', 'Fases y ataques avisados', 'Cada ataque se anuncia antes de golpear: se gana esquivando.', TEAL],
    ['FaUserFriends', 'Solo o con amigos', 'Hasta cuatro jugadores en cooperativo.', RED],
    ['FaLayerGroup', 'Tres dificultades', 'Normal, Difícil y Hardcore, que se desbloquean jugando.', TEAL],
  ];
  for (let i = 0; i < mer.length; i++) {
    const [ic, h, d, bg] = mer[i];
    const y = 1.5 + i * 1.13;
    card(s, 7.0, y, 5.73, 1.0, h);
    await badge(s, ic, 7.2, y + 0.2, 0.6, bg);
    txt(s, h, { x: 8.0, y: y + 0.08, w: 4.6, h: 0.4, fontSize: 17, bold: true });
    txt(s, d, { x: 8.0, y: y + 0.5, w: 4.6, h: 0.45, fontSize: 13, color: SAND });
  }
  s.addNotes('[0:30] Un secreto del juego. Es un combate de jefe con otro estilo: se juega con el teclado y el ratón, esquivando ataques que siempre se avisan antes. Tiene varias fases y tres dificultades, y se puede jugar solo o hasta cuatro personas en cooperativo. No explicar cómo se desbloquea ni lo que pasa al final: que se descubra.');

  // ---- Los menús (foto de cada uno; después se enseñan en directo en la página)
  s = content('Los menús del juego', 'HUNTED');
  const menus = [
    ['menu-principal.jpg', 'Menú principal'], ['menu-sala.jpg', 'Sala de espera'], ['menu-ayuda.jpg', 'Cómo jugar'],
    ['menu-historia.jpg', 'Historia del monstruo'], ['menu-cronicas.jpg', 'Crónicas del superviviente'], ['menu-ajustes.jpg', 'Ajustes'],
  ];
  menus.forEach(([f, name], i) => {
    const x = 0.6 + (i % 3) * 4.14, y = i < 3 ? 1.4 : 4.05;
    s.addImage({ path: OTHER(f), x, y, w: 3.85, h: 2.166, altText: name });
    txt(s, name, { x, y: y + 2.21, w: 3.85, h: 0.38, fontSize: 16, bold: true, align: 'center', color: AMBER });
  });
  s.addNotes('[0:15] Los seis menús del juego. Después de esta diapositiva abrimos la página del juego (hunted-game.onrender.com) y los enseñamos en directo, con sus animaciones. Conviene abrir la página unos minutos antes: si lleva 15 minutos sin visitas, el servidor tarda unos segundos en despertar.');

  // ---- Vídeo de jugabilidad
  s = pres.addSlide({ masterName: 'CONTENIDO', sectionTitle: 'HUNTED' });
  s.addText('La jugabilidad, en vídeo', { placeholder: 'title' });
  s.addShape(pres.ShapeType.ellipse, { x: 5.67, y: 2.35, w: 2.0, h: 2.0, fill: { color: RED }, line: { color: CREAM, width: 4 }, objectName: 'Botón de reproducir' });
  s.addImage({ data: await icon('FaPlay'), x: 6.3, y: 2.95, w: 0.75, h: 0.85, altText: 'Reproducir' });
  txt(s, 'A continuación, el vídeo de la jugabilidad', { x: 0.6, y: 4.85, w: 12.13, h: 0.8, fontSize: 30, bold: true, fontFace: 'Cambria', align: 'center', valign: 'middle' });
  s.addNotes('[0:05 en diapositivas + vídeo] Reproducir el vídeo de la jugabilidad preparado antes. Después, volver a la presentación.');

  // ---- Cómo está hecho
  pres.addSection({ title: 'Cómo se hizo' });
  s = content('Tres carpetas, una idea', 'Cómo se hizo');
  const arch = [
    ['FaGamepad', 'client/', 'Lo que ves', [['Phaser 3', 'motor gráfico: mundo, cámara y animaciones'], ['Canvas 2D', 'dibuja los personajes y el arte con código'], ['HTML + CSS', 'menús y marcador']], RED, false],
    ['FaCodeBranch', 'shared/', 'Las reglas comunes', [['JavaScript', 'el mismo lenguaje en cliente y servidor'], ['Constantes', 'velocidades, tiempos y equilibrio'], ['Generador de mapas', 'un mapa a partir de una semilla']], AMBER, true],
    ['FaServer', 'server/', 'Quien decide', [['Node.js + Express', 'el servidor'], ['Socket.IO', 'comunicación en tiempo real'], ['SQLite', 'guarda las estadísticas']], TEAL, false],
  ];
  for (let i = 0; i < arch.length; i++) {
    const [ic, folder, sub, items, bg, mid] = arch[i];
    const x = 0.6 + i * 4.17;
    s.addShape(pres.ShapeType.roundRect, { x, y: 1.5, w: 3.8, h: 4.0, rectRadius: 0.12, fill: { color: PANEL }, line: { color: mid ? AMBER : PANEL, width: mid ? 3 : 0 }, objectName: 'Carpeta ' + folder });
    await badge(s, ic, x + 0.3, 1.75, 0.8, bg);
    txt(s, folder, { x: x + 1.3, y: 1.75, w: 2.3, h: 0.45, fontSize: 24, bold: true, fontFace: 'Consolas' });
    txt(s, sub, { x: x + 1.3, y: 2.25, w: 2.3, h: 0.4, fontSize: 15, color: SAND });
    const runs = [];
    items.forEach(([tech, role], k) => {
      runs.push({ text: tech, options: { bold: true, color: AMBER, bullet: true } });
      runs.push({ text: ' · ' + role, options: { color: CREAM, breakLine: k < items.length - 1 } });
    });
    txt(s, runs, { x: x + 0.3, y: 3.0, w: 3.3, h: 2.35, fontSize: 15, paraSpaceAfter: 10 });
  }
  txt(s, 'Las reglas viven en un único sitio: cliente y servidor no pueden contradecirse.', { x: 0.6, y: 5.85, w: 12.13, h: 0.7, fontSize: 19, italic: true, color: AMBER, align: 'center', valign: 'middle' });
  s.addNotes('[0:35] Cómo está organizado: client (lo que ves), shared (reglas y generador de mapas que se ejecutan igual en navegador y servidor) y server (quien decide). Un solo lenguaje, JavaScript, para todo. Phaser es el motor gráfico (dibuja el mundo, la cámara y las animaciones); Canvas 2D es lo que usamos para pintar los personajes y el arte con código, sin licencias; Node.js con Express es el servidor, Socket.IO lleva los mensajes en tiempo real y SQLite guarda las estadísticas. El mapa se genera a partir de una semilla: se envía un número, no el mapa entero.');

  // ---- Problemas (cuatro bugs representativos)
  s = content('Cuatro problemas reales', 'Cómo se hizo');
  const bugs = [
    ['FaTachometerAlt', 'Tirones en Windows', 'El juego iba a trompicones y el personaje «saltaba».', 'El servidor mide ahora el tiempo real y todo va fluido.', RED],
    ['FaBan', 'Un mapa que no cargaba', 'El instituto se quedaba en «Generando…» y no se podía jugar.', 'Lo rehicimos desde cero, más sencillo y sin casos especiales.', TEAL],
    ['FaRobot', 'Bots demasiado buenos', 'Completaban el objetivo en 33 segundos: no había partida.', 'Simulamos partidas y ajustamos el ritmo de las reliquias.', RED],
    ['FaRunning', 'Más lento que los bots', 'Con las mismas teclas, el jugador iba más lento que un bot.', 'Se perdía parte del movimiento al corregirlo: ya va igual de rápido.', TEAL],
  ];
  for (let i = 0; i < bugs.length; i++) {
    const [ic, h, p1, p2, bg] = bugs[i];
    const x = 0.6 + (i % 2) * 6.2, y = 1.5 + Math.floor(i / 2) * 2.7;
    card(s, x, y, 5.93, 2.5, h);
    await badge(s, ic, x + 0.25, y + 0.22, 0.6, bg);
    txt(s, h, { x: x + 1.05, y: y + 0.22, w: 4.7, h: 0.6, fontSize: 21, bold: true, fontFace: 'Cambria', color: AMBER, valign: 'middle' });
    txt(s, [
      { text: 'Qué pasaba: ', options: { bold: true, color: bg === RED ? 'FF9A85' : '7FD1DC' } },
      { text: p1, options: { breakLine: true } },
      { text: 'Cómo lo arreglamos: ', options: { bold: true, color: bg === RED ? 'FF9A85' : '7FD1DC' } },
      { text: p2 },
    ], { x: x + 0.3, y: y + 1.0, w: 5.35, h: 1.4, fontSize: 15, paraSpaceAfter: 8 });
  }
  s.addNotes('[0:35] Cuatro ejemplos que representan tipos distintos de problemas: rendimiento (tirones), un fallo que impedía jugar (el mapa), equilibrio (los bots) y sensación de control (velocidad del jugador). Lo común: primero medir qué pasa de verdad, después arreglarlo y escribir una prueba para que no vuelva.');

  // ---- Hosting
  s = content('Salir a internet: el hosting', 'Cómo se hizo');
  const URL = 'https://hunted-game.onrender.com/';
  card(s, 0.6, 1.5, 6.6, 2.4, 'Enlace');
  await badge(s, 'FaLink', 0.85, 1.9, 0.75, RED);
  txt(s, 'Jugad ahora mismo', { x: 1.85, y: 1.7, w: 5.2, h: 0.45, fontSize: 19, bold: true });
  txt(s, [{ text: 'hunted-game.onrender.com', options: { hyperlink: { url: URL, tooltip: 'Abrir HUNTED' }, color: AMBER, bold: true, underline: { style: 'sng' } } }], { x: 1.85, y: 2.3, w: 5.2, h: 0.9, fontSize: 26, fontFace: 'Cambria', valign: 'middle' });
  txt(s, 'Desde el móvil o el ordenador, sin instalar nada.', { x: 1.85, y: 3.25, w: 5.2, h: 0.45, fontSize: 14, color: SAND });
  card(s, 0.6, 4.15, 6.6, 2.4, 'Aviso');
  await badge(s, 'FaMoon', 0.85, 4.55, 0.75, TEAL);
  txt(s, 'Si nadie juega, se duerme', { x: 1.85, y: 4.35, w: 5.2, h: 0.45, fontSize: 19, bold: true });
  txt(s, 'Si pasan 15 minutos sin nadie, el servidor se apaga. La primera visita tarda unos segundos en despertarlo.', { x: 1.85, y: 4.95, w: 5.2, h: 1.4, fontSize: 15, color: SAND });
  const cmp = [['Antes', 'Servidor fuera de Europa', LAT && LAT.before, 'alta', RED], ['Ahora', 'Servidor en la región EU', LAT && LAT.after, 'baja', TEAL]];
  cmp.forEach(([h, sub, ms, word, bg], i) => {
    const y = 1.5 + i * 2.6;
    card(s, 7.6, y, 5.13, 2.4, h);
    txt(s, h, { x: 7.9, y: y + 0.2, w: 4.5, h: 0.45, fontSize: 18, bold: true, color: bg === RED ? 'FF9A85' : '7FD1DC' });
    if (ms != null) {
      txt(s, [{ text: String(ms), options: { fontSize: 66, bold: true, color: i === 0 ? CREAM : AMBER, fontFace: 'Cambria' } }, { text: ' ms', options: { fontSize: 28, color: SAND } }], { x: 7.9, y: y + 0.7, w: 4.5, h: 1.1, valign: 'middle' });
    } else {
      txt(s, 'Latencia ' + word, { x: 7.9, y: y + 0.7, w: 4.5, h: 1.1, fontSize: 40, bold: true, fontFace: 'Cambria', color: i === 0 ? CREAM : AMBER, valign: 'middle' });
    }
    txt(s, sub, { x: 7.9, y: y + 1.85, w: 4.5, h: 0.4, fontSize: 15, color: SAND });
  });
  arrow(s, 10.17, 3.95, 0, 0.5);
  s.addNotes('[0:35] Enlace del juego: hunted-game.onrender.com. Aviso: si pasan 15 minutos sin nadie, Render apaga el servidor y la primera visita tarda unos segundos en despertarlo; conviene abrir la página un poco antes de presentar. Al subir el juego a internet con Render, la latencia (el tiempo que tarda un mensaje en ir y volver, en milisegundos) era alta: el servidor estaba lejos. No habíamos visto que se podía elegir la región. Al cambiarla a Europa (EU) el retardo bajó y el juego responde mucho mejor. Con la región fuera de Europa teníamos unos 250 ms de latencia; en la región EU, unos 35 ms.');

  // ---- Cómo trabajamos con IA
  s = content('Cómo trabajamos con IA', 'Cómo se hizo');
  const flow = [
    ['FaLightbulb', 'Idea nuestra', 'Decidimos qué queremos.', RED],
    ['FaSearch', 'La IA analiza', 'Propone antes de tocar nada.', TEAL],
    ['FaCode', 'Implementa', 'Codex y Claude Code se turnan.', RED],
    ['FaVial', 'Probamos', 'Cien pruebas automáticas.', TEAL],
    ['FaFileAlt', 'Documentamos', 'AGENTS.md: la memoria común.', RED],
  ];
  for (let i = 0; i < flow.length; i++) {
    const [ic, h, d, bg] = flow[i];
    const x = 0.6 + i * 2.48;
    card(s, x, 1.45, 2.2, 1.95, h);
    await badge(s, ic, x + 0.8, 1.55, 0.6, bg);
    txt(s, h, { x: x + 0.1, y: 2.2, w: 2.0, h: 0.4, fontSize: 16, bold: true, align: 'center', fontFace: 'Cambria' });
    txt(s, d, { x: x + 0.15, y: 2.62, w: 1.9, h: 0.7, fontSize: 13, color: SAND, align: 'center' });
    if (i < flow.length - 1) arrow(s, x + 2.22, 2.4, 0.24, 0);
  }
  const roles = [
    ['FaMagic', 'Codex', 'Animación y menús', ['Menús animados: portada, entrada a la sala y paneles', 'Escenas: capturas, transformación, podio y escapes', 'Historia del monstruo y refugio de las Crónicas', 'Música y sonido ambiente'], AMBER],
    ['FaCogs', 'Claude Code', 'Reglas, mapas y servidor', ['Generador de mapas: instituto y ciudad', 'Reglas: Ritual, maderas, objetos y bots', 'El combate de Mergo y el sistema de Crónicas', 'Servidor, pruebas y documentación'], TEAL],
  ];
  for (let i = 0; i < roles.length; i++) {
    const [ic, name, sub, items, bg] = roles[i];
    const x = 0.6 + i * 6.2;
    card(s, x, 3.65, 5.93, 2.35, name);
    await badge(s, ic, x + 0.25, 3.8, 0.6, bg === AMBER ? RED : TEAL);
    txt(s, [{ text: name, options: { bold: true, fontSize: 20, fontFace: 'Cambria', color: bg } }, { text: '  ' + sub, options: { fontSize: 15, color: SAND } }], { x: x + 1.05, y: 3.8, w: 4.7, h: 0.6, valign: 'middle' });
    txt(s, items.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < items.length - 1 } })), { x: x + 0.3, y: 4.5, w: 5.4, h: 1.45, fontSize: 14, color: CREAM, paraSpaceAfter: 3 });
  }
  txt(s, [
    { text: 'Reglas que pusimos: ', options: { bold: true, color: AMBER } },
    { text: 'analizar antes de modificar · no romper lo que ya funciona · consultar los cambios grandes.' },
  ], { x: 0.6, y: 6.15, w: 12.13, h: 0.55, fontSize: 15, valign: 'middle', align: 'center' });
  s.addNotes('[0:15] Las IAs implementan, pero las decisiones son nuestras. Según el registro de trabajo de AGENTS.md: Codex se ha centrado en lo visual y las animaciones (menús animados, escenas de captura y transformación, podio, historia del monstruo, refugio de las Crónicas, música y ambiente) y Claude Code, en las reglas y el código (generador de mapas, Ritual, maderas, objetos, bots, servidor, combate de Mergo, sistema de Crónicas, pruebas y documentación). AGENTS.md es la memoria compartida: si una IA se queda sin contexto, la otra continúa donde se quedó.');

  // ---- Aprendizaje obtenido
  s = content('Aprendizaje obtenido', 'Cómo se hizo');
  const learn = [
    ['FaMagic', 'Animaciones con IA', 'Pedir y afinar animaciones y menús animados, y probarlos en el juego.', RED],
    ['FaMapMarkedAlt', 'Escenarios y mecánicas', 'Crear mapas, reglas y objetos con la IA y ajustarlos jugando.', TEAL],
    ['FaUsers', 'Trabajo en grupo', 'Organizar las tareas entre los dos y con dos IA, con un repositorio y un documento común.', RED],
    ['FaClipboardCheck', 'Supervisar', 'Revisar y probar lo que genera la IA: nosotros decidimos y comprobamos.', TEAL],
  ];
  for (let i = 0; i < learn.length; i++) {
    const [ic, h, d, bg] = learn[i];
    const x = 0.6 + i * 3.07;
    card(s, x, 1.6, 2.9, 3.9, h);
    await badge(s, ic, x + 0.25, 1.9, 0.8, bg);
    txt(s, h, { x: x + 0.25, y: 3.0, w: 2.4, h: 0.9, fontSize: 20, bold: true, fontFace: 'Cambria' });
    txt(s, d, { x: x + 0.25, y: 3.95, w: 2.45, h: 1.4, fontSize: 15, color: SAND });
  }
  txt(s, FULL ? 'github.com/madebydani/multiplayer-game-project   ·   github.com/manelmolimanso-bit/Llista-de-la-compra' : 'github.com/madebydani/multiplayer-game-project   ·   hunted-game.onrender.com', { x: 0.6, y: 5.95, w: 12.13, h: 0.5, fontSize: 14, color: MUTED, align: 'center' });
  s.addNotes('[0:10] Lo que hemos aprendido: a pedirle animaciones y menús a la IA y afinarlos, a crear escenarios y mecánicas con ella, a organizarnos como grupo (dos personas y dos IA) y, sobre todo, a supervisar: revisar y probar lo que genera. Fin de la presentación. Tiempo del PowerPoint: ' + (FULL ? 'unos 5 min 50 s' : 'unos 4 min 45 s') + '.');

  // ---- Menús en directo
  await pres.writeFile({ fileName: OUT });
  const { applyTheme } = require(process.env.APPLY_THEME);
  await applyTheme(OUT, THEME);
  console.log('OK', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
