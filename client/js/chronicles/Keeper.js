// Retrato de Vega en tres cuartos. Se dibuja a la resolución del expositor.
import { path, dot, box, fade } from '../art/NightArt.js';
const dark='#101822',rim='#79c5cc',gold='#ffd38a',skin='#d98650';
const {sin,cos,min,max,PI}=Math;
const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x);};

function portrait(c,t,look,study){
  const tilt=.075+.128*study+.05*look+.014*sin(t*1.03);
  c.save();
  c.translate(273+study*9,309+4*sin(t*1.43)+study*6);
  c.rotate(tilt);
  // Misma cabeza que el superviviente de Historia del monstruo (story/Camp.js),
  // escalada al tamaño del expositor para que sea un único personaje.
  const line=(color,w,...xy)=>path(c,color,xy,w);
  const sdark='#0a1116',sskin='#d48659',blue='#21658e',lit='#52b6d6';
  const inspect=.35*study;
  c.save();c.translate(8,0);c.scale(3.1,3.1);c.lineJoin=c.lineCap='round';
  dot(c,sdark,0,0,33,32);
  dot(c,'#201e2e',-1,0,29,29);
  dot(c,sskin,6,4,23,22);
  dot(c,'#efaa6e',12,6,15,18);
  dot(c,'#ad654c',-19,9,6,7);
  const blink=Math.abs(sin(t*.76+.9));
  for(const x of [1,20]){
    dot(c,sdark,x-2*inspect+look*.6,10+inspect,2.7,Math.max(.5,Math.min(5,blink*43)));
    line('#44262b',2,x-4,2-inspect*3,x+3,3-inspect*(x===20?6:1));
  }
  path(c,'#392432',[10,12,15,13,11,14]);
  line('#8b4937',1.5,9,18,14,18);
  path(c,sdark,[-34,-9,-28,-36,-14,-44,16,-44,28,-33,34,-9]);
  path(c,blue,[-30,-11,-24,-34,-12,-40,15,-40,24,-31,30,-11]);
  path(c,'#338fc0',[-15,-39,14,-39,24,-31,27,-17,9,-24]);
  line(lit,6,-27,-22,-1,-25,27,-21);
  dot(c,sdark,0,-12,50,12);
  dot(c,'#2c78a7',0,-14,46,9);
  dot(c,'#154869',-1,-11,37,5);
  line('#76c3d6',2,-40,-16,-17,-21,14,-21);
  line('#ffb65c',2,26,-7,42,-10,46,-13);
  c.restore();
  c.restore();
}

function sleeve(c,ax,ay,bx,by,w,h){
  c.save();c.translate(ax,ay);c.rotate(Math.atan2(by-ay,bx-ax));
  const l=Math.hypot(bx-ax,by-ay);
  path(c,dark,[-w*.69,-w*.49,0,-w,l+6,-h,l+10,h,l*.33,w,-3,w,-w*.72,w*.4]);
  path(c,fade(c,0,-w,0,w,'#378db1','#215378','#152d46'),[-w*.55,-w*.4,2,7-w,l,-h+6,l,h-6,l*.32,w-7,1,w-7,-w*.55,w*.32]);
  path(c,'#143148',[5,w-6,l*.38,-5,l*.23,w*.46,l*.7,w*.26,l*.55,w-12]);
  path(c,'#74b7be',[0,7-w,l,-h+6,l*.45,-h+9]);
  c.restore();
}

