# AGENTS.md — Contexto compartido de HUNTED

> Documento común para **todos los agentes** (Claude Code, Codex…) y para los autores, Daniel Chorro y Manel Molinera.
> Antes de tocar nada, léelo entero. Al terminar una tarea, **actualiza la sección 12 (Registro de trabajo)** y, si cambia algo estructural, las secciones afectadas.
> Última revisión: 2026-12-13 (Claude Code, análisis inicial de V1 → V11).

---

## 0. Reglas rápidas para agentes

1. **Idioma**: todo en español (código comentado, interfaz, documentación, commits).
2. **Analiza antes de modificar.** Lee el módulo y sus llamadores; nada de cambios "a ciegas".
3. **Sin regresiones**: respeta las mecánicas, el equilibrio y las reglas actuales salvo petición explícita.
4. **Consulta antes de** cambiar la arquitectura, el protocolo de red, la dirección artística o las reglas de juego.
5. **El bosque es la referencia de calidad artística.** El instituto debe alcanzar su nivel, no al revés.
6. **HUNTED 67 está aislado** de la identidad principal: nada del modo humorístico debe filtrarse al modo normal (y viceversa).
7. **El servidor es la autoridad.** El cliente solo envía intenciones; nunca decide capturas, roles ni resultados.
8. **El generador de mapas es determinista** (`shared/mapgen.js`): no uses `Math.random`, `sin`, `cos`, `pow`, `hypot`… dentro de la generación (ver §9.2). El arte del cliente sí puede usarlos.
9. Ejecuta `npm test` antes y después de cada cambio de lógica; anota el resultado.
10. **La V1 (`multiplayer-game-project-claude-gracious-edison-cc1myn.zip`) es solo referencia histórica**: no se modifica ni se recuperan sus diseños.
11. Autoría: el proyecto es de **Daniel Chorro** y **Manel Molinera**. No escribas correos personales en ningún archivo. Commits sin líneas de coautoría de IA salvo que los autores digan lo contrario.
13. **Git**: nunca hagas commit, push ni push forzado sin que los autores lo pidan. El repositorio es compartido (ver §3.1).
12. No añadas complejidad innecesaria ni dependencias nuevas sin consultarlo.

---

## 1. Qué es HUNTED

**HUNTED** es un videojuego **multijugador 2D cenital** de **persecución, supervivencia e infección** para navegador (PC y móvil) y escritorio (Electron).

- **Lema**: *"Si te atrapan, cambias de bando."*
- 2–6 jugadores por sala (los huecos se pueden rellenar con bots).
- Un jugador empieza como **monstruo** (congelado 4 s al inicio). Cada superviviente atrapado **se transforma en monstruo** y se une a la cacería.
- **Ganan los monstruos** si no queda ningún superviviente; **ganan los supervivientes** que aguanten hasta el final (5, 7 o 10 min; no hay partidas de 3 min; por defecto 5).
- La victoria personal se calcula con el **papel inicial** (un superviviente capturado ve DERROTA aunque termine en el bando ganador).
- Proyecto académico de **2.º de DAM** de **Daniel Chorro** y **Manel Molinera**, desarrollado mediante agentes de IA (Claude Code y Codex). **Entrega: viernes 18 de diciembre de 2026.**

### 1.1 Origen y evolución de la idea
Nació como un juego *hyper-casual* de clase ("pilla-pilla con infección") y ha evolucionado hacia un juego con **identidad propia de terror folclórico**: bosque nocturno, monstruo con cornamenta y máscara geométrica, menús dinámicos y atmósfera cuidada.

### 1.2 Mecánicas actuales (resumen)
| Sistema | Superviviente | Monstruo |
|---|---|---|
| Velocidad base | 160 px/s | 182 px/s |
| ESPACIO | Sprint ×1,6 3 s (35 energía, CD 6 s) | Sprint ×1,6 3 s (CD 6 s, sin energía) |
| Q | Señuelo (doble que corre, CD 40 s) | Rastreo (flechas 700 px, CD 20 s) |
| R (1 vez) | Destello: congela 3 s a monstruos a < 500 px (la Energía lo recarga) | Manada: 2 clones 10 s, solo monstruo inicial sin capturas, desde mitad de partida |
| Shift | — | Embestida ×2,6 0,35 s (3 cargas, CD 7 s). **Sin Recarga (G)**: +1 carga por captura y el Tótem rellena hasta 3 cargas por monstruo y partida |
| E | Recoger, esconderse, salir; mantenida 4 s junto a sus maderas: romperlas | Recoger, registrar escondite; mantenida 4 s: romper maderas |
| F | **Poner maderas** en la puerta más cercana (máx. 3 en la mochila, sin recarga; duran hasta que se rompan) | **Poner maderas** (sin recoger nada, sin recarga, 15 s) |
| 1 / 2 | Usar objeto (inventario de 2) | Usar objeto |

- **Objetos superviviente**: Botas, Energía, Humo (radio 200, frena monstruos al 70 %), Señuelo, Invisibilidad, Teletransporte, Botiquín (solo cofre raro; evita una captura).
- **Objetos monstruo**: Velocidad, Rastreo, Radar, Cepo.
- **Refugios** (casas/mansión/ayuntamiento): ocultan 20 s seguidos (Olfato), energía ×3, cofres.
- **Escondites**: troncos huecos y armarios (bosque), taquillas y troncos huecos (instituto). Máx. 20 s, el monstruo debe registrarlos.
- **Ventajas de monstruo**: Maderas en las puertas (sin recarga), Guarida, Tótem (rellena embestidas), Sed de sangre, Frenesí, Rastro (huellas).
- **Ritual** (obligatorio: si se acaba el tiempo sin completarlo ganan los monstruos; un superviviente convertido nunca gana; bosque e instituto, en los dos modos): reliquias que despiertan por turnos y se llevan al altar (muñecos de paja → Gran Hoguera; piezas → autobús). Completarlo da la victoria inmediata a los supervivientes. Detalles en README («Ritual») y en el registro (§12).
- **Farolillo** en la cintura de los supervivientes (no en HUNTED 67).
- **Campanario**: ralentiza a todos los monstruos 4 s (CD compartido 60 s).
- **Recargas escaladas** según el número de monstruos (+12 %/monstruo para ellos, −10 % para supervivientes).
- **Bots** Fácil / Normal / Experto, sin trampas de visibilidad, con navegación BFS por plantas.
- Todos los valores viven en `shared/constants.js`.

### 1.3 Mapas
| Mapa | Estado actual (V11) |
|---|---|
| **Bosque oscuro** (`forest`) | **Referencia artística.** Ilustración propia (`art/Forest.js`, `art/ForestCast.js`), caminos, casas, mansión de 2 pisos, hogueras, círculo de piedras con tótem, troncos huecos con la cara del personaje asomando (`entities/LogPeek.js`), lluvia. |
| ~~Pueblo en ruinas~~ | **Eliminado el 14-dic** (petición de los autores) en ambos modos. |
| **Ciudad derrumbada** (`city`) | **Claude Code, 14-dic, en ambos modos** (primero solo Normal; la versión 67 se añadió después, a petición de los autores). Cuadrícula de calles y manzanas (`planCity()` + bloque `if (city)` de `shared/mapgen.js`; arte en `client/js/art/City.js`). Torres macizas (`type: 'tower'`, no se entra) con fachada sur levantada `lift` px, inclinadas (`lean`) o rotas (`broken`); la franja baja de la fachada va bajo los jugadores y el resto encima, y se aclara si el jugador local queda detrás (`world.towers`, `GameScene.updateFoliage`). Locales de planta baja (`kind: 'shop'`: supermercado, farmacia con cofre raro, comisaría con taquillas y, con 4–6, café bar). Plaza con Campanario, santuario de Mergo con el Tótem, solares en ruinas, helipuerto de evacuación. Ritual `evac`: radio, batería, antena y bengalas → helipuerto. Escondites: contenedores (`dumpster`) y taquillas. Reparto propio `cast.city` (6 oficios). En **HUNTED 67** usa el mismo trazado con el acabado realista de `art/City67.js`: las torres y los locales se construyen con los atlas V10 (tejados de teja con hiedra, pizarra y tejas del atlas repartidos en tramos, cubiertas planas de piedra con cajas y barriles, fachadas de ladrillo, sillería o azulejo, ventanas con marco de piedra, algunas tapiadas, puestos de mercado en los bajos, paredes de ladrillo y suelos de baldosa o madera), piezas del atlas clásico (escombros, barricadas, cajas, fuente, árboles y arbustos), pátina V10 en coches y demás piezas pintadas, ventanas y neones en ácido y rosa como acento (SÚPER 67, FARMACIA 67, POLICÍA 67, BAR SEIS SIETE), pintadas «67», la luna con sus ojos y el 67 de tiza en el santuario y azoteas ciruela en el borde. `C.NORMAL_ONLY_MAPS` queda vacío (el mecanismo sigue disponible). |
| **Instituto abandonado** (`school`) | **Distribución de Claude Code del 13-dic en ambos modos.** «El instituto que se tragó el bosque»: recinto escolar vallado rodeado por un anillo del mismo bosque, **todo en un único plano** (sin teletransportes). Pabellones con tejado propio que se desvanece al entrar, igual que las casas del bosque: **aulario** (pasillo de punta a punta, aulas a ambos lados, vestíbulo con la espadaña y el rótulo INSTITUTO, 4 salidas), **gimnasio**, **biblioteca** (estanterías que cortan la visión), **comedor** y **enfermería** (cofre raro → Botiquín). Fuera: pista con la **hoguera de pupitres**, patio con rayuela, farolas, alcorques, **autobús escolar oxidado** y campana (Campanario), arboleda con cobertizo de bicis y el **círculo de pupitres** con el Tótem sobre un sigilo de tiza de la cornamenta. Escondites: taquillas (solo usables desde su sala) y troncos huecos en el bosque exterior. Generador: `planYard()` + bloque `if (yard)` de `shared/mapgen.js`; arte: `client/js/art/School.js`. En **HUNTED 67** se usa el mismo plano con el acabado clásico de `art/School67.js`, sin Ritual. |

### 1.4 HUNTED 67 (modo secreto)
- Se activa **en la sala de espera, solo el anfitrión**: 6 toques en el **ojo izquierdo** del monstruo del cartel y luego 7 en el **derecho** (`Room.tapEye`, evento `room:eye`, `ui/Secret67.js`).
- Al activarse, `room.settings.mode = '67'` para toda la sala (no se puede volver a normal en esa sala).
- Cambia: cartel (`art/OddPoster.js`), monstruo "ujier de la luna" (`art/Usher.js`), personajes caricatura (`art/Retro.js` con los PNG V8, `art/Classic.js`), nombres `HUNTED_67_NAMES`, voz `assets/six-seven.wav`, instituto con los atlas del bosque de 67 y el mismo trazado que en Normal.
- **Debe permanecer separado** de la identidad principal. Cualquier comprobación de modo usa `mode === '67'` / `scene.secret67`.

---

## 2. Dirección artística (innegociable salvo acuerdo con los autores)

- **Terror folclórico y atmosférico**, perspectiva **cenital 2D estilizada**.
- **Paleta oscura con contrastes cálidos** (azules/verdes nocturnos + fuego, ámbar, rojo óxido).
- **Texturas orgánicas**, iluminación ambiental, sombras proyectadas, profundidad por capas.
- **Símbolo**: el monstruo de **cornamenta y máscara geométrica tallada** (portada `art/Title.js`, sala `art/Lobby.js`).
- **Menús dinámicos inspirados en Persona 5** (composiciones inclinadas, tinta y rojo, movimiento), con identidad propia: no copiar elementos de Persona.
- **El bosque actual es el listón**. El instituto debe compartir el lenguaje: ilustración por código en capas (tinta + luz), paleta coherente, materiales orgánicos.
- Prohibido: estética genérica de IA, cambios arbitrarios de estilo, mezclar el humor de 67 con el modo normal.
- El arte normal se **genera por código** (Canvas 2D). Las imágenes externas (atlas V10, PNG V7/V8) se documentan en `docs/ASSET_LIST.md` con su origen.

---

## 3. Tecnologías

| Parte | Tecnología |
|---|---|
| Lenguaje | JavaScript (sin TypeScript, sin paso de compilación) |
| Cliente juego | **Phaser 3** (WebGL con alternativa Canvas; `?render=canvas` lo fuerza) |
| Cliente UI | HTML5 + CSS3 + módulos ES (menús, sala, HUD, pantalla final) |
| Gráficos | Canvas 2D procedural + shader WebGL propio (`SurfaceLight.js`) + atlas PNG V10 |
| Audio | Web Audio API sintetizado (`Sound.js`, `MenuMusic.js`) + `six-seven.wav` (solo 67) |
| Servidor | **Node.js ≥ 22.5** (probado con v26) + **Express 4** |
| Tiempo real | **Socket.IO 4** (WebSocket) |
| Persistencia | `node:sqlite` (estadísticas) con respaldo JSON |
| Escritorio | **Electron** (`desktop-main.js`) + electron-builder (NSIS y portable para Windows) |
| Pruebas | `node:test` + `socket.io-client` |

### Comandos
```
npm install          # dependencias (incluye devDependencies: socket.io-client, electron)
npm start            # servidor en http://localhost:3000 (y en la IP de la red local)
npm run dev          # servidor con recarga automática
npm run desktop      # ventana Electron (arranca su propio servidor en el puerto 3000)
npm run build        # instalador/portable de Windows en dist/
npm test             # batería de pruebas
```
Solo un modo de inicio a la vez (ambos usan el puerto 3000).

