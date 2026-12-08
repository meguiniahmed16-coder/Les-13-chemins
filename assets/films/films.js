const grid=document.querySelector('[data-film-grid]');
const filters=Array.from(document.querySelectorAll('[data-film-filter]'));
if(grid&&filters.length){
  const cards=[...grid.querySelectorAll('[data-film-category]')];
  const count=document.querySelector('[data-film-count]');
  const empty=document.querySelector('[data-film-empty]');
  function paint(value){
    const type=filters.some(button=>button.dataset.filmFilter===value)?value:'all';
    filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filmFilter===type)));
    let n=0;
    for(const card of cards){
      card.hidden=type!=='all'&&type!==card.dataset.filmCategory;
      if(!card.hidden)n++;
    }
    if(count)count.textContent=type==='all'?`${n} autres vidéos`:`${n} ${n===1?'vidéo':'vidéos'}`;
    if(empty)empty.hidden=n!==0;
  }
  filters.forEach(b=>b.addEventListener('click',()=>paint(b.dataset.filmFilter)));
}
const details=document.querySelector('#version-verticale');
if(details){
 const slot=details.querySelector('[data-film-variant-slot]');
 const template=details.querySelector('[data-film-variant]');
 const openForHash=()=>{if(location.hash==='#version-verticale')details.open=true;};
 const paint=()=>{if(details.open&&!slot.firstElementChild)slot.append(template.content.cloneNode(true));};
 details.addEventListener('toggle',paint);
 addEventListener('hashchange',openForHash);
 openForHash();paint();
}
