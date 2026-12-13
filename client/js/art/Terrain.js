import { forestGround } from './Forest.js';
/**
 * Suelo continuo. Se mezclan los materiales con una máscara derivada de las
 * mismas celdas que en V8. El mapa y su índice de colisiones son de solo lectura.
 */
import { canvas, seed, turn, box, dot, path, fade, glow, leaf } from './NightArt.js';

const S=512, pad=2;
const materials=new Map();
function noise(c,r,base) {
  // Ruido periódico de cinco escalas. El borde se repite sin costura.
  const data=c.createImageData(S,S), values=new Float32Array(S*S);
  for(let n=4;n<=64;n*=2) {
    const grid=Float32Array.from({length:n*n},()=>r()-.5);
    const step=S/n,weight=41/Math.sqrt(n/4);
    for(let y=0;y<S;y++){
      const row=(y/step|0)*n, next=(row+n)%(n*n);
      let v=y%step/step; v*=v*(3-2*v);
      for(let x=0;x<S;x++){
        const a=x/step|0,b=(a+1)%n;
        let t=x%step/step;t*=t*(3-2*t);
        values[y*S+x]+=weight*((grid[row+a]*(1-t)+grid[row+b]*t)*(1-v)+(grid[next+a]*(1-t)+grid[next+b]*t)*v);
      }
    }
  }
  for(let i=0;i<values.length;i++) {
    const f=values[i]+(r()-.5)*12;
    data.data[i*4]=base[0]+f*.8;data.data[i*4+1]=base[1]+f;data.data[i*4+2]=base[2]+f;
    data.data[i*4+3]=255;
  }
  c.putImageData(data,0,0);
}

function tiles(c,r,aisle) {
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    const x=i*32,y=j*32;
    box(c,'#0216269c',x,y,32,32);
    const a=aisle?['#487789','#345765']:((i+j)%2?['#60777c','#40545e']:['#495c6a','#344657']);
    box(c,fade(c,x,y,x+14,y+32,...a),x+1,y+1,31,31,1);
    box(c,'#cdf4ec50',x+2,y+1,29,1);box(c,'#cfffff27',x+1,y+2,1,29);
    box(c,'#000f22'+(10+Math.floor(r()*37)).toString(16).padStart(2,'0'),x+1,y+1,31,31);
    if(r()<.1)path(c,'#0e20387a',[x+1,y+1,x+13,y+8,x+11,y+10,x+15,y+11,x+14,y+17,x+23,y+24],1.3);
    for(let k=0;k<8;k++)box(c,k%2?'#d9efef27':'#01142633',x+r()*30,y+r()*30,1+r()*1.5,.9);
  }
  // Rozaduras, reflejos del esmalte y suciedad en las juntas.
  for(let i=0;i<85;i++) {
    const x=r()*S,y=r()*S;
    path(c,i%2?'#bee2e124':'#0a1c3133',[x,y,x+r()*14,y-r()*6],.7);
  }
  for(let i=0;i<18;i++) glow(c,r()*410+51,r()*410+51,54,'#03112270');
}

function material(theme,road) {
  const name=theme+(road?'-p':'-s');
  if(materials.has(name))return materials.get(name);
  const c=canvas(S),r=seed((road?157:919)+theme.length*107);
  const village=theme==='village',school=theme==='school';
  if(school) tiles(c,r,road);
  else {
    noise(c,r,village?(road?[44,44,55]:[73,60,61]):(road?[121,90,64]:[36,80,68]));
    if(village && road) {
      for(let j=0;j<32;j++)for(let i=-1;i<22;i++){
        const x=i*24+(j%2)*12,y=j*16, b=r();
        const t=Math.floor(b*25);
        box(c,fade(c,x,y,x+5,y+15,'rgb('+(106+t)+','+(105+t)+','+(119+t)+')','#57566b','#414456'),x+.6,y+.8,22.7,14,2+r()*2);
        box(c,'#dfdfdf4d',x+3,y+1.6,15,1);
        if(b<.4)box(c,'#140c205a',x+1,y+1,22,14,3);
        if(b>.9)path(c,'#372731',[x+1,y+8,x+10,y+6,x+12,y+9,x+19,y+12],1);
      }
    }
    const grass=!village&&!road;
    for(let i=0;i<(grass?3800:1300);i++){
      const x=r()*S,y=r()*S;
      if(grass) {
        const d=r()*5+2;
        dot(c,'#091c2842',x,y,d*.67,1.3);
        for(let j=-1;j<2;j++)leaf(c,x+j*.8,y,-1.34+j*.54+r()*.5,d*r()+1.3,.5+d*.07,
          ['#112e3566','#417c4982','#62955680','#67b69b57'][Math.floor(r()*4)]);
      } else {
        const d=r()**3*3+.6;
        dot(c,'#150c254c',x,y+1,d*1.3,d*.7);
        dot(c,i%3?'#dfb68455':'#a7bebb66',x,y,d,d*.6);
      }
    }
    for(let i=0;i<(grass?140:70);i++){
      const x=r()*S,y=r()*S,a=r()*turn;
      leaf(c,x,y+1,a,6,2,'#0d162a95');
      leaf(c,x,y,a,6,2,i%4?'#a8783eaa':'#df983eab','#ffd17860');
    }
    if(village)for(let i=0;i<47;i++)glow(c,32+r()*448,32+r()*448,18+r()*18,'#0b112a8a');
  }
  materials.set(name,c.canvas);
  return c.canvas;
}