### 3.1 Repositorio y versiones de referencia
- **GitHub**: `https://github.com/madebydani/multiplayer-game-project`, rama `claude/gracious-edison-cc1myn` (única rama remota).
- En remoto: 2 commits de la V1 (9-dic-2026) y el commit de la V11 (13-dic-2026).
- Carpeta local: rama `v11`, que sigue a `origin/claude/gracious-edison-cc1myn`. La V11 está subida (commit `9eefce1`, 13-dic) encima de la V1.
- **Identidad de los commits** (configurada solo en este repositorio): autor `madebydani <335598442+madebydani@users.noreply.github.com>` y línea `Co-authored-by: manelmolimanso-bit <264246164+manelmolimanso-bit@users.noreply.github.com>`. Sin líneas de coautoría de IA.
- Etiqueta local `v1-referencia` → commit `a91ee8b` (V1 en GitHub). No está subida.
- **Copia de la V1** para comparar la identidad visual (presentación): `C:\Users\Dreex\Documents\Codex\hunted-v1-referencia\` (idéntica byte a byte al commit `a91ee8b`) y el zip original en `C:\Users\Dreex\Documents\Codex\hunted-v1-original.zip`. **No se modifica.**
- **Comparativa visual (antes y después)** para la presentación: `docs/comparativa/v1/` (menú, sala, partida y cómo jugar de la V1) y `docs/comparativa/actual/` (menú, sala, partida en el bosque, instituto nuevo y vista general del instituto, 13-dic, 1280×720).

---

## 4. Arquitectura

```
hunted/
├─ shared/            Código común servidor ↔ cliente (UMD: module.exports / window.HuntedShared)
│  ├─ constants.js    TODOS los valores de juego, flags de estado y C.getSpeed()
│  ├─ rng.js          PRNG con semilla (mulberry32)
│  ├─ collision.js    círculo vs. círculo/rectángulo, rejilla espacial, obstáculos dinámicos
│  └─ mapgen.js       generador determinista: bosque, instituto (planYard en ambos modos), decoración
├─ server/
│  ├─ server.js / app.js          arranque, Express + Socket.IO (app.js también lo usan tests y Electron)
│  ├─ network/socketHandlers.js   eventos de red, validación y rate-limit
│  ├─ rooms/RoomManager.js, Room.js   salas, anfitrión, ajustes, bots, modo 67 (tapEye)
│  ├─ rooms/MergoCoop.js              relé de las salas del Mergo cooperativo (secreto)
│  ├─ game/Game.js                bucle autoritativo 30 ticks/s, capturas, visibilidad, snapshots 15/s
│  ├─ game/PlayerState.js, ItemSystem.js, Abilities.js
│  ├─ game/BotBrain.js, Nav.js    IA de bots y navegación BFS por plantas
│  ├─ db/statsStore.js            estadísticas
│  └─ utils/validation.js, rateLimiter.js
├─ client/
│  ├─ index.html, css/ (style.css base, night.css tema, lobby.css sala)
│  ├─ assets/ (ultra/ atlas V10, skins/v7 y v8 PNG, six-seven.wav, manifest.json)
│  └─ js/
│     ├─ main.js, net.js, store.js, settings.js
│     ├─ scenes/   BootScene (texturas), GameScene (mundo, predicción, eventos), LightScene (oscuridad)
│     ├─ systems/  Prediction, Interpolation, Input, WorldRenderer, SurfaceLight, Projection,
│     │            Atmosphere, Weather, Resolution
│     ├─ entities/ PlayerView, LogPeek
│     ├─ art/      Title, Lobby (portada/sala), Capture, Capture67, Forest, ForestCast, Cast, School, School67, Structure, Terrain,
│     │            Materials, NightArt (utilidades), textures (legado), Classic/Retro/Usher/OddPoster (67)
│     ├─ ui/       Screens, Hud, Secret67
│     ├─ chronicles/ Catalog, Chronicles, Badges, Toast, Cabin, Board (Crónicas del superviviente: logros)
│     ├─ secret/   MergoProgress, MergoMenu, MergoFight, MergoOmen, MergoDebug, MergoCoop, MergoBirds, MergoRequiem (combate secreto, sala cooperativa, atajo de los pájaros y final del Hardcore, aislado)
│     └─ audio/    Sound, MenuMusic, MapAmbience
├─ tests/            bots, sprint, pack, v6, v7, v8, integration (+ helpers)
├─ docs/             ASSET_LIST, DECISIONS, DEVELOPMENT_LOG, PROJECT_STATUS, PROMPT_EVIDENCE
├─ desktop-main.js, electron-builder.yml
└─ data/             (generado) hunted.db — no se versiona
```

### 4.1 Flujo de red y sincronización
1. **Mapa por semilla**: `game:started` envía semilla + tipo + modo + checksum. Cliente y servidor ejecutan `mapgen.js`; si el checksum no coincide, el cliente pide `map:full`.
2. **Predicción + reconciliación** del jugador local (`Prediction.js`) con las mismas colisiones y `C.getSpeed`.
3. **Interpolación** de los demás ~110 ms en el pasado (`Interpolation.js`).
4. **Snapshots personalizados** por jugador: invisibilidad, humo, refugio y escondites se aplican **en el servidor** (al monstruo no le llega la posición).
5. **Anti speed-hack**: presupuesto de inputs por tick (máx. 4). Bucle de paso fijo guiado por tiempo real (corrige el `setInterval` impreciso de Windows).
6. Los pisos superiores (mansión, Ayuntamiento) están **fuera del mapa visible** y se llega por escaleras que teletransportan: así se reutilizan colisiones, capturas y visibilidad sin capas de altura. El instituto del modo normal no usa este truco: todo está en el mismo plano.

### 4.2 Pipeline de render (cliente)
`BootScene` carga atlas y genera texturas → `GameScene` construye el mundo con `WorldRenderer` (capas por `DEPTH`) → `Projection` (sombras), `Atmosphere`/`Weather` (halos, niebla, lluvia, fuego), `SurfaceLight` (relieve WebGL) → `LightScene` (máscara de oscuridad a media resolución) → HUD en HTML. `Resolution.js` baja la resolución interna si los FPS caen por debajo de 34.

---

## 5. Evolución V1 → V11

**V1** (zip `multiplayer-game-project-claude-gracious-edison-cc1myn`, `version 1.0.0`, snapshot del 4-dic-2026) ya era un juego **completo a nivel de reglas**: salas, infección, 3 mapas (bosque, pueblo, instituto de pasillos), casas y mansión, escondites, objetos, Destello, Manada, bots, 25 tests. Su punto débil era el **aspecto**: sprites geométricos por código, menús funcionales planos, mapas legibles pero genéricos.

| Versión | Cambios principales |
|---|---|
| V1 | Base jugable completa (ver `docs/DEVELOPMENT_LOG.md` hasta 2026-12-04). |
| V2 | Ajuste de bots. |
| V3 | Sprint del monstruo limitado (2 usos de 5 s; **revertido después**: hoy es ilimitado con CD 6 s). |
| V4 | Dificultad **Fácil** para bots. |
| V5 | **Manada** restringida al monstruo inicial sin capturas, 1 vez, desde mitad de partida. Electron. |
| V6 | Dificultad general reducida; sprites originales por color de sala; optimizaciones de recorte y HUD. |
| V7 | Skins caricatura de los bocetos (42 PNG). **Hoy relegadas al modo 67.** |
| V8 | 168 PNG direccionales (4 orientaciones); bots monstruo menos agresivos, supervivientes con huida BFS. |
| V9 | Portada inspirada en el monstruo, retratos en la sala, iconos de equipo, resolución dinámica, nuevos escenarios. |
| V10 | Gran actualización gráfica: 7 atlas ilustrados (`assets/ultra/`), `Materials`/`Terrain`/`Structure`, sombras proyectadas, relieve WebGL, lluvia, humo, chispas, fluorescentes. |
| **V11** (actual, *inferido del código; los autores deben confirmarlo*) | Bosque **ilustrado por código** como referencia (`Forest.js`); reparto propio por mapa dibujado en Canvas (`Cast.js`, `ForestCast.js`: 18 personajes con oficio) en lugar de los PNG; monstruo de cornamenta y máscara geométrica en portada y sala; menús estilo cómic/Persona (`night.css`, `lobby.css`, `Title.js`, `Lobby.js`) con música propia (`MenuMusic.js`); **instituto convertido en campus** con interiores por portales; cara asomando en troncos huecos (`LogPeek.js`); **HUNTED 67** completo (ojos del cartel, cartel, ujier, voz). |

**Tendencia**: las reglas se estabilizaron pronto (V1–V5); el esfuerzo de V6–V11 ha sido casi todo **artístico y de identidad**, con ajustes de equilibrio de bots.

---

## 6. Fortalezas

- **Arquitectura sólida y defendible**: servidor autoritativo, código compartido, semilla + checksum, predicción/interpolación, snapshots filtrados por jugador.
- **Mapa determinista** validado con cientos de generaciones.
- **Profundidad de juego** notable para un proyecto de clase (asimetría de equipos, escondites, refugios, bots con niveles).
- **Identidad visual propia** en el bosque, la portada y la sala.
- **Arte por código**: sin problemas de licencias en el modo normal, coherente y versionable.
- **Accesibilidad**: reducir animaciones, alto contraste, nombres grandes, formas de equipo (● / ▲), táctil.
- Buena base documental (README extenso, decisiones, diario de desarrollo, evidencia de prompts).

## 7. Debilidades

- **Desigualdad artística entre mapas**: el bosque está muy por encima del pueblo (el instituto ya se rehízo el 13-dic con el lenguaje del bosque).
- **Documentación desfasada**: README titulado V10 y describe el instituto antiguo; `package.json` 10.0.0; ventana Electron "HUNTED v10.0"; `DEVELOPMENT_LOG.md` se corta el 4-dic (+ notas V4/V5); `PROJECT_STATUS.md` es del 24-nov; `ASSET_LIST.md` habla de V7.
- **Archivos muy grandes** difíciles de mantener: `mapgen.js` (1.333 líneas), `Game.js` (1.058), `textures.js` (1.992, en gran parte legado), `GameScene.js` (902). Estilo de código muy compacto en los módulos de arte nuevos.
- **Sin control de versiones local** (la carpeta no es un repositorio git) mientras trabajan dos agentes.
- Peso de recursos: ~22 MB de atlas + ~4 MB de PNG V7/V8 que el modo normal ya no usa.

---

## 8. Problemas técnicos detectados (2026-12-13)

| # | Problema | Gravedad | Detalle |
|---|---|---|---|
| T1 | ~~`npm test` no pasa completo~~ **RESUELTO 13-dic**: `npm install` completo → 65/65 | — | `tests/integration.test.js` falla al cargar: falta `socket.io-client` en `node_modules` (se instalaron dependencias sin las de desarrollo). 38/39 ficheros-test OK. Solución: `npm install` completo. Electron tampoco está instalado, así que `npm run desktop`/`build` fallarían. |
| T2 | ~~V2–V11 sin confirmar en git~~ **RESUELTO 13-dic**: V11 subida a GitHub (`9eefce1`) | — | Ver §3.1. |
| T3 | ~~`Math.hypot` en la generación del campus~~ **RESUELTO 13-dic**: el campus se ha eliminado; el instituto nuevo solo usa operaciones exactas | — | — |
| T4 | Versión inconsistente | Media | README V10, `package.json` 10.0.0, título de ventana v10.0, pero el proyecto es V11. |
| T5 | Recursos huérfanos | Baja | `client/assets/nightfall.png` (2,4 MB) no se referencia en ningún sitio. `skins/v7` y los `mon_*` de `skins/v8` solo los usan los tests (BootScene los filtra). Revisar antes de borrar. |
| T6 | Tests ligados a recursos legado | Baja | `v6/v7/v8.test.js` exigen los PNG antiguos; si se limpian recursos, actualizar tests. |
| T7 | Aviso `MODULE_TYPELESS_PACKAGE_JSON` | Baja | Los tests importan `client/js/art/Cast.js` (ESM) desde un paquete CommonJS. Solo es un aviso. |
| T8 | `room:eye` sin rate-limit | Baja | Solo afecta al anfitrión en la sala; aceptable, pero incoherente con el resto de eventos. |
| T9 | Atlas PNG pesados | Baja | 7 × ~3 MB (1254²). Se podrían comprimir (pngquant/WebP) sin pérdida visible para acelerar la carga. |
| T10 | Modo 67 con caricaturas de personas reales | A valorar | Elon Musk, El Xokas, Mbappé, Pedro Sánchez, "Anotop at" (Feijóo), La Falete. Es oculto y humorístico, pero en una entrega/publicación conviene valorar el riesgo de imagen de personas reales. Decisión de los autores. |
| T11 | Sin reconexión | Conocido | Si se cae la conexión se sale de la sala (documentado en README). |
| T12 | ~~El instituto (campus) no cargaba~~ **RESUELTO 13-dic** | — | `Weather.js` recorría `h.doors` de las fachadas del campus, que no tenían puertas: la partida se quedaba en «Generando…». Desaparece con el instituto nuevo (todo pabellón tiene `doors`). |
| T13 | Los bots capturan poco | Baja | En simulaciones de 60 s con 5 bots (bosque e instituto) hay 0–1 capturas: es el ajuste de la V8 (monstruos menos agresivos), no del mapa. Revisar si se quiere más presión en partidas solo con bots. |

---

## 9. Convenciones técnicas

### 9.1 Generales
- Valores de juego **solo** en `shared/constants.js`.
- Nuevos estados de jugador → flag en `C.F` y tenerlo en cuenta en `C.getSpeed` si afecta a la velocidad (servidor y predicción deben coincidir).
- Nuevos eventos de red → validar en `socketHandlers.js`, rate-limit, documentar en README §10.
- Interfaz en HTML/CSS; mundo en Phaser.
- Las comprobaciones de modo 67 deben ser explícitas y locales (`mode === '67'`, `scene.secret67`).

### 9.2 Determinismo del mapa
`mapgen.js` debe dar el mismo resultado en cualquier motor: solo `+ - * /`, `Math.sqrt`, `floor`, `round`, `abs`, `min`, `max` y el `rng` con semilla. Nada de `sin/cos/pow/hypot/exp/log` ni `Math.random`. La decoración puramente visual del cliente sí puede usarlos.

### 9.3 Arte
- Una textura nueva se registra con clave propia; si es temporal de la escena, eliminarla en `shutdown` (patrón `make()` de `School.js`).
- Respeta `Settings` (reducir animaciones) y el modo Canvas.
- Nada de arte del modo normal dentro de los módulos de 67 ni al revés.

---

## 10. Prioridades hasta la entrega (18-dic) — propuesta

Orden recomendado (pendiente de validar con los autores):

1. **Base segura**: ✅ dependencias y tests (65/65); ✅ git local enlazado. ✅ V11 subida a GitHub (`9eefce1`).
2. ~~Pueblo en ruinas al nivel del bosque~~: el pueblo se eliminó el 14-dic.
3. **Instituto**: ✅ rehecho desde cero (13-dic). Pendiente: probarlo en una partida real de 4–6 personas y ajustar distancias si un equipo domina.
4. **Pulido multijugador**: partidas reales de 4–6 personas en LAN, revisar equilibrio en los mapas rehechos, errores visibles.
5. **Coherencia y limpieza**: versión V11 en todas partes, recursos huérfanos, decisión sobre T10.
6. **Documentación de entrega**: README actualizado, `DEVELOPMENT_LOG` V6–V11, `ASSET_LIST`, `PROJECT_STATUS`, capturas, evidencia de prompts.
7. **Build de escritorio** final y prueba en un PC limpio.

Regla de tiempo: a partir del **miércoles 16** solo correcciones y documentación (congelar contenido).

---

## 11. Documentación del proyecto

| Archivo | Uso |
|---|---|
| `AGENTS.md` | **Este archivo.** Contexto vivo para agentes: estado, decisiones, registro. |
| `CLAUDE.md` | Puntero a este archivo para Claude Code. |
| `README.md` | Documentación para usuario/profesor (cómo jugar, arquitectura, red). |
| `docs/DECISIONS.md` | Decisiones técnicas con alternativas y motivos. |
| `docs/DEVELOPMENT_LOG.md` | Diario de desarrollo (evidencia académica). |
| `docs/PROMPT_EVIDENCE.md` | Evidencia de los prompts usados. |
| `docs/ASSET_LIST.md` | Origen y licencia de cada recurso. |
| `docs/PROJECT_STATUS.md` | Estado resumido. |

---

## 11b. TRABAJO EN CURSO (léelo si retomas la tarea)

Sin tareas en curso. El último cambio terminado figura en la sección 12.

## 12. Registro de trabajo compartido

Formato: `### AAAA-MM-DD — Agente — Título` + qué se pidió, qué se hizo, archivos, pruebas, pendientes. Lo más reciente arriba.

### 2026-12-18 — Claude Code — README con capturas y sin versiones
- README titulado «HUNTED» (sin V10), sin el historial V3–V10, con enlace al juego desplegado y cinco capturas en `docs/capturas/` (título, sala de partida rápida, Crónicas, bosque e instituto; 1280×720, sacadas con Brave sin ventana y `?render=canvas` para que no baje la resolución). Las Crónicas de la captura llevan 16 logros de ejemplo puestos en el navegador de prueba. `package.json` pasa a 1.0.0 y la ventana de Electron se llama «HUNTED». `npm test` 100/100.

### 2026-12-18 — Claude Code — Presentación fuera del repositorio e informe técnico
- **Petición**: tras exponer, quitar la presentación del GitHub y preparar un **informe en PDF** del juego (en primera persona de Daniel y Manel, cabecera «Daniel Chorro y Manel Molinera · DAM2B») con tecnologías, base de datos, login y conexiones, dónde van los logros y partes importantes del código.
- **Hecho**: `docs/presentacion/` (PDF, `build.js` e imágenes) se quita del repositorio (`git rm --cached`; la copia local se conserva y la carpeta queda en `.gitignore`). El historial no se reescribe, así que las versiones antiguas siguen en commits anteriores. El informe de 5 páginas **no se ha subido** (se entrega aparte): explica que HUNTED **no tiene login** (identificador aleatorio por conexión y apodo limpiado en servidor), cómo funcionan las conexiones (Socket.IO, ack con tiempo máximo, validación, límite de frecuencia, sala guardada en el servidor), que la base de datos SQLite (`games` y `game_players`) solo guarda el historial de partidas para las estadísticas de Créditos (`/api/stats`), y que los **logros** (Crónicas) viven en `localStorage` del navegador (`hunted.chronicles.v1`), no en la base de datos.

### 2026-12-15 — Claude Code — Superviviente de Cómo jugar mira de frente
- Cejas suaves y arqueadas (curva) para una expresión más calmada; el resto de la cara no cambia. `HelpScene.js`: la cabeza deja de estar girada hacia la luna: cara, ojos, cejas, nariz, boca y orejas simétricos, sin inclinación. Mismo personaje, sombrero y cuerpo.

### 2026-12-16 — Claude Code — PDF con las capturas del gorro nuevo
- Comprobado en el navegador que el gorro de Vega se ve bien en Cómo jugar, Historia del monstruo y Crónicas. Capturas de esos tres menús (`docs/presentacion/img/menu-ayuda.jpg`, `menu-historia.jpg` y `menu-cronicas.jpg`) rehechas y PDF regenerado.

### 2026-12-16 — Claude Code — Gorro de Vega sin «hueco»
- El óvalo azul oscuro (`#154869`) sobre el ala del gorro parecía el hueco por donde entra la cabeza, y daba la impresión de gorro mal puesto. Se ha quitado en las tres versiones de la misma cabeza: `chronicles/Keeper.js` (Crónicas), `story/Camp.js` (Historia del monstruo) y `art/HelpScene.js` (Cómo jugar). El ala queda como una sola superficie con la copa encima.

### 2026-12-16 — Claude Code — Mano de Vega en las Crónicas
- `client/js/chronicles/Keeper.js` (`hands`): la palma (el óvalo alargado) se dibujaba **delante** de la pieza y la cruzaba. Ahora va **detrás** (debajo de la pieza, que descansa sobre ella) y solo quedan por delante el pulgar y los tres dedos. Comprobado con un sobre sellado y con una insignia.

### 2026-12-16 — Claude Code — Grabado de la aldea del libro (casas flotando)
- `client/js/story/Engravings.js`, función `village`: las casas se dibujaban sobre las copas de los pinos y los huecos entre ellos dejaban ver el fondo, así que parecían flotar. Ahora hay una loma al fondo (donde se apoyan las dos casas pequeñas) y otra delante (para la grande) en el mismo tono de tinta. Afecta a la página 1 y a la cubierta del libro; no cambia el resto de grabados.

### 2026-12-16 — Claude Code — Presentación solo de HUNTED y un único PDF
- **Petición**: quitar del repositorio la presentación con «Llista de la compra» (no tiene que ver con el juego) y dejar **un único PDF**.
- **Hecho**: `build.js` genera por defecto la presentación **solo de HUNTED** (12 diapositivas, unos 4 min 45 s); con `FULL=1` se añade la parte de la app (16 diapositivas). En el repositorio queda solo `docs/presentacion/HUNTED_presentacion.pdf` (versión de HUNTED); el `.pptx` se ha quitado y está en `.gitignore` (se regenera con `build.js`; el PDF se saca con LibreOffice sin ventana). Las versiones antiguas siguen en el historial de git (no se ha reescrito).

### 2026-12-16 — Claude Code — Presentación: «Aprendizaje obtenido»
- La última diapositiva («Lo que nos llevamos») pasa a ser «Aprendizaje obtenido», con cuatro tarjetas: animaciones con IA, escenarios y mecánicas, trabajo en grupo y supervisar lo que genera la IA. `.pptx` y `.pdf` regenerados.

### 2026-12-16 — Claude Code — Presentación: latencia y PDF
- Cifras de latencia de los autores en la diapositiva del hosting: **250 ms** con el servidor fuera de Europa y **35 ms** en la región EU (`LAT` en `build.js`). Se añade `docs/presentacion/HUNTED_presentacion.pdf`, generado con LibreOffice sin ventana (`soffice --headless --convert-to pdf`, perfil aparte para no tocar el del usuario). Revisadas las 16 páginas renderizadas: sin desbordes ni solapes.

### 2026-12-16 — Claude Code — Presentación: menús con fotos y reparto de las IA
- La diapositiva «Los menús del juego» (antes «Ahora, los menús en directo») pasa a estar **antes del vídeo** y lleva una captura de cada menú (principal, sala, Cómo jugar, Historia, Crónicas y Ajustes; `img/menu-*.jpg`, sacadas de la versión actual) para enseñarlos después en la página con sus animaciones. El PowerPoint queda en unos 5 min 50 s.
- «Cómo trabajamos con IA» añade qué hizo cada una según este registro: **Codex** = animación y menús (menús animados, escenas de captura/transformación/podio/escapes, Historia del monstruo, refugio de las Crónicas, música y ambiente); **Claude Code** = reglas, mapas y servidor (generador de mapas, Ritual, maderas, objetos, bots, combate de Mergo, sistema de Crónicas, pruebas y documentación). Orden final: … Qué es HUNTED · Personajes · Mergo · Menús · Vídeo · Tres carpetas · Problemas · Hosting · IA · Cierre.

### 2026-12-15 — Claude Code — Presentación: nuevo orden de las diapositivas
- Orden de HUNTED: De la idea al juego · Qué es HUNTED · Diseño de personajes · Mergo · vídeo de la jugabilidad (tras todas las capturas del juego) · Tres carpetas · Cuatro problemas reales · Hosting · IA · Cierre · menús en directo.

### 2026-12-15 — Claude Code — Presentación: tecnología principal de cada cosa
- Diapositiva 9 («Tres carpetas, una idea»): cada carpeta lista sus tecnologías con su función: `client/` = Phaser 3 (motor gráfico), Canvas 2D (personajes y arte con código) y HTML + CSS (menús y marcador); `shared/` = JavaScript, constantes y generador de mapas; `server/` = Node.js + Express, Socket.IO y SQLite. Se quitó la fila suelta de iconos. Notas ampliadas.

### 2026-12-15 — Claude Code — Diapositiva del vídeo de la presentación
- Sin la captura de fondo: queda el botón de reproducir y el texto «A continuación, el vídeo de la jugabilidad». `build.js`, diapositiva 8.

