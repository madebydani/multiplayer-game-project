import { seed, canvas, box, dot, path, fade, glow } from '../art/NightArt.js';
import { Settings } from '../settings.js';

// Los halos llevan el color en su textura. Canvas y WebGL comparten el mismo aspecto.
const colors={fire:'#ff751c',lamp:'#ffc054',totem:'#fb3058',fluor:'#7bcaff',exit:'#25ff93',rune:'#58ecff'};
export function halo(scene,l) {
  const key='halo_'+l.kind;
  if(!scene.textures.exists(key)){
    const c=canvas(256),color=colors[l.kind]||colors.rune;
    glow(c,128,128,128,color+'80');
    glow(c,128,128,83,color+'70');
    glow(c,128,128,38,color+'65');
    scene.textures.addCanvas(key,c.canvas);
  }
  return scene.add.image(l.x,l.y,key).setDepth(38).setBlendMode(Phaser.BlendModes.ADD)
    .setDisplaySize(l.r*1.72,l.r*1.72).setAlpha(l.kind==='fire'?.48:.23);
}
function atmosphereTextures(scene) {
  if(scene.textures.exists('haze'))return;
  const r=seed(12691),c=canvas(384,160);
  for(let i=0;i<115;i++){
    const x=55+274*r(),y=53+48*r()+14*Math.cos(x/54);
    glow(c,x,y,15+38*r(),'#87c9e417');
  }
  scene.textures.addCanvas('haze',c.canvas);
  const a=canvas(352,352);
  for(let j=0;j<12;j++) {
    const x=20+r()*110,w=4+31*r();
    const g=fade(a,0,0,0,352,'#a4eeff00','#a7ebff16','#8df8ff09','#54e4ed00');
    path(a,g,[x,0,x+w,0,x+185+w*1.85,352,x+185,352]);
  }
  glow(a,208,233,100,'#77f1ff1f');
  scene.textures.addCanvas('rays',a.canvas);
  const exit=canvas(104,40);
  box(exit,'#061b22',0,0,104,40,4);box(exit,'#76ffb3',2,2,100,36,3);
  box(exit,'#058362',4,4,96,32,1);
  exit.font='bold 22px Arial';exit.textAlign='center';exit.fillStyle='#edfff1';exit.fillText('SALIDA',52,28);
  scene.textures.addCanvas('salida',exit.canvas);
}

/** Reflejos y brasas en las fuentes que ya existen en el mapa. */
export function dressScene(scene,map,lights,flames) {
  atmosphereTextures(scene);
  // El instituto del modo normal está rodeado de bosque: comparte su atmósfera
  const school=map.theme==='school'&&!map.yard,city=map.theme==='city',forest=!school&&!city&&map.theme!=='village';
  const outside=forest||city; // la ciudad: niebla y ceniza en vez de polen
  const add=(x,y,k,d)=>scene.add.image(x,y,k).setBlendMode(Phaser.BlendModes.ADD).setDepth(d);
  for(const l of lights){
    if(l.kind==='fluor')l.reflection=add(l.x,l.y-18,'fluorescent',1.8).setAlpha(.46);
    if(l.kind==='exit')scene.add.image(l.x,l.y,'salida').setScale(.47).setDepth(1.9).setAlpha(.89);
  }
  // Las partículas decorativas dependen de la cámara, nunca de otros jugadores.
  const r=seed(816447);
  const flamesFX=flames.map((f,i)=>{
    const amount=f.scaleX;
    f.setOrigin(.5,.8).setY(f.y+5);
    const sparks=Array.from({length:6},()=>({image:add(f.x,f.y,'cinder',39),phase:r(),bias:r()-.5,speed:.6+r()*.55}));
    return {f,amount,i,sparks};
  });
  const fog=[],motes=[];
  const span=forest?620:730;
  // Se añaden después del recorte de las piezas estáticas para poder reutilizarlas.
  function overlay(list,index,k,d) {
    if(!list[index])list[index]=add(0,0,k,d);
    return list[index].setVisible(true);
  }
  const animate=(ms)=>{
    const quiet=Settings.get('reducedMotion'), t=quiet?0:ms*.001;
    const v=scene.cameras.main.worldView;
    for(const {f,amount,i,sparks} of flamesFX) {
      const active=f.visible&&v.contains(f.x,f.y);
      if(active){
        f.setScale(amount*(1+.07*Math.sin(t*9+i)),amount*(1.12+.17*Math.sin(t*11+i*3)+.09*Math.sin(t*19+i)));
        f.setRotation(.09*Math.sin(7*t+i));
      }
      for(const p of sparks){
        const q=(p.phase+t*p.speed)%1;
        p.image.setVisible(active&&!quiet);
        if(active&&!quiet)p.image.setPosition(f.x+q*p.bias*49+5*Math.sin(t*2.7+q*7+i),f.y-6-q*69)
          .setScale(.34+.37*(1-q)).setAlpha(Math.sin(Math.PI*q)*.97);
      }
    }
    let count=0,mc=0;
    for(let i=Math.floor((v.x-370)/span);i<=Math.floor((v.right+370)/span);i++)
      for(let j=Math.floor((v.y-305)/span);j<=Math.floor((v.bottom+305)/span);j++){
        const a=i*4.8+j*2.17,x=i*span+span*.5+Math.sin(a)*110,y=j*span+span*.5+Math.cos(a)*137;
        if((!school||outside)&&y<map.height+120&&x>0&&x<map.width+64) {
          const ray=outside&&(i+j)%2===0;
          overlay(fog,count++,ray?'rays':'haze',33).setTexture(ray?'rays':'haze')
            .setPosition(x+Math.sin(t*.19+a)*48,y+Math.sin(t*.13+a)*19)
            .setScale(ray?1.55:1.88,ray?1.4:1.27).setAlpha((ray?.46:.23)+.05*Math.cos(t*.4+a));
        }
        if(quiet)continue;
        for(let n=0;n<14;n++){
          const phase=a+13.172*n, rate=t*(.6+n%3*.22);
          const u=x+Math.sin(phase*1.7)*323+Math.sin(rate*.6+n)*19;
          const w=y+Math.cos(phase*3.1)*293+Math.cos(rate*.65+n)*14;
          if(!v.contains(u,w)||u<0||w<0||u>map.width||w>map.height)continue;
          const p=overlay(motes,mc++,school?'spark':forest?'mote':'cinder',39);
          p.setPosition(u,w).setScale(school?.24:.36+.25*Math.sin(n+phase))
            .setAlpha((.53+.47*Math.sin(phase*6+rate))*(school?.38:.86));
        }
      }
    for(let i=count;i<fog.length;i++)fog[i].setVisible(false);
    for(let i=mc;i<motes.length;i++)motes[i].setVisible(false);
  };
  scene.events.on('postupdate',animate);
  scene.events.once('shutdown',()=>scene.events.off('postupdate',animate));
}
