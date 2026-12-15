# HUNTED v10.0

## Actualización gráfica

La V10 conserva la cámara cenital en 2D, los personajes, las reglas y los controles de la V9. Para cada partida, el cliente viste el mapa que genera el juego con nuevas texturas y sombras que responden a la posición del jugador.

- En el bosque, la lluvia cae entre las copas y deja pequeñas ondas. La luz de las puertas se proyecta hacia fuera.
- En el instituto, las paredes muestran hormigón desgastado, conductos y zócalos. Los reflejos de los fluorescentes siguen los cambios de luz sobre las baldosas.

### Inicio rápido

Con Node.js 22.5 o posterior, abre una terminal en la carpeta `hunted` y ejecuta `npm install` la primera vez. Para abrir el juego en ventana, ejecuta `npm run desktop`. Para jugar en el navegador, ejecuta `npm start` y abre `http://localhost:3000`. Usa un solo modo de inicio a la vez porque ambos emplean el puerto 3000.

### Rendimiento

El juego empieza a resolución nativa. Si durante varias mediciones seguidas baja de 34 FPS, reduce la resolución interna del escenario. Cuando hay margen suficiente vuelve a aumentarla. El área visible, la interfaz HTML y el reloj de la partida se mantienen. No hay un límite fijo de 30 FPS. En Ajustes puedes reducir el movimiento de los efectos.

WebGL añade reflejos dinámicos, relieve aparente y la sombra animada del personaje local. Los efectos se aplican antes de la capa de oscuridad para respetar la visibilidad de cada equipo. En dispositivos con Canvas se conservan las texturas nuevas, las sombras del entorno y las partículas. Puedes probar este modo abriendo `http://localhost:3000/?render=canvas`.

Los siete atlas ilustrados con IA se incluyen en `client/assets/ultra/`. El cliente prepara las texturas en `client/js/art/Materials.js` y dibuja los suelos y muros en `Terrain.js` y `Structure.js`. Los módulos de `client/js/systems/` gestionan el relieve (`SurfaceLight.js`), las sombras (`Projection.js`), el ambiente (`Atmosphere.js` y `Weather.js`) y la resolución (`Resolution.js`).

## Historial

**V9** incorporó una portada inspirada en el monstruo original, retratos en la sala, iconos de equipo, resolución dinámica y nuevos escenarios.

**V8:** 168 PNG de 128×128 (28 vistas, cuatro orientaciones por personaje, cuatro fotogramas de marcha y dos de reposo por dirección); monstruo original encapuchado de los bocetos. Se mantiene la cara visible al mirar hacia abajo y se muestran perfiles o espalda al girar. Bots monstruo menos agresivos en los tres niveles: detectan a menor distancia, reaccionan más despacio y usan menos habilidades. Los bots supervivientes reaccionan antes, evalúan conjuntamente las amenazas de su planta y calculan rutas transitables de huida mediante BFS local acotada; usan más sus habilidades, objetos y escondites. No se modifican las velocidades base, las reglas de captura, el sprint ni Manada. Se mantienen los recursos y la configuración Electron de V7.

**V7:** skins de los bocetos aprobados: Elon Musk, El Xokas, Mbappé, Pedro Sánchez, Anotop at (inspirado en Feijóo), La Falete y monstruo con máscara de hockey. 42 fotogramas PNG transparentes, con animaciones de marcha y reposo. El rostro permanece visible con una ligera inclinación al moverse. Se conservan las reglas, dificultad y optimizaciones de V6.

**V6:** dificultad reducida en Fácil, Normal y Experto; sprites originales de seis personajes asignados por el color único de la sala y monstruo con máscara de hockey. Se evita repetir el recorte de objetos si la cámara sigue en las mismas celdas, la búsqueda de objetos cercanos se hace solo al actualizar el HUD y los efectos del HUD se regeneran únicamente si cambian. Sin cambios en velocidad base, colisiones, simulación de red, sprint ni Manada. Los gráficos son caricaturas, no fotos.

**V5:** Manada solo puede usarla el monstruo inicial, una vez por partida, desde la mitad y mientras no haya capturado a ningún superviviente. Los monstruos transformados o de sustitución no pueden usarla. Se conserva Electron y el resto de V4.

**V4:** nueva dificultad Fácil seleccionable en la sala: bots con menos visión, reacción más lenta, más pausas, menor frecuencia de habilidades y memoria de persecución más corta. Normal y Experto conservan sus ajustes. El límite de sprint de V3 sigue vigente.

**V3:** conserva los bots ajustados de V2. Cada monstruo tiene dos sprints de 5 segundos por partida; el HUD muestra los usos restantes. Los supervivientes no cambian.

Videojuego multijugador online de **persecución e infección** para navegador (ordenador y móvil). Un jugador empieza como **monstruo**; cada superviviente que atrapa se transforma en monstruo y se une a la cacería. Los supervivientes ganan si al menos uno aguanta hasta que se acaba el tiempo.

> Proyecto de 2º de DAM. Desarrollado con ayuda de Claude Code. Los escenarios y sonidos se generan por código; los personajes V8 usan ilustraciones generadas para los bocetos del proyecto. Son caricaturas ficticias.

---

## 1. Descripción del videojuego

- De 2 a 6 jugadores por sala. Vista 2D cenital (*top-down*) de un bosque oscuro generado al azar en cada partida.
- Al empezar, el servidor elige un monstruo al azar. Durante 4 segundos el monstruo está quieto (ventaja de salida).
- Cuando un monstruo toca a un superviviente, **el servidor** valida la captura y el superviviente se convierte en monstruo. No queda eliminado: sigue jugando en el otro equipo.
- **Ganan los monstruos** en cuanto no queda ningún superviviente. **Ganan los supervivientes** que sigan vivos cuando acabe el tiempo (5, 7 o 10 minutos; por defecto 5; ya no hay partidas de 3 minutos). Con Ritual en el mapa, aguantar no basta: hay que completarlo.
- En la pantalla final, la victoria personal depende del **papel inicial**: si ganan los monstruos, solo el monstruo inicial ve VICTORIA; los supervivientes capturados ven DERROTA ("Te transformaron"), aunque terminen en el equipo de los monstruos.
- Hay escondites: las copas de los árboles y los arbustos tapan a los jugadores (tu propia copa o arbusto se vuelve transparente para que te veas).
- Objetos y habilidades con tiempos de reutilización (ver apartado 9).