### 2026-12-15 — Claude Code — Alto visible en iPhone (franja inferior y menús cortados)
- **Síntoma** (iPhone, Safari y Brave, horizontal): una franja inferior (la barra del navegador, teñida con `theme-color`) tapaba la parte baja de los menús y de la sala. **Causa probable** (sin iPhone para comprobarlo): `inset: 0`, `100vh` y las unidades `vh` miden el área «grande» del navegador, sin descontar esas barras; `visualViewport` da el área que de verdad se ve.
- **Arreglo**: `client/js/ui/Viewport.js` (nuevo, montado el primero en `main.js`) mide el área visible (`visualViewport` × escala, con respaldo `innerWidth/Height`) y publica `--app-w`, `--app-h` y `--vh` (1 % del alto visible) en `<html>`, además de `data-short` (alto ≤ 440 px) y `data-tiny` (≤ 340 px). Se actualiza con `resize`, `visualViewport.resize`, `orientationchange`, `pageshow` y al volver a la pestaña (con reintentos, porque iOS avisa tarde), y avisa con un `resize` sintético para que Phaser, la sala y el combate se reajusten. `html/body`, `#game`, `#ui`, el lienzo de Phaser y las capas a pantalla completa (combate de Mergo, su sala, velo, recompensa) usan `var(--app-h, 100%)`; todas las unidades `vh` de los CSS pasan a `calc(var(--vh, 1vh) * N)`; `GameScene`, `LightScene`, `Resolution`, `Toast` y `MergoFight` leen `appSize()` en vez de `innerWidth/innerHeight`. Sin las variables todo cae al comportamiento anterior; en escritorio y Android coinciden con la ventana (comprobado: 768 = 768).
- **Compactación** (`css/mobile.css`, ahora por `data-short`/`data-tiny` y no por `@media`, que miden la ventana): HUD táctil más pequeño y pantallas con cartel (Ajustes, Créditos, Unirse…) con menos aire arriba y un panel compacto para que quepan sin desplazarse. Cómo jugar sigue desplazándose (es largo).
- **Comprobado** en el navegador integrado simulando un área visible de 364 y 320 px de alto (`visualViewport.height` forzado) en 932×430: menú, sala, Unirse, Ajustes, Créditos, Historia, Crónicas y partida (HUD de escritorio y táctil) caben sin cortes. `npm test` 100/100. **Pendiente**: probarlo en un iPhone real (Safari y Brave, giros y barras que aparecen/desaparecen); los `@media (max-height)` antiguos de otros CSS siguen midiendo la ventana.

### 2026-12-15 — Claude Code — Presentación final rehecha (≤ 6 min de diapositivas)
- **Petición**: revisar y mejorar el PowerPoint: quitar el «HUNTED» del pie solo en las diapositivas de la lista de la compra; simplificar los errores (cuatro bugs representativos, sin código); hosting y latencia (cambio a región EU); diapositiva de personajes; diapositiva de Mergo sin destripar; funcionalidades y evolución sin saturar. 15 min en total, ≤ 6 de PowerPoint; menús en directo y jugabilidad en vídeo.
- **Hecho** (`docs/presentacion/build.js` → `HUNTED_presentacion.pptx`, 16 diapositivas, ≈ 5 min 45 s con las notas): portada · Llista de la compra (portada, cómo está hecha y vídeo, con una plantilla `CONTENIDO_APP` sin el pie «HUNTED») · portada de HUNTED · De la idea al juego (V1 frente a hoy + línea de tiempo) · Qué es HUNTED (tres mapas y cuatro ideas) · vídeo de la jugabilidad · Tres carpetas + tecnologías · Diseño de personajes (`img/personajes.png`, hecho con `paintActor`) · Mergo (`img/mergo.png`, fotograma real del combate) · Cuatro problemas reales (tirones en Windows, mapa que no cargaba, bots demasiado buenos, jugador más lento) · Hosting y latencia · Cómo trabajamos con IA · Lo que nos llevamos · menús en directo.
- **Recortes**: se quitaron las diapositivas de tecnologías, mapa por semilla y «El arte» (su contenido pasa a notas o a otras diapositivas) para entrar en el tiempo.
- **Latencia**: no hay cifras reales de antes/después. `LAT` (arriba en `build.js`) vale `null`, así que la diapositiva dice «alta» y «baja»; para mostrar milisegundos, poner `const LAT = { before: …, after: … }` y regenerar. Regenerar: `npm install pptxgenjs react react-dom react-icons sharp image-size` en una carpeta aparte y `NODE_PATH=<carpeta>/node_modules APPLY_THEME=<skill pptx>/scripts/apply_theme.js node docs/presentacion/build.js`.
- **Comprobado**: archivo válido, nada fuera de las diapositivas ni textos solapados (estimado). **No se ha visto renderizado** (no hay PowerPoint ni LibreOffice en este equipo): abrirlo y retocar lo que se vea raro.

### 2026-12-15 — Claude Code — Lluvia de las Crónicas rota (sonido entrecortado)
- **Causa**: la lluvia de `Board.js` encadenaba ráfagas de `synth.noise` de 4,2 s, pero el búfer de ruido (`Sound.js`) dura 2 s y no se repite: cada ráfaga se cortaba a los 1–2 s (con un volumen aún alto) y las siguientes se solapaban, así que sonaba a golpes de ruido sin sentido.
- **Arreglo**: `synth.loopNoise({filter, freq, q, vol, fade})` (nuevo, `Sound.js`) es ruido continuo con el búfer en bucle y fundido de entrada y salida; devuelve una función para apagarlo. La lluvia usa dos capas (paso bajo 1250 Hz y siseo agudo) y se apaga con fundido al salir. `synth.noise` no cambia, así que el resto de sonidos queda igual. Comprobado que arranca sin errores y los dos bucles se crean; **no he podido escucharlo**: conviene confirmar el volumen a oído.

### 2026-12-15 — Claude Code — Dos logros secretos del 67 (Crónicas: 26 → 28)
- **Petición**: «¿HUNTED?» (clics en los ojos del menú → menú 67) y «67» (en la sala, 6 toques al ojo izquierdo y 7 al derecho), ambos secretos y sellados, con icono y aviso propios; sin tocar las activaciones ni las mecánicas del 67.
- **Hecho**: `Catalog.js` añade `interrogante` («¿HUNTED?», rara) y `seisiete` («67», épica), cat. `secretos`, `secret: true`; `Badges.js`, un icono para cada uno (máscara de cornamenta con los ojos cerrados y un «?»; la luna que mira con el «67»). Enganches mínimos con los eventos existentes: `Mode67.activate()` llama a `Chronicles.unlock('interrogante')` tras la revelación (3,1 s) y `Secret67.syncSecret` lo hace con `seisiete` solo para el anfitrión (quien pulsa los ojos; los invitados solo ven la animación) y **no** al crear la sala desde el menú 67 (ahí no hay toques). Aviso, guardado y porcentaje son los de siempre (`total()` sale del catálogo: 28).
- **Notas**: quien ya tenía la bufanda la conserva, pero su porcentaje baja de 100 % hasta conseguir los dos nuevos. Con `?debug` no se concede nada (regla general). Test del catálogo actualizado. Comprobado en el navegador: 0/28, 11 sobres sellados, desbloqueo con 2/28 · 7 %.

### 2026-12-15 — Claude Code — Aviso de poner maderas para el superviviente
- Al acercarse a una puerta libre con maderas en la mochila, el superviviente ve ahora «F · Poner maderas en la puerta» (antes el aviso solo existía para el monstruo). Sin maderas no aparece. El aviso de romper (E mantenida) sigue siendo solo del monstruo. `GameScene.js` (bloque de la pista de objeto cercano). Comprobado en partida forzando `pk`.

### 2026-12-15 — Claude Code — Botón de pausa junto a la insignia
- El botón de pausa tapaba los avisos de sucesos. `PauseMenu.js` lo mete ahora en un contenedor `.hud-left` con la insignia de equipo (misma fila, a su derecha) y `pause.css`/`mobile.css` lo dimensionan (30 px en móvil compacto). Los avisos vuelven a su sitio. Comprobado en partida.

### 2026-12-15 — Claude Code — Ajustes finales: móvil, pantalla completa, vertical, tecla F y ayudas
- **Petición** (fase de solo correcciones, juego ya desplegado): interfaz demasiado grande en iPhone (Safari y Brave), pantalla completa en iPhone, sustituir el formato vertical por un aviso sencillo, tecla F de las maderas y actualizar Cómo jugar y «¿Qué es esto?» del 67. Antes se avanzó la rama local a `origin` (8 commits de Codex/Dani: pausa, Cómo jugar, etc.).
- **Móvil horizontal**: `client/css/mobile.css` (nuevo, cargado el último). Solo con `body.touch` y `max-height: 440px`: insignia de equipo, temporizador, contador, minimapa, marcador del Ritual, aviso de sucesos, botones de acción (44/54 px), estado, joystick (98 px) y avisos más pequeños. El escritorio no usa `.touch` ni tiene tan poca altura. Comprobado a 844×390.
- **Pantalla completa** (`Screens.js`): API estándar con respaldo `webkit*`. iOS no permite pantalla completa a las páginas web: en iPhone el botón sigue visible y explica «Compartir → Añadir a pantalla de inicio» (la etiqueta `apple-mobile-web-app-capable` ya existía y la abre sin barras); si ya está instalada, el botón se oculta. En Android no cambia nada. Sin probar en un iPhone real.
- **Vertical**: el aviso `#rotate` (`index.html`, `style.css`) es ahora una pantalla simple con el logo, un icono de móvil tumbado y «Gira el dispositivo» (sin animación). Se muestra con `orientation: portrait` + `pointer: coarse`, así que en móviles y tabletas tapa todo lo demás. **No he borrado** las composiciones verticales del arte (`Lobby.js`, `HelpScene.js`, `JoinScene.js`, etc.): siguen siendo el diseño de las ventanas estrechas de escritorio y borrarlas arriesgaba regresiones.
- **Tecla F**: la pista de la puerta (`Hud.js`) decía «E · Poner maderas»; ahora F. Romper maderas sigue siendo E mantenida 4 s.
- **Ayudas**: Cómo jugar añade ESC/pausa, aclara la E mantenida y el consejo de iPhone. «¿Qué es esto?» del 67: F para las maderas, el instituto es el mismo plano que el normal (no «pasillos largos»), mismo Ritual y anti-acampada, y no cuentan Crónicas ni secretos. Sin cambios de mecánicas.
- **Pruebas**: `npm test` 100/100. **Pendiente**: probar en un iPhone real (tamaños, barra de Safari, instalar en inicio) y otros móviles.

### 2026-12-15 — Codex — El refugio de las Crónicas
- Reconstrucción visual limitada al expositor. Cabin.js pinta el paisaje, la lluvia, la mesa y el farol. Keeper.js dibuja a Vega e interpola la recogida de la pieza y el movimiento de la cabeza. Specimen.js monta los grabados de Badges.js en nuevos aros y usa un único sobre para todos los secretos bloqueados.
- Board.js guarda la relación entre botones y fichas en un WeakMap. No incluir identificador, nombre, categoría ni rareza de los secretos sin descubrir en atributos, texto, imágenes o sonidos. El perfil de movimiento reducido usa poses fijas. Los estilos de pantalla están en chronicles.css.
- Sin cambios en Catalog.js, Chronicles.js, las notificaciones, la recompensa, el modo 67 ni otros menús. npm test 100/100 antes y después. Brave con perfil aislado, 26 fichas en siete tamaños, sobres idénticos, alternancia de bufanda, Escape y Volver.

### 2026-12-15 — Claude Code — Crónicas del superviviente (logros) y bufanda de Aldren
- **Petición**: sistema completo de logros en una sección nueva del menú, «Crónicas del superviviente»: escena propia (el superviviente azul en una cabaña frente a un tablón de insignias), 20–30 logros con icono ilustrado propio (sin emojis), rarezas, contador, secretos ocultos del todo, sin revelar al jefe secreto, notificación animada con sonido que no estorbe, guardado persistente, válido en solitario y multijugador, sin contar acciones de depuración, y al 100 % la bufanda de Aldren (solo estética) con animación. Modular. Sin tocar el 67.
- **Módulos** (`client/js/chronicles/`):
  - `Catalog.js`: los 26 logros. Cada uno con id, nombre, descripción, categoría, rareza y `secret`; los que dependen del resultado de una partida llevan `end(ctx)`.
  - `Chronicles.js`: guardado (`hunted.chronicles.v1`: `got`, `maps`, `scarf`, `wear`, `seen`), `unlock`, `gameEnded`, eventos y bufanda. `DEBUG` = `?debug`.
  - `Badges.js`: una ilustración por logro y medallón según la rareza (bronce, plata, oro viejo, carmesí). Las bloqueadas se ven en ceniza; las secretas, como sobre lacrado con las astas.
  - `Toast.js`: notas clavadas abajo a la izquierda, sin clics, con campanilla según la rareza. Esperan si hay un combate de Mergo en curso y se acortan si se acumulan. Al 100 %, la escena de la bufanda: cae ondeando y se anuda al superviviente, con el motivo del réquiem.
  - `Cabin.js` (escena) y `Board.js` (pantalla): puerta que se abre y se cierra con crujido, lluvia, relámpagos, farol, vela, polvo, nota de detalle, interruptor de la bufanda y el superviviente girando la cabeza hacia la insignia señalada.
  - Estilos en `client/css/chronicles.css`.
- **Logros**: supervivencia (Primera noche, Primera luz, Contra todo pronóstico, Nadie se queda atrás, Tres caminos, Segunda oportunidad, Luz cegadora, Lo que la campana recuerda, Ni un paso más), el Ritual (La primera ofrenda, Portador de reliquias, Muchas manos), infección (Primera presa, Cambio de bando, La manada crece, El bosque es mío), historia (Ecos del pasado; secreto: Lo que el fuego ocultó), secretos (Curiosidad peligrosa) y, todos secretos, lo de Mergo (Más allá de la hoguera, El cazador cazado, Desafiando a la muerte, Descanso eterno, Unidos contra la oscuridad, Sin margen de error, Hasta el último aliento).
- **Cómo se consiguen**:
  - Partida normal: `Screens.showEnd` → `Chronicles.gameEnded(summary, id, durante)`. Destello, Botiquín y Campanario se apuntan en `store.chronDuring` (`GameScene`) y cuentan al terminar. «Escapar» exige ganar como superviviente inicial sin que la partida acabe porque se van los demás.
  - Libro (`Reader.js`): página quemada y última página.
  - Pájaros (`MergoBirds.js`).
  - Mergo (`MergoFight.chronicle()` al mostrar la tarjeta, y `despertar` al empezar). No cuentan los combates lanzados con `debug`. «Sin margen» se rompe con cualquier golpe recibido, también como invitado.
- **Antitrampas**: con `?debug` no se concede nada. El servidor marca `this.debugged` en cuanto se usa un comando de `debug` (salvo `info`) y lo manda como `summary.debugged`. HUNTED 67 no cuenta. El desbloqueo es del navegador: el servidor se fía (es un secreto estético).
- **Bufanda** (solo superviviente, nunca en el 67): `paintActor(…, extra)` admite `{ scarf: true }` (`Cast.js`). Va al cuello, con una punta que cuelga del lado contrario a la cara.
  - En red: `room:create/join/quick {scarf}` → `Room.addPlayer(…, {scarf})` → `scarf` en el reparto de `game:started` → `PlayerView`. El Señuelo copia la del dueño para no delatarse.
  - En el combate de Mergo la lleva tu superviviente.
  - `game:bell` añade `byId`.
- **Pruebas**: `tests/chronicles.test.js` (reglas, depuración, 67, abandono, Tres caminos, recompensa única, catálogo con ilustración por logro y sin nombrar al jefe fuera de los secretos, bufanda en el reparto y `debugged`) → `npm test` 100/100. En el navegador integrado: pantalla, tablón, sellados, nota, avisos, recompensa al 100 %, bufanda en la partida real (y no como monstruo), partida terminada con `ritualWin` sin ningún logro y combate de Mergo con avisos al final. **Pendiente**: escuchar la lluvia y las campanillas, móvil en vertical, la bufanda en el podio (no se ha tocado) y equilibrio de algunos requisitos con personas.

### 2026-12-15 — Claude Code — Colisiones del superviviente y réquiem de Aldren (final del Hardcore)
- **Petición**: (1) algunas balas atravesaban parte del cuerpo sin dañar: revisar zonas de impacto y su correspondencia visual, con margen de bullet hell, en solitario y cooperativo; (2) cinemática final exclusiva del Hardcore, amarga y emotiva, conectada con el libro: Mergo se derrumba, la máscara se rompe, la maldición sale y se ve un momento la silueta humana de **Aldren**, que desaparece en paz y deja su **bufanda carmesí**. Música melancólica, adaptada a 1–4 supervivientes y a quién sigue en pie. Sin revelar la página quemada (cap. V). Sin tocar menús, otras dificultades ni el 67.
- **Colisiones** (`MergoFight.js`): antes solo contaba un punto de 6 px en el pecho y el sprite mide ≈46×68 px, así que las balas por la cabeza o los costados no hacían nada. Ahora la zona es una **cápsula** de la cabeza a la cadera (`BODY`: de −24 a +5 px de los pies, radio 10) y las balas cuentan con el 70 % de su radio (`GRACE`): rozar el borde del dibujo no duele, cruzar el cuerpo sí. Los rayos se miden contra cabeza, pecho y cadera. Las áreas en el suelo (golpes, gotas, sellos) siguen midiéndose en los pies, como su círculo. El superviviente se dibuja un 9 % más pequeño (`ACTOR` 80 px en vez de 88); brazos y trabuco escalan con él (`ACT_SC`, `ACT_K`). El punto blanco marca ahora el centro del cuerpo y, con balas cerca, asoma el contorno tenue de la cápsula. En depuración («Ver zonas de impacto») se dibujan la cápsula de cada jugador y el radio útil de cada bala. Igual para todos los jugadores del cooperativo (lo decide el anfitrión).
- **Réquiem** (`client/js/secret/MergoRequiem.js`, estado `requiem`, ≈27 s; enganches en `bossDown`, `update`, `guestUpdate`/`onDown`, `render`, `drawHud`, `drawPlayer`, `key`, `drawSky`): el Hardcore no pasa por `dying`.
  - 0–4,5 s: Mergo se desploma; las manos se aferran al borde, arañan y resbalan; grietas, sacudidas y la cámara se acerca.
  - 4,5 s: la máscara estalla; los ojos se apagan como brasas; silencio y viento.
  - De la nube sale la silueta de Aldren (capucha, capa, bufanda), baja hasta el borde y se arrodilla con las manos en el suelo; la maldición se va en hebras.
  - 8,2 s: suena la campana del pueblo (en el libro es lo único que le devolvía algo de sí mismo); la luna roja palidece y un haz baja hasta él. Los supervivientes vivos guardan el arma y se acercan en arco.
  - El primero en pie dice «…Aldren.», como la mujer del capítulo VI. Él alza la cabeza, se levanta y tiende la mano al más cercano (su farolillo se aviva): esta vez no se extiende la oscuridad.
  - Se deshace en luz de abajo arriba; los caídos del cooperativo aparecen como siluetas pálidas y se van con él en motas azules.
  - La bufanda cae y queda en el suelo; la cámara se acerca a ella. Título sobrio: «ALDREN · El guardián descansa · «No siempre fue un monstruo.»» (frase del cap. VIII). Fundido y tarjeta «EL GUARDIÁN DESCANSA».
  - **Bufanda** (ajuste posterior de Dreex): rodea el cuello justo bajo la capucha, curvada y sin pasar de los hombros, con la vuelta de atrás asomando, nudo a un lado, una punta larga que ondea y otra corta; al caer sale de esa altura.
  - **Música** propia: re menor lenta (celesta, colchón y chelo) que resuelve en re mayor cuando la bufanda toca el suelo; la del combate se corta en seco.
  - **Red**: todo depende de `stateT`. El anfitrión mueve a todos y cada invitado al suyo; sonidos, música y partículas son locales, y un momento que llega más de 0,8 s tarde (pestaña dormida) se omite. El anfitrión reenvía el estado final a los 0,5 y 1,5 s, por si se pierde el último mensaje.
  - **Saltar**: Enter, solo si ya se había vencido antes en Hardcore y, en cooperativo, solo el anfitrión. No se puede pausar. Con movimiento reducido no hay cámara ni temblores y hay menos partículas.
