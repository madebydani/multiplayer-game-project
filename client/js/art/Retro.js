import { SKINS } from './Classic.js';

// Las cuatro vistas de cada fotograma V8 ya están en el proyecto.
// Cada fila se proyecta en una sección ovalada medida sobre el alfa del PNG.
const frames = new Map();
const directions = ['down','right','up','left'];
const size = 128;
let loading;

export function loadRetro() {
  if (loading) return loading;
  const jobs = [];
  for (const pose of ['i0','w0','w1','w2','w3','i1']) {
    for(let i=0;i<6;i++) for(const dir of directions) {
      const key = 'surv'+i+'_'+dir+'_'+pose;
      const image = new Image();
      image.src = 'assets/skins/v8/'+key+'.png';
      jobs.push(image.decode().then(() => {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        ctx.drawImage(image,0,0,size,size);
        const pixels = ctx.getImageData(0,0,size,size).data;
        const rows = [];
        for(let y=0;y<size;y++) {
          const start = y*size*4;
          let l=0,r=size-1;
          while(l<r && pixels[start+l*4+3]<38) l++;
          while(r>l && pixels[start+r*4+3]<38) r--;
          rows.push([(l+r)/2,(r-l)/2]);
        }
        frames.set(key,{image,rows,colors:new Uint32Array(pixels.buffer)});
      }).catch(() => false));
    }
  }
  loading = Promise.all(jobs);
  return loading;
}

const cache = new Map();
function project(index,pose,turn) {
  const key = index+'_'+pose+'_'+turn;
  if (cache.has(key)) return cache.get(key);
  const views = directions.map(d=>frames.get('surv'+index+'_'+d+'_'+pose));
  if (views.some(v=>!v)) return null;
  const q = Math.floor(turn/16);
  const a = views[q], b = views[(q+1)%4];
  const yaw = (turn%16)*Math.PI/32;
  if (yaw===0) return a.image;
  const c = document.createElement('canvas');
  c.width=c.height=size;
  const ctx=c.getContext('2d'), data=ctx.createImageData(size,size);
  const out = new Uint32Array(data.data.buffer);
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  // Para cada ángulo hay una única vista que aporta los rasgos. Mezclar
  // los píxeles de frente y perfil duplicaría los ojos en las diagonales.
  const fromA = q%2===0 ? yaw <= Math.PI/3 : yaw < Math.PI/6;
  const source = fromA ? a : b;
  const depth = fromA ? sin : -cos;
  for(let y=0;y<size;y++) {
    const [xa,ra]=a.rows[y], [xb,rb]=b.rows[y];
    const [src,r]=source.rows[y];
    if(r<1) continue;
    const radius=.5*(r+Math.hypot(ra*cos,rb*sin));
    const center=(src+xa*cos*cos+xb*sin*sin)/2;
    const base=y*size;
    const k=depth*(y<80 ? .61 : .37);
    for(let x=Math.ceil(center-radius);x<=center+radius;x++) {
      const u=(x-center)/radius;
      const sample=src+r*(u-k)/(1-u*k);
      out[base+x]=source.colors[base+Math.round(sample)];
    }
  }
  ctx.putImageData(data,0,0);
  if(cache.size>=144) cache.delete(cache.keys().next().value);
  cache.set(key,c);
  return c;
}

export function paintRetro(ctx,index,angle,phase,stride,peek=false,wood=null) {
  const turn = (Math.round((Math.PI/2-angle)*32/Math.PI)%64+64)%64;
  const pose = stride>.2 ? 'w'+(Math.floor(phase*2/Math.PI)%4) : 'i'+(Math.floor(phase/Math.PI)%2);
  const frame = project(index,pose,turn) || project(index,'i0',turn);
  if (!frame) return false;
  ctx.clearRect(0,0,size,size);
  if (peek) ctx.drawImage(frame,12,4,104,86,30,6,68,57);
  else if (wood) {
    const fx=Math.cos(angle), fy=Math.sin(angle);
    const lean = 11*wood.strike - 6*wood.pull;
    ctx.drawImage(frame,1+fx*lean,1+fy*lean*.6+3*wood.pull,126,126);
    ctx.save();
    ctx.lineJoin=ctx.lineCap='round';
    const { jacket, skin } = SKINS[index];
    for (const side of [-1,1]) {
      const shoulder = [64 + fy*side*15 + fx*lean,78 - fx*side*7 + fy*lean*.6];
      const depth = 15 + wood.strike*25 - wood.pull*18;
      const hand = [shoulder[0]+fx*depth-fy*side*wood.strike*7,
        shoulder[1]+fy*depth*.63-wood.pull*17-wood.strike*12];
      const elbow = [shoulder[0]+(hand[0]-shoulder[0])*.48+fy*side*8,
        shoulder[1]+(hand[1]-shoulder[1])*.48+8-fx*side*3];
      ctx.beginPath();
      ctx.moveTo(...shoulder);
      ctx.lineTo(...elbow);
      ctx.lineTo(...hand);
      ctx.strokeStyle='#10141f';
      ctx.lineWidth=13;
      ctx.stroke();
      ctx.strokeStyle=jacket;
      ctx.lineWidth=8;
      ctx.stroke();
      ctx.fillStyle=skin;
      ctx.fillRect(Math.round(hand[0]-4),Math.round(hand[1]-4),8,8);
    }
    ctx.restore();
  } else {
    const lift = -Math.abs(Math.sin(phase))*stride*3 + Math.sin(phase)*(1-stride);
    ctx.drawImage(frame,1,1+lift,126,126);
  }
  return true;
}
