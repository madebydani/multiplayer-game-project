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
const OUT = path.join(__dirname, 'HUNTED_presentacion.pptx');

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

(async () => {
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

  const card = (s, x, y, w, h, name) =>
    s.addShape(pres.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.12, fill: { color: PANEL }, line: { color: PANEL, width: 0 }, objectName: name || 'Tarjeta' });
  const badge = async (s, ic, x, y, d = 0.7, bg = RED) => {
    s.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: bg }, line: { color: bg, width: 0 }, objectName: 'Círculo de icono' });
    const p = d * 0.22;
    s.addImage({ data: await icon(ic), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: ic.replace(/^Fa/, '') });
  };
  const txt = (s, t, o) => s.addText(t, Object.assign({ isTextBox: true, fontFace: 'Calibri', color: CREAM, margin: 0, valign: 'top' }, o));
  const content = (title, section) => {
    const s = pres.addSlide({ masterName: 'CONTENIDO', sectionTitle: section });
    s.addText(title, { placeholder: 'title' });
    return s;
  };

  const arrow = (s, x, y, w, h, color = AMBER) =>
    s.addShape(pres.ShapeType.line, { x, y, w, h, line: { color, width: 3, endArrowType: 'triangle' }, objectName: 'Flecha' });
  const demo = async (title, items, note, section, footer = true) => {
    const d = content(title, section);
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

  // ============ 1. Portada ============
  pres.addSection({ title: 'Presentación' });
  let s = pres.addSlide({ masterName: 'PORTADA', sectionTitle: 'Presentación' });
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
  s.addNotes('[0:30] No contamos solo qué hacen: contamos cómo están hechos, qué decisiones tomamos y qué problemas tuvimos. Primero la app de Manel (con vídeo) y después HUNTED, que enseñaremos en directo al final.');

  // ============ 11. Llista de la compra ============
  pres.addSection({ title: 'La app' });
  const cover = (section, title, line1, line2, file, altText) => {
    const c = pres.addSlide({ masterName: 'PORTADA', sectionTitle: section });
    c.addText(title, { placeholder: 'title' });
    c.addText([{ text: line1, options: { breakLine: true, bold: true, color: CREAM } }, { text: line2, options: { color: SAND, fontSize: 18 } }], { placeholder: 'body' });
    return c;
  };
  s = cover('La app', 'Llista de la compra', 'App Android para compartir la compra', 'Kotlin · Jetpack Compose · Firebase');
  { const d = require('image-size').imageSize(require('fs').readFileSync(OTHER('cerca-productes.png'))); const h = 5.2; s.addImage({ path: OTHER('cerca-productes.png'), x: 8.9, y: 1.1, w: h * d.width / d.height, h, altText: 'Búsqueda de productos en la app' }); }
  s.addNotes('[0:10] Portada de la app de Manel.');
  s = content('Llista de la compra: cómo está hecha', 'La app');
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
  s.addNotes('[1:00] Proyecto de Manel. De arriba abajo: la interfaz moderna con Compose, el acceso con Google y los datos en Firestore. Al usar Firebase no hace falta montar un servidor propio. Funciona en Android 7.0 o posterior. Repositorio: github.com/manelmolimanso-bit/Llista-de-la-compra');

  // ============ DEMO de la app ============
  await demo('Vídeo de la app: Llista de la compra', [
    ['FaGoogle', 'Entrar', 'Iniciar sesión con Google.', RED],
    ['FaListUl', 'Crear lista', 'Crear una lista y añadir productos a mano.', TEAL],
    ['FaSearch', 'Buscar', 'Buscar un alimento y añadirlo con un toque.', RED],
    ['FaEyeSlash', 'Ocultar comprados', 'Centrarse solo en lo pendiente.', TEAL],
  ], '[1:00] Poner el vídeo de la app: acceso, lista compartida, buscador y ocultar comprados.', 'La app', false);

  pres.addSection({ title: 'HUNTED' });
  s = cover('HUNTED', 'HUNTED', 'Videojuego multijugador de persecución', 'JavaScript · Node.js · Phaser');
  s.addImage({ path: IMG('actual', 'menu.png'), x: 7.25, y: 1.9, w: 5.5, h: 3.094, altText: 'Menú principal de HUNTED con el monstruo de cornamenta' });
  s.addNotes('[0:10] Portada del juego.');
  // ============ 2. De la idea al juego ============
  s = content('De la idea al juego: once versiones', 'HUNTED');
  const miles = [
    ['V1', 'Juego completo: salas, infección, 3 mapas, bots y 25 pruebas.'],
    ['V2–V6', 'Equilibrio: sprint, Manada y bots más suaves.'],
    ['V7–V8', 'Personajes ilustrados y bots que esquivan mejor.'],
    ['V10', 'Salto gráfico: texturas, sombras y luz.'],
    ['V11', 'Identidad propia: terror folclórico y menús dinámicos.'],
    ['Hoy', 'Instituto nuevo, objetivo del Ritual y 67 pruebas.'],
  ];
  s.addShape(pres.ShapeType.line, { x: 1.55, y: 3.0, w: 10.3, h: 0, line: { color: MUTED, width: 3 }, objectName: 'Línea del tiempo' });
  miles.forEach(([v, d], i) => {
    const cx = 1.55 + i * 2.06;
    txt(s, v, { x: cx - 0.95, y: 2.05, w: 1.9, h: 0.6, fontSize: 24, bold: true, color: i === 5 ? AMBER : CREAM, fontFace: 'Cambria', align: 'center', valign: 'middle' });
    s.addShape(pres.ShapeType.ellipse, { x: cx - 0.2, y: 2.8, w: 0.4, h: 0.4, fill: { color: i === 5 ? AMBER : RED }, line: { color: INK, width: 3 }, objectName: 'Hito ' + v });
    txt(s, d, { x: cx - 0.95, y: 3.45, w: 1.9, h: 1.5, fontSize: 14, color: SAND, align: 'center' });
  });
  card(s, 0.6, 5.35, 12.13, 1.25, 'Ciclo');
  txt(s, [
    { text: 'En cada versión, el mismo ciclo: ', options: { bold: true, color: AMBER } },
    { text: 'una idea concreta → implementarla → probarla → documentarla.' },
  ], { x: 0.9, y: 5.35, w: 11.5, h: 1.25, fontSize: 20, valign: 'middle', align: 'center' });
  s.addNotes('[1:00] Resumen de la evolución. Las reglas se estabilizaron pronto (V1–V5); el resto fue pulir, equilibrar y darle identidad visual.');

  // ============ 3. Arquitectura ============
  pres.addSection({ title: 'Cómo se hizo' });
  s = content('Tres carpetas, una idea', 'Cómo se hizo');
  const arch = [
    ['FaGamepad', 'client/', 'Lo que ves', ['Phaser dibuja el mundo', 'HTML y CSS: menús y marcador', 'Predicción del movimiento'], RED, false],
    ['FaCodeBranch', 'shared/', 'Las reglas comunes', ['Constantes y velocidades', 'Generador de mapas', 'Colisiones'], AMBER, true],
    ['FaServer', 'server/', 'Quien decide', ['Salas y jugadores', 'Bucle del juego: 30 veces/s', 'Bots y estadísticas'], TEAL, false],
  ];
  for (let i = 0; i < arch.length; i++) {
    const [ic, folder, sub, items, bg, mid] = arch[i];
    const x = 0.6 + i * 4.17;
    s.addShape(pres.ShapeType.roundRect, { x, y: 1.6, w: 3.8, h: 3.7, rectRadius: 0.12, fill: { color: PANEL }, line: { color: mid ? AMBER : PANEL, width: mid ? 3 : 0 }, objectName: 'Carpeta ' + folder });
    await badge(s, ic, x + 0.3, 1.9, 0.8, bg);
    txt(s, folder, { x: x + 1.3, y: 1.9, w: 2.3, h: 0.45, fontSize: 24, bold: true, fontFace: 'Consolas' });
    txt(s, sub, { x: x + 1.3, y: 2.4, w: 2.3, h: 0.4, fontSize: 15, color: SAND });
    txt(s, items.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < items.length - 1 } })), { x: x + 0.3, y: 3.3, w: 3.3, h: 1.8, fontSize: 16, color: CREAM, paraSpaceAfter: 6 });
  }
  card(s, 0.6, 5.55, 12.13, 1.1, 'Idea');
  txt(s, [
    { text: 'Lo importante para las reglas vive en un único sitio (shared): ', options: { bold: true, color: AMBER } },
    { text: 'cliente y servidor usan el mismo código, así que no pueden contradecirse. El servidor es quien decide.' },
  ], { x: 0.9, y: 5.55, w: 11.5, h: 1.1, fontSize: 19, valign: 'middle', align: 'center' });
  s.addNotes('[1:00] Mostrar cómo está organizado el proyecto. Lo más importante es shared/: un mismo archivo de reglas y de generación de mapas que se ejecuta tanto en el navegador como en el servidor.');

  // ============ 4. Tecnologías ============
  s = content('Las herramientas y por qué las elegimos', 'Cómo se hizo');
  const techs = [
    ['FaJs', 'JavaScript', 'Un solo lenguaje para todo: no hay que traducir entre servidor y cliente.', RED],
    ['FaNodeJs', 'Node.js + Express', 'El servidor. Es ligero y se arranca con un comando.', TEAL],
    ['FaBolt', 'Socket.IO', 'Línea abierta en tiempo real, como un walkie-talkie.', RED],
    ['FaGamepad', 'Phaser 3', 'Motor de juegos 2D ya hecho: dibujo, cámara y animación.', TEAL],
    ['FaHtml5', 'HTML + CSS', 'Los menús se adaptan solos al móvil y al ordenador.', RED],
    ['FaPaintBrush', 'Canvas 2D', 'Pintar el arte con código: sin licencias y con estilo propio.', TEAL],
    ['FaDatabase', 'SQLite', 'Base de datos integrada: nada que instalar.', RED],
    ['FaDesktop', 'Electron', 'Empaqueta la web como programa de Windows.', TEAL],
  ];
  for (let i = 0; i < techs.length; i++) {
    const [ic, name, desc, bg] = techs[i];
    const x = 0.6 + (i % 4) * 3.07, y = 1.55 + Math.floor(i / 4) * 2.65;
    card(s, x, y, 2.9, 2.5, name);
    await badge(s, ic, x + 0.25, y + 0.25, 0.7, bg);
    txt(s, name, { x: x + 0.25, y: y + 1.1, w: 2.4, h: 0.4, fontSize: 18, bold: true });
    txt(s, desc, { x: x + 0.25, y: y + 1.55, w: 2.45, h: 0.85, fontSize: 14, color: SAND });
  }
  s.addNotes('[1:00] Una frase por herramienta, siempre con el motivo de la elección: simplicidad (un lenguaje), cero instalaciones raras (SQLite), y sin problemas de licencias (arte hecho con código).');

  // ============ 6. Mapa por semilla ============
  s = content('Un mapa a partir de un número', 'Cómo se hizo');
  const seedSteps = [
    ['El servidor envía una semilla', 'Un número y una comprobación, en lugar del mapa entero.'],
    ['Cada ordenador genera el mapa', 'El mismo código con la misma semilla da siempre el mismo resultado.'],
    ['Si no coincide, se corrige', 'El navegador pide el mapa completo. Apenas ocurre, pero es la red de seguridad.'],
  ];
  seedSteps.forEach(([h, d], i) => {
    const y = 1.6 + i * 1.7;
    card(s, 0.6, y, 6.4, 1.5, 'Paso ' + (i + 1));
    txt(s, String(i + 1), { x: 0.85, y: y + 0.3, w: 0.7, h: 0.9, fontSize: 40, bold: true, color: AMBER, fontFace: 'Cambria', valign: 'middle' });
    txt(s, h, { x: 1.7, y: y + 0.15, w: 5.1, h: 0.45, fontSize: 19, bold: true });
    txt(s, d, { x: 1.7, y: y + 0.65, w: 5.1, h: 0.75, fontSize: 15, color: SAND });
  });
  card(s, 7.4, 1.6, 5.33, 0.95, 'Semilla');
  txt(s, [{ text: 'Semilla: ', options: { color: SAND } }, { text: '48213', options: { color: AMBER, bold: true } }], { x: 7.6, y: 1.6, w: 4.9, h: 0.95, fontSize: 32, fontFace: 'Cambria', valign: 'middle', align: 'center' });
  s.addImage({ path: IMG('actual', 'instituto-general.png'), x: 7.4, y: 2.75, w: 5.33, h: 3.0, altText: 'Instituto generado a partir de una semilla' });
  txt(s, 'Como compartir la receta, no la tarta.', { x: 7.4, y: 5.95, w: 5.33, h: 0.5, fontSize: 18, italic: true, color: AMBER, align: 'center' });
  s.addNotes('[1:00] Ahorra datos y garantiza el mismo mapa para todos. Detalle técnico: el generador solo usa operaciones exactas (nada de seno o coseno) para que dé lo mismo en cualquier navegador.');

  // ============ 8. Problemas que resolvimos ============
  s = content('Problemas reales y cómo los resolvimos', 'Cómo se hizo');
  const bugs = [
    ['Tirones en Windows', 'El reloj del servidor iba a 21 pasos por segundo en vez de 30.', 'Un bucle guiado por el tiempo real: 30 exactos.', RED],
    ['Mapas distintos por navegador', 'Seno y coseno redondean distinto según el motor.', 'Solo operaciones exactas y una comprobación al empezar.', TEAL],
    ['Un mapa que no cargaba', 'El instituto fallaba al abrirse al probarlo en el navegador.', 'Lo rehicimos en un único plano, sin casos especiales.', RED],
    ['Bots demasiado buenos', 'Completaban el objetivo en 33 segundos.', 'Simular, medir y ajustar: reliquias que despiertan por turnos.', TEAL],
  ];
  bugs.forEach(([h, p1, p2, bg], i) => {
    const x = 0.6 + (i % 2) * 6.2, y = 1.55 + Math.floor(i / 2) * 2.7;
    card(s, x, y, 5.93, 2.5, h);
    txt(s, h, { x: x + 0.3, y: y + 0.2, w: 5.3, h: 0.5, fontSize: 22, bold: true, fontFace: 'Cambria', color: AMBER });
    txt(s, [
      { text: 'Pasaba: ', options: { bold: true, color: bg === RED ? 'FF9A85' : '7FD1DC' } },
      { text: p1, options: { breakLine: true } },
      { text: 'Solución: ', options: { bold: true, color: bg === RED ? 'FF9A85' : '7FD1DC' } },
      { text: p2 },
    ], { x: x + 0.3, y: y + 0.85, w: 5.35, h: 1.55, fontSize: 16, paraSpaceAfter: 8 });
  });
  s.addNotes('[1:30] La parte más honesta: los fallos reales. Idea común: medir antes de arreglar (por ejemplo, simulamos partidas con bots para ver el equilibrio) y escribir una prueba para que no vuelva a pasar.');

  // ============ 9. Arte ============
  s = content('El arte: pintado con código', 'Cómo se hizo');
  s.addImage({ path: IMG('v1', 'partida-2.png'), x: 0.6, y: 1.55, w: 5.9, h: 3.319, altText: 'Partida en la V1' });
  s.addImage({ path: IMG('actual', 'bosque-altar.png'), x: 6.83, y: 1.55, w: 5.9, h: 3.319, altText: 'Partida actual' });
  txt(s, 'V1 · 4 de diciembre', { x: 0.6, y: 4.95, w: 5.9, h: 0.45, fontSize: 20, bold: true, color: MUTED, align: 'center' });
  txt(s, 'Ahora', { x: 6.83, y: 4.95, w: 5.9, h: 0.45, fontSize: 20, bold: true, color: AMBER, align: 'center' });
  txt(s, 'Tejados, suelos y personajes se dibujan con Canvas, en capas de tinta y luz. Misma regla del juego, identidad nueva: terror folclórico.', { x: 0.6, y: 5.65, w: 12.13, h: 1.0, fontSize: 18, color: SAND, align: 'center' });
  s.addNotes('[0:45] El arte del modo normal se genera por código al abrir el juego: no hay imágenes de bancos de recursos. Eso evita licencias y permite un estilo coherente.');

  // ============ 10. Cómo trabajamos con IA ============
  s = content('Cómo trabajamos con IA', 'Cómo se hizo');
  const flow = [
    ['FaLightbulb', 'Idea nuestra', 'Decidimos qué queremos y cómo debe sentirse.', RED],
    ['FaSearch', 'La IA analiza', 'Lee el código y propone antes de tocar nada.', TEAL],
    ['FaCode', 'Implementa', 'Codex y Claude Code se turnan para programar.', RED],
    ['FaVial', 'Probamos', '67 pruebas automáticas y revisión en el navegador.', TEAL],
    ['FaFileAlt', 'Documentamos', 'AGENTS.md guarda reglas y estado para el siguiente.', RED],
  ];
  for (let i = 0; i < flow.length; i++) {
    const [ic, h, d, bg] = flow[i];
    const x = 0.6 + i * 2.48;
    card(s, x, 1.6, 2.2, 3.3, h);
    await badge(s, ic, x + 0.75, 1.85, 0.7, bg);
    txt(s, h, { x: x + 0.15, y: 2.75, w: 1.9, h: 0.5, fontSize: 18, bold: true, align: 'center', fontFace: 'Cambria' });
    txt(s, d, { x: x + 0.15, y: 3.3, w: 1.9, h: 1.5, fontSize: 14, color: SAND, align: 'center' });
    if (i < flow.length - 1) arrow(s, x + 2.22, 3.25, 0.24, 0);
  }
  card(s, 0.6, 5.2, 12.13, 1.4, 'Reglas');
  txt(s, [
    { text: 'Reglas que pusimos: ', options: { bold: true, color: AMBER } },
    { text: 'analizar antes de modificar · no romper lo que ya funciona · consultar los cambios grandes de arquitectura o de arte · el servidor siempre manda.' },
  ], { x: 0.9, y: 5.2, w: 11.5, h: 1.4, fontSize: 18, valign: 'middle', align: 'center' });
  s.addNotes('[1:00] Las IAs implementan, pero las decisiones son nuestras. El archivo AGENTS.md es la memoria compartida: si una IA se queda sin contexto, la otra continúa donde se quedó. Las pruebas automáticas evitan que un cambio rompa algo antiguo.');

  // ============ 12. Cierre ============
  s = content('Lo que nos llevamos', 'Cómo se hizo');
  const learn = [
    ['FaServer', 'El servidor manda', 'Quien decide las reglas tiene que ser uno solo.', RED],
    ['FaCodeBranch', 'Reglas compartidas', 'Un único código evita que cliente y servidor se contradigan.', TEAL],
    ['FaVial', 'Medir antes de ajustar', 'Simular y probar da datos, no opiniones.', RED],
    ['FaFileAlt', 'Documentar', 'Lo que se anota se puede retomar, también con IA.', TEAL],
  ];
  for (let i = 0; i < learn.length; i++) {
    const [ic, h, d, bg] = learn[i];
    const x = 0.6 + i * 3.07;
    card(s, x, 1.6, 2.9, 3.9, h);
    await badge(s, ic, x + 0.25, 1.9, 0.8, bg);
    txt(s, h, { x: x + 0.25, y: 3.0, w: 2.4, h: 0.9, fontSize: 20, bold: true, fontFace: 'Cambria' });
    txt(s, d, { x: x + 0.25, y: 3.95, w: 2.45, h: 1.4, fontSize: 15, color: SAND });
  }
  txt(s, 'github.com/madebydani/multiplayer-game-project   ·   github.com/manelmolimanso-bit/Llista-de-la-compra', { x: 0.6, y: 5.95, w: 12.13, h: 0.5, fontSize: 14, color: MUTED, align: 'center' });
  s.addNotes('[0:30] Cuatro ideas para llevarse. Pasar a enseñar el juego en directo. Tiempo total previsto: unos 15 minutos.');

  pres.addSection({ title: 'Demo' });
  // ============ DEMO del juego ============
  await demo('Demo en directo: HUNTED', [
    ['FaUsers', 'Crear sala', 'Crear una partida, rellenar con bots y elegir mapa.', RED],
    ['FaSchool', 'Los mapas', 'Bosque e instituto: dos mapas generados por semilla.', TEAL],
    ['FaFire', 'El Ritual', 'Cargar una reliquia y llevarla al altar.', RED],
    ['FaSkull', 'La infección', 'Ser atrapado y cambiar de bando.', TEAL],
  ], '[2:30] Enseñar el juego en directo con bots. Orden sugerido: sala → mapa → Ritual → captura. Aprovechar para señalar lo que se explica después: que el servidor decide, que el mapa viene de una semilla y que el movimiento se ve fluido.', 'Demo');

  await pres.writeFile({ fileName: OUT });
  const { applyTheme } = require(process.env.APPLY_THEME);
  await applyTheme(OUT, THEME);
  console.log('OK', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
