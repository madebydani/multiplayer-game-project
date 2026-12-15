import { Sound } from '../audio/Sound.js';

const C=window.HuntedShared.C;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);

// Las raíces se abren al final del bloqueo inicial. Solo cambia el origen
// de la imagen, la cámara y las colisiones siguen ancladas a la posición real.
export class MonsterMotion {
  constructor(scene,start){
    this.scene=scene;
    this.odd=scene.secret67;
    this.hunter=start.players.find(p=>p.role==='monster')?.id;
    this.release=start.durationMs-start.startFreezeMs;
    this.wake=performance.now()+start.startFreezeMs;
    this.echoes=new Set();
    this.trails=new Map();
  }

  sync(timeLeft){
    if(this.hunter!=null)this.wake=performance.now()+timeLeft-this.release;
  }

  finishRise(){
    this.roots?.destroy();
    this.roots=null;
    const v=this.scene.views.get(this.hunter);
    if(v?.body.active)v.body.setCrop().setOrigin(.5,this.odd ? .64 : .5);
    this.hunter=null;
  }

  rise(now){
    const v=this.scene.views.get(this.hunter);
    const left=this.wake-now;
    if(!v || left<=0 || (v.isMe && this.scene.lastState && !(v.flags&C.F.FROZEN))){
      this.finishRise();
      return;
    }
    const body=v.body;
    const g=this.roots ??=this.scene.add.graphics().setDepth(body.depth+.2);
    g.clear().setVisible(v.visibleNow);
    if(!v.visibleNow)return;
    const p=clamp(1-left/1470);
    const open=ease(clamp((p-.11)/.83));
    const base=this.odd ? .64 : .5;
    const offset=(1-open)*(base+.29);
    body.setCrop(0,0,128,Math.round(128*(.03+.97*open)));
    body.setOrigin(.5,base-offset);
    const glow=this.odd?0xfc309f:0xff4b26, edge=this.odd?0xe3ff60:0xe98e54;
    const fade=1-ease(clamp((p-.74)/.26));
    const pulse=.5+.5*Math.sin(now/186);
    g.setPosition(v.x,v.y+22);
    g.fillStyle(glow,(.17+.12*pulse)*fade).fillEllipse(0,0,84+10*pulse,30);
    g.fillStyle(0x090810,fade).fillEllipse(0,0,70,19);
    for(let i=0;i<10;i++){
      const side=i%2?1:-1, k=i>>1;
      const x=side*(8+k*5), y=6-k*2;
      const h=(17+k*4+4*Math.sin(now/180+i)+18*Math.sin(p*Math.PI))*fade;
      const elbow=x+side*(8+13*open);
      const tip=x+side*(open*42-14+Math.sin(i)*6);
      g.fillStyle(0x100c16,fade).beginPath().moveTo(x-7,y)
        .lineTo(elbow-side*4,y-h*.57).lineTo(tip,y-h)
        .lineTo(elbow+side*5,y-h*.5).lineTo(x+7,y).closePath().fillPath();
      g.lineStyle(1.5,k%2?edge:glow,fade).beginPath().moveTo(x,y)
        .lineTo(elbow,y-h*.54).lineTo(tip,y-h).strokePath();
    }
    if(!this.sounded && p>.33 && p<.85 && v.isMe){
      Sound.awaken(this.odd);
      this.sounded=true;
    }
  }

  update(now,reduced){
    if(reduced || document.hidden){
      if(this.hunter!=null || this.echoes.size || this.trails.size)this.stop();
      return;
    }
    if(this.hunter!=null)this.rise(now);
    for(const [id,v] of this.scene.views){
      if(v.role!=='monster' || !v.visibleNow || !(v.flags&C.F.DASH)){
        this.trails.delete(id);
        continue;
      }
      const last=this.trails.get(id);
      const distance=last?Math.hypot(v.x-last.x,v.y-last.y):0;
      if(!last || distance>90){
        this.trails.set(id,{x:v.x,y:v.y,time:now});
        continue;
      }
      if(distance<9 || now-last.time<33)continue;
      const body=v.body;
      const echo=this.scene.add.image(last.x,last.y,v.textureKey)
        .setOrigin(body.originX,body.originY).setScale(v.normalScale)
        .setDepth(body.depth-.3).setAlpha(.53)
        .setTintFill(this.odd?(this.echoes.size%2?0xf835aa:0xe0ff62):0xff542f);
      this.echoes.add(echo);
      this.scene.tweens.add({targets:echo,alpha:0,scale:v.normalScale*.87,duration:210,
        onComplete:()=>{this.echoes.delete(echo);echo.destroy();}});
      this.scene.dust(last.x,last.y+21);
      last.x=v.x;last.y=v.y;last.time=now;
    }
    for(const id of this.trails.keys())if(!this.scene.views.has(id))this.trails.delete(id);
  }

  stop(){
    if(this.hunter!=null)this.finishRise();
    for(const echo of this.echoes){
      this.scene.tweens.killTweensOf(echo);
      echo.destroy();
    }
    this.echoes.clear();
    this.trails.clear();
  }
}