function brush(theme) {
  const c=canvas(96),r=seed(417);
  if(theme==='forest'){
    dot(c,'#fff',48,48,29);
    for(let i=0;i<26;i++){
      const a=r()*turn;
      dot(c,'#fff',48+27*Math.cos(a),48+27*Math.sin(a),2+r()*4);
    }
  } else if(theme==='school')box(c,'#fff',32,32,32,32);
  else {
    const g=c.createRadialGradient(48,48,9,48,48,41);
    g.addColorStop(0,'#fff');g.addColorStop(.4,'#ffffffcd');g.addColorStop(1,'#ffffff00');
    box(c,g,0,0,96,96);
    for(let i=0;i<210;i++){
      const a=r()*turn,d=20+r()*20;
      dot(c,'#ffffff5d',48+d*Math.cos(a),48+d*Math.sin(a),.8+r()*2);
    }
  }
  return c.canvas;
}
function pool(c,x,y,rx,ry,r,warm) {
  c.save(); c.translate(x,y);
  c.beginPath();
  for(let i=0;i<34;i++){
    const a=turn*i/34,d=.65+r()*.34;
    c.lineTo(Math.cos(a)*rx*d,Math.sin(a)*ry*d);
  }
  c.closePath();
  c.strokeStyle='#7ed6d549';c.lineWidth=1.5;c.stroke();c.clip();
  box(c,fade(c,0,-ry,0,ry,'#09233ca6',warm?'#ab654052':'#3882958a','#15304955'),-rx,-ry,rx*2,ry*2);
  for(let i=0;i<30;i++)box(c,warm?'#ffbf764d':'#ccf6ee57',(r()-.5)*rx*1.8,(r()-.5)*ry*1.7,r()*rx*.6,.45+r()*.65);
  c.restore();
}

// Proyectar las sombras en el terreno ahorra una pasada por fotograma.
function shadeGround(c,p,ink) {
  if(p.type==='tree') {
    const d=p.canopy*2;
    c.save();c.globalAlpha=p.dead?.42:.57;
    c.drawImage(ink,p.x-d*.48,p.y-d*.36,d*1.55,d*1.44);c.restore();
  } else if(p.w&&p.h){
    const wall=p.type==='swall'||p.type==='hwall', d=wall?16:6;
    if(wall){
      box(c,fade(c,0,p.y+p.h,0,p.y+p.h+d,'#010a20b8','#06132a00'),p.x,p.y+p.h,p.w,d);
      box(c,fade(c,p.x+p.w,0,p.x+p.w+d,0,'#00071a86','#06132a00'),p.x+p.w,p.y,d,p.h);
    }
    for(let i=1;i<=3;i++)box(c,'#06082033',p.x+i*d*.13,p.y+i*d*.21,p.w+i,p.h+i,2);
  } else if(p.r) c.drawImage(ink,p.x-p.r,p.y-p.r,p.r*2.7,p.r*2.8);
}

