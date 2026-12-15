import { paintTitleHunter } from './TitleHunter.js';
import { drawLobbyCut } from './LobbyEntrance.js';

const paths = new Map();
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const ink = '#101615', red = '#e35839', bone = '#dbcfac';

// También la usa el combate secreto contra Mergo (secret/MergoFight.js).
export function palm(ctx, x, y, side, sx, sy, curl) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(side*sx,sy);
  ctx.rotate(curl);
  const cut = (color,d) => {
    ctx.fillStyle = color;
    if (!paths.has(d)) paths.set(d,new Path2D(d));
    ctx.fill(paths.get(d));
  };
  // El antebrazo sube desde el manto y la palma gira hacia el marco.
  cut(ink,'M-90 271L-143 131 -119 34 -86 9 -36 32 -39 115 18 250Z');
  cut('#354139','M-143 131L-119 34 -93 20 -113 92 -104 171 -81 219Z');
  cut('#606451','M-121 51L-118 27 -89 11 -107 44 -115 81Z');
  cut('#18231e','M-114 54L-127 8 -130 -47 -116 -67 -108 -43 -105 5 -86 20 -65 0 -43 6 -29 34 -59 66Z');
  // Las puntas rodean el panel. Las falanges quedan abiertas en abanico.
  cut(ink,'M-123 10L-146 -61 -134 -104 -112 -123 -117 -92 -120 -61 -96 -9Z');
  cut(ink,'M-103 6L-118 -56 -95 -111 -69 -129 -82 -96 -91 -52 -70 1Z');
  cut(ink,'M-81 17L-81 -45 -61 -75 -31 -84 -47 -65 -56 -39 -57 15Z');
  cut(ink,'M-55 28L-44 -9 -19 -25 7 -24 -15 -10 -23 20 -37 45Z');
  cut('#707261','M-132 -58L-119 -73 -120 -61 -96 -9 -109 -16ZM-99 -59L-93 -82 -91 -52 -70 1 -87 -12ZM-74 -34L-56 -54 -57 -40 -57 15 -67 3Z');
  cut(bone,'M-135 -103L-112 -123 -119 -96 -127 -86ZM-96 -110L-69 -129 -83 -99 -91 -93ZM-61 -75L-31 -84 -47 -65 -58 -63ZM-19 -25L7 -24 -14 -10 -26 -8Z');
  cut('#a3987c','M-135 -103L-119 -96 -127 -86ZM-96 -110L-83 -99 -91 -93ZM-61 -75L-47 -65 -58 -63Z');
  cut('#4b5445','M-111 30L-79 12 -51 17 -38 35 -66 30 -76 45 -101 44 -90 34Z');
  cut(red,'M-136 154L-141 130 -134 99 -132 131 -116 181Z');
  ctx.restore();
}

