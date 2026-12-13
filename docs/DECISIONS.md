# Decisiones técnicas – HUNTED

| Decisión | Alternativas | Motivo |
|---|---|---|
| Servidor autoritativo con bucle fijo de 30 ticks/s y snapshots a 15/s | Cliente que decide (peer-to-peer) | El enunciado exige que el cliente no decida capturas, roles ni resultados; además evita trampas. |
| Enviar solo la **semilla** del mapa + checksum, con el mapa completo como respaldo | Enviar el mapa completo siempre | Requisito de semilla por partida; menos datos. El checksum detecta diferencias entre navegadores y entonces se pide el mapa entero. |
| Generador sin `Math.sin/cos/pow` | Usar trigonometría libremente | Esas funciones pueden redondear distinto según el motor JS; suma, producto, `sqrt`, `floor` y `round` son exactos en todos. |
| Separación mínima entre obstáculos (diámetro del jugador + margen) + *flood fill* | Generar y luego "excavar" pasillos | Por construcción no se forman zonas cerradas, y el flood fill descarta las celdas sueltas para los spawns. |
| Predicción + reconciliación del jugador local; interpolación de los demás | Mostrar solo lo que dice el servidor | Sin predicción el movimiento se nota con retraso; sin interpolación los demás van a saltos. |
| Inputs como pasos fijos de 1/30 s con un "presupuesto" por tick | Que el cliente envíe su posición | Así el servidor recalcula la posición y limita la velocidad (anti speed-hack). |
| Snapshots personalizados por jugador | El mismo snapshot para todos | Permite que la invisibilidad y el humo oculten de verdad (el monstruo no recibe la posición) y que los señuelos parezcan reales. |
| Menús y HUD en HTML/CSS; mundo en Phaser | Todo dentro de Phaser | El HTML es más fácil de hacer responsive y accesible (foco, lectores de pantalla, tamaños). |
| Arte y sonido generados por código (Canvas 2D y Web Audio) | Descargar packs de sprites o sonidos | Sin problemas de licencias y con un estilo coherente; `manifest.json` permite sustituirlos por imágenes reales. |
| `node:sqlite` con respaldo en JSON | `better-sqlite3` / `sqlite3` | No requieren compilar módulos nativos en Windows. |
| Modo test con evento `debug` solo si `testMode` | Probar a mano | Permite probar capturas y victorias de forma fiable sin depender del azar del mapa. |
| Instituto del modo normal en un único plano, con pabellones de tejado que se aclara al entrar (13-dic) | Interiores teletransportados fuera del mapa (campus de la V11) | Mismo lenguaje que las casas del bosque, visibilidad y persecuciones coherentes (nadie desaparece por un portal), bots sin casos especiales y menos código. El campus además no cargaba. |
| Taquillas con zona propia (`area`) | Distancia a la superficie sin más | Evita esconderse en una taquilla a través de una pared. |
| Objetivo «Ritual» con victoria inmediata, además de la victoria por tiempo (13-dic) | Tareas fijas tipo generadores; una fase de huida separada | Da motivo para moverse y cooperar sin romper la infección: quien carga corre riesgo, y si cae otro puede rescatar la reliquia. El despertar por turnos evita las victorias en el primer minuto y desplaza la caza por el mapa. |
| Reliquias generadas con una semilla derivada al final de `generateMap` | Generarlas dentro del flujo normal | No cambia ningún mapa existente ni su checksum: bosque, pueblo, instituto y 67 siguen idénticos. |
| Recuperar la embestida capturando y en el Tótem (reserva de 3 por monstruo) en vez de con la Recarga (G) | Recarga con espera de 45 s | Petición de los autores: premia cazar y da sentido al Tótem; un botón menos. |
