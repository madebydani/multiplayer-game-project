import { burn } from './Ash.js';
import { capitulos, epigrafe } from './Manuscript.js';
import { Chronicles } from '../chronicles/Chronicles.js';
import { parchment, engraving } from './Engravings.js';
import { camp } from './Camp.js';
import { campSound, paper } from './StoryAudio.js';
import { Settings } from '../settings.js';

const $=id=>document.getElementById(id);
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);
function add(parent,tag,cls,text){
  const node=document.createElement(tag);
  node.className=cls;
  if(text)node.textContent=text;
  parent.append(node);
  return node;
}
function paragraph(source){
  const block=document.createElement(source==='---'?'hr':'p');
  if(source==='---')return block;
  const n=source.startsWith('**')?2:source.startsWith('*')?1:0;
  if(n)add(block,n===2?'strong':'em','',source.slice(n,-n));
  else block.textContent=source;
  return block;
}

function paginate(volume,chapter){
  // Medir la fuente efectiva en el propio libro. Solo se divide un párrafo
  // si ni siquiera cabe en una cara libre o si deja espacio para varias líneas.
  const test=add(volume,'div','folio');
  test.style.visibility='hidden';
  const pages=[];
  let article;
  function fresh(){
    article=add(test,'article','script'+(pages.length?' continuation':''));
    pages.push(article);
    if(pages.length===1){
      add(article,'header','',chapter.numero);
      add(article,'h2','',chapter.titulo);
      add(article,'hr','');
    }
  }
  fresh();
  const full=()=>article.scrollHeight>article.clientHeight;
  for(const source of chapter.texto){
    const block=paragraph(source);
    article.append(block);
    if(!full())continue;
    block.remove();
    const words=source.split(' ');
    if(!source.startsWith('*') && words.length>10){
      while(words.length){
        const p=add(article,'p','');
        let lo=0,hi=words.length;
        while(lo<hi){
          const mid=Math.ceil((lo+hi)/2);
          p.textContent=words.slice(0,mid).join(' ');
          if(full())hi=mid-1;else lo=mid;
        }
        if(lo===words.length){p.textContent=words.join(' ');break;}
        if(lo>=9 || article.children.length===1){
          const take=Math.max(1,Math.min(lo,words.length-4));
          p.textContent=words.splice(0,take).join(' ');
        }else p.remove();
        fresh();
      }
    }else{
      fresh();article.append(block);
    }
  }
  // Equilibrar el último pliego por altura real, conservando los párrafos.
  if(pages.length>1){
    if(pages.length%2===0)fresh();
    const left=pages.at(-2),right=pages.at(-1);
    const blocks=[...left.children,...right.children];
    let best=left.children.length,diff=Infinity;
    const used=face=>face.lastElementChild.offsetTop+face.lastElementChild.offsetHeight;
    for(let i=1;i<blocks.length;i++){
      if(blocks[i-1].tagName==='HR')continue;
      left.replaceChildren(...blocks.slice(0,i));
      right.replaceChildren(...blocks.slice(i));
      if(left.scrollHeight>left.clientHeight || right.scrollHeight>right.clientHeight)continue;
      const delta=Math.abs(used(left)-used(right));
      if(delta<diff){best=i;diff=delta;}
    }
    left.replaceChildren(...blocks.slice(0,best));
    right.replaceChildren(...blocks.slice(best));
    if(!right.children.length){right.remove();pages.pop();}
  }
  test.remove();
  return pages;
}

