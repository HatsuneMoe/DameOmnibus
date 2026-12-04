(() => {
  const root=document.querySelector('.album-grid'), tools=document.querySelector('.album-controls');
  if(!root||!tools)return;
  const tabs=[...tools.querySelectorAll('button[data-filter]')], cards=[...root.querySelectorAll('.album-card')];
  const result=tools.querySelector('.album-count');
  const includes=(card,group)=>group==='all'||(group==='new'?card.hasAttribute('data-new'):card.dataset.group===group);
  function show(group,remember=true){
    let shown=0;
    for(const card of cards){card.hidden=!includes(card, group);if(!card.hidden)shown++;}
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===group)));
    result.textContent='显示 '+shown+' / '+cards.length+' 幅';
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
    const selected=tabs.some(b=>b.dataset.filter===group)?group:'all';
    show(target&&!includes(target,selected)?target.dataset.group:selected,false);
    if(target)target.scrollIntoView({block:'start'});
  }
  tabs.forEach(b=>b.addEventListener('click',()=>show(b.dataset.filter)));
  tools.hidden=false;
  fromUrl();
  addEventListener('hashchange',fromUrl);
})();
