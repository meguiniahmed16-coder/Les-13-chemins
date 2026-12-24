import {confirmedAuthor} from './membres/author-access.js?v=20261210-account';

export async function updateAuthorLinks(links,verify=confirmedAuthor){
  if(!links.length)return;
  // Restore the public link before rechecking a page returned from browser history.
  for(const link of links){
    link.href=link.dataset.authorAccount;
    link.querySelector('span').textContent=link.dataset.companionLabel||'Compagnon de route';
  }
  if(!await verify())return;
  for(const link of links){
    link.href='/membre.html#parcours';
    link.querySelector('span').textContent=link.dataset.adminLabel||'Administration';
  }
}

export function activeSection(pathname, hash = '') {
  if (/^\/(?:blog|journal)(?:\/|$)/.test(pathname)) return 'blog';
  if (/^\/boutique(?:\/|$)/.test(pathname)) return 'atelier';
  if (/^\/(?:videos|films)(?:\/|$)/.test(pathname)) return 'films';
  const page = pathname.split('/').pop().replace(/\.html$/, '');
  if (['jeu', 'carte', 'presentation'].includes(page)) return 'voyage';
  if (page === 'dialogues') return 'blog';
  if (page === 'ahmed-marie') return ['#ahmed-numerique', '#conversationSection'].includes(hash) ? 'digital' : 'blog';
  if (page === 'l-odeur-du-bois') return 'atelier';
  if (page === 'auteur') return 'auteur';
  if (page === 'soutien') return 'support';
  return '';
}

// Reuse the exact same destinations and account anchor at both widths.
export function arrangePublicMenu(menu,wide){
  const nav=menu.closest('.site-responsive-nav');
  const row=menu.parentElement;
  const panel=menu.querySelector('.site-carnet-panel');
  const links=row.querySelector('.site-links');
  const account=row.querySelector('.site-account');
  if(!nav||!panel||!links||!account)return;
  menu.open=false;
  if(wide){
    row.insertBefore(account,menu);
    row.insertBefore(links,menu);
  }else{
    panel.append(links);
    links.append(account);
  }
  nav.toggleAttribute('data-menu-enhanced',!wide);
}

if (typeof document !== 'undefined') {
  const update = () => {
    const current = activeSection(location.pathname, location.hash);
    for (const link of document.querySelectorAll('.site-links [data-nav-section]')) {
      if (link.dataset.navSection === current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  };
  update();
  const links=[...document.querySelectorAll('a.site-account[data-author-account]')];
  if(links.length){
    const refreshAuthorLink=()=>void updateAuthorLinks(links);
    refreshAuthorLink();
    window.addEventListener('pageshow', event=>{if(event.persisted)refreshAuthorLink();});
  }
  for (const menu of document.querySelectorAll('.site-carnet-menu')) {
    const compactOnly=menu.closest('.site-responsive-nav')!==null;
    // Use the primary input as well as width: landscape tablets can exceed desktop widths.
    const compact=window.matchMedia(menu.closest('#cinema-nav, #guest-salon')?'all':'(max-width: 800px), (pointer: coarse)');
    const updateLayout=()=>{
      if(compactOnly){arrangePublicMenu(menu,!compact.matches);return;}
      menu.toggleAttribute('data-wide',!compact.matches);
      menu.open=!compact.matches;
    };
    updateLayout();
    compact.addEventListener('change',updateLayout);
    menu.addEventListener('keydown', event=>{
      if(compact.matches&&event.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}
    });
    document.addEventListener('click', event=>{
      if(compact.matches&&menu.open&&(!menu.contains(event.target)||event.target.closest('a')))menu.open=false;
    });
  }
  window.addEventListener('hashchange', update);
}