## 2. Tecnologías utilizadas

| Parte | Tecnología |
|---|---|
| Cliente (juego) | Phaser 3.90 (WebGL, con Canvas como alternativa) |
| Cliente (interfaz) | HTML5 + CSS3 + JavaScript (módulos ES) |
| Servidor | Node.js (probado con v26) + Express 4 |
| Tiempo real | Socket.IO 4 (WebSocket) |
| Persistencia | SQLite integrado en Node (`node:sqlite`). Si no está disponible, archivo JSON |
| Pruebas | `node:test` + `socket.io-client` |

Todo en **JavaScript** (sin TypeScript) y sin dependencias nativas que compilar.

## 3. Arquitectura del proyecto

```
hunted/
├─ package.json
├─ README.md
├─ shared/                 ← código común a servidor y cliente
│  ├─ constants.js         velocidades, tiempos, objetos, habilidades
│  ├─ rng.js               números aleatorios con semilla (mulberry32)
│  ├─ collision.js         colisiones círculo/rectángulo + índice espacial
│  └─ mapgen.js            generador procedural del bosque
├─ server/
│  ├─ server.js            punto de entrada (puerto, IPs de la red local)
│  ├─ app.js               crea Express + Socket.IO (también lo usan los tests)
│  ├─ network/socketHandlers.js   todos los eventos Socket.IO
│  ├─ rooms/RoomManager.js        crea/busca salas y genera códigos
│  ├─ rooms/Room.js               una sala: jugadores, anfitrión, ajustes
│  ├─ game/Game.js                LA PARTIDA (bucle autoritativo)
│  ├─ game/PlayerState.js         estado de un jugador en partida
│  ├─ game/ItemSystem.js          aparición y recogida de objetos
│  ├─ game/Abilities.js           habilidades y uso de objetos
│  ├─ db/statsStore.js            estadísticas (SQLite / JSON)
│  └─ utils/validation.js, rateLimiter.js
├─ client/
│  ├─ index.html           pantallas HTML (menú, sala, HUD, final…)
│  ├─ css/style.css
│  ├─ assets/              favicon, manifest.json para sustituir sprites
│  └─ js/
│     ├─ main.js           arranque: Phaser + interfaz + eventos
│     ├─ net.js            envoltorio de Socket.IO
│     ├─ store.js, settings.js
│     ├─ scenes/           BootScene, GameScene, LightScene
│     ├─ entities/PlayerView.js
│     ├─ systems/          Prediction, Interpolation, Input, WorldRenderer
│     ├─ ui/               Screens (menús) y Hud
│     ├─ art/textures.js   texturas de apoyo y animaciones de personajes
│     └─ audio/Sound.js    efectos sintetizados con Web Audio
├─ tests/                  pruebas de integración (clientes Socket.IO reales)
└─ data/                   (se crea solo) base de datos hunted.db
```

**Principio clave: el servidor es la autoridad.** El cliente solo envía *intenciones* (dirección de movimiento, "quiero usar la habilidad 1", "quiero recoger"). Posiciones, roles, capturas, objetos, tiempos y resultado los decide el servidor.

## 4. Instalación de dependencias

Requisitos: **Node.js 22.5 o superior** (para `node:sqlite`; con versiones anteriores las estadísticas se guardan en JSON automáticamente).

```bash
cd hunted
npm install
```

## 5. Cómo iniciar el servidor

```bash
npm start
```

La consola muestra algo como:

```
  HUNTED en marcha
  - Este equipo:      http://localhost:3000
  - Red local:        http://192.168.1.35:3000
```

Variables opcionales: `PORT` (por defecto 3000), `HOST` (por defecto `0.0.0.0`).
Para desarrollo con reinicio automático: `npm run dev`. Para las pruebas: `npm test`.

## 6. Cómo acceder al juego

- En el mismo ordenador: `http://localhost:3000`.
- Desde otro ordenador o un móvil **de la misma red wifi**: la dirección "Red local" que imprime el servidor (por ejemplo `http://192.168.1.35:3000`). Si no conecta, revisa el cortafuegos de Windows: debe permitir Node.js en redes privadas.
- En móvil hay que poner el dispositivo en **horizontal** (si está en vertical sale un aviso).

## 7. Cómo crear una sala

Cada sala comienza en modo normal. Si el anfitrión descubre **HUNTED 67**, todos los jugadores de esa sala ven la animación y pasan al modo secreto. Los supervivientes llevan el nombre de su personaje y los monstruos recuperan su apodo original.

1. Escribe tu nombre en el menú principal.
2. Pulsa **CREAR PARTIDA**. El servidor genera un código de 5 caracteres (por ejemplo `9368S`).
3. En la sala de espera puedes **COPIAR** el código o copiar un **ENLACE** de invitación (`http://…/?sala=9368S`).
4. Como anfitrión (corona dorada) eliges la duración y pulsas **COMENZAR** cuando haya al menos 2 jugadores. La sala indica cuántos faltan.

**JUGAR** (partida rápida) te mete en una sala pública con hueco, o crea una nueva si no hay ninguna.

## 8. Cómo unirse a una partida

- **UNIRSE A PARTIDA**, escribe el código y pulsa UNIRSE; o abre directamente el enlace de invitación.
- No se puede entrar en una sala llena (6) ni en una partida ya empezada.
- Si dos jugadores se llaman igual, el servidor añade un número al segundo.

## 9. Cómo jugar

| Ordenador | Móvil | Acción |
|---|---|---|
| W A S D / flechas | Joystick (mitad izquierda) | Moverse |
| ESPACIO | Botón grande | Habilidad 1: **Sprint** |
| Q | Botón pequeño | Habilidad 2: **Señuelo** (superviviente) / **Rastreo** (monstruo) |
| Shift | Botón rojo (solo monstruo) | **Embestida**: acelerón muy corto (x2,6 durante 0,35 s), 7 s de espera base y hasta 3 cargas. Cada captura devuelve una carga y el **Tótem** rellena las que falten (hasta 3 cargas por monstruo y partida) |
| R | Botón dorado | Habilidad 3, **una vez por partida**: **Destello** (superviviente) / **Manada** (solo monstruo inicial sin capturas, desde mitad de partida) |
| E | RECOGER | Recoger el objeto cercano |
| 1 / 2 | Ranuras | Usar objeto del inventario (máximo 2) |

