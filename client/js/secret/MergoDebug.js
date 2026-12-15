/**
 * Panel de depuración del secreto de Mergo. Solo aparece con `?debug` en la dirección
 * (por ejemplo http://localhost:3000/?debug). F9 lo oculta y lo vuelve a mostrar.
 * Permite cambiar el progreso guardado, empezar el combate normal o difícil y, dentro
 * del combate, ser invencible, ver las zonas de impacto, acelerar, saltar de fase,
 * lanzar cualquier ataque, matar a Mergo o morir.
 */
import { MergoProgress } from './MergoProgress.js';
import { startMergoFight, currentMergoFight } from './MergoFight.js';
import { refreshMergoMenu, mergoDebug } from './MergoMenu.js';
import { Sound } from '../audio/Sound.js';
import { store } from '../store.js';
import { Settings } from '../settings.js';
import { Net } from '../net.js';
import { playMergoOmen } from './MergoOmen.js';

const KEY = 'hunted.mergo.v1';
const PATTERNS = [
  ['fan', 'Brasas (abanicos)'], ['ring', 'Anillo'], ['slam', 'Golpe de mano'], ['spiral', 'Espiral'],
  ['sweep', 'Barrido'], ['grab', 'Agarre'], ['rain', 'Lluvia de astas'], ['stream', 'Mirada'],
  ['crown', 'Corona de astas (Difícil)'], ['echo', 'Ecos (Difícil)'],
  ['snatch', 'Mano que atrapa (coop)'], ['chain', 'Almas encadenadas (coop)'], ['howl', 'El Aullido y los sellos (coop)'],
  ['weep', 'Llanto de sangre (Hardcore)'], ['maw', 'Las fauces (Hardcore)'], ['eclipse', 'El eclipse (Hardcore)'],
  ['crossfire', 'Astas cruzadas (Hardcore)'], ['combo', 'Combinación de dos (Hardcore)'], ['spasm', 'Espasmo (Hardcore, fase IV)'],
];
const NAMES = { forest: 'Bosque', school: 'Instituto', city: 'Ciudad' };

function save(d) {
  localStorage.setItem(KEY, JSON.stringify(d));
  refreshMergoMenu();
}

