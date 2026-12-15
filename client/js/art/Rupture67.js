// Un único reloj para ambos sentidos. El cambio de cartel sucede con
// el objetivo completamente tapado, sin interpolar entre las dos máscaras.
const ink='#180e2d', pink='#ff4e97', acid='#dbff52';
const mix=(a,b,t)=>a+(b-a)*t;
function ease(t,a,b) {
  const x=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return x*x*(3-2*x);
}

function tracking(c,t,w,h) {
  const power=ease(t,305,410)*(1-ease(t,595,750));
  if(!power) return;
  const frame=Math.floor(t/48), sy=c.canvas.height/h;
  c.save();
  for(let i=0;i<11;i++) {
    const y=h*((i*47+frame*23)%101)/101;
    const band=Math.min(h-y,h*(.005+.008*(i%4)));
    const shift=Math.sin(frame*18+i*47)*w*.045*power;
    c.drawImage(c.canvas,0,y*sy,c.canvas.width,band*sy,shift,y,w,band);
    c.fillStyle=i%2 ? '#ff4e9740' : '#dbff5233';
    c.fillRect(0,y,w,band);
  }
  c.globalAlpha=.23*power;
  c.fillStyle=ink;
  for(let y=frame%4;y<h;y+=4) c.fillRect(0,y,w,1.5);
  if(t>427 && t<552) {
    c.translate(w*.5,h*.48);
    c.rotate(-.12);
    c.font='1000 '+Math.min(h*.78,w*.6)+'px Impact, sans-serif';
    c.textAlign='center';
    c.textBaseline='middle';
    c.globalAlpha=Math.sin((t-427)/125*Math.PI)*.91;
    c.lineWidth=Math.min(w,h)*.029;
    c.strokeStyle=ink;
    c.strokeText('67',0,0);
    c.fillStyle=pink;
    c.fillText('67',-w*.009,h*.012);
    c.fillStyle=acid;
    c.fillText('67',0,0);
  }
  c.restore();
}

export function ruptureCover(c,move,poster,box) {
  const {elapsed:t,entry}=move, {width:w,height:h}=box;
  const {still,ratio}=entry, vertical=entry.box.width>w*.9;
  const approach=ease(t,30,640);
  const x=mix(entry.left-box.left+731*ratio,w*.5,approach);
  const y=mix(entry.top-box.top+499*ratio,h*.48,approach);
  const scale=mix(ratio,Math.max(h/940,w/1820),approach);
  const pose={
    tilt:.25*ease(t,20,370)-.32*ease(t,460,680),
    open:1-.88*ease(t,75,240)+1.08*ease(t,240,312),
    visible:1-ease(t,368,411)+ease(t,508,555),
    zoom:1+1.65*ease(t,477,633)+.48*ease(t,633,890)
  };
  c.save();
  c.fillStyle=ink;
  c.fillRect(0,0,w,h);
  c.save();
  const left=x-731*scale;
  c.translate(left,y-499*scale);
  c.scale(scale,scale);
  poster(c,0,-left/scale,(w-left)/scale,pose);
  // El fotograma real guarda la fase de flotación y los ojos del menú.
  if(t<145 && !entry.leaving) {
    c.globalAlpha=1-ease(t,0,145);
    c.drawImage(still,0,0);
  }
  c.restore();
  const shade=vertical ? c.createLinearGradient(0,0,0,h) : c.createLinearGradient(0,0,w,0);
  const narrow=w<=900 && h>500;
  const fade=ease(t,0,510);
  shade.addColorStop(vertical ? .10 : narrow ? .26 : .31,vertical ? ink+'00' : ink);
  shade.addColorStop(vertical ? mix(.47,1,approach) : narrow ? .73 : .61,vertical ? ink : ink+'00');
  c.globalAlpha=1-fade;
  c.fillStyle=shade;
  c.fillRect(0,0,w,h);
  if(vertical) {
    // En móvil el cartel de partida solo ocupa la mitad superior del menú.
    const bottom=y+501*scale;
    const tail=c.createLinearGradient(0,bottom-h*.18,0,bottom);
    tail.addColorStop(0,ink+'00');
    tail.addColorStop(1,ink);
    c.globalAlpha=1-ease(bottom,h,h*1.012);
    c.fillStyle=tail;
    c.fillRect(0,0,w,h);
  }
  c.restore();
  tracking(c,t,w,h);
}

