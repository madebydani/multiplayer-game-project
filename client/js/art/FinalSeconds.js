import { canvas, path, seed } from './NightArt.js';

// El lienzo de Phaser contiene el escenario y las luces. El HUD vive fuera de #game.
export function finalSeconds(world,odd) {
  const c=canvas(960,540), rand=seed(6017);
  const shards=Array.from({length:88},(_,i)=>({
    side:i%4, x:rand(), length:18+rand()**3*93, width:3+rand()*19, phase:rand()*6.28
  }));
  const rim=c.createRadialGradient(480,270,175,480,270,540);
  rim.addColorStop(0,'#00000000');
  rim.addColorStop(.55,odd?'#64055240':'#54031140');
  rim.addColorStop(1,odd?'#ef158bce':'#ae2118d9');
  const edge=odd?'#daff53':'#fe603c';
  const original=world.style.transform;
  c.canvas.style.cssText='position:absolute;inset:0;pointer-events:none';
  c.canvas.setAttribute('aria-hidden','true');
  world.after(c.canvas);
  let last=-Infinity;
  function draw(ms,now) {
    if(now-last<30)return;
    last=now;
    const t=Math.max(0,Math.min(1,1-ms/10000));
    const wave=2*Math.PI*(t*3+t*t*5);
    const beat=Math.pow(1-(ms%1000)/1000,4);
    const strength=t*(.35+.65*t);
    const zoom=1+strength*(.052+.028*beat);
    const tilt=strength*Math.sin(wave)*2.1;
    const roll=strength*Math.sin(wave*.5)*.64;
    world.style.transform='perspective(120vmax) scale('+zoom+') rotateY('+tilt+'deg) rotateX('+
      strength*1.6*Math.cos(wave*.7)+'deg) skewX('+roll+'deg) rotate('+roll*.5+'deg)';
    c.clearRect(0,0,960,540);
    c.globalAlpha=t*(.76+.24*beat);
    c.fillStyle=rim;
    c.fillRect(0,0,960,540);
    for(const s of shards){
      const size=s.side%2?540:960;
      const depth=s.length*strength*(.83+.24*Math.sin(wave+s.phase)+.25*beat);
      c.save();
      c.translate(s.side===1||s.side===2?960:0,s.side>=2?540:0);
      c.rotate(s.side*Math.PI/2);
      c.translate(size*s.x,0);
      const dx=(.5-s.x)*depth*.88+depth*.21*Math.sin(s.phase+wave*.5);
      const spike=[-s.width,0,dx*.38,depth*.53,dx*.21,depth*.48,dx,depth,s.width,0];
      path(c,'#080710dc',spike);
      if(s.length>55)path(c,edge,spike.slice(0,8),1.4);
      c.restore();
    }
  }
  return {draw,stop(){
    world.style.transform=original;
    c.canvas.remove();
  }};
}
