import { canvas, box, dot, path, seed, fade } from '../art/NightArt.js';

const soot='#342219', rust='#983e28', gold='#dfb575', bone='#ffdfa3';

function star(c,x,y,r,color){
  path(c,color,[x,y-r,x+r*.16,y-r*.16,x+r*.72,y,x+r*.16,y+r*.16,x,y+r,x-r*.16,y+r*.16,x-r*.72,y,x-r*.16,y-r*.16]);
}

function mask(c,cover){
  const pale=cover?bone:'#eed5a0', dark=cover?'#130f12':soot;
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    const antler=[18,-18,55,-41,73,-73,68,-113,82,-93,98,-129,93,-84,76,-57,113,-79,130,-117,128,-88,154,-98,126,-64,90,-46,112,-44,152,-58,121,-32,69,-32,26,-4];
    path(c,dark,antler);
    if(cover)path(c,gold,[...antler,18,-18],1.8);
    path(c,dark,[0,-46,35,-39,62,-4,52,36,113,80,74,70,94,105,24,89,0,118]);
    path(c,pale,[0,-26,39,-14,31,17,17,29,6,66,-.5,65]);
    path(c,'#986d46',[0,-26,40,-14,30,17,34,-11,0,-22]);
    path(c,dark,[8,5,32,-7,22,12,12,15]);
    path(c,'#e94d28',[13,7,26,1,18,10]);
    path(c,dark,[3,35,8,55,3,53]);
    for(let i=0;i<6;i++)path(c,cover?gold:'#b7804d',[44+i*4,41+i*5,31+i*5,62+i*4],1);
    c.restore();
  }
}

function forest(c){
  const r=seed(356);
  for(let i=0;i<36;i++){
    const x=r()*280-140,y=25+r()*77-Math.abs(x)*.63;
    path(c,soot,[x,y,x+8,y+42,x+4,y+38,x+15,y+76,x+9,y+70,x+23,129,x-22,129,x-9,y+70,x-15,y+75,x-4,y+38,x-8,y+42]);
  }
}
function village(c){
  forest(c);
  const house=(x,y,k)=>{
    c.save();c.translate(x,y);c.scale(k,k);
    path(c,soot,[-48,35,-48,-8,-16,-45,35,-42,58,-6,50,-6,50,35]);
    path(c,'#b67e50',[-43,28,-43,-4,-16,-35,7,-4,7,28]);
    path(c,bone,[11,-4,43,-5,43,26,11,26]);
    for(let i=0;i<8;i++)path(c,soot,[10,i*4,45,i*4-1],1);
    box(c,soot,-27,4,15,27);box(c,soot,19,3,14,16);
    box(c,gold,22,6,8,10);box(c,soot,25,6,2,10);
    for(let i=0;i<6;i++)path(c,'#986242',[-11+i*8,-39,8+i*8,-10],1);
    c.restore();
  };
  // Suelo: sin él, las casas «flotaban» sobre las copas y los huecos entre los pinos.
  // Una loma al fondo (donde se apoyan las dos casas pequeñas) y otra delante para la grande.
  path(c,soot,[-140,58.5,-59,54.6,50,49.4,140,45,140,140,-140,140]);
  house(-59,28,.76);house(50,27,.64);
  path(c,soot,[-140,101,-70,94,-30,89.5,8,91,50,89.5,100,96,140,104,140,140,-140,140]);
  house(8,56,1);
  path(c,gold,[-12,84,-20,97,5,107,-21,128,19,128,19,107,-10,95,-8,84]);
}

