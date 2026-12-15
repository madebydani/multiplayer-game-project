// La sala y el primer plano de captura comparten la misma máscara.
export function usherMask(cut) {
  const plum = '#180e2d', paper = '#fff6db', acid = '#dbff52';
  cut(plum,'M-66 -15L-105 -120 -88 -185 -32 -218 44 -211 92 -142 66 -55 19 10 -30 16Z');
  cut(paper,'M-56 -27L-92 -121 -75 -175 -31 -205 35 -196 79 -140 55 -66 12 -3 -20 2Z');
  cut('#b7a8d7','M-31 -205L35 -196 79 -140 55 -66 12 -3 32 -78 32 -146Z');
  cut(plum,'M-58 -189L-16 -96 -29 -69 12 -3 -15 -73 1 -97Z');
  cut(acid,'M-43 -168L-8 -98 -22 -74 7 -14 -15 -73 1 -97Z');
}

// Cartel secreto. El astro y el ujier se dibujan en capas independientes.
export function oddPoster() {
  const plum = '#180e2d', acid = '#dbff52', pink = '#ff4e97', paper = '#fff6db';
  function layer() {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1000;
    return canvas.getContext('2d');
  }
  const sky = layer(), moon = layer(), usher = layer(), grain = layer();
  const mask = [];
  let seed = 67;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function path(ctx,color,d) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  }
  function disk(ctx,color,x,y,r) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  sky.fillStyle = '#502680';
  sky.fillRect(0,0,1200,1000);
  sky.translate(695,340);
  for(let i=0;i<32;i++) {
    sky.rotate(Math.PI/16);
    path(sky,'#632d94','M0 0L-43 -1000H47Z');
  }
  sky.translate(-695,-340);
  for(let i=0;i<110;i++) {
    sky.save();
    sky.translate(random()*1200,random()*900);
    const s = .08 + random()**3*.95;
    sky.scale(s,s);
    path(sky,i%3 ? paper : acid,'M0 -21L4 -4 17 0 4 4 0 21 -4 4 -17 0 -4 -4Z');
    sky.restore();
  }
  for(const [color,y] of [['#351952',735],[plum,880]]) {
    for(let x=0;x<1300;x+=32+random()*48) {
      sky.save();
      sky.translate(x,y+random()*130);
      sky.rotate((random()-.5)*.24);
      const h = random()*240+190;
      sky.scale(h/300,h/300);
      path(sky,color,'M0 -300L47 -162 24 -175 73 -83 38 -101 96 4 41 -17 120 79 90 600 -80 600 -114 46 -35 -16 -79 12 -23 -111 -64 -90 -19 -184 -44 -163Z');
      sky.restore();
    }
  }
  moon.translate(695,342);
  moon.rotate(-.16);
  disk(moon,pink,6,13,310);
  disk(moon,plum,0,0,307);
  disk(moon,acid,0,0,296);
  path(moon,'#9cc439','M-294 -30Q-201 208 5 219Q245 218 290 -59A296 296 0 0 1 -294 -30Z');
  for(const [x,y,r] of [[-65,-215,32],[130,-194,19],[185,-166,9],[-245,42,18],[234,77,21],[-111,-180,9],[211,105,7]]) {
    disk(moon,'#a8cd3f',x,y,r);
    disk(moon,'#bad642',x+2,y-4,r*.83);
  }
  const brow = new Path2D('M7 -29L47 -131 182 -171 228 -150 155 -148 63 -107Z');
  const lashes = new Path2D('M201 -21L258 -59 216 -15 261 -20 218 1Z');
  function eyes(c, open) {
    for (const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      const r=side>0 ? 99 : 81;
      // Los párpados recortan el iris, que mantiene su forma circular.
      c.save();
      c.fillStyle=plum;
      c.beginPath();
      c.ellipse(123,-46,r,r*open,0,0,Math.PI*2);
      c.fill();
      c.beginPath();
      c.ellipse(123,-46,r-13,Math.max(1,r*open-13),0,0,Math.PI*2);
      c.clip();
      c.fillStyle=paper;
      c.fill();
      disk(c,pink,104,-27,r*.61);
      disk(c,plum,104,-27,r*.36);
      disk(c,acid,97,-40,9);
      c.restore();
      c.translate(0,(1-open)*36);
      c.fillStyle=plum;
      c.fill(brow);
      c.fill(lashes);
      c.restore();
    }
  }
  path(moon,plum,'M-239 3Q-2 146 236 4Q185 201 0 215Q-167 205 -239 3Z');
  for(let i=-5;i<=5;i++) {
    const x=i*36, top=94-x*x*.00123, bottom=193-x*x*.00328;
    path(moon,paper,`M${x-16} ${top}L${x+16} ${top-2} ${x+12} ${bottom-3} ${x-11} ${bottom}Z`);
  }
  path(moon,plum,'M-12 -4L-21 36 -5 26ZM12 0L4 29 21 33Z');

  // Abrigo de faldones largos y máscara lisa de porcelana con una grieta de oro.
  usher.translate(731,604);
  const cut = (color,d) => path(usher,color,d);
  for(const side of [-1,1]) {
    usher.save();
    usher.scale(side,1);
    cut(plum,'M50 32L203 71 336 -96 290 -240 365 -102 217 118 92 119Z');
    cut(pink,'M203 71L336 -96 290 -240 347 -100 213 73Z');
    cut(plum,'M0 -19L146 36 319 279 373 441 255 323 148 132 202 467 -2 472Z');
    cut('#402758','M101 52L147 43 294 265 133 94 109 173Z');
    cut('#0d0920','M11 201L120 84 78 79 117 26 43 -7Z');
    cut('#8f59ba','M19 166L87 81 49 90 97 25 52 3Z');
    cut(paper,'M-2 9L55 7 0 146Z');
    usher.restore();
  }
  cut(pink,'M-21 20L0 6 22 20 9 44 14 125 0 155 -15 121 -9 44Z');
  usherMask((color,d)=>mask.push([color,new Path2D(d)]));
  for(let i=0;i<33000;i++) {
    grain.fillStyle = i%2 ? '#ffebc41c' : '#11072532';
    grain.fillRect(random()*1200,random()*1000,random()*3+1,random()*3+1);
  }
  return (ctx,t,left,right,pose) => {
    // Solo se prolonga el fondo. La cara y el traje conservan sus proporciones.
    function backdrop(image) {
      for (let tile = Math.floor(left/1200); tile < Math.ceil(right/1200); tile++) {
        const flip = tile % 2 !== 0;
        ctx.save();
        ctx.translate((tile + Number(flip))*1200,0);
        ctx.scale(flip ? -1 : 1,1);
        ctx.drawImage(image,-.5,0,1201,1000);
        ctx.restore();
      }
    }
    backdrop(sky.canvas);
    ctx.save();
    ctx.translate(0,Math.sin(t*1.6)*8);
    ctx.drawImage(moon.canvas,0,0);
    ctx.translate(695,342);
    ctx.rotate(-.16);
    eyes(ctx,pose?.open ?? 1);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= pose?.visible ?? 1;
    ctx.translate(731+Math.sin(t*.91)*10,604+Math.sin(t*1.83)*5);
    const zoom=pose?.zoom ?? 1;
    ctx.translate(0,-105);
    ctx.scale(zoom,zoom);
    ctx.translate(0,105);
    ctx.drawImage(usher.canvas,-731,-604);
    ctx.rotate(pose?.tilt ?? 0);
    for(const [color,shape] of mask) {
      ctx.fillStyle=color;
      ctx.fill(shape);
    }
    ctx.restore();
    backdrop(grain.canvas);
  };
}

// Una sola instancia compartida: sus capas son costosas de pintar.
let shared;
export function sharedOddPoster() {
  return shared ||= oddPoster();
}
