import { seed, canvas, box, dot, path, fade, glow, turn } from '../art/NightArt.js';
import { Settings } from '../settings.js';


// Una tira de fuego precalculada. Las ondas se estrechan hacia la punta
// y el ruido se desplaza hacia arriba con un ciclo de un segundo.
function flameFrames(scene) {
  const size=64, steps=20;
  const c=canvas(size*steps,size), pixels=c.createImageData(size*steps,size);
  for(let k=0;k<steps;k++){
    const t=k*turn/steps;
    for(let i=0;i<size;i++) for(let j=0;j<size;j++){
      const x=(i-32)/26, y=(55-j)/51;
      const p=4*((j*steps+k)*size+i);
      const wind=.14*Math.sin(y*9-t)*y+.072*Math.cos(17*y-2*t);
      const center=x-wind;
      const swirl=.14*Math.sin(center*13+y*10-2*t)+.095*Math.cos(21*x-7*y+t)
        +.072*Math.sin(32*x+17*y-3*t)+.041*Math.cos(x*57-y*23+4*t);
      const pressure=.88-Math.abs(center)*1.13-y*.98+swirl*(.61+y);
      const edge=Math.min(1,(1-Math.abs(x))*4,(y+.105)*8,(1-y)*6);
      if(pressure<=0||edge<=0)continue;
      pixels.data[p]=255;
      pixels.data[p+1]=Math.min(255,41+pressure*403);
      pixels.data[p+2]=Math.max(0,pressure-.35)*303;
      pixels.data[p+3]=Math.min(1,pressure*5)*edge*235;
    }
  }
  c.putImageData(pixels,0,0);
  const atlas=scene.textures.addCanvas('night_flame',c.canvas);
  for(let i=0;i<steps;i++)atlas.add(i,0,i*size,0,size,size);
}

// Partículas en coordenadas del mundo. Solo se animan los efectos de la zona visible.
function textures(scene) {
  if (scene.textures.exists('night_drizzle')) return;
  flameFrames(scene);
  const r = seed(4236);
  const c = canvas(8,48);
  box(c, fade(c,0,1,0,47,'#86ceff00','#a1deff79','#dcfaffea','#ecffff00'),2.5,1,3,46);
  scene.textures.addCanvas('night_drizzle', c.canvas);
  const wave = canvas(72,40);
  for (let k=0;k<2;k++) {
    wave.beginPath();
    wave.ellipse(36,20,33-k*10,17-k*5,0,.4+k*2,turn+k*2);
    wave.strokeStyle = k?'#72c6e793':'#c6faffde';
    wave.lineWidth = k?1:2.1;
    wave.stroke();
  }
  scene.textures.addCanvas('night_wave',wave.canvas);
  const plume=canvas(128);
  for(let n=0;n<68;n++){
    const a=turn*r(),d=r()*41;
    glow(plume,64+d*Math.cos(a),64+d*Math.sin(a),6+16*r(),n%2?'#8a859731':'#98776533');
  }
  scene.textures.addCanvas('night_plume',plume.canvas);
  const light=canvas(192,144);
  glow(light,96,55,80,'#ffb04f4f');
  for(let i=0;i<16;i++){
    const x=52+r()*86, w=6+r()*21;
    path(light,fade(light,0,11,0,136,'#ffbc5f00','#ffbd5a33','#ed92490b','#dd703800'),
      [x,13,x+w,13,x*1.52-48+w*1.5,136,x*1.52-48,136]);
  }
  box(light,fade(light,0,19,0,54,'#ff953400','#ffa244c4','#f0843300'),54,19,84,35);
  box(light,'#ffe9ae',58,34,76,2,1);
  scene.textures.addCanvas('night_threshold',light.canvas);
  const streak=canvas(256,48);
  const g=fade(streak,0,0,256,0,'#80eaff00','#6ce4ff5d','#ecfdffc9','#6ce4ff5d','#80eaff00');
  for(let i=0;i<26;i++){
    const y=24+(r()-.5)*8;
    streak.globalAlpha=.04+r()*.13;
    box(streak,g,0,y,256,1+r());
  }
  streak.globalAlpha=1;
  box(streak,g,0,23,256,1.3);
  glow(streak,128,24,24,'#7feeff6b');
  dot(streak,'#f6fffcd7',128,24,4,1);
  scene.textures.addCanvas('night_streak',streak.canvas);
}