**Habilidades** (los cooldowns se ven en los botones):
- Superviviente: *Sprint* (x1,6 durante 3 s, gasta 35 de energía, cooldown 6 s) y *Señuelo* (un doble tuyo que corre y silba; 7 s, recarga base de 40 s).
- Monstruo: *Sprint* (x1,6 durante 3 s, recarga base de 6 s, sin energía ni límite de usos) y *Rastreo* (flechas hacia supervivientes a menos de 700 px durante 5 s, cooldown 20 s).

**Objetos** (cada jugador solo ve y recoge los de su equipo; reaparecen con el tiempo):

| Objeto | Equipo | Efecto |
|---|---|---|
| Botas | Superviviente | +35 % velocidad durante 6 s |
| Energía | Superviviente | Energía al máximo, sprint recargado y Destello (R) recuperado |
| Humo | Superviviente | Nube de 9 s: tapa la vista a todos y el servidor deja de enviar a los monstruos la posición de quien está dentro |
| Señuelo | Superviviente | Aparece en el 3 % de los objetos normales de superviviente y en el 5 % de los cofres raros. Doble que corre 9 s y hace ruido; los monstruos lo ven como un superviviente real y explota si lo tocan |
| Invisibilidad | Superviviente | 6 s: el servidor no envía tu posición a los monstruos salvo que estén a menos de 85 px |
| Velocidad | Monstruo | +35 % velocidad durante 6 s |
| Rastreo | Monstruo | Flechas hacia supervivientes a menos de 1100 px durante 8 s |
| Radar | Monstruo | Muestra 3,5 s la posición aproximada (±70 px) de todos los supervivientes |

Consejos: los latidos indican que hay un monstruo cerca; esconderse bajo copas y en arbustos funciona; las hogueras y faroles iluminan zonas del mapa.

### Mapas

En la sala de espera, el anfitrión elige el mapa (todos reciben la misma semilla y el mismo tipo):

| Mapa | Descripción |
|---|---|
| **Bosque oscuro** | Caminos de tierra entre árboles, casas, mansión de dos pisos, cabañas, hogueras, ruinas y círculo de piedras. |

| **Instituto abandonado** | Un instituto abandonado que el bosque ha rodeado. Recinto vallado con huecos, dentro de un anillo de bosque, y **todo en un mismo plano**. Los pabellones tienen tejado y, al entrar, el tejado se aclara como en las casas del bosque: **aulario** (pasillo de punta a punta con aulas a los dos lados y cuatro salidas), **gimnasio**, **biblioteca** (las estanterías cortan la visión), **comedor** y **enfermería** (su cofre es el raro: allí sale el Botiquín). Fuera hay una pista con una **hoguera de pupitres**, un patio con farolas, árboles en alcorques, un **autobús escolar oxidado** y la **campana** (Campanario), y el **círculo de pupitres** con el Tótem. **Taquillas** dentro de los pabellones y **troncos huecos** en el bosque. En HUNTED 67 el plano es el mismo, con las texturas del bosque de 67, tejados de teja y pizarra y el número 67 dibujado junto al Tótem. El autobús no activa el Ritual en este modo. |
| **Ciudad derrumbada** | Una ciudad tras el apocalipsis en una cuadrícula de calles y manzanas. Casi todo son **torres altas en las que no se entra**: se dibujan con la fachada sur levantada sobre la planta (perspectiva oblicua), algunas **inclinadas** o con una esquina **derrumbada**, y se vuelven translúcidas cuando quedas detrás. Solo se entra en unos pocos **locales de planta baja**: supermercado, **farmacia** (cofre raro: Botiquín), **comisaría** (taquillas y la radio de emergencia) y, con 4–6 jugadores, un café bar. Calles con coches abandonados y calcinados, un autobús quemado, vallas de hormigón, un socavón, bidones ardiendo, farolas medio fundidas y pintadas de MERGO. Plaza mayor con jardines crecidos, fuente seca y campana (Campanario); **santuario de Mergo** (Tótem entre bidones ardiendo y su símbolo pintado con espray); solares en ruinas con maleza; y el **helipuerto de evacuación**, al que señalan flechas naranjas «EVAC» pintadas en los cruces. Escondites: **contenedores** pegados a las fachadas y taquillas. Los supervivientes visten de calle: paramédica, repartidor, bombero, skater con pañuelo, obrero con casco y chaleco y radioaficionada con máscara antigás. Generador: `planCity()` y bloque `if (city)` de `shared/mapgen.js`; arte: `client/js/art/City.js`. En **HUNTED 67** el plano es el mismo, con los materiales realistas de sus atlas (tejados de teja y pizarra, fachadas de ladrillo y sillería, puestos de mercado), neones y ventanas en ácido y rosa (SÚPER 67, FARMACIA 67, POLICÍA 67, BAR SEIS SIETE), pintadas «67» y la luna pintada en el santuario (`client/js/art/City67.js`). |

Detalle técnico del instituto: `planYard()` fija la composición (aulario en el centro; gimnasio, pista y biblioteca al norte; comedor, patio y enfermería al sur; arboleda al oeste; círculo ritual al este) con pequeñas variaciones por semilla. Los pabellones son edificios `wing` con zonas interiores (`rooms`) y puertas exteriores que el monstruo puede atrancar. Las taquillas solo se pueden usar desde su propia sala. El arte está en `client/js/art/School.js`. Validado con 600 institutos generados: todo alcanzable, cofres libres y escondites usables.


### Casas y mansión (refugios)

Cada mapa tiene **2 casas** (3 en mapas de 4–6 jugadores) y **1 mansión de dos pisos**. Se entra por las puertas (felpudo delante); al entrar, el tejado se vuelve transparente para ti. Por dentro hay pocos muebles, pegados a las paredes para no cortar el paso: cama y estantería en las casas; chimenea, mesa con sillas, sofá y librería en la planta baja de la mansión; cama, escritorio, armario, sillón y telescopio arriba.

