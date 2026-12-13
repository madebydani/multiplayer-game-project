// Ilustración cenital del bosque. Texturas propias para no sustituir las que
// comparten el pueblo y el instituto. Toda la geometría procede de mapgen.
import { canvas, seed, turn, box, dot, path } from './NightArt.js';

const ink = '#0a1725';
const palette = [
  ['#102833','#16413e','#206258','#36816b','#68a77d'],
  ['#122d36','#194540','#356746','#558546','#93ad59'],
  ['#10243a','#17354b','#225365','#347282','#65a098'],
  ['#301d34','#633044','#ac4936','#d76a36','#ffac50']
];

function polygon(c, color, points, edge=0) {
  path(c,color,points);
  if(edge) {c.strokeStyle=ink;c.lineWidth=edge;c.stroke();}
}

// Una misma rama se dibuja en tres planos de tinta y luz.
function spray(c,x,y,rx,ry,r,p,level) {
  c.save(); c.translate(x,y); c.scale(rx,ry);
  const a=[];
  for(let k=0;k<11;k++) {
    const t=turn*k/11, d=.82+r()*.21;
    a.push([Math.cos(t)*d,Math.sin(t)*d]);
  }
  for(const [color,off,scale] of [[p[0],.09,1.08],[p[level],0,1],[p[level+1],-.18,.83]]){
    c.beginPath();c.moveTo(a[0][0]*scale,a[0][1]*scale+off);
    for(let k=0;k<a.length;k++){
      const [u,v]=a[k], [w,h]=a[(k+1)%a.length];
      c.quadraticCurveTo((u+w)*scale*.67,(v+h)*scale*.67+off,w*scale,h*scale+off);
    }
    c.fillStyle=color;c.fill();
  }
  for(let k=0;k<5;k++) {
    const u=r()*1.25-.68,v=r()*.75-.64;
    path(c,k<3?p[level+2]:p[level],[u-.19,v+.04,u-.04,v-.1,u+.17,v-.12,u+.03,v+.03]);
  }
  c.restore();
}

function leaves(c,r,i,bush) {
  const p=palette[i];
  c.translate(100,100);
  if(i===2 && !bush) {
    for(let j=0;j<4;j++) {
      const n=11-j*2;
      for(let k=0;k<n;k++){
        c.save();c.rotate(k*turn/n+j*.74);
        const d=(92-19*j)*(.84+.16*r());
        c.scale(d/90,d/90);
        polygon(c,p[1+Math.floor(j/2)],[0,-4,23,36,13,35,22,60,10,57,15,74,0,90,-17,69,-11,66,-23,48,-15,49,-22,27],3);
        path(c,p[2+Math.floor(j/2)],[0,2,2,84,-10,66,-5,68,-16,48,-9,50,-16,29]);
        path(c,p[4],[-14,42,-5,52,-10,49,-7,57]);
        path(c,p[3],[5,62,14,52,6,56]);
        c.restore();
      }
    }
    return;
  }
  dot(c,ink,0,0,78,77);
  for(let k=0;k<10;k++){
    const a=turn*k/10, d=48+r()*11;
    spray(c,d*Math.cos(a),d*Math.sin(a),25+r()*10,24+r()*10,r,p,1);
  }
  for(let k=0;k<5;k++){
    const a=turn*k/5+.4;
    spray(c,33*Math.cos(a)-6,31*Math.sin(a)-7,24+r()*14,23+r()*12,r,p,2);
  }
  spray(c,-11,-17,30,27,r,p,2);
  if(!bush)for(let k=0;k<30;k++){
    const a=turn*r(),d=18+62*r();
    const x=Math.cos(a)*d,y=Math.sin(a)*d;
    const sign=x<0?-1:1;
    path(c,k%3?p[1]:p[4],[x,y,x+sign*7,y-7,x+sign*15,y-8,x+sign*9,y-1]);
  }
  if(bush)for(let k=0;k<6;k++){
    const x=r()*115-55,y=r()*88-47;
    dot(c,ink,x,y,7);dot(c,i===2?'#91dee1':'#f4715f',x,y-1,5);
    dot(c,'#fff6b8',x-2,y-3,1.8);
  }
}

