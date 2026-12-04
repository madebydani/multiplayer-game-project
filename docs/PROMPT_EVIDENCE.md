# Evidencia de prompts – HUNTED

### 2026-11-24 — Prompt inicial (Claude Code)
- **Fuente**: mensaje pegado por el usuario en Claude Code. Se cita solo el comienzo literal; el texto completo (17 apartados: tecnologías, concepto, reglas, salas, mapa procedural, personajes, objetos, habilidades, capturas, arquitectura Socket.IO, estética, interfaz, responsive, organización, seguridad, documentación y forma de trabajar) está en la conversación original. **Conviene exportarla o guardar capturas** como evidencia completa.
- **Inicio literal**:
  > PROYECTO: HUNTED – VIDEOJUEGO MULTIJUGADOR ONLINE
  > Quiero que desarrolles desde cero un videojuego multijugador online llamado HUNTED.
- **Decisión del usuario durante la sesión**: autorizó instalar Node.js LTS con winget y las dependencias npm (pregunta de Claude: Node no estaba instalado). Más tarde mostró el panel del navegador integrado cuando Claude lo pidió para poder probar el juego.
- **Respuesta de Claude (resumen, no literal)**: propuso una arquitectura con servidor autoritativo, código compartido para el mapa con semilla y las colisiones, cliente Phaser con HUD en HTML y arte generado por código; después lo implementó, lo probó (tests automáticos y navegador) y corrigió los errores encontrados (ver `DEVELOPMENT_LOG.md`).
