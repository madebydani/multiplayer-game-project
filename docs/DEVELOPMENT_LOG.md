# Diario de desarrollo – HUNTED

### 2026-11-24 — Fase 1: versión completa jugable (servidor + cliente)
- **Objetivo**: construir desde cero HUNTED (multijugador por salas, infección, mapa procedural, objetos, habilidades, HUD, móvil). Ver `PROMPT_EVIDENCE.md`.
- **Herramienta**: Claude Code (aplicación de escritorio), modelo Claude Opus 5.5 (`claude-opus-5-5`), según la información de la sesión.
- **Entorno**: Node.js no estaba instalado; con permiso del usuario se instaló Node 26.13.1 LTS con winget y se ejecutó `npm install` (express 4.22, socket.io 4.8, phaser 3.90).
- **Hecho**: código compartido (`shared/`), servidor autoritativo (`server/`), cliente Phaser + HTML (`client/`), pruebas (`tests/`), README.
- **Pruebas automáticas** (`npm test`): 12/12 superadas. En la primera ejecución falló 1 por un problema del propio test (el anti-spam de recogida saltaba al pulsar E dos veces seguidas); se bajó el anti-spam de 250 a 150 ms y se añadió una espera al test.
- **Pruebas en navegador** (navegador integrado de Claude, dos pestañas en el mismo PC): menú, crear sala, unirse por enlace, iniciar, movimiento con teclado (la predicción coincidía con el servidor), sincronización entre pestañas, captura real persiguiendo, pantalla final, "Jugar otra partida", aviso de girar el móvil, partida en horizontal 812×375 con joystick y botón táctil de Sprint.
- **Problemas encontrados y arreglados**:
  - Phaser fallaba con "Framebuffer status: Incomplete Attachment" al cargar con el panel del navegador oculto (ventana 0×0). Ahora el juego espera a que la ventana tenga tamaño y comprueba WebGL antes de usarlo (si falla, usa Canvas). Con el panel visible funcionó en WebGL.
  - En móvil horizontal los botones táctiles quedaban encima del joystick (CSS): corregido.
  - El joystick no reaccionaba a punteros sintéticos porque `setPointerCapture` lanzaba un error: se protegió con try/catch.
  - La pantalla final no salía en una pestaña en segundo plano (usaba el reloj de Phaser, que se pausa): ahora usa `setTimeout`.
  - Textos: "1 capturas" → "1 captura"; "DISTRACCIÓN" no cabía en el botón → "SEÑUELO".
- **Sin probar todavía**: varios dispositivos reales en la red local, móviles reales (Android/iOS), 3–6 jugadores en navegador (el servidor sí se probó con 4 clientes automáticos), el sonido (no se puede escuchar desde la herramienta), la revisión visual de humo, radar y señuelo en navegador (su lógica de servidor sí está cubierta por los tests).

### 2026-11-27 — Primera partida con compañeros en la red local + corrección de la pantalla final
- **Contexto**: el usuario jugó con compañeros conectados a la misma red (servidor en su PC, dirección de su red local). Partida de 3 jugadores terminada con victoria de los monstruos (captura de pantalla aportada por el usuario).
- **Problema detectado por el usuario**: los supervivientes capturados veían "VICTORIA" porque la victoria se calculaba con el equipo final (monstruo).
- **Decisión del usuario**: un superviviente capturado debe ver "DERROTA".
- **Cambio**: `client/js/ui/Screens.js` calcula la victoria con el papel inicial (`initialRole`) y añade "Te transformaron (por X)". README actualizado.
- **Prueba**: pantalla final comprobada en el navegador con 4 resultados simulados: capturado y ganan los monstruos → DERROTA ("Te transformaron (Tejón28)"); monstruo inicial y ganan los monstruos → VICTORIA; superviviente vivo y ganan los supervivientes → VICTORIA; capturado y ganan los supervivientes → DERROTA. Pendiente confirmarlo en una partida real con compañeros.

### 2026-11-27 — Casas en las que se puede entrar + mansión de dos pisos
- **Petición del usuario** (resumen): casas en las que se pueda entrar, varias por mapa, con ventajas fijas; después, decoración interior "sin que esté petado" y una casa grande con pisos, decoración y ventajas fijas. También pidió sugerencias de ventajas para ambos equipos y mejoras.
- **Hecho**:
  - `shared/mapgen.js`: 2–3 casas (8×6 casillas, puertas en esquinas opuestas) y 1 mansión (12×9) con piso superior. El piso de arriba está fuera del bosque (debajo) y se llega por una escalera que teletransporta. Pocos muebles con colisión, pegados a la pared, y decoración sin colisión.
  - Servidor: refugio (los monstruos de fuera no reciben tu posición), energía ×3, cofres fijos (normal y raro), escaleras con anti-rebote, Vigía (monstruos en el minimapa desde el piso de arriba).
  - Cliente: texturas nuevas (suelo, paredes de troncos, tejado a cuatro aguas, muebles, escaleras), tejado transparente al entrar, cambio de cámara entre pisos, minimapa con Vigía.
- **Fallos encontrados durante las pruebas**:
  - Las dos puertas de las casas quedaban casi alineadas y se cruzaba en línea recta: se movieron a esquinas opuestas.
  - Al cambiar el tamaño de la ventana, la capa de oscuridad dejaba de mostrar la luz del jugador: ahora se recrea al redimensionar (afectaba también a girar el móvil).
  - Un test antiguo de movimiento fallaba al azar porque el jugador entraba en una casa (refugio): se adaptó.
- **Pruebas**: `npm test` 14/14, dos veces seguidas. En el navegador (servidor en modo test, con teletransporte): interior de una casa, planta baja de la mansión, subir, piso de arriba con Refugio y Vigía en el HUD, monstruo marcado en el minimapa, y bajar.
- **Sin probar**: entrar y subir andando con teclado o joystick en el navegador (el panel estaba oculto y el juego no avanzaba; el servidor sí está probado), y el equilibrio en partidas reales.