function roof(c,r,v) {
  const tiles = v%2 ? ['#2d2736','#743742','#a84b3c','#c25c42','#ee9562'] :
    ['#132233','#22374c','#354f69','#44647a','#77a3b0'];
  box(c,ink,0,0,400,300,9);
  for(let side of [0,1]) {
    c.save(); if(side){ c.translate(0,300);c.scale(1,-1); }
    c.beginPath();c.rect(8,8,384,145);c.clip();
    box(c,tiles[0],8,8,384,145);
    for(let row=0;row<7;row++)for(let j=-1;j<11;j++) {
      const x=j*40+(row%2)*20,y=10+row*23+r()*4;
      const col=side?1:2;
      polygon(c,tiles[col+(r()>.6?1:0)],[x,y+32,x+1,y+4,x+7,y,x+37,y+1,x+40,y+6,x+40,y+32],3);
      path(c,tiles[col+2],[x+5,y+7,x+8,y+3,x+36,y+4,x+19,y+6],2);
      if(r()<.22)path(c,tiles[0],[x+18,y+1,x+21,y+12,x+24,y+9,x+27,y+17],2);
    }
    c.restore();
  }
  for(const x of [6,394]) {
    path(c,ink,[x,6,x,294],12);path(c,'#704339',[x,7,x,293],6);
  }
  for(let j=0;j<10;j++) {
    box(c,ink,j*39+4,138,43,24,4);box(c,tiles[2],j*39+6,141,39,16,3);
    box(c,tiles[4],j*39+8,142,36,4,2);
  }
  box(c,ink,295,54,51,59,5);box(c,'#955243',299,59,43,48);
  box(c,'#da8561',295,49,51,40,4);box(c,ink,302,55,37,26,4);
  box(c,'#f3bf80',297,49,46,5,2);
  for(let j=0;j<18;j++) {
    const x=22+r()*62,y=20+r()*50;
    dot(c,j%2?'#517045':'#72904e',x,y,7,3,r()*turn);
  }
}

function stone(c,v) {
  const p=[['#283441','#465368','#71859a','#a7b5b9'],['#27383f','#425562','#667d80','#9caea3'],['#262640','#464160','#726992','#a697af']][v];
  polygon(c,p[0],[6,55,25,24,69,8,108,28,122,77,92,111,40,119,10,94],7);
  path(c,p[1],[10,56,28,25,96,23,109,66,79,99,36,105]);
  path(c,p[2],[10,55,26,27,69,10,102,28,86,60,43,75]);
  path(c,p[3],[13,53,28,29,69,12,84,21,49,26,30,44]);
  path(c,p[0],[44,76,51,54,71,48,57,56,55,83]);
  path(c,p[0],[89,60,109,66,99,70,83,67]);
}

function log(c,hollow) {
  box(c,ink,0,0,160,60,21);box(c,'#5e3830',4,4,152,52,19);
  box(c,'#90563a',9,5,138,31,12);
  for(let j=0;j<4;j++)path(c,j?'#472b2a':'#d18b53',[20,9+j*11,67+j*11,10+j*11,108,8+j*11],3);
  dot(c,ink,139,30,21,29);dot(c,'#e1a15e',139,30,16,24);
  dot(c,hollow?ink:'#834530',139,31,12,18);
  if(!hollow)dot(c,'#c58148',139,31,8,13);
  path(c,'#62874b',[18,8,27,1,69,1,54,9,47,6,29,16]);
}

function field(road) {
  const c=canvas(512), r=seed(road?127:827);
  box(c,road?'#88604a':'#204841',0,0,512,512);
  for(let k=0;k<450;k++){
    const x=r()*512,y=r()*512;
    const color=road?(k%2?'#603b3455':'#d79e6440'):(k%2?'#14323880':'#48775355');
    const w=4+r()*(road?15:22);
    for(const dx of [0,x<40?512:-512])for(const dy of [0,y<40?512:-512]){
      const u=x+dx, v=y+dy;
      path(c,color,[u-w,v,u-w*.5,v-w*.3,u+w*.7,v-w*.43,u+w,v-w*.1,u+w*.35,v+w*.2,u-w*.68,v+w*.3]);
    }
  }
  for(let k=0;k<510;k++){
    const x=8+r()*496,y=9+r()*495;
    if(road){
      dot(c,'#533634a0',x,y,1+r()*4,1.7);
      if(k%3===0)dot(c,'#dfac74',x-1,y-1,3,1.2);
    }else{
      const a=k%4?'#173734':'#558651';
      path(c,a,[x-4,y,x-7,y-5,x-2,y-2,x,y-8,x+1,y-2,x+6,y-4,x+3,y]);
      if(k%11===0)dot(c,'#b4954d',x+2,y,4,1.6,-.6);
    }
  }
  return c.canvas;
}