| Ventaja fija | Dónde | Para quién |
|---|---|---|
| **Refugio**: los monstruos que no están dentro del mismo edificio no reciben tu posición (salvo a menos de 85 px). Dura **20 s seguidos** (ver Olfato) | Casas y mansión (los dos pisos) | Supervivientes |
| **Energía ×3**: se recupera el triple de rápido | Casas y mansión | Supervivientes |
| **Cofre**: siempre tiene un objeto de superviviente; vuelve a llenarse 20 s después de vaciarse | Centro de cada casa y planta baja de la mansión | Supervivientes |
| **Cofre raro**: solo invisibilidad, humo, señuelo, **Teletransporte** o **Botiquín** | Piso de arriba de la mansión | Supervivientes |
| **Objeto de monstruo**: junto a la puerta de abajo; solo lo ven los monstruos; reaparece a los **35 s** (más lento que el de superviviente) | Cada casa y planta baja de la mansión (no arriba) | Monstruos |

### Ventajas nuevas de cada equipo

| Ventaja | Equipo | Cómo funciona |
|---|---|---|
| **Botiquín** | Superviviente | Objeto que solo sale en el cofre raro del piso de arriba de la mansión. No se usa a mano: si te atrapa un monstruo llevándolo, se gasta y **no te transformas**. Quedas protegido 2,5 s con un impulso de velocidad y el monstruo queda aturdido 1,5 s. |
| **Destello** (R) | Superviviente | Una vez por partida: congela **3 s** a todos los monstruos (y clones) que estén a menos de 500 px. El objeto **Energía** te lo vuelve a cargar. Sustituye al antiguo Silbato. |
| **Teletransporte** | Superviviente | Objeto poco común (5 % de los objetos de superviviente): te lleva a un punto **aleatorio** del mapa por el que se pueda andar (puede ser cerca o en la otra punta). Los monstruos ven dónde desapareces, pero no adónde vas. |
| **Campanario** | Superviviente | Una campana junto a una hoguera. Al tocarla, **todos los monstruos van un 20 % más lentos durante 4 s**. Recarga compartida de 60 s. |
| **Manada** (R) | Monstruo inicial sin capturas | Se desbloquea a **mitad de partida** (2:30 en una de 5 min), se usa una única vez y se bloquea definitivamente si captura a alguien antes de usarla: aparecen **2 clones** durante **10 s** (el monstruo "se multiplica por 3"). Los clones persiguen al superviviente visible más cercano y capturan por contacto; la captura cuenta para su dueño. El Destello también los congela. Sustituye al antiguo Aullido. |

### Ritual (objetivo del bosque, del instituto y de la ciudad)

**Desde el 14-dic el Ritual es obligatorio** en el bosque y el instituto, en los dos modos (también HUNTED 67): si se acaba el tiempo sin completarlo, ganan los monstruos. Un superviviente convertido nunca gana. **Maderas**: los supervivientes las recogen (máx. 3), las ponen con `F` en las puertas sin recarga y duran hasta que se rompan; los monstruos las ponen con `E` (15 s, sin recarga, sin recoger) y cualquiera las rompe manteniendo `E` 4 s (el superviviente, solo las de su bando).

| Mapa | Reliquias | Altar | Al completarlo |
|---|---|---|---|
| **Bosque**: *Los muñecos de paja* | Muñecos de paja con astas de ramitas, escondidos en casas, en el piso de arriba de la mansión, en ruinas y junto al Tótem | **La Gran Hoguera** (círculo de estacas con cintas rojas), que crece con cada muñeco | Los muñecos arden y la bestia huye del fuego |
| **Instituto**: *El autobús* | Llaves (aulario), batería (gimnasio), gasolina (comedor) y caja de herramientas (cobertizo) | **El autobús escolar** oxidado, que enciende los faros pieza a pieza | El autobús arranca y los supervivientes escapan |
| **Ciudad**: *La evacuación* | Radio de emergencia (comisaría), batería (un coche abandonado lejos del helipuerto), antena (solar en ruinas) y bengalas (farmacia o supermercado) | **El helipuerto** de una manzana tomada por el ejército, con sacos terreros y cuatro focos que se encienden pieza a pieza | El helicóptero llega y los supervivientes escapan de la ciudad |

- Hay **3 reliquias** (4 con 4–6 jugadores). **Despiertan por turnos**: la primera al 6 % de la partida y las demás cada 15 %. Hasta entonces se ven dormidas. Con cada despertar la caza se desplaza por el mapa.
- **E** junto a una reliquia despierta: cargarla. Solo se carga una a la vez. Con ella vas un **10 % más lento**, **no puedes esconderte** y su **latido** revela tu posición a los monstruos cada 5 s, aunque estés invisible o refugiado. Pulsa **E** sin nada cerca para soltarla y que la lleve otro.
- **Entregar**: quédate en el círculo del altar **5 s**; con otro superviviente dentro va el doble de rápido. La **última entrega dura 8 s** y su latido se oye cada 1,5 s: es el clímax.
- Cada entrega da a **todos los monstruos 5 s de Rastreo**.
- Si atrapan a quien carga, la reliquia **cae al suelo**. Otro superviviente puede rescatarla, o un monstruo puede quedarse **2,5 s encima para profanarla**: vuelve a su sitio de origen.
- Los bots también lo juegan: los supervivientes buscan, llevan y ayudan a entregar; los monstruos persiguen primero a quien carga, siguen los latidos, profanan las reliquias caídas y vigilan el altar.
- Detalle técnico: `generateRitual()` en `shared/mapgen.js` usa su propia semilla (no cambia el mapa ni su checksum) y `server/game/Ritual.js` aplica las reglas. El HUD muestra una ranura por reliquia, y el minimapa el altar y las reliquias libres.

Los supervivientes llevan además un **farolillo** pequeño en la cintura, con un brillo cálido.

### Bots

En la sala de espera, el anfitrión puede **rellenar con bots** (de 0 hasta completar 6 jugadores) y elegir su nivel:

