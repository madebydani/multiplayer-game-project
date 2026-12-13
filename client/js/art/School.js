import { forestGround } from './Forest.js';
import { box, canvas, dot, glow, path, seed, turn } from './NightArt.js';

const ink='#10212a';
const colors={
  classroom:['#597269','#364d48','#a1a48a','#437c71'],
  library:['#765945','#4b3b37','#c2986c','#86533d'],
  gym:['#9b7955','#624934','#d2a773','#53808d'],
  canteen:['#77866e','#425c55','#a3ac86','#9e5e47'],
  lab:['#597078','#344952','#9eaeb0','#566777'],
};
const names={classroom:'AULAS',library:'BIBLIOTECA',gym:'GIMNASIO',canteen:'COMEDOR',lab:'LABORATORIO'};

function make(scene,key,w,h,painter,keep=false) {
  if(!scene.textures.exists(key)) {
    const c=canvas(w,h);
    painter(c);
    scene.textures.addCanvas(key,c.canvas);
    if(!keep) scene.events.once('shutdown',()=>scene.textures.remove(key));
  }
  return key;
}

export function paintCampusGround(scene,map) {
  const {plaza,paths}=map.campus;
  make(scene,'campus_threshold',104,46,c=>{
    box(c,'#202b30',2,3,100,40,5);
    box(c,'#725942',5,5,94,34,4);
    box(c,'#ac8359',8,8,88,26,3);
    for(let i=11;i<96;i+=8) path(c,'#d7ad71',[i,10,i-3,32],1.2);
    path(c,'#302e2e',[46,17,51,13,57,17,51,13,51,28],3);
    path(c,'#ffdea2',[4,5,100,5],2);
  },true);
  const [grass,dirt]=forestGround();
  const r=seed((map.seed^729071)||1);
  const fragments=[];
  for(let i=0;i<1900;i++) {
    const angle=r()*turn;
    const d=plaza.r*Math.sqrt(r());
    const yard=i<930;
    const x=yard?plaza.x+Math.cos(angle)*d:r()*map.width;
    const y=yard?plaza.y+Math.sin(angle)*d*.78:r()*map.height;
    fragments.push({x,y,angle,d:3+r()*8,c:r()});
  }
  const span=512,pad=2;
  for(let y=0;y<map.height;y+=span) for(let x=0;x<map.width;x+=span){
    const w=Math.min(span,map.width-x),h=Math.min(span,map.height-y);
    const key=make(scene,'campus_ground_'+x+'_'+y,w+2*pad,h+2*pad,c=>{
      c.translate(pad-x,pad-y);
      box(c,c.createPattern(grass,'repeat'),x-pad,y-pad,w+pad*2,h+pad*2);
      c.lineCap=c.lineJoin='round';
      for(const trail of paths) {
        const [start,bend,end]=trail;
        c.beginPath();c.moveTo(...start);c.quadraticCurveTo(...bend,...end);
        c.strokeStyle='#253630';c.lineWidth=106;c.stroke();
        c.strokeStyle=c.createPattern(dirt,'repeat');c.lineWidth=92;c.stroke();
        c.strokeStyle='#c992603b';c.lineWidth=12;c.stroke();
      }
      const {x:cx,y:cy,r}=plaza;
      // Una antigua explanada de losas, con bordes rotos que deja atrás la tierra.
      for(let row=-7;row<=7;row++) for(let col=-8;col<=8;col++) {
        const px=cx+col*38+(row%2)*18,py=cy+row*32;
        const rnd=seed(19831+(row+8)*1647+(col+9)*293);
        if(Math.hypot((px-cx)/1.07,(py-cy)*1.23)>r*(.8+rnd()*.23)) continue;
        const d=19+rnd()*14;
        path(c,'#223b3b',[px,py+4,px+5,py,px+d,py+2,px+d+2,py+23,px+3,py+26]);
        path(c,rnd()<.42?'#617872':'#4a6563',[px+2,py+4,px+6,py+2,px+d,py+4,px+d,py+20,px+4,py+22]);
        path(c,'#9b9e7a80',[px+4,py+6,px+7,py+3,px+d-2,py+5],1.2);
        if(rnd()<.46) path(c,ink,[px+d*.51,py+3,px+d*.38,py+11,px+d*.66,py+17,px+d*.64,py+22],1);
      }
      for(const p of fragments) {
        if(p.x<x-14||p.x>x+w+14||p.y<y-14||p.y>y+h+14) continue;
        const {x:u,y:v,d,angle,c:shade}=p;
        if(shade<.43) {
          dot(c,'#182c32',u+2,v+2,d,d*.44,angle);
          dot(c,'#8a9580',u,v,d*.76,d*.31,angle);
        } else {
          c.save();c.translate(u,v);c.rotate(angle);
          path(c,shade<.63?'#c48750':'#669268',[-d,0,0,-d*.35,d,0,0,d*.32]);
          c.restore();
        }
      }
      glow(c,cx,cy,r*.89,'#8db7a42d');
    });
    scene.add.image(x-pad,y-pad,key).setOrigin(0);
  }
}

