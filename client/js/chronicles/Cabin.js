// El refugio del mirador. La escena usa la mesa como plano común de apoyo.
import { canvas, seed, dot, path, fade, box, glow } from '../art/NightArt.js';
import { keeper } from './Keeper.js';
const {sin,cos,min,max}=Math;
const ink='#10171c',honey='#ffb556';

function pine(c,x,y,h,color,r){
  path(c,color,[x,y-h,x-h*.032,y,x+h*.027,y]);
  for(let i=0;i<17;i++){
    const u=h*(.014+i*.007)*(.65+.6*r()),v=y-h+i*h*.053;
    path(c,color,[x,v,x+u,v+h*.154,x+u*.44,v+h*.136,x+u*.92,v+h*.19,
      x-u*.95,v+h*.161,x-u*.46,v+h*.14,x-u,v+h*.156]);
  }
}

function outdoors(c,r){
  box(c,fade(c,0,-160,0,490,'#091625','#284157','#768371','#e3a571'),-1200,-1300,2600,2000);
  glow(c,384,146,265,'#ffb16e66');dot(c,'#f3a561',384,146,88);
  for(let i=0;i<90;i++){
    const x=r()*900-150,y=r()*250;
    path(c,'#27344530',[x,y,x+r()*189,y-4,x+14,y+3]);
  }
  for(let j=0;j<3;j++){
    const line=[-1200,440];
    for(let i=-13;i<20;i++){
      const x=42*i,y=177+58*j+58*sin(.011*x+2*j)+r()*46;
      line.push(x,y);
    }
    path(c,['#395566','#24434f','#172b37'][j],[...line,1400,450]);
  }
  box(c,fade(c,0,330,0,475,'#466778','#172935'),-900,330,2000,235);
  for(let i=0;i<130;i++){
    const x=r()*1100-250,y=332+r()*134;
    path(c,Math.abs(x-382)<52?'#ffbf6a66':'#aac6bf38',[x,y,x+r()*50,y-1,x+6,y+1.5]);
  }
  for(let j=0;j<2;j++)for(let x=-610;x<900;x+=8+19*r()){
    const y=451+55*j,high=69+133*r()+max(0,200-x)*.74+max(0,x-405)*.8;
    pine(c,x,y,high,j?'#0c1a21':'#1a3037',r);
  }
  for(const x of [44,507])pine(c,x,479,446,ink,r);
}

function timber(c,x,y,w,h,r){
  box(c,ink,x-5,y-4,w+10,h+9);
  box(c,fade(c,x,y,x+w,y,'#41281f','#241c1c','#141419'),x,y,w,h);
  box(c,'#ce865144',x,y,3,h);
  for(let i=0;i<58;i++){
    const u=x+w*r(),v=y+h*r();
    path(c,i%2?'#0c0b115e':'#ffb46414',[u,v,u+2,v-52,u+3,v+89]);
  }
  for(let i=0;i<7;i++)dot(c,ink,x+9,y+i*138,4);
}

