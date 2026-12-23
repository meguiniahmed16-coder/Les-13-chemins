(()=>{
 const root=document.querySelector('.hub');if(!root)return;
 const input=root.querySelector('#hub-search'),buttons=[...root.querySelectorAll('[data-filter]')],list=root.querySelector('.hub-posts'),items=list?[...list.querySelectorAll('.hub-post')]:[],empty=root.querySelector('.hub-empty');
 if(!input||!list||!empty)return;
 const normal=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const rows=items.map(item=>({item,category:item.dataset.category,search:normal(item.textContent)}));
 let current='all',shown=items;
 // Replace the visible list once per change instead of invalidating a series of
 // independently hidden boxes (some mobile compositors leave old painted tiles).
 function apply(){
  const term=normal(input.value.trim());
  const next=rows.filter(r=>(current==='all'||r.category===current)&&(!term||r.search.includes(term))).map(r=>r.item);
  if(next.length!==shown.length||next.some((item,i)=>item!==shown[i])){list.replaceChildren(...next);shown=next;}
  if(empty.hidden!==(next.length!==0))empty.hidden=next.length!==0;
 }
 for(const button of buttons)button.addEventListener('click',()=>{
  if(current===button.dataset.filter)return;
  current=button.dataset.filter;
  for(const b of buttons){const value=String(b===button);if(b.getAttribute('aria-pressed')!==value)b.setAttribute('aria-pressed',value);}
  apply();
 });
 input.addEventListener('input',apply);
 function hideFailed(img){if(img.matches?.('.hub-cover')){img.hidden=true;img.parentElement?.classList.add('hub-thumb-empty');}}
 root.addEventListener('error',e=>hideFailed(e.target),true);
 for(const img of root.querySelectorAll('.hub-cover'))if(img.complete&&!img.naturalWidth)hideFailed(img);
})();
