const compact=matchMedia('(max-width:800px), (pointer:coarse)');
for (const menu of document.querySelectorAll('.site-carnet-menu')) {
  const panel=menu.querySelector('.site-carnet-panel');
  const row=menu.parentElement;
  const links=row.querySelector('.site-links');
  const account=row.querySelector('.site-account');
  const nav=menu.closest('.site-responsive-nav');
  if(!nav||!panel||!links)continue;
  const layout=()=>{
    menu.open=false;
    if(compact.matches){panel.append(links);if(account)links.append(account);}
    else{if(account)row.insertBefore(account,menu);row.insertBefore(links,menu);}
    nav.toggleAttribute('data-menu-enhanced',compact.matches);
  };
  layout();compact.addEventListener('change',layout);
  menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary')?.focus();}});
  document.addEventListener('click',e=>{if(compact.matches&&menu.open&&(!menu.contains(e.target)||e.target.closest('a')))menu.open=false;});
}