| Nivel | Cómo juega |
|---|---|
| **Fácil** | Reacciona más lentamente, detecta a menos distancia, duda más, usa menos habilidades y pierde el rastro antes. |
| **Normal** | Piensa más despacio, ve menos, se mueve con algo de imprecisión y usa habilidades y objetos solo a veces. |
| **Experto** | Reacciona rápido, ve más lejos, se adelanta a tu dirección de huida y usa habilidades y objetos con más frecuencia que Normal (Embestida, Sprint, Manada, Destello, Teletransporte, humo...). |

- Ajuste V8: los monstruos de los tres niveles reaccionan más despacio, detectan a menos distancia y usan menos habilidades; los supervivientes tienen parámetros separados, reaccionan antes, escogen rutas de huida transitables y aprovechan mejor los recursos defensivos. Las velocidades base y las reglas de los jugadores no cambian.
- Así se puede jugar **solo** (1 persona + bots), en pareja o como se quiera.
- Los bots **no hacen trampas**: un bot monstruo solo persigue a quien un jugador monstruo también vería (no ve a quien está invisible, en humo, escondido o refugiado), y para encontrar escondidos tiene que registrar o usar el Rastreo.
- Si entra una persona con la sala llena de bots, un bot le deja su sitio. Si se van todas las personas, la sala se cierra.
- Los bots también **cambian de planta**: si su objetivo está en otro piso, van primero a la escalera más cercana que lleve allí.
- Detalle técnico: los bots se mueven por la rejilla de celdas alcanzables de cada planta con una búsqueda en anchura (`server/game/Nav.js`) y deciden en `server/game/BotBrain.js`. Meten sus inputs en la misma cola que un jugador, así que el servidor les aplica las mismas reglas (velocidad, colisiones, recargas).

### Escondites

Cada mapa tiene sitios donde un superviviente puede meterse con **E**:

| Mapa | Escondites |
|---|---|
| Bosque | **Troncos huecos** repartidos por el bosque y **armarios** dentro de las casas y en el piso de arriba de la mansión |
| Instituto | **Taquillas** en las aulas, el gimnasio y la biblioteca, y **troncos huecos** en el bosque que rodea la valla |

- Al esconderte, tu personaje se coloca **dentro** del escondite (en un pajar se te ve asomando entre la paja; solo lo ven tú y tus compañeros). Al salir, vuelves al sitio desde el que entraste.
- Dentro, el monstruo **no recibe tu posición** (ni aunque esté pegado) y **no puede capturarte por contacto**: tiene que **registrar** el escondite con **E**, o descubrirte con sus habilidades (Rastreo, Radar y Aullido sí detectan a quien está escondido).
- Si te encuentra, sales aturdido 1,3 s. Si registra un escondite vacío, pierde 2,5 s.
- Se sale moviéndose o pulsando E. Como mucho 20 s seguidos dentro; después hay que esperar 6 s para volver a esconderse. Solo cabe una persona por escondite.

### Recargas según el número de monstruos

Cuantos más monstruos hay, más cuesta a cada uno usar sus habilidades y más ayuda reciben los supervivientes: con cada monstruo de más, **+12 % de recarga para los monstruos** (hasta +60 %) y **-10 % para los supervivientes** (hasta -45 %). Afecta a las habilidades normales (Sprint, Señuelo, Rastreo y Embestida); las de un solo uso no cambian. Los círculos de recarga del HUD tienen en cuenta este cambio.

### Humo

La nube de humo tiene ahora un radio de **200 px** (antes 150), y los monstruos que entran en ella van un **30 % más lentos**.

### Refuerzo del monstruo (tras las primeras partidas)

Las primeras partidas reales mostraron que el monstruo era demasiado débil: se le podía "torear". Cambios:

- **Valores base**: velocidad 182 (superviviente 160), alcance de captura 38 px, Sprint de 3 s con recarga base de 6 s y usos ilimitados.
- **Embestida** (Shift): acelerón corto para cerrar la distancia en el último momento.
- **Sed de sangre**: tras capturar, ese monstruo gana 4 s de velocidad.
- **Frenesí**: en el último minuto, o cuando queda 1 superviviente (en partidas de 3 o más jugadores), todos los monstruos van un 10 % más rápido.
- **Rastro**: los supervivientes que esprintan o llevan botas dejan huellas durante 3 s, visibles solo para los monstruos (no si son invisibles o están dentro de un edificio).
- **Cepo** (objeto de monstruo): trampa invisible para los supervivientes; el que la pisa queda inmóvil 2 s. Durante 5 s, quien colocó el cepo ve el nombre, una flecha y el punto de impacto en el minimapa.
- **Más objetos de monstruo**: la mitad de los objetos sueltos son suyos, y el de las casas reaparece a los 25 s.
- A cambio, **morder un señuelo aturde al monstruo 2 s** (petición del usuario).

### Ventajas de los monstruos

| Ventaja | Cómo funciona |
|---|---|
| **Atrancar puerta** | Con **E** junto a una puerta (si no hay un objeto cerca) el monstruo la bloquea **5 s** con tablones. Recarga: 20 s. Quien esté en el hueco sale empujado. |
| **Guarida** | El monstruo **inicial** recibe un **Rastreo gratis** (6 s, alcance 900 px) la primera vez que entra en la mansión. Solo una vez por partida. |
| **Olfato** | El refugio solo oculta **20 s seguidos** en el mismo edificio (los dos pisos de la mansión cuentan como uno). Después sale "¡Olfateado!" y hay que estar **10 s fuera** para que vuelva a funcionar. Evita que alguien se quede escondido toda la partida. |
| **Tótem** | En el centro del círculo de piedras (bosque) o del círculo de pupitres (instituto). Al tocarlo, el monstruo **recupera las embestidas que le falten**, con una reserva de **3 cargas por monstruo y partida** (cada nuevo monstruo empieza con la suya). Ya no recarga el Sprint. |

La **escalera** (peldaños con flecha) cambia de piso al pisarla, con una espera de 0,7 s para no rebotar. Los monstruos también pueden entrar y subir: un edificio es un refugio, pero también puede ser una trampa.

Los supervivientes solo ven su propia posición en el minimapa, incluso en la planta superior de la mansión.

Detalle técnico: el piso de arriba está dibujado fuera del bosque (debajo del mapa) y la escalera teletransporta. Así se reutilizan las mismas colisiones, capturas y visibilidad sin tener que programar "capas" de altura. En el minimapa, el piso de arriba se dibuja sobre la posición de la mansión.

