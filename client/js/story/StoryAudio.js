import { Settings } from '../settings.js';
import { synth } from '../audio/Sound.js';

// El roce empieza al despegar la esquina. Los pliegues crujen durante el giro
// y el borde golpea la pila de hojas al caer.
export function paper(board,short,burnt=false){
  const k=short ? .35 : burnt ? 1.48 : 1, pitch=(burnt ? .68 : .93)+Math.random()*.14;
  function brush(delay,dur,vol,freq,to,q=1){
    synth.noise({delay:delay*k,dur:dur*k,attack:dur*k*.22,filter:'bandpass',freq:freq*pitch,to:to*pitch,q,vol});
  }
  brush(.02,.19,.09,2300,6400);
  brush(.15,.43,.16,980,3400,.65);
  brush(.26,.34,.095,5500,1400,.7);
  for(let i=0;i<11;i++){
    const t=.1+.46*Math.random();
    brush(t,.025+Math.random()*.05,.028+Math.random()*.045,3200+Math.random()*3600,1100);
  }
  brush(.58,.14,.12,1800,410);
  brush(.61,.12,.08,5700,2350);
  if(board)synth.tone({type:'triangle',freq:118,to:44,dur:.18,vol:.15,delay:.59*k});
  if(burnt){
    // Fibras secas que se desprenden en dos tandas al flexionar la hoja.
    for(const start of [.18,.47]){
      brush(start,.21,.115,810,270,.65);
      for(let i=0;i<9;i++)brush(start+Math.random()*.14,.009+Math.random()*.043,
        .045+.086*Math.random(),3700+Math.random()*4900,740,1.35);
    }
  }
}

// Dos texturas independientes. No se reinicia ninguna envolvente de volumen
// por fotograma. Los chasquidos surgen en racimos con silencios desiguales.
function bed(ctx,fire){
  const hz=22050,n=Math.round(hz*(fire?31.7:23.1));
  const b=ctx.createBuffer(1,n,hz),a=b.getChannelData(0);
  let low=0,slow=0,mid=0;
  for(let i=0;i<n;i++){
    const white=Math.random()*2-1;
    low+=(white-low)*.046;
    slow+=(white-slow)*.013;
    mid+=(white-mid)*.18;
    a[i]=fire?(low-slow)*.088+(white-mid)*.0019:(mid-low)*.002;
  }
  if(fire){
    for(let i=0;i<n;){
      const size=1+Math.floor(Math.random()**2*8);
      for(let j=0;j<size;j++){
        const gain=(.015+Math.random()**2*.073)/(1+.42*j);
        const length=Math.floor(hz*(.007+Math.random()*.038));
        let prev=0;
        for(let k=0;k<length;k++){
          const v=Math.random()*2-1;
          a[(i+k)%n]+=(v-prev*.48)*gain*Math.exp(-5*k/length);
          prev=v;
        }
        i+=Math.floor(hz*(.008+Math.random()*.083));
      }
      i+=Math.floor(hz*(.08+Math.random()**2*1.35));
    }
  }
  return b;
}

export function campSound(){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC || !Settings.get('volume'))return ()=>{};
  // El lector gestiona su propio ambiente, sin tocar las pistas del juego.
  const ctx=new AC();
  const gain=ctx.createGain();
  gain.gain.value=0;
  gain.connect(ctx.destination);
  for(const fire of [true,false]){
    const source=ctx.createBufferSource();
    source.buffer=bed(ctx,fire);
    source.loop=true;
    source.connect(gain);
    source.start(0,Math.random()*source.buffer.duration);
  }
  function volume(){
    gain.gain.setTargetAtTime(document.hidden?0:Settings.get('volume')/100,ctx.currentTime,.18);
  }
  volume();
  document.addEventListener('visibilitychange',volume);
  return ()=>{
    document.removeEventListener('visibilitychange',volume);
    gain.gain.setTargetAtTime(0,ctx.currentTime,.045);
    setTimeout(()=>ctx.close(),260);
  };
}