- **Pruebas**: `npm test` 97/97. Hay una prueba intermitente previa, ajena a este cambio: «objetos: recoger…» depende de cómo caen los objetos en el mapa aleatorio. En el navegador integrado: balas en distintas posiciones (cabeza y pecho dañan, rozar el borde no), solitario con todos los planos revisados, saltar y reintentar, y cooperativo con el invitado caído. Regresión del combate normal, Difícil y Hardcore sin errores. **Pendiente**: escuchar la música y la mezcla de la escena (no se ha podido oír), y probarlo jugando con personas.

### 2026-12-15 — Claude Code — Hardcore de Mergo, Manada sin solapes y secreto de los pájaros
- **Petición**: dificultad **Hardcore** en solitario y cooperativo, desbloqueada al vencer en Difícil; el rótulo «MODO DIFÍCIL» de la sala pasa a ser un selector; en Hardcore el anfitrión puede invitar a quien no lo haya superado; evolución del combate (no solo números), música que se intensifica fase a fase, rostro que se desfigura. Corregir mini Mergos superpuestos en la Manada. Easter egg en la portada: tres pájaros distintos graznan y, al tercero, Mergo reacciona, le arden los ojos y se desbloquea el Difícil (atajo de pruebas; sin Hardcore ni victorias ficticias, sin pistas). Respetar lo de Codex; nada de 67.
- **Progreso** (`MergoProgress.js`): campos `core` y `bestCore`. `win(hard, s, core)`: vencer en Difícil o Hardcore da `core`; el mejor tiempo del Hardcore va aparte. `unlockHard()` solo pone `hard` (lo usa el atajo).
- **Sala** (`secret/MergoCoop.js`, estilos al final de `mergo.css`): con el Hardcore desbloqueado (y siendo quien decide) el rótulo es un `radiogroup` de dos palabras con el mismo aspecto: la activa arde (el Hardcore late en carmesí) y la otra queda en ceniza; flechas ←/→ también cambian. La elección se recuerda (`hunted.mergo.mode`). **Servidor** (`server/rooms/MergoCoop.js`): cada sala tiene `mode` (`hard`/`core`); `mergo:create {hard, core, mode}`, `mergo:join {hard, core}` (en `core` entra cualquiera), `mergo:mode` (solo anfitrión; no baja a Difícil si hay alguien sin él) y `mergo:peek` (lo usa `Screens.js` en «Unirse a partida»: si el código es de una sala de Mergo, abre esa sala; así entra quien no tiene ni el botón). Si un anfitrión Hardcore se va, manda otro que lo tenga o la sala pasa a Difícil. `mergo:started` lleva `mode`.
- **Combate** (`MergoFight.js`, `core` = Hardcore, siempre con `hard`): `MODES.core` (560 de vida, 3 corazones, velocidad ×1,3, pausas 0,44, 4 fases al 75/50/25 %, Manada 22/28) y `coopCfg(n, core)` con el mismo escalado. Fase IV «CONSUMIDO» con rótulo glitch y un corazón por superviviente al entrar. Ataques: **Llanto de sangre** (`weep`, balas curvas `curve` y gotas que revientan), **Las fauces** (`maw`, la mandíbula se abre y bajan muros con un hueco que serpentea, aviso `gap`), **El eclipse** (`eclipse`, runas en el borde que disparan al centro con hueco del lado de cada jugador), **Astas cruzadas** (`crossfire`, rayos que se cierran y se abren con escupitajos por el pasillo), **combinaciones** (`combo` + `parallel`, dos ataques a la vez; parejas en `COMBOS`, como mucho una con manos) y **espasmos** en la fase IV. Balas `curse` (núcleo negro, anillo carmesí). El abanico de la fase III/IV es de maldición. Oscuridad 0,7 en la III y 0,42 en la IV. La música del Hardcore va en `playCoreStep` (140→174 ppm; capas por fase hasta bombo continuo, bajo distorsionado, tritonos y platos).
- **Rostro** (`drawCurse`, según `B.decay` = vida perdida, calculado igual en anfitrión e invitados): lágrimas de brea, grietas en las dos mitades, herida en la mejilla con carne que late, venas, mandíbula rajada (abierta del todo en Las fauces), tercer ojo y, al final, tics, sacudidas e imagen fantasma; el eclipse se come la luna. Red: `B` añade `spasm` y `maw`; las balas, tipo por índice (`BULLET_KINDS`) y `curve`.
- **Manada** (todas las dificultades): las crías aparecen en el hueco más despejado, se separan con más fuerza, frenan junto al jugador y un último pase reparte cualquier solape (`MINION_GAP` 48 px); se pintan de atrás adelante. Antes podían quedar a 0 px; ahora, ≥ 46.
- **Pájaros** (`art/MenuBirds.js` para el dibujo, `secret/MergoBirds.js` para la lógica; enganche en `MergoMenu.js` y `Title.js`): los 9 pájaros de la portada se sobresaltan y graznan; con el tercero distinto (15 s de margen entre toques) Mergo se estremece y le arden los ojos 3 s, y se desbloquea el Difícil. Los controles del menú tienen prioridad; la caja vacía del panel no tapa a los pájaros. Sin pistas en pantalla.
- **Depuración**: casilla de Hardcore, botón «Hardcore», «Fase 4» y los ataques nuevos en «Lanzar».
- **Pruebas**: `npm test` 97/97 (nuevas: progreso del Hardcore y del atajo; salas Hardcore con invitado sin desbloqueos, `mergo:mode`, `mergo:peek` y herencia del anfitrión). En el navegador integrado: secreto de los pájaros con clics reales, selector, Hardcore en solitario por las cuatro fases y sus ataques, victoria y mensaje de desbloqueo en Difícil, Manada sin solapes, y cooperativo Hardcore con un invitado sin nada desbloqueado que entra por «Unirse a partida» (balas curvas, fauces y final sincronizados). **Pendiente**: equilibrio jugado por personas (el Hardcore se ha probado con invencibilidad), escuchar la música nueva, y móvil.

### 2026-12-15 — Codex — El eclipse de Mergo en Modo Difícil
- HardScene.js dibuja la selección y la sala de MergoCoop.js. El pulgar sigue el foco y la palma sigue el borde inferior de .ml-panel. El fondo se guarda al ajustar el tamaño. Los sonidos usan synth. La salida al combate se dibuja durante 930 ms sobre la introducción existente, sin esperar antes de iniciar la pelea. Con movimiento reducido se omite.
- mergo.css limita los estilos de pausa y resultados a .mergo-fight.hard. Sin cambios en MergoFight.js, MergoProgress.js, el servidor ni 67. Verificada la entrada en solitario y con dos clientes locales, pausa, salida, pantalla vertical y horizontal. npm test 94/94.

### 2026-12-15 — Codex — Libro grande del capítulo V
- Ash.js recorta únicamente el pergamino ilustrado en canvas. Reader.js mantiene los folios reales de IV y VI bajo las dos caras quemadas de V, tanto al leer como al girar. Debe asomar su texto por las perforaciones según la paginación de cada pantalla. Mantener esas hojas inferiores inertes.

### 2026-12-15 — Codex — Manuscrito del autor y capítulo V
- El texto definitivo está en client/js/story/Manuscript.js en Markdown. Mantener el orden, la puntuación y los cinco fragmentos del capítulo V. No completar las lagunas. Este registro sustituye la información anterior sobre el texto provisional.
- Reader.js mide las páginas al abrir y al redimensionar. Engravings.js contiene los ocho motivos. Ash.js recorta papel y tinta. Camp.js y StoryAudio.js sincronizan la inspección y el crujido de las hojas deterioradas. La transición usa una cortina opaca sobre la escena y el viento queda al fondo.
- Brave en cinco tamaños. Texto íntegro, ninguna página desbordada, capítulo V comprobado al avanzar y retroceder. npm test 94/94 antes y después. Sin cambios en partida ni en 67.

### 2026-12-15 — Codex — Historia del monstruo en el menú normal
- Nueva sección independiente en client/index.html, client/css/story.css y client/js/ui/Screens.js. No requiere desbloquear el combate ni modifica sus progresos. El botón permanece oculto en 67.
- client/js/story/Manuscript.js contiene cuatro capítulos provisionales. El autor aportará el texto definitivo. No inventar el lore ni completar las incógnitas reservadas para la precuela. Añadir dobles páginas en paginas, con texto como lista de párrafos, descripcion e ilustracion (clave de Engravings.js o ruta local).
- Reader.js mantiene un único reloj para las tapas, hojas, sonido y gesto en Camp.js. Las manos se dibujan antes de las tapas, también al avanzar. StoryAudio.js separa el viento y el crepitar, sin pulso de 650 ms. Se cierra al salir.
- Brave con ratón, teclado, movimiento reducido, varios tamaños y comprobación de ocultación de las manos. npm test 94/94. Queda incorporar el manuscrito del autor.

### 2026-12-15 — Claude Code — Ajuste de brazos y arma del superviviente en el combate de Mergo
- **Petición**: al sujetar el arma se veía rara la cara y los brazos iban muy altos.
- **Hecho** (`MergoFight.js`): brazos más bajos (hombros y manos con menos desplazamiento, trazos de 13/8 px) y arma al 72 % de tamaño mientras se sujeta; la del alzado de «objeto obtenido» no cambia. Comprobado en una hoja de seis direcciones.

### 2026-12-15 — Claude Code — Mergo cooperativo (solo Modo Difícil, 2–4 jugadores)
- **Petición**: «MERGO: MODO DIFÍCIL» abre una sala (solo, o privada con hasta 3 amigos; todos con el Difícil desbloqueado), con escalado de vida/ataques y ataques solo cooperativos. Muerto = espectador; derrota si caen todos. No tocar el combate inicial individual ni el 67.
- **Arquitectura (decisión mía, revisable)**: el servidor solo **retransmite** (`server/rooms/MergoCoop.js`, eventos `mergo:create/join/leave/start/finish/up/down`, canal `mergo:CODIGO`, límites `mergoUp/mergoDown`). **El anfitrión simula todo el combate** en su `MergoFight` y manda snapshots (~30 Hz) con eventos (`mergo:down`); los invitados predicen su movimiento y disparos, mandan posición y disparos (`mergo:up`) y pintan el estado recibido con suavizado. El desbloqueo del Difícil lo declara el cliente (localStorage) y el servidor se fía (secreto cosmético). Si el anfitrión se va, el combate se cierra para todos.
- **Escalado** (`coopCfg(n)`, k = n−1): vida de Mergo 380·(1+0,78k), vida de manos ·(1+0,45k), pausa entre ataques −7 %·k, Manada ·(1+0,55k) (20/26 base).
- **Ataques cooperativos** (`snatch`, `chain`, `howl`; en la depuración: «Mano que atrapa», «Almas encadenadas», «El Aullido y los sellos»): la mano atrapa a un jugador (hasta 5,5 s; sus compañeros la liberan a tiros, si no lo aplasta); dos jugadores encadenados con distancia máxima 290 px (si se estira, daño); sellos del Aullido en los que hay que estar dentro (daño fuera). Los patrones existentes reparten objetivos entre los vivos.
- **Interfaz**: `client/js/secret/MergoCoop.js` (sala con 4 casillas con retrato, código, escalado visible, EMPEZAR solo con ≥2) y `client/css/mergo.css`; nombres sobre los jugadores, corazones de los compañeros, «HAS CAÍDO · Mira cómo acaba el combate», REINTENTAR (anfitrión) y VOLVER A LA SALA. Anti-trampas básico: límite de cadencia de disparo en el anfitrión.
- **Arreglos durante las pruebas**: la mano quedaba bloqueada al morir/liberarse el atrapado; la tarjeta final del invitado se recupera del estado del snapshot si se pierde el evento.
- **Pruebas**: `tests/mergo-coop.test.js` (3) → `npm test` 94/94. En el navegador integrado con dos pestañas: sala, inicio, snapshots, fases, Manada, atrapar/liberar, sellos, espectador, derrota, victoria y reinicio sincronizados. **Pendiente**: probarlo con personas en red real (latencia), equilibrio, móvil y audio. Sin commit. El servidor de la 3000 sigue en modo de pruebas (`HUNTED_TEST=1`).

### 2026-12-15 — Claude Code — Pose de «objeto obtenido» y brazos con el trabuco
- **Petición**: al coger el arma, el superviviente alza los brazos como al obtener un objeto en Zelda; y una animación de moverse agarrando el arma mientras dispara.
- **Hecho** (`MergoFight.js`): `paintActor` se llama con `hideArms = true` y los brazos los pinta `paintArms` sobre el sprite con la manga, codera y piel reales (`actorLook`). Alzado: de 7,3 s a 10,2 s los brazos suben con el cuerpo de cara, el trabuco queda horizontal sobre la cabeza con rayos de luz y el vuelo del arma termina justo ahí. En combate (`heldPos`): la mano de atrás sujeta la culata y la de delante el cañón, apuntando hacia donde miras (8 direcciones comprobadas, parado y andando); el arma cabecea al andar, retrocede al disparar y suelta un destello en la boca. De espaldas, brazos y arma quedan tras el cuerpo (`destination-over`).
- **Pruebas**: `npm test` verde; revisado en el navegador integrado con una hoja de 8 direcciones parado y andando, y la pose alzada.

### 2026-12-15 — Claude Code — Presagio y despertar: transición al combate de Mergo
- **Petición**: al escapar del tercer mapa, la victoria sale normal, pero la música se distorsiona, suena una campanada y todo se funde a negro. El superviviente azul despierta desorientado en una arena; una figura espectral le entrega un arma de proyectiles de energía (para justificar que pueda disparar), la examina y la figura se deshace en partículas. Estruendo, salen las manos esqueléticas y luego la cabeza de Mergo, tiembla la cámara y aparece «Creías que habías escapado». Empieza la música, salen corazones, barra e indicación de controles. Y en depuración, poder terminar una partida con 2/3 y ver la transición.
- **Presagio** (`client/js/secret/MergoOmen.js`): `Screens.showEnd` lo lanza solo cuando esa huida completa el 3/3. A los 3,2 s la pantalla de victoria pierde color, tiembla (`body.mergo-warp`) y se oscurece con una viñeta roja. Suena el arpegio de la victoria cada vez más lento, grave y desafinado, con un zumbido, y luego la campanada (parciales inarmónicos) con destello. Fundido a negro y empieza el combate con `intro: 'awaken'`. Mientras tanto la pantalla de victoria no se puede pulsar.
- **Despertar** (`Fight.updateAwaken`, unos 17,6 s; Enter salta hasta el rugido):
  - Se abre desde negro con el superviviente tumbado, que se levanta y mira alrededor («¿…Dónde estoy?»).
  - Partículas azules forman la figura espectral (`drawSpirit`: capucha vacía con dos luces por ojos, túnica de jirones; «Nadie escapa de él. Tampoco tú.» y «Tómalo.»). El arma vuela hasta él; la alza sobre la cabeza con rayos y sale el rótulo «TRABUCO DE ÁNIMAS · Dispara el fuego de los que Mergo atrapó».
  - La figura se deshace hacia arriba («Arde con las almas de los que atrapó. Apunta a la máscara.»). Estruendo y temblor creciente; las manos suben desde el abismo por detrás del borde y se agarran a él; la cabeza sube con los ojos cerrados, los abre y ruge.
  - Rótulo con interferencias «CREÍAS QUE HABÍAS ESCAPADO»; entonces aparecen corazones y barra, arranca la música y salen los controles.
- **Arma** (`drawWeapon`): trabuco de madera oscura con boca de latón, anilla de hueso y cámara de cristal con fuego azul; va en la mano según la puntería. Los disparos pasan de brasas naranjas a fuego de ánimas azul pálido (también se distinguen mejor de las balas de Mergo). El Difícil sigue con la presentación corta (`intro: 'short'`); el combate normal empezado desde la marca del menú usa también el despertar.
- **Depuración**: nueva sección «Escapar del 3.er mapa» en `?debug`, con selector del mapa que falta y tres botones: «Dejar en 2/3»; «Simular la victoria», que muestra la pantalla de victoria real sin jugar y al acabar el combate vuelve al menú; y «Ganar la partida en curso», que llama al comando de servidor nuevo `ritualWin` (solo con `HUNTED_TEST=1`).
- **Pruebas**: `npm test` verde. En el navegador integrado, con un servidor de pruebas: partida real en la ciudad con 2/3 y «Ganar la partida en curso», con victoria, presagio y despertar automáticos. Revisados los planos clave (despertar, figura y arma, rótulo del trabuco, manos en el borde y rugido), el arma en la mano, la victoria simulada y la vuelta al menú. El sonido no se ha podido escuchar desde aquí.

### 2026-12-15 — Claude Code — Combate de Mergo: abismo, la Manada y música nueva
- **Petición**: mejor música (sin copyright, estilo combate de roguelike); que Mergo no atraviese el suelo, sino que su zona sea vacío como en los jefes de ese estilo; un par de rondas en que invoque mini Mergos (el monstruo del juego) que llegan en gran número y por distintos lados mientras él se recupera cansado (solo animación, no recupera vida).
- **Escenario**: `paintArena` devuelve dos capas. El abismo es el fondo negro con una cresta lejana de pinos, paredes de roca y un resplandor rojo desde abajo. El claro acaba en un borde irregular (`EDGE = 300`) con labio iluminado, piedras y raíces. Mergo se pinta entre las dos capas, con bruma (`drawMist`), así que su cuerpo se pierde tras el borde. Ahora sube desde el abismo en la presentación y se hunde en él al morir.
- **La Manada** (`startSummon`/`updateSummon`/`endSummon`, estado `summon`): al empezar las fases 2 y 3, tras la transición. Normal: 14 y 18 mini Mergos de 3 de vida; Difícil: 20 y 26 de 4 vida y más rápidos. Llegan en grupos de 2–3 por la izquierda, la derecha, abajo o trepando por el borde del abismo. Te persiguen separándose entre ellos y quitan medio corazón al tocarte. Mergo queda invulnerable y agotado (`boss.tired`): baja la cabeza, se ladea, jadea más rápido, entorna los ojos, echa vaho y apoya las manos caídas en el borde, que dejan pasar los disparos. Marcador «LA MANADA · quedan N». Se acaba al matarlos a todos (o a los 40 s, por seguridad). Sprites con `paintActor(…, monster=true)` cacheados por orientación y paso. Vida de Mergo ajustada (270 / 380) para compensar las rondas; combate simulado con puntería perfecta: 92 s (rondas de 10 y 14 s).
- **Música**: `Sound.synth.note` (oscilador con filtro paso bajo, barrido y desafinado). Tema original en re menor (i–VI–iv–V), programado por semicorcheas con anticipación sobre el reloj de audio (`music`/`playStep`). Fase 1: 128 ppm con bombo, caja, bajo de sierra filtrado, colchón y arpegio. Fase 2: 138 ppm con más bombo, hi-hat en corcheas y arpegio completo. Fase 3: 148 ppm con arpegio una octava arriba y melodía principal (también desde la fase 2 en Difícil). La Manada va a 152 ppm con bajo en semicorcheas y golpes disonantes. Sustituye a la pulsación anterior.
- **Bots y pruebas**: dos pruebas de bots de ayer fallaban de vez en cuando porque las salidas se sortean con `crypto` y un tercer superviviente podía distraer al monstruo; ahora usan dos jugadores (15/15 seguidas en verde). Además, el bot monstruo va a romper maderas cercanas antes de seguir el rastreo o patrullar el altar.
- **Depuración**: botón «Invocar Manada». `npm test` 91/91; revisado en el navegador integrado (subida desde el abismo, ronda con Mergo cansado). La música no se ha podido escuchar desde aquí: pendiente de oírla y ajustar volúmenes.