export function keeper(){
  let current=null,pending=null,changed=-10,origin=0;
  const phase=t=>smooth((t-changed)/.31);
  const raised=t=>origin*(1-phase(t))+smooth((t-changed-.32)/.54);
  function choose(piece,t,still){
    origin=raised(t);pending=piece;changed=t;
    if(still){current=piece;changed=-10;}
  }

  function torso(c,t,look,scarf){
    const breathe=3*sin(t*1.43);
    c.save();c.translate(0,breathe);
    // Mochila y correas de cuero.
    box(c,dark,104,371,119,192,33);box(c,'#603e30',113,378,98,159,27);
    path(c,'#a66a42',[116,401,133,381,191,382,154,390,129,428,115,471]);
    path(c,dark,[139,549,144,412,192,362,306,354,378,391,403,552]);
    path(c,fade(c,160,397,359,544,'#3e94ad','#23618a','#172f44'),[151,543,153,419,199,368,303,361,371,398,390,551]);
    path(c,'#193d57',[182,444,311,480,368,452,310,519,237,489,193,541]);
    path(c,'#5494a0',[181,463,251,485,306,488,281,494,202,482]);
    for(const x of [211,345]){
      path(c,dark,[x-14,380,x+15,378,x+11,548,x-10,546]);
      path(c,'#79472e',[x-9,382,x+9,382,x+6,542,x-6,541]);
      box(c,'#d7a862',x-11,445,23,18,3);box(c,dark,x-6,449,13,10);
    }
    path(c,dark,[302,409,309,519],5);
    path(c,dark,[170,367,227,346,351,358,329,422,301,447,225,414,194,408]);
    path(c,scarf?'#bb2d32':'#367da2',[181,371,242,354,347,365,319,420,297,435,225,406]);
    path(c,scarf?'#661a31':'#1c496d',[194,373,256,393,321,403,296,426,236,402]);
    if(scarf){
      path(c,'#9b172c',[238,400,272,412,256,512,242,497,229,510]);
      path(c,'#ed5939',[239,410,252,433,240,479]);
    }
    c.restore();
    portrait(c,t,look,.85-.65*raised(t)+(current ? .33 : 0));
  }

  function hands(c,t){
    const up=raised(t);
    if(phase(t)===1)current=pending;
    const activity=sin(PI*smooth((t-changed)/.9));
    const x=442+12*up+sin(t*.83)*2, y=519-140*up+sin(t*1.44)*2-5*activity;
    // Codo apoyado en la mesa, muñeca que gira para mostrar el grabado.
    const ex=366+36*up,ey=520+5*(1-up);
    sleeve(c,361,416,ex,ey,37,35);
    dot(c,'#160d0a8c',ex,552,65,13);
    sleeve(c,ex,ey,x-6,y+34,36,26);
    c.save();c.translate(x,y);c.rotate(-.16+up*.22+.05*sin(t*.9));
    dot(c,dark,0,20,37,37);dot(c,'#603731',0,17,32,32);
    // Palma debajo de la pieza (no por delante): la pieza descansa sobre ella.
    dot(c,'#2a1713',0,34,41,20);dot(c,'#a25a38',0,33,37,16);
    for(let i=0;i<3;i++)dot(c,skin,27+i*5,4-i*11,9,13);
    if(current){
      c.save();c.scale(.83+.17*up,.09+.91*up);
      c.drawImage(current.image,-56,-66,112,112);
      if(current.metal && t-changed<1.17){
        const u=155*(t-changed-.76);
        c.beginPath();c.arc(0,-10,50,0,2*PI);c.clip();
        box(c,fade(c,u-18,0,u+18,0,'#fff6b100','#fff6b154','#fff6b100'),-58,-66,116,112);
      }
      c.restore();
    }else{
      dot(c,dark,0,-8,47);dot(c,gold,0,-8,42);dot(c,'#222f32',0,-8,37);
      for(let i=0;i<16;i++){
        const a=i*PI/8;
        dot(c,gold,31*cos(a),31*sin(a)-8,i%4?1:2.5);
      }
      path(c,'#f1623b',[-5,-12,19,-34,5,-4]);path(c,gold,[-5,-12,-19,18,5,-4]);
      dot(c,skin,0,-8,4);
    }
    // Agarre en pinza: el pulgar cae sobre el borde izquierdo de la pieza y
    // tres dedos la rodean por la derecha, con las puntas sobre la cara.
    const grip=1-up;
    const ink='#2a1713',shade='#8f4a30',lite='#ef9959';
    // Pulgar.
    c.save();c.translate(-47+6*grip,12+6*grip);c.rotate(.55);
    dot(c,ink,0,0,15,21);dot(c,shade,0,1,12,18);dot(c,lite,-1,-3,10,15);dot(c,'#ffcb8c',-2,-8,5,7);
    path(c,'#8f4a3088',[-8,6,0,10,8,6],1.4);
    c.restore();
    // Índice, corazón y anular.
    for(let i=0;i<3;i++){
      const fx=44-i*4-grip*8,fy=-4+i*15+grip*4,r=-.12+i*.3;
      dot(c,ink,fx,fy,15,8.5,r);
      dot(c,shade,fx,fy,13,7,r);
      dot(c,lite,fx-1,fy-2,11,5,r);
      dot(c,'#ffd9a8',fx-7,fy-2,3,2,r);
    }
    c.restore();
    // La otra mano mantiene el mapa abierto.
    dot(c,'#180f0c99',233,568,118,20);
    sleeve(c,175,423,164,534,46,41);
    sleeve(c,166,534,275,552,42,29);
    box(c,dark,262,526,27,52,7);
    path(c,'#704336',[275,532,304,530,348,541,348,558,303,572,278,568]);
    for(let i=0;i<4;i++){
      const dx=6*sin(t*.88+i*.3)-activity*(10-i*2);
      dot(c,'#382326',333-i*4,542+i*8,22+dx,7,.16);
      dot(c,'#e59960',334-i*4,541+i*8,20+dx,5,.16);
    }
    path(c,'#35282a',[278,531,315,527,329,535,319,564,295,571,275,562]);
    path(c,'#724334',[281,536,308,532,321,537,297,542]);
  }
  return {choose,torso,hands};
}