function bind(volume,paperGrain){
  volume.replaceChildren();
  const sheets=[],spreads=[null];
  const sheet=()=>{const el=add(volume,'div','folio');sheets.push(el);return el;};
  const cover=add(sheet(),'div','leaf binding');
  cover.append(engraving('mergo','Historia del monstruo. Portada de Mergo',true));
  capitulos.forEach((chapter,chapterId)=>{
    const {numero,titulo,ilustracion,descripcion,texto,quemado}=chapter;
    const pages=quemado?[null]:paginate(volume,chapter);
    for(let i=0;i<pages.length;i+=2){
      spreads.push({chapterId,offset:i,quemado,numero,titulo});
      const left=add(sheets.at(-1),'div','leaf verso');
      const right=add(sheet(),'div','leaf');
      if(!i){
        const plate=add(left,'div','plate');
        plate.append(engraving(ilustracion,descripcion));
        if(!chapterId)add(plate,'blockquote','',epigrafe);
      }else left.append(pages[i-1]);
      if(quemado){
        burn(left,true,paperGrain);burn(right,false,paperGrain);
        const fragments=add(right,'article','fragments');
        for(const text of texto)fragments.append(paragraph(text));
      }else{
        right.append(pages[i]);
        add(right,'footer','','—  '+(spreads.length-1)+'  —');
      }
    }
    if(pages.length%2===0){
      spreads.push({chapterId,offset:pages.length,numero,titulo});
      add(sheets.at(-1),'div','leaf verso').append(pages.at(-1));
      const ending=add(sheet(),'div','leaf');
      add(ending,'div','plate ending').append(engraving(ilustracion,descripcion));
    }
  });
  return {sheets,spreads};
}

