import { paintActor } from './Cast.js';
import { paintRetro } from './Retro.js';
import { paintUsher } from './Usher.js';
import { canvas, box, dot, path, seed, fade, glow, turn } from './NightArt.js';
import { Settings } from '../settings.js';
import { Sound } from '../audio/Sound.js';

const reduced=()=>Settings.get('reducedMotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=t=>Math.max(0,Math.min(1,t));
const width=900, height=356;
const ink='#100f19', paper='#f8eaca';

function portrait(p,theme,hunter) {
  const c=canvas(128);
  const i=Math.max(0,window.HuntedShared.C.COLORS.indexOf(p.color));
  if (theme==='67' && hunter) paintUsher(c,Math.PI/2,0,0);
  else if (theme!=='67' || !paintRetro(c,i,Math.PI/2,0,0)) {
    paintActor(c,['city','school','67'].includes(theme)?theme:'forest',i,hunter,Math.PI/2,0,0);
  }
  return c.canvas;
}

// Dos copias de la misma instantánea. El fuego abre una ventana a la segunda.
function print(st,theme,exposed) {
  const c=canvas(width,height), r=seed(st.seed || 67);
  const odd=theme==='67', accent=odd?'#dbff52':'#ffb25d';
  const red=odd?'#ff4e97':'#e65736';
  const night=odd?'#1a0d31':'#111d1d';
  const gap=Math.min(190,840/st.players.length);
  const hunter=st.players.find(p=>p.role==='monster');
  const focus=width/2+(st.players.indexOf(hunter)-(st.players.length-1)/2)*gap;
  box(c,paper,0,0,width,height);
  c.save();
  c.beginPath(); c.rect(13,13,874,278); c.clip();
  box(c,fade(c,0,0,0,284,odd?'#492070':'#35504e',odd?'#914987':'#9e926f',night),13,13,874,278);
  dot(c,exposed?red:paper,450,116,116);
  for(let i=0;i<75;i++) {
    const x=r()*900,y=34+r()*150;
    path(c,i<32?night+'9c':night,[x,y,x+13,y+54,x+9,y+52,x+26,y+110,x+17,y+102,x+41,260,x-44,260,x-18,y+97,x-26,y+104,x-10,y+50,x-15,y+54]);
  }
  box(c,night,0,212,width,84);
  if(exposed) {
    box(c,'#06070db3',0,0,width,height);
    glow(c,focus,145,186,red);
    for(let i=0;i<32;i++) {
      const a=i*turn/32;
      path(c,red+'80',[focus,145,focus+Math.cos(a)*153,145+Math.sin(a)*153,
        focus+Math.cos(a+.06)*105,145+Math.sin(a+.06)*105]);
    }
  }
  c.textAlign='center';
  st.players.forEach((p,i)=>{
    const x=width/2+(i-(st.players.length-1)/2)*gap;
    const beast=exposed && p===hunter;
    dot(c,'#04050bbd',x,230,gap*.41,10);
    const size=beast ? 222 : Math.min(179,gap*1.14);
    c.globalAlpha=exposed && !beast ? .58 : 1;
    c.drawImage(portrait(p,theme,beast),x-size/2,234-size*(beast && odd ? .91 : .85),size,size);
    c.globalAlpha=1;
    const name=beast ? p.monsterName || p.name : p.name;
    c.fillStyle=beast?accent:p.id===st.you?'#fff':paper;
    c.font='bold 23px "Segoe UI",sans-serif';
    c.fillText(name,x,268,gap-8);
    if(p.id===st.you) {
      box(c,p.color,x-30,276,60,3);
      c.fillStyle=p.color;
      c.font='900 20px sans-serif';
      c.fillText('TÚ',x,42);
    }
  });
  c.restore();
  for(let i=0;i<5300;i++) box(c,i%2?'#ffefc925':'#0a00182a',r()*width,r()*height,r()*2+.7,1.2);
  c.textAlign='center';
  c.fillStyle=ink;
  c.font='900 32px "Segoe UI",sans-serif';
  const title=exposed
    ? hunter.id===st.you ? 'ERES EL MONSTRUO' : 'MONSTRUO  /  '+(hunter.monsterName || hunter.name)
    : odd ? 'HUNTED 67   /   FOTO DE GRUPO' : 'HUNTED   /   FOTO DE GRUPO';
  c.fillText(title,450,333,832);
  return {image:c.canvas,focus};
}

function burn(c,photo,t,odd) {
  const x=photo.focus, y=149;
  const radius=t*(Math.hypot(Math.max(x,width-x),height-y)+66);
  c.save();
  c.beginPath(); c.rect(0,0,width,height); c.clip();
  const edge=new Path2D();
  for(let i=0;i<260;i++) {
    const a=turn*i/260;
    const d=radius+Math.min(1,radius/48)*(10*Math.sin(13*a+t*6)+6*Math.cos(21*a)+5*Math.sin(71*a+t*12)+4*Math.cos(117*a));
    edge.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
  }
  edge.closePath();
  c.save();
  c.clip(edge);
  c.drawImage(photo.image,0,0);
  c.restore();
  c.lineJoin='round';
  for(const [color,size] of [[ink,21],[odd?'#ff2691':'#c23b18',12],[odd?'#dbff52':'#ff991e',6],['#fff9ce',2]]) {
    c.strokeStyle=color; c.lineWidth=size; c.stroke(edge);
  }
  c.restore();
  for(let i=0;i<56;i++) {
    const age=(t*4+i*.317)%1, a=i*2.4;
    const d=radius-132*age;
    if(d<0) continue;
    dot(c,i%2?paper:odd?'#dbff52':'#ff883d',x+Math.cos(a)*d,y+Math.sin(a)*d-63*age,2*(1-age),4*(1-age),a);
  }
}

export function startPhoto(st,theme) {
  const hunter=st.players.find(p=>p.role==='monster');
  if(!hunter) return;
  const still=reduced();
  const after=print(st,theme,true);
  const before=still ? null : print(st,theme,false);
  const c=canvas(width+80,height+80), el=c.canvas;
  el.className='round-photo';
  el.setAttribute('role','img');
  el.setAttribute('aria-label',hunter.id===st.you?'Eres el monstruo':'El monstruo es '+(hunter.monsterName||hunter.name));
  document.getElementById('hud').append(el);
  const start=performance.now();
  let frame, last=-Infinity;
  function stop() {
    cancelAnimationFrame(frame);
    el.remove();
  }
  function draw(now) {
    const ms=now-start;
    if(ms>2650 || document.hidden) return stop();
    if(now-last>=30) {
      last=now;
      const t=still ? 1 : clamp((ms-560)/840);
      const enter=still ? 1 : 1-(1-clamp(ms/290))**3;
      c.clearRect(0,0,el.width,el.height);
      c.save();
      c.translate(490,218);
      c.rotate(still?0:-.055+.094*t);
      c.scale(.8+.2*enter,.8+.2*enter);
      c.translate(-450,-178);
      c.drawImage(t===1?after.image:before.image,0,0);
      if(t>0 && t<1) burn(c,after,t,theme==='67');
      if(!still && ms<270) box(c,'rgba(255,249,217,'+(1-ms/270)+')',0,0,width,height);
      c.restore();
      el.style.opacity=clamp((2650-ms)/320);
    }
    frame=requestAnimationFrame(draw);
  }
  draw(start);
  return stop;
}

export function lastStanding(odd) {
  const el=document.createElement('div');
  el.className='last-standing'+(odd?' retro':'')+(reduced()?' still':'');
  el.setAttribute('role','alert');
  const title=document.createElement('strong');
  title.textContent='SOLO QUEDAS TÚ';
  el.append(title);
  document.getElementById('hud').append(el);
  const release=Sound.lastStanding();
  const timer=setTimeout(stop,2250);
  function stop() {
    clearTimeout(timer);
    el.remove();
    release?.();
  }
  return stop;
}
