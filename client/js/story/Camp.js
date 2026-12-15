import { canvas, box, dot, path, seed, fade, glow } from '../art/NightArt.js';
const dark='#0a1116',rim='#ffb65c';
const sin=Math.sin;
function pine(c,x,y,h,sway,color){
  const w=h*.17;
  c.save();c.translate(x,y);c.transform(1,0,sway,1,0,0);
  path(c,color,[0,-h,w*.42,-h*.58,w*.2,-h*.63,w*.77,-h*.33,w*.43,-h*.41,
    w,-h*.09,w*.12,-h*.19,w*.1,0,-w*.1,0,-w*.12,-h*.18,-w,-h*.07,
    -w*.56,-h*.36,-w*.72,-h*.31,-w*.21,-h*.66,-w*.4,-h*.58]);
  c.restore();
}
function woods(){
  const c=canvas(2400,1440),r=seed(1862);
  c.scale(2,2);c.translate(320,480);
  box(c,fade(c,0,-380,0,96,'#101722','#304650','#718383','#192727'),-320,-480,1200,720);
  glow(c,60,-153,147,'#f5966060');
  dot(c,'#ee8351',60,-153,44);
  for(let i=0;i<195;i++){
    const x=r()*750-260,y=-290+r()*220;
    dot(c,'#fff6bb90',x,y,r()*.58);
    if(i%3===0)box(c,'#0e233230',x,y,20+140*r(),r()*2.5);
  }
  for(let j=0;j<4;j++){
    const floor=-59+39*j;
    for(let x=-320;x<890;x+=6+r()*14){
      const h=35+r()*(104+j*11)+Math.min(116,Math.abs(x-55)*.32);
      pine(c,x,floor,h,0,['#354950','#233a43','#182c35','#0d2028'][j]);
    }
    box(c,fade(c,0,floor-58,0,floor+5,'#718f9200','#77959439'),-320,floor-58,1200,65);
  }
  for(let i=0;i<36;i++){
    const x=r()*940-250;
    if(x>-70 && x<126)continue;
    const w=4+15*r(),lean=(r()-.5)*68;
    path(c,'#0d181eef',[x,54,x+lean,-370,x+w+lean,-370,x+w*1.6,58]);
    for(let j=0;j<9;j++){
      const d=-r()*260, a=x+lean*d/-370;
      const s=j%2?1:-1;
      path(c,'#0d181e',[a,d,a+s*49,d-26,a+s*74,d-65,a+s*46,d-33,a,d-12]);
    }
  }
  path(c,'#101b1f',[-320,5,-102,11,0,26,113,19,260,-10,880,4,880,245,-320,245]);
  for(let i=0;i<1150;i++){
    const x=r()*720-290,y=r()*194+29;
    path(c,i%2?'#203333':'#060f16',[x,y,x+r()*29,y-1,x+6,y+r()*4]);
  }
  return c.canvas;
}

function stump(c){
  path(c,dark,[-50,-3,41,-2,49,47,63,61,24,64,3,69,-60,64,-73,58,-53,47]);
  path(c,'#553025',[-42,2,38,1,45,46,56,57,17,60,-13,64,-61,56,-48,42]);
  for(let i=0;i<9;i++){
    const x=-44+i*10;
    path(c,i%2?'#211a20':'#382026',[x,1,x+7,2,x+4,30,x+i-4,56,x-5,61,x,38,x-3,18]);
    path(c,i>5?'#bc6030':'#633528',[x,6,x+2,29,x-1,39],1.2);
  }
  dot(c,dark,-4,-1,48,13);
  dot(c,'#b1693f',-4,-2,45,10);
  dot(c,'#794128',-4,-2,32,8);
  dot(c,'#c58148',-4,-2,29,6);
}

