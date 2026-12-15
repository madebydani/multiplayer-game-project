// Piezas de la ciudad del 67. Se pintan una vez por variante en coordenadas
// locales, antes de aplicar el giro y la sombra que comparte el escenario.
import { box, dot, fade, path, seed, glow } from './NightArt.js';

const dark = '#090e19';
const steel = ['#222b36','#9caeb2','#49586a','#191c25'];
const glass = ['#0b1420','#43768c','#1d374d','#081521'];

function panel(c,x,y,w,h,colors,r=1) {
  box(c,dark,x,y,w,h,r);
  box(c,fade(c,0,y,0,y+h,...colors),x+.8,y+.8,w-1.6,h-1.6,r*.75);
}

function glassPane(c,x,y,w,h,cracked) {
  panel(c,x,y,w,h,glass,2);
  path(c,'#b8e3fb46',[x+1,y+h*.54,x+w-1,y+h*.21,x+w-1,y+h*.39,x+1,y+h*.7]);
  if (cracked) {
    path(c,'#c2e3edbb',[x+1,y+3,x+w*.63,y+h*.35,x+w*.42,y+h*.54,x+w-2,y+h-1],.7);
    path(c,'#bfe4fb88',[x+w*.42,y+h*.54,x+1,y+h*.62],.6);
  }
}

// Pintura desconchada y pequeños reflejos sobre el contorno ya dibujado.
function wear(c,r,w,h,amount) {
  c.save();
  c.globalCompositeOperation='source-atop';
  for(let i=0;i<w*h*amount;i++) {
    const x=r()*w, y=r()*h, a=.35+r()*.9;
    if(i%11===0) {
      dot(c,'#40191388',x,y,a*1.6,a);
      dot(c,'#cc713d99',x,y+.4,a,.4);
    } else box(c,i%3 ? '#02081852' : '#f5e1b451',x,y,a,.55);
  }
  c.restore();
}

function vehicle(c,w,h,v,bus,r) {
  const burnt=!bus && v===3;
  const paint=bus ? ['#552328','#e69c56','#a84926','#532020'] : [
    ['#422024','#e09d83','#a34238','#41191c'],['#182638','#93b3ca','#476384','#192335'],
    ['#383844','#ebe6cf','#929eaa','#333845'],['#170f11','#764830','#382520','#120f13']
  ][v];
  for(const x of [w*.2,w*.78]) for(const y of [0,h-6]) box(c,dark,x-w*.065,y,w*.13,6,1.8);
  panel(c,1,1.6,w-2,h-3.2,paint,bus?5:9);
  for(const y of [5,h-8]) {
    box(c,'#1a1725',10,y,w-21,3,1);
    const count=bus?9:2;
    const step=(w-22)/count;
    for(let i=0;i<count;i++) box(c,'#607784',11+i*step,y+.5,step-1.4,.85);
    box(c,'#68131d',2.4,y+1,2.4,4,1);
    box(c,burnt?'#52332a':'#ffe6ad',w-6,y+1,3,4,1);
  }
  if(bus) {
    for(let x=28;x<w-25;x+=13) {
      box(c,'#401e2880',x,9,1,h-18);
      box(c,'#fbd59688',x+1,9,.8,h-18);
    }
    for(const x of [32,78,118]) {
      panel(c,x,h/2-10,23,20,steel);
      if(x===78) glassPane(c,x+2,h/2-8,19,16,true);
      else for(let j=-6;j<=6;j+=3) box(c,dark,x+3,h/2+j,17,1.6);
    }
    glassPane(c,w-23,6,16,h-12,true);
    c.fillStyle='#ffecb9'; c.font='900 12px Georgia'; c.fillText('67',10,h/2+4);
  } else {
    panel(c,5,7,10,h-14,paint,3);
    panel(c,w-17,7,13,h-14,paint,4);
    glassPane(c,15,5,10,h-10,false);
    glassPane(c,43,5,12,h-10,true);
    panel(c,24,5,20,h-10,paint,4);
    if(v===2) {
      box(c,dark,31,9,6,16,1);
      box(c,'#4499ff',32,10,4,6);
      box(c,'#ff4245',32,17,4,7);
    }
    if(burnt) {
      box(c,'#0e0e12',17,7,36,h-14,3);
      for(let x=23;x<51;x+=9) box(c,'#694534',x,6,1.5,h-12);
      for(let i=0;i<30;i++) dot(c,'#271a17ad',5+r()*(w-10),6+r()*(h-12),r()*4);
    }
  }
  wear(c,r,w,h,burnt ? .43 : .19);
}

