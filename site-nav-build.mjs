import {pageURL} from './site-origin-build.mjs';
import {activeSection} from './site-nav.js';
const pages = new Set(['auteur.html','mentions-legales.html','confidentialite.html','conditions-de-vente.html','retractation.html','l-odeur-du-bois.html','soutien.html','dialogues.html','admin-blog.html','index.html','carte.html','jeu.html','ahmed-marie.html','contact.html','presentation.html','parcours-editeurs.html','admin.html','editeurs.html','lecture.html','mode_emploi.html','mode_emploi_treize_chemins.html','journal/index.html']);
export function navigation(filename, memberMenu = '') {
  const links = [['jeu.html','Le voyage','voyage'],['blog/?vue=billets','Blog','blog'],['soutien.html','Soutenir','support'],['l-odeur-du-bois.html','L’odeur du bois','atelier']];
  if(!memberMenu&&!/^(admin(?:-blog)?|editeurs)\.html$/.test(filename))links.push(['films/','Les films','films'],['auteur.html','L’auteur','auteur']);
  // Keep the Carnet’s established desktop header and the regular desktop layout elsewhere.
  const cinema=filename==='membres/intro-prive.html'||filename==='salon-invite.html';
  const carnet = !memberMenu&&(cinema||filename==='ahmed-marie.html'||filename.startsWith('blog/'));
  const responsive = !memberMenu&&!carnet;
  const current = activeSection('/'+filename);
  const brand='<a class="site-brand" href="'+pageURL('index.html')+'"'+(filename==='index.html'?' aria-current="page"':'')+'><span aria-hidden="true">✦</span> '+(cinema?'La Tectonique des âmes':'La tectonique des âmes')+'</a>';
  const destinations=links.map(([path,label,section])=>'<a href="'+pageURL(path)+'" class="site-'+section+'-link" data-nav-section="'+section+'"'+(section===current?' aria-current="page"':'')+'>'+label+'</a>').join('');
  let controls;
  if(memberMenu){
    controls=memberMenu.replace(/<!--site-links-->[\s\S]*?<!--\/site-links-->/,'<!--site-links-->'+destinations+'<!--/site-links-->');
  }else{
    const account=filename==='admin.html'?'?auteur=edition':filename==='admin-blog.html'?'?auteur=atelier':'';
    controls='<a class="site-account" href="'+pageURL('membre.html')+account+'"'+(account?'':' data-author-account="'+pageURL('membre.html')+'"')+'><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.3"/><path d="M4.6 20v-1.4a7.4 7.4 0 0 1 14.8 0V20"/></svg><span>Compagnon de route</span></a><div class="site-links">'+destinations+'</div>';
  }
  if(carnet||responsive){
    const account=controls.slice(0,controls.indexOf('<div class="site-links">'));
    const panel=carnet?'<div class="site-links">'+destinations+account+'</div>':'';
    const disclosure='<details class="site-carnet-menu"><summary><span class="site-carnet-open"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>Menu</span><span class="site-carnet-close"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>Fermer</span></summary><div class="site-carnet-panel">'+panel+'</div></details>';
    controls=carnet?disclosure:controls+disclosure;
  }
  return '<nav class="site-nav'+(carnet?' site-carnet-nav':responsive?' site-responsive-nav':'')+(memberMenu?' site-member-nav':'')+'" aria-label="Navigation principale"><div class="site-nav-inner">'+brand+controls+'</div></nav>';
}
export const siteNavAssets=(prefix='/')=>'<link rel="stylesheet" href="'+prefix+'site-nav.css?v=20261212-menu-compact"><script type="module" src="'+prefix+'site-nav.js?v=20261212-menu-compact"></script></head>';
export function injectSharedNavigation(html, filename) {
  if (!filename.endsWith('.html') || /<meta\b[^>]*http-equiv\s*=\s*['"]refresh['"]/i.test(html)) return html;
  if(filename==='blog/ou-demarre-le-voyage/index.html')html=html.replace(/<nav aria-label="Navigation principale">/,'<nav class="site-nav" aria-label="Navigation principale">');
  if (pages.has(filename) || (filename.startsWith('videos/')||filename.startsWith('films/')) || /<nav\b[^>]*class=["'][^"']*\bsite-nav\b/i.test(html)) {
    const memberMenu=['membre.html','admin-blog.html'].includes(filename)?html.match(/<details id="(?:member|author)-menu"[^>]*>[\s\S]*?<\/details>/)?.[0]:'';
    const nav = navigation(filename,memberMenu);
    const oldNav = /<nav\b[^>]*class=["'][^"']*\bsite-nav\b[^"']*["'][^>]*>[\s\S]*?<\/nav>/i;
    html = oldNav.test(html) ? html.replace(oldNav,nav) : html.replace(/<body\b[^>]*>/i, m=>m+nav);
    // Nested editorial pages must load the same shared assets as root pages.
    const prefix=filename.includes('/')?'/':'';
    html = html.replace(/<link\b[^>]*href=["'](?:\.\/|\/)?site-nav\.css[^"']*["'][^>]*>/gi,'');
    html = html.replace(/<script\b[^>]*src=["'](?:\.\/|\/)?site-nav\.js[^"']*["'][^>]*>[\s\S]*?<\/script>/gi,'');
    if(/name=["']site-editor-page["']/.test(html))html=html.replace(/<meta name="site-editor-page"[^>]*><script type="module" src="\/site-context-editor\.js[^"]*"><\/script>/,'');
    const assets=siteNavAssets(prefix);
    html = html.replace(/<\/head>/i,filename==='salon-invite.html'?assets.replaceAll('20261212-menu-compact','salon-2'):filename==='membres/intro-prive.html'?assets.replaceAll('20261212-menu-compact','cinema-1'):assets);
  }
  // Editorial documents only, not admin, private routes or standalone packs.
  // A page need not have the shared navigation (e.g. a permalink to a billet).
  if (/^(?:[a-z0-9][a-z0-9-]*\.html|(?:blog|boutique|videos|films)\/[a-z0-9-]+\/index\.html|(?:videos|films)\/index\.html)$/.test(filename)
    && !/^(?:admin(?:-.+)?|editeurs|membre(?:-.+)?|salon-invite|google[a-f0-9]+|404)\.html$/.test(filename)
    && !/name=["']site-editor-page["']/.test(html)
    && /<(?:h[1-6]|p|figcaption|blockquote)\b/i.test(html)) {
    const path=filename==='films/index.html'?'/videos/':'/'+filename.replace(/(?:^|\/)index\.html$/,match=>match.startsWith('/')?'/':'');
    const navSheet=/href=["'][^"']*site-nav\.css/.test(html)?'':'<link rel="stylesheet" href="/site-nav.css?v=20261212-menu-compact">';
    html=html.replace(/<\/head>/i,navSheet+'<meta name="site-editor-page" content="'+path+'"><script type="module" src="/site-context-editor.js?v=20261211-page-bas"></script></head>');
  }
  if (!/^(admin(?:-blog)?|editeurs)\.html$/.test(filename) && !/src=["'](?:\.\/|\/)?site-visits\.js/.test(html)) {
    const pathPrefix = filename.includes('/') ? '/' : '';
    const tag = `<script defer src="${pathPrefix}site-visits.js?v=20261120-consent"></script>`;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i,tag+'</body>') : html+tag;
  }
  return html;
}

