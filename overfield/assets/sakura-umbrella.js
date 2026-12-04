(() => {
  const panel = document.querySelector('#sakura-umbrella');
  if (!panel) return;
  const svg = panel.querySelector('svg'), fei = panel.querySelector('.sup-fei'), paper = panel.querySelector('.sup-paper');
  const canopies = [...panel.querySelectorAll('[data-canopy]')], traces = [...panel.querySelectorAll('[data-past]')];
  const status = panel.querySelector('.sup-status'), reset = panel.querySelector('.sup-reset'), target = panel.querySelector('.sup-landing');
  const stops = [[59,252],[164,211],[85,131],[266,67]], boxes = [[-35,82,330,206.25],[-38,28,330,206.25],[-19,-24,384,240],[-62,-20,510,318.75]];
  const lines = ['菲的折页旁白：嗯……从这里应该跳得上去。点亮着的伞面试试。','第一把有点晃。咦，左后边还藏着一把。','都到这儿了，再往上看一点。','原来绕了一个弯呀。从下面看，还以为纸伞都挤在一块儿呢。'];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mix = (a,b,t) => a + (b-a)*t;
  const scale = [1,1,.82,.95];
  let step=0, busy=false, frame=0;
  function camera(box) {
    svg.setAttribute('viewBox',box.join(' '));
    if(step>=3)return;
    const [x,y]=stops[step+1];
    target.style.setProperty('--x',100*(x-box[0])/box[2]+'%');
    target.style.setProperty('--y',100*(y+24-box[1])/box[3]+'%');
    target.style.setProperty('--target',100*104*scale[step+1]/box[2]+'%');
  }
  function place(x,y,s) {
    fei.setAttribute('transform','translate('+x+' '+y+')');
    paper.setAttribute('transform','scale('+s+')');
  }
  function sync() {
    canopies.forEach((g,i)=>{
      g.toggleAttribute('hidden',i>step);
      g.classList.toggle('sup-next',!busy && i===step);
      traces[i].toggleAttribute('hidden', step!==3);
    });
    target.hidden=step===3;
    target.setAttribute('aria-disabled',String(busy));
    if(!busy) status.textContent=lines[step];
  }
  function restore(first=false) {
    cancelAnimationFrame(frame);busy=false;if(first)step=0;
    canopies.forEach(g=>g.firstElementChild.classList.remove('sup-landed'));
    place(...stops[step],scale[step]);camera(boxes[step]);sync();
  }
  target.addEventListener('click', ev => {
    if(busy||step===3)return;
    const keyboard=ev.detail===0, n=step, from=stops[n], to=stops[n+1], a=boxes[n], b=boxes[n+1], start=performance.now();
    busy=true;sync();
    function land() {
      place(...to,scale[n+1]);
      if (!reduce.matches)canopies[n].firstElementChild.classList.add('sup-landed');
    }
    function finish() {
      step=n+1;busy=false;camera(b);sync();
      if(step===3 && keyboard) reset.focus({preventScroll:true});
    }
    if(reduce.matches){ land();finish();return; }
    function animate(now) {
      const ms=now-start;
      if(reduce.matches){land();finish();return;}
      if(ms<490) {
        const t=ms/490;
        place(mix(from[0],to[0],t),mix(from[1],to[1],t)-30*4*t*(1-t),mix(scale[n],scale[n+1],t));
      } else {
        land();
        const t=Math.min(1,(ms-490)/350), ease=t*t*(3-2*t);
        camera(a.map((v,j)=>mix(v,b[j],ease)));
        if(t===1){finish();return;}
      }
      frame=requestAnimationFrame(animate);
    }
    frame=requestAnimationFrame(animate);
  });
  reset.hidden=false;
  reset.addEventListener('click',()=>restore(true));
  panel.addEventListener('toggle',()=>{if(!panel.open && busy)restore();});
  restore(true);
})();