# Estado del proyecto – HUNTED (2026-11-24)

**Estado**: versión 1 completa y jugable en local. `npm install && npm start` y abrir `http://localhost:3000`.

**Funciona (probado)**: salas con código, partida rápida, anfitrión y su reasignación, inicio con ≥ 2 jugadores, mapa procedural idéntico para todos, movimiento sincronizado con colisiones, captura y transformación, protección tras transformarse, sin doble captura, victoria por capturas y por tiempo, desconexiones, objetos (8), habilidades (4), invisibilidad filtrada en el servidor, pantalla final, revancha, controles táctiles, aviso de orientación, estadísticas en SQLite. 12 pruebas automáticas en `npm test`.

**Pendiente de comprobar en persona**:
1. Jugar desde 2 dispositivos distintos de la misma wifi (cortafuegos de Windows).
2. Móvil Android y iPhone reales en horizontal (joystick, botones, rendimiento).
3. Una partida de 4–6 personas.
4. Sonido y volumen.
5. Humo, radar y señuelo vistos en pantalla.

**Posibles siguientes fases**: reconexión de jugadores, despliegue en internet, sprites dibujados a mano (vía `manifest.json`), más tipos de mapa.
