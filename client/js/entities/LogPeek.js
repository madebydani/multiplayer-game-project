import { paintRetro } from '../art/Retro.js';
import { paintActor } from '../art/Cast.js';

// Imagen de la cabeza con el mismo sombrero, piel y pelo que el jugador.
// El corte inferior queda detrás del borde iluminado del hueco.
function faceTexture(scene, index) {
  const key = 'log-face-' + scene.actorTheme + '-' + index;
  if (scene.textures.exists(key)) return key;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  if (!scene.secret67 || !paintRetro(c,index,Math.PI/2,0,0,true)) {
    paintActor(c, scene.actorTheme, index, false, Math.PI/2, 0, 0, true);
  }
  c.clearRect(0, 62, 128, 66);
  c.strokeStyle = '#18131c';
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(44,59);
  c.quadraticCurveTo(64,67,84,59);
  c.stroke();
  c.strokeStyle = '#e6a363';
  c.lineWidth = 3;
  c.stroke();
  for (const x of [49,79]) {
    c.beginPath();
    c.ellipse(x,61,6,5,0,0,Math.PI*2);
    c.fillStyle = '#cc834c';
    c.fill();
    c.strokeStyle = '#241a21';
    c.stroke();
  }
  scene.textures.addCanvas(key, canvas);
  return key;
}

export function enterLog(scene, view, log) {
  leaveLog(view);
  const x = log.x + log.w * .865;
  const y = log.y + log.h * .5;
  const head = scene.add.image(x,y,faceTexture(scene,view.colorIdx)).setDepth(view.body.depth+.2);
  const dive = scene.add.image(view.x, view.y, view.textureKey).setDepth(view.body.depth+.1);
  view.peek = {head, dive, x, y, fromX:view.x, fromY:view.y, start:scene.time.now};
}

export function leaveLog(view) {
  if (!view.peek) return;
  view.peek.head.destroy();
  view.peek.dive.destroy();
  view.peek = null;
  view.setFlags(view.flags, view.scene.myRole);
}

export function updateLog(view, time, reduced) {
  const {head,dive,x,y,fromX,fromY,start} = view.peek;
  const elapsed = time-start;
  const t = reduced ? 1 : Phaser.Math.Clamp(elapsed/300,0,1);
  const ease = t*t*(3-2*t);
  const rise = reduced ? 1 : Phaser.Math.Clamp((elapsed-255)/245,0,1);
  const lift = 1 - (1-rise)**3;
  const idle = reduced ? 0 : Math.sin(elapsed*.0035);
  view.body.setAlpha(0);
  view.shadow.setAlpha(0);
  view.shield.setVisible(false);
  dive.setVisible(t<1).setPosition(fromX+(x-fromX)*ease,fromY+(y-fromY)*ease-14*Math.sin(Math.PI*t))
    .setRotation(Math.sign(x-fromX)*ease*.7).setScale(view.normalScale*(1-.82*ease)).setAlpha(1-ease**4);
  head.setVisible(rise>0).setPosition(x,y+5-lift*4+idle*.6)
    .setScale(view.normalScale*(.28+.67*lift+.09*Math.sin(Math.PI*rise)))
    .setRotation(idle*.055).setAlpha(lift);
  view.label.setPosition(x,y-26);
}