### 2026-11-27 — Ventajas de los monstruos
- **Petición del usuario**: implementar las ventajas de monstruos que Claude había sugerido ("Las de los monstruos").
- **Hecho**:
  - **Atrancar puerta** (E junto a una puerta, 5 s, recarga 20 s). Para ello, `shared/collision.js` admite obstáculos temporales (`index.dynamic`), que el cliente también aplica para que la predicción no atraviese la puerta.
  - **Guarida**: Rastreo gratis para el monstruo inicial al entrar en la mansión (1 vez).
  - **Olfato**: el refugio oculta 20 s seguidos; luego hay que salir 10 s. Los dos pisos de la mansión cuentan como un edificio, para que no se pueda reiniciar el contador subiendo y bajando.
  - **Tótem del bosque**: en el centro del círculo de piedras (ahora hay siempre uno por mapa); recarga el Sprint (una vez cada 30 s).
  - HUD: cuenta atrás del Refugio, aviso "¡Olfateado!", pista "E Atrancar la puerta" y avisos de Guarida y Tótem.
- **Pruebas**: `npm test` 16/16, dos veces. El primer intento falló por un umbral mal puesto en el test nuevo (el superviviente ya llevaba unos 5 s en la casa); el comportamiento del juego era correcto. En el navegador (servidor de pruebas): la pista de E, el bloqueo de la puerta y los tablones visibles sobre la puerta. Los tablones quedaban tapados por el borde del tejado y se subieron de capa.
- **Sin probar**: el equilibrio en partidas reales; jugarlo andando (el panel del navegador estaba oculto).

### 2026-11-27 — Objetos de las casas por equipo y separación de la mansión
- **Petición del usuario** (resumen): que los objetos de las casas reaparezcan; que en cada casa el superviviente vea un objeto y el monstruo otro distinto, con menos objetos de monstruo que de superviviente; la mansión ocupa mucho, pero el problema era que quedaba pegada a otras casetas. También pidió sugerencias de nuevas ventajas antes de implementarlas.
- **Hecho**:
  - Cada casa y la planta baja de la mansión tienen un punto de monstruo (`mchest`) junto a la puerta de abajo, con un objeto que solo ven los monstruos y que reaparece a los 35 s (el de superviviente, a los 20 s). El piso de arriba solo tiene cofre de superviviente.
  - La mansión queda al menos a 720 px de cualquier otra construcción (antes 500). Comprobado en 600 mapas: todos completos.
  - Nadie aparece al empezar dentro de un edificio (lo detectó un test que fallaba al azar).
  - El cálculo de energía pasa a `Game.applyEnergy()` para poder probarlo sin depender del reloj.
- **Pruebas**: `npm test` 17/17 en 4 ejecuciones seguidas, después de corregir 3 tests que fallaban al azar.
- **Pendiente**: el usuario debe elegir qué ventajas nuevas se implementan (propuesta en la conversación).

### 2026-11-27 — Botiquín, Silbato, Campanario y Aullido
- **Petición del usuario**: implementar la recomendación de Claude entre las ventajas propuestas: Botiquín, Silbato y Campanario para los supervivientes, y Aullido para los monstruos (más ventajas para supervivientes que para monstruos, como pidió).
- **Hecho**: tercera habilidad de un solo uso por partida (tecla R y botón táctil): Silbato o Aullido según el equipo. El Botiquín es un objeto pasivo que solo sale en el cofre raro de la mansión. El Campanario se coloca junto a la última hoguera, en un hueco libre buscado sin azar para no romper el determinismo del mapa. Nuevo flag `SLOW` que usan tanto el servidor como la predicción del cliente.
- **Problemas**: al editar con la shell se rompieron varias plantillas de texto de JavaScript (`${...}`) y se corrigieron a mano. Dos tests fallaron por expectativas desactualizadas (el cofre raro ya puede dar Botiquín; el monstruo seguía aturdido al aullar).
- **Pruebas**: `npm test` 18/18 en tres ejecuciones seguidas. En el navegador (servidor de pruebas): la R lanza el Aullido, el campanario se ve junto a la hoguera y, al tocarlo el superviviente, el monstruo recibe el aviso y el efecto de lentitud.
- **Sin probar en el navegador**: el aspecto visual del rescate con Botiquín y del Silbato (la lógica del servidor sí está cubierta por los tests). Equilibrio pendiente de partidas reales: los monstruos transformados también tienen su Aullido, lo que puede hacerlo fuerte al final.

### 2026-11-27 — Refuerzo del monstruo tras jugar con compañeros
- **Problema detectado jugando** (palabras del usuario, resumidas): el monstruo estaba "súper limitado" y el superviviente podía "torearle"; no conseguían pillarse. Pidió más perks y más objetos para el monstruo, y que el monstruo que muerde un señuelo quede aturdido unos 2 s.
- **Decisión**: subir los valores base además de añadir perks, porque el problema de fondo era de velocidad y alcance.
- **Hecho**: velocidad 170→182, alcance de captura 32→38 px, Sprint del monstruo 2,5 s/9 s → 3 s/7 s; Embestida (F, flag `DASH`); Sed de sangre; Frenesí (flag `FRENZY`); Rastro (huellas que solo reciben los monstruos); Cepo (objeto, invisible para supervivientes); 50 % de objetos sueltos de monstruo; objeto de monstruo de las casas a 25 s; señuelo mordido = 2 s de aturdimiento.
- **Pruebas**: `npm test` 19/19, dos veces. Hubo que actualizar tests que tenían los valores antiguos escritos (velocidad máxima, 35 s). En el navegador (servidor de pruebas): el botón F está oculto para los supervivientes, el monstruo recibe las huellas y la Embestida activa su efecto y su recarga.
- **Pendiente**: comprobar el equilibrio en una partida real; reiniciar el servidor principal cuando no haya nadie jugando.

