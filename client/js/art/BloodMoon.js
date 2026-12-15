import { beast } from './Capture.js';
import { usher } from './Capture67.js';
import { canvas, box, dot, path, seed, fade, glow } from './NightArt.js';
import { Sound } from '../audio/Sound.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=t=>t*t*(3-2*t);
const ink='#070810', bone='#ffebc5';

function treeline(odd){
  const c=canvas(1200,640),r=seed(391);
  for(let j=0;j<3;j++){
    const color=(odd?['#47204d','#251634',ink]:['#363831','#16201e',ink])[j];
    for(let x=-30;x<1260;x+=16+30*r()){
      const gap=clamp(1-Math.abs(x-600)/226);
      const y=275+100*j+r()*180-Math.abs(x-600)*.43+158*gap;
      const w=17+r()*46;
      path(c,color,[x,y,x+w*.52,y+140,x+w*.24,y+131,x+w,y+235,
        x+w*.44,y+211,x+w*1.6,650,x-w*1.6,650,x-w*.44,y+202,
        x-w,y+235,x-w*.21,y+120,x-w*.55,y+146]);
    }
  }
  for(let i=0;i<13000;i++)box(c,i%2?'#ffebcd17':'#08061a26',r()*1200,r()*640,2.4,1.8);
  return c.canvas;
}

// Tres cortes oblicuos rasgan el cartel desde arriba y se abren hasta el negro.
function slash(c,i,t,accent){
  const p=clamp((t-.58-i*.053)/.21);
  if(!p)return;
  const split=ease(clamp((t-.81)/.19));
  c.save();
  c.translate(504+i*242,-90);
  c.rotate(.45+.047*i);
  const tip=p*1160, w=6+26*p+870*split;
  path(c,accent,[-w-10,-500,w+14,-500,w+10,tip*.55,4,tip+24,-w-11,tip*.42]);
  path(c,bone,[w,-500,w+6,-500,w+5,tip*.54,4,tip]);
  path(c,ink,[-w,-500,w,-500,w,tip*.53,w*.37,tip*.71,w*.45,tip*.7,
    0,tip,-w*.46,tip*.64,-w*.36,tip*.62,-w,tip*.43]);
  c.restore();
}

export function bloodMoon(odd,delay,duration){
  const c=canvas(1200,640), el=c.canvas, trees=treeline(odd);
  const accent=odd?'#e1ff46':'#fb4a28', red=odd?'#ff165f':'#e52d1a';
  const sky=fade(c,0,0,0,500,odd?'#14092c':'#101b1a',odd?'#7b175c':'#832b22',ink);
  const shapes=new Map();
  function fill(color,d){
    if(!shapes.has(d))shapes.set(d,new Path2D(d));
    c.fillStyle=color;c.fill(shapes.get(d));
  }
  el.className='capture-art escape-art';
  el.setAttribute('role','img');
  el.setAttribute('aria-label','¡Los monstruos ganan!');
  el.style.opacity=0;
  document.getElementById('hud').append(el);
  const start=performance.now()+delay;
  let frame,last=-Infinity,sounded=false;
  function stop(){
    cancelAnimationFrame(frame);
    el.remove();
  }
  function draw(now){
    const t=(now-start)/(duration-delay);
    if(t>=1 || document.hidden)return stop();
    frame=requestAnimationFrame(draw);
    if(t<0 || now-last<24)return;
    last=now;
    el.style.opacity=clamp(t*9);
    box(c,sky,0,0,1200,640);
    const rise=ease(clamp(t/.52)),y=300-56*rise;
    glow(c,600,y,510,red);
    dot(c,bone,600,y,235);
    c.save();
    c.beginPath();c.arc(600,y,235,0,Math.PI*2);c.clip();
    const level=y+240-490*ease(clamp(t/.38));
    box(c,red,350,level,500,510);
    for(let i=0;i<32;i++)box(c,'#5d001824',365+(i*137)%400,level+i*15,50+(i*11)%180,2+i%4);
    c.restore();
    c.save();
    c.translate(600,384-102*rise);
    const scale=odd ? .72+.14*rise : .365+.095*rise;
    c.scale(scale,scale);
    c.translate(-600,odd?-307:-274);
    if(odd)usher(c,fill,520+t*650,rise*.52);
    else beast(c,fill,943+t*216);
    c.restore();
    c.drawImage(trees,0,0);
    for(let i=0;i<48;i++){
      const a=(i*.417+t*.83)%1;
      dot(c,i%3?accent:bone,(i*157)%1200+34*Math.sin(i+3*t),600-a*530,1.6,4,.48);
    }
    box(c,fade(c,0,375,0,640,'#07081000',ink),0,375,1200,265);
    c.save();
    c.translate(600,520+32*(1-rise));
    c.rotate(-.045);
    c.textAlign='center';c.font='1000 68px "Segoe UI",sans-serif';
    c.fillStyle=odd?'#b2186e':'#8c1917';
    c.fillText('¡LOS MONSTRUOS GANAN!',5,6,1040);
    c.fillStyle=odd?accent:bone;
    c.fillText('¡LOS MONSTRUOS GANAN!',0,0,1040);
    c.restore();
    if(t>.58 && t<.84 && !sounded){
      sounded=true;
      Sound.victoryClaws(odd);
    }
    for(let i=0;i<3;i++)slash(c,i,t,accent);
    c.globalAlpha=clamp((t-.89)/.1);
    box(c,ink,0,0,1200,640);
    c.globalAlpha=1;
  }
  frame=requestAnimationFrame(draw);
  return stop;
}
