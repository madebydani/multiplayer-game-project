import { paintTitleHunter } from './TitleHunter.js';
import { drawLobbyCut } from './LobbyEntrance.js';
import { box, canvas, dot, fade, glow, path, seed } from './NightArt.js';
import { synth } from '../audio/Sound.js';

const ink='#101615', bone='#dbcfac', red='#e35839';
const {sin,cos,min,max,PI}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
function ease(t){t=min(1,max(0,t));return t*t*(3-2*t);}
const breath=t=>.5-.5*cos(2*PI*t/4.9);

// Planchas talladas, nudos de la madera y cabezas de remache.
// La textura se pinta una vez, en las mismas proporciones que el formulario.
function timber(w,h){
  const c=canvas(1100,Math.round(1100*h/w)),r=seed(412);
  c.scale(2,2);
  const height=c.canvas.height/2;
  for(let i=0;i<4;i++){
    const y=i*height/4+5,b=(i+1)*height/4+2;
    const edge=6+r()*7;
    const shape=[edge,y+3,119,y,248,y+2,252,y+4,506,y,550-edge,y+2,536,b-1,
      394,b-3,386,b-1,70,b-2,edge,b-1,edge+3,b-19,32,b-21,edge,b-24];
    c.save();c.translate(0,4);path(c,'#090d0d',shape);c.restore();
    path(c,fade(c,0,y,532,b,'#41362a','#1c211d','#1b211e','#483b2d'),shape);
    c.save();c.clip();
    for(let n=0;n<150;n++){
      const u=r()*570-50,v=y+r()*(b-y);
      path(c,n%3?'#08080638':'#cca06917',[u,v,u+36,v-1,u+27+130*r(),v+r()*4-2,u+26,v+2]);
    }
    for(let j=0;j<4;j++){
      const u=15+r()*490,v=y+r()*(b-y);
      for(let m=0;m<3;m++)dot(c,m%2?'#a5825926':'#090b0b44',u,v,29-10*m,5-2*m);
    }
    path(c,'#ba9360aa',shape.slice(0,14),3);
    c.restore();
  }
  for(const x of [38,512]){
    path(c,'#9b7955',[x,10,x+1,height-5],2);
    for(const y of [26,height-20]){
      dot(c,'#0b100f',x,y,10);dot(c,'#817052',x,y,7);dot(c,'#c7a770',x-1,y-2,5);
      path(c,'#352c22',[x-4,y+2,x+4,y-3],2);
    }
  }
  return c.canvas;
}

function landscape(w,h,x,y,s){
  const sky=canvas(w,h),near=canvas(w,h),r=seed(1219);
  box(sky,fade(sky,0,0,0,h,'#35433d','#66705b',ink),0,0,w,h);
  glow(sky,x,y,s*317,'#ffb5546a');
  dot(sky,red,x,y,s*184);
  for(let i=0;i<130;i++){
    const u=w*r(),v=h*r()*.7;
    path(sky,'#211b1629',[u,v,u+w*r()*.17,v-3*s,u+22*s,v+2*s]);
  }
  for(let i=0;i<8;i++){
    const u=x-s*(115+r()*112),v=y-s*(52+r()*56),d=s*(3+r()*6);
    path(sky,ink,[u-d,v-d*.35,u,v,u+d,v-d*.8,u,v+d*.42]);
  }
  for(const [j,color] of ['#38443b','#293531','#1b2724',ink].entries()){
    const c=j===3?near:sky;
    const base=y+s*(210+j*74);
    for(let u=-w*.05;u<w*1.1;u+=s*(9+r()*26)){
      const edge=min(1,Math.abs(u-x)/(s*270));
      const size=s*(105+130*r()+edge*(155+115*r()));
      path(c,color,[u,base-size,u-size*.025,base,u+size*.025,base]);
      for(let k=0;k<19;k++){
        const tip=base-size+k*size*.05,d=size*(.018+k*.009)*(.68+r()*.46);
        path(c,color,[u,tip,u-d,tip+size*.14,u-d*.46,tip+size*.12,u-d*.85,tip+size*.17,
          u+d*.96,tip+size*.16,u+d*.34,tip+size*.1,u+d*.86,tip+size*.12]);
      }
    }
    box(c,color,0,base-1,w,h);
  }
  return [sky.canvas,near.canvas];
}