### 2026-12-15 — Claude Code — Modo depuración del secreto (?debug)
- **Petición**: un modo debug para probarlo todo sin tener que jugar las partidas.
- **Hecho**: `client/js/secret/MergoDebug.js`, solo con `?debug` en la dirección (`http://localhost:3000/?debug`); F9 lo oculta. Panel arriba a la derecha (encima del combate) con: progreso guardado (huida por mapa, Difícil desbloqueado, 0/3, 3/3, borrar), empezar combate normal o difícil, y durante el combate: invencible, zonas de impacto y estado, velocidad ×1/×2/×4, saltar intro, fase 2 y 3, romper manos, curarse, matar a Mergo, morir y lanzar cualquier ataque. Ganchos `debug*` en `MergoFight.js` y `mergoDebug` en `MergoMenu.js` (sin `?debug` no hacen nada). El combate normal de prueba sigue las reglas reales: perder reinicia el contador. Probado en el navegador integrado.

### 2026-12-15 — Claude Code — Secreto: combate contra Mergo y Modo Difícil
- **Petición**: easter egg de compleción. Escapar como superviviente en los tres mapas (0/3 discreto en el menú, guardado en localStorage, sin revelar el premio) desbloquea un combate individual contra una cabeza gigante de Mergo con sus manos, inspirado en los jefes de twin-stick tipo Isaac sin copiarlos: varias fases, 2–3 min, accesible. Morir devuelve el contador a 0/3; vencer desbloquea para siempre un **Modo Difícil** en el menú, con ataques exclusivos y reintentos ilimitados. Aislado del juego, sin 67 y solo individual.
- **Archivos** (todo en `client/js/secret/`, sin servidor ni Phaser): `MergoProgress.js` (clave `hunted.mergo.v1`: `maps`, `fighting`, `hard`, `bestHard`), `MergoMenu.js` (marca `#mergo-mark` abajo a la izquierda del menú y botón `#btn-mergo-hard`, ambos `data-only="normal"`) y `MergoFight.js` (lienzo propio a pantalla completa, 960×720 lógico con bandas). Enganches mínimos: `Screens.showEnd` cuenta la huida (ganas, empezaste y acabas como superviviente, modo ≠ 67, mapa de `store.room.settings`), `Screens.show('screen-menu')` refresca la marca, `main.js` la monta, `PanelPoster.palm` y `Sound.synth` pasan a exportarse, estilos al final de `night.css`.
- **Combate**: Vega (superviviente azul del bosque, `paintActor`) con WASD, disparo de brasas del farol con flechas o clic (8 direcciones / ratón), esquiva con Espacio/Shift o clic derecho (0,34 s invulnerable), punto de impacto pequeño visible y corazones (medios). Táctil: mitad izquierda mueve, derecha apunta y dispara, toque corto esquiva. Mergo usa la máscara y astas de la portada (`paintTitleHunter`) y las manos de los paneles. Las manos tapan disparos y, si se rompen, se retiran unos segundos (en normal sueltan un corazón una vez por fase). Fases por vida (2/3 y 1/3) con rugido, destello y título: I Brasas (abanicos), Anillo con hueco y Golpe de mano; II «La luna roja» (sube la luna, crecen las astas): Espiral, Barrido, Agarre; III «La máscara se quiebra» (grietas): Lluvia de astas, Mirada (chorros desde los ojos) y tríos extra. **Difícil**: 3 corazones, 400 de vida, todo un 22 % más rápido, sin curas, Corona de astas (rayos giratorios), Ecos (manos espectrales donde estás y donde vas a estar) y oscuridad en la fase III. Todo ataque se avisa antes (círculos, franjas, líneas). Música y efectos sintetizados; movimiento reducido quita temblores y reduce partículas.
- **Reglas del progreso**: rendirse (Esc → Rendirse) o cerrar la página a mitad de un combate normal cuenta como derrota (`fighting` + `recover()` al cargar). Al vencer en normal el contador vuelve a 0/3 y queda Difícil; en Difícil perder no quita nada y se guarda el mejor tiempo.
- **Pruebas**: `tests/mergo.test.js` (añadida a `npm test`), 91/91. En el navegador integrado: marca 0/3 y 3/3, presentación, fases II y III, Difícil con la Corona, victoria, derrota, pausa, rendición, recuperación tras recargar y registro de huidas con resúmenes simulados (cuenta la ciudad; no cuentan 67, capturado ni monstruo). Combate completo simulado sin errores: con puntería constante a la cabeza la fase III dura unos 20 s. **Pendiente**: jugarlo con personas (equilibrio y duración real) y probarlo en un móvil.

### 2026-12-15 — Claude Code — Inmunidad oculta al subir a la mansión
- **Petición**: contra la acampada en el piso de arriba del bosque, al subir el superviviente es inmortal 5 s **sin indicárselo** (que le dé tiempo a ver si hay un monstruo, coger el objeto e irse).
- **Hecho**: `C.STAIRS_GRACE_MS = 5000`; `Game` pone `p.stairGraceUntil` al subir (`dir === 'up'`, solo supervivientes) y `checkCaptures` la respeta. No usa `shieldUntil`/`noCaptureUntil`, así que no sale ningún efecto ni escudo en el HUD. Las trampas no cambian. Prueba nueva en `tests/bots.test.js`; `npm test` 90/90. Pendiente: probarlo con personas (si 5 s se queda corto o largo).

### 2026-12-15 — Claude Code — Taquillas de la ciudad, cascos, Aullido y bots
- **Taquillas de la ciudad** (modo normal): se veían como la textura «faltante» de Phaser (caja oscura con borde verde y diagonal) porque pedían `sch_locker*`, que solo existe en el instituto. `City.prepareCity` crea ahora `cty_locker0/1` (metal azulado) y `WorldRenderer` los usa en la ciudad.
- **Auriculares del reparto (Dani del instituto y Lía de la ciudad)**: `Cast.js` colocaba las almohadillas y la diadema siempre igual; ahora siguen la orientación (cada almohadilla a un lado de la cabeza, la del lado lejano oculta y la diadema sobre la cabeza). Revisado en 8 ángulos.
- **Aullido sombrío**: ahora dura **7 s** y deja al superviviente con un círculo de visión muy pequeño (≈54–96 px) que sigue al personaje; fuera, negro total (`.dread-veil`, `--vx/--vy` en `GameScene.updateAltarArrow`).
- **Bots** (`BotBrain.js`, `C.BOT_LEVELS.survivor.risk`): Normal y Experto **rompen maderas** (`handleBreaking`: E mantenida junto a la puerta; el monstruo rompe las de los supervivientes y va a por ellas con `seekBreak`; el superviviente rompe las suyas cuando se queda atascado). Fácil no. **Riesgo por objetos** (`riskItem`): con un monstruo cerca y un objeto al alcance, el superviviente se la juega (Normal 30 %, Experto 90 %, Fácil nunca): usa el Destello o lanza el Señuelo a propósito y va a por el objeto.
- **Pruebas**: 4 nuevas en `tests/bots.test.js`; `npm test` 89/89.
- **Pendiente / pregunta**: el piso de arriba de la mansión del bosque permite campear la escalera. Opciones propuestas a Dreex (ver conversación): aviso de monstruo arriba, protección corta al llegar, anti-acampada en la escalera o una segunda salida.

### 2026-12-14 — Codex — Despertar, embestida y luna de victoria
MonsterMotion.js usa durationMs, startFreezeMs y el tiempo del servidor para el despertar inicial. La estela depende de F.DASH y del desplazamiento visible. BloodMoon.js reutiliza beast y usher de las capturas para la victoria de los monstruos. GameScene deja 920 ms al último zarpazo antes de superponer la luna y conserva el podio a los 2200 ms. Ambos modos respetan movimiento reducido. No se modifican las reglas de juego.

### 2026-12-14 — Codex — Reacciones en sala y últimos diez segundos
LobbyReactions.js compara los jugadores y colores de dos actualizaciones de la misma sala para animar entradas y cambios confirmados. FinalSeconds.js aplica perspectiva y bordes al escenario de Phaser según s.t. GameScene limpia el efecto al terminar o salir. Ambos modos respetan movimiento reducido. Brave con dos clientes y bots. npm test 85/85.

### 2026-12-14 — Codex — Cabezazos contra las tablas en 67
Retro.js ya no dibuja brazos adicionales. PlayerView.headbutt usa el impulso e impacto de la puerta solo para supervivientes de 67. El sprite recupera su postura al cancelar o cambiar de rol. npm test 85/85.

### 2026-12-14 — Codex — Transformación ampliada
La captura con conversión dura 3020 ms en ambos modos. La víctima queda inmóvil 3100 ms y puede capturar a los 3500 ms. El reemplazo por abandono conserva 1600 ms. La última captura conserva la escena de 1510 ms. Change.js dibuja raíces y grietas, Capture.js sincroniza la ruptura con Sound.shadowBreak. Brave y npm test 85/85.

### 2026-12-14 — Codex — Transformación y escapes
Change.js comparte la transformación entre PlayerView y Capture.js. La última captura conserva su cierre original. Escape.js usa el resultado ritual del servidor para dibujar la hoguera, el autobús o el helicóptero durante los 2200 ms anteriores al podio. GameScene gestiona la limpieza y Sound.escape los efectos. Normal y 67 verificados en Brave. npm test 84/84.

### 2026-12-14 — Codex — Fundido del aviso inicial
night.css mantiene el formato de .banner.opening al retirar .show. En Brave se comprobó que ambos roles conservan tamaño y posición durante el fundido.

### 2026-12-14 — Codex — Foto de grupo y último superviviente
RoundArt.js dibuja la foto y revela al monstruo en ambos modos. GameScene.checkLastStanding combina el evento de captura con el recuento sv para cubrir desconexiones y evita duplicados. Sound.lastStanding atenúa la mezcla tras el latido sin cambiar las preferencias. Brave con cinco bots por modo y aviso simulado. Pruebas 84/84.

### 2026-12-14 — Codex — Activación HUNTED 67
El menú y la sala reutilizan title-letters y dos cifras SVG. lobby.css escalona las entradas y Mode67.js dispara Sound.digit67 con animationstart. Verificado en Brave desde los ojos del menú. Pruebas 84/84.

### 2026-12-14 — Codex — Ruptura del menú de HUNTED 67
- Rupture67.js dibuja la interferencia, el primer plano y los tentáculos en el lienzo de la sala. LobbyEntrance.js recorre 1500 ms en ambos sentidos. Lobby.js oculta el relevo de carteles bajo los tentáculos. OddPoster.js separa ojos, traje y máscara. Sound.rupture67 modula la velocidad del bucle sin reiniciarlo.
- Desde el menú 67 se aplica a crear y rápida. Al abandonar se invierte. Conserva el descubrimiento secreto de la sala, el corte normal y el ajuste de movimiento reducido. Prueba en Brave con sala privada en escritorio y pública en móvil.

### 2026-12-14 — Codex — Cubiertas y mobiliario de HUNTED 67
- Base remota 71183b8. Materials.js conserva tres recortes originales de props10 antes de retirar los atlas. School67.js compone las alas y el cuerpo central del instituto, con reloj y placa en la entrada sur. School.js limita cada cubierta a 2048 px de ancho y conserva sus dimensiones de juego.
- Street67.js pinta vehículos y mobiliario de ciudad. City.js, City67.js y WorldRenderer.js seleccionan estas variantes, los adornos interiores y las cubiertas del 67. El generador, las colisiones y el servidor siguen intactos.
- 84/84 pruebas antes y después. Vista en Brave de las piezas generadas para 2 y 6 jugadores, semilla 42. No se ha jugado una ronda completa.

### 2026-12-14 — Claude Code — Ciudad del 67 redibujada con los atlas realistas
- **Petición**: redibujar las torres, los locales y los coches de la ciudad del 67, **solo en el modo 67** y **siempre con los gráficos realistas del 67** (atlas V10), no con el estilo plano del cartel. Queda como regla para el 67.
- **Hecho** (`City67.js`): `oddTowerReal` construye las torres con el atlas.
  - Tejados: `houseroof0` (teja con hiedra), `houseroof1` (pizarra) o `cabin1`, repartidos en tramos como el aulario de 67 para no deformarlos. Las oficinas llevan una cubierta plana de piedra con `crate`, `barrel` y una claraboya.
  - Fachadas: `brickwall`, `wall` (sillería) o las baldosas del instituto de 67. Ventanas con marco de piedra y cristal con reflejo; algunas encendidas en ámbar, pocas en ácido o rosa, y otras tapiadas con la madera `floor`.
  - Bajos con `stall0`/`stall1`, hiedra y alguna pintada «67».
  
  `oddShopRoofReal` cubre los locales con tejados del atlas y una marquesina de piedra con el neón del 67. `oddShopFloorReal` usa baldosas o madera del atlas y `oddWallReal`, el ladrillo. La esquina derrumbada reutiliza `paintBreak`. Coches y demás piezas pintadas siguen con la pátina V10; los escombros, barricadas, cajas y la fuente, del atlas clásico. El dibujo del modo normal no cambia: las ramas de 67 que había en su fachada se han quitado.
- **Pruebas**: `npm test` 84/84. Revisado en el navegador integrado en una partida de 67 con bots: torres de teja y de cubierta plana, fachadas y bajos, y supermercado con tejado y neón.

### 2026-12-14 — Claude Code — Ciudad derrumbada en HUNTED 67
- **Petición**: hacer commit y subir la ciudad (commit `57afdfe`) y crear el mapa de la versión 67 con sus gráficos.
- **Hecho**: el trazado es el mismo en los dos modos, igual que en el instituto (`mapgen` no cambia). Por eso `C.NORMAL_ONLY_MAPS` queda vacío y la sala ofrece la ciudad en el 67. Acabados en `client/js/art/City67.js`, que `City.js` usa solo con `scene.secret67`:
  - piezas del atlas clásico (`rubble`, `barricade`, `crate`, `fountain`, `desk`, `tent`) y copias con pátina para el resto;
  - pátina de piedra V10 y luz ciruela sobre torres, paredes, suelos y cubiertas de los locales;
  - ventanas y neones en ácido y rosa: SÚPER 67, FARMACIA 67 con cruces ácidas, POLICÍA 67 y BAR SEIS SIETE;
  - pintadas «67» en calles y persianas, y la luna con sus ojos más el 67 de tiza (`chalk67`) en el santuario;
  - suelos con los atlas de 67, árboles y arbustos clásicos, y azoteas color ciruela en el borde.
  
  Ayuda del 67 actualizada.
- **Pruebas**: `npm test` 84/84. La prueba de la ciudad comprueba ahora el mismo trazado, escondites y Ritual en los dos modos, y que el 67 la ofrece y la conserva. Revisado en el navegador integrado con una sala 67 activada con los ojos y bots: torres, comisaría y farmacia, santuario y calles. Sin errores en consola.

### 2026-12-14 — Claude Code — Brazos del podio al alzar las copas
- **Petición**: arreglar los brazos al alzar las copas, con supervivientes y monstruos, porque se veían raros.
- **Causa**: `Podium.js` pintaba los brazos aparte con el color del equipo en vez de la manga del abrigo, más finos, sin codera, con un tono de piel fijo, con uniones en punta al levantar la copa y sin las garras de Mergo. Además, al alzar la copa los brazos quedaban delante de la cara.
- **Hecho**: `Cast.js` exporta `actorLook(theme, index, monster)` con la manga, codera y mano reales. `Podium.js` dibuja brazos y manos con el mismo trazo que el personaje (`armStroke`, `handGrip`), con garras para Mergo y el ujier. El ganador sujeta la copa por el pie justo encima de la cabeza, con los codos abiertos y los brazos por detrás de la cabeza; la copa y las manos van delante. Las copas laterales y el aplauso usan el mismo trazo. Los cabezones retro del 67 no cambian (sus brazos están en el PNG).
- **Verificado** en el navegador integrado con podios de prueba (supervivientes de bosque, instituto y ciudad, Mergo y ujier del 67). `npm test` 84/84.
- **Ajuste posterior** (Dreex: el brazo de la copa lateral y los del aplauso se superponían a la cara; con el monstruo también; en portátil la barra se quedaba abajo):
  - `Podium.js` pinta aparte solo la cabeza del personaje (`paintActor` con `headOnly`) y la vuelve a dibujar encima de los brazos que cruzan el pecho, igual que `Cast.js`, que pinta la cabeza al final. Las manos del aplauso bajan a la altura del pecho. Los brazos levantados de Mergo siguen por detrás de la capucha.
  - `Screens.show` enfoca el botón principal con `preventScroll` y vuelve el panel arriba. Antes, el foco en «JUGAR OTRA PARTIDA» dejaba la pantalla final desplazada hasta abajo en pantallas bajas.
  - `night.css`: con 820 px de alto o menos, el podio se limita al 34 % de la altura. Verificado a 1366×650.

### 2026-12-14 — Claude Code — Mapa nuevo: Ciudad derrumbada (solo modo normal)
- **Petición**: mapa de una ciudad derrumbada con edificios grandes. No se entra en todos, y si se puede entrar en alguno, solo en la planta baja. Los edificios deben verse bien, aunque haya que inclinarlos un poco. Libertad creativa con el escape, el diseño y la ropa de los supervivientes, en clave de apocalipsis zombi con Mergo. Después: «el del modo 67 de momento no lo hagas».
- **Generador** (`shared/mapgen.js`): `planCity()` reparte manzanas con un papel cada una (torres, local, plaza, evacuación, santuario o ruina). El bloque `if (city)` levanta torres macizas separadas por callejones de 72 px, locales con dos puertas y mobiliario pegado a las paredes, coches, autobús, vallas, socavón, farolas, bidones y contenedores. Un pase final mueve los cofres de los locales a celdas alcanzables, porque los bots navegan por celdas de 32 px, y descarta los escondites sin acceso. `generateRitual` gana la rama `evac`. **Bosque e instituto no cambian**: 48 comparaciones contra HEAD con checksum, Ritual y decoración idénticos.
- **Arte** (`client/js/art/City.js`, nuevo): torres con azotea (depósitos, máquinas, casetas, antenas, piscina vacía del hotel) y fachada sur en proyección oblicua con cuatro estilos (ladrillo con balcones, cristal, antiguo y hotel alicatado), cara lateral en las inclinadas y esquina derrumbada con forjados a la vista. Locales con suelo propio y cubierta con rótulo de neón. Suelo con aceras, bordillos, pasos de cebra, grietas, charcos, alcantarillas, pintadas de MERGO, flechas «EVAC» hacia el helipuerto y el símbolo de Mergo con espray en el santuario. Azoteas fuera del borde como marco. Integración en `WorldRenderer.js`, `GameScene.js` (torres translúcidas, pisadas, texto final), `Hud.js` (minimapa y marcador), `Atmosphere.js` (niebla y ceniza), `Weather.js` (lluvia), `Sound.js`, `Relics.js` (radio, antena, bengalas y altar `altar_evac`), `RitualView.js` (focos que se encienden), `Podium.js`, `Screens.js` e `index.html` (ayuda).
- **Ropa** (`Cast.js`, `cast.city`): Rita (paramédica, bandas reflectantes), Teo (repartidor con mochila cúbica), Iker (bombero, casco rojo), Noa (skater con pañuelo), Ciro (obrero, casco y chaleco) y Lía (radioaficionada con máscara antigás). Mergo sigue siendo el monstruo.
- **HUNTED 67**: `C.NORMAL_ONLY_MAPS = ['city']`. `Room.setMapType` lo rechaza en 67, `Room.tapEye` vuelve al bosque si estaba elegido y la sala oculta la opción.
- **Pruebas**: `npm test` 80/80 antes y 84/84 después. Hay una prueba nueva de la ciudad: generación en 4 semillas × 3 tamaños, bloqueo en 67 y escondite en un contenedor en red. Se actualizaron la lista de mapas y la de 18 protagonistas. Validación aparte de 240 ciudades: 0 fallos, peor alcanzable 99,5 %, unos 6 ms por mapa. Revisión en el navegador integrado: sala con los retratos de la ciudad, torres (incluida una inclinada), helipuerto, plaza, santuario, captura, entrega de una pieza por los bots y ropa del repartidor. Sin errores en consola.
- **Pendiente**: probar con personas, sobre todo si las torres altas tapan demasiado las calles del norte (`lift` 56–136 px) y el equilibrio del helipuerto en una esquina. La cinemática de captura sigue usando el fondo del bosque. No se ha hecho commit.