export function campusFloor(scene,h) {
  const {w,h:height,type}=h;
  return make(scene,'campus_floor_'+type+'_'+w+'_'+height,w,height,c=>{
    const [main,dark,edge]=colors[type];
    const wood=type==='gym'||type==='library';
    const r=seed(w*121+height*97);
    box(c,dark,0,0,w,height);
    const dy=wood?15:35,dx=wood?91:35;
    for(let y=0;y<height;y+=dy) for(let x=-dx;x<w;x+=dx){
      const u=x+(wood && y/dy%2?dx/2:0);
      box(c,type==='canteen'&&(y/dy+x/dx)%2?'#b4a683':main,u+1,y+1,dx-2,dy-2);
      path(c,edge+'82',[u+2,y+dy-5,u+2,y+2,u+dx-4,y+2],1.5);
      if(r()<.27) path(c,dark,[u+11,y+4,u+17,y+dy*.43,u+15,y+dy*.58,u+24,y+dy-3],1);
    }
    for(let i=0;i<w*height/72;i++){
      const x=r()*w,y=r()*height;
      box(c,i%3?ink+'2d':edge+'5a',x,y,2+r()*(wood?16:6),1+r()*2);
    }
    if(type==='gym'){
      c.strokeStyle='#ebd694a5';c.lineWidth=2;
      c.strokeRect(35,34,w-70,height-68);
      c.beginPath();c.arc(w/2,height/2,47,0,turn);c.stroke();
      path(c,'#ead694a5',[w/2,34,w/2,height-34],2);
      for(const x of [37,w-37]){
        box(c,'#864848',x-3,height/2-29,6,58);
        c.beginPath();c.arc(x+(x<60?12:-12),height/2,10,0,turn);c.stroke();
      }
    }
    if(type==='library'){
      box(c,'#623c42',w*.27,height*.37,w*.45,height*.27,5);
      c.strokeStyle='#dda66d82';c.lineWidth=3;c.strokeRect(w*.27+7,height*.37+7,w*.45-14,height*.27-14);
    }
    for(const door of h.doors){
      const x=door.x-h.x+door.w/2,y=door.y-h.y+door.h/2;
      const vertical=door.h>door.w;
      c.save();c.translate(x,y);if(vertical)c.rotate(Math.PI/2);
      box(c,'#252d30',-44,-11,88,22,3);
      for(let i=-40;i<42;i+=9) path(c,'#c7a37588',[i,-8,i+5,7],2);
      c.restore();
    }
  });
}

