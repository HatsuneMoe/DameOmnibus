(() => {
  const album=document.querySelector('.fei-album');
  if(!album)return;
  const stack=album.querySelector('.fei-pages'), turns=album.querySelector('.fei-turners');
  if(!stack||!turns)return;
  const cards=[...stack.querySelectorAll('[data-leaf]')], links=[...album.querySelectorAll('[data-pick]')];
  const buttons=[...turns.querySelectorAll('[data-turn]')], live=turns.querySelector('[data-leaf-count]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let at=0, activeAnim=null, gesture=null, blockClickUntil=0;
  function show(n,update=false,animate=false,focus=false){
    if(!Number.isInteger(n)||n<0||n>=cards.length)return;
    activeAnim?.cancel();
    const before=at;at=n;
    cards.forEach((card,i)=>{card.inert=i!==n;card.setAttribute('aria-hidden',String(i!==n));});
    links.forEach((a,i)=>{if(i===n)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    buttons.forEach(b=>b.setAttribute('aria-disabled',String(!cards[n+Number(b.dataset.turn)])));
    live.textContent='第 '+(n+1)+' / '+cards.length+' 页';
    if(update){try{history.pushState(null,'','#'+cards[n].id);}catch{location.hash=cards[n].id;}}
    if(focus)cards[n].querySelector('[tabindex="-1"]').focus({preventScroll:true});
    if(animate&&before!==n&&!reduced.matches)activeAnim=cards[n].animate([{opacity:.28,transform:'translateX('+(n>before?12:-12)+'px)'},{opacity:1,transform:'none'}],{duration:250,easing:'ease-out'});
  }
  function restore(){
    const n=cards.findIndex(c=>'#'+c.id===location.hash);
    if(n>=0)show(n);
    else if(!location.hash||!album.id||location.hash==='#'+album.id)show(0);
  }
  links.forEach(a=>a.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();show(Number(a.dataset.pick),true,true,e.detail===0);
  }));
  buttons.forEach(b=>b.addEventListener('click',()=>show(at+Number(b.dataset.turn),true,true)));
  stack.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  stack.addEventListener('pointerup',e=>{
    if(gesture?.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    gesture=null;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){blockClickUntil=performance.now()+380;show(at+(dx<0?1:-1),true,true);}
  });
  stack.addEventListener('click',e=>{if(e.detail&&performance.now()<blockClickUntil){e.preventDefault();e.stopPropagation();}},true);
  stack.addEventListener('pointercancel',()=>{gesture=null;});
  addEventListener('popstate',restore);addEventListener('hashchange',restore);
  show(0);restore();album.classList.add('fei-enhanced');turns.hidden=false;
})();