### 2026-12-14 — Codex — Garras de los paneles
En PanelPoster.js las manos se abren desde detrás del marco entre 680 y 920 ms y se recogen en los primeros 200 ms de la vuelta. La pose final no cambia. Verificado en Brave y 80/80 pruebas.

### 2026-12-14 — Codex — Portada y paneles
Title.js sincroniza las cuatro ventanas y alterna parpadeos con apagones breves solo en la portada normal. Screens.js alterna pantalla completa sobre el documento. PanelPoster.js prolonga el manto hasta el borde inferior en reposo y durante la transición. Los cabezones retro conservan sus manos originales con copas en el suelo. Verificación en Brave y 80/80 pruebas en la última ejecución.

### 2026-12-14 — Codex — Copas y aplausos continuos
Sustituye las medallas de la entrada anterior. Podium.js comparte la copa de oro con variantes menores de plata (izquierda del personaje) y bronce (derecha). Cast.js y Usher.js aceptan hideArms=true para ambos brazos o ±1 para uno. El bucle dura hasta cerrar la pantalla, respeta movimiento reducido y se reanuda al volver a la pestaña.

### 2026-12-14 — Codex — Último superviviente, nombres y medallas
Al cerrar por captura total, Game.end recibe lastSurvivorId y excluye a ese jugador del podio. Podium.js lo muestra en la grada como superviviente sin cambiar estadísticas. Los escalones muestran nombres ajustados al ancho. La cinta tiene posiciones independientes para supervivientes normales, retro, Mergo y Ujier. Verificar los seis colores de ambos modos al cambiar sprites.

### 2026-12-14 — Codex — Medallas, desempate y aviso de maderas en ambos modos
- `Podium.js` coloca la cinta de Mergo bajo la máscara y ajusta la medalla al pecho del Ujier. `Game.end` prioriza las capturas. Entre monstruos sin capturas se comparan entregas, rescates y aturdimientos como supervivientes, en ese orden. `Screens.js` muestra esa contribución en el podio.
- `GameScene.js` solo ofrece recoger objetos visibles. `ItemSystem.js` ignora la madera con la reserva llena al buscar el objeto más cercano. Verificados ambos podios y el aviso en partidas normales y 67 en Brave. Pruebas de integración para el desempate y la recogida tras gastar una madera. 80/80 pruebas.

### 2026-12-14 — Codex — Rotura de maderas y podio de final de partida
- F sigue colocando tablones y E mantenida los rompe en cuatro segundos. El servidor añade el progreso y la puerta al estado de quien rompe. Los demás lo reciben solo si ven al personaje. El superviviente tira de los tablones y el monstruo alterna zarpazos. `PlayerView.js` y los tres pintores conservan la orientación hacia la puerta y vuelven al reposo al cancelar. El último golpe se sincroniza con `game:door`; sonido espacial de colocación, golpes y crujido final. Movimiento reducido conserva los sonidos y omite la pose y las astillas.
- El servidor calcula el podio del equipo ganador. Supervivientes por entregas del Ritual, rescates con Reclamo que acaban en entrega de otro jugador y, por último, aturdimientos efectivos de Destello, Señuelo y Botiquín. Monstruos por capturas y primera captura más temprana si hay empate. Los transformados pueden aparecer en el podio de su equipo final y mantienen la derrota personal. Los empates restantes conservan el orden del resumen.
- `Podium.js` monta el escenario en la pantalla final, con hasta tres puestos, trofeo a dos manos, medallas y los demás aplaudiendo. Probado en Brave con victoria de supervivientes y derrota personal con podio de monstruos de 67, ambas con seis participantes. Verificada la rotura y su cancelación con los dos roles en ambos modos. 78/78 antes y 79/79 después.

### 2026-12-13 — Codex — Salida de sala y cartel de los menús secundarios
- Ajuste del cartel. Primer plano con máscara ampliada y encuadre adaptado para que se lean las astas. El cuadro baja 24 px al abrirse y se asienta entre las garras. Después hay respiración, parpadeos, movimiento de muñecas y viento. Se reutilizan las capas del bosque y se detiene el dibujo al cerrar el panel, ocultar la pestaña o reducir animaciones.
- Ajuste de Dreex sobre las garras. En la entrada aparecen al llegar al marco, desde el ms 582. Al salir se recogen y desaparecen en los primeros 146 ms, antes de que el panel se deslice.
- Abandonar sala confirma primero la salida. `LobbyEntrance.js` coordina el paso atrás y funde el tramo final con el fotograma de reposo de la portada que registra `Title.js`. `Lobby.js` recoge las muñecas hacia los hombros y curva las mangas al abrir las garras. Se respeta el movimiento reducido.
- `PanelPoster.js` dibuja un fondo compartido para Ajustes, Cómo jugar y Créditos. Reutiliza la máscara y las astas de `TitleHunter.js` y coloca las manos abiertas a los lados del panel HTML. Se adapta a la altura y anchura de cada panel, incluido el formato vertical.
- Verificado en Brave en 1280 × 720 y 390 × 844. Comprobados el recorrido de salida, la limpieza al regresar, la salida con movimiento reducido y los tres fondos. 70/70 pruebas.

### 2026-12-13 — Codex — Entrada animada a la sala
- Dreex pidió que el monstruo de portada avance hasta agarrar la sala al pulsar Crear sala o Partida rápida. Tras confirmar la entrada, `Screens.js` activa una transición de 870 ms. `art/LobbyEntrance.js` conserva el recorte de portada y sincroniza el movimiento del panel HTML con `art/Lobby.js`. Las garras se cierran sobre el marco y enlazan con la respiración de la sala.
- El panel se agarra en un lateral y arriba en escritorio, y con ambas garras arriba en pantallas estrechas. Unirse por código y la revancha entran directamente. La transición respeta el movimiento reducido del juego y del sistema.
- Verificado en Brave con una sala privada a 1280 × 720 y partida rápida a 390 × 844. Comprobados el deslizamiento, la posición final, la limpieza del estado y el acceso inmediato con movimiento reducido.

### 2026-12-13 — Codex — Captura «Pase revocado» en HUNTED 67
- Dreex pidió una escena de captura propia de 67. El Ujier acerca la máscara, agarra el pase del color de la víctima y lo parte con las garras. Aparecen el seis y el siete en dos golpes con confeti y música sintetizada original.
- `art/Capture67.js` usa la máscara de `art/OddPoster.js`. `art/Capture.js` comparte el recorte, los 1510 ms y la limpieza entre escenas. `scenes/GameScene.js` selecciona la escena y `audio/Sound.js` aporta `oddStrike()`. La exclusión de 67 descrita en «El último farol» ya no se aplica. El modo normal conserva su escena. Sin cambios en el servidor.
- 70/70 pruebas antes y después. Brave, partida de prueba con cuatro bots y capturas provocadas en el servidor local de pruebas. Confirmadas vista completa de la víctima, viñeta del cazador, última captura completa, movimiento reducido sin escena y retirada del lienzo. Vista previa grabada con audio. Queda por probar con personas en varios dispositivos.

### 2026-12-13 — Codex — Ambiente solo en los mapas y respiración en la sala
- Corrección de Dreex. El ambiente pertenece a las partidas y se retiró de la portada. `audio/MapAmbience.js` sintetiza viento y hojas en estéreo sin búhos. `GameScene.js` y `Sound.js` lo activan en ambos modos, a menor volumen en el pueblo y el instituto, atenuándolo bajo techo. Ajuste independiente «Sonido ambiente de los mapas» en `settings.js`, `Screens.js` e `index.html`.
- `Lobby.js` comparte el ritmo de respiración de `Title.js`. Los hombros se elevan y la máscara y las astas los siguen. Las garras siguen ancladas y las zonas de pulsación de los ojos se desplazan con la máscara.
- 70/70 pruebas antes y después. En Brave, menú y sala solo con música, los tres mapas con un único bucle ambiental y silencio del bucle al terminar. Comprobados el movimiento de la máscara y el secreto de los ojos en la sala.

### 2026-12-13 — Codex — Ambiente de bosque en la portada (sustituido por la corrección anterior)
- Dreex pidió ambiente de bosque sin búhos. Viento y roces de hojas sintetizados en estéreo en `audio/MenuMusic.js`, bucle de 19 s con extremos fundidos. Solo suena en la portada tras el primer gesto, por debajo de la música. Opción independiente en Ajustes. Integración en `audio/Sound.js`, `ui/Screens.js`, `settings.js` y `client/index.html`.
- En Brave, nivel medio del bosque 11 dB por debajo de la música. Comprobados el encendido y apagado, vuelta de la sala y desbloqueo repetido sin duplicar sonidos. 70/70 pruebas antes y después.

### 2026-12-13 — Codex — Respiración del monstruo de portada
- En `client/js/art/Title.js` el monstruo inspira durante 1,65 s, suelta el aire durante 2,45 s y reposa 0,8 s. Los hombros suben 7 píxeles como máximo y la máscara y astas los siguen con 0,14 s de retardo. Los ojos permanecen en la máscara. Pájaros y base del manto fijos.
- 70/70 pruebas antes y después. Verificado en Brave el recorrido de la máscara, el cierre y apertura de los ojos y la imagen fija con movimiento reducido.

### 2026-12-13 — Codex — Música de captura e intercambio de personajes
- Dreex pidió música para la cinemática y cambios de personaje con bots y personas. Motivo original en re menor en `client/js/audio/Sound.js` (`clawStrike`), sintetizado junto a los efectos y sujeto al volumen general, sin pistas externas.
- En la sala normal y en 67 cualquier participante puede pedir un intercambio. Los bots aceptan al instante. Entre personas solo acepta o rechaza el destinatario. El remitente puede cancelar. Se intercambia únicamente `player.color`. Las peticiones se invalidan al cambiar el reparto de los implicados, el mapa o modo, al salir uno de los dos, al iniciar partida o a los 30 s.
- Evento privado `room:swap` documentado en README §10. Servidor en `Room.js`, `socketHandlers.js` y `rateLimiter.js`. Interfaz en `Screens.js` y `lobby.css`.
- `npm test` 67/67 antes y 70/70 después. Añadidas tres pruebas de integración. Probados dos clientes en Brave con cuatro bots, petición, rechazo, aceptación, cancelación y cambio automático a 1280×720, 812×375 y 360×740. Al probar en LAN se inició el servidor actualizado en el puerto 3001 porque 3000 tenía una sala activa. El puerto predeterminado del proyecto sigue siendo 3000.

### 2026-12-13 — Codex — Instituto de HUNTED 67
- Dreex pidió llevar el plano de Claude al instituto de 67 con los gráficos de su bosque. En `shared/mapgen.js`, los dos modos usan `planYard` y los mismos cinco pabellones, puertas, taquillas y colisiones. Retirado el generador de pasillos. El autobús en el instituto de 67 se mantiene sin Ritual.
- `client/js/systems/WorldRenderer.js` separa la elección de texturas de la geometría. `client/js/art/School.js` y `School67.js` aprovechan los atlas clásicos para vegetación, suelos, mobiliario, paredes y cubiertas. Rótulo INSTITUTO 67 y tiza junto al Tótem. Las piezas sin equivalente reciben desgaste y sombras. Los tejados se aclaran como en Normal.
- `npm test` 67/67 antes y después. Se amplió `tests/integration.test.js` para comprobar el trazado en los dos modos y el arranque en red con bots. 144 comparaciones contra HEAD (12 semillas × 2 tamaños × 3 mapas × 2 modos), incluida decoración. Para el instituto de 67 la referencia fue el normal sin Ritual. El resto coincide con su versión anterior.
- En Brave con Canvas, sala de 67 con bots. Cinco interiores comprobados, tejados al 12 % al entrar, taquillas visibles, cero texturas faltantes o temporales del instituto tras salir. Falta partida con personas. No se ha hecho commit.
- Detalle previo. El bosque de 67 ya generaba Ritual a diferencia de lo indicado en la documentación. No se han cambiado sus reglas.

### 2026-12-13 — Codex — Cinemática de captura «El último farol»
- Dreex pidió una animación en primer plano al capturar. `client/js/art/Capture.js` dibuja el bosque por capas, la carrera con el personaje asignado, máscara y garras articuladas, cortes de tinta y caída del farol. Integración en `scenes/GameScene.js`, sonido en `audio/Sound.js` y estilos en `client/css/night.css`.
- Dura 1510 ms dentro de los 1600 ms de transformación. La víctima la ve completa y el cazador en viñeta, salvo la última captura, completa para ambos. Se omite para los demás, en 67, con movimiento reducido y al sustituir a un monstruo que abandona. Sin cambios de red ni de reglas.
- `npm test` 67/67 antes y al repetir después. Una ejecución intermedia agotó la espera de `game:notice` en la prueba de monstruo reforzado. Revisión en Brave con Canvas, ocho fotogramas y dos salas de prueba con bots forzando capturas en el servidor. Comprobados ambos roles, retirada del lienzo y resultado final.

### 2026-12-14 — Claude Code — Teclas: Shift = embestida, F = maderas
- **Petición**: la embestida del monstruo pasa a **Shift** y las maderas a **F** (también para el monstruo, que antes las ponía con E). Habilidad 4 = embestida (Shift, solo monstruo); habilidad nueva **6 = maderas** (F, ambos equipos; el 5 sigue sin existir: era la Recarga). `Game.placePlank` cubre al monstruo; la E del monstruo ya solo registra escondites y, mantenida, rompe. Botón de maderas también para el monstruo (∞) y la tecla del botón de embestida pasa a SHIFT; ayuda y README actualizados. `npm test` 78/78.

### 2026-12-14 — Claude Code — Tótem limpia el Campanario y flecha
- **Atormentar**: tras acabar el debuff (15 s) el superviviente es inmune 8 s (`hauntGraceMs`, `fx.hauntImmune`) para que no se encadene. Pedido por Dreex.
- **Tótem**: un monstruo dentro del rango del Tótem (el que rellena embestidas) se libra del debuff de lentitud del Campanario (`Game.monsterPerks`), aunque no le queden cargas. Prueba nueva. Flechas del altar y de la reliquia caída: ángulo calculado en píxeles (antes salía deformado por la proporción de pantalla).

### 2026-12-14 — Claude Code — Cómo jugar con Mergo y Créditos
- **Petición**: en Cómo jugar (modo normal) la criatura se llama **Mergo**, y reflejar los cambios recientes; en Créditos, autores Daniel Chorro y Manuel Molinera y Codex como contribuidor.
- **Hecho** (`client/index.html`): Mergo en la introducción y en la tarjeta del monstruo; empezar como monstruo/bot monstruo; flecha de reliquia caída y Reclamo; objetos nuevos (Aullido sombrío, Modo espectral con atormentar/F/E); maderas llenas. Créditos normales: «Autores: Daniel Chorro y Manuel Molinera» y «Co-desarrolladores: Codex y Claude». Después, por petición expresa de Dreex, se añadió también a Claude: «Co-desarrolladores: Codex y Claude» (excepción consciente a la regla de autoría, decidida por él). Ojo: el resto de AGENTS.md escribe «Manel Molinera»; los Créditos usan «Manuel» por petición expresa.

### 2026-12-14 — Claude Code — Modo espectral: atormentar y tablones
- **Petición**: el fantasma puede atormentar a un superviviente (mitad de velocidad 15 s) pasando por encima de él, solo a uno: al contactar aplica el debuff y vuelve al cuerpo; con F puede poner tablones.
- **Hecho**: `Game.updateHaunting` (rango 42 px, ignora escondidos; `fx.haunt`, flag `C.F.HAUNTED`, `C.getSpeed` ×0,5; parámetros `hauntMs/hauntMult/hauntRange` en `C.ITEMS.spectral`) y `endSpectral` inmediato. En espectral, `Abilities.useAbility` permite solo F = `tryBlockDoor` (tablones del monstruo, 15 s, sin recarga). Avisos privados a ambos y efecto «Atormentado» en el HUD. `npm test` 77/77.

### 2026-12-14 — Claude Code — Reliquia tirada: indicador y objeto Reclamo
- **Petición**: si matan a quien carga y la reliquia queda tirada, que salga un indicador como el del altar; y un objeto que solo aparece en esa situación y trae la reliquia a los pies de quien lo usa (contra monstruos que la campean, incitando a que la devuelvan a su sitio), sin aparecer al instante: mínimo 15 s antes.
- **Indicador**: `Ritual.away(r)` (reliquia en el suelo lejos de su sitio) viaja en `game:relic` y `list()`. `GameScene.updateDroppedArrow()` + `#relic-arrow` (rojo): flecha en el borde con «<reliquia> caído · N m» para supervivientes que no cargan nada y no la ven en pantalla. El minimapa ya marcaba las reliquias en reposo.
- **Reclamo** (`C.ITEMS.recall`, `C.RECALL`): `ItemSystem.updateRecall` lo hace aparecer en un punto libre del mapa solo cuando una reliquia lleva **≥15 s tirada** (`DELAY_MS`) y no hay otro Reclamo; tras recogerse o usarse no vuelve hasta pasados **20 s** (`COOLDOWN_MS`); si la reliquia vuelve a su sitio o la recogen, los Reclamos sueltos desaparecen. No sale en cofres. Al usarlo (`Ritual.recall`): la reliquia tirada más antigua aparece a los pies del usuario y la carga si no lleva otra (si no, queda a sus pies). Sin reliquia tirada no se puede usar (no se consume). Los bots no lo recogen. Icono nuevo.
- **Interpretación**: «cooldown» = los 20 s entre un Reclamo y el siguiente. `npm test` 77/77 (prueba nueva). Pendiente: probarlo con personas.