// El puño se cierra sobre la unión de las cuerdas. El brazo siempre termina
// en el hombro, aunque cambie la relación de aspecto o se abra el teclado.
function arm(c,x,y,mx,my,s,raise,unit,tall,size){
  const sx=mx-s*(108+20*raise),sy=my+s*(108-(tall?54:79)*raise);
  // El codo se pliega por debajo de la línea entre el hombro y la muñeca.
  // El largo de los dos segmentos depende del encuadre, no del giro.
  const dx=x-sx,dy=y-sy,d=max(1,Math.hypot(dx,dy));
  const a=size*.86,b=size*1.04;
  const along=min(d*.73,max(d*.21,(d*d+a*a-b*b)/(2*d)));
  const bend=(tall?-1:1)*Math.sqrt(max(0,a*a-along*along));
  const ex=sx+(dx*along+dy*bend)/d,ey=sy+(dy*along-dx*bend)/d;
  const width=min(52*unit,s*42);
  // La capa sube desde la base del cuello, conservando el solape con el torso.
  path(c,ink,[mx-49*s,my+40*s,sx+14*s,sy-39*s,sx-33*s,sy-12*s,
    sx-54*s,sy+121*s,mx-96*s,my+192*s,mx-17*s,my+99*s]);
  path(c,'#354136',[mx-50*s,my+46*s,sx+14*s,sy-30*s,sx-26*s,sy-10*s,
    sx+12*s,sy-17*s,sx+35*s,sy+9*s]);
  path(c,'#827e62',[mx-66*s,my+43*s,sx+14*s,sy-34*s,sx-29*s,sy-10*s,sx+13*s,sy-26*s]);
  function sleeve(x0,y0,x1,y1,w0,w1,light){
    c.save();c.translate(x0,y0);c.rotate(Math.atan2(y1-y0,x1-x0));
    const l=Math.hypot(x1-x0,y1-y0);
    path(c,ink,[-w0*.7,0,0,-w0,l,-w1,l+w1*.76,0,l,w1,0,w0]);
    path(c,light,[0,w0,l*.62,w1*.68,l,w1,l*.42,(w0+w1)*.52]);
    path(c,'#202b25',[0,-w0,l,-w1,l*.62,-w1*.5,l*.67,-w1*.76]);
    c.restore();
  }
  sleeve(sx,sy,ex,ey,width*1.26,width,'#394438');
  sleeve(ex,ey,x,y,width,width*.69,'#696951');
}
function fist(c,x,y,unit,flex){
  c.save();c.translate(x,y);c.scale(unit,unit);
  path(c,ink,[-68,-10,-48,-48,32,-53,74,-12,48,31,-22,35]);
  path(c,'#41483a',[-60,-24,-47,-48,28,-52,65,-21,23,-37,-20,-28]);
  path(c,bone,[-60,-24,-47,-48,12,-52,-41,-42]);
  path(c,'#936d43',[-72,4,52,4],7);
  for(let j=3;j>=0;j--){
    c.save();c.translate(-59+j*30,-21+Math.abs(j-1.6)*6);
    c.rotate((j-1.5)*.11+flex*.045);
    path(c,ink,[-15,25,-17,-5,0,-18,20,-7,14,32,1,55,-7,28]);
    path(c,'#69715b',[-16,9,-14,-5,1,-17,16,-7,0,-9,-10,0]);
    path(c,bone,[-6,21,5,11,14,15,12,32,1,55,2,31]);
    path(c,'#a1987d',[1,55,2,31,-6,21,6,26]);
    c.restore();
  }
  c.restore();
}

function creak(reverse){
  synth.noise({filter:'bandpass',freq:reverse?550:180,to:reverse?130:650,q:2,dur:.65,vol:.09,attack:.16});
  synth.tone({type:'triangle',freq:reverse?135:68,to:reverse?60:124,vol:.055,dur:.56,attack:.18});
}

