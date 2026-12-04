(() => {
 const stage=document.querySelector('#sakura-pop .sakura-book');
 if(!stage) return;
 const surface=stage.querySelector('.sk-drag-surface');
 const scene=stage.querySelector('.sakura-scene'), bar=stage.querySelector('.sk-angle-tools');
 if(!scene || !bar || !surface) return;
 const set=(v)=>{
   const n=Math.max(-1,Math.min(1,v));
   scene.style.setProperty('--sk-yaw',(n*17).toFixed(2)+'deg');
   scene.style.setProperty('--sk-shift',(n*33).toFixed(2)+'px');
   stage.style.setProperty('--sk-portal-shift',(n*8).toFixed(1)+'px');
   stage.classList.toggle('is-peeking',n>.47);
   stage.dataset.view=n>.47?'back':n<-.47?'left':'front';
 };
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let pointer=null, x=0, y=0, horizontal=false, paint=0, target=0, ripples=0;
 function angleFrame(){paint=0;set(target);}
 surface.addEventListener('pointerdown',e=>{
   if(reduced.matches||pointer!==null||!e.isPrimary||e.button!==0) return;
   pointer=e.pointerId;x=e.clientX;y=e.clientY;horizontal=false;

 });
 window.addEventListener('pointermove',e=>{
   if(e.pointerId!==pointer)return;
   const dx=e.clientX-x,dy=e.clientY-y;
   if(!horizontal){
     if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){stop();return;}
     if(Math.abs(dx)<7)return;
     horizontal=true;stage.classList.add('is-dragging');

   }
   target=dx/Math.min(175,scene.clientWidth*.29);
   if(!paint)paint=requestAnimationFrame(angleFrame);
 });
 function stop(e){
   if(e&&e.pointerId!==pointer)return;
   if(pointer===null)return;
   pointer=null;horizontal=false;

   if(paint){cancelAnimationFrame(paint);paint=0;}
   stage.classList.remove('is-dragging');set(0);
 }
 ['pointerup','pointercancel'].forEach(name=>window.addEventListener(name,stop));
 window.addEventListener('blur',()=>stop());
 reduced.addEventListener('change',()=>stop());
 bar.querySelectorAll('[data-angle]').forEach(b=>b.addEventListener('click',()=>set(Number(b.dataset.angle))));
 stage.querySelector('[data-stop="1"]')?.addEventListener('click',()=>{
   scene.classList.remove('sk-is-rippling');clearTimeout(ripples);
   requestAnimationFrame(()=>{scene.classList.add('sk-is-rippling');ripples=setTimeout(()=>scene.classList.remove('sk-is-rippling'),1650);});
 });
 new MutationObserver(()=>{if(stage.dataset.open==='false')set(0);}).observe(stage,{attributes:true,attributeFilter:['data-open']});
 stage.classList.add('is-angle-ready');set(0);
})();
