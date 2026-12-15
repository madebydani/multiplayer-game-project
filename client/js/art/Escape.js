import { canvas, box, dot, path, fade, glow, seed } from './NightArt.js';
import { pose } from './Change.js';

const ink='#0b1017', cream='#fff1c8';
const clamp=x=>Math.max(0,Math.min(1,x));

function skyline(kind,odd,light) {
  const c=canvas(1200,640), rand=seed(865);
  const city=kind==='evac';
  box(c,fade(c,0,0,0,530,odd?'#241149':'#172a32',odd?'#994579':'#63756a',light),0,0,1200,640);
  dot(c,light,820,265,185);
  for(let i=0;i<80;i++) box(c,'#190e2119',rand()*1200,rand()*450,rand()*230,rand()*4);
  for(let j=0;j<2;j++) {
    const color=j?'#172124':'#293437a8';
    for(let x=-70;x<1300;x+=city?77:29) {
      const y=110+rand()*200+j*100;
      if(city){
        box(c,color,x,y,83,540-y);
        box(c,color,x+15,y-16,38,16);
        box(c,color,x+22,y-45,3,44);
        for(let a=x+7;a<x+65;a+=17) for(let b=y+14;b<500;b+=23)
          if(rand()<.21) box(c,cream+'87',a,b,8,11);
      } else {
        for(let k=0;k<4;k++){
          const h=y+k*58,w=22+k*17;
          path(c,color,[x,h,x+w,h+126,x,h+107,x-w,h+126]);
        }
      }
    }
  }
  if(kind==='bus'){
    box(c,'#273033',84,232,875,273);
    box(c,ink,65,215,916,19);
    for(let x=112;x<950;x+=62) for(let y=252;y<455;y+=89) {
      box(c,rand()<.13?light:ink,x,y,39,62);
      box(c,'#253133',x,y+21,39,5);
    }
    path(c,ink,[335,221,487,144,639,221]);
    box(c,ink,353,210,270,296);
    c.textAlign='center';c.font='900 30px sans-serif';c.fillStyle=cream;
    c.fillText('INSTITUTO',487,259);
    dot(c,cream,487,191,22);
    path(c,ink,[487,175,487,191,500,196],4);
  }
  box(c,ink,0,485,1200,155);
  for(let i=0;i<12000;i++) box(c,rand()<.5?'#00000022':'#ffffcc14',rand()*1200,rand()*640,2.4,1.8);
  return c.canvas;
}

function bus(c,t,light,passengers) {
  c.save();
  c.translate(215+840*t**3,331+Math.sin(41*t)*2);
  glow(c,448,113,180,cream);
  path(c,'#ffec9866',[438,104,930,28,931,190,438,125]);
  box(c,ink,-6,-6,460,164,18);
  box(c,light,0,0,448,147,14);
  box(c,'#171929',0,20,448,85);
  box(c,'#50212b',0,115,448,11);
  for(let i=0;i<6;i++) {
    const x=7+i*72;
    box(c,'#405057',x,25,66,72,5);
    c.save();c.beginPath();c.rect(x,25,66,72);c.clip();
    const person=passengers[passengers.length-1-(5-i)];
    if(person)c.drawImage(person.canvas,x-16,27,99,99);
    path(c,'#ffffff27',[x,25,x+38,25,x,80]);
    c.restore();
  }
  for(const x of [70,373]){
    dot(c,ink,x,144,37);dot(c,'#6d7980',x,144,19);
    const a=28*t**3;
    dot(c,ink,x+10*Math.cos(a),144+10*Math.sin(a),6);
  }
  box(c,cream,426,108,23,16);
  box(c,'#e82831',-2,108,18,16);
  c.restore();
}

