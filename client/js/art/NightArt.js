/**
 * HUNTED — materiales e ilustraciones del escenario.
 * Se pintan una vez al arrancar. La semilla es exclusivamente visual.
 * Las coordenadas de las piezas se expresan en unidades de juego.
 */
export const turn = Math.PI * 2;
export function seed(n) {
  return () => {
    n ^= n << 13; n ^= n >>> 17; n ^= n << 5;
    return (n >>> 0) / 4294967296;
  };
}
export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c.getContext('2d');
}
export function box(c, color, x, y, w, h, r = 0) {
  c.fillStyle = color;
  if (!r) c.fillRect(x,y,w,h);
  else {
    c.beginPath();
    if (c.roundRect) c.roundRect(x,y,w,h,r);
    else c.rect(x,y,w,h);
    c.fill();
  }
}
export function dot(c,color,x,y,a,b=a,angle=0) {
  c.beginPath(); c.ellipse(x,y,a,b,angle,0,turn); c.fillStyle=color; c.fill();
}
export function path(c,color,xy,width=0) {
  c.beginPath(); c.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2) c.lineTo(xy[i],xy[i+1]);
  if(width) { c.strokeStyle=color; c.lineWidth=width; c.stroke(); }
  else { c.closePath(); c.fillStyle=color; c.fill(); }
}
export function fade(c,x,y,u,v,...colors) {
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s)); return g;
}
export function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  box(c,g,x-r,y-r,2*r,2*r);
}
function grit(c,r,w,h,n) {
  c.save(); c.globalCompositeOperation='source-atop';
  for(let i=0;i<n;i++) box(c,r()<.45?'#ffecc321':'#030c2029',w*r(),h*r(),r()*2+.3,r()+.25);
  c.restore();
}

// Hoja apuntada con dos planos de luz.
export function leaf(c,x,y,a,l,w,color,edge) {
  const dx=Math.cos(a),dy=Math.sin(a), X=x+l*dx,Y=y+l*dy;
  const u=x+l*.48*dx,v=y+l*.48*dy;
  path(c,color,[x,y,u-dy*w,v+dx*w,X,Y,u+dy*w*.75,v-dx*w*.75]);
  if(edge) path(c,edge,[x,y,u+dy*w*.75,v-dx*w*.75,X,Y]);
}

