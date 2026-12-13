// Paletas y vestuario de las caricaturas V7 de textures.js.
export const SKINS = [
    { skin: '#e8b99a', hair: '#624534', jacket: '#24262a', style: 'tech' }, // Elon Musk
    { skin: '#e1b395', hair: '#3e281c', jacket: '#323b44', style: 'streamer' }, // El Xokas
    { skin: '#9a6246', hair: '#211815', jacket: '#f0f3f5', style: 'football' }, // Mbappé
    { skin: '#d8a383', hair: '#352a26', jacket: '#263347', style: 'tie' }, // Pedro Sánchez
    { skin: '#dfb598', hair: '#77685b', jacket: '#263347', style: 'glasses' }, // Anotop at
    { skin: '#d8a481', hair: '#21171c', jacket: '#a72b71', style: 'stage' }, // La Falete
  ];
// El vestuario sigue las seis fichas originales de Hunted. El cuerpo y la
// marcha son los de Cast, con la misma banda de color por plaza de la sala.
export function costume(a, ctx, forward, south, {line,shape,oval}) {
  const x = forward*12;
  const ink = '#10141f', white = '#fff6db', gold = '#ffcb52';
  ctx.save();
  ctx.translate(south<0 ? -x : x,0);
  ctx.scale(1-Math.abs(forward)*.3,1);
  switch(a.style) {
    case 'football':
      ctx.font='900 16px Arial';
      ctx.textAlign='center';ctx.fillStyle=ink;
      ctx.fillText('9',0,17);
      for(const side of [-1,1])line(ink,2,[side*13,1],[side*14,13]);
      break;
    case 'tie': case 'glasses':
      if (south<0)break;
      shape(white,[[-12,-5],[12,-5],[0,20]]);
      shape(a.style==='tie'?'#fa3f48':'#5ea1e9',[[-5,-2],[5,-2],[2,5],[5,14],[0,19],[-5,14],[-2,5]]);
      for(const side of [-1,1])line('#617598',2,[side*15,-2],[side*10,8],[side*12,9],[side*4,17]);
      break;
    case 'tech':
      if(south>=0) {
        line(white,3.8,[-6,4],[6,17]);line(white,2.6,[6,4],[-6,17]);
      }
      break;
    case 'streamer':
      for(const side of [-1,1])line('#ae9ee3',2,[side*6,0],[side*7,10]);
      shape('#a676ff',[[-6,6],[6,6],[6,13],[1,13],[-3,17],[-3,13],[-6,13]]);
      break;
    case 'stage':
      for(const side of [-1,1]){
        line(gold,3,[side*15,-3],[0,12],[side*13,17]);
        oval('#ffec7d',side*13,6,2,2);
      }
      oval('#ffeb93',0,12,4,4,1.5);
  }
  ctx.restore();
}

export function classicHead(a, ctx, forward, rear, {line,shape,oval}) {
  const {style,skin,hair}=a, ink='#10141f', gold='#ffd35c';
  const glasses=style==='glasses', host=style==='streamer', stage=style==='stage';
  const sport=style==='football', tech=style==='tech';
  const w=stage?27:sport?21:23;
  const x=forward*11;
  ctx.save();
  ctx.translate(0,-9);
  if(stage)oval(hair,-forward*22,0,13,16,4);
  oval(hair,0,-2,w+1,24,4);
  for(const d of [-1,1])oval(skin,d*w,5,4,6,2.5);
  if(!rear) {
    ctx.save();ctx.translate(x,0);ctx.scale(1-Math.abs(forward)*.24,1);
    oval(skin,0,3,w-2,20,3);
    if(host) {
      shape(hair,[[-20,1],[-15,11],[-8,10],[0,8],[9,10],[15,11],[20,1],[18,16],[9,24],[0,26],[-11,23],[-18,16]],2);
      oval(skin,0,15,7,3);
    }
    for(const d of [-1,1]){
      if(d*forward>.86)continue;
      const ex=d*9+forward*4;
      if(stage)line('#753757',6,[ex-d*4,2],[ex+d*5,0]);
      oval(ink,ex,5,2.9,4.1);
      const brow=tech?-3:stage?-5:-4;
      line(hair,stage||host?3.7:3,[ex-d*5,brow+2],[ex+d*3,brow-1],[ex+d*6,brow]);
      if(host||glasses){
        ctx.beginPath();ctx.roundRect(ex-8,0,16,11,3);
        ctx.fillStyle='#8ccffa26';ctx.fill();
        ctx.strokeStyle=ink;ctx.lineWidth=host?3.4:2.6;ctx.stroke();
        line('#f3fcff',1.6,[ex-5,4],[ex-3,3]);
      }
    }
    if(host||glasses)line(ink,3,[forward*4-2,4],[forward*4+2,4]);
    if(stage) {
      oval('#b01c51',0,14,7,2.8);
      line('#ff869e',1.5,[-3,13],[2,13]);
    } else if(tech||sport) {
      line('#542823',2.2,[-7,14],[0,16],[8,12]);
    } else line('#532b29',2,[-5,15],[4,15]);
    ctx.restore();
  }
  if(sport){
    if(!rear)shape(hair,[[-21,-4],[-18,-16],[0,-23],[17,-17],[21,-4],[14,-10],[2,-8],[-14,-10]]);
    for(let k=0;k<8;k++)oval('#47322a',k*4-14,-15+Math.cos(k*2)*2,1.3,1.3);
  } else if(host) {
    if(!rear)shape(hair,[[-21,-2],[-17,-18],[0,-22],[18,-18],[21,-2],[14,-13],[5,-9],[-6,-9],[-15,-13]]);
    line(ink,7,[-26,4],[-25,-11],[-17,-24],[-6,-29],[6,-29],[17,-24],[25,-11],[26,5]);
    line('#67738b',2,[-23,-14],[-16,-24],[-5,-27],[6,-27],[14,-24]);
    for(const d of [-1,1]){
      oval('#394256',d*25,4,6,11,3);
      line('#b57eff',2.8,[d*27,1],[d*27,7]);
    }
    line(ink,3,[-25,9],[-21,16],[-10,17]);oval(ink,-9,17,4,3);
  } else if(stage){
    shape(hair,[[-26,-2],[-22,-17],[-6,-26],[14,-21],[24,-14],[26,-2],[16,-9],[0,-6],[-15,-10]]);
    line('#543847',2,[-18,-15],[-7,-20],[5,-21]);
    for(const d of [-1,1]){
      oval(ink,d*26,13,6,8);oval(gold,d*26,13,5,7);oval(hair,d*26,13,2.5,4);
    }
  } else {
    ctx.save();
    if(tech)ctx.scale(-1,1);
    const highlight=glasses?'#c8baa7':tech?'#976244':'#665855';
    shape(hair,[[-22,-1],[-24,-16],[-16,-25],[1,-28],[19,-32],[17,-26],[24,-26],[20,-11],[10,-7],[-8,-10],[-16,-7]],3);
    line(highlight,3,[-16,-16],[-8,-20],[2,-19],[14,-23]);
    if(glasses) {
      line(highlight,3,[-16,-22],[-7,-25],[5,-24]);
      for(const d of [-1,1]) line('#d6d1be',3,[d*21,-10],[d*21,0]);
    }
    if(tech&&!rear)shape(hair,[[-11,-11],[1,-5],[12,-12]]);
    ctx.restore();
  }
  ctx.restore();
}