export function enterJoin(screen,cover){
  const panel=screen.querySelector('.panel'),input=screen.querySelector('#input-code');
  const c=canvas(1),cv=c.canvas;
  cv.setAttribute('aria-hidden','true');
  screen.classList.add('forest-join');
  screen.prepend(cv);
  const reduced=document.body.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const grain=canvas(256),r=seed(831);
  for(let i=0;i<4100;i++)box(grain,r()<.5?'#ffebae22':'#070a0a32',r()*256,r()*256,r()*2,r()*2);
  const texture=c.createPattern(grain.canvas,'repeat');
  const dust=Array.from({length:48},()=>[r(),r(),r()]);
  const start=performance.now();
  let frame,key,sky,trees,board,finish,exitStart,timeout,last=0,progress=0,from=1;
  let struck=-5000,landed=false;
  function type(){
    struck=performance.now();
    synth.noise({filter:'bandpass',freq:1320,to:420,q:1.6,dur:.068,vol:.065});
    synth.tone({type:'triangle',freq:190+input.value.length*19,to:90,dur:.095,vol:.055});
  }
  input.addEventListener('input',type);
  function paint(now){
    const w=screen.clientWidth,h=screen.clientHeight,pw=panel.offsetWidth,ph=panel.offsetHeight;
    if(!w||!h||!pw)return;
    const ratio=min(devicePixelRatio||1,2,Math.sqrt(2600000/(w*h)));
    const tall=w<=h,unit=pw/550;
    const s=tall?min(w/418,h/875):min(w/900,h/499);
    const x=tall?w*.65:w*.735,y=tall?h*.194:h*.403;
    const layout=[w,h,pw,ph,ratio].join('/');
    if(key!==layout){
      key=layout;
      cv.width=Math.round(w*ratio);cv.height=Math.round(h*ratio);
      [sky,trees]=landscape(cv.width,cv.height,x*ratio,y*ratio,s*ratio);
      board=timber(pw,ph);
    }
    const t=reduced?0:(now-start)/1000;
    const p=progress;
    const move=ease((p-.12)/.71),lift=ease((p-.22)/.56);
    const raise=ease((p-.25)/.43);
    const angle=.175*move;
    const mx=mix(cover?cover.left+680*cover.ratio:x,x,move);
    const my=mix(cover?cover.top+410*cover.ratio:y,y,move);
    const scale=mix(cover?.ratio||s,s,move);
    const fall=(1-lift)*(h-panel.offsetTop+pw*.28);
    const swing=reduced?0:sin(t*1.22)*.004+sin((p-.7)*13)*.11*(1-p)+.12*(1-lift);
    const rope=min(pw*(tall ? .21 : .255),panel.offsetTop*.62);
    const bob=reduced?0:sin(t*1.29)*2.8*unit;
    const shift=(1-lift)*pw*(tall ? .08 : .39);
    const center=panel.offsetLeft+pw*.5;
    const knotX=center+shift;
    const knotY=panel.offsetTop-rope+fall+bob;
    const flash=reduced?0:1-ease((now-struck)/460);
    c.setTransform(ratio,0,0,ratio,0,0);
    c.drawImage(sky,0,0,w,h);
    c.save();c.translate(mx,my);c.scale(scale,scale);c.rotate(angle);
    const blink=1-Math.pow(max(0,cos(t*.91+1.6)),195);
    paintTitleHunter(c,(color,pts)=>path(c,color,pts.flat()),breath,t,blink,ink,red,1-.18*move);
    c.restore();
    c.save();c.transform(1,0,sin(t*.9)*.009,1,0,0);
    c.drawImage(trees,-8,0,w+16,h);c.restore();
    box(c,fade(c,0,h*.68,0,h,'#10161500',ink),0,h*.68,w,h*.32);
    const grip=ease((p-.34)/.24);
    c.save();c.globalAlpha=grip;
    const length=tall?unit*141:.59*Math.hypot(x-128*s-center,y+29*s-panel.offsetTop+rope);
    arm(c,knotX,knotY,mx,my,scale,raise+.022*breath(t),unit,tall,length);
    c.restore();
    c.save();c.translate(knotX,knotY);c.rotate(swing);
    for(const side of [-1,1]){
      const end=side*(pw*.5-38*unit);
      path(c,ink,[0,0,end,rope+26*unit],8*unit);
      path(c,'#ae9063',[0,0,end,rope+26*unit],4*unit);
      path(c,bone,[0,0,end,rope+26*unit],1.2*unit);
    }
    c.drawImage(board,-pw/2,rope,pw,ph);
    c.restore();
    c.save();c.globalAlpha=grip;
    fist(c,knotX,knotY,unit,sin(t*1.3)+flash);
    c.restore();
    glow(c,knotX,knotY+rope+ph*.52,pw*.58,'#ffa34112');
    if(flash)glow(c,mx-22*s,my+12*s,50*s,'#ff661b44');
    for(const [u,v,a] of dust){
      const dx=u*w+sin(t*.72+v*60)*16,dy=h*(1-((v+t*.023*(a+.2))%1));
      if(a>.77)glow(c,dx,dy,8,'#ffb14e75');
      dot(c,'#ffcc7b99',dx,dy,.55+a,1+a);
    }
    box(c,texture,0,0,w,h);
    if(cover && p<.31){
      drawLobbyCut(c,{entry:{...cover,leaving:true},wipe:1,dissolve:1-ease(p/.31)},w,h,ink,red);
    }
    panel.style.transformOrigin='50% '+(-rope)+'px';
    panel.style.transform='translate('+shift+'px,'+(fall+bob)+'px) rotate('+swing+'rad)';
  }
  function tick(now){
    const leaving=exitStart!==undefined;
    progress=leaving?from*max(0,1-(now-exitStart)/820):reduced||!cover?1:min(1,(now-start)/1190);
    if(!landed && !leaving && progress>=.74){
      landed=true;
      if(!reduced && cover)synth.noise({filter:'lowpass',freq:430,to:110,dur:.21,vol:.15});
    }
    if(!document.hidden && (leaving || progress<1 || now-last>=32)){
      paint(now);last=now;
    }
    if(leaving && progress===0){finish?.();return;}
    if(!reduced)frame=requestAnimationFrame(tick);
  }
  const resize=new ResizeObserver(()=>paint(performance.now()));
  resize.observe(screen);resize.observe(panel);
  if(!reduced && cover)creak(false);
  tick(start);
  return {
    exit(rest){
      if(!rest||reduced||document.hidden)return Promise.resolve();
      cover=rest;from=progress;exitStart=performance.now();
      creak(true);
      return new Promise(resolve=>{finish=resolve;timeout=setTimeout(resolve,980);});
    },
    stop(){
      cancelAnimationFrame(frame);clearTimeout(timeout);finish?.();
      resize.disconnect();cv.remove();input.removeEventListener('input',type);
      panel.style.removeProperty('transform');panel.style.removeProperty('transform-origin');
      screen.classList.remove('forest-join');
    }
  };
}