export function enterStory(back){
  const screen=$('screen-story'),volume=$('codex'),reading=$('reading');
  const prev=$('story-prev'),next=$('story-next'),number=$('story-number');
  const nav=reading.querySelector('nav');
  const reduced=Settings.get('reducedMotion');
  const paperGrain=parchment();
  volume.style.setProperty('--paper-grain','url('+paperGrain.toDataURL('image/jpeg',.91)+')');
  let {sheets,spreads}=bind(volume,paperGrain),end=sheets.length-1;
  let inspectStart=-Infinity,resizeTimer;
  const drawCamp=camp($('camp')),stopSound=campSound();
  const events=new AbortController();
  const on=(node,type,fn)=>node.addEventListener(type,fn,{signal:events.signal});
  let index=0,turn=null,frame,last=-Infinity,exitStart=null,resolveExit,leaving;
  let start=performance.now();
  function controls(){
    const current=spreads[index];
    number.textContent=!current?'Abrir el libro':current.quemado ?
      current.numero+' — '+current.titulo : index+'  /  '+end;
    number.classList.toggle('ash-label',!!current?.quemado);
    screen.classList.toggle('examining',!!current?.quemado && !reduced);
    if(current?.quemado)inspectStart=performance.now();
    // Crónicas: la página quemada y la última página del libro
    if(current?.quemado)Chronicles.unlock('fuego');
    if(index===end && end>0)Chronicles.unlock('ecos');
    prev.disabled=index===0;
    next.disabled=index===end;
    next.setAttribute('aria-label',index?'Página siguiente':'Abrir el libro');
    sheets.forEach((s,i)=>{
      for(const face of s.children){
        const visible=i+(face.classList.contains('verso')?1:0)===index;
        face.inert=!visible;
        face.setAttribute('aria-hidden',String(!visible));
        const script=face.querySelector('.script');
        if(script){
          script.tabIndex=visible && script.scrollHeight>script.clientHeight ? 0 : -1;
          if(visible)script.scrollTop=0;
        }
      }
    });
  }
  function move(dir){
    if(turn || leaving || index+dir<0 || index+dir>end)return;
    screen.classList.remove('examining');
    const now=performance.now();
    start=Math.min(start,now-1950);
    const damaged=spreads[index]?.quemado || spreads[index+dir]?.quemado;
    paper(index===0 || index+dir===0,reduced,damaged);
    if(reduced){index+=dir;controls();}
    else turn={dir,start:now,sheet:Math.min(index,index+dir),damaged,duration:damaged?1210:820};
    last=-Infinity;
  }
  on(prev,'click',()=>move(-1));on(next,'click',()=>move(1));
  on(number,'click',()=>{if(!index)move(1);});
  let finger=null,swiped=false;
  on(volume,'pointerdown',e=>{finger=[e.clientX,e.clientY];swiped=false;});
  on(volume,'pointerup',e=>{
    if(!finger)return;
    const dx=e.clientX-finger[0],dy=e.clientY-finger[1];
    if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.5){
      swiped=true;move(dx<0?1:-1);
    }
    finger=null;
  });
  on(volume,'click',e=>{
    if(swiped || turn)return;
    const script=e.target.closest('.script');
    if(script && script.scrollHeight>script.clientHeight)return;
    const face=e.target.closest('.leaf');
    if(face)move(face.classList.contains('verso')?-1:1);
  });
  on(window,'keydown',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.key==='Escape'){e.preventDefault();back();return;}
    if(['ArrowLeft','ArrowRight','PageUp','PageDown'].includes(e.key)){
      e.preventDefault();move(['ArrowLeft','PageUp'].includes(e.key)?-1:1);
    }
  });
  function reflow(){
    const place=spreads[index];
    turn=null;
    ({sheets,spreads}=bind(volume,paperGrain));
    end=sheets.length-1;
    if(place)index=spreads.findLastIndex(p=>p?.chapterId===place.chapterId && p.offset<=place.offset);
    last=-Infinity;
    controls();
  }
  on(window,'resize',()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(reflow,120);
  });
  function render(now){
    frame=requestAnimationFrame(render);
    if(document.hidden)return;
    if(now-last<(turn?14:30))return;
    last=now;
    const elapsed=now-start;
    const intro=reduced?1:clamp(elapsed/1900);
    const out=exitStart===null?0:clamp((now-exitStart)/560);
    const zoom=ease(clamp(intro/.48))*(1-ease(clamp((intro-.49)/.51)));
    const show=ease(clamp((intro-.42)/.56))*(1-ease(out));
    const time=reduced?0:elapsed/1000;
    const p=turn?clamp((now-turn.start)/turn.duration):0;
    const at=index+(turn?turn.dir*ease(clamp((p-.12)/.76)):0),open=clamp(at);
    const age=now-inspectStart;
    const inspect=!reduced && !turn && spreads[index]?.quemado ?
      ease(clamp(age/480))*(1-ease(clamp((age-1350)/780))) : 0;
    const [x,y]=drawCamp(time,zoom,open,p,turn?.dir||1,turn?.sheet===0,inspect,turn?.damaged);
    const W=screen.clientWidth,H=screen.clientHeight;
    const bookX=reading.offsetLeft,bookY=reading.offsetTop;
    const dx=(x+(W*.49-x)*zoom-bookX)*(1-show);
    const dy=(y+(H*.51-y)*zoom-bookY)*(1-show);
    // La cámara de Phaser siempre queda detrás de un fondo opaco.
    screen.style.setProperty('--curtain',String(Math.max(1-clamp(intro*4),ease(out))));
    nav.style.opacity=String(clamp((show-.77)/.23));
    volume.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate('+((1-show)*-17)+'deg) scale('+(.14+.86*show)+') translateX('+(-25*(1-open))+'%)';
    volume.style.opacity=String(clamp(show*2.7));
    // Bajo los dos folios quemados quedan el verso anterior y el recto siguiente.
    // Mantenerlos también durante el giro, sea cual sea el sentido de lectura.
    const burntIndex=spreads[index]?.quemado ? index : turn?.damaged ? index+turn.dir : null;
    sheets.forEach((s,i)=>{
      const visible=i===index || i===index-1 ||
        (burntIndex!==null && (i===burntIndex-2 || i===burntIndex+1)) ||
        (turn && (i===index+turn.dir || i===index+turn.dir-1));
      s.hidden=!visible;
      if(!visible)return;
      const progress=clamp(at-i),moving=turn?.sheet===i;
      s.style.zIndex=String(moving?2*end+1:i<at?i+1:end-i+1);
      s.style.transform='rotateY('+(-180*progress)+'deg) skewY('+(-3*Math.sin(progress*Math.PI))+'deg)';
      s.style.setProperty('--curl',String(.6*Math.sin(progress*Math.PI)));
    });
    if(turn && p===1){index+=turn.dir;turn=null;controls();last=-Infinity;}
  }
  controls();render(start);
  return {
    exit(){
      if(reduced)return Promise.resolve();
      if(!leaving){
        exitStart=performance.now();
        leaving=new Promise(resolve=>{resolveExit=resolve;setTimeout(resolve,560);});
      }
      return leaving;
    },
    stop(){
      cancelAnimationFrame(frame);events.abort();resolveExit?.();stopSound();
      volume.replaceChildren();volume.removeAttribute('style');
      clearTimeout(resizeTimer);
      screen.classList.remove('examining');
      screen.style.removeProperty('--curtain');
    }
  };
}