### 2026-11-27 — Segundo mapa: Pueblo en ruinas
- **Petición del usuario**: un mapa de un pueblo destruido, de noche, con casas destruidas sin techo, que se pueda seleccionar; le dio a Claude libertad creativa.
- **Decisiones de Claude**: calles empedradas en cuadrícula, plaza con fuente y braseros, ruinas de ladrillo con brechas (sin techo: no son refugio, pero dan cobertura), un único edificio intacto (el Ayuntamiento, que reutiliza la mansión de dos pisos), tótem en un cráter lejano, campanario en la plaza, árboles quemados, carros, vallas, brasas que suben y una noche más oscura con tono azul.
- **Hecho**: rama `village` en `shared/mapgen.js`; selector de mapa en la sala (`room:settings {mapType}`, solo el anfitrión); `game:started` incluye `mapType`; texturas y render nuevos; el fondo del menú alterna entre los dos mapas.
- **Fallos encontrados y arreglados**:
  - Vallas y barriles del patio que caían dentro de la ruina y tapaban los objetos.
  - Árboles o escombros justo delante de una brecha que la bloqueaban. Ahora se reserva una zona libre delante de cada puerta (también en el bosque).
  - El Frenesí se activaba al empezar en partidas de 2 jugadores (ya había "1 superviviente"); ahora solo cuenta así con 3 o más.
- **Pruebas**: generador validado con 600 pueblos y 300 bosques (todo alcanzable, ningún objeto tapado); `npm test` 20/20; en el navegador se eligió el pueblo con el selector, empezó la partida y se revisaron las ruinas, las calles y la plaza de noche.
- **Pendiente**: jugarlo en grupo para ver si las calles rectas favorecen demasiado a uno de los dos equipos.

### 2026-11-27 — Escondites, recargas según el número de monstruos, humo y pueblo más denso
- **Petición del usuario** (resumen): cuantos más monstruos, que suban las recargas de las habilidades de los monstruos y mejoren las de los supervivientes; humo más grande y que frene al monstruo; escondites en los dos mapas (un armario, por ejemplo) que el monstruo tenga que revisar o descubrir con una habilidad, adaptados a cada mapa; el pueblo tenía "demasiada movilidad". Dio libertad creativa.
- **Interpretación (dicha al usuario)**: "sube la de los supervivientes" se ha entendido como mejorarles las recargas (más cortas).
- **Hecho**: `Game.cooldownMult()` (+12 %/-10 % por monstruo extra, con límites); humo de radio 200 y flag `SMOKED` (monstruo al 70 %); escondites (`map.hides`): troncos huecos y armarios en el bosque, pajares, arcones y el armario del Ayuntamiento en el pueblo; la tecla E sirve para esconderse, salir o registrar; el escondido no se envía a los monstruos ni se le captura por contacto. Pueblo: barricadas, escombros también en la calle, puestos de mercado y patios más llenos (unos 450 obstáculos de media, antes unos 335).
- **Problemas**:
  - En el generador: escombros u objetos que tapaban brechas por dentro, y un caso en que el relleno de zonas alcanzables empezaba en un trozo de calle encerrado por una barricada. Ahora se elige la zona conectada más grande. Validado con 1200 mapas.
  - Tests intermitentes por reglas nuevas (la E ahora esconde; encontrar a alguien al lado del monstruo acaba en captura) y por una condición de carrera en un test antiguo de capturas. Se corrigieron los tests.
- **Pruebas**: `npm test` 22/22 en 4 ejecuciones seguidas. En el navegador: el pueblo con barricadas, puestos y pajares; en el bosque, esconderse en un tronco hueco (la pista de E y la transparencia funcionan).
- **Pendiente**: equilibrio en partida real (la duración máxima del escondite y el aturdimiento al ser encontrado).

### 2026-12-01 — Bots, Teletransporte, Destello, Manada y escondite por dentro
- **Petición del usuario** (resumen): un objeto de teletransporte aleatorio para el superviviente; quitar el Aullido y el Silbato por inútiles (el del superviviente debe congelar 1 s al monstruo); opción de rellenar con bots, con modos normal y experto; a mitad de partida, una habilidad del monstruo para multiplicarse por 3 durante 10 s; ver al superviviente dentro del pajar.
- **Decisiones de Claude, explicadas al usuario**: el Destello congela a todos los monstruos y clones a menos de 500 px; la Manada ocupa la tecla R del monstruo (donde estaba el Aullido) y crea 2 clones que capturan para su dueño; los bots no hacen trampas de visibilidad.
- **Hecho**: `server/game/Nav.js` (búsqueda de caminos por la rejilla) y `server/game/BotBrain.js` (comportamiento según nivel); `room:bots` y los selectores en la sala de espera; clones en el servidor y su dibujo en el cliente; objeto Teletransporte; al esconderse, el jugador se coloca dentro del escondite y al salir vuelve a su sitio; paja encima del jugador en el pajar.
- **Ajuste por simulación**: el bot monstruo normal no capturaba a nadie en 60 s, ni siquiera a un humano quieto; se le subió la vista y la habilidad. Tras el ajuste: normal, 2 capturas en unos 70 s; experto, partida ganada en 55 s.
- **Pruebas**: `npm test` 23/23 en 3 ejecuciones seguidas (se corrigió otra condición de carrera en un test). En el navegador: sala con 3 bots expertos; partida en el pueblo; esconderse en un pajar y verse dentro.
- **Errores propios durante la prueba**: se creó por error una sala en el servidor principal (pestaña equivocada) y se cerró enseguida.
- **Pendiente**: jugar partidas reales contra bots y ajustar su dificultad si hace falta.

