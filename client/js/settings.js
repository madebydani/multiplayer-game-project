/**
 * Ajustes del jugador guardados en localStorage.
 */
const KEY = 'hunted.settings.v1';
const DEFAULTS = {
  volume: 80,
  menuMusic: true,
  mapAmbience: true,
  reducedMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  bigLabels: false,
  forceTouch: false,
  name: '',
};

const listeners = [];
let data = { ...DEFAULTS };
try {
  data = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
} catch (e) {
  /* ajustes corruptos: se usan los valores por defecto */
}

export const Settings = {
  get(k) {
    return data[k];
  },
  set(k, v) {
    data[k] = v;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      /* modo incógnito sin almacenamiento */
    }
    listeners.forEach((fn) => fn(k, v));
  },
  onChange(fn) {
    listeners.push(fn);
  },
};

/** Aplica clases CSS globales según los ajustes. */
export function applyBodyClasses() {
  document.body.classList.toggle('reduced', !!data.reducedMotion);
  document.body.classList.toggle('big-labels', !!data.bigLabels);
}
