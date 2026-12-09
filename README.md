# HUNTED

Videojuego multijugador online de **persecución e infección** para navegador (ordenador y móvil). Un jugador empieza como **monstruo**; cada superviviente que atrapa se transforma en monstruo y se une a la cacería. Los supervivientes ganan si al menos uno aguanta hasta que se acaba el tiempo.

> Proyecto de 2º de DAM. Desarrollado con ayuda de Claude Code. Todos los gráficos y sonidos se generan por código (no hay recursos con derechos de autor).

---

## Capturas

| Menú principal | Sala de espera |
|---|---|
| ![Menú principal](docs/img/menu.png) | ![Sala de espera con bots](docs/img/sala.png) |

| Partida (como monstruo) | Cómo jugar |
|---|---|
| ![Partida](docs/img/partida-2.png) | ![Pantalla Cómo jugar](docs/img/como-jugar.png) |

---

## 1. Descripción del videojuego

- De 2 a 6 jugadores por sala. Vista 2D cenital (*top-down*) de un bosque oscuro generado al azar en cada partida.
- Al empezar, el servidor elige un monstruo al azar. Durante 4 segundos el monstruo está quieto (ventaja de salida).
- Cuando un monstruo toca a un superviviente, **el servidor** valida la captura y el superviviente se convierte en monstruo. No queda eliminado: sigue jugando en el otro equipo.
- **Ganan los monstruos** en cuanto no queda ningún superviviente. **Ganan los supervivientes** que sigan vivos cuando acabe el tiempo (3, 5, 7 o 10 minutos; por defecto 5).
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
│     ├─ art/textures.js   todos los sprites dibujados con Canvas 2D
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
| F | Botón rojo (solo monstruo) | **Embestida**: acelerón muy corto (x2,6 durante 0,35 s), recarga 7 s |
| R | Botón dorado | Habilidad 3, **una vez por partida**: **Destello** (superviviente) / **Manada** (monstruo, desde la mitad de la partida) |
| E | RECOGER | Recoger el objeto cercano |
| 1 / 2 | Ranuras | Usar objeto del inventario (máximo 2) |

**Habilidades** (los cooldowns se ven en los botones):
- Superviviente: *Sprint* (x1,6 durante 3 s, gasta 35 de energía, cooldown 6 s) y *Señuelo* (un doble tuyo que corre y silba; 7 s, cooldown 18 s).
- Monstruo: *Sprint* (x1,5 durante 2,5 s, cooldown 9 s) y *Rastreo* (flechas hacia supervivientes a menos de 700 px durante 5 s, cooldown 20 s).

**Objetos** (cada jugador solo ve y recoge los de su equipo; reaparecen con el tiempo):

| Objeto | Equipo | Efecto |
|---|---|---|
| Botas | Superviviente | +35 % velocidad durante 6 s |
| Energía | Superviviente | Energía al máximo, sprint recargado y Destello (R) recuperado |
| Humo | Superviviente | Nube de 9 s: tapa la vista a todos y el servidor deja de enviar a los monstruos la posición de quien está dentro |
| Señuelo | Superviviente | Doble que corre 9 s y hace ruido; los monstruos lo ven como un superviviente real y explota si lo tocan |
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
| **Pueblo en ruinas** | Noche cerrada con tono azul de luna. Calles empedradas en cuadrícula, con **barricadas y escombros** que cortan el paso, y plaza central con fuente, braseros y **puestos de mercado**. **Casas destruidas sin techo**: muros de ladrillo con brechas por donde se entra, suelo quemado y escombros; algunas siguen ardiendo. **No son refugio** (no tienen techo), pero sus muros dan cobertura y algunas guardan objetos. El único edificio intacto es el **Ayuntamiento**, de dos pisos (equivale a la mansión). El Tótem está en el cráter más alejado de la plaza y el Campanario, en la plaza. Árboles quemados, carros volcados, vallas rotas y brasas que suben. |