export function mountMergoDebug() {
  if (!new URLSearchParams(location.search).has('debug')) return;
  const box = document.createElement('aside');
  box.className = 'mergo-debug';
  box.innerHTML = `
    <header><b>DEBUG · MERGO</b><button type="button" data-d="fold" title="Plegar (F9 oculta)">–</button></header>
    <div class="md-body">
      <fieldset><legend>Progreso guardado</legend>
        ${MergoProgress.MAPS.map((m) => `<label><input type="checkbox" data-map="${m}"> Huida: ${NAMES[m]}</label>`).join('')}
        <label><input type="checkbox" data-d="hard"> Modo Difícil desbloqueado</label>
        <label><input type="checkbox" data-d="core"> Hardcore desbloqueado</label>
        <div class="md-row"><button type="button" data-d="none">0/3</button><button type="button" data-d="all">3/3</button><button type="button" data-d="wipe">Borrar todo</button></div>
      </fieldset>
      <fieldset><legend>Escapar del 3.er mapa (transición)</legend>
        <label>Mapa que falta <select data-d="missing">${MergoProgress.MAPS.map((m) => `<option value="${m}">${NAMES[m]}</option>`).join('')}</select></label>
        <div class="md-row"><button type="button" data-d="two">Dejar en 2/3</button></div>
        <div class="md-row"><button type="button" data-d="fake">Simular la victoria</button></div>
        <div class="md-row"><button type="button" data-d="ritual">Ganar la partida en curso</button></div>
        <small>«Simular» enseña la pantalla de victoria real sin jugar. «Ganar la partida en curso» completa el Ritual de verdad: juega en el mapa que falta y necesita el servidor de pruebas (HUNTED_TEST=1).</small>
      </fieldset>
      <fieldset><legend>Empezar</legend>
        <div class="md-row"><button type="button" data-d="normal">Combate normal</button><button type="button" data-d="hardfight">Combate difícil</button><button type="button" data-d="corefight">Hardcore</button></div>
        <small>El combate normal de prueba también reinicia el contador si pierdes.</small>
      </fieldset>
      <fieldset><legend>Durante el combate</legend>
        <label><input type="checkbox" data-o="god"> Invencible</label>
        <label><input type="checkbox" data-o="boxes"> Ver zonas de impacto y estado</label>
        <label>Velocidad <select data-o="speed"><option value="1">×1</option><option value="2">×2</option><option value="4">×4</option></select></label>
        <div class="md-row"><button type="button" data-d="intro">Saltar intro</button><button type="button" data-d="p2">Fase 2</button><button type="button" data-d="p3">Fase 3</button><button type="button" data-d="p4">Fase 4</button></div>
        <div class="md-row"><button type="button" data-d="summon">Invocar Manada</button></div>
        <div class="md-row"><button type="button" data-d="stun">Romper manos</button><button type="button" data-d="heal">Curarme</button></div>
        <div class="md-row"><button type="button" data-d="kill">Matar a Mergo</button><button type="button" data-d="die">Morir</button></div>
        <div class="md-row"><select data-d="pattern">${PATTERNS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select><button type="button" data-d="launch">Lanzar</button></div>
      </fieldset>
      <p class="md-status"></p>
    </div>`;
  document.body.appendChild(box);
  const opts = mergoDebug;
  const status = box.querySelector('.md-status');
  let holdUntil = 0;
  const say = (t, hold = false) => {
    if (!hold && Date.now() < holdUntil) return;
    if (hold) holdUntil = Date.now() + 2500;
    status.textContent = t;
  };

  const sync = () => {
    const d = MergoProgress.get();
    box.querySelectorAll('[data-map]').forEach((c) => { c.checked = d.maps.includes(c.dataset.map); });
    box.querySelector('[data-d=hard]').checked = d.hard;
    box.querySelector('[data-d=core]').checked = d.core;
    const f = currentMergoFight();
    if (f) say(`${f.core ? 'Hardcore' : f.hard ? 'Difícil' : 'Normal'} · ${f.state} · fase ${f.boss.phase} · vida ${Math.max(0, Math.ceil(f.boss.hp))}/${f.boss.max} · corazones ${f.player.hp / 2}`);
    else say(`Huidas ${d.maps.length}/3 · Difícil ${d.hard ? 'sí' : 'no'}${d.bestHard != null ? ` · mejor ${d.bestHard} s` : ''} · Hardcore ${d.core ? 'sí' : 'no'}${d.bestCore != null ? ` · mejor ${d.bestCore} s` : ''}`);
  };
  setInterval(sync, 400);
  sync();

  box.addEventListener('change', (e) => {
    const t = e.target, d = MergoProgress.get();
    if (t.dataset.map) {
      d.maps = MergoProgress.MAPS.filter((m) => box.querySelector(`[data-map=${m}]`).checked);
      save(d);
    } else if (t.dataset.d === 'hard') {
      d.hard = t.checked;
      save(d);
    } else if (t.dataset.d === 'core') {
      d.core = t.checked;
      save(d);
    } else if (t.dataset.o === 'god' || t.dataset.o === 'boxes') opts[t.dataset.o] = t.checked;
    else if (t.dataset.o === 'speed') opts.speed = Number(t.value);
    sync();
  });

  box.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-d]');
    if (!b) return;
    b.blur(); // que Espacio no vuelva a pulsar el botón durante el combate
    const f = currentMergoFight(), a = b.dataset.d, d = MergoProgress.get();
    const need = () => (f ? true : (say('Primero empieza un combate.', true), false));
    switch (a) {
      case 'fold': box.classList.toggle('folded'); b.textContent = box.classList.contains('folded') ? '+' : '–'; return;
      case 'none': d.maps = []; save(d); break;
      case 'two': {
        const miss = box.querySelector('select[data-d=missing]').value;
        d.maps = MergoProgress.MAPS.filter((m) => m !== miss);
        save(d);
        say(`2/3: falta ${NAMES[miss]}. Escapa de ese mapa.`, true);
        break;
      }
      case 'fake': {
        if (f) return say('Termina antes el combate.', true);
        const miss = box.querySelector('select[data-d=missing]').value;
        d.maps = MergoProgress.MAPS.filter((m) => m !== miss);
        save(d);
        const hadRoom = !!store.room;
        const id = Net.playerId || 'debug';
        if (!hadRoom) store.room = { code: 'DEBUG', players: [], settings: { mode: 'normal', mapType: miss } };
        else store.room.settings.mapType = miss;
        store.hud?.show?.(false);
        store.screens.showEnd({
          winner: 'survivors', reason: 'ritual', durationMs: 247000, ritual: { done: true, kind: { forest: 'bonfire', school: 'bus', city: 'evac' }[miss] },
          players: [{ id, name: Settings.get('name') || 'Tú', color: '#4fc3f7', colorIndex: 0, initialRole: 'survivor', role: 'survivor', won: true, captures: 0, delivered: 1 }],
          podium: [],
        });
        // al terminar el combate de prueba, de vuelta al menú
        if (!hadRoom) store.mergoDebugExit = () => { store.room = null; store.screens.show('screen-menu'); };
        say('Victoria simulada: en 3 s empieza la transición.', true);
        break;
      }
      case 'ritual':
        Net.request('debug', { cmd: 'ritualWin' }, 2500).then((r) => say(r?.ok ? 'Ritual completado: mira la pantalla de victoria.' : 'No hay partida en curso o el servidor no está en modo pruebas (HUNTED_TEST=1).', true));
        return;
      case 'all': d.maps = [...MergoProgress.MAPS]; save(d); break;
      case 'wipe': localStorage.removeItem(KEY); refreshMergoMenu(); break;
      case 'normal':
      case 'hardfight':
      case 'corefight':
        if (f) return say('Ya hay un combate en marcha.', true);
        Sound.unlock();
        startMergoFight({ hard: a !== 'normal', core: a === 'corefight', onExit: refreshMergoMenu, debug: opts });
        break;
      case 'intro': need() && f.debugSkipIntro(); break;
      case 'p2': need() && f.debugPhase(2); break;
      case 'p3': need() && f.debugPhase(3); break;
      case 'p4': if (need() && f.phases < 4) say('La fase 4 solo existe en Hardcore.', true); else f?.debugPhase(4); break;
      case 'stun': need() && f.debugStunHands(); break;
      case 'summon': need() && f.debugSummon(); break;
      case 'heal': if (need()) f.player.hp = f.player.max; break;
      case 'kill': need() && f.debugKill(); break;
      case 'die': need() && f.debugDie(); break;
      case 'launch':
        if (need() && !f.debugPattern(box.querySelector('select[data-d=pattern]').value)) say('Ahora no se puede: el combate ha terminado.', true);
        return;
    }
    sync();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'F9') {
      e.preventDefault();
      box.hidden = !box.hidden;
    }
  }, true);
}