let ground;
export function forestGround() {
  return ground ||= [field(false),field(true)];
}

export function prepareForest(scene) {
  const textures=scene.textures;
  if(textures.exists('grove_canopy0'))return;
  function add(name,w,h,draw,shadow=false) {
    const c=canvas(w,h);
    c.lineJoin=c.lineCap='round';
    draw(c);
    textures.addCanvas('grove_'+name,c.canvas);
    if(shadow) {
      const s=canvas(w,h);
      s.drawImage(c.canvas,0,0);
      s.globalCompositeOperation='source-in';box(s,'#03091a',0,0,w,h);
      textures.addCanvas('cast_grove_'+name,s.canvas);
    }
  }
  for(let i=0;i<4;i++){
    add('canopy'+i,200,200,c=>leaves(c,seed(102+i),i,false),true);
    if(i<3) {
      add('bush'+i,200,200,c=>leaves(c,seed(394+i),i,true),true);
      add('rock'+i,128,128,c=>stone(c,i),true);
      add('cabin'+i,400,300,c=>roof(c,seed(100+i),i));
    }
    if(i<2)add('houseroof'+i,400,300,c=>roof(c,seed(210+i),i));
  }
  for(const name of ['log','hollowlog'])add(name,160,60,c=>log(c,name==='hollowlog'),true);
  add('trunk',80,80,c=>{
    dot(c,ink,40,40,39);dot(c,'#634035',40,40,34);dot(c,'#aa7247',39,38,28);
    dot(c,'#684034',40,40,21);dot(c,'#be8854',39,39,16);
  });
  add('crate',80,80,c=>{
    box(c,ink,0,0,80,80,5); box(c,'#804732',4,4,72,72);
    for(let i=0;i<4;i++)box(c,'#492831',i*16+15,6,3,68);
    for(const pts of [[6,6,74,74],[74,6,6,74]]) {
      path(c,ink,pts,14);path(c,'#c3864e',pts,9);
    }
    for(const x of [7,73]) for(const y of [7,73])dot(c,ink,x,y,3);
  },true);
  add('barrel',76,76,c=>{
    dot(c,ink,38,38,38);dot(c,'#677281',38,38,34);dot(c,ink,38,38,29);
    dot(c,'#a56539',38,38,26);
    for(const x of [-15,0,15]){
      const d=Math.sqrt(26*26-x*x);
      path(c,'#59352d',[38+x,38-d,38+x,38+d],3);
    }
    dot(c,'#392831',46,28,5);
  },true);
  add('tent',140,100,c=>{
    polygon(c,'#32453c',[4,18,23,3,114,3,136,18,136,91,5,91],6);
    path(c,'#819144',[6,20,23,6,114,6,134,20,110,66,33,64]);
    path(c,'#4e652e',[6,20,31,66,5,90]);
    path(c,ink,[46,90,70,42,94,90]);
    path(c,'#c9ac57',[8,19,131,19],5);
    path(c,'#b7b65d',[11,23,32,61,44,58],4);
  },true);
  add('floor',128,128,c=>{
    box(c,'#37272c',0,0,128,128);
    for(let j=0;j<8;j++){
      box(c,j%3?'#87523c':'#764537',0,j*16,128,14);
      box(c,'#b67750',0,j*16,128,2);
      box(c,'#352733',j%2?40:102,j*16,3,16);
    }
  });
  add('logwall',64,16,c=>{
    box(c,ink,0,0,64,16);box(c,'#674237',1,2,62,11,3);box(c,'#ae7350',2,3,60,3);
  });
}