| **Instituto abandonado** | Interior, a oscuras y en **una sola planta**. **Pasillos largos, rectos y vacíos** que cruzan el edificio de punta a punta, unidos por algunos pasillos verticales, y **aulas a los dos lados**, una detrás de otra, cada una con su puerta (pupitres, mesa del profesor, pizarra). Algunos huecos son almacenes cerrados. **Taquillas** al fondo de muchas aulas para esconderse. Fluorescentes que parpadean, señales verdes de salida, el **timbre** como Campanario y un **aula maldita** con el Tótem. |

Detalle técnico del instituto: `planSchool()` trabaja en casillas: traza pasillos horizontales de 3 casillas de lado a lado cada 20 filas, los une con 1-2 pasillos verticales por tramo y coloca aulas de 8-11 casillas de ancho y 7 de fondo a ambos lados (las de dos pasillos seguidos comparten la pared del fondo). Después `rectsFromSolid()` agrupa las casillas macizas en pocos rectángulos de colisión. Validado con 400 institutos generados.

Detalle técnico: `generateMap(seed, n, { type: 'village' })` usa una rama distinta del generador (calles en cuadrícula y manzanas), pero comparte la parte final: alcanzabilidad, zonas de aparición, campanario y checksum. Delante de cada puerta o brecha se reserva una zona libre para que ningún árbol ni escombro la tape. Probado con 600 pueblos y 300 bosques generados: todos jugables.

### Casas y mansión (refugios)

Cada mapa tiene **2 casas** (3 en mapas de 4–6 jugadores) y **1 mansión de dos pisos**. Se entra por las puertas (felpudo delante); al entrar, el tejado se vuelve transparente para ti. Por dentro hay pocos muebles, pegados a las paredes para no cortar el paso: cama y estantería en las casas; chimenea, mesa con sillas, sofá y librería en la planta baja de la mansión; cama, escritorio, armario, sillón y telescopio arriba.

| Ventaja fija | Dónde | Para quién |
|---|---|---|
| **Refugio**: los monstruos que no están dentro del mismo edificio no reciben tu posición (salvo a menos de 85 px). Dura **20 s seguidos** (ver Olfato) | Casas y mansión (los dos pisos) | Supervivientes |
| **Energía ×3**: se recupera el triple de rápido | Casas y mansión | Supervivientes |
| **Cofre**: siempre tiene un objeto de superviviente; vuelve a llenarse 20 s después de vaciarse | Centro de cada casa y planta baja de la mansión | Supervivientes |
| **Cofre raro**: solo invisibilidad, humo, señuelo, **Teletransporte** o **Botiquín** | Piso de arriba de la mansión | Supervivientes |
| **Objeto de monstruo**: junto a la puerta de abajo; solo lo ven los monstruos; reaparece a los **35 s** (más lento que el de superviviente) | Cada casa y planta baja de la mansión (no arriba) | Monstruos |
| **Vigía**: ves a todos los monstruos en el minimapa | Piso de arriba de la mansión | Supervivientes |

### Ventajas nuevas de cada equipo

| Ventaja | Equipo | Cómo funciona |
|---|---|---|
| **Botiquín** | Superviviente | Objeto que solo sale en el cofre raro del piso de arriba de la mansión. No se usa a mano: si te atrapa un monstruo llevándolo, se gasta y **no te transformas**. Quedas protegido 2,5 s con un impulso de velocidad y el monstruo queda aturdido 1,5 s. |
| **Destello** (R) | Superviviente | Una vez por partida: congela **3 s** a todos los monstruos (y clones) que estén a menos de 500 px. El objeto **Energía** te lo vuelve a cargar. Sustituye al antiguo Silbato. |
| **Teletransporte** | Superviviente | Objeto frecuente (3 de cada 10 objetos de superviviente): te lleva a un punto **aleatorio** del mapa por el que se pueda andar (puede ser cerca o en la otra punta). Los monstruos ven dónde desapareces, pero no adónde vas. |
| **Campanario** | Superviviente | Una campana junto a una hoguera. Al tocarla, **todos los monstruos van un 20 % más lentos durante 4 s**. Recarga compartida de 60 s. |
| **Manada** (R) | Monstruo | Se desbloquea a **mitad de partida** (2:30 en una de 5 min) y se usa una vez: aparecen **2 clones** durante **10 s** (el monstruo "se multiplica por 3"). Los clones persiguen al superviviente visible más cercano y capturan por contacto; la captura cuenta para su dueño. El Destello también los congela. Sustituye al antiguo Aullido. |