export function campusRoof(scene,h) {
  const w=h.w+18,height=h.h+18;
  return make(scene,'campus_roof_'+h.type+'_'+w+'_'+height+'_'+h.v,w,height,c=>{
    const r=seed(w*127+height*61+h.v);
    const accent=colors[h.type][3];
    box(c,'#101d27',0,0,w,height,8);
    box(c,'#607b76',4,4,w-8,height-8,6);
    box(c,'#273d47',9,9,w-18,height-18,3);
    const rib=h.type==='gym'?26:19;
    const ridge=height*(h.v?.43:.51);
    for(let x=10;x<w-10;x+=rib){
      const step=Math.min(rib,w-9-x);
      box(c,r()<.48?accent:'#435d61',x,10,step-1,ridge-10);
      box(c,r()<.4?'#344d52':'#2e434e',x,ridge,step-1,height-ridge-11);
      path(c,'#a8b7a16d',[x+2,12,x+2,height-13],1.4);
      for(let i=0;i<5;i++){
        const a=x+r()*step,b=13+r()*(height-26);
        path(c,i%2?'#142d3580':'#b5835782',[a,b,a+5,b-3,a+12,b+3,a+2,b+6]);
      }
    }
    box(c,'#182c36',6,ridge-5,w-12,11,3);
    box(c,'#819687',11,ridge-2,w-22,3,2);
    for(const x of [w*.21,w*.69]) {
      box(c,'#203541',x-4,height*.19-3,62,38,5);
      box(c,'#354e6a',x,height*.19,53,28,2);
      for(let i=2;i<51;i+=13) {
        path(c,'#89b1b1',[x+i,height*.19+2,x+i,height*.19+26],1.5);
      }
      path(c,'#d7e4c695',[x+2,height*.19+3,x+49,height*.19+3],2);
    }
    // Hiedra en las cornisas, con sectores secos entre las manchas.
    for(let i=0;i<120;i++){
      const x=9+r()*(w-18),y=i%2?7+r()*40:height-9-r()*35;
      if(Math.sin(x*.038+h.v)*.5+r()*.65<.27) continue;
      const d=4+r()*10;
      path(c,i%3?'#3b6a4e':'#8b9b64',[x-d,y,x-4,y-d*.5,x+d,y-2,x+d*.38,y+4]);
    }
    c.font='800 16px Trebuchet MS';c.textAlign='center';
    box(c,ink,w/2-62,height-35,124,23,2);
    c.fillStyle='#efe0ad';c.fillText(names[h.type],w/2,height-18);
  });
}

export function campusWall(scene,p,depth) {
  const vertical=p.h>p.w, length=vertical?p.h:p.w;
  const key=make(scene,'campus_brick_'+length,length,16,c=>{
    const r=seed(length*821+7);
    box(c,ink,0,0,length,16,2);
    for(let i=1;i<length-1;i+=17) {
      box(c,r()<.48?'#9c6654':'#775b52',i,1,16,10,2);
      path(c,'#d29e7c',[i+3,2,i+13,2],1);
    }
    box(c,'#4e4b45',2,11,length-4,2);
  },true);
  scene.add.image(p.x+p.w/2,p.y+p.h/2,key).setRotation(vertical?Math.PI/2:0).setDepth(depth);
}

export function schoolFurniture(scene,p,depth) {
  const {w,h,style,v}=p;
  const key=make(scene,'campus_furn_'+style+'_'+w+'_'+h+'_'+v,w,h,c=>{
    const r=seed(v*457+w*29+h);
    const shelf=style==='shelf',mat=style==='mat',steel=style==='counter';
    box(c,ink,0,0,w,h,4);
    box(c,'#424047',2,5,w-4,h-6,3);
    box(c,steel?'#75918a':mat?'#62699a':shelf?'#63483b':'#9f704d',2,2,w-4,h-8,3);
    path(c,'#d2aa84',[4,3,w-6,3],2);
    for(let i=0;i<w*h/33;i++){
      const x=4+r()*(w-8),y=4+r()*(h-12);
      path(c,i%3?'#24363b59':'#e2cb8e6e',[x,y,x+2+r()*6,y-1],1.3);
    }
    if(shelf) for(let y=7;y<h-10;y+=15){
      box(c,'#292d2f',5,y,w-10,11,1);
      for(let x=7;x<w-8;x+=6) box(c,['#d19b61','#8da17e','#a8665d','#b6bbb0'][(x+y+v)%4],x,y+1,5,8,1);
    }
    else if(style!=='bench'&&!mat) for(let x=12;x<w-12;x+=22){
      const y=8+r()*(h-19);
      if(style==='table'||steel) {
        dot(c,'#253238',x,y,7,5);dot(c,'#c3d0be',x,y-1,5,3.8);dot(c,'#9b7758',x+1,y-1,2);
      }else if(r()<.78) {
        path(c,'#f1deb1',[x-6,y-3,x+4,y-6,x+6,y+3,x-5,y+5]);
        path(c,'#6a776a',[x-3,y,x+2,y-2],1);
      }
    }
  },true);
  scene.add.image(p.x+w/2+6,p.y+h/2+8,'shadow').setDisplaySize(w+31,h+25).setAlpha(.68).setDepth(3);
  scene.add.image(p.x+w/2,p.y+h/2,key).setRotation((v-1.5)*.045).setDepth(depth);
}
