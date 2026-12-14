import { paintActor } from './Cast.js';
import { paintRetro } from './Retro.js';
import { paintUsher } from './Usher.js';
import { Settings } from '../settings.js';

const ink = '#111817', gold = '#ffcb68', cream = '#fff0ca';
const ranks = [500,324,676];
const heights = [150,117,88];
const seats = [114,886,210,790,50];
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = x => Math.min(1,Math.max(0,x));
const rise = x => clamp(x)**2 * (3 - 2*clamp(x));

function path(c,points) {
  c.beginPath();
  for (const [x,y] of points) c.lineTo(x,y);
}

function fill(c,color,...points) {
  path(c,points);
  c.fillStyle=color;
  c.fill();
}

function line(c,color,width,...points) {
  path(c,points);
  c.lineWidth=width;
  c.strokeStyle=color;
  c.stroke();
}

function disk(c,color,x,y,r) {
  c.fillStyle=color;
  c.beginPath();
  c.arc(x,y,r,0,Math.PI*2);
  c.fill();
}

function stageArt() {
  const stage=document.createElement('canvas');
  stage.width=1000;
  stage.height=410;
  const c=stage.getContext('2d');
  const sky=c.createLinearGradient(0,0,0,410);
  sky.addColorStop(0,'#394940');
  sky.addColorStop(1,'#172720');
  c.fillStyle=sky;
  c.fillRect(0,0,1000,410);
  disk(c,'#b84935',500,103,206);
  disk(c,'#d26043',501,93,193);
  let seed=444;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for (const [layer,color] of ['#304339','#23322b','#17241f'].entries()) {
    for (let x=-40;x<1040;x+=16+random()*42) {
      const base=350+layer*26, h=60+random()*160+Math.abs(x-500)*.23, w=h*.16;
      fill(c,color,[x,base-h],[x-w*.72,base-h*.46],[x-w*.37,base-h*.51],
        [x-w,base-h*.18],[x-w*.48,base-h*.27],[x-w*1.25,base+8],[x+w*1.24,base+8],
        [x+w*.48,base-h*.27],[x+w,base-h*.18],[x+w*.37,base-h*.51],[x+w*.72,base-h*.46]);
    }
  }
  fill(c,'#15201a',[0,355],[276,342],[505,358],[765,341],[1000,361],[1000,410],[0,410]);
  for (let i=0;i<12000;i++) {
    c.fillStyle=i%2?'#f5d39923':'#07140c3e';
    c.fillRect(random()*1000,random()*410,1+random()*2,1+random()*2);
  }
  return stage;
}

function trophy(c,y,metal=gold,shine=cream) {
  for (const s of [-1,1]) {
    const handle=[[s*19,y-22],[s*35,y-24],[s*36,y-14],[s*30,y-6],[s*18,y-5]];
    line(c,ink,7,...handle);
    line(c,metal,3,...handle);
  }
  fill(c,ink,[-26,y-28],[26,y-28],[22,y-9],[8,y+5],[6,y+15],[19,y+18],[19,y+24],
    [-19,y+24],[-19,y+18],[-6,y+15],[-8,y+5],[-22,y-9]);
  fill(c,metal,[-22,y-25],[22,y-25],[18,y-10],[5,y+3],[3,y+17],[15,y+20],[-15,y+20],[-3,y+17],[-5,y+3],[-18,y-10]);
  fill(c,shine,[-17,y-22],[-7,y-22],[-6,y-2],[-13,y-12]);
}

function sideCup(c,pose,monster,odd,skin,sleeve) {
  // De frente, la izquierda del personaje queda a la derecha del lienzo.
  const silver=pose===1, side=silver ? 1 : -1;
  const [elbowX,elbowY,x,y]=monster ? (odd ? [26,16,39,7] : [30,27,42,18]) : [23,18,40,13];
  const arm=[[side*18,monster && odd ? -16 : 0],[side*elbowX,elbowY],[side*x,y]];
  c.lineJoin='round';
  c.lineCap='round';
  line(c,ink,12,...arm);
  line(c,sleeve,7,...arm);
  c.save();
  c.translate(side*x,y);
  const scale=silver ? .56 : .49;
  c.scale(scale,scale);
  if (silver) trophy(c,-10,'#c6d9e8','#ffffff');
  else trophy(c,-10,'#cf8047','#ffd39c');
  c.restore();
  disk(c,ink,side*x,y,6);
  disk(c,skin,side*x,y,4.3);
}