const crowns=[
  ['#06151e','#092c34','#105053','#197267','#3d9b7c','#7acea0','#c1f5ba'],
  ['#091822','#0c3636','#145341','#277250','#509654','#8ac766','#e0ed91'],
  ['#071729','#112d42','#15455d','#206478','#328796','#71b6b0','#c1e6c6'],
  ['#171728','#272c36','#494936','#787237','#ac9139','#deb454','#ffe4a0']
];
function crown(c,v,r,small) {
  const pine=!small && v%2===0;
  const col=crowns[v];
  c.translate(100,100);
  // Núcleo opaco que conserva el escondite bajo el follaje.
  dot(c,col[0],0,2,70,69);
  const tiers=pine?5:3;
  for(let j=0;j<tiers;j++) {
    const radius=1-j/(tiers+.48), n=(pine?15:11)-j*2;
    dot(c,'#041222aa',0,4,radius*69,radius*68);
    for(let i=0;i<n;i++) {
      const a=(i+r()*.45)*turn/n+j*1.35;
      const extent=(79+r()*18)*radius;
      const light=Math.round(j/tiers*1.7+.3-.56*Math.sin(a)-.4*Math.cos(a));
      const k=Math.max(1,Math.min(4,light+1));
      c.save();c.rotate(a);
      if(pine) {
        const w=extent*.24;
        path(c,col[0],[0,0,extent*.72,-w,extent,0,extent*.7,w]);
        path(c,col[k],[2,0,extent*.73,-w*.82,extent,0,extent*.66,w*.77]);
        for(let q=0;q<15;q++) {
          const s=q/15, x=s*extent*.9, l=extent*(.33-.19*s)*(r()*.4+.8);
          for(const d of [-1,1]) {
            const b=d*(.37+(1-s)*.4+r()*.36);
            const t=Math.min(5,k+(q%3===0?1:0)+(d===1?-1:0));
            leaf(c,x,0,b,l,extent*.054,col[t],col[t+1]);
            leaf(c,x+l*.4,d*3*radius,b*1.4,l*.54,extent*.03,col[t+1]);
          }
        }
        leaf(c,extent*.53,0,0,extent*.5,w*.22,col[k],col[k+1]);
      } else {
        const x=extent*.71, rad=small?extent*.38:extent*.32;
        dot(c,col[0],x,2,rad*1.06,rad*1.12);
        dot(c,col[k-1],x,-1,rad,rad);
        for(let q=0;q<53;q++){
          const b=q*2.4, f=Math.sqrt(1-q/54), u=x+Math.cos(b)*rad*f*.82, y=Math.sin(b)*rad*f*.88;
          const tone=Math.max(0,Math.min(5,k+Math.floor(1.7*r()+1.3*(1-f)-.9-.6*Math.sin(a+b))));
          leaf(c,u,y,b*.8+r()*.46,rad*(r()*.36+.32),rad*.21,col[tone],col[tone+1]);
          if(q%8===0) dot(c,col[tone+1],u,y,rad*.084);
        }
      }
      c.restore();
    }
  }
  for(let i=0;i<17;i++) leaf(c,0,0,i*2.4,8+r()*12,4,col[4],col[5]);
  if(small) for(let i=0;i<7;i++) {
    const a=turn*r(),x=Math.sin(a)*58,y=Math.cos(a)*57;
    for(let q=0;q<4;q++){
      const X=x+r()*11,Y=y+r()*10;
      dot(c,'#241033',X,Y+2,4.7); dot(c,v===1?'#ff8b67':'#c591fd',X,Y,3.8);
      dot(c,'#fff2bb',X-.9,Y-1,1.5);
    }
  }
}
function deadTree(c,r) {
  c.translate(100,100);
  function twig(x,y,a,l,w,n){
    const u=x+Math.cos(a)*l,v=y+Math.sin(a)*l;
    const nx=Math.sin(a)*w,ny=-Math.cos(a)*w;
    path(c,'#120f1b',[x-nx,y-ny,x+nx,y+ny,u+nx*.65,v+ny*.65,u-nx*.65,v-ny*.65]);
    path(c,'#54383a',[x,y,x+nx*.82,y+ny*.82,u+nx*.4,v+ny*.4,u,v]);
    path(c,'#9b6150',[x+nx*.73,y+ny*.73,u+nx*.54,v+ny*.54],w*.17);
    if(n===0) return;
    twig(u,v,a+(r()-.5)*1.3,l*.75,w*.64,n-1);
    if(r()<.85) twig(u,v,a+(r()>.5?1:-1)*(.5+r()*.85),l*.59,w*.46,n-1);
  }
  for(let i=0;i<9;i++) twig(0,0,i*turn/9+r()*.33,23+r()*8,8,4);
  dot(c,'#291e26',0,0,12); dot(c,'#0e1221',0,0,7);
}
function stone(c,v,r){
  const tone=[['#243648','#405468','#657c89','#93b3b0'],['#253642','#425764','#597876','#94a892'],['#292944','#464b68','#74789a','#a7b3cd']][v];
  const points=[];
  for(let i=0;i<9;i++) {
    const a=turn*i/9,d=25+5*r();
    points.push([32+Math.cos(a)*d,32+Math.sin(a)*d]);
  }
  path(c,'#0b1524',points.flat()); c.save();c.clip();
  const top=points.map(([x,y])=>[x*.66+7,y*.66+5]);
  for(let i=0;i<9;i++) {
    const j=(i+1)%9;
    path(c,tone[[1,0,0,1,1,2,3,2,2][i]],[...points[i],...points[j],...top[j],...top[i]]);
    path(c,'#152c3988',[...points[i],...top[i]],1);
  }
  path(c,fade(c,9,10,35,43,tone[3],tone[2]),top.flat());
  path(c,'#c7e9dc99',top.slice(4,9).flat(),1.7);
  path(c,'#2a405a',[...top[2],28,33,30,30,23,25],1.3);
  grit(c,r,64,64,160);
  for(let i=0;i<34;i++) dot(c,i%3?'#466452':'#8daa58',9+r()*12,12+r()*18,.6+r()*2);
  c.restore();
}