### 2026-12-14 — Claude Code — Objetos de monstruo: Aullido sombrío y Modo espectral
- **Petición**: dos objetos nuevos para el monstruo (sin commit todavía).
- **Aullido sombrío** (`C.ITEMS.dread`): los supervivientes humanos a menos de 600 px ven la pantalla oscurecida 4 s (velo `#dread-veil`, evento `game:dread`; `game:dreadHowl` da el aullido y el anillo para todos). Es solo visual, sin quitar control.
- **Modo espectral** (`C.ITEMS.spectral`, flag `C.F.SPECTRAL`): el cuerpo se queda inmóvil (entidad `husk` reutilizando los clones, congelada para siempre, no captura) y el jugador pasa a ser un fantasma ×2,3 de velocidad, azulado y semitransparente (alpha 0,5 para él; 0,2 para los supervivientes). **E** vuelve al cuerpo (`Game.endSpectral`) o a los 10 s. En ese modo no captura, no usa habilidades ni objetos, no cuenta para la anti-acampada ni profana reliquias. Los bots no los usan.
- Ambos aparecen en el mapa y los cofres de monstruo (peso 2). Iconos nuevos en `textures.js`. `npm test` 76/76 (dos pruebas nuevas). **Pendiente**: probarlo con personas y ajustar duración (10 s) y velocidad.

### 2026-12-14 — Claude Code — Anti-acampada junto al altar
- **Petición**: si el monstruo se queda cerca de la hoguera esperando a los supervivientes, se congela 10 s (con el efecto de congelado); radio considerable, pero sin que pase por accidente jugando.
- **Regla** (`C.RITUAL.CAMP_*`, `Ritual.updateCamping`, ambos mapas y modos): radio de **380 px** (≈3,5 veces el del altar) y contador de **8 s acumulados** dentro. Salir lo baja al doble de velocidad (no se reinicia de golpe, para que salir un instante no sirva). A los 4 s el monstruo recibe un aviso privado («Estás acampando…»); al llegar a 8 s se congela **5 s** (antes 10; `frozenUntil`, sin moverse ni capturar) y no puede volver a congelarse hasta pasados otros **15 s**. Todos ven el aviso «Monstruo congelado…». Aplica también a los bots y deja de contar cuando el Ritual termina.
- **Prueba**: `npm test` 74/74 (nueva: aviso, descuento al salir, congelación y que pasar 3 s no castiga). **Pendiente**: probarlo con personas; si 380 px/8 s es poco o mucho (una persecución que pasa por el altar no debería llegar a 8 s seguidos).

### 2026-12-14 — Claude Code — HUNTED 67 con las mismas reglas
- **Petición**: en el 67, exactamente los mismos cambios que en el modo normal. Las maderas, el monstruo voluntario/bot, las duraciones (5/7/10 min), el final «convertido no gana» y la guía al altar ya valían en los dos modos. Lo que faltaba: **el instituto del 67 no tenía Ritual**, así que ahí los supervivientes habrían seguido ganando al aguantar. Se quita la excepción en `shared/mapgen.js`: el Ritual existe ahora en bosque e instituto en **ambos modos** (autobús en el instituto del 67; los checksums no cambian porque el Ritual usa su propia semilla). Esto **revierte la decisión anterior** de no tocar el 67 para el Ritual, por petición expresa.
- Ayuda del 67 (`index.html`) actualizada. Pruebas ajustadas (Ritual en los dos modos; en el 67 sin ritual al acabar el tiempo ganan los monstruos): 73/73.

### 2026-12-14 — Claude Code — Sin partidas de 3 min, guía al altar, maderas por el mapa e icono de equipo
- **Duraciones**: `C.DURATIONS_MIN` = [5, 7, 10] (se quita la de 3 min, irreal con el Ritual). Por defecto 5.
- **Guía al altar**: al cargar una reliquia, el altar late en el minimapa con una línea discontinua desde el jugador, y una flecha en el borde de la pantalla (`#altar-arrow`, `GameScene.updateAltarArrow`) indica «la Gran Hoguera / el autobús · N m» mientras el altar no esté a la vista. Si te capturan con ella, el monstruo la devuelve (ya existía).
- **Maderas por el mapa**: no se veían porque solo aparecían mezcladas con el resto de objetos. Ahora hay maderas **garantizadas** (6, o 9 con 4–6 jugadores) que reaparecen a los 10 s (`ItemSystem.woodTarget`, `pendingWood`), se marcan en el minimapa de los supervivientes como tablones marrones y los cofres de las casas también pueden darlas.
- **Monstruo**: confirmado en el código que no queda ninguna recarga de atrancar puerta (`doorCd`/`DOOR_BLOCK_*` eliminados); el aviso de recarga que se veía venía de un servidor arrancado antes del cambio.
- **Icono**: el escudo con tic del distintivo «Tu equipo: superviviente» pasa a ser una figura humana con destellos de farol (`index.html`, `.human-glyph`).
- **Verificado** en Edge: selector de duración [5, 7, 10], 6 maderas, flecha del altar con 153 m tras cargar un muñeco, bot monstruo elegido por el anfitrión, icono nuevo. `npm test` 73/73.

### 2026-12-14 — Claude Code — Nuevas reglas: Ritual obligatorio, convertido no gana y maderas
- **Petición**: (1) los supervivientes que no reúnan los muñecos de paja y los lleven al sitio no pueden escapar → no ganan; (2) un superviviente convertido no gana, ganen los supervivientes o los monstruos; (3) maderas: los supervivientes las recogen (máx. 3) y las ponen con F en las puertas de las casas sin recarga; el monstruo puede ponerlas sin recarga y sin recoger nada, y las rompe manteniendo E 4 s. Después: las del monstruo **duran 15 s**; las del superviviente duran hasta que las rompa un superviviente o un monstruo.
- **Ritual obligatorio**: en los mapas con Ritual (bosque en ambos modos, instituto normal) al acabar el tiempo **ganan los monstruos** (`Game.tick`, `time_up`); los supervivientes solo ganan completando el Ritual. En mapas sin Ritual (instituto de HUNTED 67) el final por tiempo no cambia: ganan los supervivientes. **Decisión mía, revisable**: no he activado el Ritual en ese mapa porque antes se pidió no tocar el 67.
- **Convertido no gana**: el resumen de `game:ended` trae `won` por jugador, decidido en el servidor (`Game.end`): gana quien empezó en el bando vencedor y sigue en él. `Screens.showEnd` lo usa. (Ya se mostraba DERROTA al capturado; ahora es una regla única en el servidor.)
- **Maderas** (`C.PLANKS`: `MAX 3`, `BREAK_MS 4000`, `MONSTER_MS 15000`; objeto `C.ITEMS.wood`; habilidad superviviente 4 = `planks`, tecla F): las maderas sueltas aparecen como objeto de superviviente (peso 30, también en cofres), no ocupan ranura y van a `p.planks`. `Game.placePlank` (superviviente, F) y `Game.tryBlockDoor` (monstruo, E junto a la puerta, sin recarga) → `plankDoor`; `blockedDoors` guarda `team` y `until` (15 s o infinito). **Romper**: mantener E 4 s junto a la puerta (`action:hold {on}`, `Game.updateBreaking`; el monstruo rompe cualquiera, el superviviente solo las de su bando); el servidor envía `game:breaking {pct}` al que rompe. Se quitó la antigua recarga de 20 s y el bloqueo de 5 s (`DOOR_BLOCK_*`). Los bots no recogen maderas.
- **Cliente**: botón MADERAS (F, con `n/3`) solo para supervivientes (`#act-planks`), barra «ROMPIENDO MADERAS» (`#hud-break`), pista de E («Poner maderas» / «Mantén para romper»), E mantenida también en pantalla táctil, icono `item_wood`, ayuda y créditos de reglas actualizados en `index.html`. Evento nuevo `action:hold` (límite `hold`) documentado en `socketHandlers.js`.
- **Pruebas**: `npm test` 73/73 (nuevas: final por tiempo con y sin Ritual, convertido no gana, maderas del superviviente, caducidad y rotura). Verificado en Edge: objetos de maderas en el mapa, botón F con 2/3, maderas en la puerta y barra de rotura al 48 % a los 2 s.
- **Pendiente**: probar el equilibrio con personas (¿3 maderas por mochila y tantas casas hacen demasiado fácil encerrarse? ¿los monstruos rompen con comodidad?); los bots no usan ni rompen maderas; README sin actualizar (eventos `action:hold`).

### 2026-12-14 — Claude Code — Empezar como monstruo, bot monstruo y eliminación del pueblo
- **Petición**: (1) opción arriba en la sala para empezar como monstruo, seleccionable por cualquiera; si varios la piden, el monstruo se sortea entre ellos; (2) el anfitrión puede hacer monstruo a un bot, con un máximo de un monstruo inicial por partida; (3) borrar el mapa del pueblo en ambos modos.
- **Servidor**: `Room.setVolunteer` (evento `room:volunteer {on}`, marca `wantsMonster` en el jugador humano), `Room.setBotMonster` (`room:settings {botMonster}`, solo anfitrión y solo si hay bots; se apaga solo al quitar los bots) y `Room.pickInitialMonster()`. **Prioridad**: si el anfitrión activó el bot monstruo, el monstruo es un bot al azar y los voluntarios se ignoran; si no, sale uno de los voluntarios al azar; sin ninguno, azar como antes. `Game` recibe `monsterId` y sigue creando un único monstruo inicial. `room:update` incluye `wantsMonster` por jugador y `settings.botMonster`.
- **Interfaz**: fila superior de la sala con los botones «EMPEZAR COMO MONSTRUO» (todos) y «UN BOT SERÁ EL MONSTRUO» (solo el anfitrión y solo con bots). `index.html`, `Screens.js`, `lobby.css` (la rejilla de la sala gana una fila; también en la variante apaisada corta). Revisado en 1024×768 y 812×375; el móvil en vertical sigue mostrando el aviso de girar el dispositivo.
- **Pueblo eliminado**: fuera de `C.MAP_TYPES` (el servidor lo rechaza y la sala solo ofrece bosque e instituto), ramas del generador borradas en `shared/mapgen.js` (calles, plaza, ruinas, barricadas, pajares, decoración), reparto del pueblo y sus accesorios en `Cast.js`, y ramas de `GameScene`, `Sound`, `Hud`. Un tipo desconocido cae en el bosque. **Los checksums del bosque y del instituto (ambos modos) no cambian** (24 comparaciones antes/después). README y esta guía actualizados. **Pendiente de limpieza (código muerto, sin efecto)**: ramas `village` en `WorldRenderer.js`, `Terrain.js`, `Materials.js`, `textures.js` (`tiles_village`) y `Atmosphere.js`.
- **Pruebas**: `npm test` 69/69 (nuevas: voluntarios y bot monstruo; el pueblo ya no existe; se retiraron las del pueblo y se ajustaron las del reparto: 12 protagonistas).
- **Pendiente**: probar con personas; decidir si el bot monstruo debe mezclarse con los voluntarios en lugar de tener prioridad.

### 2026-12-14 — Claude Code — Sonido de agarre en la entrada a la sala (modo normal)
- Al cerrarse las garras sobre el panel de la sala (ms 650 de la entrada) suena `Sound.clawGrab()` (roce de hueso, dos chasquidos y golpe sordo, sintetizado). Una vez por entrada, solo en modo normal (no en el 67 ni en la salida) y no suena con movimiento reducido (no hay animación). Código: `LobbyEntrance.js` (`entry.grabbed`, `entry.odd`) y `Sound.js`.

### 2026-12-14 — Claude Code — Entrada animada a la sala desde el menú 67, lema y sonido
- **Entrada y salida animadas de la sala en el 67**: Partida rápida y Crear partida usan la animación de entrada de Codex (corte diagonal, la portada se contrae y se expande, el panel entra) también desde el menú 67, y Abandonar sala la reproduce a la inversa. Antes se saltaban porque la animación medía la portada normal (`#cover`), oculta en el 67. Ahora `Screens.js` pasa `#cover67` cuando `Mode67.on`, y `LobbyEntrance.js` usa un punto de partida propio para esa portada (`anchor`) y no sustituye su fotograma por el de reposo del monstruo. El dibujo del 67 dentro de la sala (`drawOdd` de `Lobby.js`) ya existía.
- **Lema del menú 67**: «¿QUÉ ACABA DE PASAR?» (antes «Si te atrapan, haces el 67.»).
- **Sonido**: al llegar al menú 67 ya no suena la voz «six seven»: `Sound.reveal67(voice = true)` y `Mode67.activate()` la llama con `false`. La música del 67 y los golpes siguen; la revelación dentro de la sala conserva la voz.
- **Verificado** con Edge sin ventana: entrada a cámara lenta y salida a velocidad real; `npm test` 71/71.
- **Nota de prueba**: los temporizadores de la salida usan tiempo real, así que la cámara lenta la corta; hay que medirla a velocidad normal.

### 2026-12-14 — Claude Code — Ajustes del 67: sala, ojos del menú y «LOCURA!»
- **Fallo corregido (sala sin cartel)**: al crear una sala desde el menú 67, la mitad izquierda quedaba vacía (sin luna ni ujier). Causa mía: la pausa de la portada normal en modo 67 (`animatePoster` en `Title.js`) también paraba el dibujo de la sala. Ahora el parámetro `isMenuCover` limita esa pausa a la portada del menú.
- **Fallo corregido (abandonar vuelve al normal)**: pasaba cuando el 67 se activaba **dentro de la sala** (ojos de la sala): el menú no se enteraba. Ahora `Secret67.syncSecret` llama a `enterMode67()` (de `Mode67.js`) al entrar en cualquier sala 67, y al abandonar se vuelve al menú 67. `OddCover.js` observa también `hidden` del menú para reanudar su dibujo al volver.
- **Activación del menú principal cambiada** (a petición de los autores, para que sea más descubrible): ya no es la secuencia 6+7. **Cada ojo del monstruo de la portada se cierra al pulsarlo** (nuevo `art/MenuEyes.js`; `TitleHunter.js` admite `aperture` por lado) y, **al cerrarse los dos, se pasa al 67**. La secuencia 6+7 sigue en la **sala de espera** (servidor sin cambios). Salir del 67 sigue siendo cerrar los dos ojos de la luna.
- **Animación**: «67» se sustituye por **«LOCURA!»** en el estallido, tanto en el menú principal como en las salas (Partida rápida / Crear partida, cuando se activa con los ojos de la sala). El «67» del logo no cambia. Tamaño del texto en `lobby.css` (`.odd-burst b`).
- **Verificado** con Edge sin ventana y clics reales (1280×720 y 390×844): un ojo cerrado no activa nada, los dos sí; sala creada desde el menú 67 con su cartel; 67 activado dentro de la sala y abandono hacia el menú 67; vuelta cerrando los ojos de la luna.

### 2026-12-14 — Claude Code — HUNTED 67 con menú propio, activable desde el menú principal
- **Petición de los autores**: activar el 67 con los clics en los ojos desde el **menú principal** y que ese modo tenga su propio menú principal, Ajustes, Créditos y Cómo jugar, con libertad creativa. Después: para volver al normal, **un clic en cada ojo de la luna macabra; cada ojo se cierra y, al cerrarse los dos, se vuelve al modo normal**.
- **Activar** (cambiado después, ver la entrada anterior): cerrar los dos ojos del monstruo de la portada. Cada clic suena y lanza un destello; al completarlo, estallido de «LOCURA!», cambia la música y aparece el menú 67.
- **Volver**: en el menú 67, un clic en cada ojo de la luna cierra ese ojo (párpados con pestañas, 0,28 s); al cerrarse los dos, la pantalla se oscurece un instante y vuelve el menú normal y la música normal. No hay botón visible (es un secreto).
- **El menú 67**: portada con la luna macabra y el ujier (`OddCover.js`, reutiliza `OddPoster.js`), logo «HUNTED 67», lema «Si te atrapan, haces el 67.», botones en ácido y ciruela y textos propios («¿Qué es esto?», «Reparto», «Tu apodo»). **Ajustes del 67, Reparto y ¿Qué es esto?** usan el cartel de la luna a la izquierda del panel (`OddPanelScene.js`, con zoom y temblor), el panel «rebota» al abrirse y se encoge al volver; mismos controles y ajustes que el modo normal. El texto del 67 se escribe en el HTML con `data-only="67"` / `data-only="normal"` (CSS en `lobby.css`, sección «HUNTED 67 en los menús»). La ayuda del 67 dice que el Ritual solo está en el bosque (el instituto del 67 es el de los pasillos).
- **Salas**: `Mode67.js` (nuevo) coordina todo; `Screens.js` envía `mode: '67'` en `room:create` y `room:quick` cuando el menú está en 67. **Servidor**: `RoomManager.create(isPublic, mode)`, `findPublic(mode)` (las partidas rápidas no mezclan modos) y `Room` acepta `mode`; `socketHandlers.js` valida el modo (cualquier valor distinto de `'67'` es normal). Una sala creada desde el menú 67 abre directamente su cartel (`Secret67.js`, sin repetir la animación).
- **Verificado** con Edge sin ventana y clics reales sobre los ojos en 1280×720 y 390×844: activación, los tres menús, creación de sala en modo 67 y vuelta al normal. `npm test` 71/71 (prueba nueva de salas y partida rápida por modo).
- **Nota**: en la sala el 67 conserva su propia activación por los ojos del cartel de la sala. La condición del Ritual en `mapgen.js` (cambiada en el commit `c836331`) deja el Ritual en el bosque también en modo 67; la ayuda del 67 lo refleja.
- **Pendiente**: ensayar con personas el ritmo de la secuencia de ojos; decidir si la entrada a los menús del 67 necesita algo más que el rebote del panel.

### 2026-12-14 — Claude Code — Cómo jugar: escena del puente, panel nuevo y animación
- **Petición de los autores**: para Cómo jugar, fondo de bosque con luna y un puente sobre el agua, con el superviviente azul sentado en él; sin monstruo; panel más completo y claro; y animación de acceso.
- **Escena** (`client/js/art/HelpScene.js`, nuevo): luna roja grande, tres capas de pinos, agua con reflejo del bosque y de la luna que ondula, bruma, puente de madera en arco con barandilla y pilares (con ondas en su base), juncos y luciérnagas. El superviviente azul (Vega, color 0 de la sala) está sentado en el borde con las piernas colgando, mirando la luna, con el **farolillo en la cintura** y respiración y balanceo suaves. Es una escena a la derecha; en vertical (móvil) el puente baja y el panel queda arriba. Usa la misma paleta del cartel (tinta, rojo y hueso). `showHelpScene(screen, cover)` y `playHelpExit(cover)`, igual que `PanelPoster.js`.
- **Animación de entrada** (≈1 s, desde el menú): corte diagonal de cómic, la luna y el bosque se asientan con un ligero paralaje, el puente entra deslizándose y el superviviente aparece sentado con un pequeño descenso y un destello de su farolillo; el panel sube con fundido. **Vuelta**: la misma animación a la inversa en 640 ms. Con movimiento reducido o al cambiar de pantalla a mitad se cancela.
- **Panel** (`client/index.html`, `#screen-help`, estilos al final de `lobby.css`): ahora es `screen-with-bridge`. Introducción, tarjetas de superviviente y monstruo, sección del Ritual (bosque e instituto y sus reglas), controles con teclas en `kbd`, objetos por equipo y consejos. Con scroll interno. Los estilos de los menús con cartel (`.screen-with-poster`) se comparten con `.screen-with-bridge`.
- **Integración**: `Screens.js` (`show-help` usa `showFromCover`, `show()` y `hideAll()` llaman a `showHelpScene`, y Volver anima también desde Cómo jugar). Ajustes y Créditos no cambian.
- **Verificado** con Edge sin ventana (reloj al 20 % para la transición): entrada, vuelta y pantalla final en 1280×720, y pantalla final en 390×844. Falta probarlo a velocidad real y en un móvil.
- **Pendiente**: ajustar la posición y el tamaño del superviviente o de la luna si los autores lo piden; mantener el texto del panel al día si cambian las reglas.

