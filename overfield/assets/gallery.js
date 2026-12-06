(() => {
  const root=document.querySelector('.album-grid'), tools=document.querySelector('.album-controls');
  if(!root||!tools)return;
  const tabs=[...tools.querySelectorAll('button[data-filter]')], cards=[...root.querySelectorAll('.album-card')];
  const result=tools.querySelector('.album-count'), search=tools.querySelector('#album-search');
  const norm=(value)=>value.normalize('NFKC').toLowerCase().trim();
  const searchText=new Map(cards.map(card=>{
    const image=card.querySelector('[data-album-image]');
    return [card,norm([image.dataset.imageTitle,image.dataset.imageOfficial,card.id.replace('poster-','')].join(' '))];
  }));
  const visitKey='overfield.album.return.v1';
  let active='all';
  function replaceView(url) {
    try { history.replaceState({...history.state,albumSearch:search.value},'',url); } catch {}
  }
  function saveVisit(card) {
    const state={id:card.id,group:active,query:search.value,clue:card.querySelector('.album-clue')?.open===true};
    try { sessionStorage.setItem(visitKey,JSON.stringify(state)); } catch {}
  }
  function restoreVisit(card) {
    try {
      const state=JSON.parse(sessionStorage.getItem(visitKey)||'null');
      return state && state.id===card?.id && typeof state.query==='string' ? state : null;
    } catch { return null; }
  }
  function readerTarget(link) {
    if (!link) return null;
    const url=new URL(link.href,location.href);
    const local=new URL('reader.html',location.href);
    if(url.origin!==local.origin||url.pathname!==local.pathname)return null;
    const hash=new URLSearchParams(url.hash.slice(1));
    const id=hash.get('album');
    const card=/^poster-\d{3}$/.test(id||'') && document.getElementById(id);
    return card && card.matches('.album-card') ? {url,hash,card} : null;
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest?.('a');
    const visit=readerTarget(link);
    if(!visit)return;
    saveVisit(visit.card);
    visit.hash.set('albumResume','1');
    visit.url.hash=visit.hash.toString();
    link.href=visit.url.href;
  });
  const includes=(card,group)=>group==='all'||(group==='source'?card.hasAttribute('data-source-checked'):card.dataset.group===group);
  function show(group,remember=true){
    active=group;
    const query=norm(search.value);
    const terms=query.split(/\s+/).filter(Boolean);
    let shown=0;
    for(const card of cards){
      card.hidden=!(includes(card, group)&&terms.every(term=>searchText.get(card).includes(term)));
      if(!card.hidden)shown++;
    }
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===group)));
    result.textContent=shown ? '显示 '+shown+' / '+cards.length+' 幅' : '没有找到映像，试试换个关键词或筛选项。';
    if(remember){
      const url=new URL(location.href);
      if(group==='all')url.searchParams.delete('group');else url.searchParams.set('group',group);
      url.hash='';
      url.searchParams.delete('resume');
      replaceView(url);
    }
  }
  function fromUrl(){
    const current=new URL(location.href);
    const resume=current.searchParams.get('resume');
    const target=cards.find(card=>card.id===resume||'#'+card.id===current.hash);
    const restored=resume===target?.id ? restoreVisit(target) : null;
    const group=restored?.group||current.searchParams.get('group');
    search.value=restored?.query ?? (target ? '' : (history.state?.albumSearch||''));
    const selected=tabs.some(b=>b.dataset.filter===group)?group:'all';
    const actual=target&&!includes(target,selected)?target.dataset.group:selected;
    show(actual,false);
    if(target?.hidden){search.value='';show(actual,false);}
    if(resume){
      if(actual==='all')current.searchParams.delete('group');else current.searchParams.set('group',actual);
      current.searchParams.delete('resume');
      if(target)current.hash=target.id;
      replaceView(current);
    }
    if(target){
      if(restored?.clue || (selected==='source'&&includes(target,selected))){
        const detail=target.querySelector('.album-clue');
        if(detail)detail.open=true;
      }
      if(restored){
        target.classList.add('album-returned');
        const focusPhoto=()=>requestAnimationFrame(()=>{
          if(!target.hidden && document.activeElement===document.body){
            target.querySelector('[data-album-image]')?.focus({preventScroll:true});
          }
        });
        if(document.readyState==='complete')focusPhoto();
        else addEventListener('load',focusPhoto,{once:true});
      }
      target.scrollIntoView({block:'start'});
    }
  }
  tabs.forEach(b=>b.addEventListener('click',()=>show(b.dataset.filter)));
  search.addEventListener('input',()=>show(active));
  tools.hidden=false;
  fromUrl();
  addEventListener('hashchange',fromUrl);
})();
