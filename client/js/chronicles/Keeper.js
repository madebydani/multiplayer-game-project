// Retrato de Vega en tres cuartos. Se dibuja a la resolución del expositor.
import { path, dot, box, fade } from '../art/NightArt.js';
const dark='#101822',rim='#79c5cc',gold='#ffd38a',skin='#d98650';
const {sin,cos,min,max,PI}=Math;
const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x);};

function portrait(c,t,look,study){
  const stroke=(color,w,...xy)=>path(c,color,xy,w);
  const tilt=.075+.128*study+.05*look+.014*sin(t*1.03);
  c.save();
  c.translate(273+study*9,309+4*sin(t*1.43)+study*6);
  c.rotate(tilt);
  // Pelos a contraluz, oreja y sombra proyectada bajo el ala.
  path(c,dark,[-94,-58,78,-50,84,38,53,92,-20,102,-61,81,-93,86,-82,63,-109,65,-97,20,-109,-14]);
  path(c,'#32323c',[-95,-30,-66,18,-64,63,-87,75,-76,53,-100,56,-90,26]);
  path(c,rim,[-106,-22,-99,24,-107,62,-99,55,-92,25]);
  dot(c,'#3b2022',-47,32,28,30);
  dot(c,'#bc6841',-45,31,23,24);dot(c,'#804032',-42,31,12,15);
  path(c,gold,[-64,25,-57,13,-44,11,-54,18]);
  path(c,fade(c,-43,65,84,-20,'#ffc076','#e28b52','#934938'),
    [-44,-16,-6,-58,73,-46,87,9,83,56,63,82,30,96,-10,86,-38,58]);
  path(c,'#72313166',[-43,-19,75,-48,85,9,48,3,17,5,-11,14,-31,39,-40,21]);
  path(c,'#ffcb7c',[-34,54,-8,81,27,93,13,91,-11,88]);
  path(c,'#331e24',[-71,-31,65,-56,78,-27,62,-8,56,-26,20,-3,26,-20,-9,4,-21,34,-28,11,-43,38,-55,2]);
  path(c,'#683732',[-44,-19,-12,-30,-37,3,-32,-14,-52,-2]);
  const open=min(1,Math.abs(sin(t*.81+1.6))*12);
  for(const [x,y,w] of [[15,29,9],[68,24,7]]){
    const shift=2*look+3*study;
    dot(c,'#281921',x+3,y+shift,w,1.1+14*open,-.045);
    if(open>.45){
      dot(c,'#754432',x+5,y+7+shift,w*.62,5*open);
      dot(c,'#ffebb0',x+6,y-5+shift,2.4);
    }
    stroke('#48232a',5,x-10,y-21,x+1,y-23,x+10,y-20+study*4);
  }
  path(c,'#a24a38',[47,35,57,47,45,49]);
  path(c,'#ffca7b',[47,35,47,47,41,46]);
  stroke('#68302a',3,29,66,42,64+study,51,65);
  for(const [x,y] of [[1,49],[11,53],[6,55],[69,43],[75,46]])dot(c,'#a5553b',x,y,1.75);
  // Sombrero de fieltro con cinta de guía y un pequeño broche de pino.
  dot(c,dark,1,-42,158,34,-.03);
  dot(c,'#153346',2,-44,152,29,-.03);
  path(c,dark,[-118,-50,-95,-127,-63,-153,11,-162,73,-148,103,-113,119,-44]);
  path(c,fade(c,-106,-123,91,-63,'#57b0c8','#23739b','#163953'),
    [-111,-51,-89,-123,-59,-147,9,-155,70,-141,97,-109,112,-41]);
  path(c,'#438eaf',[-89,-122,-58,-146,11,-154,69,-140,34,-126,-25,-130]);
  path(c,'#17486a',[-75,-125,-14,-138,52,-132,18,-124,-32,-126]);
  path(c,rim,[-109,-68,-89,-123,-59,-147,-73,-121]);
  path(c,'#122634',[-111,-77,-51,-93,38,-96,105,-83,111,-54,27,-71,-110,-48]);
  stroke('#a46738',4,-103,-69,-42,-83,39,-85,103,-75);
  dot(c,'#173448',1,-53,155,25,-.032);
  path(c,'#3990b3',[-153,-50,-85,-69,0,-77,99,-73,155,-58,71,-62,-27,-60]);
  stroke(rim,3,-149,-52,-86,-70,0,-77,91,-74);
  stroke('#f9ad55',3,-147,-37,-108,-30,-33,-29);
  dot(c,'#624126',-61,-83,17);dot(c,gold,-62,-84,14);
  path(c,'#29515a',[-62,-96,-70,-83,-66,-84,-72,-77,-63,-78,-62,-73,-60,-78,-52,-78,-57,-84,-54,-83]);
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
    // Los dedos oponen presión al pulgar y acompañan el giro de la pieza.
    const grip=1-up;
    c.save();c.translate(-4*grip,12*grip);
    path(c,'#211d21',[-29,45,-45,14,-42,-5,-33,-16,-20,-12,-15,11,3,32,12,40]);
    path(c,'#653d30',[-39,12,-43,3,-30,-12,-21,-10,-20,4,-31,17,-16,37]);
    dot(c,'#9b4f33',-32,0,12,16,.47);
    dot(c,'#ef9959',-31,-4,10,13,.44);
    dot(c,'#ffcb8c',-28,-7,6,7,.4);
    c.restore();
    for(let i=0;i<3;i++){
      const fx=40-i*3-grip*8,fy=6+i*9+grip*4;
      dot(c,'#603428',fx,fy,11,7,-.38);
      dot(c,'#ec995e',fx,fy-2,9,5,-.38);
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
