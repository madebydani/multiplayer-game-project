// Bosque: tejido encerado, cuero, hueso y líquenes. La textura se mantiene
// en coordenadas del personaje, sin generar ruido nuevo al animar la marcha.
const coats = [
  ['#a1c8cc','#36718a','#142d40'], ['#ffd298','#b95428','#49241e'],
  ['#b2cfa0','#497754','#152f2c'], ['#efaaa0','#933e50','#361e32'],
  ['#c5b7cd','#685981','#26273c'], ['#ffda82','#c58a27','#523719']
];
const skin = ['#c48d68','#dda676','#975f42','#ecaf87','#a87752','#89583c'];
const hair = ['#231e1e','#652e19','#151619','#502123','#ad9171','#291f1d'];
const ink = '#09141b', bone = '#ebd9b2';
let weave;
function cloth(c) {
  if (!weave) {
    const paper = document.createElement('canvas');
    paper.width = paper.height = 128;
    const brush = paper.getContext('2d');
    let seed = 891;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let n=0; n<5700; n++) {
      brush.fillStyle = rand()>.52 ? '#ffe4b633' : '#040d18aa';
      brush.fillRect(rand()*128,rand()*128,rand()*1.8,rand()*3);
    }
    weave = c.createPattern(paper,'repeat');
  }
  return weave;
}

