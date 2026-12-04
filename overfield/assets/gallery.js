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
  let active='all';
  const includes=(card,group)=>group==='all'||(group==='new'?card.hasAttribute('data-new'):group==='source'?card.hasAttribute('data-source-checked'):card.dataset.group===group);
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
      try{history.replaceState(null,'',url);}catch{} // Local file browsing can restrict URL changes.
    }
  }
  function fromUrl(){
    const group=new URLSearchParams(location.search).get('group');
    const target=cards.find(card=>'#'+card.id===location.hash);
    if(target)search.value='';
    const selected=tabs.some(b=>b.dataset.filter===group)?group:'all';
    show(target&&!includes(target,selected)?target.dataset.group:selected,false);
    if(target){
      if(selected==='source'&&includes(target,selected)){
        const detail=target.querySelector('.album-clue');
        if(detail)detail.open=true;
      }
      target.scrollIntoView({block:'start'});
    }
  }
  tabs.forEach(b=>b.addEventListener('click',()=>show(b.dataset.filter)));
  search.addEventListener('input',()=>show(active,false));
  tools.hidden=false;
  fromUrl();
  addEventListener('hashchange',fromUrl);
})();