function desk(c,r){
  // Todas las juntas de la mesa convergen en el mismo punto de fuga.
  box(c,fade(c,0,506,0,798,'#36221c','#78422a','#2e1d1b','#170f13'),-1200,506,4200,1600);
  for(let i=-15;i<22;i++){
    const x=289+i*141;
    path(c,'#160d1099',[x,506,x+i*1100,1890],5);
    for(let j=0;j<36;j++){
      const u=x+r()*135,v=506+r()*340;
      const k=(u-289)/181;
      path(c,j%3?'#1c0c1133':'#ffbf6d24',[u+k*(v-506),v,u+k*(v-452),v+54,u+k*(v-506)+r()*9,v]);
    }
  }
  // Mapa plegado, curvas de nivel y recorrido de tinta.
  path(c,'#1c1011aa',[158,641,202,550,373,522,509,599,354,661]);
  path(c,fade(c,151,549,442,628,'#f6cf89','#cb9558','#805133'),[152,627,196,541,377,519,496,592,350,650]);
  c.save();c.clip();
  for(let i=0;i<15;i++){
    c.strokeStyle='#6b462d85';c.lineWidth=1.5;c.beginPath();
    c.ellipse(348,579,45+i*9,13+i*5,-.31,0,Math.PI*2);c.stroke();
  }
  path(c,'#88552b77',[300,520,298,605,332,656,306,593]);
  c.setLineDash([6,6]);path(c,'#9b3525',[202,603,258,579,290,608,377,584,403,557],3);
  c.restore();
  path(c,'#8a301e',[374,570,388,587,381,579,376,589,388,572],3);
  c.save();c.translate(-29,21);
  for(let i=0;i<4;i++){
    const x=408+i*3;
    path(c,'#210f0eb0',[x,654-i*6,x+153,623-i*6,x+172,669-i*6,x+26,702-i*6]);
    path(c,i%2?'#c08851':'#af7949',[x,651-i*6,x+153,620-i*6,x+172,666-i*6,x+26,699-i*6]);
  }
  path(c,'#6a432c',[418,633,505,646,569,603],2);
  dot(c,'#631821',503,646,19,10);dot(c,'#c83b24',502,643,17,8);
  path(c,'#ff8752',[490,642,499,636,508,638]);
  c.restore();
}

function lamp(c,t,fire){
  c.save();c.translate(86,595);
  dot(c,'#170b08ad',3,5,85,18);
  c.lineCap='round';
  c.strokeStyle=ink;c.lineWidth=8;c.beginPath();c.arc(0,-153,39,Math.PI,2*Math.PI);c.stroke();
  path(c,ink,[-48,-31,-59,-102,-44,-133,41,-133,58,-103,48,-31]);
  box(c,'#733619',-39,-121,77,91,15);
  box(c,fade(c,0,-112,0,-24,'#c15721','#ffb43d','#ffdb78'),-33,-112,66,86,17);
  glow(c,0,-70,127,'#ff8800c2');
  dot(c,'#fff2ad',0,-53,18,23);
  path(c,'#fff7c0',[-16,-60,2+sin(t*5)*5,-70-34*fire,15,-52]);
  for(const s of [-1,1]){
    path(c,'#4e2c1f',[s*36,-111,-s*34,-25],4);
    path(c,'#ffe7aaab',[s*28,-100,s*27,-71,s*22,-91]);
  }
  path(c,ink,[-54,-119,-38,-135,-20,-140,-14,-158,14,-158,20,-140,40,-135,54,-119,44,-111,-47,-111]);
  path(c,'#874329',[-48,-120,-29,-131,34,-128,44,-119]);
  path(c,'#ed9841',[-52,-115,42,-116,-17,-112]);
  path(c,ink,[-59,3,-50,-15,-40,-23,-43,-35,44,-35,40,-24,52,-15,59,3,44,10,-44,10]);
  path(c,'#995129',[-45,-15,-37,-22,36,-22,48,-15]);
  box(c,'#dd943b',-42,-34,86,4);
  dot(c,'#95603a',0,-10,10,9);dot(c,'#38241b',0,-9,6);
  glow(c,0,-75,224,'#ff8b193e');c.restore();
}