export function paintForest(c, i, beast, angle, phase, stride) {
  c.clearRect(0,0,128,128);
  c.save();
  c.translate(64,64);
  c.lineCap='round';
  c.lineJoin='round';
  const f=Math.cos(angle), s=Math.sin(angle), rear=s<-.28;
  const swing=Math.sin(phase)*stride, drift=Math.sin(phase-.48)*stride;
  const bob=Math.cos(phase*2)*stride*1.6+Math.sin(phase)*(1-stride);
  const [light,mid,dark]=beast?['#a8b7a3','#424b44','#101921']:coats[i];
  const grad=(x,y,u,v,...colors)=>{
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((v,k)=>g.addColorStop(k/(colors.length-1),v));
    return g;
  };
  function path(color,...p) {
    c.beginPath();
    for(let k=0;k<p.length;k+=2)c.lineTo(p[k],p[k+1]);
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function line(color,w,...p) {
    c.beginPath();
    for(let k=0;k<p.length;k+=2)c.lineTo(p[k],p[k+1]);
    c.lineWidth=w; c.strokeStyle=color; c.stroke();
  }
  function oval(color,x,y,w,h,rot=0) {
    c.beginPath(); c.ellipse(x,y,w,h,rot,0,Math.PI*2);
    c.fillStyle=color; c.fill();
  }
  const pos=(x,y,z)=>[x*s+y*f,z+(y*s-x*f)*.48];
  const sides=f>0?[1,-1]:[-1,1];
  // Pantalón, rodillera y suela separados para conservar el apoyo.
  for(const a of sides) {
    const lift=Math.max(0,a*Math.cos(phase))*stride;
    const hip=pos(7*a,0,8), knee=pos(9*a,swing*a*9+lift*9,26-lift*6);
    const foot=pos(10*a,swing*a*18,44-lift*11), [x,y]=foot;
    line(ink,12,...hip,...knee,...foot);
    line('#354044',9,...hip,...knee);
    line('#73807a',2,hip[0]-3,hip[1],knee[0]-3,knee[1]);
    line('#372e29',8,...knee,...foot);
    line('#886c48',2,knee[0]-4,knee[1]+4,knee[0]+3,knee[1]+5);
    line(ink,10,x,y,x+f*7,y+s*4);
    line('#54473a',6,x-1,y-2,x+f*7,y+s*4-2);
    line('#ac946c',1.5,x-3,y-3,x+2,y-2);
  }
  c.translate(f*stride*4,bob);
  function arm(a) {
    const reach=-a*drift;
    const shoulder=pos(16*a,0,-13);
    const elbow=pos((beast?32:21)*a,reach*10-3,beast?4:1);
    const hand=pos((beast?35:22)*a,reach*20+7,(beast?21:13)-reach*8);
    const [x,y]=hand;
    line(ink,beast?11:13,...shoulder,...elbow,...hand);
    line(grad(...shoulder,...elbow,light,mid,dark),beast?9:11,...shoulder,...elbow);
    line(beast?'#635a4c':mid,8,...elbow,...hand);
    line(beast?'#baad8a':light,1.8,elbow[0]-3,elbow[1],x-3,y-4);
    oval('#201f20',x,y,5,6);
    if(beast) {
      for(let j=-1;j<3;j++){
        const tip=x+j*3+f*6;
        line('#887f6c',2.4,x+j*2,y,tip,y+6,tip-a*2,y+11-j*j);
        line(bone,1,tip,y+6,tip-a*2,y+11-j*j);
      }
    } else {
      line('#caa96b',2,x-4,y-4,x+3,y-3);
      oval('#795538',x-1,y,3.8,3);
      oval(light,...shoulder,5,2);
    }
  }
  arm(sides[0]);
  const w=14+Math.abs(s)*5;
  if(beast) {
    // Manto de corteza con jirones que arrastran al cambiar de dirección.
    for(let k=-6;k<=6;k++){
      const x=k*4, tip=x*1.3-f*12*stride+drift*4;
      const end=40-Math.abs(k)*2+Math.sin(k*17)*8;
      path(grad(x,-15,tip,end,'#635e48','#233233','#090f1a'),x-4,-14,x+5,-13,tip+4,end-13,tip,end,tip-6,end-9);
      line('#74775c88',1,x,-10,tip-3,end-12);
    }
  }
  path(grad(-w,-18,w,10,light,mid,dark,ink),-w-2,-15,-6,-23,10,-21,w+2,-14,w-4,2,w,16,2,20,-w,16,-w+4,2);
  const z=f*11;
  if(!beast) {
    path('#101d2e66',-w,-11,z,8,-w+1,3,-7,11,-w,16);
    line(dark,5,-w+1,10,0,13,w-1,10);
    line('#987349',2,-w+1,9,0,12,w-1,9);
    line('#dac18a',2,z-3,12,z+3,12);
    line('#d9d3aa99',1,z,-12,z,9);
    for(const a of sides){
      const x=a*10;
      line('#2b2721',4,x*1.4,-16,x,-3,x*1.1,9);
      line('#ad8c5e',1.5,x*1.4-1,-16,x-1,-3,x*1.1-1,9);
      line(light,2,x-3,-5,x+3,-5);
    }
    if(i===1){line(bone,3,z-5,0,z+5,0);line(bone,3,z,-5,z,5);}
    if(s<.6){
      c.save(); c.translate(-f*13,0); c.scale(1-Math.abs(f)*.32,1);
      path(grad(-12,-16,11,15,'#ae9063','#5b4632','#241e1b'),-13,-13,12,-13,14,9,10,16,-11,15,-14,8);
      line('#232728',10,-12,-12,12,-12);
      line(mid,8,-12,-13,12,-13);
      line(light,2,-12,-16,12,-16);
      for(const a of sides)line('#392c21',3,a*8,-17,a*8,12);
      line('#c5a977',2,-6,2,5,2);
      c.restore();
    }
    if(i===3) for(let j=0;j<3;j++) {
      c.beginPath(); c.ellipse(-15+j*2,9,6,11,.3,0,Math.PI*2); c.lineWidth=1.6;c.strokeStyle='#e7a955';c.stroke();
    }
  } else {
    for(const a of sides) {
      for(let j=0;j<10;j++) {
        const x=a*(12+j*1.85);
        path(j%2?'#383d33':'#656850',a*6,-20,x,-17+j*.8,x+a*4,-1+j%4*3);
        line('#b6b19077',1,x,-16+j*.8,x+a*3,-5+j%4*3);
      }
      for(let j=0;j<4;j++)line(rear?'#484839':'#b2a287',2.5,a*2,j*5,a*(14-j),j*5-4,a*(16-j),j*5-8);
    }
    line('#762e21',4,0,-7,1,14);
  }
  arm(sides[1]);
  c.translate(f*(beast?10:4)+swing,(beast?-23:-26)+s*5+bob*.3);
  if(beast) {
    for(const a of sides) {
      c.save(); c.scale(a*(1-Math.abs(f)*.23),1);
      const wood=grad(8,0,42,-30,'#453325','#a69169','#f9e6bc');
      path(wood,6,-6,25,-13,39,-24,42,-31,42,-21,31,-12,20,-6,10,4);
      path(wood,20,-9,21,-24,17,-32,24,-25,25,-12);
      path(wood,30,-15,33,-29,36,-34,35,-20);
      path(wood,34,-16,47,-18,52,-24,49,-16,39,-13);
      line(bone,1.2,12,-7,27,-13,39,-24);
      line('#8b4935',2,26,-12,28,-1,26,6);
      c.restore();
    }
    oval(grad(-16,-15,14,12,'#87836c','#272f2c',ink),0,1,20,19);
    if(!rear) {
      c.translate(f*12,4); c.scale(.75+.25*s,1);
      path(grad(-10,-13,11,12,'#fff2c9','#ccb991','#756652'),-17,-10,-9,-16,8,-16,17,-10,14,5,8,9,4,23,-4,23,-9,8,-15,4);
      path('#695a43',0,-14,4,-5,1,10,-1,4);
      for(const a of sides) {
        if(a*f>.83)continue;
        oval(ink,a*9,0,6,5,-a*.5);
        oval('#d93519',a*9,1,3.6,3.6);
        oval('#ffb754',a*9,1,1.2,2);
        line('#49382b',1.5,a*3,19,a*2,13);
      }
    } else for(let j=-3;j<=3;j++)line('#706c51',2,j*4,-8,j*5,10+Math.cos(j*3)*6);
  } else {
    const x=f*7, cap=grad(-11,-17,9,3,light,mid,dark);
    line(dark,11,-11,11,0,15,11,11);
    line(mid,5,-11,9,0,13,11,9);
    line(light,1.8,-11,8,0,11,9,8);
    oval(i===5?cap:hair[i],0,-1,15,17);
    if(i===3) oval(hair[i],-f*12,-15,9,8);
    if(!rear) {
      c.save(); c.translate(x,1); c.scale(1-Math.abs(f)*.24,1);
      path(grad(-8,-6,9,8,skin[i],skin[i],'#56332a'),-11,-9,10,-10,11,4,6,12,0,14,-7,11,-11,4);
      path('#241e20a8',-11,-6,11,-9,10,0,-9,3);
      for(const a of sides) {
        if(a*f>.83)continue;
        line('#1a181b',2.4,a*3,1,a*8,0);
        line('#ebcf9b',1.2,a*5,1,a*6,1);
      }
      path('#633828',f*4,1,f*4+2,6,f*4-2,6);
      line('#412723',1.4,-2,9,4,9);
      if(i===1||i===4)path(hair[i],-10,4,-3,8,5,8,10,4,6,13,0,16,-7,13);
      c.restore();
    }
    if(i===5) {
      path(cap,-17,12,-16,-11,-5,-21,8,-20,17,-9,16,12,x+9,-4,x,-9,x-10,-3);
      line(light,2,-15,5,-13,-10,-4,-19,8,-18);
    } else if(i===3) {
      line(mid,6,-13,-4,0,-7,13,-5);
      line(light,1.5,-13,-6,0,-9,12,-7);
    } else {
      const helmet=i===1;
      oval(helmet?grad(-10,-16,10,2,'#fff5b4','#d79b38','#854c13'):cap,0,-9,15,11);
      if(i===0) oval(cap,0,-5,22,6);
      if(i===2&&!rear) oval(cap,f*10,-4,14,4);
      if(i===4)line(mid,7,-13,-5,0,-3,13,-5);
      line(helmet?ink:light,helmet?4:1.6,-13,-7,0,-5,13,-7);
      if(helmet&&!rear) {oval(ink,x,-6,5,5);oval('#fffbd1',x,-6,3,3);}
    }
  }
  c.restore();
  // La veladura afecta únicamente a los píxeles pintados del sprite.
  c.save();
  c.globalCompositeOperation='source-atop';
  c.globalAlpha=.38;
  c.fillStyle=cloth(c);
  c.fillRect(0,0,128,128);
  c.globalAlpha=1;
  c.fillStyle=grad(25,10,74,114,'#b3ecff50','#83b2cc00','#04142755');
  c.fillRect(0,0,128,128);
  c.restore();
}
