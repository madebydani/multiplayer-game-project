/**
 * Menú de pausa de partida (modo normal y HUNTED 67).
 *
 * NO detiene la partida: es multijugador y el servidor sigue simulando. Solo
 * ofrece continuar o salir al menú principal. Se abre con ESC o con el botón
 * del HUD, y mientras está abierto se bloquean los controles del jugador.
 * La salida reutiliza la acción `to-menu` de Screens (abandona la sala).
 */
import { Input } from '../systems/Input.js';
import { store } from '../store.js';

const $ = (id) => document.getElementById(id);

export function mountPauseMenu() {
  const ui = $('ui');
  const hud = $('hud');
  if (!ui || !hud || $('pause-menu')) return;

  const button = document.createElement('button');
  button.id = 'pause-btn';
  button.type = 'button';
  button.className = 'pause-btn';
  button.title = 'Pausa (Esc)';
  button.setAttribute('aria-label', 'Abrir el menú de pausa (Esc)');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  // junto a la insignia de equipo (misma fila), para no tapar los avisos
  const badge = $('hud-team');
  if (badge && badge.parentElement) {
    const left = document.createElement('div');
    left.className = 'hud-left';
    badge.replaceWith(left);
    left.append(badge, button);
  } else hud.appendChild(button);

  const overlay = document.createElement('div');
  overlay.id = 'pause-menu';
  overlay.className = 'pause-overlay';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'pause-title');
  overlay.innerHTML = `
    <div class="pause-panel">
      <h2 id="pause-title">PAUSA</h2>
      <p class="pause-note">La partida no se detiene: los demás siguen jugando.</p>
      <div class="pause-actions">
        <button type="button" class="btn btn-primary" id="pause-resume">CONTINUAR</button>
        <button type="button" class="btn" id="pause-exit" data-action="to-menu">SALIR AL MENÚ PRINCIPAL</button>
      </div>
      <p class="pause-hint">Esc para continuar</p>
    </div>`;
  ui.appendChild(overlay);

  let watch = null;
  const playing = () => store.inGame && !hud.hidden;
  const isOpen = () => !overlay.hidden;

  function open() {
    if (!playing() || isOpen()) return;
    overlay.hidden = false;
    Input.setEnabled(false); // el personaje se queda quieto mientras decides
    $('pause-resume').focus({ preventScroll: true });
    // si la partida acaba (o se cierra el HUD) con el menú abierto, se retira solo
    watch = setInterval(() => { if (!playing()) close(false); }, 400);
  }

  function close(restore = true) {
    if (!isOpen()) return;
    overlay.hidden = true;
    clearInterval(watch);
    watch = null;
    if (document.activeElement && overlay.contains(document.activeElement)) document.activeElement.blur();
    if (restore && playing()) Input.setEnabled(true);
  }

  button.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
  button.addEventListener('click', () => (isOpen() ? close() : open()));
  $('pause-resume').addEventListener('click', () => close());
  // el clic de salida lo gestiona Screens (data-action="to-menu"); aquí solo se cierra el panel
  $('pause-exit').addEventListener('click', () => close(false));
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) close(); });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.repeat) return;
    if (isOpen()) { e.preventDefault(); close(); return; }
    if (!playing()) return;
    e.preventDefault();
    open();
  });
}