**Accesibilidad (AJUSTES)**: volumen general, música del menú, reducir animaciones (sin vibración de cámara, partículas ni parpadeos; también se respeta `prefers-reduced-motion` del sistema), nombres grandes y alto contraste, y forzar los controles táctiles. Los equipos se distinguen por **forma** además de por color (● superviviente, ▲ monstruo).

## 10. Comunicación Socket.IO

**Cliente → servidor** (los marcados con *ack* devuelven `{ok, error}`):

| Evento | Datos | Descripción |
|---|---|---|
| `room:create` | `{name}` | Crea sala privada (ack con el código) |
| `room:join` | `{name, code}` | Se une por código |
| `room:quick` | `{name}` | Partida rápida (sala pública) |
| `room:leave` | – | Abandona la sala |
| `room:settings` | `{durationMin?, mapType?, botMonster?}` | Solo anfitrión. `botMonster` hace que el monstruo inicial sea un bot (necesita algún bot) |
| `room:volunteer` | `{on}` | Cualquier persona pide empezar como monstruo. Si varias lo piden, se sortea entre ellas; si el anfitrión activó `botMonster`, manda su decisión |
| `room:bots` | `{count, level}` | Solo anfitrión: rellenar con bots (normal / experto) |
| `room:swap` | `{action: 'request', targetId, ownColor, targetColor, mapType, mode}` | Pedir intercambio en la sala de espera. Con un bot se aplica al momento. El servidor comprueba que los personajes siguen siendo los elegidos. |
| `room:swap` | `{action, id}` | El destinatario puede aceptar (`accept`) o rechazar (`reject`). El solicitante puede cancelar (`cancel`). La petición caduca a los 30 s. |
| `game:start` | – | Solo anfitrión y con ≥ 2 jugadores (los bots cuentan) |
| `input` | `[seq, dx, dy]` | Dirección normalizada, ~30 por segundo **solo mientras te mueves** |
| `action:ability` | `{slot: 1\|2}` | Usar habilidad |
| `action:hold` | `{on}` | E mantenida o soltada: romper maderas de las puertas (4 s) |
| `action:pickup` | – | Recoger objeto |
| `action:useItem` | `{slot: 0\|1}` | Usar objeto |
| `map:full` | – | Pide el mapa entero si el checksum no coincide |

**Servidor → cliente**:

| Evento | Descripción |
|---|---|
| `hello` | Identificador único del jugador |
| `room:update` | Estado de la sala (jugadores, anfitrión, ajustes) |
| `room:swap` | Solo para los implicados. `{id, from, to, status}` con estado `pending`, `accepted`, `rejected`, `cancelled` o `expired`. Al cambiar los personajes se envía `room:update` a toda la sala. |
| `room:hostChanged`, `room:playerLeft` | Cambios en la sala |
| `game:started` | Semilla del mapa, checksum, roles, posiciones iniciales y objetos |
| `state` | Snapshot (15/s) **personalizado** para cada jugador |
| `game:playerTransformed` | Captura/transformación |
| `game:itemSpawned`, `game:itemCollected`, `game:itemUsed` | Objetos |
| `game:abilityUsed`, `game:decoySpawned`, `game:decoyGone`, `game:smoke`, `game:radar` | Efectos |
| `game:stairs` | Has cambiado de piso en la mansión (transición) |
| `game:door` | Puerta atrancada o liberada (los clientes la añaden a sus colisiones) |
| `game:notice`, `game:totem` | Avisos de Guarida y Tótem |
| `game:saved`, `game:bell`, `game:flash`, `game:teleport` | Botiquín, Campanario, Destello y Teletransporte |
| `game:pack`, `game:cloneGone` | Manada: aparecen y desaparecen los clones |
| `game:hidden`, `game:found`, `game:searched` | Escondites: entrar/salir, encontrado, registrado vacío |
| `game:relic`, `game:relicPing` | Ritual: estado de cada reliquia (despierta, cargada, caída, profanada, entregada) y latido de quien carga (solo a los monstruos) |
| `game:playerLeft`, `game:ended` | Abandonos y resultado final |

**Cómo se mantiene todo sincronizado:**
1. **Mapa**: el servidor solo envía la **semilla**. Cliente y servidor ejecutan el mismo `shared/mapgen.js` y obtienen el mismo bosque. El cliente compara un **checksum**; si no coincidiera, pide el mapa completo (`map:full`). El generador solo usa operaciones exactas en todos los motores (sin `sin`/`cos`).
2. **Jugador propio (predicción)**: el cliente mueve a su personaje al instante con el mismo código de colisiones que el servidor y envía cada paso numerado (`seq`). El servidor responde con su posición oficial y el último `seq` procesado; el cliente se recoloca y reaplica los pasos pendientes. Las pequeñas diferencias se corrigen suavemente.
3. **Otros jugadores (interpolación)**: se dibujan ~110 ms en el pasado, interpolando entre dos snapshots, para que se vean fluidos aunque solo lleguen 15 por segundo.
4. **Datos mínimos**: cada snapshot envía, por jugador, posición entera, ángulo con 2 decimales y una máscara de bits de estados (`flags`). Objetos, humo y señuelos se envían como eventos sueltos, no en cada snapshot.
5. **Aislamiento de salas**: cada sala usa su canal Socket.IO (`room:<código>`) y la sala de cada socket se guarda en el servidor (`socket.data.roomCode`); ninguna acción indica a qué sala va, así que no se puede interferir en otra partida.

**Seguridad y estabilidad:**
- Validación de nombres, códigos, inputs (números finitos, vector ≤ 1, `seq` creciente) y ranuras.
- Límite de frecuencia por socket (*token bucket*) para cada tipo de evento.
- **Anti speed-hack**: el servidor procesa como máximo 1 input por tick (con una pequeña reserva de 4 para el lag); enviar 200 inputs de golpe no te hace ir más rápido (comprobado en los tests).
- Cada partida tiene su propio `setInterval`, que se limpia al terminar (`Game.end`) o si la sala se vacía (`Room.destroy`). Tras el final no se envían más snapshots (comprobado en los tests).
- Un error dentro del bucle de una partida termina esa partida, no el servidor.
- Desconexiones: si se va el anfitrión, el siguiente jugador pasa a serlo; si en partida se va el último monstruo, un superviviente al azar ocupa su lugar; si queda un solo jugador, la partida termina (`players_left`).