### 2026-12-01 — Mapa "Instituto abandonado" y ajustes del Destello
- **Petición del usuario**: que la Energía recargue la habilidad R del superviviente (la llamó "silbato", que ahora es el Destello) y que su aturdimiento dure 3 s; un mapa nuevo de un instituto abandonado con taquillas para esconderse, aulas, "más pasillero, rollo medio laberinto" y con pisos.
- **Hecho**:
  - Energía: `p.used.flash = false`. Destello: 3000 ms.
  - Instituto: `planSchool()` (laberinto de pasillos sobre una rejilla de cruces + atajos, aulas entre pasillos con puertas), `rectsFromSolid()` para los muros, planta baja + primera planta (70 % del tamaño) unidas por 3 escaleras, taquillas como escondite, pupitres, pizarras, fluorescentes que parpadean, señales de salida, timbre (Campanario) y aula maldita (Tótem).
  - `Nav.js` ahora tiene una rejilla por planta y sabe ir a la escalera adecuada (también sirve para la mansión y el Ayuntamiento).
- **Fallos encontrados**:
  - Las aulas caían en la rama del "círculo de piedras" y ponían un tótem en cada una (14-18 tótems); corregido.
  - Los ids de clones ("c...") y señuelos ("d...") podían confundirse con ids de jugadores; el cliente ahora solo los crea si el servidor los ha anunciado.
  - Tests intermitentes por objetos junto a los escondites; corregidos.
- **Pruebas**: 400 institutos generados (todo alcanzable, escaleras válidas, unas 36 taquillas accesibles por mapa, 1 tótem, 1 timbre); `npm test` 25/25 en 3 ejecuciones seguidas. En el navegador: partida en el instituto con 2 bots expertos, vista general de la planta baja y de la primera planta tras subir por una escalera. Los papeles del suelo se veían como puntos blancos; se redujeron y se oscurecieron.
- **Pendiente**: probar con gente si el laberinto es demasiado difícil para los supervivientes o para los monstruos.

### 2026-12-01 — Teletransporte más frecuente
- **Observación del usuario jugando**: el Teletransporte casi no aparecía.
- **Cambio**: pasa de 1 de cada 8 a 3 de cada 10 objetos de superviviente (sueltos y cofres de casas) y entra también en el cofre raro de los pisos de arriba.
- **Comprobación**: simulación de 200 partidas por mapa (4 jugadores): de unos 1-2 Teletransportes al empezar a unos 4 (bosque), 5 (pueblo) y 3 (instituto), más los que reaparecen. Se actualizó un test que no contaba con el Teletransporte en el cofre raro.

### 2026-12-01 — Instituto rehecho: una planta, pasillos largos y aulas a los lados
- **Petición del usuario**: quitar la planta de arriba ("el mapa se hace muy grande") y hacerlo "más pasillero, rollo pasillos literales sin nada, y que vayan saliendo aulas".
- **Cambio**: `planSchool()` nuevo: pasillos horizontales de punta a punta cada 20 filas + 1-2 pasillos verticales por tramo; aulas a ambos lados de cada pasillo, una detrás de otra. Sin primera planta ni escaleras. Las taquillas pasan al fondo de las aulas para dejar los pasillos vacíos (decisión de Claude, explicada al usuario).
- **Fallos encontrados**:
  - Un bucle infinito al saltar un pasillo vertical: el aula siguiente volvía a "chocar" con el mismo pasillo. Corregida la condición.
  - Pulsar E con el inventario lleno junto a un objeto y un escondite te escondía en lugar de avisar de que el inventario está lleno. Ahora solo te escondes si no hay objetos al alcance.
- **Pruebas**: 400 institutos (todo alcanzable, unas 39 aulas y 25 taquillas de media, ningún mueble en los pasillos); `npm test` 25/25 en 3 ejecuciones seguidas; vista general en el navegador.

### 2026-12-01 — Rendimiento ("va un poco lag")
- **Medición antes de optimizar**: CPU del cliente unos 2-3 ms por fotograma (no era el cuello de botella en este PC); red unos 700 bytes por snapshot. **Causa real encontrada**: en Windows, `setInterval(33 ms)` se ejecuta cada ~47 ms (21 ticks/s en vez de 30): los inputs se acumulaban y se descartaban, y había tirones de corrección.
- **Cambios**: bucle de paso fijo guiado por el tiempo real (30,0 ticks/s medidos); capa de oscuridad a media resolución; recorte de objetos fuera de la cámara (unos 650 de 2.550 dibujados en el bosque).
- **Pruebas**: `npm test` 25/25 dos veces; en el navegador, el recorte no deja huecos al moverse la cámara.

### 2026-12-04 — Subida a GitHub
- **Petición del usuario**: sustituir el contenido del repositorio `madebydani/multiplayer-game-project` (otra versión anterior de HUNTED, 15 commits en la rama `claude/gracious-edison-cc1myn`) por el juego de esta carpeta, sobrescribiendo también el historial. Aclaró que solo se toca ese repositorio.
- **Pendiente comentado por el usuario**: en el instituto, un almacén cerrado (hueco negro) queda raro y algunas salas pegadas no parecen de instituto.


## V4.0 – Dificultad Fácil
- Nuevo nivel Fácil seleccionable en la sala, con reacción de 850 ms, visión 350 px, miedo 230 px, mayor imprecisión y dudas, menor uso de habilidades y memoria de persecución de 2,5 s.
- Normal y Experto conservan los valores de V3; límite de dos sprints de cinco segundos intacto.
- Normal sigue siendo el nivel predeterminado.

## V5.0 – Manada de rescate
- Solo el monstruo inicial sin capturas puede activar Manada, una única vez desde la mitad de la partida. Se aplica a humanos y bots.
- El HUD indica el bloqueo. Se conservan la duración de 10 s, los dos clones, el sprint de V3, las dificultades de V4 y Electron.

