import { loadRetro } from '../art/Retro.js';
import { Sound } from '../audio/Sound.js';
import { Net } from '../net.js';

const lobby = document.getElementById('screen-lobby');
const panel = lobby.querySelector('.lobby-panel');
let host = false;
let side = 0, hitAt = -Infinity, timers = [];
let activeRoom = null;
let locateEye = () => 0;

export function bindEyes(test) {
  locateEye = test;
}

function repaint() {
  lobby.dispatchEvent(new Event('poster-change'));
}

export function reaction() {
  const age = performance.now() - hitAt;
  return {side, amount: age < 310 ? Math.sin(Math.PI * Math.sqrt(age/310)) : 0,
    stare: !!activeRoom && !lobby.classList.contains('odd')};
}

lobby.addEventListener('pointerdown', e => {
  if (!host || activeRoom || !e.isPrimary || e.button !== 0 || panel.contains(e.target)) return;
  const eye = locateEye(e.clientX, e.clientY);
  if (!eye) return;
  e.preventDefault();
  Sound.unlock();
  Sound.eyeTap(eye);
  side = eye;
  hitAt = performance.now();
  setTimeout(repaint, 65);
  setTimeout(repaint, 315);
  Net.send('room:eye', eye);
});

export function syncSecret(room, isHost) {
  host = !!isHost;
  const next = room?.settings.mode === '67' ? room.code : null;
  // Los cambios de bots, mapa o anfitrión no deben repetir la entrada.
  if (activeRoom === next) return;
  activeRoom = next;
  document.title = activeRoom ? 'HUNTED 67' : 'HUNTED';
  timers.forEach(clearTimeout);
  timers = [];
  panel.inert = !!activeRoom;
  lobby.classList.remove('odd','reveal','guest-reveal');
  if (activeRoom) {
    hitAt = -Infinity;
    // Los invitados entran directamente en la animación del 67.
    lobby.classList.toggle('guest-reveal', !host);
    lobby.classList.add('reveal');
    Sound.reveal67();
    loadRetro();
    timers.push(setTimeout(() => {
      lobby.classList.add('odd');
      repaint();
    }, 2100));
    timers.push(setTimeout(() => {
      lobby.classList.remove('reveal','guest-reveal');
      panel.inert = false;
    }, 3000));
  } else {
    Sound.end67();
  }
  repaint();
}