function paint(canvas, screen, panel) {
  const w = screen.clientWidth, h = screen.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(devicePixelRatio || 1, 1.65, 2300/Math.max(w,h));
  const output = canvas.getContext('2d');
  canvas.width = Math.round(w*ratio);
  canvas.height = Math.round(h*ratio);
  function layer() {
    const image = document.createElement('canvas');
    image.width = canvas.width;
    image.height = canvas.height;
    const context = image.getContext('2d');
    context.scale(canvas.width/w,canvas.height/h);
    return context;
  }
  output.scale(canvas.width/w,canvas.height/h);
  let ctx = layer();
  const skyLayer = ctx.canvas;
  const polygon = (color,points) => {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  let seed = 193;
  const random = () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const top = panel.offsetTop;
  const halfPanel = panel.offsetWidth/2;
  const mid = panel.offsetLeft + halfPanel;
  const moonY = Math.max(top*.16, top - 75);
  const sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#4e5850');
  sky.addColorStop(.58,'#27332c');
  sky.addColorStop(1,ink);
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,w,h);
  ctx.beginPath();
  ctx.arc(mid,moonY,Math.min(w*.37,h*.49),0,Math.PI*2);
  ctx.fillStyle = red;
  ctx.fill();
  for (let i=0;i<75;i++) {
    const x = random()*w, y = random()*h*.56;
    polygon('#282d2545',[[x,y],[x+w*random()*.21,y-2],[x+w*.04,y+4]]);
  }
  let windLayer;
  for (const [j,color] of ['#38443b','#26352e','#182420',ink].entries()) {
    if (j === 3) {
      ctx = layer();
      windLayer = ctx.canvas;
    }
    const floor = h*(.76+j*.075);
    for (let x=-40;x<w+80;x+=12+random()*w*.035) {
      const height = h*(.17+.45*random()+Math.abs(x-mid)/w*.32);
      for (let branch=0;branch<8;branch++) {
        const y = floor-height+branch*height*.11;
        const span = height*(.018+branch*.018);
        polygon(color,[[x,y],[x-span,y+height*.19],[x-span*.39,y+height*.17],
          [x-span*.85,y+height*.24],[x+span,y+height*.22],[x+span*.43,y+height*.18]]);
      }
      ctx.fillStyle = color;
      ctx.fillRect(x-height*.017,floor-height*.25,height*.034,h);
      polygon(color,[[x,floor-height*.32],[x-height*.13,floor+height*.05],
        [x-height*.05,h],[x+height*.12,h],[x+height*.13,floor]]);
    }
  }

  ctx = layer();
  const grain = ctx.canvas;
  for (let i=0;i<Math.min(28000,w*h*.029);i++) {
    ctx.fillStyle = i%2 ? '#f0d7a219' : '#080e0c30';
    ctx.fillRect(random()*w,random()*h,1+random()*2,1+random()*2);
  }
  ctx = output;
  const handY = top + Math.min(panel.offsetHeight*.47,h*.36);
  // Primer plano por encima del cuadro. Las astas se prolongan fuera del encuadre.
  const size = Math.min(1.7,w/398,top/133);
  const headY = top - size*84 - 7;
  const antlerHeight = Math.min(.82,Math.max(.38,(headY+42)/(size*225)));
  const breath = time => .5 - .5*Math.cos(time*Math.PI*2/4.9);
  let previousDrop;
  const ramp = (t,from,to) => Math.max(0,Math.min(1,(t-from)/(to-from)));
  const smooth = v => v*v*(3-2*v);

  // Entrada desde la portada: el monstruo avanza hasta la pose del cartel
  // mientras el panel sube y las palmas se abren a los lados (duración: arrivalMs).
  function approach(t, arrival, exit) {
    const box = canvas.getBoundingClientRect();
    const run = smooth(ramp(t,40,700));
    const impact = ramp(t,660,arrivalMs);
    const recoil = exit ? 0 : Math.sin(impact*Math.PI*3)*(1-impact)**2;
    const startX = arrival.left + 680*arrival.ratio - box.left;
    const startY = arrival.top + 410*arrival.ratio - box.top;
    const rise = 1 - (1 - ramp(t,300,720))**3;
    return {
      run, recoil,
      x: startX + (mid - startX)*run,
      y: startY + (headY - startY)*run - Math.sin(Math.PI*run)*Math.min(38,h*.058) - recoil*4,
      scale: arrival.ratio + (size - arrival.ratio)*run + size*recoil*.014,
      lean: -.13*Math.sin(Math.PI*run),
      antlers: 1 + (antlerHeight - 1)*run,
      hands: exit ? smooth(ramp(t,exitMs-200,exitMs)) : smooth(ramp(t,680,920)),
      panelY: (1 - rise)*Math.max(h*.5,260) - recoil*6,
      panelOpacity: ramp(t,430,700),
      wipe: ramp(t,15,250),
      exit,
    };
  }

  // `age`: milisegundos desde que empezó la vuelta al menú (la entrada a la inversa).
  return (time, moving, arrival, age = null) => {
    const move = arrival && moving ? approach(age == null ? time*1000 : exitMs - age,arrival,age != null) : null;
    const opening = move || !moving ? 1 : Math.min(1,time/.52);
    const settle = 1 - opening;
    const lower = 24 * settle**3;
    if (lower !== previousDrop) {
      panel.style.setProperty('--poster-drop',lower + 'px');
      previousDrop = lower;
    }
    if (move) {
      panel.style.setProperty('--arrival-y',move.panelY + 'px');
      panel.style.setProperty('--arrival-opacity',move.panelOpacity);
    }
    ctx.drawImage(skyLayer,0,0,w,h);
    ctx.save();
    const wind = moving ? Math.sin(time*1.14)*.017 : 0;
    ctx.transform(1,0,wind,1,-wind*h,0);
    ctx.drawImage(windLayer,-h*.02,0,w+h*.04,h);
    ctx.restore();

    ctx.save();
    if (move) {
      ctx.translate(move.x,move.y);
      ctx.rotate(move.lean);
      ctx.scale(move.scale,move.scale);
    } else {
      ctx.translate(mid,headY + lower);
      ctx.scale(size,size);
    }
    // Prolongar el manto en las mismas coordenadas que el torso, también
    // cuando el panel está quieto. El solape evita una costura en la cintura.
    const scale=move?.scale ?? size;
    if (scale>0) {
      const bottom=Math.max(448,(h-(move?.y ?? (headY+lower))+8)/scale*1.12);
      const hem=Math.max(204,(halfPanel+60)/scale);
      const width=196+(hem-196)*(move?.run ?? 1);
      polygon(ink,[[-150,270],[150,270],[196,444],[width,bottom],
        [-width,bottom],[-196,444]]);
    }
    const blink = (time + 2.4) % 6.8;
    const aperture = moving && !move?.exit && blink < .22 ? 1 - .98*Math.sin(blink/.22*Math.PI) : 1;
    // Al volver, la respiración se apaga poco a poco: en la portada la pose es la de reposo.
    const pose = move?.exit ? v => breath(v)*move.run : breath;
    paintTitleHunter(ctx,polygon,pose,time,aperture,ink,red,move ? move.antlers : antlerHeight);
    ctx.restore();

    // Las manos se despliegan desde el manto cuando el marco ya está colocado.
    // El recorrido depende del tamaño de la mano, no del ancho de la pantalla.
    const hands = move?.hands ?? 1;
    const tuck = 1-hands;
    ctx.save();
    ctx.globalAlpha = smooth(ramp(hands,0,.55));
    if (hands>0) for (const side of [-1,1]) {
      const x = mid + side*halfPanel;
      const available = side < 0 ? x : w-x;
      const flex = moving ? Math.sin(time*1.45 + side*.75)*.033 : 0;
      const hover = moving ? Math.sin(time*1.45 + side*.75)*3 : 0;
      const sx = Math.min(1.22,available/150);
      const inset = Math.min(halfPanel*.6,105*sx);
      palm(ctx,x - side*(lower*.31 + tuck*inset),handY + lower + hover + tuck*52,-side,
        sx,Math.min(1.13,h/635),flex - settle*.16 - tuck*.24);
    }
    ctx.restore();
    ctx.drawImage(grain,0,0,w,h);
    if (move) drawLobbyCut(ctx,{ wipe: move.wipe, dissolve: 0, entry: arrival },w,h,ink,red);
  };
}