function roof(c,v,r) {
  const tile=v===0?['#301d29','#723439','#aa5140','#e88454']:v===1?['#101427','#26334d','#3a5872','#7fa1b4']:['#102531','#214448','#336865','#75a998'];
  box(c,'#131522',1,1,398,298,8);
  box(c,fade(c,0,0,0,296,'#ad8455','#704435','#332436'),5,4,390,290);
  function face(x,y,w,h,top,dark){
    c.save(); c.translate(x,y);
    const d=(w-top)/2;
    path(c,tile[0],[0,0,w,0,w-d,h,d,h]); c.clip();
    for(let j=0;j<Math.ceil(h/14);j++){
      const Y=j*14-2;
      for(let X=(j%2?-13:0); X<w; X+=26){
        const y=Y+r()*1.7, k=r();
        box(c,tile[0],X,y-1,26,22,3);
        box(c,fade(c,0,y,0,y+20,tile[1],tile[2],tile[1]),X+.8,y,24.6,20,2);
        box(c,tile[3],X+1,y+1,23,1.6);
        box(c,'#f9ecc72b',X+2,y+2,2,13);
        if(k<.34) box(c,'#080d252e',X,y,26,20);
        for(let k=0;k<4;k++)box(c,'#0b0c202a',X+3+r()*20,y+3+r()*9,.8,r()*10);
        if(r()<.09)path(c,tile[0],[X+8,y,X+13,y+3,X+11,y+4,X+18,y+8,X+12,y]);
      }
    }
    box(c,fade(c,0,0,0,h,'#03091850','#03091800','#92d9ff19'),0,0,w,h);
    box(c,'rgba(4,9,24,'+dark+')',0,0,w,h);
    c.restore();
  }
  face(7,7,386,143,100,.04);
  c.save(); c.translate(400,300); c.rotate(Math.PI);face(7,7,386,143,100,.32);c.restore();
  c.save();c.translate(7,293);c.rotate(-Math.PI/2);face(0,0,286,143,0,.18);c.restore();
  c.save();c.translate(393,7);c.rotate(Math.PI/2);face(0,0,286,143,0,.47);c.restore();
  for(const [x,y,u,w] of [[6,6,150,150],[6,294,150,150],[394,6,250,150],[394,294,250,150],[150,150,250,150]]){
    const d=Math.hypot(u-x,w-y); c.save(); c.translate(x,y); c.rotate(Math.atan2(w-y,u-x));
    box(c,'#0d0e2199',-1,-5,d+4,15,3);
    box(c,fade(c,0,-6,0,6,tile[0],tile[3],tile[2],tile[1],tile[0]),-1,-6,d+2,12,2);
    for(let t=10;t<d;t+=18) {box(c,tile[0],t,-6,1.7,12);box(c,tile[3],t+2,-4,1,6);}
    c.restore();
  }
  for(let i=0;i<66;i++){
    const x=r()*380+10,y=r()<.5?7+r()*19:270+r()*21;
    for(let n=0;n<12;n++) dot(c,n%3?'#1937349e':'#7993439f',x+r()*13-7,y+r()*9-4,r()*3.8);
  }
  path(c,'#040b1e80',[293,47,334,47,375,88,365,110,336,113,293,74]);
  box(c,'#221b25',289,38,47,46,3);
  box(c,fade(c,0,38,0,84,'#be8864','#67413c'),292,40,41,38);
  box(c,'#1c1521',298,46,29,25);
  box(c,'#eead78',292,40,41,3);
  for(let i=0;i<4;i++)box(c,'#281e27',292+i*11,41,1,5);
  grit(c,r,400,300,3700);
}

