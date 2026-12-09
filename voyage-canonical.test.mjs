import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pageURL,canonicalizeSource} from './site-origin-build.mjs';
import {normalizeVoyageLinks} from './voyage-canonical-build.mjs';
import redirect from './netlify/edge-functions/voyage-canonique.js';
test('one redirect retains scene parameters and never redirects /jeu',()=>{
 const target='https://tectonique-des-ames.com/jeu?scene=traitre&vue=text';
 const r=redirect(new Request(target.replace('/jeu?','/jeu.html?')));
 assert.equal(r.status,301);assert.equal(r.headers.get('location'),target);
 assert.equal(redirect(new Request(target)),undefined);
});
test('indexing signal and public links change without changing private editorial keys',async()=>{
 const source='<head><meta name="site-editor-page" content="/jeu.html"></head><a href="jeu.html?niveau=5#extrait">play</a><script>if(name === "jeu.html") a.href="/jeu.html?scene=demenagement";</script><a href="https://elsewhere.test/jeu.html">external</a>';
 const out=normalizeVoyageLinks(canonicalizeSource(source,'jeu.html'));
 assert.equal(pageURL('jeu.html'),'https://tectonique-des-ames.com/jeu');
 assert.match(out,/rel="canonical" href="https:\/\/tectonique-des-ames.com\/jeu"/);
 assert.match(out,/href="\/jeu\?niveau=5#extrait"/);
 assert.match(out,/href="\/jeu\?scene=demenagement"/);
 assert.match(out,/name="site-editor-page" content="\/jeu\.html"/);
 assert.match(out,/name === "jeu\.html"/);
 assert.match(out,/https:\/\/elsewhere\.test\/jeu\.html/);
 assert.equal(normalizeVoyageLinks(out),out);
 const xml=await readFile(new URL('./sitemap.xml',import.meta.url),'utf8');
 assert.match(xml,/<loc>https:\/\/tectonique-des-ames.com\/jeu<\/loc>/);
 assert.doesNotMatch(xml,/\/jeu\.html<\/loc>/);
});