### Bots

En la sala de espera, el anfitrión puede **rellenar con bots** (de 0 hasta completar 6 jugadores) y elegir su nivel:

| Nivel | Cómo juega |
|---|---|
| **Normal** | Piensa más despacio, ve menos, se mueve con algo de imprecisión y usa habilidades y objetos solo a veces. |
| **Experto** | Reacciona rápido, ve más lejos, se adelanta a tu dirección de huida y usa casi siempre la mejor jugada (Embestida, Sprint, Manada, Destello, Teletransporte, humo...). |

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
| Pueblo | **Pajares** en los patios, **arcones** quemados dentro de algunas ruinas y el armario del Ayuntamiento |
| Instituto | **Taquillas** al fondo de las aulas (los pasillos quedan vacíos) |

- Al esconderte, tu personaje se coloca **dentro** del escondite (en un pajar se te ve asomando entre la paja; solo lo ven tú y tus compañeros). Al salir, vuelves al sitio desde el que entraste.
- Dentro, el monstruo **no recibe tu posición** (ni aunque esté pegado) y **no puede capturarte por contacto**: tiene que **registrar** el escondite con **E**, o descubrirte con sus habilidades (Rastreo, Radar y Aullido sí detectan a quien está escondido).
- Si te encuentra, sales aturdido 1,3 s. Si registra un escondite vacío, pierde 2,5 s.
- Se sale moviéndose o pulsando E. Como mucho 20 s seguidos dentro; después hay que esperar 6 s para volver a esconderse. Solo cabe una persona por escondite.

### Recargas según el número de monstruos

Cuantos más monstruos hay, más cuesta a cada uno usar sus habilidades y más ayuda reciben los supervivientes: con cada monstruo de más, **+12 % de recarga para los monstruos** (hasta +60 %) y **-10 % para los supervivientes** (hasta -45 %). Afecta a las habilidades normales (Sprint, Señuelo, Rastreo, Embestida); las de un solo uso no cambian. Los círculos de recarga del HUD tienen en cuenta este cambio.

### Humo

La nube de humo tiene ahora un radio de **200 px** (antes 150), y los monstruos que entran en ella van un **30 % más lentos**.

### Refuerzo del monstruo (tras las primeras partidas)

Las primeras partidas reales mostraron que el monstruo era demasiado débil: se le podía "torear". Cambios:

- **Valores base**: velocidad 182 (superviviente 160), alcance de captura 38 px, Sprint de 3 s con recarga de 7 s.
- **Embestida** (F): acelerón corto para cerrar la distancia en el último momento.
- **Sed de sangre**: tras capturar, ese monstruo gana 4 s de velocidad.
- **Frenesí**: en el último minuto, o cuando queda 1 superviviente (en partidas de 3 o más jugadores), todos los monstruos van un 10 % más rápido.
- **Rastro**: los supervivientes que esprintan o llevan botas dejan huellas durante 3 s, visibles solo para los monstruos (no si son invisibles o están dentro de un edificio).
- **Cepo** (objeto de monstruo): trampa invisible para los supervivientes; el que la pisa queda inmóvil 2 s.
- **Más objetos de monstruo**: la mitad de los objetos sueltos son suyos, y el de las casas reaparece a los 25 s.
- A cambio, **morder un señuelo aturde al monstruo 2 s** (petición del usuario).

### Ventajas de los monstruos