export function cabin(el){
  const c=el.getContext('2d'),actor=keeper();
  const rnd=seed(592),grain=canvas(256);
  for(let i=0;i<7200;i++)box(grain,rnd()<.54?'#ffedb822':'#07081526',rnd()*256,rnd()*256,rnd()*2,rnd()*2);
  const texture=c.createPattern(grain.canvas,'repeat');
  const drops=Array.from({length:113},()=>[rnd(),rnd(),rnd()]);
  let w,h,s,x,y,base,wood,table,board,layoutKey;
  function layout(rect){
    if(!el.clientWidth||!el.clientHeight)return;
    const ratio=min(2,devicePixelRatio||1,Math.sqrt(2950000/(el.clientWidth*el.clientHeight)));
    const key=[el.clientWidth,el.clientHeight,ratio,rect.x,rect.y,rect.w,rect.h].join('/');
    if(layoutKey===key)return;
    layoutKey=key;
    w=el.width=Math.round(el.clientWidth*ratio);h=el.height=Math.round(el.clientHeight*ratio);
    if(!w||!h)return;
    const narrow=el.clientWidth<=el.clientHeight*1.05;
    board={x:rect.x*ratio,y:rect.y*ratio,w:rect.w*ratio,h:rect.h*ratio};
    const area=narrow?w:board.x;
    s=min(area/542,(narrow?board.y/603:h/711));
    x=area*.5-267*s;
    y=narrow?board.y-584*s:board.y+board.h-618*s;
    const layer=()=>{
      const a=canvas(w,h);a.translate(x,y);a.scale(s,s);return a;
    };
    const r=seed(1421);
    base=layer();outdoors(base,r);
    wood=layer();
    // Ventana encastrada, montantes y alféizar.
    for(const u of [-100,484])timber(wood,u,-535,78,1010,r);
    timber(wood,108,-535,19,1006,r);
    box(wood,ink,-1200,437,3200,150);
    box(wood,'#643823',-1200,440,3200,8);
    box(wood,'#2d1f1b',-1200,454,3200,15);
    box(wood,'#241919',526,-1450,3500,2100);
    for(let i=0;i<18;i++)timber(wood,532+i*95,-815,92,1395,r);
    box(wood,ink,-1200,-1000,3500,1009);
    for(let i=0;i<6;i++){
      const v=-44-i*54;
      box(wood,'#251e1a',-1050,v,3400,49);
      for(let j=0;j<90;j++){
        const u=r()*1280-145,b=v+r()*47;
        path(wood,'#b7714421',[u,b,u+r()*160,b-1,u+22,b+2]);
      }
    }
    box(wood,'#2c201f',-1200,7,3500,13);
    table=layer();desk(table,r);
  }
  function draw(t,{angle,scarf}){
    if(!base||!w||!h)return;
    c.setTransform(1,0,0,1,0,0);
    c.drawImage(base.canvas,0,0);
    c.save();c.translate(x,y);c.scale(s,s);
    for(const [a,b,d] of drops){
      const v=((b+t*(.4+d*.48))%1)*530-75,u=a*1150-600-v*.15;
      path(c,'#c4eef237',[u,v,u-4,v+17*d+4],1.3);
    }
    c.restore();c.drawImage(wood.canvas,0,0);
    c.save();c.translate(x,y);c.scale(s,s);
    actor.torso(c,t,angle,scarf);
    c.restore();c.drawImage(table.canvas,0,0);
    const fire=1+.07*sin(t*7.7)+.043*sin(t*11.88)+.031*sin(t*17);
    c.save();c.translate(x,y);c.scale(s,s);
    glow(c,100,558,420*fire,'#ff8e2840');
    actor.hands(c,t);
    lamp(c,t,fire);
    glow(c,142,483,337*fire,'#ff9e3538');
    for(const [a,b,d] of drops.slice(0,42)){
      const u=42+a*455+sin(t*.6+5*b)*18,v=586-((b+t*.024)%1)*410;
      dot(c,'#ffe4a47d',u,v,1.5*d+.25);
    }
    c.restore();
    // Sombra de contacto de la caja y caída de luz hacia las esquinas.
    dot(c,'#140b09bf',board.x+board.w*.53,board.y+board.h,board.w*.54,16*s);
    box(c,fade(c,0,0,0,h,'#090d1470','#00000000','#00000000','#00000000','#09050988'),0,0,w,h);
    box(c,texture,0,0,w,h);
  }
  return {layout,draw,choose:actor.choose};
}
