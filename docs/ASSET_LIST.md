# Recursos gráficos y sonoros – HUNTED

| Recurso | Origen | Archivo | Licencia | Estado |
|---|---|---|---|---|
| Personajes (superviviente ×6 colores, monstruo; frames de caminar y reposo) | Bocetos V7 generados con IA, recortados y animados; respaldo Canvas 2D | `client/assets/skins/v7/`, `client/assets/manifest.json`, `client/js/art/textures.js` | Caricaturas ficticias | Integrado |
| Árboles, rocas, arbustos, cabañas, cajas, barriles, hoguera, tienda, pozo, muros, monolitos, decoración | Generados por código | `client/js/art/textures.js` | Propios | Integrado |
| Iconos de objetos (8) | Generados por código | `client/js/art/textures.js` | Propios | Integrado |
| Logotipo y favicon | SVG escrito a mano en el código | `client/index.html`, `client/assets/favicon.svg` | Propios | Integrado |
| Efectos de sonido y ambiente | Sintetizados con Web Audio API | `client/js/audio/Sound.js` | Propios | Integrado (no escuchado durante las pruebas) |
| Librerías | Phaser 3 (MIT), Socket.IO (MIT), Express (MIT) | `node_modules/` | MIT | Dependencias npm |

V7 incluye 42 imágenes PNG de los bocetos aprobados; no incluye fotografías ni audio externo. Las imágenes externas futuras (por ejemplo, generadas con ChatGPT) se integran mediante `client/assets/manifest.json`; hay que anotarlas aquí con la herramienta, el prompt y la licencia.
