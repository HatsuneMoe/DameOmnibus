(() => {
  'use strict';
  const scene=document.querySelector('#paper-courtyard');
  const canvas=scene.querySelector('canvas'), ctx=canvas.getContext('2d');
  if(!ctx){scene.querySelector('[role="status"]').textContent='这个浏览器不能绘制立体纸景，可以回手记看手绘版。';return;}
  const doll=scene.querySelector('svg.paper'), next=scene.querySelector('[data-jump]'), look=scene.querySelector('[data-look]'), reset=scene.querySelector('[data-reset]');
  const status=scene.querySelector('[role="status"]'), plate=scene.querySelector('[data-plate]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Three measured umbrella origins: 26808, 26807, 26801; world origin (-42,20,-35).
  // The landing pad, cut-paper props, and camera are staged to tell a short story, not reproduce a quest.
  const stops=[[22,1.2,17],[15.62,7.91,4.08],[.24,8.77,2.45],[-4.32,17.24,-9.81]];
  const cameras=[
    {eye:[24,5.6,34],at:[10,8,-1]},
    {eye:[23,11.2,31],at:[8.8,8,-2]},
    {eye:[16,17.2,26],at:[0,11,-4]},
    {eye:[13,23,23],at:[-3,14.5,-8]},
    {eye:[-42,43,13],at:[4,4.5,7]}
  ];
  const titles=['一 · 桥下','二 · 粉伞','三 · 蓝伞','四 · 橘伞','回望 · 浅池'];
  const messages=['桥从头顶横过去。低一点的那把粉伞，是第一步。','刚才挡住视线的叶子低了一截，竹台前露出一把蓝伞。','蓝伞和粉伞差不多高。朝斜上方看，橘伞才是最高的一步。','踩稳啦。现在可以回头看刚才经过的桥。','那条石阶原来贴着浅池绕了半圈。现在连池里的荷叶也能看见了。'];
  const colors=[['#e7a3b5','#ad7086','#ffe0ae'],['#a6c8d7','#678ba6','#fff5bf'],['#ecc798','#bf9373','#fff1bf']];
  const lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.map((x,j)=>lerp(x,b[j],t));
  const sub=(a,b)=>a.map((x,j)=>x-b[j]), dot=(a,b)=>a.reduce((v,x,j)=>v+x*b[j],0), cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d], unit=v=>v.map(x=>x/(Math.hypot(...v)||1));
  const smooth=t=>t*t*(3-2*t), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let step=0, back=false, avatar=stops[0], view=cameras[0], frame=0, busy=false, pointer=null, pan=0, impact=0, targetPoint=null, complete=null, suppressClick=false;
  let grain=document.createElement('canvas');grain.width=92;grain.height=92;const gr=grain.getContext('2d');
  let seed=32147;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<355;i++){gr.fillStyle=i%2?'#78666f18':'#fff9e946';gr.fillRect(rand()*92,rand()*92,rand()*2+.3,rand()*1.1+.3);}
  const common=[];
  function face(v,color,edge='#657a73',line=1,bias=0){return {v,color,edge,line,bias};}
  function box(x,y,z,a,b,c,pal,angle=0) {
    const cut=(u,v,w)=>[x+u*Math.cos(angle)+w*Math.sin(angle),y+v,z+w*Math.cos(angle)-u*Math.sin(angle)];
    const ps=[cut(-a/2,0,-c/2),cut(a/2,0,-c/2),cut(a/2,0,c/2),cut(-a/2,0,c/2),cut(-a/2,b,-c/2),cut(a/2,b,-c/2),cut(a/2,b,c/2),cut(-a/2,b,c/2)];
    [[0,3,2,1],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]].forEach((side,n)=>common.push(face(side.map(i=>ps[i]),pal[n===5?0:n%2+1],pal[3])));
  }
  const wood=['#ddbf9a','#bd9a79','#a07c67','#7b655b'], red=['#d48a7e','#b96567','#9d575d','#804c55'], teal=['#9fb7a0','#779582','#72947b','#557c70'];
  function ring(x,y,z,rx,rz,sides=24){return Array.from({length:sides},(_,n)=>{const a=n*Math.PI*2/sides;return [x+rx*Math.cos(a),y,z+rz*Math.sin(a)];});}
  function pond(x,y,z,rx,rz){
    const hi=ring(x,y,z,rx,rz), lo=ring(x,y-1.1,z,rx*.95,rz*.95);
    hi.forEach((v,j)=>{const k=(j+1)%hi.length;common.push(face([v,hi[k],lo[k],lo[j]],j%2?'#a6ab91':'#b6b79c','#788978',.9));});
    common.push(face(hi,'#d7c7a4','#877c68',1.8),face(ring(x,y+.05,z,rx*.91,rz*.9),'#96bfc2','#6d999f',1.15,-.7));
    [[.29,.11,1.55],[-.47,.1,1.5],[.33,-.44,1.25],[-.22,-.39,1.7],[.02,.64,1.32]].forEach(([a,b,l],i)=>{
      const xx=x+a*rx,zz=z+b*rz;const points=ring(xx,y+.08,zz,l,l*.72,10);
      points.splice(1,0,[xx,y+.08,zz]);common.push(face(points,i%2?'#769e88':'#86ac91','#5a887e',.8,-1.45));
      if(i===1||i===3)common.push(face([[xx-.8,y+.13,zz],[xx-.32,y+.72,zz-.19],[xx,y+.51,zz],[xx+.3,y+.68,zz+.02],[xx+.65,y+.14,zz]],'#f1bec1','#bc8295',1,-1.65));
    });
  }
  common.push(face([[-39,-2.1,-36],[43,-2.1,-36],[43,-2.1,41],[-39,-2.1,41]],'#dbe2cc',null,0,100));
  pond(14,-.85,13,15,9.3);pond(-15,-.95,10,8,6);
  for(let i=0;i<5;i++)box(25-i*1.3,-1.3,21-i*2.2,6.7,1+i*.36,3.4,['#e3d6b5','#bdba9b','#a7ad92','#8d927a'],-.30);
  // An overhead bridge is assembled from short paper sections, so its underside stays visible.
  const span=t=>[-24+t*52,9.4+3.5*Math.sin(t*Math.PI),-8+t*8.8];
  for(let i=0;i<15;i++){
    const [x,y,z]=span((i+.5)/15);
    box(x,y-.60,z,3.80,.72,6.7,i%2?wood:['#e4c69d','#c9a780','#af8e71','#886d59'],-.16);
    for(const off of [-3.31,3.31]){
      box(x,y+.03,z+off,3.80,.43,.48,red,-.16);
      box(x,y+2.55,z+off,3.80,.36,.48,red,-.16);
      if(i%2===0)box(x,y+.05,z+off,.42,2.61,.48,red);
    }
  }
  for(const t of [.14,.82]){
    const [x,y,z]=span(t);
    for(const o of [-2.8,2.8])box(x,-2,z+o,.96,y+2,1.05,red);
  }
  const deck=(x,y,z,w,d)=>{for(let i=0;i<7;i++)box(x+(i-3)*w/7,y,z,w/7-.1,.48,d,teal);box(x,y-1,z+d/2-.3,w,.62,.6,wood);for(const o of [-.37,.37])box(x+o*w,y-7,z,.55,6.6,.55,teal);};
  deck(-8,8.15,-.55,13,7);deck(-9,14.2,-14.2,12,6);deck(-22,3,20,14,6);
  function gate(x,y,z,s){
    for(const o of [-3.4,3.4])box(x+o*s,y,z,.56*s,6*s,.63*s,red);
    box(x,y+4*s,z,8.4*s,.52*s,.63*s,red);
    box(x,y+6*s,z,10*s,.48*s,1.15*s,['#506875','#405b66','#435763','#42525a']);
  }
  gate(-10,-1.85,8,1);gate(-19,8.1,-15,.82);
  function pavilion(x,y,z){
    for(const a of [-2.7,2.7])for(const b of [-2.1,2.1])box(x+a,y,z+b,.29,4.0,.29,wood);
    const p=[[x-4.1,y+3.6,z-3.2],[x+4.1,y+3.6,z-3.2],[x-4.1,y+3.6,z+3.2],[x+4.1,y+3.6,z+3.2],[x,y+6.05,z-3.4],[x,y+6.05,z+3.4]];
    common.push(face([p[0],p[2],p[5],p[4]],'#54717c','#455b65',1.4),face([p[1],p[3],p[5],p[4]],'#648089','#455b65',1.4),face([p[2],p[3],p[5]],'#ceb18b','#776053',1.3));
    for(let k=0;k<6;k++){const t=(k+.5)/6;common.push(face([mix(p[0],p[2],t),mix(p[4],p[5],t)],null,'#9dabaa',.8,-.25),face([mix(p[1],p[3],t),mix(p[4],p[5],t)],null,'#9dabaa',.8,-.25));}
  }
  pavilion(-9,14.5,-16.6);
  // Angled paper foliage cards overlap at several Z values; looking back reveals their other sides.
  function tree(x,z,top,w,peach=false,base=-2.1){
    box(x,base,z,.22*w,top-base,.21*w,wood,.28);
    const hues=peach ? ['#e5b6be','#edc6c6','#f5d9cd','#cf9bab'] : ['#abc4a0','#91b49a','#c4d3a6','#739f8d'];
    for(let n=0;n<8;n++){
      const a=n*2.39, xx=x+Math.cos(a)*w*(.25+rand()*.48), yy=top-w*(.08+rand()*.59), zz=z+Math.sin(a)*w*.62, rx=w*(.45+rand()*.37), ry=w*(.22+rand()*.18);
      const u=[Math.cos(a),0,Math.sin(a)], p=(a,b)=>[xx+a*u[0],yy+b,zz+a*u[2]];
      const vs=Array.from({length:15},(_,j)=>{const t=j*Math.PI*2/15, s=.78+rand()*.3;return p(Math.cos(t)*rx*s,Math.sin(t)*ry*s);});
      common.push(face(vs,hues[n%hues.length],peach?'#b68e9e':'#759d86',1.1));
      for(let j=0;j<8;j++){const q=(rand()-.5)*rx*1.15,v=(rand()-.5)*ry*.9;common.push(face([p(q-.36,v),p(q+.15,v+.22),p(q+.48,v+.18),p(q+.19,v-.12)],j%2?'#f4ebc27b':'#56776536',null,0,-.12));}
    }
  }
  tree(29,19,13,7);tree(25,6,21,7,true);tree(-19,7,20,10);tree(-25,-13,21,9,true);tree(7,-16,24,12,true);tree(26,-11,18,9);
  // Narrow branches and foreground leaves break up the opening like the bridge-bottom reference.
  tree(16,23,8,4);tree(-12,20,7,5);tree(-15,-5,13,4.6);
  for(const [x,y,z] of [[20,13,1],[10,16,-6],[-9,19,-13],[-19,12,-5]]){
    common.push(face([[x,y+1.1,z],[x,y,z]],null,'#89675a',1.4));
    box(x,y-1.35,z,1.05,1.35,.88,['#ffdfa4','#eab185','#d89476','#aa715e'],.1);
  }
  function parasol([x,y,z],pal,dip) {
    const hub=[x,y+dip,z], r=5.1;
    const edge=ring(x,y-1.45+dip,z,r,r*.91,16).map(([x1,y1,z1])=>[x1,y1+(z1-z)*.07,z1]);
    const out=[face([[x,y-6,z],hub],null,'#826c5e',1.6)];
    edge.forEach((v,i)=>{
      const n=edge[(i+1)%edge.length];
      out.push(face([hub,v,n],i%2?pal[0]:pal[1],'#887786',1));
      const u=mix(hub,v,.79), w=mix(hub,n,.79), l=mix(hub,v,.87), r=mix(hub,n,.87);
      out.push(face([u,w,r,l].map(([a,b,c])=>[a,b+.035,c]),pal[2],null,0,-.08));
    });
    return out;
  }
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,1.7);
    if(w===0||h===0)return;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
    ctx.setTransform(d,0,0,d,0,0);
    const camera=view;
    const ex=camera.eye[0]-camera.at[0],ez=camera.eye[2]-camera.at[2],cs=Math.cos(pan),sn=Math.sin(pan);
    const eye=[camera.at[0]+ex*cs+ez*sn,camera.eye[1],camera.at[2]+ez*cs-ex*sn];
    const fw=unit(sub(camera.at,eye)), right=unit(cross(fw,[0,1,0])), up=cross(right,fw), f=Math.min(w*.84,h*1.01);
    const proj=p=>{const d=sub(p,eye);return [dot(d,right),dot(d,up),dot(d,fw)];};
    const flat=([x,y,z])=>[w*.5+f*x/z,h*.50-f*y/z,z];
    const clip=(poly,closed)=>{
      const front=3.0, out=[];
      poly.forEach((p,i)=>{
        const q=poly[(i+1)%poly.length];
        if(p[2]>=front)out.push(p);
        if((closed||i+1<poly.length)&&(p[2]>=front)!==(q[2]>=front))out.push(mix(p,q,(front-p[2])/(q[2]-p[2])));
      });
      return out;
    };
    const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#e2efe8');sky.addColorStop(.53,'#f8f1dc');sky.addColorStop(1,'#cdded0');
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    const all=common.slice();
    const time=impact?performance.now()-impact:Infinity;
    stops.slice(1).forEach((p,j)=>{if(j<=step)all.push(...parasol(p,colors[j],j===0&&time<420?-.40*Math.sin(Math.PI*time/420):0));});
    const shape=all.map(p=>{
      const ps=clip(p.v.map(proj),Boolean(p.color));
      return {...p,ps:ps.map(flat),order:ps.reduce((n,p)=>n+p[2],0)/(ps.length||1)+p.bias};
    }).filter(p=>p.ps.length>1).sort((a,b)=>b.order-a.order);
    const here=avatar.slice();
    if(step===1&&time<420)here[1]-=.4*Math.sin(Math.PI*time/420);
    const [x,y,z]=flat(proj(here));
    const card=z>3&&x>4&&x<w-4&&y>8&&y<h-4;
    ctx.lineCap='round';ctx.lineJoin='round';
    for(const p of shape){
      ctx.beginPath();p.ps.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));
      if(p.color){ctx.closePath();ctx.fillStyle=p.color;ctx.fill();}
      if(p.edge){ctx.strokeStyle=p.edge;ctx.lineWidth=p.line;ctx.stroke();}
    }
    if(!reduced.matches&&time<730){
      const from=flat(proj([stops[1][0]+2,stops[1][1]-0.03,stops[1][2]]));
      const t=time/730;
      ctx.fillStyle='#d995ad';ctx.globalAlpha=1-t;
      ctx.beginPath();ctx.ellipse(from[0]+32*t,from[1]+48*t*t,5,2.7,t*4,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=1;
    }
    ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,w,h);
    const aim=step<3?flat(proj(stops[step+1])):null;
    targetPoint=aim&&aim[2]>3?aim:null;
    if(targetPoint&&!busy){
      const [a,b]=targetPoint;
      ctx.beginPath();ctx.arc(a,b,5,0,Math.PI*2);ctx.fillStyle='#fff3db';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#985d71';ctx.stroke();
    }
    doll.style.visibility=card?'visible':'hidden';
    if(card){
      const height=clamp(f*4.8/z,38,78);
      doll.style.left=x+'px';doll.style.top=y+'px';doll.style.height=height+'px';doll.style.width=(height*.79)+'px';
    }
  }
  function sync(){
    const page=back?4:step;
    scene.dataset.stage=String(step);scene.dataset.view=back?'look-back':'trail';
    canvas.dataset.busy=String(busy);
    plate.textContent=titles[page];status.textContent=messages[page];
    next.hidden=step===3;next.setAttribute('aria-disabled',String(busy));
    next.textContent=['跳上粉伞 ↗','跳上蓝伞 ↗','跳上最高的橘伞 ↗'][step]||'跳到下一把';
    look.hidden=step!==3;look.setAttribute('aria-pressed',String(back));look.setAttribute('aria-disabled',String(busy));
    look.textContent=back?'转回伞顶':'回头看桥和浅池';
  }
  function cancel(){cancelAnimationFrame(frame);frame=0;complete=null;busy=false;}
  function tween(ms,update,end){
    if(reduced.matches){update(1);end();draw();return;}
    const start=performance.now();
    complete=()=>{cancelAnimationFrame(frame);frame=0;complete=null;update(1);end();draw();};
    function tick(t){const p=clamp((t-start)/ms,0,1);if(p===1){complete?.();return;}update(p);draw();frame=requestAnimationFrame(tick);}
    frame=requestAnimationFrame(tick);
  }
  function cameraTo(v,end,orbit=false){
    const start=view, initialPan=pan;
    const a=sub(start.eye,start.at), b=sub(v.eye,v.at);
    const r0=Math.hypot(a[0],a[2]), r1=Math.hypot(b[0],b[2]);
    const yaw=Math.atan2(a[0],a[2]), delta=Math.atan2(b[0],b[2])-yaw;
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
    tween(orbit?720:460,t=>{
      t=smooth(t);
      const at=mix(start.at,v.at,t), r=lerp(r0,r1,t), theta=yaw+turn*t;
      view={at,eye:orbit?[at[0]+r*Math.sin(theta),lerp(start.eye[1],v.eye[1],t),at[2]+r*Math.cos(theta)]:mix(start.eye,v.eye,t)};
      pan=initialPan*(1-t);
    },end);
  }
  function jump(){
    if(busy||step>=3)return;
    busy=true;sync();const a=avatar,b=stops[step+1], n=step;
    tween(n===0?595:650,t=>{avatar=mix(a,b,t);avatar[1]+=(n===2?3.45:2.9)*4*t*(1-t);},()=>{
      const moveFocus=document.activeElement===next;
      avatar=b;step++;
      if(step===1&&!reduced.matches)impact=performance.now();
      sync();
      cameraTo(cameras[step],()=>{busy=false;sync();if(step===3&&moveFocus)look.focus({preventScroll:true});});
    });
  }
  next.addEventListener('click',jump);
  look.addEventListener('click',()=>{
    if(step!==3||busy)return;
    back=!back;busy=true;sync();
    cameraTo(cameras[back?4:3],()=>{busy=false;sync();},true);
  });
  reset.addEventListener('click',()=>{
    cancel();step=0;back=false;avatar=stops[0];view=cameras[0];pan=0;impact=0;pointer=null;canvas.classList.remove('drag');sync();draw();
  });
  canvas.addEventListener('click',e=>{
    if(suppressClick||!targetPoint||busy)return;
    const r=canvas.getBoundingClientRect(), d=Math.hypot(e.clientX-r.left-targetPoint[0],e.clientY-r.top-targetPoint[1]);
    if(d<27)jump();
  });
  canvas.addEventListener('pointerdown',e=>{suppressClick=false;if(!reduced.matches&&!busy&&e.isPrimary&&e.button===0)pointer={id:e.pointerId,x:e.clientX,y:e.clientY,pan,drag:false};});
  canvas.addEventListener('pointermove',e=>{
    if(pointer?.id!==e.pointerId||busy)return;
    const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
    if(!pointer.drag&&Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)){pointer=null;return;}
    if(!pointer.drag&&Math.abs(dx)>9){pointer.drag=true;suppressClick=true;canvas.setPointerCapture(e.pointerId);canvas.classList.add('drag');}
    if(pointer.drag){pan=clamp(pointer.pan-dx*.006,-.45,.45);draw();}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture','pointerleave'])canvas.addEventListener(type,e=>{
    if(pointer?.id===e.pointerId){pointer=null;canvas.classList.remove('drag');}
  });
  reduced.addEventListener('change',()=>{if(reduced.matches){pointer=null;canvas.classList.remove('drag');complete?.();}draw();});
  new ResizeObserver(draw).observe(canvas);
  sync();draw();
})();