function flame(c,t,power){
  c.save();c.translate(92,88);
  dot(c,'#1c1517',0,1,55,14);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=47*Math.cos(a),y=11*sin(a);
    path(c,dark,[x-12,y+4,x-9,y-5,x+4,y-8,x+13,y+1,x+6,y+7]);
    path(c,'#a3512c',[x-9,y-5,x+4,y-8,x+10,y-2,x,y-4]);
  }
  glow(c,0,-24,94*power,'#ff630599');
  for(const s of [-1,1]){
    c.save();c.rotate(.22*s);
    box(c,'#2a1819',-39,-8,78,13,3);
    box(c,'#d1451b',-35,-7,68,3);
    dot(c,'#733822',36,-2,6,6);dot(c,'#281821',36,-2,3);
    c.restore();
  }
  for(let j=0;j<3;j++){
    for(let i=0;i<6;i++){
      const phase=t*(5+i*.17)+i*13+j*.81;
      const x=(i-2.5)*(8-j*2)+sin(phase)*2;
      const h=(33+17*sin(phase)+13*sin(t*4+i)+21*(1-Math.abs(x)/24))*(1-j*.26);
      const gust=sin(t*2.7)*6+sin(phase*.5)*7;
      const y=-6;
      c.beginPath();c.moveTo(x-9,y);
      c.bezierCurveTo(x-13,y-h*.33,x+gust+6,y-h*.55,x+gust-4,y-h);
      c.bezierCurveTo(x+gust+17,y-h*.51,x+8,y-h*.4,x+9,y);
      c.fillStyle=['#ec4816','#ff9d28','#fff4a8'][j];c.fill();
    }
  }
  glow(c,0,-15,33,'#fff36fcc');
  for(let i=0;i<54;i++){
    const a=(i*.618+t*(.28+(i%7)*.047))%1;
    const x=sin(i*86)*19+a*(27*sin(i)+16*sin(t*2+i));
    const y=-14-a*(58+(i%9)*11);
    dot(c,i%4?'#f97828':'#ffe991',x,y,(1-a)*1.24,(1-a)*2.1,.42*sin(i+t));
  }
  c.restore();
}