### 2026-12-13 — Instituto rehecho desde cero (Claude Code)
- **Petición de los autores**: rediseñar por completo el instituto del modo Normal con el estilo visual del bosque, con libertad creativa.
- **Problema encontrado antes de empezar**: el instituto de la V11 (campus con interiores teletransportados) no llegaba a cargar: `Weather.js` fallaba con las fachadas sin puertas y la partida se quedaba en «Generando…».
- **Hecho**: nuevo generador `planYard()` y nuevo arte en `client/js/art/School.js`. Recinto escolar vallado dentro de un anillo de bosque, en un único plano; aulario, gimnasio, biblioteca, comedor y enfermería con tejados que se aclaran al entrar; pista con hoguera de pupitres, patio con autobús, círculo de pupitres con el Tótem. Se eliminó el código del campus. El modo HUNTED 67 conserva su instituto.
- **Pruebas**: `npm test` 65/65; 600 mapas generados sin problemas de alcance; mapas del bosque, el pueblo y el instituto 67 idénticos a los anteriores; revisión visual en el navegador; simulación con bots.
- **Pendiente**: probarlo con personas (4–6 jugadores).

### 2026-12-13 — Ritual, nueva embestida y farolillo (Claude Code)
- **Petición de los autores**: un objetivo que incentive la exploración, la cooperación y el riesgo, con identidad propia en el bosque y el instituto (sin tocar el pueblo ni HUNTED 67); quitar la Recarga (G) y recuperar embestidas al capturar o en el Tótem (hasta 3 por monstruo); un farolillo en la cintura de los supervivientes.
- **Hecho**: Ritual con reliquias que despiertan por turnos y se llevan a un altar: muñecos de paja a la Gran Hoguera (bosque) y piezas al autobús (instituto). Quien carga va más lento y late para los monstruos; las reliquias caen al ser atrapado y los monstruos pueden profanarlas; completar el ritual da la victoria inmediata. Bots adaptados. Nueva economía de la embestida. Farolillo.
- **Problema encontrado al simular**: los bots completaban el ritual en 33 s. Se resolvió con el despertar por turnos, entregas más largas y una entrega final que actúa como clímax.
- **Pruebas**: `npm test` 67/67; simulaciones con bots; revisión visual en el navegador.

### 2026-12-13 — Captura en primer plano (Codex)
- El cliente reacciona al aviso de transformación del servidor con una escena de 1,51 s. El superviviente se gira, la máscara se acerca y un zarpazo deja el farolillo en el suelo. Se dibuja el mismo personaje que en la partida. El audio sigue el golpe y el rebote.
- Pantalla completa para quien cae y viñeta para quien captura. Si era la última víctima ambos ven la escena completa antes del resultado. El modo 67 y la opción de reducir animaciones mantienen los avisos previos.
- Probado en dos salas locales con bots y capturas provocadas desde el servidor de pruebas. 67/67 pruebas antes y después al repetir una espera agotada de un aviso de juego.

### 2026-12-13 — Instituto de HUNTED 67 (Codex)
- El generador de ambos institutos comparte el plano de Claude. El instituto 67 conserva la partida sin Ritual. Su decoración usa los mismos atlas que el bosque de 67, con acabados específicos en los cinco pabellones, el patio y la zona del Tótem.
- Comprobadas 144 combinaciones de mapa, modo, tamaño y semilla frente al código anterior. El nuevo instituto 67 coincide con el normal sin Ritual. Los demás mapas conservan sus datos y decoración. El bosque de 67 ya generaba Ritual y no se ha cambiado.
- Se comprobó la entrada en los cinco pabellones con una sala local de prueba y bots, la transparencia de los tejados, la carga de las texturas y su retirada al salir. 67/67 pruebas correctas. Queda probar con jugadores reales.

### 2026-12-13 — Motivo musical de captura e intercambio en sala (Codex)
- Música original por síntesis Web Audio. La frase de cinco notas deja espacio para el zarpazo y termina con el farolillo.
- Botón de intercambio junto al resto de participantes en ambos modos. Los bots aceptan automáticamente. Las solicitudes entre personas son privadas y permiten aceptar, rechazar o cancelar durante 30 segundos. La sala recibe el reparto actualizado y se mantiene al comenzar la partida.
- 67/67 pruebas antes y 70/70 después, incluidas las comprobaciones de permisos, cancelación y cambios simultáneos. Prueba en Brave con dos clientes y cuatro bots.

### 2026-12-13 — Portada viva (Codex)
- Respiración suave de hombros, cuello y máscara en un ciclo de 4,9 segundos. Se mantienen los parpadeos y el viento del bosque. La portada queda quieta al reducir animaciones.
- Ambiente estéreo original de viento y hojas, sin llamadas de animales. Se activa al primer gesto en el menú principal. Se controla por separado en Ajustes y se desvanece al salir de la portada.
- 70/70 pruebas. Comprobados en Brave la respiración, ojos, movimiento reducido, mezcla de audio y navegación.

### 2026-12-13 — Ambiente de partida y respiración en la sala (Codex)
- Corrección de la entrada anterior. Solo suenan viento y hojas mientras se juega, con distinta intensidad según el mapa y atenuación bajo techo. En el menú y la sala se mantiene la música.
- La criatura de la sala respira al ritmo de la portada. Las garras se apoyan en el panel mientras se mueven hombros, cabeza, ojos y astas.
- 70/70 pruebas antes y después. Verificados en Brave los tres mapas, la retirada del ambiente al terminar y el acceso a HUNTED 67 pulsando los ojos en movimiento.

