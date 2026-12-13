// El ujier de la luna. El alto del dibujo no altera el radio de captura.
export function paintUsher(c,angle,phase,stride) {
  const ink='#090814', cloth='#201c32', edge='#63567f', bone='#fff6df', shade='#aba3c8';
  const fx=Math.cos(angle), fy=Math.sin(angle), step=Math.sin(phase)*stride;
  const breath=Math.sin(phase)*(1-stride), lift=Math.abs(step)*2+breath;
  const sides=fx>0?[1,-1]:[-1,1];
  const point=(side,depth,y)=>[side*fy+depth*fx,y+(depth*fy-side*fx)*.27];
  function line(color,w,...pts){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();
    for(const p of pts)c.lineTo(...p);
    c.stroke();
  }
  function fill(color,...pts) {
    c.beginPath();
    for(const p of pts)c.lineTo(...p);
    c.closePath();c.fillStyle=color;c.fill();
  }
  c.clearRect(0,0,128,128);
  c.save();
  c.translate(64,64);
  c.lineJoin=c.lineCap='round';
  // Faldones y extremidades de sombra detrás de la chaqueta.
  for(const s of sides) {
    const wave=5*Math.sin(phase*.83+s);
    const start=point(s*9,-4,-18);
    const mid=[s*(27+wave),-8];
    const bend=[s*(48+wave),-30+wave];
    const tip=[s*(39+wave),-53-wave];
    line(ink,6,start,mid,bend);
    line(edge,1.8,start,mid,bend);
    fill(ink,[bend[0]-3,bend[1]],[bend[0]+3,bend[1]],tip);
    const hip=point(s*6,0,14), knee=point(s*7,s*step*9+3,32);
    const foot=point(s*9,s*step*17,51-Math.max(0,s*Math.cos(phase))*stride*11);
    line(ink,9,hip,knee,foot,[foot[0]+fx*6,foot[1]+fy*3]);
    line('#383049',3,hip,knee,foot);
  }
  c.translate(fx*stride*2,-lift);
  function arm(s) {
    const d=-s*step;
    const spread=30+Math.sin(phase+s)*2;
    const shoulder=point(s*13,0,-18);
    const reach= -s*fx*13;
    const elbow=point(s*24,d*11+reach*.75,3);
    const wrist=point(s*spread,8+reach+d*13,23-d*6);
    line(ink,10,shoulder,elbow,wrist);
    line(cloth,6,shoulder,elbow,wrist);
    line(edge,1.7,shoulder,elbow,wrist);
    const [x,y]=wrist;
    line(bone,6,wrist,[x+fx*2,y+5]);
    for(let i=-1;i<=1;i++) {
      const base=[x+fy*i*3,y+4+i*fx*2], joint=[x+fx*4+i*6,y+9];
      const tip=[x+fx*8+i*5,y+21-3*Math.abs(i)];
      line(ink,4.5,base,joint,tip);
      line(shade,2,base,joint,tip);
      line(bone,2.1,joint,tip);
    }
  }
  arm(sides[0]);
  const w=10+Math.abs(fy)*6;
  line(edge,2.8,[-w,-23],[-9,4],[-15-fx*6,32]);
  line(edge,2.8,[w,-23],[9,4],[15-fx*6,32]);
  fill(ink,[-w,-23],[w,-23],[9,4],[15-fx*6,32],[-fx*6,17],[-15-fx*6,32],[-9,4]);
  fill(cloth,[-w,-21],[w,-21],[7,4],[10,15],[-10,15],[-7,4]);
  if(fy>-.12){
    const x=fx*8;
    fill(bone,[x-7,-23],[x+7,-23],[x,1]);
    for(const s of sides)fill(edge,[x+s*8,-23],[x+s*11,-10],[x+s*7,-11],[x,7]);
    fill('#ff397b',[x-4,-20],[x+4,-20],[x+1,-14],[x+3,2],[x,9],[x-3,2],[x-1,-14]);
  }else line(edge,1,[0,-17],[0,14]);
  arm(sides[1]);
  line(ink,11,[0,-22],[fx*4,-36]);
  c.translate(fx*5,-39+fy*2);
  c.rotate(fx*.18+Math.sin(phase*.6)*.06);
  const r=12-Math.abs(fx)*2;
  const g=c.createLinearGradient(-r,-7,r,3);
  g.addColorStop(0,bone);g.addColorStop(.55,'#e4dfea');g.addColorStop(1,'#807898');
  c.beginPath();c.ellipse(0,0,r,16,0,0,Math.PI*2);
  c.fillStyle=g;c.fill();c.strokeStyle=ink;c.lineWidth=2.8;c.stroke();
  if(fy>0){
    c.scale(fy,1);
    line('#604976',2,[-5,-13],[1,1],[-1,5],[3,14]);
    line('#dbff52',1,[-5,-13],[1,1],[-1,5],[3,14]);
  }
  c.restore();
}