function reader(c,t,power,opening,turn,direction,turningCover,inspect,damaged){
  const line=(color,w,...xy)=>path(c,color,xy,w);
  const skin='#d48659',blue='#21658e',lit='#52b6d6';
  c.save();c.lineJoin=c.lineCap='round';
  // Rodillas adelantadas sobre el borde del tocón, pies en el suelo.
  for(const s of [1,-1]){
    const x=s*17+10, foot=x+5, y=49-4*s;
    line(dark,24,s*12,-10,x,7,foot,y);
    line('#283149',16,s*12,-10,x,7,foot,y);
    line('#52526a',4,x+4,10,foot+5,y-7);
    line(dark,21,foot,y,foot+11,y+3);
    line('#553735',5,foot+2,y-5,foot+12,y-2);
    line(lit,2,foot+2,y-7,foot+7,y-6);
  }
  c.translate(0,sin(t*1.65)*1.2*(1-inspect));
  path(c,dark,[-34,-3,-34,-58,-19,-74,24,-73,40,-45,35,0,4,5]);
  path(c,blue,[-30,-6,-30,-57,-16,-69,20,-68,35,-46,31,-5,4,0]);
  path(c,'#183853',[-26,-50,0,-28,12,-4,-29,-10]);
  line(lit,5,-27,-12,4,-8,30,-12);
  line('#182635',4,7,-54,9,-7);
  for(const s of [-1,1]){
    line(dark,7,s*24,-57,s*23,-21);
    line('#9a6a45',3,s*24,-57,s*23,-21);
  }
  // Cabeza inclinada hacia las páginas y pestañeo.
  c.save();c.translate(7+inspect*4,-87+sin(t*.72)*1.6+inspect*3);
  c.rotate(.105+.018*sin(t*1.2)+.052*sin(turn*Math.PI)+.24*inspect);
  dot(c,dark,0,0,33,32);
  dot(c,'#201e2e',-1,0,29,29);
  dot(c,skin,6,4,23,22);
  dot(c,'#efaa6e',12,6,15,18);
  dot(c,'#ad654c',-19,9,6,7);
  const blink=Math.abs(sin(t*.76+.9));
  for(const x of [1,20]){
    dot(c,dark,x-2*inspect,10+inspect,2.7,Math.max(.5,Math.min(5,blink*43)));
    line('#44262b',2,x-4,2-inspect*3,x+3,3-inspect*(x===20?6:1));
  }
  path(c,'#392432',[10,12,15,13,11,14]);
  line('#8b4937',1.5,9,18,14,18);
  path(c,dark,[-34,-9,-28,-36,-14,-44,16,-44,28,-33,34,-9]);
  path(c,blue,[-30,-11,-24,-34,-12,-40,15,-40,24,-31,30,-11]);
  path(c,'#338fc0',[-15,-39,14,-39,24,-31,27,-17,9,-24]);
  line(lit,6,-27,-22,-1,-25,27,-21);
  dot(c,dark,0,-12,50,12);
  dot(c,'#2c78a7',0,-14,46,9);
  dot(c,'#154869',-1,-11,37,5);
  line('#76c3d6',2,-40,-16,-17,-21,14,-21);
  line(rim,2,26,-7,42,-10,46,-13);
  c.restore();
  // El lomo se desplaza del canto de la tapa al centro del libro abierto.
  const y=-28+sin(t*1.65+.6)-inspect*6, x=9+19*(1-opening), span=38;
  const smooth=v=>{const a=Math.max(0,Math.min(1,v));return a*a*(3-2*a);};
  const page=smooth((turn-.12)/.76), arc=sin(page*Math.PI);
  const edge=-direction*(span-4)*Math.cos(page*Math.PI);
  const board=turningCover || opening<1;
  const angle=Math.PI*opening, fold=-Math.cos(angle)*span;
  const palms=[];
  // La manga y la palma permanecen siempre detrás del libro.
  for(const s of [-1,1]){
    // Primero sube por fuera del canto. No cruza el lomo hasta estar por
    // encima del papel y vuelve al mismo borde antes de bajar la muñeca.
    const active=!board && s===-direction;
    const lift=active?smooth(turn/.16)*(1-smooth((turn-.84)/.16)):0;
    const reach=active?smooth((turn-.16)/.14)*(1-smooth((turn-.53)/.31)):0;
    const grip=x+(s<0?-42:Math.max(0,fold+4*opening));
    const hx=grip+s*4+(x+s*Math.max(-3,s*edge)-grip-s*4)*reach;
    const hy=y+1-(22+arc*3)*lift-(s>0?5*sin(angle):0);
    const elbowX=s*(41+opening*5-17*reach)+5;
    const elbowY=-20-10*reach;
    const arm=[s*25+3,-50,elbowX,elbowY,hx,hy];
    line(dark,18,...arm);line(blue,11,...arm);
    line(lit,2.4,s*28+4,-48,elbowX+s*3,elbowY-2);
    palms.push({s,hx,hy});
  }
  c.save();c.translate(x,y);
  const top=-19+11*opening, bottom=15+8*opening;
  // La hoja se levanta por el lado del lector, nunca atraviesa el cuero.
  if(!board && arc>.001){
    c.beginPath();c.moveTo(0,-6);
    c.quadraticCurveTo(edge*.44-direction*13*arc,-12-arc*19,edge,-17-arc*9);
    c.lineTo(edge,6);c.lineTo(0,18);c.closePath();
    c.fillStyle=damaged?'#765039':'#ffdea1';c.fill();
    if(damaged){
      for(let i=0;i<9;i++)dot(c,'#332624',edge*i/9,-9-arc*12-i*.68,1.6+i%3);
    }
    c.strokeStyle='#8c542d';c.lineWidth=1;c.stroke();
  }
  c.restore();
  // El pulgar sujeta el papel por encima, pero todas las partes de la mano
  // se pintan ANTES de las dos tapas, también durante el retorno.
  for(const {s,hx,hy} of palms){
    dot(c,dark,hx,hy,8,8.5);dot(c,skin,hx,hy,5.5,6);
    line('#ffbe7a',2,hx-2,hy-2,hx+2,hy-2);
    line('#965432',1,hx-2,hy+1,hx+2,hy+1);
    dot(c,skin,hx-s*4,hy+1,2.4,3);
  }
  c.save();c.translate(x,y);
  function cover(width,lift,base){
    path(c,dark,[0,top-2,width,-21-lift,width,base,0,bottom+2]);
    path(c,'#633225',[0,top,width*.93,-18-lift,width*.93,base-2,0,bottom-1]);
    path(c,'#e1b479',[0,top,width*.93,-18-lift,width*.93,-15-lift,0,top+3]);
    line('#c48d4b',1.1,width*.1,bottom-5,width*.83,base-5,width*.83,-11-lift,width*.1,top+6,width*.1,bottom-5);
  }
  cover(fold+4*opening,7*sin(angle),17-5*opening);
  cover(-42,0,17-5*opening);
  line(dark,4,0,top,0,bottom);line('#d3934d',1.2,0,top+1,0,bottom);
  c.translate(-20,1+3*opening);
  c.transform(1,.22*opening,0,1,0,0);
  dot(c,'#b74728',0,0,8,8);
  for(const s of [-1,1])line(dark,1.8,s*2,-2,s*8,-5,s*10,-10);
  path(c,'#ffdea1',[-5,-3,0,-5,5,-3,1,6,-1,6]);
  dot(c,dark,-2,-1,1);dot(c,dark,2,-1,1);
  c.restore();
  glow(c,39,-24,87,'#ff7b2329');
  c.globalCompositeOperation='lighter';
  c.globalAlpha=.52*power;glow(c,61,-5,126*power,'#ffab4659');
  c.restore();
}