function shop(c,w,h,p,r) {
  const fridge=p.kind==='fridge', medical=p.v===2;
  panel(c,0,0,w,h,steel);
  const count=Math.max(1,Math.round(w/29)), step=(w-4)/count;
  for(let k=0;k<count;k++) {
    const x=2+step*k;
    box(c,dark,x,3,step-1,h-6);
    for(const y of [4,h/2+1]) for(let j=2;j<step-5;j+=5) {
      if(r()<.27) continue;
      const color=medical ? (r()<.4?'#5dbea1':'#d6e2d4') :
        ['#bf5840','#d3ac51','#4696af','#c9dab4'][Math.floor(r()*4)];
      const size=3+r()*(h/2-8);
      box(c,fade(c,x+j,0,x+j+4,0,'#2b1f26',color,'#50373b'),x+j,y,4,size,.5);
      box(c,'#fff2d6ae',x+j+.5,y+1,3,1);
    }
    if(fridge) {
      box(c,'#4e8daf55',x,3,step-1,h-6);
      path(c,'#abe9fd56',[x+1,h-4,x+step-10,4,x+step-4,4,x+7,h-4]);
      box(c,'#e7e4c9',x+1,7,1.3,h-14);
    }
    box(c,'#ced4cd88',x,2,step-1,1);
  }
}

function dumpster(c,w,h,v) {
  panel(c,1,2,w-2,h-4,v ? steel : ['#142c2b','#668772','#305655','#0c2628'],3);
  for(const x of [4,31]) {
    panel(c,x,4,25,22,['#0d191b','#425954','#1b3037','#172026']);
    for(let i=3;i<24;i+=5) {
      box(c,'#6c8385',x+i,7,1,15);
      box(c,dark,x+i+1,7,1.1,15);
    }
    box(c,'#acaa99',x+8,23,9,1.6);
  }
  box(c,dark,32,5,23,9);
  for(let i=0;i<3;i++) dot(c,fade(c,0,5,0,14,'#73808e','#252633','#0e1019'),36+i*7,10,4,4);
  box(c,'#b7ce59',6,16,9,5);
  path(c,'#263421',[7,20,10,17,13,20]);
}

export function paintStreet67(scene,c,p,w,h,base) {
  const r=seed(173+w*31+h*17+(p.v||0));
  const wood=scene.textures.exists('floor') && scene.textures.get('floor').getSourceImage();
  switch(p.kind) {
    case 'car': case 'bus':
      vehicle(c,w,h,p.v||0,p.kind==='bus',r);
      return;
    case 'dumpster': dumpster(c,w,h,p.v); break;
    case 'shelf': case 'fridge': shop(c,w,h,p,r); break;
    case 'sandbag':
      for(let j=0;j<2;j++) for(let x=j?-10:0;x<w;x+=21) {
        const y=j*11+1;
        panel(c,x,y,22,12,['#4a4030','#b9ac86','#887657','#312526'],5);
        path(c,'#51443299',[x+4,y+3,x+6,y+6,x+5,y+9],.7);
        box(c,'#ecd8a680',x+7,y+3,10,.8);
      }
      break;
    case 'bench': case 'table':
      if(!wood) { c.drawImage(base,0,0,w,h); break; }
      c.save();
      if(p.kind==='table') {
        dot(c,dark,w/2,h/2,w/2);
        c.beginPath(); c.arc(w/2,h/2,w/2-1.5,0,Math.PI*2); c.clip();
      } else {
        for(const x of [5,w-10]) panel(c,x,0,5,h,steel);
      }
      for(let y=1;y<h-2;y+=6) {
        box(c,'#201715',0,y,w,6);
        c.drawImage(wood,15,12+y*3,w*2,15,0,y,w,5);
        box(c,'#f8cb8f77',0,y,w,.7);
        for(const x of [7,w-7]) dot(c,dark,x,y+2,.85);
      }
      c.restore();
      if(p.kind==='table') {
        dot(c,'#ece3cc',12,13,4); dot(c,'#402925',12,13,2.7);
        box(c,'#a29878',20,18,8,6);
      }
      break;
    case 'lamp':
      dot(c,dark,22,22,6);
      dot(c,fade(c,18,18,26,26,...steel),22,22,4.7);
      path(c,dark,[22,22,35,12],5);
      path(c,'#939ea7',[22,21,35,11],1.7);
      panel(c,29,6,14,11,steel,4);
      box(c,p.lit?'#ffe9b7':'#162434',31,8,10,7,3);
      if(p.lit) glow(c,36,11,12,'#ffc275aa');
      break;
    case 'flood':
      panel(c,5,6,20,19,steel,3);
      box(c,'#fffada',8,9,14,12,2);
      for(let x=10;x<22;x+=4) box(c,'#4e4b4580',x,9,.9,12);
      glow(c,15,15,15,'#ffcc7caa');
      break;
    default:
      c.drawImage(base,0,0,w,h);
      if(p.kind==='counter') {
        if(p.v && wood) c.drawImage(wood,0,0,Math.min(wood.width,w*2),38,3,3,w*.42,h-10);
        else box(c,fade(c,0,2,0,h-6,'#727a7a','#ded7bc','#838884aa'),4,3,w*.46,h-10);
        for(let x=7;x<w*.4;x+=14) panel(c,x,6,10,8,p.v?steel:glass);
      } else if(p.kind==='crater') {
        for(let i=0;i<13;i++) {
          const a=i*2.4, s=12+r()*16, key='rubble'+i%3;
          if(scene.textures.exists(key)) c.drawImage(scene.textures.get(key).getSourceImage(),w/2+Math.cos(a)*42-s/2,h/2+Math.sin(a)*42-s/2,s,s);
        }
      }
  }
  wear(c,r,w,h,.14);
}