function actor(p,scene,pose) {
  const sprite=document.createElement('canvas');
  sprite.width=sprite.height=128;
  const c=sprite.getContext('2d');
  const index=Math.max(0,window.HuntedShared.C.COLORS.indexOf(p.color));
  const monster=p.role==='monster' && (scene.lastSurvivorId == null || p.id !== scene.lastSurvivorId);
  const odd=scene.mode==='67';
  const usesArms=pose==='trophy' || pose==='clap';
  const retro=odd && !monster && paintRetro(c,index,Math.PI/2,0,0);
  const hiddenArms=usesArms ? true : pose===1 ? 1 : -1;
  if (odd && monster) paintUsher(c,Math.PI/2,0,0,null,hiddenArms);
  else if (!retro) {
    const theme=odd ? '67' : scene.mapType==='school'?'school':'forest';
    paintActor(c,theme,index,monster,Math.PI/2,0,0,false,null,hiddenArms);
  }
  const shoulder=odd&&monster ? -16 : 0;
  const sleeve=monster ? (odd ? '#4d4268' : '#654756') : p.color || '#49574c';
  const skin=monster ? '#cabcab' : '#db9a74';
  return (ctx,x,bottom,scale,time,still) => {
    ctx.save();
    const bob=still ? 0 : Math.sin(time*4+x)*1.3;
    ctx.translate(x,bottom);
    ctx.scale(scale,scale);
    // Los cabezones ya incluyen brazos en el PNG. La copa descansa en el
    // escalón, independiente del balanceo del personaje.
    if (retro) {
      ctx.drawImage(sprite,-64,-108+bob);
      if (pose!=='clap') {
        const size=pose==='trophy' ? .61 : pose===1 ? .5 : .44;
        ctx.translate(pose===2 ? -46 : 46,-24*size);
        ctx.scale(size,size);
        if (pose==='trophy') trophy(ctx,0);
        else if (pose===1) trophy(ctx,0,'#c6d9e8','#ffffff');
        else trophy(ctx,0,'#cf8047','#ffd39c');
      }
      ctx.restore();
      return;
    }
    ctx.translate(0,-(odd&&monster?115:108)+64+bob);
    ctx.drawImage(sprite,-64,-64);
    if (usesArms) {
      const lifting=pose==='trophy';
      const lift=lifting ? rise((time-.54)/.84) : 0;
      const cupY=-41-25*lift-(odd&&monster?8:0);
      const clap=still ? .15 : (.5+.5*Math.cos(time*12+x))**2;
      const grip=lifting ? 34 : 5+clap*15;
      const handY=lifting ? cupY-12 : shoulder+5;
      const elbowX=lifting ? 39 : 22+5*clap;
      const elbowY=shoulder+(lifting ? -14-31*lift : 15-3*clap);
      if (!lifting) {
        // Evita que la unión en punta se alargue al doblar el codo.
        ctx.lineJoin='round';
        ctx.lineCap='round';
      }
      for (const side of [-1,1]) {
        const points=[[side*16,shoulder],[side*elbowX,elbowY],[side*grip,handY]];
        line(ctx,ink,13,...points);
        line(ctx,sleeve,7,...points);
      }
      if (lifting) trophy(ctx,cupY);
      for (const side of [-1,1]) {
        disk(ctx,ink,side*grip,handY,6);
        disk(ctx,skin,side*grip,handY,4.4);
      }
    } else sideCup(ctx,pose,monster,odd,skin,sleeve);
    ctx.restore();
  };
}

export function playPodium(canvas,summary,winners) {
  const stage=stageArt(), c=canvas.getContext('2d');
  const leaders=winners.map((p,i)=>actor(p,summary,i===0?'trophy':i));
  const labels=winners.map(p=>{
    const name=p.name || '';
    c.font='bold 23px "Segoe UI", sans-serif';
    const width=c.measureText(name).width;
    const size=Math.max(16,Math.floor(23* Math.min(1,146/Math.max(1,width))));
    return { name, size };
  });
  const crowd=summary.players.filter(p=>!winners.includes(p)).map(p=>actor(p,summary,'clap'));
  let frame=0, start=performance.now(), previous=-Infinity;
  function draw(time,still) {
    c.drawImage(stage,0,0);
    for (let i=0;i<leaders.length;i++) {
      const top=357-heights[i]*rise((time-i*.065)/.70);
      const x=ranks[i], left=x-70, right=x+70;
      fill(c,'#725444',[left,top],[right,top],[right+12,top+14],[left-12,top+14]);
      fill(c,'#252d26',[left-12,top+14],[right+12,top+14],[right+12,370],[left-12,370]);
      line(c,i===0?gold:'#a39071',3,[left-10,top+15],[right+10,top+15]);
      c.fillStyle=i===0?gold:cream;
      c.textAlign='center';
      c.font='900 29px sans-serif';
      if (370-top>43) c.fillText(String(i+1),x,top+43);
      if (370-top>78) {
        const {name,size}=labels[i];
        c.font='bold '+size+'px "Segoe UI", sans-serif';
        c.fillStyle=cream;
        c.fillText(name,x,top+72,146);
      }
      leaders[i](c,x,top+6,i===0?1.32:1.24,time,still);
    }
    crowd.forEach((drawActor,i)=>drawActor(c,seats[i],366,.87,time,still));
    if (!still && time>.85 && time<3.2) {
      const progress=(time-.85)/2.35;
      for (let i=0;i<40;i++) {
        const x=500+Math.sin(i*3.71)*(98+progress*370);
        const y=82+(i*29%113)-72*progress+260*progress**2;
        c.globalAlpha=1-progress;
        c.fillStyle=[gold,cream,'#d55a42','#83a483'][i%4];
        c.fillRect(x,y,3+i%5,3);
      }
      c.globalAlpha=1;
    }
  }
  function tick(now) {
    if (!canvas.isConnected || canvas.closest('[hidden]')) return;
    const time=(now-start)/1000;
    if (Settings.get('reducedMotion') || preference.matches) {
      draw(9,true);
      return;
    }
    if (!document.hidden && now-previous>=32) {
      draw(time,false);
      previous=now;
    }
    frame=requestAnimationFrame(tick);
  }
  tick(start);
  return () => cancelAnimationFrame(frame);
}