const canvas = document.createElement('canvas');
canvas.className = 'panel-poster';
canvas.setAttribute('aria-hidden','true');
let active = null;
let arrival = null; // fotograma de la portada mientras dura la entrada
let arrivalFresh = false;
const arrivalMs = 940;
const exitMs = 760;
let leaving = false; // vuelta al menú en curso
let leaveStart = 0;
let finishLeave = null;
let draw = null;
let frame = 0;
let start = 0;
let last = 0;

function endArrival() {
  if (leaving) {
    leaving = false;
    const done = finishLeave;
    finishLeave = null;
    done?.();
  }
  if (!arrival) return;
  arrival = null;
  const panel = active?.querySelector('.panel');
  panel?.classList.remove('poster-arriving');
  panel?.style.removeProperty('--arrival-y');
  panel?.style.removeProperty('--arrival-opacity');
}

function tick(now) {
  if (leaving) {
    const age = now - leaveStart;
    if (age >= exitMs) {
      // Último fotograma: la portada en reposo cubre todo. Screens muestra el menú a continuación.
      draw((now-start)/1000,true,arrival,exitMs);
      leaving = false;
      const done = finishLeave;
      finishLeave = null;
      done?.();
      return;
    }
    draw((now-start)/1000,true,arrival,age);
    last = now;
    frame = requestAnimationFrame(tick);
    return;
  }
  if (now - last >= 32 || arrival) {
    draw((now-start)/1000,true,arrival);
    last = now;
    if (arrival && now - start > arrivalMs) {
      endArrival();
      draw((now-start)/1000,true);
    }
  }
  frame = requestAnimationFrame(tick);
}

function sync() {
  cancelAnimationFrame(frame);
  frame = 0;
  if (!draw || !active || active.hidden || document.hidden) return;
  const moving = !preference.matches && !document.body.classList.contains('reduced');
  // Un cambio de ajustes o de pestaña a mitad de la entrada la cancela.
  if (arrival && (!arrivalFresh || !moving)) endArrival();
  arrivalFresh = false;
  start = performance.now();
  last = start;
  draw(0,moving,arrival);
  if (moving) frame = requestAnimationFrame(tick);
}

function prepare() {
  if (!active || active.hidden) return;
  draw = paint(canvas,active,active.querySelector('.panel'));
  if (!frame) sync();
  else if (draw && !document.hidden) {
    const moving = !preference.matches && !document.body.classList.contains('reduced');
    draw(moving ? (performance.now()-start)/1000 : 0,moving,arrival,leaving ? performance.now()-leaveStart : null);
  }
}

const observer = new ResizeObserver(prepare);
const motionObserver = new MutationObserver(sync);
motionObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
preference.addEventListener('change',sync);
document.addEventListener('visibilitychange',sync);

/**
 * Vuelta al menú desde Ajustes o Créditos: la entrada a la inversa. `cover` es
 * captureCover(cover, true). Devuelve una promesa que se cumple al terminar.
 */
export function playPosterExit(cover) {
  if (!active || active.hidden || !draw || !cover) return Promise.resolve();
  endArrival();
  arrival = cover;
  arrivalFresh = false;
  leaving = true;
  leaveStart = performance.now();
  active.querySelector('.panel').classList.add('poster-arriving');
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(tick);
  return new Promise((resolve) => { finishLeave = resolve; });
}

// `cover`: fotograma de la portada (captureCover) para animar la entrada; opcional.
export function showPanelPoster(screen, cover = null) {
  observer.disconnect();
  cancelAnimationFrame(frame);
  frame = 0;
  endArrival();
  active?.querySelector('.panel').style.removeProperty('--poster-drop');
  active = screen?.classList.contains('screen-with-poster') ? screen : null;
  if (active && cover) {
    arrival = cover;
    arrivalFresh = true;
    active.querySelector('.panel').classList.add('poster-arriving');
  }
  if (!active) {
    draw = null;
    canvas.remove();
    return;
  }
  active.prepend(canvas);
  prepare();
  observer.observe(active);
  observer.observe(active.querySelector('.panel'));
}