### 2026-12-13 — «Pase revocado» en HUNTED 67 (Codex)
- Cinemática en primera persona con el Ujier de la Luna. Rasga la credencial del superviviente y aparecen las cifras del 67 con dos golpes musicales originales. Se adelantó el tirón para que se distingan las dos mitades antes del estallido.
- El modo normal conserva «El último farol». Ambas escenas duran 1,51 s y se omiten con movimiento reducido. Se mantienen los tiempos de transformación y las reglas de captura.
- 70/70 pruebas antes y después. En Brave se comprobaron los dos puntos de vista, la última captura y la retirada del lienzo entre capturas en una partida de prueba con cuatro bots. Pendiente la prueba entre dispositivos.

### 2026-12-13 — Entrada animada a la sala (Codex)
- Crear sala y Partida rápida muestran una transición de 870 ms al confirmar la sala. Un corte diagonal descubre al monstruo avanzando desde la portada. El panel entra desde la derecha y el monstruo lo agarra con las dos garras antes de quedar en su pose de espera.
- Verificado en Brave con una sala privada en escritorio y una pública en vertical. Con movimiento reducido se entra directamente.

### 2026-12-13 — Salida de sala y cartel compartido (Codex)
- Abandonar sala abre las garras, aparta el panel y devuelve la criatura a la portada. Las muñecas se recogen hacia los hombros durante el retroceso. El último tramo se funde con la pose real del menú.
- Ajustes, Créditos y Cómo jugar comparten un cartel de bosque con luna roja y la criatura con las palmas alzadas a los lados del panel. El fondo se adapta a la posición del cuadro.
- Verificado en escritorio y vertical en Brave y con movimiento reducido. 70/70 pruebas.

### 2026-12-13 — Ajuste de las garras en las transiciones (Codex)
- Las garras aparecen al final de la entrada, cuando el panel ya está cerca, y desaparecen en los primeros 146 ms al abandonar la sala. El agarre en reposo se conserva.

### 2026-12-13 — Primer plano animado en los menús secundarios (Codex)
- El monstruo se ve más grande por encima de Ajustes, Créditos y Cómo jugar. El cuadro se asienta entre sus manos y la criatura respira, parpadea y mueve levemente las garras.
- Se comprobó la entrada, el movimiento continuo y el modo reducido en las tres pantallas con navegador de escritorio y formato vertical.

### 2026-12-14 — Maderas animadas y podio de resultados (Codex)
- Al mantener E, el superviviente forcejea con los tablones y el monstruo los golpea con las garras. Se oye la colocación, los golpes y el crujido final con audio espacial. Los tablones sueltan astillas al romperse.
- Los resultados muestran hasta tres miembros del equipo ganador. En supervivientes priman entregas del Ritual, rescates mediante Reclamo y aturdimientos. En monstruos priman capturas. El primero alza el trofeo, el segundo y el tercero llevan medalla y los demás aplauden.
- Comprobadas en Brave las roturas en ambos modos y dos escenas de resultados con seis participantes. 79/79 pruebas.

### 2026-12-14 — Ajustes de podio y maderas en normal y 67 (Codex)
- Medallas adaptadas a Mergo y al Ujier. Entre monstruos sin capturas se valora la contribución previa al escape. Una captura siempre tiene prioridad.
- Con tres maderas desaparecen tanto el objeto como la pista de recogida. Se pueden recoger otros objetos cercanos. Comprobados ambos modos en Brave y 80/80 pruebas.

### 2026-12-14 — Podio en normal y HUNTED 67
- La víctima de la captura que cierra la partida aplaude con su aspecto de superviviente. Se conserva el resultado de partida. Pruebas en tests/integration.test.js.
- Se muestran nombres bajo cada puesto y se ajustan las cintas al pecho según el diseño. Comprobación en Brave con los seis supervivientes del bosque y los seis retro, además de los dos monstruos.

### 2026-12-14 — Copas y grada
- Sustituidas las medallas por copas bajas a una mano de plata (2.º, izquierda) y bronce (3.º, derecha). Se conserva la copa de oro alzada a dos manos.
- Eliminado el corte a los nueve segundos. Comprobados en Brave los cuatro podios de supervivientes y monstruos de ambos modos con tiempo simulado superior a doce segundos. Se mantiene la opción de movimiento reducido.

### 2026-12-14 — Codos durante el aplauso
- Podium.js usa uniones redondas y desplaza ligeramente los codos al separar las manos. Se comprobaron cuatro fases de aplauso en Brave para ambos roles y modos.

### 2026-12-14 — Copas en el suelo para los cabezones
- Solo los sprites retro de HUNTED 67 conservan exclusivamente sus brazos originales en el podio y en la grada. Sus copas descansan en el escalón junto a los pies, independientes del balanceo. Verificados los seis diseños en Brave. Los monstruos y el modo normal conservan sus gestos.

### 2026-12-14 — Portada y paneles
- Luz común en las ventanas con apagones de unos dos segundos. Movimiento reducido mantiene la casa iluminada. Botón de pantalla completa para el documento en navegadores compatibles.
- Manto continuo en Créditos, Ajustes y Cómo jugar. Revisada la entrada y la vista estática de Créditos en Brave, además de la luz y el botón. Pruebas iniciales y finales 80/80. Una ejecución intermedia agotó la espera de game:notice y pasó al repetir.

### 2026-12-14 — Entrada de las manos
- Créditos, Ajustes y Cómo jugar comparten el gesto tardío desde el manto. Se elimina el desplazamiento desde los bordes de la pantalla. Revisada la apertura en Brave a 2100 × 1072. Pruebas antes y después 80/80.

### 2026-12-14 — Instituto y ciudad de HUNTED 67
- Actualización local hasta 71183b8. Se evita el reescalado intermedio de los recortes de tejas y se separan las cubiertas del aulario. El gimnasio recibe rejillas, cristal y reflejos. El rótulo toma su posición de la puerta sur.
- Street67.js aporta variantes para la calle y los comercios. Se revisan cubiertas de tiendas, torres rotas, bordes y decoración. Sin cambios de geometría ni reglas.
- npm test 84/84 antes y después. Prueba de dibujo en Brave con mapas de 2 y 6 jugadores, 302 llamadas para edificios, torres y objetos. No se ha validado una partida completa en red.

