import { seed, canvas, box, dot, path, fade, glow } from './NightArt.js';

// El alzado, los rebordes y las juntas quedan dentro de la planta del muro.
// Los bloques de techo se reutilizan entre pasillos y partidas.
function wall(w, h, large) {
  const c = canvas(w, h);
  const r = seed((w * 141 + h * 4717) ^ 2437177);
  const bottom = h - (w > h || large ? 13 : 7);
  const edge = w < h ? 6 : 3;
  box(c, '#07101b', 0, 0, w, h);
  // Zócalo de azulejo cerámico, cornisa y luz reflejada en el rodapié.
  box(c, fade(c, 0, bottom, 0, h, '#041021', '#183743','#326270','#0f2834','#040d19'),
    1, bottom, w-2, h-bottom);
  for (let x=2; x<w; x+=16) {
    box(c, '#070f1da6', x, bottom, 1, h-bottom);
    box(c, '#a3c5b444', x+1, bottom+3, 14, 1);
    if (r()<.36) box(c, '#4b1f1b50', x+4, bottom, r()*10, 4+r()*6);
  }
  box(c, '#ad89528a', 1,h-4,w-2,1);
  box(c, fade(c, w-edge,0,w,0,'#2d4d52','#1a303d','#091423'), w-edge,1,edge-1,bottom);
  box(c, fade(c, 0,0,edge,0,'#060c1a','#56716e','#203543'), 0,1,edge,bottom);
  // Superficie de hormigón texturado. Los cuartos de servicio quedan en penumbra.
  box(c, fade(c, 1,1, w<h?w:8, w<h?6:bottom, ...(large ?
    ['#132535','#0d1722','#0c1721','#142532'] :
    ['#66837b','#385258','#243a43','#182a37'])), 2,1,w-edge-2,bottom-1);
  for(let i=0; i<w*h/28; i++){
    const x=r()*w, y=r()*bottom;
    dot(c, i%3?'#01071617':'#b0a6940e', x,y, r()*7+1, r()*3+1, r()*4);
  }
  const span = w < h ? h : w;
  for (let i=0; i<span; i+=64) {
    if (w<h) {
      box(c,'#041222c9',1,i,w-2,1.4);
      box(c,'#afcfc442',2,i+1,w-edge-4,1);
    } else {
      box(c,'#071424ab',i,0,1,bottom);
      box(c,'#d7f0d826',i+1,1,1,bottom-3);
    }
    if (r()<.62 && !large) {
      const x=w<h?4:i+17, y=w<h?i+33:2;
      path(c,'#06101cb4',[x,y,x+8,y+5,x+6,y+6,x+11,y+10,x+16,y+11],.8);
    }
  }
  if (large) {
    // Conductos de mantenimiento y rejillas sobre los volúmenes opacos.
    for(const x of [16,22,w-29]) {
      box(c,'#000615',x,2,6,bottom-4);
      box(c,fade(c,x,0,x+5,0,'#142d39','#34505b','#16202e','#0d182a'),x,1,5,bottom-5);
      for(let y=13;y<bottom-5;y+=60)box(c,'#41535c',x-1,y,7,3);
    }
    for(let x=45; x<w-65; x+=122)for(let y=43;y<bottom-54;y+=124) {
      box(c,'#030915',x-4,y-4,56,52,4);
      box(c,'#1c3440',x-3,y-3,52,48,3);
      for(let q=0;q<10;q++)box(c,fade(c,0,y+4*q,0,y+4*q+4,'#2c4151','#111d28','#040b1a'),x,y+4*q,46,4);
    }
  }
  box(c, '#96b5aa',1,1,w-3,1);
  box(c, '#142431',1,bottom-4,w-2,5);
  box(c, '#849991',1,bottom-4,w-3,1);
  box(c, '#010819',0,bottom,w,2);
  for(let x=5;x<w-2;x+=31){
    dot(c,'#011023',x,bottom-2,1.3);
    dot(c,'#b7bda0',x-.35,bottom-2.4,.65);
  }
  for(let i=0;i<w*h*.29;i++) {
    box(c,r()<.56?'#020e234a':'#d9b67738',r()*w,r()*h,.2+1.6*r(),.35+r()*.9);
  }
  if (w >= 88 && !large) {
    for(let x=28; x<w-20; x+=192) {
      box(c,'#0c1821',x-5,bottom-8,20,6,2);
      box(c,'#435059',x-4,bottom-8,18,1);
      box(c,'#ffd891',x,bottom-6,9,1.8);
      glow(c,x+4,bottom-5,16,'#ffb04a58');
    }
  }
  return c.canvas;
}

export function schoolWall(scene, p, depth) {
  // Partir los muros exteriores largos también permite el recorte de cámara.
  for (let x=0; x<p.w; x+=512) for (let y=0; y<p.h; y+=512) {
    const w=Math.min(512,p.w-x), h=Math.min(512,p.h-y);
    const key='concrete_'+w+'_'+h+(p.big?'_roof':'');
    if (!scene.textures.exists(key)) scene.textures.addCanvas(key,wall(w,h,p.big));
    scene.add.image(p.x+x+w/2,p.y+y+h/2,key).setDisplaySize(w+.48,h+.48).setDepth(depth);
  }
}