function hood(c){
  path(c,soot,[-107,92,-76,39,-42,16,-53,-22,-28,-83,9,-108,47,-64,58,-9,43,16,85,44,106,108,26,131,-47,123]);
  path(c,'#795039',[-48,-21,-25,-78,9,-102,-4,-68,34,-39,5,-46,-26,-31,-42,3]);
  path(c,'#160f13',[-33,-18,4,-42,39,-20,25,15,-9,24,-29,7]);
  path(c,'#d9aa75',[-18,-9,27,-17,35,3,26,5,17,20,1,16]);
  path(c,soot,[-14,-8,21,-12,9,-4,1,-1]);
  path(c,bone,[5,-7,14,-9,11,-6]);
  for(let i=0;i<11;i++)path(c,'#a16c46',[-45+i*3,45,-89+i*5,98],1.2);
}
function scarf(c){
  path(c,'#821f1b',[-56,6,-14,23,48,5,47,26,23,37,43,56,112,41,155,60,106,57,51,81,3,62,-8,41,-47,25]);
  path(c,'#df5332',[-54,9,-14,26,46,9,29,20,-13,32]);
  path(c,'#bb4125',[16,38,47,62,107,45,68,64,46,68]);
}

function stone(c){
  for(let i=0;i<9;i++){
    const x=(i-4)*29,y=50+Math.sin(i*1.6)*17;
    path(c,soot,[x-17,y+14,x-13,y-17,x+5,y-25,x+14,y+16]);
    path(c,gold,[x-6,y-8,x+4,y,x-5,y+5,x-6,y-8],1.5);
  }
  path(c,soot,[-28,67,-42,-71,-25,-93,-4,-85,24,-104,40,-73,25,68]);
  path(c,'#734832',[-28,57,-36,-69,-25,-83,-16,-51,-20,49]);
  path(c,gold,[-26,-65,0,-39,28,-70,18,-36,0,-22,-15,-33,-26,-65],4);
  path(c,gold,[0,-32,0,45,-9,27,9,10,-8,-5,8,-17],3);
  for(const s of [-1,1])for(let i=0;i<4;i++)path(c,soot,[s*8,40,s*(16+i*7),65,s*(80-i*16),76,s*(99-i*24),109,s*(65-i*15),85,s*9,79]);
}
function chains(c){
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    for(let i=0;i<8;i++){
      c.save();c.translate(113-i*12,-80+i*20);c.rotate(.54);
      c.strokeStyle=soot;c.lineWidth=6;c.beginPath();c.ellipse(0,0,i%2?7:4,15,0,0,Math.PI*2);c.stroke();
      c.restore();
    }
    path(c,soot,[4,67,28,44,55,61,44,88,21,91,16,83,36,79,43,65,28,56,10,75]);
    c.restore();
  }
}
function bell(c){
  box(c,soot,-78,-99,156,15);
  for(let i=0;i<8;i++)path(c,gold,[-71+18*i,-98,-66+18*i,-85],1);
  dot(c,soot,0,-75,18);dot(c,gold,0,-76,8);
  dot(c,soot,0,53,14);
  path(c,soot,[-74,51,-72,35,-54,16,-41,-43,-21,-69,20,-69,43,-42,51,13,72,33,76,51]);
  path(c,'#b4743b',[-61,33,-45,15,-35,-42,-19,-61,18,-62,0,-40,-6,15,1,30]);
  path(c,bone,[-46,23,-25,-32,-12,-44,-27,17]);
  path(c,gold,[-67,42,66,42],4);
  for(let i=0;i<8;i++)path(c,gold,[-30+8*i,-36,-36+8*i,-15],1);
}
function plague(c){
  for(const [x,y,k] of [[-73,15,.47],[73,15,.47],[0,9,.76]]){
    c.save();c.translate(x,y);c.scale(k,k);mask(c,false);
    for(let i=-3;i<=3;i++)path(c,soot,[i*13,66,i*17,99,i*23,173,i*9,99]);
    c.restore();
  }
}
function ashes(c){
  const r=seed(857);
  for(let i=0;i<88;i++){
    const x=r()*210-105,y=r()*210-105;
    path(c,i%5?soot:'#975530',[x,y,x+r()*14,y-12,x+4,y+2]);
  }
}
const plates={
  mergo:c=>mask(c,false),aldea:village,guardian:c=>{hood(c);scarf(c);},
  totem:stone,cadena:c=>{c.save();c.scale(.48,.48);c.translate(0,-95);bell(c);c.restore();chains(c);},
  ceniza:ashes,regreso:c=>{mask(c,false);c.save();c.translate(0,54);scarf(c);c.restore();},
  contagio:plague,campana:bell
};

