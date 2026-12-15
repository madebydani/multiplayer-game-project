// Los colores identifican personajes, incluso si al cambiar de piel cambia el nombre.
export function reactToRoster(list,previous,room) {
  if (!previous || previous.code!==room.code || previous.state!=='lobby' ||
      room.state!=='lobby' || document.hidden) return;
  const before=new Map(previous.players.map(p=>[p.id,p.color]));
  const players=room.players;
  const newcomer=players.findIndex(p=>!before.has(p.id));
  const owner=players.map(p=>players.findIndex(q=>before.get(q.id)===p.color));
  const swaps=owner.map((j,i)=>j>=0 && j!==i && owner[j]===i);
  if(newcomer<0 && !swaps.some(Boolean))return;

  const dots=players.map((_,i)=>list.children[i].querySelector('.dot'));
  const centers=dots.map(dot=>dot.getBoundingClientRect().top);
  const gold=room.settings.mode==='67'?'#d9ff44':'#ffce78';
  const rest='translate(0,0) rotate(0deg) scale(1)';
  const timing={duration:720,easing:'ease-in-out',fill:'backwards'};
  dots.forEach((dot,i)=>{
    const fresh=!before.has(players[i].id);
    if(swaps[i]){
      // Cada retrato arranca donde estaba su personaje y bordea al otro.
      const dy=centers[owner[i]]-centers[i], side=Math.sign(dy);
      dot.style.zIndex='2';
      dot.animate([
        {transform:'translateY('+dy+'px)',offset:0},
        {transform:'translate('+side*.87+'em,'+dy*.5+'px) rotate('+side*21+'deg) scale(.86)',offset:.4},
        {transform:'translateY(0) scale(1.19,.86)',offset:.74},
        {transform:rest}
      ],timing);
    }else if(fresh){
      dot.animate([
        {transform:'translateX(-.6em) rotate(-32deg) scale(.15)',opacity:0},
        {transform:'translateY(-.23em) rotate(12deg) scale(1.17)',opacity:1,offset:.46},
        {transform:'scale(1.12,.86)',offset:.7},
        {transform:rest}
      ],timing);
    }else{
      const look=newcomer>=0?Math.sign(newcomer-i):i%2?1:-1;
      dot.animate({transform:[rest,'translateY(.09em) scale(1.1,.84)',
        'translateY(-.29em) rotate('+look*16+'deg) scale(.97,1.08)',
        'translateY(.04em) rotate('+(-look*8)+'deg)',rest]},
        {...timing,duration:540,delay:55*i+(newcomer<0?240:65)});
      return;
    }
    const delay=fresh?220:415;
    dot.parentNode.animate([{borderColor:gold,boxShadow:'inset 4px 0 '+gold},{}],
      {duration:600,delay,easing:'ease-out'});
  });
}
