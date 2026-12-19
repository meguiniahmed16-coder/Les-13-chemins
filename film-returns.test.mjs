import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {films} from './films-data.mjs';
import {catalogue,watch} from './films-build.mjs';
import {returnPages,withFilmReturns} from './film-returns-build.mjs';
import {guePage,billetPath} from './gue-build.mjs';
const generatedFilms=films.filter(f=>!f.customPage);
const coverage=new Set();
for(const list of Object.values(returnPages)) for(const slug of list) coverage.add(slug);
const publicFiles={
 '/blog/podcast/un-double-numerique/':'blog/podcast/un-double-numerique/index.html',
 '/blog/ou-demarre-le-voyage/':'blog/ou-demarre-le-voyage/index.html',
 '/l-odeur-du-bois.html':'l-odeur-du-bois.html',
 '/presentation.html':'presentation.html',
 '/le-livre.html':'le-livre.html',
 '/jeu-rencontre.html':'jeu-rencontre.html',
 '/jeu-demenagement.html':'jeu-demenagement.html',
 '/extrait-sarajevo.html':'extrait-sarajevo.html',
 '/sarajevo-v31/':'sarajevo-v31/index.html'
};
test('each present film has a genuine outgoing link and a reciprocal link',async()=>{
 assert.deepEqual([...coverage].sort(),generatedFilms.map(f=>f.slug).sort());
 for(const film of generatedFilms){
   const page=watch(film);
   let count=0;
   for(const [path,file] of Object.entries(publicFiles)){
     if(!returnPages[file].includes(film.slug)||!page.includes('href="'+path+'"'))continue;
     const html=withFilmReturns(await readFile(file,'utf8'),file);
     assert.ok(html.includes('href="/films/'+film.slug+'/"'),film.slug+' retour de '+path);
     count++;
   }
   assert.ok(count,film.slug+' a une destination avec aller-retour');
 }
});
test('return sections are idempotent and do not load a media embed',async()=>{
 for(const [file,slugs] of Object.entries(returnPages)){
   const raw=await readFile(file,'utf8'),html=withFilmReturns(raw,file);
   for(const slug of slugs){
     const expected=file==='jeu-rencontre.html'?2:1; // One in the reading dialog, one after the game.
     assert.equal(html.split('href="/films/'+slug+'/"').length-1,expected,file+' → '+slug);
   }
   assert.equal(withFilmReturns(html,file),html);
   assert.equal((html.match(/<iframe\b/g)||[]).length,(raw.match(/<iframe\b/g)||[]).length);
 }
});
test('each narrative film with a playable adaptation links to its exact game and text',()=>{
 const rows={
  'je-suis-fatigue':['/jeu-rencontre.html','/jeu-rencontre.html?lecture=1'],
  'la-mansarde':['/jeu-rencontre.html','/jeu-rencontre.html?lecture=1'],
  'sarajevo':['/sarajevo-v31/','/extrait-sarajevo.html'],
  'le-demenagement':['/jeu-demenagement.html','/jeu-demenagement.html#extrait'],
  'du-film-au-jeu-puis-au-recit':['/jeu-demenagement.html','/jeu-demenagement.html#extrait']
 };
 for(const [slug,links] of Object.entries(rows)){
   const page=watch(films.find(f=>f.slug===slug));
   for(const link of links)assert.ok(page.includes('href="'+link+'"'),slug+' → '+link);
 }
});
test('game and excerpt targets are concrete and never point only to the game index',()=>{
 const film=slug=>watch(films.find(f=>f.slug===slug));
 assert.match(film('la-mansarde'),/href="\/jeu-rencontre.html\?lecture=1"/);
 assert.match(film('sarajevo'),/href="\/sarajevo-v31\//);
 assert.match(film('le-demenagement'),/href="\/jeu-demenagement.html#extrait"/);
});
test('the lycée game links to its published essay below play controls, including when embedded',async()=>{
 const raw=await readFile('arcade-a410.html','utf8');
 const html=withFilmReturns(raw,'arcade-a410.html');
 const start=html.indexOf('aria-label="Du jeu au carnet"');
 assert.ok(start>html.indexOf('id="sound"'));
 assert.ok(start<html.indexOf('</main>'));
 assert.match(html.slice(start),/href="\/blog\/billets\/pourquoi-recit-de-vie-fiction-interactive\/" target="_blank" rel="noopener noreferrer"/);
 assert.equal(withFilmReturns(html,'arcade-a410.html'),html);
});

test('the featured writing capsule has reciprocal styled links in the catalogue, film and billet',()=>{
 const film=films.find(f=>f.slug==='ecrire-puis-corriger');
 assert.equal(film.billet,billetPath);
 const card=catalogue().match(/<article[^>]+data-film-slug="ecrire-puis-corriger"[\s\S]*?<\/article>/)?.[0];
 assert.ok(card?.includes('data-film-billet href="'+billetPath+'"'));
 assert.match(card,/contact-feature--stacked/);
 assert.ok(guePage(false).includes('href="'+billetPath+'"'));
 assert.ok(guePage(true).includes('href="/films/ecrire-puis-corriger/"'));
 assert.ok(guePage(false).includes('gue-footer contact-feature contact-feature--stacked'));
});
