import { paintActor } from './Cast.js';
import { paintRetro } from './Retro.js';
import { paintUsher } from './Usher.js';
import { canvas, box, path } from './NightArt.js';

export function pose(c,theme,index,monster,angle,phase,stride) {
  if(theme==='67' && monster) paintUsher(c,angle,phase,stride);
  else if(theme!=='67' || !paintRetro(c,index,angle,phase,stride))
    paintActor(c,theme,index,monster,angle,phase,stride);
}

const smooth=x=>{
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
};

// Las raíces se cierran desde los tobillos y se abren al romperse la sombra.
function roots(c,t,foot,edge) {
  const release=smooth((t-.58)/.19);
  if(t<.12 || release>=1)return;
  c.save();
  c.globalAlpha=1-release;
  c.translate(64,foot);
  for(const side of [-1,1]){
    c.save();
    c.scale(side,1);
    for(let i=0;i<4;i++){
      const reach=smooth((t-.12-i*.066-side*.019)/.25);
      if(!reach)continue;
      const h=reach*(27+i*16), x=27+release*28+6*Math.sin(i+t*19);
      const tip=x-reach*(i===3?19:35);
      const stem=[4,0,x+6,-h*.33,x+1,-h*.61,x+8,-h*.86,tip,-h];
      path(c,'#090815',[...stem,x-3,-h*.78,x-11,-h*.52,x-7,-h*.37,-8,0]);
      path(c,edge,stem,1.1);
      path(c,'#ffefcc',[tip,-h,tip+10,-h+1,tip+6,-h+3]);
    }
    c.restore();
  }
  c.restore();
}

// Proyecta la silueta desde los pies. La misma pose sirve para el mapa y el plano de captura.
export function changePose(theme,index,scale=1) {
  const size=128*scale;
  const human=canvas(size), beast=canvas(size), shade=canvas(size);
  human.scale(scale,scale);
  beast.scale(scale,scale);
  const odd=theme==='67';
  return (c,t,angle)=>{
    const twist=Math.sin(t*24)*Math.sin(Math.PI*smooth(t/.61));
    const rise=smooth(t/.57), emerge=smooth((t-.68)/.15), engulf=smooth((t-.39)/.14);
    const edge=odd?'#ff3bad':'#ff5028';
    const foot=odd?115:108;
    pose(beast,theme,index,true,angle,t*6,0);
    c.clearRect(0,0,128,128);
    if(emerge<1) {
      pose(human,theme,index,false,angle+twist*1.35,t*22,.82);
      const shrink=(odd ? .64 : .76)*(1-.23*rise);
      c.save();
      c.globalAlpha=1-engulf;
      c.translate(64,foot);
      c.rotate(twist*.36);
      c.scale(shrink,shrink);
      c.drawImage(human.canvas,-64,-108,128,128);
      c.restore();
      shade.clearRect(0,0,size,size);
      shade.drawImage(beast.canvas,0,0);
      shade.globalCompositeOperation='source-in';
      box(shade,'#080710',0,0,size,size);
      shade.globalCompositeOperation='source-over';
      c.save();
      c.translate(64,foot);
      c.scale(.44+rise*.56,.08+rise*.92);
      c.globalAlpha=1-emerge*emerge;
      c.globalCompositeOperation='destination-over';
      c.shadowColor=edge;
      c.shadowBlur=6*scale;
      c.drawImage(shade.canvas,-64,-foot,128,128);
      c.restore();
      roots(c,t,foot,edge);
      if(t>.5){
        const split=smooth((t-.5)/.18);
        c.save();
        c.globalAlpha=1-emerge;
        c.globalCompositeOperation='source-atop';
        c.beginPath();c.rect(0,0,128,split*110);c.clip();
        c.shadowBlur=4*scale;c.shadowColor=edge;
        for(const crack of [[62,6,67,31,60,48,69,57,62,70,66,95],[63,43,50,37,42,19],[68,57,76,51,89,55,98,43],[63,68,49,72,39,88]]){
          path(c,edge,crack,2+emerge*7);
          path(c,'#fff6da',crack,.85+emerge*4);
        }
        c.restore();
      }
    }
    c.globalAlpha=emerge;
    c.drawImage(beast.canvas,0,0,128,128);
    c.globalAlpha=1;
  };
}
