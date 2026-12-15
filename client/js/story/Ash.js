import { canvas, seed } from '../art/NightArt.js';

// Recortar solo la textura, nunca la cara 3D del folio ni sus fragmentos.
const cache=[];
export function burn(leaf,left,paperGrain){
  const k=left?1:0;
  if(!cache[k]){
    const w=400,h=560,mask=canvas(w,h),soot=canvas(w,h);
    const m=mask.createImageData(w,h),s=soot.createImageData(w,h);
    const rand=seed(left?430:981);
    // Coordenadas locales desde el lomo hacia fuera.
    const holes=left?
      [[376,66,103],[248,15,37],[218,236,63],[110,183,17],[128,312,28],
       [345,346,26],[381,498,124],[86,560,39],[280,148,19],[186,140,9]]:
      [[385,0,92],[330,54,18],[42,8,47],[25,476,21],[391,223,31],
       [355,541,72],[243,555,26],[367,377,12],[71,70,10],[106,548,42]];
    for(let i=0;i<42;i++)holes.push([rand()*370+30,rand()<.5?rand()*56:511+rand()*49,2+rand()*6]);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=left?w-x:x;
      let d=Math.min(u+12,w-u-6,y-3,h-y-4);
      for(const [a,b,r] of holes){
        const dx=u-a,dy=y-b;
        if(Math.abs(dx)<r+55 && Math.abs(dy)<r+55)d=Math.min(d,Math.sqrt(dx*dx+dy*dy)-r);
      }
      d+=Math.sin(u*.12+y*.077)*4+Math.cos(u*.037-y*.083)*6+
        Math.sin(u*.062+Math.sin(y*.077)*3)*3+
        Math.sin(u*.51+y*.34)*1.8+Math.cos(u*.92-y*.46)*1.4+rand()*3-1.5;
      if(d<0)continue;
      const i=4*(y*w+x),grain=rand();
      m.data[i+3]=255;
      const char=d<13+grain*5;
      const ash=d<4 && grain>.46 || d<32 && grain>.967;
      s.data[i]=ash?118:char?22+grain*21:101;
      s.data[i+1]=ash?99:char?14+grain*12:42;
      s.data[i+2]=ash?85:char?12+grain*10:12;
      s.data[i+3]=ash||char?255:Math.max(0,244-(d-13)*6.7+grain*17);
    }
    mask.putImageData(m,0,0);soot.putImageData(s,0,0);
    mask.globalCompositeOperation='source-in';
    mask.drawImage(paperGrain,0,0,w,h);
    cache[k]={paper:mask.canvas,ash:soot.canvas};
  }
  const {paper,ash}=cache[k],c=canvas(paper.width,paper.height);
  c.drawImage(paper,0,0);
  c.globalCompositeOperation='source-atop';
  const art=leaf.querySelector('.plate canvas');
  if(art){
    c.globalAlpha=.55;
    c.drawImage(art,40,120,320,320);
    c.globalAlpha=1;
    c.canvas.setAttribute('role','img');
    c.canvas.setAttribute('aria-label',art.getAttribute('aria-label'));
    art.parentElement.remove();
  }else c.canvas.setAttribute('aria-hidden','true');
  c.drawImage(ash,0,0);
  leaf.classList.add('burnt');
  leaf.prepend(c.canvas);
}