// Brazos curvos que se enroscan en torno a la cámara. Sus contornos se
// solapan antes de cambiar de plano, incluso en pantalla ultrapanorámica.
export function coils(c,t,w,h) {
  const close=ease(t,580,875)*(1-ease(t,932,1340));
  if(!close) return;
  const radius=Math.hypot(w,h)*.52;
  c.save();
  c.translate(w*.5,h*.5);
  c.scale(radius,radius);
  c.rotate(.52*close-.22);
  for(let i=0;i<10;i++) {
    c.rotate(Math.PI/5);
    c.save();
    const tip=1.09-close*(1.22+.04*Math.cos(i*13));
    c.translate(tip,0);
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(.12,-.15,.42,-.49,1.44,-.69);
    c.lineTo(1.44,.68);
    c.bezierCurveTo(.78,.28,.53,-.23,0,0);
    c.fillStyle=ink;
    c.fill();
    c.beginPath();
    c.moveTo(.035,-.028);
    c.bezierCurveTo(.33,-.39,.76,-.44,1.25,-.61);
    c.bezierCurveTo(.68,-.31,.45,-.35,.035,-.028);
    c.fillStyle=i%3 ? '#502680' : pink;
    c.fill();
    c.restore();
  }
  c.restore();
  c.save();
  c.globalAlpha=ease(close,.78,.99);
  c.fillStyle=ink;
  c.fillRect(0,0,w,h);
  c.restore();
}

// Las puntas abrazan el marco por fuera de las zonas interactivas.
export function holdBoard(c,time,x,y,pw,ph,left,size,portrait,t) {
  const grip=ease(t,960,1420);
  if(!grip) return;
  const unit=size/1000;
  const sx=left+(731+Math.sin(time*.91)*10)*unit, sy=(665+Math.sin(time*1.83)*5)*unit;
  const thick=Math.min(23,unit*24,pw*.042);
  for(const s of [-1,1]) {
    const ax=sx+(portrait ? s*58 : s<0 ? 99 : 81)*unit;
    const ay=sy+(portrait ? -34 : s<0 ? -8 : 74)*unit;
    const tx=portrait ? x+pw*(.5+s*.33) : x;
    const ty=portrait ? y : y+ph*(s===1 ? .74 : .27);
    const ex=mix(ax,tx,grip), ey=mix(ay,ty,grip);
    const bend=(.055+.009*Math.sin(time*2+s))*size;
    c.save();
    c.globalAlpha=ease(grip,.12,.58);
    c.lineCap='round';
    c.beginPath();
    c.moveTo(ax,ay);
    if(portrait) c.bezierCurveTo(ax+s*bend,ay-bend,ex+s*bend,ey-bend,ex,ey);
    else c.bezierCurveTo(ax+(ex-ax)*.72,ay+s*bend,ex-bend*2,ey-s*bend*.45,ex,ey);
    for(const [color,width] of [[ink,2],['#68328a',1.25],[ink,.94]]) {
      c.strokeStyle=color;
      c.lineWidth=thick*width;
      c.stroke();
    }
    c.translate(ex,ey);
    if(portrait) c.rotate(Math.PI/2);
    c.scale(thick/20,thick/20);
    c.rotate(s*.3*(1-grip));
    for(let i=-1;i<=1;i++) {
      c.save();
      c.translate(-3,i*16);
      c.rotate(i*.23+.04*Math.sin(time*2+i));
      c.fillStyle=ink;
      c.beginPath();
      c.moveTo(-26,-6); c.lineTo(2,-11); c.lineTo(17,-4); c.lineTo(22,9);
      c.lineTo(9,3); c.lineTo(-5,5); c.lineTo(-24,10); c.fill();
      c.fillStyle=i===0?acid:pink;
      c.beginPath();
      c.moveTo(-4,-6); c.lineTo(12,-2); c.lineTo(18,6); c.lineTo(9,1); c.fill();
      c.restore();
    }
    c.restore();
  }
}