export function weather(scene, map, flames, lights) {
  if (scene.mode !== 'play') return;
  textures(scene);
  const forest=map.theme==='forest'||!!map.yard||map.theme==='city', school=map.theme==='school';
  const rooms=(map.houses||[]).filter(h=>h.kind!=='ruin' && h.y<map.height);
  const add=(x,y,k,d)=>scene.add.image(x,y,k).setDepth(d).setBlendMode(Phaser.BlendModes.ADD);
  // Luz rasante sobre los felpudos, orientada según la puerta real.
  for(const h of rooms) for(const door of h.doors) {
    const vertical=door.h>door.w, start=vertical?door.x===h.x:door.y===h.y;
    const angle=vertical?(start?Math.PI/2:-Math.PI/2):(start?Math.PI:0);
    const length=vertical?door.h:door.w;
    add(door.x+door.w/2,door.y+door.h/2,'night_threshold',3.2)
      .setOrigin(.5,.2).setDisplaySize(length*1.9,103).setRotation(angle).setAlpha(.72);
  }
  const fluorescents=[];
  if(school) for(const l of lights) if(l.kind==='fluor') {
    const image=add(l.x,l.y-18,'night_streak',2.08).setDisplaySize(174,35);
    fluorescents.push({l,image});
  }
  const flameSheets=flames.map((f,i)=>{
    const scale=f.scaleX;
    f.setTexture('night_flame',0).setOrigin(.5,.83).setScale(scale*.58);
    return {f,offset:(i*7)%20,scale};
  });
  const water=map.props.filter(p=>p.type==='fountain');
  const r=seed(9249);
  const rain=forest?Array.from({length:86},()=>({x:r(),y:r(),phase:r(),rate:1.55+r()*1.14,scale:.4+r()*.67})):[];
  const layers=new Map();
  function particle(key,d) {
    if(!layers.has(key)) layers.set(key,{count:0,images:[]});
    const group=layers.get(key),i=group.count++;
    if (!group.images[i]) group.images[i]=add(0,0,key,d);
    return group.images[i].setVisible(true);
  }
  function draw(ms) {
    const quiet=Settings.get('reducedMotion'), t=ms*.001;
    const v=scene.cameras.main.worldView;
    for(const g of layers.values())g.count=0;
    for(const {l,image} of fluorescents){
      image.setAlpha(.93*l.glow.alpha).setX(l.x+(quiet?0:Math.sin(t*.72+l.x)*4));
    }
    for(const {f,offset,scale} of flameSheets) if(f.visible) {
      f.setFrame(quiet?offset:(Math.floor(t*23)+offset)%20);
      f.setScale(scale*.58,scale*(quiet?.64:.64+.04*Math.sin(t*9+offset)));
    }
    if(!quiet) {
      // Gotas que recorren una trayectoria y después forman dos ondas en el suelo.
      if(forest && v.y < map.height) {
        const period=760;
        for(const p of rain) {
          const phase=p.phase+t*p.rate, step=Math.floor(phase), q=phase-step;
          const ix=(p.x+step*.61803399)%1, iy=(p.y+step*.37658432)%1;
          const baseX=(Math.floor((v.x-55)/period-ix)+1+ix)*period;
          const baseY=(Math.floor((v.y-30)/period-iy)+1+iy)*period;
          for(let x=baseX;x<=v.right+70;x+=period)for(let y=baseY;y<=v.bottom+253;y+=period){
            if(x<0||y<0||x>map.width||y>map.height)continue;
            if(rooms.some(h=>x>h.x-16&&x<h.x+h.w+16&&y>h.y-12&&y<h.y+h.h+12))continue;
            if(q<.68) {
              const k=1-q/.68;
              const a=x+53*k, b=y-248*k;
              if(!v.contains(a,b))continue;
              particle('night_drizzle',17).setPosition(a,b).setRotation(.21)
                .setDisplaySize(2.5*p.scale,26*p.scale).setAlpha(.27*p.scale*Math.sin(k*Math.PI));
            } else if(v.contains(x,y)){
              const age=(q-.68)/.32;
              particle('night_wave',1.72).setPosition(x,y)
                .setScale((.076+.28*age)*p.scale).setAlpha(.46*(1-age));
            }
          }
        }
      }
      for(const f of flames) {
        if(!f.visible||f.x<v.x-80||f.x>v.right+80||f.y<v.y-40||f.y>v.bottom+132)continue;
        // Humo tenue que se enfría y pierde densidad al elevarse.
        for(let i=0;i<4;i++) {
          const q=(t*.42+i*.25+f.x*.01)%1;
          particle('night_plume',34).setPosition(f.x+q*28+6*Math.cos(q*7+t),f.y-17-107*q)
            .setScale(.19+q*.72).setRotation(t*.25+i).setAlpha(.22*Math.sin(q*Math.PI));
        }
      }
      for(const p of water) if(v.contains(p.x,p.y)) {
        for(let i=0;i<8;i++) {
          const q=(t*1.17+i*.417)%1, a=i*turn/8+t*.16;
          const x=p.x+Math.cos(a)*p.r*.73, y=p.y+Math.sin(a)*p.r*.73;
          particle('night_wave',6.25).setPosition(x,y).setScale(.04+.14*q)
            .setAlpha(.84*(1-q)).setRotation(a);
          particle('spark',6.26).setPosition(p.x+(x-p.x)*q,p.y+(y-p.y)*q-43*q*(1-q))
            .setAlpha(.72*Math.sin(Math.PI*q)).setScale(.27).setTint(0x9beaff);
        }
      }
    }
    for(const g of layers.values())
      for(let i=g.count;i<g.images.length;i++)g.images[i].setVisible(false);
  }
  scene.events.on('postupdate',draw);
  scene.events.once('shutdown',()=>scene.events.off('postupdate',draw));
}