## 10b. Secreto de Mergo y modo cooperativo (solo modo normal)

Easter egg aislado en `client/js/secret/` (no existe en HUNTED 67 y no toca las reglas de las partidas):

- **Progreso**: escapar como superviviente en los tres mapas rellena un contador discreto 0/3 del menú (localStorage, `hunted.mergo.v1`). Al completarlo, tras la pantalla de victoria, empieza el combate individual contra Mergo (presagio y despertar en `MergoOmen.js`, combate en `MergoFight.js`).
- **Combate**: 960×720 propio, vista cenital, esquiva y disparo de brasas, tres fases, la Manada de mini Mergos y un abismo. Perder devuelve el contador a 0/3; vencer desbloquea para siempre el **Modo Difícil**, con reintentos ilimitados.
- **Cooperativo (solo Modo Difícil)**: «MERGO: MODO DIFÍCIL» abre una sala (`MergoCoop.js`) para jugar en solitario o con hasta 3 amigos con código de sala; todos necesitan el Difícil desbloqueado. El **servidor solo retransmite** (`server/rooms/MergoCoop.js`) y **el anfitrión simula el combate**, enviando estados ~30 veces por segundo; los invitados predicen su movimiento y disparos. La vida de Mergo, la de sus manos, el ritmo y la Manada escalan con el número de jugadores y hay tres ataques exclusivos: la mano que atrapa, las almas encadenadas y los sellos del Aullido. Quien cae queda de espectador. Eventos: `mergo:create`, `mergo:join`, `mergo:mode` (dificultad de la sala), `mergo:peek` (¿el código de «Unirse a partida» es de una sala de Mergo?), `mergo:leave`, `mergo:start`, `mergo:finish`, `mergo:up` (invitado → anfitrión) y `mergo:down` (anfitrión → sala).
- **Hardcore**: se desbloquea venciendo a Mergo en Difícil (en solitario o en cooperativo). Entonces el rótulo «MODO DIFÍCIL» de la sala de Mergo se convierte en un selector Difícil / Hardcore. En una sala Hardcore basta con que el anfitrión lo tenga desbloqueado: puede invitar a cualquiera, que entra con el código desde la propia sala o desde «Unirse a partida». Cuatro fases, música que se intensifica en cada una, ataques propios (Llanto de sangre, Las fauces, El eclipse, Astas cruzadas, combinaciones de dos ataques y espasmos en la fase final) y una máscara que se desfigura a medida que pierde vida. Escala con el número de jugadores igual que el Difícil.
- **Depuración**: con `?debug` en la dirección aparece un panel (F9 lo oculta) para fijar el progreso, empezar el combate, saltar fases y lanzar ataques.

## 10c. Crónicas del superviviente (logros)

- Nueva sección del menú principal (solo modo normal): el superviviente azul, de espaldas en una cabaña de noche (lluvia en la ventana, farol, vela y el libro de la historia), frente al tablón donde se clavan las insignias. La puerta se abre al entrar y se cierra al salir.
- **26 logros** en cinco grupos (supervivencia, el Ritual, infección, la historia y secretos), con rarezas común, rara, épica y legendaria y un contador de completado. Cada uno tiene su propia ilustración pintada por código (`client/js/chronicles/Badges.js`). Los bloqueados se ven en ceniza; los secretos son sobres lacrados sin nombre, descripción, icono ni categoría.
- Al conseguir uno aparece abajo a la izquierda una nota clavada con su insignia y un sonido según la rareza; no recibe clics y, durante un combate secreto, espera a que termine.
- El progreso se guarda en el navegador (`hunted.chronicles.v1`). Nada cuenta en modo depuración (`?debug`) ni en partidas en las que el servidor de pruebas ha usado comandos de depuración (`debugged` en el resumen de `game:ended`). HUNTED 67 no participa.
- Al 100 %: la **bufanda carmesí de Aldren**, solo estética, con una animación propia. Se puede llevar o guardar desde el tablón y la ven todos los jugadores de la partida (`room:create` / `room:join` / `room:quick` admiten `scarf: true`; el reparto de `game:started` incluye `scarf`).
- Para añadir un logro: una entrada en `client/js/chronicles/Catalog.js`, su ilustración en `Badges.js` y su condición (`end(ctx)` al terminar una partida o `Chronicles.unlock(id)` donde ocurra).

## 11. Capturas y transformaciones

En cada tick (30 por segundo) `Game.checkCaptures()`:

1. Lista los monstruos que **pueden** capturar (ni congelados al inicio ni protegidos tras transformarse).
2. Recorre los supervivientes uno a uno y busca el monstruo más cercano con distancia entre centros < 32 px.
3. Si lo hay, `Game.capture()`:
   - `transformToMonster()`: cambia el rol, vacía el inventario, congela 1,6 s (animación de transformación) y protege 3,5 s (no puede capturar todavía).
   - Suma la captura al monstruo y anota quién y cuándo (para la pantalla final).
   - Emite `game:playerTransformed` a toda la sala (efecto visual, sonido, cámara).
   - Si no quedan supervivientes, termina la partida al instante (victoria de los monstruos).

**No puede haber doble captura**: Node ejecuta el tick de principio a fin sin interrupciones y el superviviente cambia de rol en cuanto se captura, así que cuando el bucle mira al siguiente monstruo ya no es superviviente. El cliente **nunca** decide una captura: solo dibuja lo que dice el servidor.

## 12. Módulos principales (explicación para la defensa)

