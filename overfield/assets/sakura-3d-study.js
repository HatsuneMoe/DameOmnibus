(() => {
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
if(!ctx)return;
const paper=document.querySelector('.paper'), status=document.querySelector('.status'), next=document.querySelector('.jump'), views=[...document.querySelectorAll('[data-view]')];
const stops=[[15.62,7.91,4.08], [.24,8.77,2.45], [-4.32,17.24,-9.81], [-4.24,19.55,5.50]];
const hues=['#e2a6bc','#a3cfc6','#e8b29a','#c1b7d9'];
let yaw=.52, e=-.025, i=0, avatar=stops[0], running=0, pointer=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
 ctx.setTransform(d,0,0,d,0,0);
 const c=Math.cos(yaw), s=Math.sin(yaw), ce=Math.cos(e),se=Math.sin(e), f=Math.min(w,h)*1.5;
 function xyz(p){const [x,y,z]=p, a=x*c-z*s, b=x*s+z*c, Y=y-10, depth=75+b*ce-Y*se;return [w*.5+f*a/depth,h*.52-f*(Y*ce+b*se)/depth,depth];}
 function path(p,fill,ink,l=1){
  ctx.beginPath();p.map(xyz).forEach(([x,y],n)=>n ? ctx.lineTo(x,y):ctx.moveTo(x,y));
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
  if(ink){ctx.lineWidth=l;ctx.strokeStyle=ink;ctx.stroke();}
 }
 const fade=ctx.createLinearGradient(0,0,0,h);fade.addColorStop(0,'#e4f0eb');fade.addColorStop(.65,'#f5f2dc');fade.addColorStop(1,'#e2eee5');ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
 ctx.lineJoin='round';ctx.lineCap='round';
 const petal=(x,y,r)=>{ctx.fillStyle='#d998ad';ctx.beginPath();ctx.ellipse(x,y,r,r*.42,-.55,0,2*Math.PI);ctx.fill();};
 for(let n=0;n<12;n++)petal(w*(.09+((n*29)%91)/110),h*(.09+((n*17)%69)/180),2+n%3);
 const ground=[[-23,0,-20],[29,0,-20],[29,0,20],[-23,0,20]];
 path(ground.map(([x,y,z])=>[x,y-.8,z]),'#a8c5b8','#779b90');
 path(ground,'#d6e5d5','#789a91');
 for(let x=-23;x<=29;x+=4)path([[x,.02,-20],[x,.02,20]],null,'#98b9aa6b');
 for(let z=-20;z<=20;z+=4)path([[-23,.02,z],[29,.02,z]],null,'#98b9aa6b');
 for(const [x,y,z] of stops){ctx.setLineDash([3,5]);path([[x,0,z],[x,y,z]],null,'#678b8588');ctx.setLineDash([]);}
 function makeUmbrella([x,y,z],color,n){
  const r=4.95, sides=24, hub=[x,y,z], ring=Array.from({length:sides},(_,j)=>[x+r*Math.cos(j*Math.PI/12),y-1.55,z+r*Math.sin(j*Math.PI/12)]);
  path([[x,y-1.0,z],[x,y-5.8,z]],null,'#837267',2);
  const tris=ring.map((v,j)=>[hub,v,ring[(j+1)%sides]]);
  tris.sort((a,b)=>(xyz(b[1])[2]+xyz(b[2])[2])-(xyz(a[1])[2]+xyz(a[2])[2]));
  tris.forEach(t=>path(t,color,'#6477797d',.8));
  path([...ring,ring[0]],null,'#637d7b',1.3);
  const [px,py]=xyz(hub);
  ctx.fillStyle='#fffcf0';ctx.beginPath();ctx.arc(px,py,2.4,0,2*Math.PI);ctx.fill();
  ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#37595f';ctx.fillText(String(n+1),px,py+15);
 }
 stops.map((p,n)=>({p,n})).sort((a,b)=>xyz(b.p)[2]-xyz(a.p)[2]).forEach(({p,n})=>makeUmbrella(p,hues[n],n));
 const [ax,ay]=xyz(avatar);paper.style.left=ax+'px';paper.style.top=ay+'px';
}
function stop(){cancelAnimationFrame(running);running=0;}
function sync(){next.disabled=i===stops.length-1;status.textContent='现在站在第 '+(i+1)+' 把伞上。'+(next.disabled?' 换个角度看看来路。':'');}
views.forEach(b=>b.addEventListener('click',()=>{e=b.dataset.view==='high'?.83:-.025;yaw=b.dataset.view==='high'?-.72:.52;views.forEach(v=>v.setAttribute('aria-pressed',String(v===b)));draw();}));
next.addEventListener('click',()=>{if(running||i>=stops.length-1)return;const a=stops[i],b=stops[i+1],begin=performance.now();
 function arrive(){stop();avatar=b;i++;sync();draw();}
 if(reduce.matches)return arrive();
 function animate(now){const t=Math.max(0,(now-begin)/560);if(t>=1||reduce.matches)return arrive(); avatar=a.map((v,j)=>v+(b[j]-v)*t+(j===1?4.7*4*t*(1-t):0));draw();running=requestAnimationFrame(animate);}
 running=requestAnimationFrame(animate);
});
document.querySelector('[data-reset]').addEventListener('click',()=>{stop();i=0;avatar=stops[0];sync();draw();});
canvas.addEventListener('pointerdown',ev=>{if(!ev.isPrimary||ev.button!==0)return;pointer={id:ev.pointerId,x:ev.clientX,y:ev.clientY,start:yaw,axis:''};});
canvas.addEventListener('pointermove',ev=>{if(pointer?.id!==ev.pointerId)return;const dx=ev.clientX-pointer.x,dy=ev.clientY-pointer.y;if(!pointer.axis&&Math.max(Math.abs(dx),Math.abs(dy))>7){pointer.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';if(pointer.axis==='x'){canvas.setPointerCapture(ev.pointerId);canvas.classList.add('drag');}} if(pointer.axis!=='x')return;yaw=pointer.start+dx*.012;views.forEach(v=>v.setAttribute('aria-pressed','false'));draw();});
for(const name of ['pointerup','pointercancel','lostpointercapture','pointerleave'])canvas.addEventListener(name,ev=>{if(pointer?.id===ev.pointerId&&(name!=='pointerleave'||!canvas.hasPointerCapture(ev.pointerId))){pointer=null;canvas.classList.remove('drag');}});
new ResizeObserver(draw).observe(canvas);sync();draw();
})();