// Cerámica, madera, mampostería y pequeñas piezas de metal.
function boards(c,w,h,r,burnt){
  box(c,'#141422',0,0,w,h);
  for(let y=0;y<h;y+=16) for(let x=-(y%32?32:0);x<w;x+=64){
    box(c,fade(c,0,y,0,y+16,...(burnt?['#544144','#423339','#292531']:['#a76d47','#8d5337','#643b30'])),x,y,63,15);
    box(c,'#ffc09166',x+1,y+.3,61,1);
    for(let i=0;i<14;i++) box(c,i%5?'#190f182e':'#ffe79622',x+r()*31,y+2+r()*13,r()*32,.85);
    for(const xx of [x+3,x+59]) dot(c,'#1a1721',xx,y+7,1);
    if(r()<.4)dot(c,'#230f1b6e',x+28,y+9,4,1);
  }
  if(burnt)for(let i=0;i<16;i++)glow(c,r()*w,r()*h,16+r()*25,'#060d20a0');
  grit(c,r,w,h,520);
}
function wall(c,school,ruin,r) {
  const H=school?32:16;
  box(c,'#0c1825',0,0,128,H);
  if(school) {
    for(let x=0;x<128;x+=32) {
      box(c,fade(c,0,1,1,29,'#9bcec9','#628a8f','#42646f','#2a4158'),x+.6,1,31,26,2);
      box(c,'#cbfff4a8',x+2,2,28,1);
      box(c,'#204352',x+2,4,28,1);
      box(c,'#b1cebf42',x+3,6,26,14,2);
      box(c,'#263246',x+1,23,30,4);box(c,'#bf9561',x+2,23,28,1.3);
      box(c,'#183145',x+1,28,30,3);
      for(const u of [4,28])dot(c,'#0d2134',x+u,14,1);
    }
  } else if(ruin) {
    for(let y=0;y<16;y+=8) for(let x=(y?-8:0);x<128;x+=16) {
      box(c,fade(c,0,y,1,y+7,'#c27b58','#894333','#572e30'),x,y,15,7,1.1);
      if(r()<.45)box(c,'#1c152e52',x,y,15,7);
    }
  } else {
    box(c,fade(c,0,0,0,16,'#3a2731','#cf8c4f','#864429','#301f24','#160f1e'),0,0,128,16);
    for(let i=0;i<54;i++)box(c,'#25151c6c',r()*118,r()*13,10*r()+2,.64);
    for(let x=0;x<128;x+=32){
      box(c,'#201e27',x,0,5,16);box(c,'#737884',x,1,4,5);dot(c,'#debc84',x+2,7,1);
    }
  }
  grit(c,r,128,H,130);
}
function furniture(c,v,r){
  const desk=v===3, w=desk?64:44,h=desk?30:26;
  box(c,'#0c1927',0,0,w,h,3);
  box(c,'#472d2b',1,2,w-2,h-4,2);
  box(c,fade(c,1,0,7,h,'#d7a260','#a96b40','#794333'),1,1,w-2,h-7,1.8);
  box(c,'#f3c67f',3,2,w-6,1);
  for(let i=0;i<23;i++)box(c,'#441d223d',r()*(w-19),r()*(h-9)+2,r()*18,.6);
  for(let x of [3,w-6]){box(c,'#3d495b',x,h-5,3,5);dot(c,'#eadf9d',x+1.5,4,1);}
  if(v!==0) {
    c.save(); c.translate(10,4);c.rotate(.19);
    box(c,'#231d29',0,1,11,12);box(c,v===2?'#a63147':'#edd5a5',0,0,11,12);
    for(let i=0;i<3;i++)box(c,'#43354180',1,i*2+2,8,.7);
    c.restore();
    path(c,'#f7be44',[w-17,13,w-8,8],1.7);
    if(desk){
      box(c,'#132035',w-19,4,14,12,1);box(c,'#485a6f',w-18,5,12,7);box(c,'#a0f8e0',w-14,6,4,2);
    }
  }
}
function stall(c,v,r){
  boards(c,70,40,r,false);
  for(let i=0;i<6;i++) {
    box(c,'#3c2627',1+12*i,27,11,11);
    for(let j=0;j<7;j++)dot(c,['#de6451','#8c9e45','#e4ab58'][i%3],3+i*12+7*r(),29+7*r(),1.7);
  }
  for(let x=0;x<70;x+=10){
    const stripe=x%20, col=stripe?(v?'#c9493b':'#318192'):'#ecd397';
    box(c,'#180f225d',x,3,10,26,2);
    box(c,col,x,0,10,24,1);
    dot(c,col,x+5,23,5,4);
    box(c,fade(c,x,0,x,24,'#1b103260','#fffaaf30','#110e2c70','#03061992','#ffe4a524'),x,0,10,24);
    box(c,'#18213488',x,20,10,1.5);
    box(c,'#f7edc4a0',x,2,10,1);
  }
  grit(c,r,70,40,120);
}
function rubble(c,r) {
  dot(c,'#140f21b0',32,35,23,18);
  for(let i=0;i<17;i++) {
    const a=turn*i/17,d=(1-i/17)*23;
    c.save(); c.translate(32+d*Math.cos(a),32+d*Math.sin(a)); c.rotate(r()*turn);
    box(c,'#1e1422',-10,-4,20,12,1);
    box(c,i%3?'#5e3031':'#3e4253',-9,-3,18,9);
    box(c,i%3?'#aa6042':'#737f87',-9,-5,18,8,1);
    box(c,'#f6b78095',-8,-5,16,1.6);
    path(c,'#481c235c',[-3,-5,2,-1,-1,3],1);
    c.restore();
  }
  grit(c,r,64,64,210);
}
function flame(c) {
  glow(c,16,18,15,'#fe5100b5');
  for(const [x,y,a,l,tint] of [[15,29,1,28,'#ff4404'],[9,28,-1,18,'#ff741b'],[21,27,1,23,'#ff7510'],[15,28,-1,17,'#ffbc26'],[17,27,1,11,'#ffef9d']]){
    c.beginPath();c.moveTo(x,y);
    c.bezierCurveTo(x-15,y-l*.25,x+6*a,y-l*.63,x-4*a,y-l);
    c.bezierCurveTo(x+7*a,y-l*.61,x+12,y-l*.21,x,y);c.fillStyle=tint;c.fill();
  }
}
function dial(c,monster,me) {
  const color=monster?'#ff5361':'#55ffdf',stroke=monster?'#ffd18e':'#d7fffb';
  const d=me?28:20;
  glow(c,32,32,32,color+(me?'52':'a0')); c.translate(32,32);
  if(monster&&!me)c.rotate(Math.PI/4);
  c.shadowBlur=4;c.shadowColor=color;
  if(monster&&!me) {
    c.strokeStyle=stroke;c.lineWidth=1.6;c.strokeRect(-15,-15,30,30);
  } else {
    for(let k=0;k<4;k++){
      c.rotate(Math.PI/2);c.beginPath();c.arc(0,0,d,.16,1.4);
      c.strokeStyle=color;c.lineWidth=1.6;c.stroke();
      path(c,stroke,[d+3,0,d,-2.5,d-3,0,d,2.5]);
    }
  }
}

