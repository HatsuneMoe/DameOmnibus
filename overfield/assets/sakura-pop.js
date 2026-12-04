(() => {
  const root=document.getElementById('sakura-pop');
  if(!root)return;
  const book=root.querySelector('.sakura-book'), scene=root.querySelector('svg');
  const fei=root.querySelector('.sk-fei'), doll=fei.querySelector('.sk-paper-doll'), path=root.querySelector('.sk-trace');
  const buttons=[...root.querySelectorAll('[data-stop]')], notes=[...root.querySelectorAll('[data-stop-note]')];
  const jumpButton=root.querySelector('.sk-umbrella-entry'), jumpLabel=jumpButton.querySelector('span');
  const status=root.querySelector('.sk-umbrella-status');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), total=path.getTotalLength(), stops=[.25,.90,.99];
  const umbrellas=[{x:389,y:220},{x:495,y:174},{x:617,y:132}];
  const labels=['踩第一把纸伞 ↗','踩第二把纸伞 ↗','踩第三把纸伞 ↗','下来留张纸条 ↘'];
  const reports=['第一把花伞在红桥下面，点它试试。','从粉伞上看，竹台前还有一把蓝伞。','蓝伞上再抬头，树梢边那把是下一站。','三把都踩到了，可以下来留张纸条。'];
  let current=0, point=null, index=0, jumpStep=0, open=false, frame=0, visibilityFrame=0, timer=0, hasEntered=false, airborne=false, finishMotion=null;

  const pathPoint=t=>path.getPointAtLength(t*total);
  function put(p){
    point={x:p.x,y:p.y};
    fei.setAttribute('transform','translate('+p.x.toFixed(1)+' '+p.y.toFixed(1)+')');
  }
  function position(t){
    put(pathPoint(t));
    path.style.strokeDasharray=total+' '+total;
    path.style.strokeDashoffset=total*(1-t);
    current=t;
  }
  function writing(on){
    book.classList.toggle('is-writing',on);
    const next=on&&root.querySelector('#sk-fei-writing')?'#sk-fei-writing':'#sk-paper-fei';
    if(doll.getAttribute('href')!==next)doll.setAttribute('href',next);
  }
  function setJumpUI(step, message=reports[step]){
    jumpStep=step;
    book.dataset.umbrellaStep=String(step);
    jumpButton.dataset.jump=String(step);
    jumpButton.removeAttribute('aria-disabled');
    jumpLabel.textContent=labels[step];
    status.textContent=message;
  }
  function clearMove(){
    cancelAnimationFrame(frame);
    frame=0;
    finishMotion=null;
    fei.classList.remove('is-jumping','is-walking');
    book.classList.remove('is-at-water');
    writing(false);
  }
  function animate(duration, draw, done){
    if(reduced.matches){draw(1);done();return;}
    const start=performance.now();
    finishMotion=()=>{frame=0;finishMotion=null;draw(1);done();};
    const step=now=>{
      const p=Math.min(1,(now-start)/duration);
      draw(p);
      if(p<1)frame=requestAnimationFrame(step);else finishMotion?.();
    };
    frame=requestAnimationFrame(step);
  }
  function leap(to,height,done){
    const from=point;
    const duration=480+Math.min(320,Math.abs(to.x-from.x)*1.1);
    fei.classList.add('is-jumping');
    airborne=true;
    animate(duration,t=>{
      put({x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t-4*height*t*(1-t)});
    },()=>{
      fei.classList.remove('is-jumping');
      done();
    });
  }
  function nearbyPath(x){
    // Pick the nearest horizontal station on the painted path before resuming a walk.
    let best=0;
    for(let i=1;i<=100;i++)if(Math.abs(pathPoint(i/100).x-x)<Math.abs(pathPoint(best).x-x))best=i/100;
    return best;
  }
  function walk(next,onArrival){
    const wasAirborne=airborne;
    clearMove();
    const arrive=()=>{
      fei.classList.remove('is-walking');
      book.classList.toggle('is-at-water',next===stops[1]);
      writing(next===stops[2]);
      onArrival?.();
    };
    const groundWalk=()=>{
      const initial=current, delta=next-initial;
      if(Math.abs(delta)<.005||reduced.matches){position(next);arrive();return;}
      fei.classList.add('is-walking');
      animate(420+Math.abs(delta)*1550,t=>position(initial+delta*(.5-.5*Math.cos(t*Math.PI))),arrive);
    };
    if(wasAirborne){
      const t=nearbyPath(point.x);
      leap(pathPoint(t),22,()=>{airborne=false;position(t);groundWalk();});
    }else{
      groundWalk();
    }
  }
  function select(i,user=false){
    index=i;
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    notes.forEach((n,j)=>{n.hidden=i!==j;});
    if(user){
      clearTimeout(timer);
      if(!open){open=true;book.dataset.open='true';}
      hasEntered=true;
      const fromUmbrellas=i===2&&jumpStep===3;
      setJumpUI(0,fromUmbrellas?'菲正回到小径。':reports[0]);
      walk(stops[i],fromUmbrellas?()=>{status.textContent='菲回到小径留纸条了。还可以再踩一次纸伞。';}:null);
    }
  }
  function openScene(){
    open=true;book.dataset.open='true';
    if(!hasEntered){
      hasEntered=true;
      timer=setTimeout(()=>{timer=0;walk(stops[index]);},reduced.matches?0:750);
    }
  }
  function check(){
    visibilityFrame=0;
    const r=scene.getBoundingClientRect(), h=window.visualViewport?.height||innerHeight;
    const ratio=Math.max(0,Math.min(h,r.bottom)-Math.max(0,r.top))/Math.min(h,r.height);
    if(!open&&(ratio>=.68||reduced.matches)){
      openScene();
    }else if(open&&ratio<.36&&!reduced.matches&&!book.contains(document.activeElement)){
      // Preserve Fei's last spot, including a landing or writing, when the paper closes.
      open=false;book.dataset.open='false';
    }
  }
  function schedule(){if(!visibilityFrame)visibilityFrame=requestAnimationFrame(check);}
  buttons.forEach((button,i)=>button.addEventListener('click',()=>select(i,true)));
  jumpButton.addEventListener('click',()=>{
    if(jumpButton.getAttribute('aria-disabled')==='true')return;
    if(jumpStep===3){select(2,true);return;}
    clearTimeout(timer);
    hasEntered=true;
    const next=jumpStep;
    clearMove();
    jumpButton.setAttribute('aria-disabled','true');
    leap(umbrellas[next],next===0?36:next===1?25:18,()=>setJumpUI(next+1));
  });
  book.addEventListener('focusout',schedule);
  reduced.addEventListener('change',()=>{
    if(frame&&reduced.matches){
      // Finish the active movement immediately rather than switching routes on preference changes.
      cancelAnimationFrame(frame);
      const pending=finishMotion;
      pending?.();
    }
    schedule();
  });
  position(0);select(0);setJumpUI(0);book.classList.add('is-active');
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});window.visualViewport?.addEventListener('resize',schedule,{passive:true});
  schedule();
})();