import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,access} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {films} from './films-data.mjs';
import {catalogue,watch,publishFilms,videoSitemap,filmsAssets} from './films-build.mjs';
import {episodeFilmMedia} from './film-media-build.mjs';
import {injectSharedNavigation} from './site-nav-build.mjs';
test('film and boutique visitors reach the project’s public entry points within two clicks',async()=>{
 const guide='/presentation.html#reperes-projet';
 for(const film of films)assert.ok(watch(film).includes('href="'+guide+'"'),film.slug);
 const pouch=films.find(f=>f.slug==='du-bois-au-fil');
 assert.ok(watch(pouch).includes('href="/l-odeur-du-bois.html?vue=piece&amp;piece=2663c360-2b0a-472e-9e7c-c0b73e708212"'));
 const shop=await readFile('l-odeur-du-bois.html','utf8');
 assert.ok(shop.includes('href="'+guide+'"'));
 const intro=await readFile('presentation.html','utf8');
 const block=intro.match(/<section id="reperes-projet"[\s\S]*?<\/section>/)?.[0];
 assert.ok(block);
 for(const entry of ['/le-livre.html#extraits','/jeu','/films/','/l-odeur-du-bois.html','/ahmed-marie#ahmed-numerique'])assert.ok(block.includes('href="'+entry+'"'),entry);
 const managed=await readFile('assets/films/films.js','utf8');
 assert.ok(managed.includes(guide));
});
test('the catalogue contains 17 internal cards and no embeds or video downloads', async ()=>{
  const html=catalogue();
  assert.equal(films.length,17);
  assert.doesNotMatch(html,/<iframe|<video/);
  assert.ok(html.includes('films-card-link'));
  assert.ok(html.includes('Regarder la vidéo'));
  assert.equal(new Set(films.map(f=>f.slug)).size,17);
  assert.equal(new Set(films.filter(f=>f.ig).map(f=>f.ig)).size,9);
  assert.equal(films.filter(f=>f.yt).length,5);
  assert.equal(new Set(films.filter(f=>f.tt).map(f=>f.tt)).size,3);
  assert.equal(new Set(films.map(f=>f.cat)).size,4);
  for(const f of films)assert.ok(html.includes('href="/films/'+f.slug+'/'));
  for(const a of filmsAssets)if(a!==episodeFilmMedia)await access(a);
  for(const name of ['YouTube','Instagram','TikTok'])assert.ok(html.includes('S’abonner sur '+name));
});
test('each detail page has a first party URL and an in-page player',()=>{
  for(const f of films){
    const html=watch(f);
    assert.ok(html.includes('rel="canonical" href="https://tectonique-des-ames.com/films/'+f.slug+'/'));
    if(f.localVideo)assert.match(html,/<video src="\/assets\/films\//);
    else assert.match(html,/<iframe src="https:\/\/www\.(youtube-nocookie\.com\/embed|instagram\.com\/reel|tiktok\.com\/player\/v1)\//);
    assert.doesNotMatch(html,/autoplay=1/);
    assert.ok(html.includes('/films/#films-explore'));
    assert.ok(html.indexOf('Tous les films')>html.indexOf('À propos du film'));
    assert.equal((html.match(/Tous les films/g)||[]).length,1);
    if(f.yt)assert.ok(JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]).uploadDate);
    if(!f.date)assert.doesNotMatch(html,/"@type":"VideoObject"/);
    if((f.yt||f.tt)&&f.ig)assert.match(html,/<template data-film-variant>/);
  }
  assert.equal((videoSitemap().match(/<video:video>/g)||[]).length,12);
});
test('build emits all catalogue and watch pages and preserves canonical directories',async()=>{
 const out=await mkdtemp(join(tmpdir(),'tda-film-test-'));
 try{
   await writeFile(join(out,'sitemap.xml'),'<urlset></urlset>');
   await writeFile(join(out,'robots.txt'),'User-agent: *\nAllow: /\n');
   await publishFilms(out,injectSharedNavigation);
   for(const f of films) {
     const doc=await readFile(join(out,'films',f.slug,'index.html'),'utf8');
     assert.equal((doc.match(/<nav class="site-nav(?: |")/g)||[]).length,1);
     assert.match(doc,/href="\/site-nav.css\?/);
   }
   assert.equal(((await readFile(join(out,'sitemap.xml'),'utf8')).match(/<loc>/g)||[]).length,18);
   assert.match(await readFile(join(out,'robots.txt'),'utf8'),/sitemap-videos\.xml/);
 }finally{await rm(out,{recursive:true,force:true});}
});
test('Louise reads only linked passages, and Sarajevo can play without a social embed',()=>{
 const audible=films.filter(f=>watch(f).includes('class="film-louise lecture-audio"'));
 assert.deepEqual(audible.map(f=>f.slug),['du-film-au-jeu-puis-au-recit','la-mansarde','le-demenagement','sarajevo','je-suis-fatigue']);
 const s=watch(films.find(f=>f.slug==='sarajevo'));
 assert.match(s,/<video src="\/assets\/films\/sarajevo-mobile-v1\.mp4" controls playsinline preload="none"/);
 assert.match(s,/data-source="\/assets\/lectures\/le-ciel-marianne-v1\.mp3"/);
 assert.match(s,/Ouvrir sur TikTok/);
 assert.match(s,/Voir la version Instagram/);
 assert.match(videoSitemap(),/<video:content_loc>https:\/\/tectonique-des-ames\.com\/assets\/films\/sarajevo-mobile-v1\.mp4/);
 assert.ok(filmsAssets.includes('assets/films/sarajevo-mobile-v1.mp4'));
 for(const f of films)if(!f.localVideo)assert.match(watch(f),/<iframe[^>]+loading="lazy"/);
});
test('the five films with a playable scene use true on-demand embeds, never eager iframes',()=>{
 const expected={'du-film-au-jeu-puis-au-recit':'/jeux/demenagement/index.html','la-mansarde':'/jeu-rencontre.html?embedded=1','le-demenagement':'/jeux/demenagement/index.html','sarajevo':'/sarajevo-v31/','je-suis-fatigue':'/jeu-rencontre.html?embedded=1'};
 for(const f of films){
   const html=watch(f);
   if(expected[f.slug]){
     assert.ok(html.includes('data-game-src="'+expected[f.slug]+'"'),f.slug);
     assert.ok(html.includes('data-film-game-slot'));
     assert.ok(!html.includes('<iframe src="'+expected[f.slug]+'"'));
   }else assert.ok(!html.includes('data-film-game'),f.slug);
 }
});
test('the five films without an original date use only the verified page publication date',()=>{
 const unavailable=films.filter(f=>!f.date);
 assert.deepEqual(unavailable.map(f=>f.slug),['le-demenagement','portrait-d-atelier','visages-du-chemin','bagues-en-bois','je-suis-fatigue']);
 const listing=catalogue();
 assert.equal((listing.match(/Sur le site depuis le/g)||[]).length,unavailable.length);
 for(const f of unavailable){
   const html=watch(f);
   assert.match(html,/data-films-site-date>Sur le site depuis le <time datetime="2026-12-08">8 décembre 2026<\/time>/);
   const meta=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
   assert.equal(meta['@type'],'WebPage');
   assert.equal(meta.datePublished,'2026-12-08');
   assert.doesNotMatch(html,/"uploadDate"|VideoObject/);
   assert.ok(!videoSitemap().includes('/films/'+f.slug+'/'));
 }
 for(const f of films.filter(f=>f.date))assert.ok(watch(f).includes('<time datetime="'+f.date.slice(0,10)+'">'));
});
test('catalogue and watch pages give every film visible context without scripts',()=>{
 const listing=catalogue();
 assert.equal((listing.match(/class="films-card-summary"/g)||[]).length,films.length-1);
 assert.match(listing,/jeu narratif/);
 for(const f of films){
  if(f.note)assert.ok(f.note.length>65, f.slug);
  const html=watch(f);
  assert.match(html,/<h2 class="films-context-title">À propos du film<\/h2>/);
  if(f.note)assert.match(html,/<p class="films-watch-note">[^<]+<\/p>/);
  if(!f.date)continue;
  const data=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(data.description,[f.text,f.note].filter(Boolean).join(' '));
  assert.equal(Boolean(data.contentUrl),Boolean(f.localVideo));
  assert.equal(Boolean(data.embedUrl),!f.localVideo);
 }
 const native=videoSitemap().split('</url>').find(row=>row.includes('/films/sarajevo/'));
 assert.match(native,/<video:content_loc>/);
 assert.doesNotMatch(native,/<video:player_loc>/);
});
test('the catalogue describes each thumbnail and keeps the familiar title and URL',()=>{
 const listing=catalogue();
 assert.match(listing,/<h1>Les films<\/h1>/);
 assert.match(listing,/<link rel="canonical" href="https:\/\/tectonique-des-ames.com\/films\/">/);
 const images=[...listing.matchAll(/<img src="\/assets\/films\/[^"]+" alt="([^"]+)"/g)];
 assert.equal(images.length,films.length);
 assert.equal(new Set(images.map(m=>m[1])).size,films.length);
 assert.match(listing,/D’autres scènes sont en cours de montage et viendront s’ajouter à ce chemin/);
 assert.match(listing,/cinématiques de jeu narratif/);
});
test('the catalogue renders the two-paragraph introduction and all four category notes in HTML',()=>{
 const listing=catalogue();
 assert.match(listing,/<div class="films-intro"><p class="films-sub">Des visages croisés/);
 assert.match(listing,/<p class="films-sub">Chaque film d’Ahmed Marie se regarde sur sa propre page, comme une halte ouverte/);
 assert.equal((listing.match(/data-film-category-note=/g)||[]).length,4);
 assert.match(listing,/<summary>Les quatre catégories<\/summary>/);
 assert.doesNotMatch(watch(films[0]),/data-film-category-note=/);
});
test('the featured film keeps its artistic heading, a descriptive page title and the two relevant links',()=>{
 const film=films.find(f=>f.slug==='the-guy-with-a-trolley');
 const doc=watch(film);
 assert.match(doc,/<title>The Guy with a trolley — Film et récit sur les chemins des Pyrénées \| La Tectonique des âmes<\/title>/);
 assert.match(doc,/<h1>The Guy with a trolley<\/h1>/);
 assert.match(doc,/href="\/blog\/ou-demarre-le-voyage\/"/);
 assert.match(doc,/href="\/l-odeur-du-bois\.html"/);
 assert.equal(JSON.parse(doc.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]).name,film.title);
});
test('the preview behind the in-page player is described when present',()=>{
 for(const film of films){
  if(film.localVideo)continue;
  const matches=[...watch(film).matchAll(/class="films-player-poster" src="[^"]+" alt="([^"]+)"/g)];
  assert.ok(matches.length>0,film.slug);
 }
});

test('le film de présentation reprend la description, la date YouTube et les métadonnées éditoriales',()=>{
 const f=films.find(x=>x.slug==='la-tectonique-des-ames');
 const html=watch(f);
 assert.ok(catalogue().includes('href="/films/la-tectonique-des-ames/"'));
 assert.match(html,/J’écris un essai sur la rencontre/);
 assert.match(html,/youtube-nocookie\.com\/embed\/mEdkhHgRnvg/);
 assert.match(html,/property="og:image" content="https:\/\/tectonique-des-ames\.com\/assets\/films\/la-tectonique-des-ames\.webp"/);
 const meta=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
 assert.equal(meta['@type'],'VideoObject');
 assert.equal(meta.uploadDate,'2026-12-10T15:06:30Z');
 assert.equal(meta.duration,'PT1M29S');
 assert.equal(meta.url,'https://tectonique-des-ames.com/films/la-tectonique-des-ames/');
 assert.ok(videoSitemap().includes('<video:publication_date>2026-12-10T15:06:30Z</video:publication_date>'));
});

test('film pages keep one visible continuation and preserve supporting links',()=>{
 const first=watch(films.find(f=>f.slug==='the-guy-with-a-trolley'));
 assert.match(first,/aria-label="Prolonger le film"><a href="\/l-odeur-du-bois\.html"/);
 assert.match(first,/<details class="films-related">[\s\S]*?href="\/blog\/ou-demarre-le-voyage\/"/);
 const game=watch(films.find(f=>f.slug==='le-demenagement'));
 assert.match(game,/<details data-film-game /);
 assert.doesNotMatch(game,/aria-label="Prolonger le film"/);
 assert.match(game,/<details class="films-related">[\s\S]*?href="\/jeu-demenagement\.html#extrait"/);
 for(const f of films){
  const html=watch(f);
  assert.equal((html.match(/aria-label="Prolonger le film"|<details data-film-game |<div class="film-actions" data-film-actions>/g)||[]).length,1,f.slug);
 }
});