function helicopter(c,t,light,passengers) {
  c.save();
  c.translate(588+635*t**4,385-191*t*t);
  c.rotate(.13*t);
  path(c,'#fff3c442',[114,41,390,350,28,350,90,41]);
  path(c,ink,[-90,-28,-327,-74,-348,-136,-389,-136,-355,-33,-96,25]);
  path(c,light,[-145,-23,-352,-62,-343,-45,-140,1]);
  box(c,ink,-12,-117,20,79);
  box(c,ink,-168,-81,308,159,70);
  box(c,light,-155,-70,282,133,61);
  box(c,'#25323c',-134,-55,238,88,36);
  c.save();
  c.beginPath();
  c.ellipse(-15,-10,119,44,0,0,Math.PI*2);
  c.clip();
  for(let i=0;i<passengers.length;i++){
    const x=-17+(i-(passengers.length-1)/2)*42;
    c.drawImage(passengers[i].canvas,x-47,-45,94,94);
  }
  c.restore();
  path(c,'#ffffff25',[-78,-55,-43,-55,-101,26,-121,17]);
  box(c,ink,-89,29,149,5);
  path(c,ink,[-86,48,-73,96,55,96,66,49],10);
  path(c,ink,[-116,97,102,97,121,83],9);
  glow(c,103,43,59,cream);dot(c,cream,103,43,10);
  dot(c,'#11112249',0,-114,302,11);
  const blade=302*Math.cos(t*82);
  path(c,ink,[-blade,-113,blade,-113],7);
  const x=Math.sin(t*68)*47,y=Math.cos(t*68)*47;
  path(c,cream,[-351-x,-64-y,-351+x,-64+y],6);
  dot(c,light,-351,-64,10);
  c.restore();
}

function fire(c,t,people,light) {
  const x=331-295*t*t;
  glow(c,x,395,324,light);
  for(let i=0;i<25;i++){
    const a=x+Math.sin(i*9)*84, h=143+92*Math.sin(i*7+19*t);
    path(c,i<16?light:cream,[a-35,477,a+17,416,a+Math.cos(i+17*t)*34,367-h*(i<16?1:.48),a+42,476]);
  }
  for(let i=0;i<6;i++) path(c,ink,[x-109,467+i*7,x+110,500-i*8],12);
  for(let i=0;i<72;i++){
    const u=(t*2+i*.321)%1;
    dot(c,cream,x+Math.sin(i)*106-u*92,412-u*340,2,5);
  }
  people.forEach((p,i)=>{
    const px=318+i*123+780*t**3,py=417+32*(i%2);
    dot(c,'#06080b',px,py+58,62,12);
    c.drawImage(p.canvas,px-84,py-84,168,168);
  });
}

// El epílogo ocupa la pausa que ya existe antes del podio.
export function playEscape(kind,theme,players,title) {
  const odd=theme==='67', light=odd?'#d9fb49':kind==='bus'?'#ffb139':'#ff6238';
  const people=players.filter(p=>p.role==='survivor').map(p=>({
    index:Math.max(0,window.HuntedShared.C.COLORS.indexOf(p.color)),ctx:canvas(128)
  }));
  const c=canvas(1200,640), el=c.canvas, sky=skyline(kind,odd,light);
  el.className='capture-art escape-art';
  el.setAttribute('role','img');
  el.setAttribute('aria-label',title);
  document.getElementById('hud').append(el);
  const start=performance.now();
  let frame,last=-100;
  function stop(){cancelAnimationFrame(frame);el.remove();}
  function draw(now){
    const t=clamp((now-start)/2200);
    if(t>=1 || document.hidden)return stop();
    frame=requestAnimationFrame(draw);
    if(now-last<30)return;
    last=now;
    el.style.opacity=clamp(Math.min(t*12,(1-t)*9));
    c.drawImage(sky,0,0);
    const running=kind==='effigies';
    const passengers=people.map(({ctx,index},i)=>{
      pose(ctx,theme,index,false,running ? .35 : Math.PI/2,t*(running?31:5)+i,running?1:0);
      return ctx;
    });
    if(kind==='bus'){
      for(let i=0;i<8;i++)box(c,'#ebd6a5',i*210-(t*t*520)%210,553,124,7);
      bus(c,t,light,passengers);
    }else if(kind==='evac'){
      dot(c,'#9b7955',564,510,252,31);
      dot(c,ink,564,510,233,26);
      path(c,cream,[485,493,458,524,485,493,472,509,637,509,651,493,624,524],13);
      helicopter(c,t,light,passengers);
    }else fire(c,t,passengers,light);
    box(c,fade(c,0,0,0,198,'#070917','#07091700'),0,0,1200,198);
    c.textAlign='center';c.font='1000 52px "Segoe UI",sans-serif';
    c.fillStyle=odd?'#ee277f':ink;
    c.fillText(title,604,109,1080);
    c.fillStyle=odd?light:cream;
    c.fillText(title,600,104,1080);
  }
  draw(start);
  return stop;
}