export function paintGround(scene,map) {
  const {width,height,theme,tile,cols}=map;
  const grove = theme === 'forest' && !scene.secret67;
  const sources = grove ? forestGround() : scene.game.registry.get('materials')?.[theme];
  const floor = sources?.[0] || material(theme,false);
  const road = sources?.[1] || material(theme,true);
  const stamp = brush(grove || theme !== 'forest' ? theme : 'classic');
  const cMask=canvas(S+pad*2),ink=canvas(128);glow(ink,64,64,64,'#010620ff');
  const chunks=[];
  const school=theme==='school',village=theme==='village';
  const rand=seed(81327);
  const cells=map.pathCells.map(cell=>({
    x:(cell%cols+.5)*tile+(school?0:Math.round(rand()*10-5)),
    y:((cell/cols|0)+.5)*tile+(school?0:Math.round(rand()*10-5))
  }));
  const marks=[];
  for(let i=0;i<width*height/(school?90000:43000);i++)
    marks.push({x:rand()*width,y:rand()*height,d:rand()*26+20,id:i+212});
  const aisle=school?new Set(map.pathCells):null;
  // Dos píxeles de sangrado para eliminar líneas entre bloques con zoom fraccionario.
  for(let Y=0;Y<height;Y+=S)for(let X=0;X<width;X+=S){
    const w=Math.min(S,width-X),h=Math.min(S,height-Y);
    const c=canvas(w+pad*2,h+pad*2);
    const visible=(x,y,d)=>x+d>=X-pad&&x-d<=X+w+pad&&y+d>=Y-pad&&y-d<=Y+h+pad;
    c.translate(pad-X,pad-Y);
    box(c,c.createPattern(floor,'repeat'),X-pad,Y-pad,w+4,h+4);
    cMask.clearRect(0,0,S+4,S+4);cMask.save();cMask.translate(pad-X,pad-Y);
    for(const a of cells)if(visible(a.x,a.y,48))cMask.drawImage(stamp,a.x-48,a.y-48);
    cMask.globalCompositeOperation='source-in';
    box(cMask,cMask.createPattern(road,'repeat'),X-pad,Y-pad,S+4,S+4);
    cMask.restore();
    if(grove){
      c.save();c.shadowColor='#081f2b';c.shadowBlur=3;c.shadowOffsetY=3;
      c.drawImage(cMask.canvas,X-pad,Y-pad);c.restore();
    } else c.drawImage(cMask.canvas,X-pad,Y-pad);
    if(school)for(const a of cells)if(visible(a.x,a.y,30)) {
      const col=Math.floor(a.x/tile),row=Math.floor(a.y/tile), id=row*cols+col;
      for(const d of [-1,1]){
        if(!aisle.has(id+d*cols))box(c,'#f1cc7870',a.x-13,a.y+d*12,26,2);
        if(!aisle.has(id+d))box(c,'#f1cc7870',a.x+d*12,a.y-13,2,26);
      }
    }
    for(const m of map.decor?.moss||[])if(visible(m.x,m.y,160))
      glow(c,m.x,m.y,62*m.s,school?'#15233470':village?'#140e24ae':'#9da74845');
    for(const m of marks)if(visible(m.x,m.y,200)){
      const r=seed(m.id*329761);
      if(m.id%4===0)pool(c,m.x,m.y,m.d,m.d*.53,r,village);
      else if(!school){
        glow(c,m.x,m.y,156,m.id%3?'#07133141':village?'#c16f3139':'#63cab941');
        for(let i=0;i<25;i++){
          const x=m.x+r()*62,y=m.y+r()*51;
          leaf(c,x,y,turn*r(),3+r()*8,r()*2.5,village?'#1a172888':'#9fa74583');
        }
      }
    }
    if(village)for(const p of map.pois)if(p.kind==='plaza'&&visible(p.x,p.y,240)){
      c.save();c.translate(p.x,p.y);
      for(const d of [112,120,168,173]){
        c.beginPath();c.arc(0,0,d,0,turn);c.lineWidth=d===120?6:1.75;c.strokeStyle='#e3b46b64';c.stroke();
      }
      for(let i=0;i<32;i++){
        c.rotate(turn/32);path(c,'#dbc49573',[0,126,5,142,0,160,-5,142]);
        path(c,'#28172d91',[0,126,5,142,0,155]);
      }
      c.restore();
    }
    for(const p of map.props){
      if(p.x+(p.w||0)+145<X||p.x-145>X+w||p.y+(p.h||0)+145<Y||p.y-145>Y+h)continue;
      shadeGround(c,p,ink.canvas);
    }
    for(const l of map.lights)if(visible(l.x,l.y,l.r)){
      const warm=l.kind==='fire'||l.kind==='lamp';
      glow(c,l.x,l.y,l.r*.79,warm?'#ff8b334f':l.kind==='exit'?'#38fc9c51':'#40c7ff2c');
      if(l.kind==='fluor'){
        c.save(); c.translate(l.x,l.y);c.transform(1,0,-.55,1,0,0);
        const b=fade(c,0,-83,0,92,'#c7ffff00','#9eefff24','#bcefff00');
        for(let i=-1;i<=1;i++)box(c,b,27*i-11,-83,22,175);
        c.restore();
      }
    }
    const key='landscape_'+X+'_'+Y;
    scene.textures.addCanvas(key,c.canvas);
    scene.add.image(X-pad,Y-pad,key).setOrigin(0,0).setDepth(0);
    chunks.push(key);
  }
  // Evitar que las texturas de una partida se acumulen en el gestor global.
  scene.events.once('shutdown',()=>{
    for(const key of chunks) if(scene.textures.exists(key))scene.textures.remove(key);
  });
}