### 2026-12-14 — Ruptura de portada en HUNTED 67
- Entrada de 1,5 s con inclinación del Ujier, párpados de la luna, interferencias, 67, primer plano y tentáculos que sujetan el panel. El reloj corre en sentido inverso al abandonar. El sonido modula el bucle y vuelve a velocidad normal.
- Brave con servidor de prueba local, sala privada 1440 × 810, rápida 390 × 844, salida en ambos casos y comprobación con movimiento reducido. Sin errores de página. npm test inicial y final 84/84. Una ejecución intermedia agotó la espera de game:notice en monstruo reforzado.

### 2026-12-14 — Activación del modo secreto
- HUNTED, 6 y 7 sustituyen el texto anterior tanto en portada como en sala. Dos notas sincronizadas con la aparición de las cifras, separadas por 340 ms. Se conserva la voz de sala y la opción de movimiento reducido. Brave y npm test 84/84.

### 2026-12-14 — Foto de grupo y último superviviente
- Normal y 67 usan retratos propios en una foto de 2,65 s. La quemadura nace sobre el monstruo. El jugador puede seguir moviéndose. Con movimiento reducido se muestra la foto revelada.
- Al pasar de varios supervivientes a uno, el último oye un doble latido y un breve silencio. SOLO QUEDAS TÚ aparece una sola vez. Se limpian los efectos al cambiar de rol, finalizar o salir.
- npm test pasó las 84 pruebas antes y después. Brave con cinco bots por modo, captura de la revelación y simulación repetida del paso de dos a uno sin duplicar el aviso.

### 2026-12-14 — Aviso inicial bajo la foto
Corrección CSS compartida por los dos roles y modos. En Brave a 1366 × 768 el texto saltaba de 16,128 a 38,4 px al retirar .show. Verificado en ambos roles que solo varía la opacidad.

### 2026-12-14 — Transformación y escapes en ambos modos
- Change.js proyecta la sombra desde los pies mientras el personaje se retuerce. PlayerView usa TRANSFORM_FREEZE_MS y Capture.js integra la pose tras el golpe si quedan supervivientes.
- Escape.js muestra solo a los supervivientes de la victoria por ritual. Hoguera, autobús y helicóptero con audio propio. Movimiento reducido conserva el aviso. Sin cambios de red, reglas o tiempos.
- npm test antes y después 84/84. En Brave se probaron las seis variantes y se simularon los eventos de transformación y final de bosque en partidas con cinco bots de ambos modos. Paso al podio sin errores ni lienzos residuales.

### 2026-12-14 — Transformación ampliada
Se alarga la escena de conversión de 1510 a 3020 ms. La sombra envuelve al personaje con raíces, se agrieta y estalla con un golpe de sonido. El servidor aplica 3100 ms de inmovilidad, mantiene la protección hasta 3500 ms y conserva 1600 ms para reemplazos. Reiniciar servidor y recargar clientes para aplicar los nuevos tiempos. Verificadas las dos versiones, la viñeta y la última captura en Brave. npm test 84/84 antes y 85/85 después con la prueba de tiempos.

### 2026-12-14 — Cabezazos de los supervivientes de 67
El golpe contra las tablas pivota el sprite hacia la puerta y usa el mismo ritmo de los efectos de madera. Sin modificar colisión, tiempos, monstruos o modo normal. Brave con cinco bots, poses simuladas en cinco direcciones y comprobación de la vuelta a reposo. npm test 85/85 antes y después.

### 2026-12-14 — Reacciones en sala y cuenta atrás
- Los retratos saludan al nuevo jugador y se cruzan al confirmarse un intercambio. Eliminada la entrada repetida de las filas que tapaba el cruce.
- Durante los últimos diez segundos la perspectiva del escenario oscila y los bordes avanzan al ritmo del reloj. La interfaz queda fuera del efecto.
- Brave en normal y 67 con dos clientes, petición pendiente, aceptación e intercambio con bot. Tiempo simulado a 10,2 s, 5,5 s y 0,89 s, limpieza al reducir movimiento y terminar. Sin errores. npm test antes y después 85/85.

### 2026-12-14 — Animaciones del monstruo en normal y 67
- MonsterMotion.js dibuja raíces sobre el suelo, recorta el cuerpo desde abajo y recupera su origen al acabar el bloqueo inicial. Sound.awaken acompaña la salida. No mueve la cámara ni la colisión.
- La embestida deja siluetas de 210 ms y polvo solo durante el desplazamiento con F.DASH. Se descartan saltos de posición. Las copias se eliminan al terminar, al reducir movimiento o al cerrar la escena.
- BloodMoon.js tiñe la luna, presenta al monstruo del modo correspondiente y abre tres cortes con Sound.victoryClaws. Hay un margen inicial de 920 ms para quien ve la última captura. El podio conserva su espera de 2200 ms.
- Validación en Brave con dos clientes locales en ambos modos. Anfitrión voluntario, movimiento y embestida reales, teletransporte del segundo cliente con la utilidad del servidor de pruebas para forzar la última captura y comprobar la transición al podio.
- npm test antes y después 85/85. En la última ejecución se verificaron cuatro siluetas durante cada embestida, ningún residuo al llegar al podio y ninguna excepción del cliente.