| Ventaja | Cómo funciona |
|---|---|
| **Atrancar puerta** | Con **E** junto a una puerta (si no hay un objeto cerca) el monstruo la bloquea **5 s** con tablones. Recarga: 20 s. Quien esté en el hueco sale empujado. |
| **Guarida** | El monstruo **inicial** recibe un **Rastreo gratis** (6 s, alcance 900 px) la primera vez que entra en la mansión. Solo una vez por partida. |
| **Olfato** | El refugio solo oculta **20 s seguidos** en el mismo edificio (los dos pisos de la mansión cuentan como uno). Después sale "¡Olfateado!" y hay que estar **10 s fuera** para que vuelva a funcionar. Evita que alguien se quede escondido toda la partida. |
| **Tótem del bosque** | En el centro del círculo de piedras rojas. Al tocarlo, el monstruo **recarga el Sprint al instante**. Como mucho una vez cada 30 s por monstruo. |

La **escalera** (peldaños con flecha) cambia de piso al pisarla, con una espera de 0,7 s para no rebotar. Los monstruos también pueden entrar y subir: un edificio es un refugio, pero también puede ser una trampa.

Detalle técnico: el piso de arriba está dibujado fuera del bosque (debajo del mapa) y la escalera teletransporta. Así se reutilizan las mismas colisiones, capturas y visibilidad sin tener que programar "capas" de altura. En el minimapa, el piso de arriba se dibuja sobre la posición de la mansión.

**Accesibilidad (AJUSTES)**: volumen general, sonido ambiente, reducir animaciones (sin vibración de cámara, partículas ni parpadeos; también se respeta `prefers-reduced-motion` del sistema), nombres grandes y alto contraste, y forzar los controles táctiles. Los equipos se distinguen por **forma** además de por color (● superviviente, ▲ monstruo).

## 10. Comunicación Socket.IO

**Cliente → servidor** (los marcados con *ack* devuelven `{ok, error}`):

| Evento | Datos | Descripción |
|---|---|---|
| `room:create` | `{name}` | Crea sala privada (ack con el código) |
| `room:join` | `{name, code}` | Se une por código |
| `room:quick` | `{name}` | Partida rápida (sala pública) |
| `room:leave` | – | Abandona la sala |
| `room:settings` | `{durationMin}` | Solo anfitrión |
| `room:bots` | `{count, level}` | Solo anfitrión: rellenar con bots (normal / experto) |
| `game:start` | – | Solo anfitrión y con ≥ 2 jugadores (los bots cuentan) |
| `input` | `[seq, dx, dy]` | Dirección normalizada, ~30 por segundo **solo mientras te mueves** |
| `action:ability` | `{slot: 1\|2}` | Usar habilidad |
| `action:pickup` | – | Recoger objeto |
| `action:useItem` | `{slot: 0\|1}` | Usar objeto |
| `map:full` | – | Pide el mapa entero si el checksum no coincide |

**Servidor → cliente**:

| Evento | Descripción |
|---|---|
| `hello` | Identificador único del jugador |
| `room:update` | Estado de la sala (jugadores, anfitrión, ajustes) |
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

Son 25 pruebas de integración que arrancan el servidor real en modo test y conectan varios clientes Socket.IO: mapa determinista y jugable; salas (crear, unirse, código inválido, aislamiento, reasignación de anfitrión); inicio (misma semilla, un monstruo, posiciones válidas, nadie entra a mitad de partida); movimiento (sincronización, colisiones, límite de velocidad, inputs basura); capturas (congelación inicial, protección, sin doble captura, victoria de los monstruos, fin de los snapshots, revancha); victoria por tiempo; objetos; habilidades; invisibilidad; desconexiones; partida rápida; casas (generación, refugio, energía ×3, cofre); mansión (dos pisos, escaleras, vigía, cofre raro); ventajas de los monstruos (tótem, guarida, atrancar puerta, olfato); objetos de las casas por equipo y su reaparición; botiquín, silbato, campanario y aullido; refuerzo del monstruo (embestida, sed de sangre, frenesí, rastro, cepo, señuelo que aturde); mapa Pueblo en ruinas (selección, generación, ruinas sin refugio); escondites, humo que frena y recargas según el número de monstruos; escondites y obstáculos propios del pueblo; destello, manada con clones, teletransporte, posición dentro del escondite y partidas con bots; mapa Instituto (laberinto, plantas, taquillas, bots entre plantas); la Energía recupera el Destello.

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
