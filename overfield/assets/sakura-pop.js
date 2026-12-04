(() => {
  const root=document.getElementById('sakura-pop');
  if(!root)return;
  const book=root.querySelector('.sakura-book'), scene=root.querySelector('svg'), fei=root.querySelector('.sk-fei'), path=root.querySelector('.sk-trace');
  const buttons=[...root.querySelectorAll('[data-stop]')], notes=[...root.querySelectorAll('[data-stop-note]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), total=path.getTotalLength(), stops=[.25,.90,.99];
  let current=0, index=0, open=false, frame=0, visibilityFrame=0, timer=0, hasEntered=false;
  function position(t){
    const p=path.getPointAtLength(t*total);
    fei.setAttribute('transform','translate('+p.x.toFixed(1)+' '+p.y.toFixed(1)+')');
    path.style.strokeDasharray=total+' '+total;
    path.style.strokeDashoffset=total*(1-t);
    current=t;
  }
  function walk(next){
    cancelAnimationFrame(frame);
    const initial=current, start=performance.now(), duration=420+Math.abs(next-initial)*1550;
    const arrive=()=>{fei.classList.remove('is-walking');book.classList.toggle('is-at-water',next===stops[1]);};
    if(reduced.matches||Math.abs(next-initial)<.005){position(next);arrive();return;}
    book.classList.remove('is-at-water');
    fei.classList.add('is-walking');
    const step=(now)=>{
      const p=Math.min(1,(now-start)/duration);
      position(initial+(next-initial)*(.5-.5*Math.cos(p*Math.PI)));
      if(p<1)frame=requestAnimationFrame(step);else arrive();
    };
    frame=requestAnimationFrame(step);
  }
  function select(i,user=false){
    index=i;
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    notes.forEach((n,j)=>{n.hidden=i!==j;});
    if(user){
      clearTimeout(timer);
      if(!open){open=true;book.dataset.open='true';}
      hasEntered=true;
      walk(stops[i]);
    }
  }
  function check(){
    visibilityFrame=0;
    const r=scene.getBoundingClientRect(), h=window.visualViewport?.height||innerHeight;
    const ratio=Math.max(0,Math.min(h,r.bottom)-Math.max(0,r.top))/Math.min(h,r.height);
    if(!open&&(ratio>=.68||reduced.matches)){
      open=true;book.dataset.open='true';
      if(!hasEntered){hasEntered=true;timer=setTimeout(()=>walk(stops[index]),reduced.matches?0:750);}
      else if(!fei.classList.contains('is-walking'))walk(stops[index]);
    }else if(open&&ratio<.36&&!reduced.matches&&!book.contains(document.activeElement)){
      open=false;book.dataset.open='false';
      clearTimeout(timer);cancelAnimationFrame(frame);fei.classList.remove('is-walking');
    }
  }
  function schedule(){if(!visibilityFrame)visibilityFrame=requestAnimationFrame(check);}
  buttons.forEach((button,i)=>button.addEventListener('click',()=>select(i,true)));
  const umbrella = root.querySelector('#sakura-umbrella');
  root.querySelector('.sk-umbrella-entry')?.addEventListener('click', e => {
    if (!umbrella || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    umbrella.open = true;
    if (location.hash !== '#sakura-umbrella') history.pushState(null, '', '#sakura-umbrella');
    umbrella.querySelector('summary').focus({preventScroll:true});
    umbrella.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
  });
  book.addEventListener('focusout',schedule);
  reduced.addEventListener('change',()=>{walk(stops[index]);schedule();});
  position(0);select(0);book.classList.add('is-active');
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});window.visualViewport?.addEventListener('resize',schedule,{passive:true});
  schedule();
})();