export function paintAssets(scene) {
  const tex=scene.textures;
  const draw=(name,w,h,fn,scale=1)=>{
    if(tex.exists(name))return;
    const c=canvas(w*scale,h*scale);
    c.scale(scale,scale);
    const r=seed([...name].reduce((n,k)=>Math.imul(n,31)+k.charCodeAt(0),1723));
    fn(c,r);tex.addCanvas(name,c.canvas);
  };
  for(let i=0;i<4;i++){
    draw('canopy'+i,200,200,(c,r)=>crown(c,i,r,false));
    draw(i===3?'tdesk':'desk'+i,i===3?64:44,i===3?30:26,(c,r)=>furniture(c,i,r),3);
    if(i===3)continue;
    draw('bush'+i,200,200,(c,r)=>crown(c,i,r,true));
    draw('rock'+i,64,64,(c,r)=>stone(c,i,r),2);
    draw('rubble'+i,64,64,rubble,2);
    draw('cabin'+i,400,300,(c,r)=>roof(c,i,r));
    if(i===2)continue;
    draw('houseroof'+i,400,300,(c,r)=>roof(c,i,r),1.5);
    draw('stall'+i,70,40,(c,r)=>stall(c,i,r),3);
    draw('deadcanopy'+i,200,200,deadTree);
  }
  landmarks(draw);
  draw('locker',30,20,c=>{
    box(c,'#0b1927',0,0,30,20,1);
    box(c,fade(c,4,1,5,18,'#80c5b7','#387a86','#26475d'),1,1,28,16);
    box(c,'#142d42',3,3,24,12);box(c,'#3e7d86',4,4,22,10);
    for(let i=0;i<4;i++) box(c,'#0e2336',6+i*4,5,2,4);
    box(c,'#d4c386',21,9,3,4); box(c,'#b2ffdd',2,1,25,1);
  },3);
  draw('floor',128,128,(c,r)=>boards(c,128,128,r,false));
  draw('floor_burnt',128,128,(c,r)=>boards(c,128,128,r,true));
  draw('schoolwall',128,32,(c,r)=>wall(c,true,false,r));
  draw('logwall',128,16,(c,r)=>wall(c,false,false,r));
  draw('brickwall',128,16,(c,r)=>wall(c,false,true,r));
  draw('wallfill',128,128,(c,r)=>{
    box(c,'#0c1724',0,0,128,128);
    for(let i=-128;i<128;i+=12)path(c,'#2f475440',[0,i,128,i+128],2);
    grit(c,r,128,128,140);
  });
  draw('flame',32,32,flame);
  draw('item_base_mon',64,64,c=>dial(c,true,false));
  draw('item_base_surv',64,64,c=>dial(c,false,false));
  draw('shadow',128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    ['#020819eb','#050c21ce','#030c2185','#060b1e36','#00081c00'].forEach((s,i)=>g.addColorStop(i/4,s));
    box(c,g,0,0,128,128);
  });
  draw('cinder',32,32,c=>{ glow(c,16,16,16,'#ff61009a');glow(c,16,16,6,'#ffae00dd');dot(c,'#fff6a4',16,16,1.6,3,.4); });
  draw('mote',32,32,c=>{glow(c,16,16,16,'#24ffcb68');glow(c,16,16,6,'#aeff85c2');dot(c,'#fffec7',16,16,1.6);});
  draw('fluorescent',152,70,c=>{
    glow(c,76,35,34,'#93ecff50');
    box(c,fade(c,0,29,0,41,'#89e9ff00','#4bbbee57','#edfffd99','#5bc3ff44','#5bc3ff00'),35,29,82,12);
    box(c,'#d3fcffbf',49,33,54,1.6);box(c,'#bffaff85',49,36,54,1.2);
  });
  draw('shadowFoot',96,48,c=>{
    c.scale(1,.5);glow(c,48,48,48,'#010311fa');dot(c,'#0308159e',48,48,30,24);
  });
}

