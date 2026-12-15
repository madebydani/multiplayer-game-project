/**
 * Pantalla «Crónicas del superviviente»: el mirador y el expositor de insignias.
 *  - conseguidas: a color; bloqueadas: en ceniza; secretas sin descubrir: un sobre lacrado,
 *    sin nombre, descripción, icono ni categoría;
 *  - contador de completado, nota con el detalle de la insignia elegida y, con el 100 %,
 *    el interruptor de la bufanda de Aldren;
 *  - Vega recoge la pieza elegida en la mesa del refugio.
 * Entrada y salida mediante un acercamiento al mirador.
 */
import { ACHIEVEMENTS, CATEGORIES, RARITY } from './Catalog.js';
import { Chronicles } from './Chronicles.js';
import { specimen } from './Specimen.js';
import { cabin } from './Cabin.js';
import { synth } from '../audio/Sound.js';
import { Settings } from '../settings.js';

const ORDER = ['supervivencia', 'ritual', 'infeccion', 'historia'];
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const dateFmt = (ms) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

function creak(leaving=false) {
  synth.noise({filter:'bandpass',freq:leaving?530:230,to:leaving?220:630,dur:.56,vol:.09,attack:.11,q:3});
  synth.tone({type:'triangle',freq:leaving?118:79,to:leaving?68:123,dur:.55,vol:.065,attack:.12});
  synth.noise({filter:'lowpass',freq:430,to:150,dur:.18,vol:.12,delay:leaving ? .32 : .57});
}

/** Lluvia sobre el tejado mientras la pantalla está abierta (un bucle de ruido filtrado). */
function rain() {
  let on = true, timer;
  const loop = () => {
    if (!on) return;
    const pitch=1030+Math.random()*480;
    synth.noise({filter:'lowpass',freq:pitch,to:920,dur:4.2,vol:.025,attack:1.55});
    synth.noise({filter:'highpass',freq:5300,dur:4.3,vol:.005,attack:1.38});
    timer=setTimeout(loop,1950+Math.random()*510);
  };
  loop();
  return () => {
    on = false;
    clearTimeout(timer);
  };
}

