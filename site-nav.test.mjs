import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { injectSharedNavigation } from './site-nav-build.mjs';
import { activeSection, arrangePublicMenu, updateAuthorLinks } from './site-nav.js';
test('one public menu gives six clear destinations and preserves the page', () => {
  const source = '<html><head></head><body><nav class="site-nav"><a>Old menu</a></nav><main>Keep this text</main></body></html>';
  const out = injectSharedNavigation(source,'ahmed-marie.html');
  assert.equal((out.match(/<nav /g)||[]).length,1);
  assert.equal((out.match(/data-nav-section=/g)||[]).length,6);
  assert.match(out, /La tectonique des âmes/);
  assert.match(out, /data-nav-section="voyage">Le voyage/);
  assert.match(out, /data-nav-section="blog" aria-current="page">Blog/);
  assert.doesNotMatch(out, /Ahmed numérique|data-nav-section="digital"/);
  assert.match(out, /<main>Keep this text<\/main>/);
  assert.equal(injectSharedNavigation(out,'ahmed-marie.html'),out);
});
test('the three main links precede the equal-width wood, films and author row',()=>{
  const css=readFileSync(new URL('./site-nav.css',import.meta.url),'utf8');
  assert.match(css,/grid-template-columns:repeat\(6,minmax\(0,1fr\)\)/);
  assert.match(css,/site-atelier-link,\.site-films-link,\.site-auteur-link\)\{grid-column:span 2/);
  const menu=injectSharedNavigation('<html><head></head><body></body></html>', 'index.html');
  assert.deepEqual([...menu.matchAll(/data-nav-section="([^"]+)"/g)].map(match=>match[1]),['voyage','blog','support','atelier','films','auteur']);
  assert.match(menu,/Soutenir<\/a><a [^>]*data-nav-section="atelier">L’odeur du bois<\/a><a [^>]*data-nav-section="films">Les films<\/a><a [^>]*data-nav-section="auteur">L’auteur<\/a><\/div>/);
  assert.match(css,/min-height:46px/);
});
test('current section distinguishes the blog from its conversation anchor',()=>{
  assert.equal(activeSection('/ahmed-marie.html','#blog'),'blog');
  assert.equal(activeSection('/ahmed-marie','#ahmed-numerique'),'digital');
  assert.equal(activeSection('/ahmed-marie.html','#conversationSection'),'digital');
  assert.equal(activeSection('/dialogues.html'),'blog');
  assert.equal(activeSection('/carte.html'),'voyage');
  assert.equal(activeSection('/jeu'),'voyage');
  assert.equal(activeSection('/l-odeur-du-bois.html'),'atelier');
  assert.match(injectSharedNavigation('<html><head></head><body></body></html>', 'l-odeur-du-bois.html'), /data-nav-section="atelier" aria-current="page">L’odeur du bois/);
  assert.equal(activeSection('/soutien'),'support');
  assert.equal(activeSection('/'),'');
  assert.equal(activeSection('/videos/'),'films');
  assert.equal(activeSection('/films/'),'films');
  assert.equal(activeSection('/videos/la-mansarde/'),'films');
  assert.equal(activeSection('/auteur'),'auteur');
  assert.equal(activeSection('/auteur.html'),'auteur');
});
test('redirects and embedded game layouts keep their behavior',()=>{
  const redirect='<html><head><meta http-equiv="refresh" content="0;url=jeu.html"></head></html>';
  assert.equal(injectSharedNavigation(redirect,'lecture.html'),redirect);
  const game='<html><head></head><body><canvas></canvas></body></html>';
  assert.doesNotMatch(injectSharedNavigation(game,'jeu-yoyo.html'),/<nav/);
  assert.match(injectSharedNavigation(game,'jeu-yoyo.html'),/site-visits.js/);
});
test('private editor pages do not create visitor events',()=>{
  assert.doesNotMatch(injectSharedNavigation('<html><head></head><body></body></html>','admin.html'),/site-visits.js/);
});

test('Le menu du compte conserve l’entrée des membres et le retour à l’administration',()=>{
  for(const [page,query] of [['index.html',''],['admin.html','?auteur=edition'],['admin-blog.html','?auteur=atelier']]){
    const nav=injectSharedNavigation('<html><head></head><body></body></html>',page);
    assert.ok(nav.includes('class="site-account" href="https://tectonique-des-ames.com/membre.html'+query+'"'));
  }
  const source=readFileSync(new URL('./membre.html',import.meta.url),'utf8');
  const member=injectSharedNavigation(source,'membre.html'),menu=member.match(/<details id="member-menu"[\s\S]*?<\/details>/)[0];
  assert.equal((member.match(/<summary/g)||[]).length,(source.match(/<summary/g)||[]).length);
  for(const id of ['tabs','choose-signup','choose-login','logout','admin-return','admin-sign-in'])assert.ok(menu.includes('id="'+id+'"'));
  assert.equal((menu.match(/data-nav-section=/g)||[]).length,4);
  assert.equal(injectSharedNavigation(member,'membre.html'),member);
});

test('L’espace auteur conserve un seul menu compact et ses quatre destinations après publication',()=>{
  const html=readFileSync(new URL('./admin-blog.html',import.meta.url),'utf8');
  const built=injectSharedNavigation(html,'admin-blog.html');
  assert.equal((built.match(/id="author-menu"/g)||[]).length,1);
  assert.equal((built.match(/id="author-menu-actions"/g)||[]).length,1);
  assert.equal((built.match(/data-nav-section=/g)||[]).length,4);
  assert.equal(injectSharedNavigation(built,'admin-blog.html'),built);
});

test('contextual tools attach once to real editorial pages, not admin or standalone games',()=>{
  const html='<html><head></head><body><main><h1>Un titre</h1><p>Un extrait</p></main></body></html>';
  for(const [file,path] of [['index.html','/'],['blog/ou-demarre-le-voyage/index.html','/blog/ou-demarre-le-voyage/'],['films/index.html','/videos/'],['films/la-mansarde/index.html','/films/la-mansarde/'],['jeu-demenagement.html','/jeu-demenagement.html']]){
    const page=injectSharedNavigation(html,file);
    assert.ok(page.includes('name="site-editor-page" content="'+path+'"'));
    assert.equal((page.match(/src="\/site-context-editor\.js/g)||[]).length,1);
    assert.equal(injectSharedNavigation(page,file),page);
  }
  for(const file of ['admin-blog.html','membre.html','membres/intro-prive.html','jeux/demenagement/index.html']){
    assert.doesNotMatch(injectSharedNavigation(html,file), /site-editor-page/);
  }
});

test('the public author page shows its active menu link without exposing the private dossier',()=>{
 const source=readFileSync(new URL('./auteur.html',import.meta.url),'utf8');
 const html=injectSharedNavigation(source,'auteur.html');
 assert.match(html,/data-nav-section="auteur" aria-current="page">L’auteur/);
 assert.match(html,/<h1>Ahmed Marie<\/h1>/);
 assert.match(html,/nom de baptême/);
 assert.match(html,/Réservé|réservé à la lecture éditoriale/);
 assert.doesNotMatch(html,/chatgpt\.com|docs\.google\.com|owner-document/);
 assert.match(html,/name="site-editor-page" content="\/auteur\.html"/);
});

test('Le lien Compagnon de route est lisible sans survol ni icône',()=>{
 const html=injectSharedNavigation('<html><head></head><body></body></html>','index.html');
 const link=html.match(/<a class="site-account"[\s\S]*?<\/a>/)?.[0];
 assert.match(link,/<svg aria-hidden="true" focusable="false"/);
 assert.match(link,/<span>Compagnon de route<\/span>/);
 assert.doesNotMatch(link,/title=|aria-label=/);
});

test('Le voyage annonce sa progression et ne lit pas le pictogramme du lien de lecture',()=>{
 const html=readFileSync(new URL('./jeu.html',import.meta.url),'utf8');
 const runtime=readFileSync(new URL('./chapitre1-plateau.js',import.meta.url),'utf8');
 assert.match(html,/id="shared-progress" role="status" aria-atomic="true"/);
 assert.match(html,/id="read-stage-link"[^>]*><span aria-hidden="true">📖<\/span> Lire/);
 assert.match(runtime,/if\(summary&&summary.textContent!==message\)summary.textContent=message/);
 assert.match(runtime,/badge\.setAttribute\('aria-label',[^;]+stepStatus\)/);
 assert.match(runtime,/Jeu passé.*Jeu réussi.*Étape ouverte.*À découvrir/);
});

test('Le salon annonce le rôle de l’IA à l’entrée et auprès des commandes',()=>{
 const html=readFileSync(new URL('./salon-invite.html',import.meta.url),'utf8');
 assert.match(html,/class="salon-ai-notice">Les personnages.*intelligence artificielle\.<\/p>/);
 assert.match(html,/id="salon-ai-live"[^>]*>Les réponses des personnages sont générées par une intelligence artificielle\./);
 assert.match(html,/id="quick-call"[^>]*aria-describedby="salon-ai-live"/);
 const chat=readFileSync(new URL('./membres/salon-chat.js',import.meta.url),'utf8');
 assert.match(chat,/if\(publicCall\)\{[\s\S]*?disclosure\.textContent='Réponses générées par une intelligence artificielle\.'/);
 assert.match(chat,/phoneStart\.setAttribute\('aria-describedby',callDisclosure\.id\)/);

});

test('L’aide pour installer le site repose sur une commande native utilisable sans script',async()=>{
 const {injectPoche}=await import('./poche-build.mjs');
 const html=injectPoche('<html><head></head><body><p class="hero-caption">Suite</p></body></html>','index.html');
 assert.match(html,/<details class="home-poche-install"><summary data-poche-install>[\s\S]*?Installer le site<\/summary>/);
 assert.match(html,/<p class="home-poche-mode" id="poche-mode-emploi"><b>Sur Android/);
 assert.match(html,/Sur iPhone/);
});


test('Le raccourci de l’en-tête ouvre le parcours partagé pour une session auteur vérifiée seulement',async()=>{
 const label={textContent:''};
 const link={dataset:{authorAccount:'https://tectonique-des-ames.com/membre.html'},querySelector:()=>label};
 await updateAuthorLinks([link],async()=>true);
 assert.equal(link.href,'/membre.html#parcours');
 assert.equal(label.textContent,'Administration');
 await updateAuthorLinks([link],async()=>false);
 assert.equal(link.href,link.dataset.authorAccount);
 assert.equal(label.textContent,'Compagnon de route');
});

test('Le compte montre les outils auteur sur le parcours et conserve les entrées 3D explicites',()=>{
 const source=readFileSync(new URL('./membres/member.js',import.meta.url),'utf8');
 const refresh=source.slice(source.indexOf('async function refresh(){'));
 assert.match(refresh,/neutralEntry=!location.search&&!location.hash&&!giftToken&&!invitation/);
 assert.match(source,/const showAuthorTools=!wantsPreview&&key==='parcours'&&Boolean\(member.author\)/);
 assert.match(source,/params.get\('intro'\)!=='terminee'/);
 const dashboard=readFileSync(new URL('./double-admin-src/dashboard-home.tsx',import.meta.url),'utf8');
 assert.match(dashboard,/Salon et personnages/);
 for(const hash of ['salon','avatar'])assert.ok(dashboard.includes('/membre.html?auteur=atelier&intro=terminee#'+hash));
});


test('Un compte Compagnon sans session auteur n’ouvre pas la 3D au chargement',()=>{
 const source=readFileSync(new URL('./membres/member.js',import.meta.url),'utf8');
 assert.match(source,/selected:'parcours'/);
 assert.match(source,/const showRoom=roomOnly&&Boolean\(member.pseudo\)/);
 const member=readFileSync(new URL('./membre.html',import.meta.url),'utf8');
 assert.match(member,/<p id="author-entry" hidden><a[^>]*>Administration <span aria-hidden="true">→<\/span><\/a>/);
});

test('Mon parcours reprend les quinze vignettes officielles et conserve le retour en pied de page',async()=>{
 const {scenes,journeyArtwork}=await import('./membres/journey.js');
 assert.equal(scenes.length,15);
 assert.equal(journeyArtwork('inconnue'),null);
 for(const scene of scenes){
  const art=journeyArtwork(scene.id);
  assert.ok(readFileSync(new URL('.'+art.src,import.meta.url)).length>0,scene.id);
 }
 assert.equal(journeyArtwork('sarajevo').src,'/assets/perf/board/sarajevo-un-v2.webp');
 assert.deepEqual(journeyArtwork('a410').crop,[435,148,334,340]);
 assert.equal(journeyArtwork('traitre').src,'/assets/perf/board/le-traitre.webp');
 const member=readFileSync(new URL('./membre.html',import.meta.url),'utf8');
 assert.match(member,/<div class="journey-cta"><a[^>]*href="\/jeu"><span[^>]*>←<\/span> <b>Rejoindre le plateau<\/b><\/a><a[^>]*id="journey-admin"[^>]*><b>Mon administration<\/b> <span[^>]*>→<\/span>/);
 assert.match(member,/<footer data-site-return-footer><\/footer><\/main>/);
});

test('nested blog pages load shared header assets from the site root', () => {
 const source='<html><head></head><body><nav class="site-nav"></nav><main><h1>Un titre</h1></main></body></html>';
 for (const file of ['blog/preparer-chemin-de-compostelle/index.html','blog/ou-demarre-le-voyage/index.html','blog/billets/article.html','films/la-mansarde/index.html']) {
  const built=injectSharedNavigation(source,file);
  assert.match(built,/href="\/site-nav\.css\?v=/);
  assert.match(built,/src="\/site-nav\.js\?v=/);
  assert.doesNotMatch(built,/(?:href|src)="site-nav\./);
  assert.equal(injectSharedNavigation(built,file),built);
 }
});

test('the Carnet uses a closed single-row menu with all destinations',()=>{
 const source='<html><head></head><body><nav class="site-nav"></nav><main><h1>Un titre</h1></main></body></html>';
 for(const name of ['ahmed-marie.html','blog/preparer-chemin-de-compostelle/index.html','blog/billets/article.html']){
  const page=injectSharedNavigation(source,name);
  assert.match(page,/<nav class="site-nav site-carnet-nav"/);
  assert.match(page,/<details class="site-carnet-menu"><summary>/);
  assert.match(page,/<span class="site-carnet-open">.*?Menu<\/span>/);
  assert.match(page,/<span class="site-carnet-close">.*?Fermer<\/span>/);
  assert.equal((page.match(/data-nav-section=/g)||[]).length,6);
  assert.match(page,/<a class="site-account"/);
  assert.equal(injectSharedNavigation(page,name),page);
 }
 assert.match(injectSharedNavigation(source,'index.html'),/site-responsive-nav/);
 assert.equal(activeSection('/blog/billets/lenteur-chemin-de-compostelle/'),'blog');
});


test('mobile menu applies to all shared headers, including the homepage',()=>{
 const source='<html><head></head><body><nav class="site-nav"></nav><main><h1>Un titre</h1></main><footer><a href="/jeu">Retour</a></footer></body></html>';
 const css=readFileSync(new URL('./site-nav.css',import.meta.url),'utf8');
 assert.match(css,/\[data-menu-enhanced\] \.site-carnet-menu\{display:block\}/);
 const js=readFileSync(new URL('./site-nav.js',import.meta.url),'utf8');
 assert.match(js,/\(max-width: 800px\), \(pointer: coarse\)/);
 for(const file of ['index.html','presentation.html','carte.html','jeu.html','lecture.html','le-livre.html','extrait-chemin-de-compostelle.html','extrait-sarajevo.html','soutien.html','auteur.html','l-odeur-du-bois.html','films/index.html','films/a-film/index.html','journal/index.html','dialogues.html','atelier-fabrication.html']){
  const page=injectSharedNavigation(source,file);
  assert.match(page,/<nav class="site-nav site-responsive-nav"/);
  assert.match(page,/<details class="site-carnet-menu"><summary>[\s\S]*?Fermer<\/span>/);
  assert.match(page,/<div class="site-carnet-panel"><\/div>/);
  assert.equal((page.match(/<details class="site-carnet-menu">/g)||[]).length,1);
  assert.equal((page.match(/data-nav-section=/g)||[]).length,6);
  assert.match(page,/<footer><a href="\/jeu">Retour<\/a><\/footer>/);
  assert.equal(injectSharedNavigation(page,file),page);
 }
 for(const file of ['membre.html','admin-blog.html']) {
  const menuSource=readFileSync(new URL('./'+file,import.meta.url),'utf8');
  const built=injectSharedNavigation(menuSource,file);
  assert.match(built,/<nav class="site-nav site-member-nav"/);
  assert.match(built,/<summary aria-label="Menu de navigation"/);
  assert.doesNotMatch(built,/site-carnet-menu|site-responsive-nav/);
 }
 const standalone='<html><head></head><body><main>Jeu sans en-tête</main></body></html>';
 assert.doesNotMatch(injectSharedNavigation(standalone,'jeux/demenagement/index.html'),/site-carnet-menu|site-responsive-nav/);
 assert.equal(activeSection('/boutique/santal-rose'),'atelier');
});

test('mobile and desktop reuse the same anchors when the window changes width',()=>{
 const make=(key,...children)=>({key,children,querySelector(selector){
  for(const node of this.children){if('.'+node.key===selector)return node;const nested=node.querySelector(selector);if(nested)return nested;}
  return null;
 },insertBefore(node,before){
  const list=node.parentElement?.children;if(list)list.splice(list.indexOf(node),1);
  this.children.splice(before?this.children.indexOf(before):this.children.length,0,node);
  node.parentElement=this;
 },append(node){this.insertBefore(node,null);}});
 const account=make('site-account'),links=make('site-links'),panel=make('site-carnet-panel');
 const menu=make('site-carnet-menu',panel),row=make('site-nav-inner',account,links,menu),nav=make('site-responsive-nav',row);
 menu.closest=(s)=>s==='.site-responsive-nav'?nav:null;
 nav.toggleAttribute=(key,val)=>{assert.equal(key,'data-menu-enhanced');nav.enhanced=val;};
 for(const [parent,children] of [[row,[account,links,menu]],[menu,[panel]],[nav,[row]]])for(const child of children)child.parentElement=parent;
 arrangePublicMenu(menu,false);
 assert.equal(nav.enhanced,true);assert.deepEqual(row.children,[menu]);assert.deepEqual(panel.children,[links]);assert.deepEqual(links.children,[account]);
 menu.open=true;
 arrangePublicMenu(menu,true);
 assert.equal(menu.open,false);assert.equal(nav.enhanced,false);assert.deepEqual(row.children,[account,links,menu]);assert.equal(panel.children.length,0);
 arrangePublicMenu(menu,false);
 assert.equal(links.children[0],account);
});

test('Les Marmousets uses the shared menu without duplicating it inside the embedded game',()=>{
  const source=readFileSync(new URL('./arcade-marmousets.html',import.meta.url),'utf8');
  const html=injectSharedNavigation(source,'arcade-marmousets.html');
  assert.match(html,/<nav class="site-nav site-responsive-nav"/);
  assert.match(html,/class="site-carnet-menu"/);
  assert.match(html,/\.embedded \.site-nav,.*display:none/);
  assert.match(html,/src="site-nav\.js\?v=/);
  assert.match(html,/<button id="sound" type="button" aria-label="Son du jeu" title="Son du jeu" aria-pressed="false"><svg/);
});