- **`shared/rng.js`**: generador pseudoaleatorio con semilla. Misma semilla ⇒ misma secuencia en cualquier ordenador. Es lo que permite enviar solo un número en lugar del mapa entero.
- **`shared/mapgen.js`**: crea el bosque: puntos de interés separados (cabañas, hogueras, ruinas, círculos de piedras), caminos que los conectan (árbol de expansión mínima de Prim + 2 atajos), claros, árboles y rocas con separación mínima (siempre cabe un jugador entre dos obstáculos, así no se forman zonas cerradas) y un *flood fill* que marca las celdas alcanzables. Solo ahí aparecen jugadores y objetos.
- **`shared/collision.js`**: el jugador es un círculo; los obstáculos, círculos o rectángulos. `move()` mueve por ejes separados para "resbalar" por las paredes. Una rejilla espacial evita comprobar los ~650 obstáculos en cada paso.
- **`server/rooms/*`**: `RoomManager` genera códigos únicos y encuentra salas públicas; `Room` gestiona jugadores, anfitrión, colores, inicio y vuelta a la sala de espera tras la partida.
- **`server/game/Game.js`**: el corazón del juego. Bucle de 30 ticks/s: inputs → energía/efectos → capturas → temporizador → snapshots (15/s). También filtra qué ve cada jugador (invisibilidad, humo, señuelos).
- **`server/game/ItemSystem.js` / `Abilities.js`**: reglas de objetos y habilidades, con todas las comprobaciones (distancia, equipo, inventario lleno, cooldowns, energía).
- **`server/network/socketHandlers.js`**: traduce eventos de red a llamadas a `Room`/`Game`, siempre validando primero.
- **`client/js/scenes/GameScene.js`**: dibuja la partida: construye el mundo, gestiona predicción/interpolación y reacciona a los eventos.
- **`client/js/scenes/LightScene.js`**: capa de oscuridad. Rellena la pantalla de azul casi negro y "borra" círculos de luz (jugador, hogueras, faroles, linternas de compañeros).
- **`client/js/systems/Prediction.js` / `Interpolation.js`**: ver apartado 10.
- **`client/js/art/textures.js`**: todos los sprites (personajes con animación de caminar y reposo, árboles, rocas, cabañas, objetos…) dibujados con Canvas 2D.
- **`client/js/ui/*`**: menús, sala de espera, HUD y pantalla final en HTML/CSS (más fácil de hacer *responsive* y accesible que dentro del canvas).

## 13. Sustituir los gráficos

Los sprites se generan en `client/js/art/textures.js`, cada uno con una clave (`canopy0`, `surv0_w1`, `mon_i0`, `item_boots`, `cabin1`…). Para usar una imagen propia, guárdala por ejemplo en `client/assets/environment/` y añádela a `client/assets/manifest.json`:

```json
{ "images": { "canopy0": "assets/environment/canopy0.png" } }
```

BootScene carga primero esas imágenes y el generador no sobrescribe las que ya existen. Es conveniente usar el mismo tamaño que la textura generada.

## 14. Pruebas

```bash
npm test
```

Son 25 pruebas de integración que arrancan el servidor real en modo test y conectan varios clientes Socket.IO: mapa determinista y jugable; salas (crear, unirse, código inválido, aislamiento, reasignación de anfitrión); inicio (misma semilla, un monstruo, posiciones válidas, nadie entra a mitad de partida); movimiento (sincronización, colisiones, límite de velocidad, inputs basura); capturas (congelación inicial, protección, sin doble captura, victoria de los monstruos, fin de los snapshots, revancha); victoria por tiempo; objetos; habilidades; invisibilidad; desconexiones; partida rápida; casas (generación, refugio, energía ×3, cofre); mansión (dos pisos, escaleras, minimapa privado, cofre raro); ventajas de los monstruos (tótem, guarida, atrancar puerta, olfato); objetos de las casas por equipo y su reaparición; botiquín, silbato, campanario y aullido; refuerzo del monstruo (embestida, sed de sangre, frenesí, rastro, cepo, señuelo que aturde); mapa Pueblo en ruinas (selección, generación, ruinas sin refugio); escondites, humo que frena y recargas según el número de monstruos; escondites y obstáculos propios del pueblo; destello, manada con clones, teletransporte, posición dentro del escondite y partidas con bots; mapa Instituto (laberinto, plantas, taquillas, bots entre plantas); la Energía recupera el Destello.

El modo test (`HUNTED_TEST=1` o `createApp({testMode:true})`) activa un evento `debug` (teletransporte, saltar la congelación, cambiar el tiempo restante, dar objetos) que **no existe** en el modo normal.

## 14b. Rendimiento

- **Bucle del servidor a 30 ticks/s reales**: en Windows, `setInterval` de 33 ms se ejecuta cada ~47 ms (solo 21 ticks/s). Los movimientos se acumulaban en cola y se descartaban, y el jugador "tironeaba" al corregirse. Ahora el bucle se llama cada ~17 ms y ejecuta tantos ticks como correspondan al tiempo real transcurrido (`Game.loop()`). Medido: 30,0 ticks/s y 15 snapshots/s; un tick con 6 jugadores (5 bots) cuesta ~0,1 ms.
- **Oscuridad a media resolución**: la capa de luz (`LightScene`) se calcula a la mitad de tamaño y se estira (4 veces menos píxeles por fotograma).
- **Recorte por zonas**: los objetos fijos del mapa se agrupan en celdas de 256 px y solo se dibujan los cercanos a la cámara. En el bosque se dibujan unos 650 de 2.550 objetos.
- **Red**: cada snapshot pesa ~700 bytes (unos 10 KB/s por jugador).

## 15. Limitaciones conocidas y decisiones técnicas

- **No hay reconexión**: si un jugador pierde la conexión, sale de la sala; si vuelve a entrar, lo hace como jugador nuevo.
- La invisibilidad y el humo se aplican en el servidor (no se envía la posición), pero los señuelos sí llegan a los monstruos como entidades con id `d…`; alguien que inspeccione el tráfico podría distinguirlos.
- Los obstáculos tienen colisión; arbustos y copas de árboles **no** (sirven para esconderse).
- Con una rejilla de 32 px pueden quedar algunas celdas libres sueltas (menos del 1 %, huecos entre árboles demasiado estrechos para entrar); se excluyen de las zonas de aparición.
- Si el navegador abre el juego en una pestaña con tamaño 0 o WebGL falla al crear framebuffers, el juego espera al tamaño real o usa el renderizador Canvas (`?render=canvas` lo fuerza).
- Pensado para red local. Para jugar por internet haría falta desplegarlo en un servidor accesible (no incluido).