export function camp(el){
  const c=el.getContext('2d'), bg=woods(),r=seed(44);
  const grain=canvas(400,400);
  for(let i=0;i<22000;i++)box(grain,i%2?'#ffde9c19':'#02060824',r()*400,r()*400,r()*2,1.3);
  const texture=c.createPattern(grain.canvas,'repeat');
  return (t,zoom,opening,turn,dir,turningCover,inspect=0,damaged=false)=>{
    const w=el.clientWidth,h=el.clientHeight;
    const d=Math.min(devicePixelRatio,1.65,2280/w);
    if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
      el.width=Math.round(w*d);el.height=Math.round(h*d);
    }
    const tall=w<h*.94;
    const unit=tall?Math.min(w/315,h/630):Math.min(w/510,h/381);
    const x=tall?w*.39:w*.22,y=tall?h*.272:h*.583;
    const power=.89+.067*sin(t*11)+.048*sin(t*16.8)+.074*sin(t*4.3);
    c.setTransform(d,0,0,d,0,0);
    box(c,dark,0,0,w,h);
    c.save();
    c.translate(x+(w*.49-x)*zoom,y+(h*.51-y)*zoom);
    c.scale(unit*(1+zoom*1.38),unit*(1+zoom*1.38));c.translate(-11*zoom,27*zoom);
    c.drawImage(bg,-320,-480,1200,720);
    for(let i=0;i<11;i++){
      const a=i<6?-190+i*19:151+(i-6)*18;
      pine(c,a,40,205+(i*157)%153,sin(t*.68+i)*.023,'#0b171c');
    }
    const glimpse=(t+39)%67;
    if(glimpse<2.8 && Math.abs(glimpse-1.6)>.11){
      c.save();c.globalAlpha=.84*sin(Math.PI*glimpse/2.8);
      for(const s of [-1,1])dot(c,'#e45831',-88+s*4,-47,1.9,.85,-s*.38);
      c.restore();
    }
    for(let i=0;i<17;i++)dot(c,'#ffdf89aa',sin(i*56)*162+15*sin(t*.4+i),-72+95*sin(i+t*.1),.6+.5*sin(t+i));
    for(let i=0;i<5;i++){
      const u=(t*.075+.2*i)%1;
      glow(c,84+17*sin(t*.7+i)-u*39,50-171*u,30+u*30,'#b5a68e12');
    }
    c.save();c.globalAlpha=power;
    glow(c,90,69,204,'#ed5d1152');
    c.translate(96,87);c.scale(1,.38);glow(c,0,0,165,'#fe782178');c.restore();
    path(c,'#070d14bd',[-59,57,20,62,-141+34*power,10,-197-14*power,-1]);
    stump(c);reader(c,t,power,opening,turn,dir,turningCover,inspect,damaged);flame(c,t,power);
    for(let i=0;i<95;i++){
      const a=-242+i*5.7,b=131+sin(i*1.7)*8+16*sin(i*.27);
      path(c,dark,[a,b+38,a-7,b-12*sin(i),a+2,b+6,a+10+sin(t+i)*2,b-18,a+8,b+38]);
    }
    c.restore();
    box(c,texture,0,0,w,h);
    box(c,fade(c,0,0,0,h,'#04090f66','#04090f00','#04090f00','#04090fa6'),0,0,w,h);
    if(!tall)box(c,fade(c,w*.35,0,w,0,'#060b1200','#050a12b3','#050a12ca'),w*.35,0,w*.65,h);
    return [x+11*unit,y-27*unit];
  };
}
