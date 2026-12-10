import {authorDashboardURL,confirmedAuthor} from './membres/author-access.js?v=20261210-account';

export async function updateAuthorLinks(links,verify=confirmedAuthor){
  if(!links.length)return;
  // Restore the public link before rechecking a page returned from browser history.
  for(const link of links){
    link.href=link.dataset.authorAccount;
    link.querySelector('span').textContent='Compagnon de route';
  }
  if(!await verify())return;
  for(const link of links){
    link.href=authorDashboardURL;
    link.querySelector('span').textContent='Administration';
  }
}

export function activeSection(pathname, hash = '') {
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
  window.addEventListener('hashchange', update);
}
