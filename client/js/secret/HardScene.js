// El eclipse, el manto y la máscara se mueven en planos independientes.
// Las coordenadas de la cabeza se expresan respecto al centro de los ojos.
import { canvas, seed, turn, path, dot, box, glow, fade } from '../art/NightArt.js';
import { synth } from '../audio/Sound.js';

const ink='#09080e', red='#ff3828', bone='#ffdfab';
const {sin,cos,min,max}=Math;
const ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x);};

function sky(w,h,x,y,s){
  const c=canvas(w,h),r=seed(812);
  box(c,'#100b13',0,0,w,h);
  c.save();
  c.translate(x,y);c.scale(s,s);
  glow(c,0,0,760,'#e81c21');
  glow(c,0,-10,370,'#ff5a23');
  dot(c,'#ff5432',0,0,268);
  dot(c,fade(c,0,-230,0,260,'#260e1c','#981125','#ff4325'),0,-5,255);
  // Cicatrices horizontales del cielo y anillos de la corona.
  for(let i=0;i<235;i++){
    const u=r()*1250-680,v=r()*730-390;
    path(c,i%3?'#39081933':'#ffb96a31',[u,v,u+22+r()*205,v-3,u+10,v+r()*4]);
  }
  for(const a of [280,285,321]){
    c.beginPath();c.arc(0,0,a,0,turn);c.strokeStyle='#ffae696b';c.lineWidth=1;c.stroke();
  }
  for(let i=0;i<96;i++){
    c.rotate(turn/96);
    path(c,'#ffc38699',[-1,287,0,i%4?293:317,1,287]);
    if(i%8===0)path(c,bone,[0,302,5,312,0,330,-5,312]);
  }
  for(let j=0;j<3;j++){
    const base=220+j*85;
    for(let i=-850;i<1200;i+=20+r()*38){
      const a=base-r()*230-90*Math.abs(sin(i*.006));
      const color=['#480e20','#27101d','#100c15'][j];
      path(c,color,[i-39,base+150,i-10,a+44,i+7,a,i+18,a+69,i+55,base+150]);
      path(c,'#ff473323',[i+7,a,i+2,a+70,i-24,base,i-10,a+44]);
    }
    glow(c,-290,base-55,245,'#e1292448');
  }
  c.restore();
  box(c,fade(c,w*.35,0,w*.8,0,'#09080e00','#09080edb','#09080ef7'),0,0,w,h);
  box(c,fade(c,0,h*.66,0,h,'#09080e00',ink),0,0,w,h);
  return c.canvas;
}

function mantle(c,t,b){
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    const y=138-b*6;
    path(c,ink,[-3,0,106,5,144,86,277,y,374,265,321,242,495,625,-3,670]);
    path(c,'#351121',[109,44,176,y-38,285,y+4,336,222,270,169,244,179]);
    path(c,'#da2225',[126,64,174,y-44,276,y-3,310,188,270,y+6,172,y-34]);
    path(c,'#1d101c',[102,75,232,189,195,178,269,339,151,257,192,292,47,163]);
    for(let i=0;i<7;i++){
      const u=155+i*24,v=y+36+i*11,d=14*sin(t*1.35+i);
      path(c,i%2?'#120d16':'#200e19',[u,v,u+75,v+60,u+118+d,v+242,u+45,v+125,u+66+d,v+203]);
      path(c,'#721224',[u,v,u+52,v+34,u+78+d,v+101]);
    }
    c.restore();
  }
  // Fragmento de sello en el pecho.
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    path(c,'#861322',[0,320,36,254,0,207,23,255]);
    path(c,'#ff472c',[0,301,7,253,0,239]);
    c.restore();
  }
  glow(c,0,259,76,'#fa191d5c');
}

