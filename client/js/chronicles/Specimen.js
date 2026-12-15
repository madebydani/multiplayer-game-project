// Acabado de las piezas del expositor. Los avisos de partida conservan su propio arte.
import { badgeCanvas } from './Badges.js';
import { canvas, box, dot, path, seed, fade, turn } from '../art/NightArt.js';

const cache=new Map();
const metals={
  comun:['#ffce87','#a55b36','#5c3022'],
  rara:['#fff7dd','#99b1bd','#425361'],
  epica:['#ffffb3','#e6a739','#834519'],
  legendaria:['#ffdfb4','#d94232','#701420'],
  locked:['#ceb994','#887762','#483d31']
};

function letter(c){
  const r=seed(41);
  c.save();c.translate(100,100);c.rotate(-.07);
  box(c,'#47271b',-91,-56,182,124);
  box(c,fade(c,-80,-55,89,54,'#f8e1ae','#ae7642'),-90,-61,180,123);
  path(c,'#83522f',[-90,62,0,-12,90,62]);
  path(c,'#d7ad71',[-90,62,0,-7,90,62]);
  path(c,'#724228',[-90,-56,0,24,90,-56]);
  path(c,fade(c,0,-60,0,17,'#ffe9b8','#d09e62'),[-90,-61,90,-61,0,17]);
  for(let i=0;i<580;i++)box(c,'#58331e25',r()*178-89,r()*120-60,r()*3,1.3);
  path(c,'#81362c',[-15,22,-29,55,-12,48,-7,61,3,26,18,57,23,42,37,48,20,16]);
  dot(c,'#48180899',1,16,32);
  const wax=[];
  for(let i=0;i<36;i++){
    const a=turn*i/36,d=28+r()*5;
    wax.push(d*Math.cos(a),11+d*Math.sin(a));
  }
  path(c,fade(c,-20,-20,12,39,'#ff8150','#bb291e','#76111b'),wax);
  dot(c,'#8e1716',0,11,23);dot(c,'#db3d24',0,11,20);
  for(const side of [-1,1]){
    path(c,'#76211b',[0,26,0,11,12*side,-1,12*side,-6],4);
    path(c,'#76211b',[6*side,6,6*side,-4],3);
  }
  c.restore();
}

export function specimen(def,state){
  const key=state==='sealed'?'sealed':state+def.id;
  if(cache.has(key))return cache.get(key);
  const c=canvas(240);c.scale(1.2,1.2);
  if(state==='sealed')letter(c);
  else{
    const locked=state==='locked';
    const [light,mid,dark]=metals[locked?'locked':def.rarity];
    const metal=fade(c,18,0,167,200,light,mid,light,dark,mid);
    dot(c,'#100e0b',100,104,96);
    dot(c,metal,100,100,94);
    dot(c,dark,100,100,89);
    dot(c,metal,100,100,86);
    dot(c,'#171912',100,100,79);
    c.save();c.translate(100,100);
    // Muescas, estrellas de los puntos cardinales y filete bruñido.
    for(let i=0;i<48;i++){
      c.rotate(turn/48);
      if(i%12===0)path(c,light,[0,-96,6,-85,0,-75,-6,-85]);
      else path(c,dark,[0,-87,1,-81],2);
    }
    c.beginPath();c.arc(0,0,76,0,turn);c.clip();
    // Se conserva el grabado individual del catálogo, sin reutilizar su aro.
    if(locked)c.filter='grayscale(1) sepia(.62) brightness(.93) contrast(.87)';
    c.drawImage(badgeCanvas(def,'got',240),-107,-107,214,214);
    c.filter='none';
    c.fillStyle=fade(c,-44,-80,52,80,'#ffd89952','#00000000','#140d0729');
    c.fillRect(-80,-80,160,160);
    c.restore();
    if(locked){
      dot(c,'#211b19',151,160,26);
      c.strokeStyle=light;c.lineWidth=5;c.beginPath();c.arc(151,158,8,Math.PI,turn);c.stroke();
      box(c,light,139,157,24,17,3);dot(c,dark,151,164,3);
    }
  }
  const piece={image:c.canvas,url:c.canvas.toDataURL(),metal:state==='got'};
  cache.set(key,piece);
  return piece;
}