### 2026-12-14 — Claude Code — Entrada animada a Ajustes y Créditos
- **Petición de los autores**: recrear, para Ajustes y Créditos, la animación de entrada que Codex hizo para la sala: el monstruo de la portada llega hasta la pose de la animación final (la del cartel de los menús secundarios). Cómo jugar queda para después, con otra animación distinta.
- **Qué hace** (940 ms): al pulsar Ajustes o Créditos, un corte diagonal con filo rojo descubre el cartel mientras el monstruo avanza desde su sitio en la portada (con un pequeño salto y una inclinación), crece hasta la pose del cartel y sus astas se estiran. El panel sube desde abajo con fundido, las dos palmas suben desde fuera del encuadre y se abren hacia el panel, y al llegar hay un pequeño rebote. Después sigue la respiración, los parpadeos y el viento de siempre.
- **Cómo está hecho**: `LobbyEntrance.js` exporta `captureCover(cover)` (guarda el fotograma de la portada antes de ocultarla; devuelve `null` con movimiento reducido o pestaña oculta). `Screens.js`: `showFromCover(id)` para `show-settings` y `show-credits` (solo si se viene del menú) y `show()` pasa ese fotograma a `showPanelPoster(screen, cover)`. `PanelPoster.js`: función `approach(t, arrival)` con la línea de tiempo, `arrivalMs = 940`, `endArrival()`, y reutiliza `drawLobbyCut` para el corte. `lobby.css`: clase `.poster-arriving` (opacidad y desplazamiento del panel con `--arrival-opacity` y `--arrival-y`). **Cómo jugar no se ha tocado** (`show-help` sigue con `this.show`).
- **Comportamiento**: con movimiento reducido, o si se cambia de pantalla o de pestaña a mitad, la entrada se cancela y queda la pose final. Durante la entrada el panel no recibe clics (≈1 s). Al volver al menú no hay animación (no se pidió).
- **Verificación**: Edge sin ventana con el reloj de la página al 20 % para capturar fotogramas de la transición en 1280×720 (Ajustes) y 390×844 (Créditos). Faltan por probar con ojos humanos a velocidad real.
- **Vuelta al menú (añadida después, a petición de los autores)**: al pulsar Volver en Ajustes o Créditos (solo si se vino del menú), la entrada se reproduce **a la inversa** en 760 ms: las palmas se retiran, el panel baja y se desvanece, el monstruo se encoge y vuelve a su sitio de la portada (la respiración se apaga para llegar a la pose de reposo) y el corte de cómic se cierra hasta dejar el fotograma de reposo de la portada; después el menú entra con el mismo fundido de 175 ms que usa la salida de la sala. Código: `PanelPoster.js` (`playPosterExit`, `exitMs`, parámetro `age` de `draw`; `approach(t, arrival, exit)` reutiliza la línea de tiempo de la entrada con el tiempo invertido y sin rebote), `LobbyEntrance.js` (`captureCover(cover, true)` mide la portada oculta y usa `paintRestingTitle`), `Screens.js` (`case 'back'`). Cualquier cambio de pantalla o de ajustes a mitad la cancela. Verificado a cámara lenta en 1280×720.
- **Pendiente**: animación propia de Cómo jugar (entrada y vuelta).

### 2026-12-14 — Claude Code — Presentación de 15 minutos (PowerPoint)
- **Petición**: presentación fácil de explicar, de unos 15 minutos, más una explicación muy breve de `manelmolimanso-bit/Llista-de-la-compra`; se irá actualizando. **Enfoque definitivo**: los autores enseñarán el juego y la app en directo, así que la presentación explica **cómo se hizo**, no qué hace.
- **Hecho**: `docs/presentacion/HUNTED_presentacion.pptx`, 14 diapositivas con notas del orador y tiempos. **Orden (a petición de los autores)**: portada general (índice con los dos proyectos) · **portada de Llista de la compra** · cómo está hecha · vídeo de la app · **portada de HUNTED** · de la idea al juego (V1→hoy) · tres carpetas (client/shared/server) · herramientas y por qué · mapa por semilla · problemas reales y soluciones · el arte pintado con código (V1 frente a hoy) · cómo trabajamos con IA · lo que nos llevamos (sin turno de preguntas) · **demo del juego al final**. Se quitaron para agilizar «El servidor manda» (queda una frase en «Tres carpetas»), «Que se vea fluido aunque haya lag» y «El juego hoy» (capturas del Ritual: la demo en directo las sustituye).
- **Capturas nuevas** en `docs/comparativa/actual/` (1280×720, con marcador y anillo de entrega visibles): `bosque-altar`, `bosque-entrega`, `instituto-entrega`, `instituto-aulario`, `bosque-general`. Se sacaron con Edge sin ventana y un monstruo pasivo (cliente por socket) para que no capturase al jugador.
- **Cómo regenerarla** (el contenido vive en `docs/presentacion/build.js`; para actualizarla se edita y se vuelve a ejecutar): en una carpeta cualquiera `npm install pptxgenjs react react-dom react-icons sharp`, y `NODE_PATH=<esa carpeta>/node_modules APPLY_THEME=<ruta de la skill pptx>/scripts/apply_theme.js node docs/presentacion/build.js`. Sin `apply_theme.js` basta con quitar las dos últimas líneas del script (se pierde solo el tema de colores).
- **Comprobado**: archivo válido, nada fuera de las diapositivas y sin desbordes estimados. **No se ha revisado visualmente** (no había LibreOffice): conviene abrirla en PowerPoint y retocar.
- **Pendiente**: ensayar los tiempos (diapositivas ≈ 11 min + demos ≈ 4 min); revisar con Manel la parte de la app (solo se ha usado su README: Kotlin, Jetpack Compose, Firebase Authentication, Cloud Firestore y Open Food Facts).

### 2026-12-13 — Claude Code — Sistema de objetivos «Ritual», nueva embestida y farolillo
- **Petición**: un objetivo más allá de sobrevivir (exploración, cooperación, riesgo, identidad por mapa), sin tocar el pueblo ni HUNTED 67; quitar la Recarga (G): +1 embestida por captura y el Tótem rellena hasta 3 cargas por monstruo; farolillo en el cinturón de los supervivientes (después: «en la cintura y desapercibido»).
- **Ritual**: reliquias que se llevan a un altar. Bosque: muñecos de paja → Gran Hoguera. Instituto: llaves, batería, gasolina y caja de herramientas → autobús. 3 reliquias (4 con 4–6 jugadores) que **despiertan por turnos** (6 % de la partida y luego cada 15 %). Quien carga va un 10 % más lento, no puede esconderse y **late** para los monstruos cada 5 s. La entrega dura 5 s (el doble de rápida con ayuda); la última dura 8 s y late cada 1,5 s. Cada entrega da 5 s de Rastreo a los monstruos. Si cae al suelo, otro superviviente la rescata o un monstruo la **profana** (2,5 s encima: vuelve a su sitio). Completarlo es victoria inmediata (`reason: 'ritual'`).
- **Archivos**: `shared/constants.js` (`C.RITUAL`, `C.F.CARRY`, `C.MONSTER.TOTEM_CHARGES`, `CAPTURE_DASH`; sin habilidad 5), `shared/mapgen.js` (`generateRitual`, semilla propia: los checksums no cambian; reliquias a más de 96 px de cofres y a más de 560 px del altar), `server/game/Ritual.js` (nuevo), `Game.js`, `PlayerState.js`, `Abilities.js`, `BotBrain.js`, `client/js/art/Relics.js` (nuevo), `client/js/systems/RitualView.js` (nuevo), `GameScene.js`, `Hud.js`, `Screens.js`, `Cast.js` y `PlayerView.js` (farolillo), `index.html` (HUD y ayuda), `night.css`, README.
- **Equilibrio**: en la primera versión los bots ganaban el ritual en 33 s; se añadieron el despertar por turnos, entregas más largas y latido más frecuente. Simulación de 200 s con 5 bots: un ritual completado hacia el min 3 y el resto de partidas en 2–3 de 4, con capturas y profanaciones.
- **Pruebas**: `npm test` 67/67 (nuevas: ciclo completo del ritual y que el pueblo y HUNTED 67 no lo tienen; actualizadas: Tótem, embestida y sin G). Revisión en el navegador: marcador del HUD, despertar, reliquia al hombro de quien la carga, Gran Hoguera, zona del autobús, caída al ser atrapado y farolillo en seis orientaciones.
- **Pendiente**: probarlo con personas. Vigilar si los bots monstruo acampan demasiado en el altar y si 3–4 reliquias son muchas en partidas de 3 minutos. No se ha hecho commit.

### 2026-12-13 — Claude Code — Instituto rehecho desde cero (modo Normal)
- **Petición**: rediseñar por completo el instituto con el estilo del bosque, solo en modo Normal, con libertad creativa.
- **Diagnóstico previo**: el campus anterior **no cargaba** (error en `Weather.js` con `h.doors`), usaba interiores teletransportados fuera del mapa y `Math.hypot` en el generador.
- **Concepto**: «el instituto que se tragó el bosque». Recinto vallado dentro de un anillo de bosque, un único plano, pabellones con tejado que se aclara al entrar (mismo lenguaje que las casas del bosque). Ver §1.3.
- **Generador** (`shared/mapgen.js`): `planYard()` (composición fija con variaciones por semilla: aulario, gimnasio, biblioteca, comedor, enfermería, pista, patio, arboleda, círculo ritual, huecos de la valla) y bloque `if (yard)`. Pabellones `kind: 'wing'` con `rooms` (zonas de suelo) y puertas exteriores; paredes `hwall` con estilo `brick`/`inner`; piezas `type: 'sch'` con `kind`. Taquillas con `area`: `hideAt` solo las ofrece desde su propia sala. Troncos huecos en el anillo de bosque. Mapas de 84×64 casillas (96×72 con 4–6 jugadores).
- **Arte** (`client/js/art/School.js`, reescrito): suelo exterior con la hierba y tierra del bosque, asfalto agrietado con hierbas y charcos, líneas de pista, rayuela, sigilo de tiza; tejados pintados por pabellón (pizarra con claraboyas, agujeros, espadaña y rótulo; bóveda de chapa oxidada; teja a cuatro aguas; cubierta plana con extractores; enfermería con cruz verde); suelos por zona (pasillo de terrazo, tarima, ajedrezado, pista de gimnasio, moqueta) con luz de luna por las ventanas; mobiliario y decoración pintados al doble de resolución. Lluvia, luciérnagas y niebla del bosque también en el recinto.
- **Limpieza**: eliminado todo el código del campus (`planCampus`, portales, casos especiales en `Game.js`, `Nav.js`, `GameScene.js`, `LightScene.js`). Pisadas por superficie (madera, baldosa, asfalto, hierba, tierra), minimapa propio y troncos con la cara asomando también en el instituto.
- **Pruebas**: `npm test` 65/65 (prueba del instituto reescrita). 600 institutos generados: alcanzable ≥ 99 %, cofres libres, todos los escondites usables, autobús siempre colocado. Bosque, pueblo e instituto de HUNTED 67 generan **exactamente** los mismos mapas que antes (checksums iguales). Revisión visual en el navegador (exterior, cinco pabellones, menú) y ~160 FPS. Bots: recorren el mapa y entran en los cinco pabellones.
- **Pendiente**: partida real con personas; decidir si el aulario (refugio grande con 4 salidas) favorece demasiado a los supervivientes. Commit `8ab7965`, subido a GitHub junto con las capturas de `docs/comparativa/actual/`.

### 2026-12-13 — Claude Code — Dependencias, git y referencia V1
- **Petición**: instalar dependencias, usar el git existente (GitHub) y guardar la versión temprana para una presentación de comparación visual.
- **Hecho**: `npm install` completo (añade `socket.io-client` y Electron). Git local creado en la carpeta, enlazado a `origin` y apuntando a `origin/claude/gracious-edison-cc1myn` **sin tocar ningún archivo** (rama local `v11`). Etiqueta local `v1-referencia`. Copia de la V1 en `hunted-v1-referencia/` (verificada igual al commit `a91ee8b`), zip original guardado y capturas V1 en `docs/comparativa/v1/`.
- **Commit local** (sin push) de toda la V2–V11 encima de la V1, autor `madebydani` y coautor `manelmolimanso-bit` (correos anónimos de GitHub).
- **Pruebas**: `npm test` → 65/65 OK.
- **Pendiente**: identidad de git para los commits, cómo subir V2–V11 y capturas V11 para la comparativa.

### 2026-12-13 — Claude Code — Análisis inicial V1 → V11 y documentación compartida
- **Petición**: analizar V1 y V11, explicar el proyecto y preparar `AGENTS.md` y `CLAUDE.md`. Sin tocar el código del juego.
- **Hecho**: análisis completo; creados `AGENTS.md` (este archivo) y `CLAUDE.md`. No se ha modificado código.
- **Pruebas**: `npm test` → 38 tests OK; `integration.test.js` no arranca por falta de `socket.io-client` (T1).
- **Pendiente**: confirmar con Dreex el contenido exacto de V11 (§5), decidir prioridades (§10) y T10.

---

## 13. Decisiones abiertas (preguntar a los autores)

- ¿Confirmar la lista de cambios de V11 y qué hizo Codex en V9–V11?
- ¿Con qué identidad de git se hacen los commits y cómo se sube V11 (commit nuevo sobre V1 o historial reescrito)? Manel también trabaja en el repositorio.
- ¿Se mantienen las caricaturas de personas reales en HUNTED 67 para la entrega?
- ¿Se pueden eliminar recursos legado (V7/V8 PNG, `nightfall.png`) y sus tests?

### 2026-12-15 — Codex — Música de Mergo difícil
- MergoCoop.js activa Sound.setMergoMenu durante la selección y la sala. MenuMusic.js deriva createMergoLoop del original sin mutarlo. Al volver, Sound conserva la posición musical relativa. Respetar menuMusic, volumen y la prioridad del tema de 67.

### 2026-12-15 — Codex — Retirada de Mergo
- En HardScene.js, close(false) cierra los ojos y retira la garra antes del fundido a la portada. El panel queda inerte y el fondo intercepta clics durante 1350 ms. Con movimiento reducido se retira de inmediato. close(true) conserva el corte al combate.

### 2026-12-15 — Codex — Unirse a partida en modo normal
- Screens.js monta JoinScene.js solo en la pantalla de código normal. Reutiliza paintTitleHunter y captureCover. La clase forest-join acota join.css y se elimina junto con el lienzo al salir. No cambiar el campo original ni sus eventos.
- El hombro y la capa se elevan antes de que termine de subir la mano. El codo se pliega detrás del letrero y cambia de lado en vertical. Las cuerdas y el panel HTML comparten pivote. La vuelta usa el fotograma de reposo de la portada.

### 2026-12-15 — Claude Code — Cara y agarre del superviviente en Crónicas
- Keeper.js (portrait) reutiliza la cabeza de story/Camp.js, escalada 3,1×, para que Vega sea el mismo personaje que en Historia del monstruo. Se quitan pecas, broche de pino y pelo castaño. El agarre de la insignia pasó a pinza: pulgar sobre el borde izquierdo, tres dedos por la derecha y palma debajo.

### 2026-12-15 — Claude Code — Superviviente de «Cómo jugar»
- HelpScene.js (sitter) usa la cabeza y el sombrero de story/Camp.js a escala .66, como en Crónicas. Además se corrige el módulo negativo de las ondas del agua (t < 0 en el primer fotograma lanzaba IndexSizeError y congelaba la animación).

### 2026-12-15 — Claude Code — Menú en portátiles bajos
- night.css: bloque @media (min-width:651px) and (501px<=alto<=700px) que compacta tagline, campo, huecos y botones del menú para que quepa sin scroll (a 650 px de alto necesita 573 px). Si aun así hiciera scroll, la barra es fina y deja 14 px de margen. Por encima de 700 px de alto, móviles y el modo apaisado bajo no cambian.

### 2026-12-15 — Claude Code — Menú de pausa de partida (normal y 67)
- Nuevo ui/PauseMenu.js + css/pause.css, montado desde main.js. ESC o el botón ⏸ del HUD abren un panel «Continuar / Salir al menú principal». NO pausa la partida (multijugador); mientras está abierto Input.setEnabled(false) y al cerrar se reactiva solo si sigue en partida (store.inGame y HUD visible). La salida usa data-action="to-menu" de Screens (room:leave + toAttract). Si la partida acaba con el panel abierto, se retira solo (comprobación cada 400 ms). Estilos propios para body.mode67.

### 2026-12-15 — Claude Code — El jugador iba más lento que los bots (Prediction)
- systems/Prediction.js reconcile() hacía this.acc = 0 en cada snapshot (15/s), descartando el tiempo acumulado hacia el siguiente paso de 1/30 s. El jugador generaba ~18 pasos/s en vez de 30 (medido) y se movía ~60% de la velocidad nominal, mientras los bots (que viven en el servidor) iban al 100%. Empeoraba con latencia/jitter, por eso se notaba más en la web que en localhost. Se elimina ese reset (prev == pos, así que el dibujado no cambia). Medido en local: 17,8 -> 29,2 pasos/s y 91 -> 172 px/s. El servidor sigue limitando a 1 input/tick (INPUT_BUDGET), así que no permite superar la velocidad nominal. Consecuencia: los jugadores ahora van a la velocidad de diseño (C.SPEED), un poco más rápido que antes; si el equilibrio se nota distinto, retocar C.SPEED, no volver a meter el reset.

### 2026-12-15 — Claude Code — Lag del cooperativo de Mergo: golpes de bala decididos por el invitado
- MergoFight.js: antes el anfitrión evaluaba las balas contra la posición (con retardo y suavizada) y el `ghost` (esquiva) que le llegaban del invitado, así que se podía esquivar en pantalla y recibir el golpe igualmente (error ~ el ping completo). Ahora el invitado detecta en SU pantalla las balas que le dan (guestBulletHits), respeta su propia esquiva/invulnerabilidad y avisa por mergo:up con h:[1,x,y] y v:2. El anfitrión (onRemoteHit) lo acepta con límites: máx. un golpe cada 0,6 s y debe haber una bala a menos de 220 px de lo que dice; retira esa bala y aplica hit(1). Con P.selfHit el anfitrión ya no evalúa balas contra ese invitado; si el cliente es antiguo (sin v:2) sigue evaluándose como antes, así nadie queda invulnerable. El evento 'hit' propio no repite el efecto (predHitAt). Los golpes de manos, suelo, rayos y demás siguen siendo del anfitrión. updateRemotes suaviza con k=40 (antes 22). Medido: red sana (30 snapshots/s, ~1 KB, p95 40 ms en Render), el problema era el modelo de impacto, no el ancho de banda.