// Piezas singulares que identifican cada zona incluso con poca luz.
function landmarks(draw) {
  draw('bell',48,48,c=>{
    for(const x of [3,37]) {
      box(c,'#190f1c',x,4,8,41,2);
      box(c,fade(c,x,0,x+7,0,'#e39e60','#81442a','#372235'),x+1,5,6,38,1);
      box(c,'#34445c',x,33,8,4);
    }
    box(c,fade(c,0,3,0,12,'#ffc677','#91502c','#321f2a'),1,3,46,9,2);
    for(const x of [7,24,41])dot(c,'#ffdb98',x,6,1.3);
    dot(c,'#fdb739',24,39,4);
    const gold=fade(c,10,0,38,0,'#794223','#ffbe3c','#fffab7','#f9af37','#8d451a','#ffce59');
    c.beginPath();c.moveTo(9,35);c.bezierCurveTo(16,29,10,13,24,12);c.bezierCurveTo(38,13,32,29,39,35);
    c.fillStyle=gold;c.fill();box(c,'#612d21',8,34,32,5,2);
    box(c,gold,8,33,32,4,2);box(c,'#854711',15,27,18,1);
    glow(c,19,21,10,'#fffebe7d');
  });
  draw('totem',48,48,c=>{
    for(let i=0;i<8;i++){
      c.save();c.translate(24,24);c.rotate(i*turn/8);
      path(c,'#350e35',[-9,-15,0,-24,9,-15,0,-6]);
      path(c,'#c86458',[0,-22,-6,-15,0,-18]);
      c.restore();
    }
    dot(c,'#1b112d',24,24,18); dot(c,'#9b3a5a',24,24,16);
    dot(c,'#2d112b',24,24,14.7);glow(c,24,24,21,'#ff094fbb');
    c.shadowBlur=5;c.shadowColor='#ff2248';
    for(let i=-1;i<=1;i++)path(c,'#ffe0b0',[27+i*6,11+Math.abs(i)*3,24+i*6,25,19+i*6,37-Math.abs(i)*3,21+i*6,23]);
  });
  for(const key of ['fountain','well','campfire']){
    draw(key,80,80,(c,r)=>{
      const fire=key==='campfire';
      dot(c,'#0a0c1a',40,42,37);
      dot(c,fade(c,10,0,40,65,'#08172c','#0e3545','#2a8590'),40,40,30);
      for(let j=0;j<16;j++){
        c.save();c.translate(40,40);c.rotate(j*turn/16);
        box(c,'#242433',-6,-37,12,12,2);
        box(c,fade(c,0,-37,0,-28,'#b3b5ac','#717b83','#4b4d60'),-6,-38,12,11,2);
        if(j%3)box(c,'#2933484b',-6,-38,12,11,2);
        if(fire)box(c,'#ffaf50',-4,-28,8,1);
        c.restore();
      }
      if(fire){
        dot(c,'#481a1a',40,40,27);
        for(let i=0;i<7;i++){
          c.save();c.translate(40,40);c.rotate(i*turn/7);
          box(c,'#2b1624',-6,-29,12,29,3);box(c,'#b85c23',-4,-28,8,21,2);
          box(c,'#f99539',-4,-23,2,17);c.restore();
        }
      } else {
        for(let i=0;i<31;i++)box(c,'#96edee80',23+r()*30,22+r()*34,r()*6,.9);
        if(key==='well'){
          for(let x of [6,64])box(c,'#713828',x,26,10,29);
          box(c,fade(c,0,34,0,43,'#c49951','#7c492c','#261e2d'),3,34,74,9);
          for(let i=0;i<7;i++)box(c,'#dfbe6e',34+i*2,33,1.4,11);
        } else {
          for(const [d,color] of [[17,'#16263d'],[15,'#99a79b'],[12,'#455968'],[10,'#207d88'],[6,'#a8f3ec']])dot(c,color,40,40,d);
          glow(c,40,40,26,'#6dffffa6');
          for(let i=0;i<7;i++){
            const a=i*turn/7;
            path(c,'#97ffef93',[40,40,40+22*Math.cos(a),40+22*Math.sin(a)],1.2);
          }
        }
      }
      grit(c,r,80,80,170);
    },2);
  }
  for(const hollow of [true,false]){
    draw(hollow?'hollowlog':'log',76,28,(c,r)=>{
      box(c,'#1d1621',1,1,73,26,11);
      box(c,fade(c,0,1,0,27,'#46252a','#c68344','#82462c','#552c2a','#26192a'),2,2,69,24,10);
      for(let i=0;i<42;i++){
        const x=6+r()*43,y=4+r()*18;
        path(c,i%3?'#1f112860':'#ffce7460',[x,y,x+12*r(),y-1,x+20*r(),y+1],.8);
      }
      for(let i=0;i<4;i++)dot(c,['#3b2022','#c7843f','#ffd08a',hollow?'#12101c':'#bb6939'][i],66,14,9-i*1.35,13-i*1.6);
      if(!hollow)dot(c,'#64372e',67,14,2,4);
      else for(let j=0;j<36;j++)dot(c,j%3?'#517339':'#86bd56',10+r()*25,3+6*r(),1+r()*2);
    },3);
  }
  draw('tent',64,64,(c,r)=>{
    for(const x of [3,61])path(c,'#d7c58c',[x,1,32,33,x,63],1);
    box(c,'#182031',5,5,54,54,3);
    box(c,fade(c,6,0,58,0,'#154045','#297363','#64ab76','#306f61','#12313c'),6,6,52,48);
    for(const y of [8,36,51]){
      path(c,'#0c2f3559',[6,y,32,y-3,58,y,32,y+4]);
      path(c,'#b3d0908f',[7,y+1,32,y,57,y+1],1);
    }
    box(c,'#152432',30,3,4,52);box(c,'#d5bb78',31,5,1.5,49);
    path(c,'#0f1b28',[11,58,32,39,53,58]);path(c,'#ffb453',[24,58,32,43,38,58]);
    for(const x of [6,55])for(const y of [5,55])box(c,'#eeb24c',x,y,4,4);
    grit(c,r,64,64,220);
  },2);
  draw('crate',48,48,(c,r)=>{
    boards(c,48,48,r,false);
    for(const v of [[3,3,45,45],[3,45,45,3],[3,3,3,45,45,45,45,3,3,3]]){
      path(c,'#402727',v,9);path(c,'#c78743',v,5);
      for(let i=0;i<v.length;i+=2)dot(c,'#374055',v[i],v[i+1],2);
    }
  },2);
  draw('chest',44,32,c=>{
    box(c,'#180f23',1,1,42,30,4);
    box(c,fade(c,0,1,0,29,'#673528','#cf9151','#46232b','#844125','#351729'),2,2,40,26,3);
    const gold=fade(c,0,0,0,28,'#b47326','#ffe4a0','#ce7827','#89471a');
    for(let x of [5,34])box(c,gold,x,1,5,27,1);
    box(c,'#ffce5c',2,16,40,2);
    box(c,gold,17,13,10,11,2);dot(c,'#21122b',22,18,1.8);
  });
}