function head(c,t,heat,look,closed){
  const blink=(1-closed)*(1-.92*Math.pow(max(0,cos(t*1.16+2)),240));
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    // Cornamenta de planos rotos, con luz de borde del eclipse.
    path(c,ink,[-2,-150,82,-126,144,-43,122,87,64,145,-2,195]);
    path(c,ink,[67,-66,124,-123,150,-219,144,-292,176,-212,164,-152,226,-187,276,-272,258,-177,202,-125,301,-149,396,-221,338,-129,274,-102,177,-83,97,-33]);
    path(c,ink,[232,-106,312,-96,397,-117,339,-75,289,-78,212,-90]);
    path(c,ink,[129,-109,99,-185,103,-255,116,-192,145,-163]);
    path(c,'#bc1e25',[81,-82,124,-123,149,-218,135,-118]);
    path(c,'#ff5d31',[158,-142,226,-187,276,-272,230,-179]);
    path(c,'#e72a22',[214,-126,301,-149,385,-211,304,-142]);
    path(c,'#3e1120',[78,-112,132,-36,103,71,111,-26]);
    path(c,'#22111c',[0,-149,82,-123,108,-70,77,-99]);
    // Frente de hueso, pómulos y cavidades profundas.
    path(c,side<0?'#ffe5b1':'#d6b17e',[-.7,-105,85,-76,97,4,82,52,48,75,20,159,-.7,167]);
    path(c,side<0?'#d2ad7d':'#99704e',[0,-105,85,-76,58,-59,6,-76,0,-4]);
    path(c,'#fff0c3',[0,-105,85,-76,65,-75]);
    path(c,side<0?'#b98e62':'#8c6045',[85,-76,97,4,82,52,48,75,20,159,36,61,72,37,85,-5]);
    path(c,'#65412f',[38,46,74,25,48,60,30,87]);
    path(c,ink,[12,6,78,-44,74,14,39,39,18,29]);
    c.save();c.globalAlpha*=1-closed;
    path(c,'#4e1017',[20,9,71,-29,58,14,37,27]);
    c.translate(45+side*look,6);c.scale(1,blink);
    glow(c,0,0,46+heat*23,'#ff1700ce');
    path(c,red,[-19,4,23,-23,10,9,-5,17]);
    path(c,'#fff1a7',[-8,4,12,-10,6,6,-3,11]);
    c.restore();
    path(c,ink,[6,69,21,118,6,113]);
    path(c,'#653323',[20,159,30,100,23,116]);
    c.restore();
  }
  const split=[-31,-96,-19,-68,-33,-53,-9,-24,-14,2,1,19,-7,42,3,69,0,131];
  path(c,'#491118',split,5);
  c.save();c.globalAlpha*=1-closed;
  path(c,'#ff3419',split,2.4);
  path(c,'#ff6125',[-33,-53,-57,-54,-85,-75,-56,-49]);
  path(c,'#641c1c',[80,46,66,33,69,23,52,29,69,29,63,36]);
  glow(c,-13,-22,65+heat*38,'#ff26004b');
  glow(c,43,7,104,'#ff17002b');
  c.restore();
}

// La palma nace bajo el manto. Las falanges se cierran alrededor del borde.
function grip(c,w,t,reach,pulse){
  const bend=4*sin(t*1.6)+pulse*13;
  path(c,ink,[-w*.61,280,-105,73,-42,15,w*.95,17,w*.73,119,w*.32,161,0,250]);
  path(c,'#341320',[-w*.54,232,-69,44,13,16,w*.88,26,w*.4,66,6,62]);
  path(c,'#801727',[-121,83,-24,8,w*.89,9,0,21]);
  // Pulgar dirigido hacia la opción activa.
  c.save();c.translate(-26,12);
  // El nudillo se repliega hacia fuera al bajar la punta.
  const joint=-76-75*(1-ease(reach/390)),mid=-reach*.48;
  path(c,ink,[-64,60,joint-20,mid+14,joint-15,mid-16,-59,-reach+9,-9,-reach,-26,-reach+46,joint+45,mid+8,15,37]);
  path(c,'#681424',[joint-20,mid+14,joint-15,mid-16,-58,-reach+12,-9,-reach,-52,-reach+24,joint+4,mid-8]);
  path(c,'#3b1220',[joint-20,mid+14,joint+23,mid+4,-37,37,-61,47]);
  path(c,'#b72a2a',[joint-20,mid+14,joint+4,mid-8,joint+32,mid-4]);
  path(c,bone,[-60,-reach+26,-54,-reach+14,-26,-reach-6,-1,-reach+5,-30,-reach+4]);
  path(c,'#ad7353',[-60,-reach+26,-30,-reach+4,-1,-reach+5,-28,-reach+11]);
  glow(c,-3,-reach+4,40,'#fe231c87');
  c.restore();
  for(let i=3;i>=0;i--){
    const u=w*(.98-.135*i),v=9+i*23;
    c.save();c.translate(u,v);c.rotate(-.05*i);
    const h=57-bend-6*i;
    path(c,ink,[-148,84,-10,7,7,-h,39,-h-18,63,-h-8,43,17,-20,66]);
    path(c,'#40121e',[-116,69,-4,9,10,-h,23,-h,16,12]);
    path(c,'#a82628',[-100,63,-4,9,10,-h,2,11]);
    path(c,'#ad714d',[7,-h,34,-h-24,50,-h-55,53,-h-22,37,-h+2,15,-h+13]);
    path(c,bone,[7,-h,34,-h-24,50,-h-55,42,-h-19,18,-h+2]);
    c.restore();
  }
}