### 2026-12-15 — Secreto de Mergo, modo Difícil y cooperativo
- Combate secreto contra Mergo desbloqueado al escapar en los tres mapas (contador 0/3 en el menú, guardado en el navegador), con presagio y despertar, abismo, tres fases, la Manada y música sintetizada. Al vencer se desbloquea el Modo Difícil.
- Modo Difícil cooperativo de 2 a 4 jugadores: sala con código, servidor que retransmite y anfitrión que simula el combate. Escalado de vida y ataques por jugador y tres ataques cooperativos (mano que atrapa, almas encadenadas, sellos del Aullido). Quien cae queda de espectador.
- Panel de depuración con `?debug`. Aislado del modo 67.
- Pruebas: `npm test` 94/94. En el navegador integrado con dos clientes se verificaron sala, fases, ataques cooperativos, espectador, derrota, victoria y reinicio. Pendiente probarlo con personas en red real, el equilibrio, el móvil y el audio.

### 2026-12-15 — Historia del monstruo
- Menú normal, sin cambios de partida ni del 67. Acercamiento al libro de Vega en un claro nocturno, hoguera, sombras, viento, brasas, portada de Mergo y cuatro láminas. Solo texto provisional en client/js/story/Manuscript.js.
- Clic en las hojas, flechas, deslizamiento o teclado para avanzar y retroceder. Escape o Volver para salir. Las tapas pequeñas se cierran con la portada. El brazo y la mano se ocultan detrás del cuero cuando el personaje gira la hoja. Se comprobó el centro de las tapas en 101 posiciones por dirección.
- Audio de papel sintetizado. Se reemplazó el pulso repetitivo de viento cada 650 ms por dos fondos independientes de 23,1 y 31,7 s con crepitaciones aleatorias. En Brave se comprobó la reproducción y el cierre de ambas fuentes, sin valoración auditiva en el equipo del jugador.
- Brave en escritorio, 390 × 844 y 844 × 390, controles, vuelta, movimiento reducido y ocultación en modo 67. npm test inicial falló en la recogida de objeto duplicado (integration.test.js, línea 530), repetición y comprobación final 94/94 sin tocar esa lógica.

### 2026-12-15 — Los ocho capítulos de Historia del monstruo
- Incorporado el original del autor y sus énfasis, del epígrafe al cierre. Paginación por altura de los párrafos y grabados para cada capítulo. El capítulo V conserva solo cinco fragmentos en papel perforado con bordes carbonizados y cenizas. El lector levanta el libro, se detiene y ladea la cabeza. Sonido de fibras secas y giro más lento.
- Viento reducido a una sexta parte de la amplitud anterior sin alterar el fuego. El fundido se aplica a una cortina sobre la escena, para mantener el mapa oculto.
- Brave en 1440 × 810, 1280 × 720, 844 × 390, 390 × 844 y 320 × 568. Cotejo de texto y desbordamiento, paso animado IV–V–VI, vuelta y comprobación de opacidad de salida. npm test 94/94 antes y después.

### 2026-12-15 — Encuadernación del capítulo V
- La hoja carbonizada del libro grande conserva debajo el lomo y el bloque de papel al avanzar, leer y retroceder. Se eliminó la máscara sobre el folio completo. Los cinco fragmentos siguen independientes del dibujo.
- Comprobado en Brave con animación y en reposo, además del cotejo del texto en cinco tamaños. npm test 94/94 antes y después.

### 2026-12-15 — Hojas visibles bajo las quemaduras
- Sustituida la base vacía por los folios contiguos de IV y VI. Las perforaciones dejan ver la tinta y el pergamino reales, según la paginación. Ajustado el ancho para el último fragmento de V en escritorio.
- Verificado el giro en ambos sentidos, la lectura en reposo y el texto en cinco tamaños. npm test 94/94 antes y después.

### 2026-12-15 — Mergo difícil bajo el eclipse
- Selección y sala comparten ilustración animada con máscara hendida, eclipse, sello, garra articulada, ceniza y sonidos sintetizados. La entrada al combate abre la imagen en diagonal sobre la introducción original. Ajustada la presentación de pausa y resultados solo en difícil.
- Pruebas en Brave con servidor local, selección a 1440 × 810, 390 × 844 y 844 × 390, creación y salida de sala, combate en solitario, pausa y retorno. Dos pestañas con anfitrión e invitado a 1280 × 720 con movimiento reducido en la segunda. Ambas entraron en combate sin errores. npm test 94/94.

### 2026-12-15 — Música de la sala de Mergo
- Versión estéreo a 5/6 de velocidad con dos pasajes invertidos, oscilación y ecos. Comprobados en Brave la transición entre pistas sin reiniciar el compás, la sala, el combate y la salida. Bucle de 28,8 segundos sin saturación, original intacto. npm test 94/94 antes y después.

### 2026-12-15 — Vuelta de Mergo difícil
- Cierre de ojos, retirada de la mano, inclinación de cabeza y retroceso hacia el eclipse con sonido descendente. El fundido oculta la máscara antes de mostrar la portada. Verificados Volver en escritorio y Escape en formato vertical en Brave. npm test 94/94 antes y después.

### 2026-12-15 — Unirse a partida
- Escena exclusiva del modo normal con el Mergo de portada, hombro elevado, brazo articulado, letrero de madera suspendido, ambiente de bosque y efectos sintetizados. Se mantienen los controles HTML. Sin cambios en Mergo Hard ni en 67.
- Brave en siete tamaños de ventana, entrada, escritura y regreso. Invitación por URL entre dos clientes locales con movimiento reducido y acceso con Enter. npm test 94/94.

### 2026-12-15 — Crónicas del superviviente en el mirador
- Nuevo retrato animado de Vega, mesa con mapa y farol, refugio con vistas al lago, expositor de fieltro y metal, fichas de archivo y sobres lacrados. Al seleccionar una crónica se sincronizan la mano, el giro de la pieza y el sonido de papel o metal. El catálogo y el progreso permanecen intactos.
- Comprobadas las 26 fichas en siete tamaños de ventana y el encuadre cuadrado. Los nueve sobres pendientes comparten imagen, etiqueta y mensaje. Verificados movimiento reducido, preferencia de bufanda con datos de prueba, retorno con botón y Escape. npm test 100/100 antes y después.