export function engraving(key,description,cover=false){
  if(!Object.hasOwn(plates,key)){
    const img=new Image();img.alt=description;img.src=key;return img;
  }
  const c=canvas(720,cover?1008:720),r=seed(837);
  c.canvas.setAttribute('role','img');c.canvas.setAttribute('aria-label',description);
  c.scale(2,2);
  if(cover){
    box(c,fade(c,0,0,360,480,'#552d20','#241b19','#361f19','#170f0e'),0,0,360,504);
    box(c,fade(c,0,0,31,0,'#1c1111','#794027','#231715','#553122'),0,0,31,504);
    for(const i of [25,31,456,462])box(c,gold,2,i,26,3);
    for(const n of [0,5]){
      c.strokeStyle=gold;c.lineWidth=n?1:2;c.strokeRect(38+n,14+n,307-n*2,476-n*2);
    }
    for(const x of [49,334])for(const y of [26,478])star(c,x,y,17,gold);
    c.textAlign='center';c.fillStyle=gold;
    c.font='bold 14px Georgia,serif';c.fillText('H  U  N  T  E  D',192,60);
    path(c,gold,[106,78,277,78],1);star(c,192,78,7,bone);
    c.font='bold 23px Georgia,serif';c.fillStyle=bone;c.fillText('HISTORIA DEL',192,379);
    c.font='bold 36px Georgia,serif';c.fillText('MONSTRUO',192,417);
    for(const x of [132,252])path(c,gold,[x-32,448,x+32,448],1);
    star(c,192,448,11,gold);
  }
  c.save();
  c.translate(cover?192:180,cover?228:180);
  c.scale(cover ? .87 : 1,cover ? .87 : 1);
  c.strokeStyle=cover?gold:soot;c.lineWidth=1.5;
  for(const a of [132,137]){c.beginPath();c.arc(0,0,a,0,Math.PI*2);c.stroke();}
  for(let i=0;i<72;i++){
    c.rotate(Math.PI/36);
    path(c,cover?gold:soot,[0,141,0,i%6?145:152],1);
  }
  c.save();c.beginPath();c.arc(0,0,130,0,Math.PI*2);c.clip();
  if(key!=='ceniza')dot(c,cover?'#c7492d':rust,0,-10,key==='aldea'?90:102);
  for(let i=0;i<115;i++){
    const x=r()*260-130,y=r()*250-125;
    box(c,'#180f1338',x,y,r()*57,1);
    if(i%11===0)star(c,x,y,4,cover?bone:soot);
  }
  c.restore();
  if(['aldea','contagio','cadena'].includes(key)){c.beginPath();c.arc(0,0,130,0,Math.PI*2);c.clip();}
  plates[key](c);
  c.restore();
  if(cover) for(let i=0;i<19000;i++)box(c,i%2?'#ffcd8420':'#07050430',r()*360,r()*504,1+r()*1.5,r()*1.3);
  return c.canvas;
}

export function parchment(){
  const c=canvas(500,700),r=seed(183);
  box(c,fade(c,0,0,500,700,'#d4ad71','#f4e3b9','#ecd299','#ce9e60'),0,0,500,700);
  for(let i=0;i<450;i++)dot(c,i%2?'#9c572209':'#fff7dd16',r()*500,r()*700,r()*49,r()*39);
  for(let i=0;i<29000;i++)box(c,i%2?'#74351018':'#ffedcb42',r()*500,r()*700,r()*2+.7,r()*1.7);
  for(let i=0;i<320;i++)dot(c,'#60331410',r()*500,i%2?700:0,r()*25,r()*31);
  return c.canvas;
}