export function enterChronicles(screen, back) {
  const canvas = screen.querySelector('#cabin');
  const board = screen.querySelector('#chron-board');
  const grid = board.querySelector('.chron-grid');
  const note = board.querySelector('.chron-note');
  const reduced = !!Settings.get('reducedMotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = cabin(canvas);
  const events = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: events.signal });
  const stopRain = rain();
  const data = Chronicles.get();
  const fresh = new Set(Object.keys(data.got).filter((id) => !data.seen[id]));
  let selected = null, look = 0, lookTarget = 0, raf = 0, last = 0;
  let door = reduced ? 1 : 0, resolveExit = null;
  const start = performance.now();

  // La identidad de las crónicas selladas no se escribe en atributos del DOM.
  const entries = new WeakMap();
  const elapsed = () => reduced ? 0 : (performance.now()-start)/1000;
  // ------------------------------------------------------------------ expositor
  function render() {
    const d = Chronicles.get();
    const got = (a) => !!d.got[a.id];
    const n = ACHIEVEMENTS.filter(got).length, total = ACHIEVEMENTS.length;
    const pct = Math.round((n / total) * 100);
    board.querySelector('.chron-count').innerHTML = `<b>${n}</b> / ${total} · ${pct} %`;
    board.querySelector('.chron-rope i').style.width = `${pct}%`;
    const groups = ORDER.map((cat) => [CATEGORIES[cat], ACHIEVEMENTS.filter((a) => a.cat === cat && !a.secret)]);
    // los secretos van juntos y sin categoría hasta que se descubren
    const secrets=ACHIEVEMENTS.filter(a=>a.secret);
    groups.push([secrets.every(got)?'Secretos descubiertos':'Sellados',secrets]);
    const scroll=grid.scrollTop;
    grid.replaceChildren();
    for(const [label,list] of groups){
      const section=document.createElement('li');
      section.className='chron-group';
      section.innerHTML=`<h3>${esc(label)}</h3><div></div>`;
      const row=section.lastElementChild;
      for(const a of list){
        const state=got(a)?'got':a.secret?'sealed':'locked';
        const b=document.createElement('button');
        b.type='button';
        b.className='chron-badge '+state;
        if(fresh.has(a.id))b.classList.add('new');
        if(selected===a)b.classList.add('sel');
        b.setAttribute('aria-label',state==='sealed'?'Crónica sellada':a.name+(state==='locked'?' (bloqueada)':''));
        b.setAttribute('aria-pressed',String(selected===a));
        const img=new Image();
        img.alt='';img.src=specimen(a,state).url;
        b.append(img);entries.set(b,a);row.append(b);
      }
      grid.append(section);
    }
    grid.scrollTop=scroll;
    const scarf = board.querySelector('.chron-scarf');
    scarf.hidden = !d.scarf;
    scarf.querySelector('input').checked = d.scarf && d.wear;
    showNote(selected);
  }

  function showNote(a) {
    selected = a;
    const d = Chronicles.get();
    if (!a) {
      const n = Object.keys(d.got).length;
      note.innerHTML = `<p class="cn-hint">${n ? 'Elige una insignia para leer su crónica.' : 'Elige una insignia para descubrir cómo conseguirla.'}</p>`;
      return;
    }
    const got = !!d.got[a.id], sealed = a.secret && !got;
    const rar = RARITY[a.rarity];
    note.className = `chron-note rar-${sealed ? 'sealed' : a.rarity}`;
    note.innerHTML = sealed
      ? `<img src="${specimen(a, 'sealed').url}" alt=""><div><h3>Crónica sellada</h3><p>Hay cosas en este bosque que solo se cuentan a quien las vive.</p></div>`
      : `<img src="${specimen(a, got ? 'got' : 'locked').url}" alt=""><div><small>${esc(CATEGORIES[a.cat])} · ${rar.name}</small><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p><em>${got ? `Conseguida el ${dateFmt(d.got[a.id])}` : 'Aún no la has conseguido'}</em></div>`;
  }

  /** El superviviente gira la cabeza hacia la insignia señalada. */
  function aimAt(el) {
    if (!el) return (lookTarget=0);
    const r=el.getBoundingClientRect(),g=grid.getBoundingClientRect();
    lookTarget=Math.max(-1,Math.min(1,2*(r.top+r.height/2-g.top)/g.height-1));
  }

  on(grid, 'click', (e) => {
    const b = e.target.closest('.chron-badge');
    if (!b) return;
    const a = entries.get(b);
    grid.querySelectorAll('.chron-badge.sel').forEach((x) => {x.classList.remove('sel');x.setAttribute('aria-pressed','false');});
    b.setAttribute('aria-pressed','true');
    b.classList.add('sel');
    b.classList.remove('new');
    fresh.delete(a.id);
    aimAt(b);
    showNote(a);
    const state=Chronicles.has(a.id)?'got':a.secret?'sealed':'locked';
    scene.choose(specimen(a,state),elapsed(),reduced);
    if(reduced)drawStill();
    if(!reduced)note.animate([{opacity:.4,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:320});
    const paper=state==='sealed';
    synth.noise({filter:'bandpass',freq:paper?3200:980,to:paper?1300:380,dur:paper ? .35 : .14,vol:.09,attack:.035});
    if(!paper)for(const freq of [733,1099])synth.tone({freq,dur:.47,vol:.034,delay:reduced?0:.32});
  });
  for (const type of ['pointerover', 'focusin']) {
    on(grid, type, (e) => {
      const b = e.target.closest('.chron-badge');
      if (b) aimAt(b);
    });
  }
  on(grid, 'pointerleave', () => aimAt(grid.querySelector('.sel')));
  on(board.querySelector('.chron-scarf input'), 'change', (e) => Chronicles.setWear(e.target.checked));
  on(window, 'keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('.chron-reward')) {
      e.preventDefault();
      back();
    }
  });
  const unsub = Chronicles.on((type) => {
    if (type === 'unlock' || type === 'wear') {
      render();
      if(selected && type==='unlock' && Chronicles.has(selected.id)){
        scene.choose(specimen(selected,'got'),elapsed(),reduced);
      }
      if(reduced)drawStill();
    }
  });

  // ------------------------------------------------------------------ escena
  function drawStill(){
    scene.draw(0,{angle:0,scarf:Chronicles.wearingScarf()});
  }
  function measure() {
    // Medir sin el zoom de entrada para mantener el mueble sobre la mesa.
    scene.layout({x:board.offsetLeft,y:board.offsetTop,w:board.offsetWidth,h:board.offsetHeight});
    if(reduced)drawStill();
  }
  const ro = new ResizeObserver(measure);
  ro.observe(screen);
  ro.observe(board);

  let closing,initial;
  function frame(now) {
    const t=(now-start)/1000;
    const p=reduced?1:closing===undefined?Math.min(1,t/.88):initial*Math.max(0,1-(now-closing)/540);
    door=p*p*(3-2*p);
    if(now-last>=30 || door<1 || closing!==undefined){
      last=now;
      look+=(lookTarget-look)*.13;
      scene.draw(t,{angle:look,scarf:Chronicles.wearingScarf()});
      screen.style.setProperty('--door',String(door));
    }
    if(closing!==undefined && door===0){resolveExit?.();return;}
    raf=requestAnimationFrame(frame);
  }

  render();
  raf=requestAnimationFrame(() => {
    measure();
    if (!reduced) {
      creak(true);
      raf = requestAnimationFrame(frame);
    }
    board.querySelector('.chron-badge')?.focus({ preventScroll: true });
  });
  screen.style.setProperty('--door', reduced ? '1' : '0');
  Chronicles.markSeen();

  function stop() {
    cancelAnimationFrame(raf);
    events.abort();
    ro.disconnect();
    unsub();
    stopRain();
    screen.style.removeProperty('--door');
  }

  return {
    stop,
    exit() {
      if (reduced) {
        stop();
        return Promise.resolve();
      }
      creak();
      initial=door;closing=performance.now();
      return new Promise((resolve) => {
        resolveExit = () => {
          stop();
          resolve();
        };
        setTimeout(() => resolveExit?.(), 900);
      });
    },
  };
}
