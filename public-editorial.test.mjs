import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { editorialHandler } from './public-editorial.mjs';

const templates = {article:'<!doctype html><html lang="fr"><head><title>Le carnet</title></head><body><!-- billet-public --></body></html>',blog:await readFile(new URL('ahmed-marie.html',import.meta.url),'utf8'),
  feature:await readFile(new URL('blog/ou-demarre-le-voyage/index.html',import.meta.url),'utf8'),
  dialogues:await readFile(new URL('dialogues.html',import.meta.url),'utf8')};
const url = path => new Request('https://tectonique-des-ames.com'+path,{headers:{cookie:'secret=never-forward'}});
function fetcher(blog,dialogues,calls) {
  return async (u,opts={}) => {
    calls.push({url:u,opts});
    return Response.json(u.includes('/blog')?{posts:blog}:dialogues);
  };
}
const published = {id:'public',title:'Billet publié & accessible',body:'Première phrase publiée.',published_at:'2026-12-01T10:00:00Z'};

test('serves published body, selected article title and crawlable links directly in visible HTML',async()=>{
  const calls=[];
  const h=editorialHandler(templates,fetcher([published,{id:'autre',title:'Un autre billet',body:'Deuxième billet.',published_at:'2026-11-02T10:00:00Z'}],{},calls));
  const html=await (await h(url('/ahmed-marie?billet=autre'))).text();
  assert.match(html,/<main id="invitedContent">/);
  assert.match(html,/<h2 id="postTitle">Un autre billet<\/h2>/);
  assert.match(html,/<div id="postBody" class="blog-body blog-rich"><p[^>]*>Deuxième billet\.<\/p><\/div>/);
  assert.match(html,/href="\/blog\/billets\/public\/"[^>]*>Billet publié &amp; accessible/);
  assert.match(html,/<link rel="canonical" href="https:\/\/tectonique-des-ames.com\/blog\/billets\/autre\/">/);
  assert.match(html,/<meta name="theme-color" content="#203b33">/);
  assert.doesNotMatch(html,/<meta name="robots" content="noindex/);
  assert.equal(calls.length,1);
  assert.match(calls[0].url,/workers\.dev\/blog$/);
  assert.equal(calls[0].opts.body,'{}');
  assert.equal(calls[0].opts.headers.cookie,undefined);
});

test('only the public archive endpoint is queried, and published dialogue is escaped text',async()=>{
  const calls=[], cursor='MTE5PQ==';
  const h=editorialHandler(templates,fetcher([],{
    dialogues:[{date:'2026-12-01T08:00:00Z',privateMetadata:'DO_NOT_RENDER',
      turns:[{prompt:'Question publiée <script>alert(1)</script>',response:'Réponse publiée & relue'}]}], next:cursor
  },calls));
  const r=await h(url('/dialogues.html'));
  const html=await r.text();
  assert.equal(r.headers.get('cache-control'),'no-store');
  assert.match(html,/data-server-rendered="true"/);
  assert.match(html,/Question publiée &lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html,/Réponse publiée &amp; relue/);
  assert.match(html,/href="\/dialogues\.html\?after=MTE5PQ%3D%3D"/);
  assert.doesNotMatch(html,/DO_NOT_RENDER/);
  assert.equal(calls.length,1);
  assert.match(calls[0].url,/workers\.dev\/dialogues$/);
  const err=await h(url('/dialogues.html?after=%3Cimg%3E'));
  assert.equal(err.status,404);
  assert.equal(calls.length,1);
});

test('falls back to permanent public article link during upstream outage; never snapshots unpublished items',async()=>{
  const h=editorialHandler(templates, async()=> {throw new Error('unavailable');});
  const blog=await h(url('/ahmed-marie.html'));
  assert.equal(blog.status,200);
  assert.match(await blog.text(),/href="\/blog\/ou-demarre-le-voyage\/"/);
  const dialogue=await h(url('/dialogues'));
  assert.equal(dialogue.status,503);
  assert.equal(dialogue.headers.get('retry-after'),'120');
  assert.match(await dialogue.text(),/publication peut être vérifiée/);
});

test('each public billet has a separate readable page and sitemap entry, with no drafts or interactive overlays',async()=>{
 const calls=[], draft={...published,id:'brouillon',status:'draft',title:'DO_NOT_RENDER'};
 const h=editorialHandler(templates,fetcher([published,draft],{},calls));
 const full=await h(url('/blog/billets/public/'));
 assert.equal(full.status,200);
 const html=await full.text();
 assert.match(html,/<h1 id="titre-billet">Billet publié &amp; accessible<\/h1>/);
 assert.match(html,/Première phrase publiée/);
 assert.match(html,/href="\/ahmed-marie.html\?billet=public#commentaires"/);
 assert.doesNotMatch(html,/DO_NOT_RENDER|id="(?:conversationSection|commentForm)"/);
 assert.match(html,/rel="canonical" href="https:\/\/tectonique-des-ames.com\/blog\/billets\/public\/"/);
 assert.equal((await h(url('/blog/billets/public'))).headers.get('location'),'https://tectonique-des-ames.com/blog/billets/public/');
 const missing=await h(url('/blog/billets/brouillon/'));assert.equal(missing.status,404);
 assert.equal(missing.headers.get('x-robots-tag'),'noindex');
 const sitemap=await h(url('/sitemap-billets.xml'));
 assert.match(sitemap.headers.get('content-type'),/application\/xml/);
 const xml=await sitemap.text();
 assert.match(xml,/<loc>https:\/\/tectonique-des-ames.com\/blog\/billets\/public\/<\/loc>/);
 assert.doesNotMatch(xml,/brouillon/);
 assert.ok(calls.every(call=>!call.opts.headers.cookie));
});

test('the public landing page does not announce failures at initial load',()=>{
 const html=templates.blog;
 assert.doesNotMatch(html,/La mise à jour du carnet est temporairement indisponible|id="inviteRetry"|300<\/strong><span>questions/);
 assert.match(html,/300 questions<\/strong> et de <strong>900 variantes de réponses/);
 assert.match(html,/id="ahmed-room-failure" role="status" hidden><\/p>/);
});

test('uses saved SEO, canonical slug, social image and JSON-LD with real publication timestamp',async()=>{
 const calls=[], capture='/media/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp';
 const seo={title:'Double numérique : écrire autrement',description:'Relecture et écriture & mémoire </script>.',slug:'double-numerique-ecriture'};
 const post={...published,updated_at:'2026-12-03T08:30:00Z',display_date:'2026-10-25',
  content_json:JSON.stringify({type:'doc',seo,content:[{type:'heading',attrs:{level:1},content:[{type:'text',text:'Un titre intérieur'}]}]}),
  cover_json:JSON.stringify({src:capture,alt:'Portrait d’Ahmed numérique',caption:'Dans le salon numérique'})};
 const future={...post,id:'future',published_at:'2199-12-12T08:00:00Z',content_json:JSON.stringify({seo:{slug:'future-link'}})};
 const draft={...post,id:'draft',status:'draft',content_json:JSON.stringify({seo:{slug:'draft-link'}})};
 const h=editorialHandler(templates,fetcher([post,draft,future],{},calls));
 const canonical='https://tectonique-des-ames.com/blog/billets/double-numerique-ecriture/';
 const response=await h(url('/blog/billets/double-numerique-ecriture/'));
 assert.equal(response.status,200);
 const html=await response.text();
 assert.match(html,/<title>Double numérique : écrire autrement<\/title>/);
 assert.match(html,/name="description" content="Relecture et écriture &amp; mémoire &lt;\/script&gt;\."/);
 assert.match(html,/property="og:image" content="https:\/\/[^"]+\/media\/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa\.webp"/);
 assert.match(html,/property="og:image:alt" content="Portrait d’Ahmed numérique"/);
 assert.match(html,/<figcaption>Dans le salon numérique<\/figcaption>/);
 assert.equal((html.match(/<h1 /g)||[]).length,1);
 assert.match(html,/<h2[^>]*>Un titre intérieur<\/h2>/);
 const raw=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
 assert.doesNotMatch(raw,/<|>/);
 const structured=JSON.parse(raw);
 assert.equal(structured['@type'],'BlogPosting');
 assert.equal(structured.mainEntityOfPage['@id'],canonical);
 assert.equal(structured.datePublished,'2026-12-01T10:00:00.000Z');
 assert.equal(structured.dateModified,'2026-12-03T08:30:00.000Z');
 assert.equal(structured.author.name,'Ahmed Marie');
 assert.equal(structured.image.caption,'Dans le salon numérique');
 assert.equal(structured.description,seo.description);
 assert.equal((await h(url('/blog/billets/public/?from=carnet'))).headers.get('location'),canonical+'?from=carnet');
 assert.equal((await h(url('/blog/billets/double-numerique-ecriture'))).headers.get('location'),canonical);
 for (const p of ['draft','draft-link','future','future-link'])assert.equal((await h(url('/blog/billets/'+p+'/'))).status,404);
 const sitemap=await (await h(url('/sitemap-billets.xml'))).text();
 assert.ok(sitemap.includes(canonical));
 assert.doesNotMatch(sitemap,/draft|future|billets\/public\//);
});

test('offers one previous published billet, one pillar and the Journal without duplicating body links',async()=>{
 const older={...published,id:'older',title:'Un billet précédent',published_at:'2026-11-30T10:00:00Z'};
 const future={...published,id:'future',status:'published',published_at:'2199-12-01T10:00:00Z'};
 const hidden={...older,id:'hidden-older',status:'draft',published_at:'2026-11-30T23:00:00Z'};
 const withLink={...published,content_json:JSON.stringify({type:'doc',content:[{type:'editorialLink',attrs:{href:'/jeu',label:'Explorer les chemins'}}]})};
 const h=editorialHandler(templates,fetcher([older,future,hidden,withLink],{},[]));
 const page=await (await h(url('/blog/billets/public/'))).text();
 assert.match(page,/href="\/blog\/billets\/older\/" rel="prev">[\s\S]*?<span>Billet précédent : Un billet précédent<\/span>/);
 assert.equal(page.match(/href="\/jeu"/g)?.length,1);
 assert.match(page,/href="\/journal\/"><svg[^>]*>[^<]*(?:<path[^>]*\/>)*<\/svg><span>Pour suivre la suite, recevoir Le Journal des chemins/);
 assert.doesNotMatch(page,/href="\/auteur\.html"><svg[^>]*>[^<]*(?:<path[^>]*\/>)*<\/svg><span>Découvrir l’auteur|href="\/blog\/billets\/(?:future|hidden-older)\//);
 const first=await (await h(url('/blog/billets/older/'))).text();
 assert.doesNotMatch(first,/rel="prev"/);
 assert.match(first,/href="\/auteur\.html"><svg[^>]*>[^<]*(?:<path[^>]*\/>)*<\/svg><span>Découvrir l’auteur et sa démarche/);
});

test('carnet entry has one compact archive menu; date and title precede the cover',async()=>{
 const response=await editorialHandler(templates,fetcher([published],{},[]))(url('/ahmed-marie#billet'));
 const html=await response.text();
 assert.equal((html.match(/<summary>Les billets<\/summary>/g)||[]).length,1);
 assert.doesNotMatch(html,/<select id="postSelect"/);
 assert.ok(html.indexOf('id="postDate"')<html.indexOf('id="postTitle"'));
 assert.ok(html.indexOf('id="postTitle"')<html.indexOf('id="postBanner"'));
 assert.match(html,/<details class="carnet-archives"><summary>Les billets<\/summary><div class="carnet-archives-panel"><nav[^>]*><ul><li><a href="\/blog\/billets\/public\//);
 assert.match(html,/href="\/blog\/preparer-chemin-de-compostelle\/">Préparer Compostelle/);
 assert.match(html,/data-carnet-louise/);
});

test('custom article addresses retain exactly one current archive entry after selection; comments still use the post ID', async()=>{
 const custom={...published,id:'uuid-interne',content_json:JSON.stringify({type:'doc',content:[],seo:{slug:'adresse-publique'}})};
 const previous={...published,id:'ancienne',content_json:JSON.stringify({type:'doc',content:[],seo:{slug:'adresse-precedente'}})};
 const posts=[custom,previous];
 const html=await (await editorialHandler(templates,fetcher(posts,{},[]))(url('/ahmed-marie?billet=uuid-interne'))).text();
 const archive=html.match(/<nav class="blog-public-links"[^>]*>[\s\S]*?<\/nav>/)[0];
 const links=[...archive.matchAll(/<a href="([^"]+)" data-post-id="([^"]+)"([^>]*)>/g)].map(([,href,id,attrs])=>({
   href,dataset:{postId:id},current:attrs.includes('aria-current="true"'),
   setAttribute(key,value){assert.equal(key,'aria-current');this.current=value==='true';},
   removeAttribute(key){assert.equal(key,'aria-current');this.current=false;}
 }));
 const current=()=>links.filter(link=>link.current).map(link=>link.href);
 assert.deepEqual(current(),['/blog/billets/adresse-publique/']);
 const {runInNewContext}=await import('node:vm');
 const BlogContent=await import('./blog-content.js');
 const script=html.slice(html.indexOf('async function selectPost('),html.indexOf('function directAhmed('));
 const pager={innerHTML:''};
 const sandbox={
   busy:false,dictating:false,blogPosts:posts,BlogContent,$:key=>key==='postPager'?pager:{},
   document:{querySelectorAll:()=>links,dispatchEvent(){}},Event,ui:{messageInput:{}},
   readSession:()=>null,resetTranscript(){},showIntro(){},loadComments:()=>{commentId=sandbox.currentPost.id;},
 };
 let commentId;
 const select=runInNewContext(script+'\nselectPost',sandbox);
 await select(custom.id);
 assert.deepEqual(current(),['/blog/billets/adresse-publique/']);
 assert.match(pager.innerHTML,/href="\/blog\/billets\/adresse-precedente\/"/);
 assert.doesNotMatch(pager.innerHTML,/href="\/blog\/billets\/adresse-publique\/"/);
 assert.equal(commentId,custom.id);
 await select(previous.id);
 assert.deepEqual(current(),['/blog/billets/adresse-precedente/']);
 assert.match(pager.innerHTML,/href="\/blog\/billets\/adresse-publique\/"/);
 assert.doesNotMatch(pager.innerHTML,/href="\/blog\/billets\/adresse-precedente\/"/);
});

const crosslinkSection=html=>html.match(/<section class="billet-autres">[\s\S]*?<\/section>/)?.[0]||'';
test('every billet gets other published articles as styled canonical rows without draft or future links',async()=>{
 const feature={...published,id:'ou-demarre-le-voyage',title:'Où démarre le voyage ?'};
 const p1={...published,id:'one',title:'Une <étape>',content_json:JSON.stringify({seo:{slug:'titre-public'}})};
 const p2={...published,id:'two',title:'Billet déjà lié'};
 const p3={...published,id:'three',title:'Billet suivant'};
 const duplicate={...p1,id:'duplicate-one'};
 const withLink={...published,content_json:JSON.stringify({type:'doc',content:[{type:'editorialLink',attrs:{href:'/blog/billets/two/',label:'Billet déjà lié'}}]})};
 const draft={...published,id:'invisible',status:'draft'};
 const unpublished={...published,id:'pas-encore',published_at:'2199-12-01T10:00:00Z'};
 const h=editorialHandler(templates,fetcher([withLink,p1,p2,feature,p3,duplicate,draft,unpublished],{},[]));
 const page=await (await h(url('/blog/billets/public/'))).text();
 const links=crosslinkSection(page);
 assert.match(links,/contact-feature--stacked/);
 assert.equal((links.match(/contact-feature-mark/g)||[]).length,4);
 assert.equal((links.match(/contact-feature-arrow/g)||[]).length,4);
 assert.equal((links.match(/href="\/blog\/billets\/titre-public\/"/g)||[]).length,1);
 assert.match(links,/<span>Une &lt;étape&gt;<\/span>/);
 assert.match(links,/href="\/blog\/ou-demarre-le-voyage\/"/);
 assert.doesNotMatch(links,/href="\/blog\/billets\/(?:public|one|invisible|pas-encore)\//);
 assert.equal((links.match(/href="\/blog\/billets\/two\/"/g)||[]).length,1);
 assert.equal((page.match(/href="\/blog\/billets\/two\/"/g)||[]).length,2);
 const featured=await (await h(url('/blog/ou-demarre-le-voyage/'))).text();
 const featuredLinks=crosslinkSection(featured);
 assert.equal((featuredLinks.match(/contact-feature-mark/g)||[]).length,4);
 assert.doesNotMatch(featuredLinks,/href="\/blog\/ou-demarre-le-voyage\/"/);
 assert.doesNotMatch(featured,/id="postPager"/);
 assert.match(featured,/commentaires-voyage/);
 assert.match(featured,/id="voyage-partage"/);
 assert.equal((await h(url('/blog/ou-demarre-le-voyage'))).headers.get('location'),'https://tectonique-des-ames.com/blog/ou-demarre-le-voyage/');
});
test('featured original remains readable if the public catalogue is unavailable',async()=>{
 const h=editorialHandler(templates,async()=>{throw Error('offline');});
 const response=await h(url('/blog/ou-demarre-le-voyage/'));
 assert.equal(response.status,200);
 const html=await response.text();
 assert.match(html,/id="voyage-partage"/);
 assert.doesNotMatch(html,/billet-autres"><h2>/);
});

test('home features the latest public administrative cover, never drafts or scheduled posts',async()=>{
 const {hubRecords}=await import('./blog-hub.mjs');
 const {latestHomePost}=await import('./home-latest.mjs');
 const media='/media/12345678-1234-1234-1234-123456789abc.webp';
 const image='https://ahmed-marie-double.meguiniahmed16.workers.dev'+media;
 const fresh={id:'nouveau-test', title:'Billet test',body:'Texte fictif',status:'published',published_at:new Date().toISOString(),cover_json:JSON.stringify({src:media,alt:'Photo du billet'})};
 const future={...fresh,id:'futur-test',published_at:'2099-01-01T10:00:00Z'};
 const draft={...fresh,id:'draft-test',status:'draft'};
 for(const lang of ['fr','en','es']){
   const rec=hubRecords(lang,[fresh,draft,future]).find(p=>p.frPath==='/blog/billets/nouveau-test/');
   assert.equal(rec.image,image);
   assert.equal(rec.alt,'Photo du billet');
   assert.ok(!hubRecords(lang,[fresh,draft,future]).some(p=>/futur-test|draft-test/.test(p.path)));
   assert.equal(hubRecords(lang,[{...fresh,cover_json:null}]).find(p=>p.frPath===rec.frPath).image,'');
   const h=editorialHandler(templates,fetcher([fresh,draft,future],{},[]));
   const response=await h(url('/api/blog/dernier-billet?lang='+lang));
   assert.equal(response.status,200);
   assert.deepEqual(await response.json(),latestHomePost(lang,[fresh,draft,future]));
 }
});

test('pilgrim tips share a numbered heading and keep the author’s original cover and prose',async()=>{
 const {article,addGuideCard,harmonizePrior}=await import('./confiance-render.mjs');
 const first={id:'lenteur-chemin-de-compostelle',title:'La lenteur sur le chemin de Compostelle',body:'Conseil 1/10 · Guide du pèlerin vagabond\n\nUne phrase originale.',published_at:'2026-12-10T10:00:00Z',content_json:JSON.stringify({type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Conseil 1/10 · Guide du pèlerin vagabond',marks:[{type:'italic'}]}]},{type:'paragraph',content:[{type:'text',text:'Une phrase originale.'}]}]}),cover_json:JSON.stringify({src:'/media/9b08445d-8715-456b-8258-350fb331bfc7.webp',alt:'Vallée dans la brume',caption:'Photo : Ahmed Marie'})};
 const h=editorialHandler(templates,fetcher([first],{},[]));
 const response=await h(url('/blog/billets/lenteur-chemin-de-compostelle/'));
 const page=await response.text();
 assert.equal(response.status,200);
 assert.match(page,/class="camino confiance"/);
 assert.match(page,/Conseil n° 1 du Guide du pèlerin vagabond/);
 assert.doesNotMatch(page,/Conseil 1\/10/);
 assert.match(page,/Une phrase originale\./);
 assert.match(page,/9b08445d-8715-456b-8258-350fb331bfc7.webp/);
 assert.match(page,/compostelle.css\?v=3/);
 assert.match(page,/la-confiance-compostelle-marcher-sans-reserver/);
 assert.match(article('fr'),/Conseil n° 2 du Guide du pèlerin vagabond/);
 const cards=addGuideCard('<ol><li><span class="camino-kicker">Conseil 1/10</span></li></ol>','fr');
 assert.match(cards,/Conseil n° 1/);assert.match(cards,/Conseil n° 2/);assert.doesNotMatch(cards,/\/10/);
});

test('weekly Journal web editions appear on schedule, using public posts only',async()=>{
 const {issueNumbers,issueRows,footerNumbers}=await import('./journal-weekly.mjs');
 const editions=issueNumbers(Date.parse('2026-12-23T08:00:00Z'));
 assert.deepEqual(editions.map(n=>n.end),['2026-12-08','2026-12-15','2026-12-22']);
 assert.equal(footerNumbers(Date.parse('2026-12-29T22:59:59Z')).at(-1).number,3);
 assert.equal(footerNumbers(Date.parse('2026-12-29T23:00:00Z')).at(-1).number,4);
 const p={id:'journal-test',title:'Billet publié',body:'Texte autorisé',published_at:'2026-12-12T10:00:00Z',status:'published'};
 const secret={...p,id:'draft-journal',title:'DRAFT NEVER EXPOSED',status:'draft'};
 const rows=issueRows(editions[1],[p,secret]);assert.ok(rows.some(x=>x.title==='Billet publié'));
 assert.ok(!rows.some(x=>x.title===secret.title));
 const h=editorialHandler(templates,fetcher([p,secret],{},[]));
 const response=await h(url('/journal/numeros/2/'));assert.equal(response.status,200);
 const text=await response.text();assert.match(text,/N° 2/);assert.match(text,/Billet publié/);assert.doesNotMatch(text,/DRAFT NEVER EXPOSED/);
 assert.equal((await h(url('/journal/numeros/9999/'))).status,404);
 const list=await (await h(url('/api/journal/numeros'))).json();assert.ok(list.issues.some(x=>x.number===2&&x.path==='/journal/numeros/2/'));
});

test('blog catalogue uses real thumbnails and legible editorial cards without arrow icons',async()=>{
 const {hubPage,renderHubRows}=await import('./blog-hub.mjs');
 for(const lang of ['fr','en','es']){
  const html=hubPage(lang);
  assert.equal((html.match(/class="hub-thumb"/g)||[]).length,12);
  assert.equal((html.match(/class="hub-action"/g)||[]).length,12);
  assert.equal((html.match(/class="hub-cover"/g)||[]).length,12);
  assert.equal((html.match(/class="hub-post hub-latest"/g)||[]).length,1);
  assert.equal((html.match(/loading="lazy"/g)||[]).length,11);
  assert.doesNotMatch(html,/class="contact-feature-arrow"/);
 }
 const draft={id:'hidden',title:'Private entry',body:'text',status:'draft',published_at:'2026-12-22'};
 const fresh={id:'new-cover',title:'Published entry',body:'text',status:'published',published_at:'2026-12-22',cover_json:{src:'/media/12345678-1234-1234-1234-123456789abc.webp',alt:'Public cover'}};
 const rows=renderHubRows('fr',[draft,fresh]);assert.doesNotMatch(rows,/Private entry/);assert.match(rows,/Public cover/);
 const blank=renderHubRows('fr',[{...fresh,cover_json:null}]);assert.match(blank,/hub-thumb-empty/);
});

test('the walking manuscript is the newest writing post in all three languages',async()=>{
 const {hubRecords}=await import('./blog-hub.mjs');
 const {latestHomePost}=await import('./home-latest.mjs');
 const {paths,labels}=await import('./marche-content.mjs');
 for(const lang of ['fr','en','es']){
   const records=hubRecords(lang,[]);
   assert.equal(records[0].path,paths[lang].article);
   assert.equal(records[0].title,labels[lang].title);
   assert.equal(records[0].category,'writing');
   assert.equal(latestHomePost(lang,[]).path,paths[lang].article);
 }
});

test('a saved share card changes social metadata but preserves the article cover and slug',async()=>{
 const id='shared-post',slug='carte-test',cover='/media/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp';
 const post={...published,id,content_json:JSON.stringify({type:'doc',seo:{slug},content:[{type:'paragraph',content:[{type:'text',text:'Texte original'}]}]}),cover_json:JSON.stringify({src:cover,alt:'Photo originale'})};
 const card={title:'Titre SEO',description:'Description SEO',socialTitle:'Titre pour les réseaux',socialDescription:'Description sociale',keywords:['écriture','Compostelle'],updatedAt:'2026-12-23T12:00:00Z',image:{url:'https://tectonique-des-ames.com/api/blog/carte?post=shared-post&v='+ 'a'.repeat(64),alt:'Carte du billet',width:1200,height:630,type:'image/jpeg'}};
 const looked=[];const h=editorialHandler(templates,fetcher([post],{},[]),async id=>{looked.push(id);return card;});
 const html=await (await h(url('/blog/billets/'+slug+'/'))).text();
 assert.deepEqual(looked,[id]);assert.match(html,/<title>Titre SEO<\/title>/);assert.match(html,/name="description" content="Description SEO"/);
 assert.match(html,/property="og:title" content="Titre pour les réseaux"/);assert.match(html,/property="og:description" content="Description sociale"/);
 assert.match(html,/property="og:image" content="https:\/\/tectonique-des-ames.com\/api\/blog\/carte\?post=shared-post&amp;v=/);
 assert.match(html,/property="og:image:width" content="1200"/);assert.match(html,/property="og:image:height" content="630"/);
 assert.match(html,/property="article:tag" content="écriture"/);assert.match(html,/class="blog-banner"/);assert.match(html,/alt="Photo originale"/);
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);assert.deepEqual(data.keywords,['écriture','Compostelle']);assert.equal(data.description,'Description SEO');assert.ok(data.image.url.endsWith(cover));assert.ok(data.mainEntityOfPage['@id'].endsWith('/carte-test/'));
 const fallback=editorialHandler(templates,fetcher([post],{},[]),async()=>{throw Error('share store offline')});
 assert.equal((await fallback(url('/blog/billets/'+slug+'/'))).status,200);
});