function toll(power){
  synth.tone({freq:132,to:39,vol:.22*power,dur:1.6,attack:.035});
  synth.noise({filter:'bandpass',freq:1750,to:115,q:.62,dur:1.1,vol:.14*power,attack:.15});
  for(const f of [196,294,398,593]) synth.tone({freq:f,to:f*.97,vol:16*power/f,dur:2.6,attack:.025});
}

export function hardScene(root,reduced){
  const panel=root.querySelector('.ml-panel'),cv=root.querySelector('canvas'),c=cv.getContext('2d');
  const r=seed(932),dust=Array.from({length:115},()=>[r(),r(),r(),r()]);
  const grain=canvas(256),start=performance.now();
  for(let i=0;i<5500;i++)box(grain,r()<.5?'#ffcd8825':'#00000039',r()*256,r()*256,r()*2,r()*2);
  const texture=c.createPattern(grain.canvas,'repeat');
  let frame,back,focus=null,reach=130,look=0,room=false,change=-5000,launch=null,prev=start;
  let palmY,stillKey='',retreat=null;
  const exitMs=1350;
  function point(e){
    const target=e.target.closest('button,input');
    if(!target || target===focus || target.disabled)return;
    focus=target;
    synth.tone({freq:room?294:220,to:196,vol:.036,dur:.24});
  }
  root.addEventListener('pointerover',point);
  root.addEventListener('focusin',point);
  function draw(now){
    if((launch!==null && now-launch>=930) || (retreat!==null && now-retreat>=exitMs)){
      root.remove();return;
    }
    frame=requestAnimationFrame(draw);
    if(document.hidden)return;
    const dt=min(.08,(now-prev)/1000);
    prev=now;
    const w=root.clientWidth,h=root.clientHeight;
    if(!w||!h)return;
    const ratio=min(devicePixelRatio||1,2,Math.sqrt(2350000/(w*h)));
    const W=Math.round(w*ratio),H=Math.round(h*ratio);
    const tall=w<=h;
    const rect=panel.getBoundingClientRect();
    const top=max(175,h*.30);
    const s=tall?min(w/550,top/455):min(h/735,w/1260);
    const x=tall?w*.5:w*.267,y=tall?top-s*208:h*.425;
    const t=reduced?0:(now-start)/1000;
    const intro=reduced?1:ease(((retreat??now)-start)/1160);
    const out=retreat===null?0:max(0,(now-retreat)/exitMs);
    const closed=ease(out/.26),away=ease((out-.17)/.81),release=ease(out/.55);
    if(retreat!==null){
      panel.style.opacity=String(1-ease(out/.31));
      root.style.opacity=String(1-ease((out-.69)/.31));
    }
    const cut=launch===null?0:(now-launch)/930;
    const rush=ease(cut*1.65),pulse=reduced?0:sin(Math.PI*min(1,(now-change)/850));
    const b=sin(t*1.44)+.25*sin(t*2.88);
    const target=focus?.isConnected?focus:panel.querySelector(room?'.ml-codebox':'.ml-big');
    const k=rect.width/520;
    const aim=target?.getBoundingClientRect();
    const dest=aim?min(470,max(64,(rect.bottom-aim.top-aim.height/2)/k+40)):150;
    if(reduced){
      const key=[W,H,room,dest,rect.bottom].join('/');
      if(key===stillKey)return;
      stillKey=key;
    }
    if(palmY===undefined || reduced)palmY=rect.bottom;
    palmY+=(rect.bottom-palmY)*(1-Math.exp(-dt*10));
    reach+=(dest-reach)*(reduced?1:1-Math.exp(-dt*9));
    look+=((room?1:0)-look)*(reduced?1:1-Math.exp(-dt*4));
    if(cv.width!==W||cv.height!==H||!back){
      cv.width=W;cv.height=H;
      back=sky(W,H,x*ratio,y*ratio,s*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);
    c.drawImage(back,0,0,w,h);
    c.save();
    c.translate(x+(w*.5-x)*rush,y+(h*.5-y)*rush);
    const z=s*(.87+.13*intro+.075*look+1.65*rush)*(1-.58*away);
    c.scale(z,z);
    c.translate(0,55*(1-intro));
    c.save();c.rotate(.018*t);
    for(let i=0;i<28;i++){
      c.rotate(turn/28);
      const u=345+sin(t*.72+i)*12+26*sin(i*31),d=i%4?4:9;
      path(c,i%2?'#160a14':'#ff6237',[u,-d*2,u+d,d,u,d*1.5,u-d,-d]);
    }
    c.restore();
    // Los hombros se hunden y la cabeza se inclina antes de perderse en la bruma.
    c.translate(0,88*away);
    mantle(c,t,b);
    c.translate(6*sin(.61*t)+13*look,-5*b+30*(1-intro)+22*closed);
    c.rotate(-.092+.021*sin(t*.71)+.11*look+.08*rush+.08*closed);
    c.scale(1,1-.08*closed);
    head(c,t,pulse+rush+.18*b,3+look,closed);
    c.restore();
    // Ocultar por completo la silueta antes de revelar al Mergo de la portada.
    if(out)box(c,'rgba(9,8,14,'+ease((out-.26)/.43)+')',0,0,w,h);
    if(tall){
      box(c,fade(c,0,rect.top-65,0,rect.top+65,'#09080e00','#09080ef5'),0,rect.top-65,w,h+65);
    }
    c.save();c.translate(rect.left-105*k*release,palmY+28*k+(1-intro)*h*.4+rush*h*.6+release*(h-palmY+reach*k));
    c.rotate(.18*release);c.globalAlpha=1-release;
    c.scale(k,k);grip(c,520,t,tall?80:reach,pulse);c.restore();
    for(const [a,d,v,f] of dust){
      const py=h*(1-((d+t*(.016+v*.056))%1));
      const px=w*(a+.023*sin(f*62+t*v));
      const size=(.6+v*1.9)*(1+rush*3)*(.8+.2*sin(t*3+62*f));
      if(v>.72)glow(c,px,py,7*size,'#ff23195a');
      path(c,v>.7?'#ffab54':'#f4432a99',[px,py,px+size,py-3*size,px+size*1.4,py]);
    }
    box(c,texture,0,0,w,h);
    if(cut){
      glow(c,w*.5,h*.5,w*rush+1,'#ff1513c0');
      const slit=ease((cut-.46)/.54)*h*.6;
      root.style.clipPath='polygon(0 0,100% 0,100% '+(h*.42-slit)+'px,0 '+(h*.58-slit)+'px,0 '+(h*.58+slit)+'px,100% '+(h*.42+slit)+'px,100% 100%,0 100%)';
      for(const sign of [-1,1]){
        const v=slit*sign;
        path(c,'#ffce87',[0,h*.58+v,w,h*.42+v,w*.4,h*.516+v+sign*7*rush]);
      }
    }
  }
  toll(.66);
  draw(start);
  return {
    setRoom(value){
      if(value===room)return;
      room=value;change=performance.now();focus=null;
      root.classList.toggle('in-room',room);
      toll(.55);
    },
    close(fight){
      if(fight)toll(1.25);
      if(reduced){cancelAnimationFrame(frame);root.remove();return;}
      if(!fight){
        retreat=performance.now();
        panel.inert=true;
        synth.noise({filter:'bandpass',freq:860,to:115,q:.62,dur:1.16,vol:.09,attack:.22});
        synth.tone({type:'sine',freq:98,to:37,dur:1.24,vol:.15,attack:.21});
        return;
      }
      // El combate ya corre. La cortinilla no bloquea la entrada ni la red.
      root.inert=true;
      root.classList.add('ml-launch');
      launch=performance.now();
    }
  };
}
