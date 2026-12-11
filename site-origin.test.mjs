import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canonicalizeSource,pageURL} from './site-origin-build.mjs';
import {navigation} from './site-nav-build.mjs';
test('navigation and canonical metadata always use the principal HTTPS domain',()=>{
 const out=canonicalizeSource('<html><head><link rel="canonical" href="https://old.invalid"><meta property="og:url" content="old"></head><body><a href="https://tectonique-des-ames.netlify.app/carte.html?x=1#map">Carte</a><script src="https://media.example.net/file.js"></script></body></html>','carte.html');
 assert.equal((out.match(/rel="canonical"/g)||[]).length,1);
 assert.match(out,/href="https:\/\/tectonique-des-ames.com\/carte.html\?x=1#map"/);
 assert.match(out,/src="https:\/\/media.example.net\/file.js"/);
 assert.equal(canonicalizeSource(out,'carte.html'),out);
 assert.equal(pageURL('index.html'),'https://tectonique-des-ames.com/');
 const menu=navigation('jeu.html');
 const hrefs=[...menu.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(hrefs.length,8);
 assert.ok(hrefs.includes(pageURL('films/')));
 assert.ok(hrefs.includes(pageURL('auteur.html')));
 assert.ok(hrefs.includes(pageURL('membre.html')));
 assert.ok(hrefs.every(h=>new URL(h).origin==='https://tectonique-des-ames.com'));
 assert.match(menu,/aria-current="page">Le voyage/);
});

test('the Compostelle category keeps its trailing-slash canonical and Open Graph URL',()=>{
 const path='https://tectonique-des-ames.com/blog/preparer-chemin-de-compostelle/';
 const file='blog/preparer-chemin-de-compostelle/index.html';
 const out=canonicalizeSource('<html><head></head><body></body></html>',file);
 assert.equal(pageURL(file),path);
 assert.ok(out.includes('rel="canonical" href="'+path+'"'));
 assert.ok(out.includes('property="og:url" content="'+path+'"'));
});

test('the Salon landing is indexable and leads to the non-indexable guest experience',()=>{
 const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
 const file='salon-3d/index.html',path='https://tectonique-des-ames.com/salon-3d/';
 const out=canonicalizeSource(read(file),file);
 assert.equal(pageURL(file),path);
 assert.equal((out.match(/rel="canonical"/g)||[]).length,1);
 assert.ok(out.includes('rel="canonical" href="'+path+'"'));
 assert.ok(out.includes('property="og:url" content="'+path+'"'));
 assert.doesNotMatch(out,/noindex|<iframe|http-equiv="refresh"/);
 assert.match(out,/href="\/salon-invite\.html"/);
 assert.match(out,/data-editorial-slot="salon-3d"/);
 assert.match(out,/href="\/blog\/billets\/le-salon-en-3d\/" data-editorial-post-id="le-salon-en-3d"/);
 assert.match(read('salon-invite.html'),/name="robots" content="noindex,follow"/);
 const home=read('index.html');
 assert.match(home,/class="home-invitation" href="\/salon-3d\/"/);
 assert.match(home,/href="\/salon-invite\.html\?ouvrir=inviter"/);
 assert.match(home,/href="\/salon-invite\.html\?ouvrir=appeler"/);
 const sitemap=read('sitemap.xml');
 assert.ok(sitemap.includes('<loc>'+path+'</loc>'));
 assert.doesNotMatch(sitemap,/salon-invite/);
});


test('podcast canonical and Open Graph URL match the sitemap after the public build rewrite',()=>{
 const file='podcast/index.html', path='https://tectonique-des-ames.com/podcast/';
 const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
 const out=canonicalizeSource(read(file),file);
 assert.equal(pageURL(file),path);
 assert.equal((out.match(/rel="canonical"/g)||[]).length,1);
 assert.equal((out.match(/property="og:url"/g)||[]).length,1);
 assert.ok(out.includes('rel="canonical" href="'+path+'"'));
 assert.ok(out.includes('property="og:url" content="'+path+'"'));
 assert.ok(read('sitemap.xml').includes('<loc>'+path+'</loc>'));
});

test('the flagship podcast exposes a listen anchor and a separate transcript',()=>{
 const page=readFileSync(new URL('./podcast/index.html',import.meta.url),'utf8');
 assert.match(page,/<section id="ecouter"[^>]+data-podcast-player/);
 assert.match(page,/<audio[^>]+src="\/assets\/podcast\/les-marmousets\.m4a"/);
 assert.match(page,/<details class="podcast-transcript" id="transcription">[\s\S]+Lire la transcription[\s\S]+Louise · Lecture du manuscrit[\s\S]+Viens près de moi[\s\S]+Je n’ai pas posé de questions[\s\S]+<\/details>/);
 assert.match(page,/Lire l’extrait du manuscrit/);
 assert.doesNotMatch(page,/podcastsconnect\.apple\.com/);
});
