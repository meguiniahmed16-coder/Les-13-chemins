import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {linkedGameFiles,withStoryNav} from './passages-jeux-build.mjs';

const context={window:{},document:{readyState:'loading',addEventListener(){}}};
vm.runInNewContext(readFileSync(new URL('atlas-personnages.js',import.meta.url),'utf8'),context);
const atlas=context.window.TreizeAtlasPersonnages;
test('Chaque jeu public et ses variantes ouvrent l’extrait correspondant',()=>{
 assert.equal(atlas.stories.filter(s=>s.game).length,11);
 assert.equal(linkedGameFiles.length,13);
 for(const file of linkedGameFiles){
  const key=file==='sarajevo-v31/index.html'?'sarajevo-v31':file.replace(/\.html$/,'');
  const story=atlas.storyForGame(key);
  assert.ok(story?.game&&story?.read,file);
  assert.ok(story.read.startsWith('/'),file);
 }
 assert.equal(atlas.storyForGame('jeu-cyrano').game,'/jeu-cyrano-bd.html');
 assert.deepEqual(Array.from(atlas.stories.slice(-2),s=>s.id),['demenagement','frontiere']);
});
test('Les ajouts aux jeux sont réversibles, sans toucher HTML de jeu ni au Déménagement',()=>{
 const html='<html><head><title>Jeu</title></head><body><canvas width="640"></canvas><script src="/runtime.js"></script></body></html>';
 for(const file of linkedGameFiles){
  const out=withStoryNav(html,file);
  assert.equal(out.replace(/<link[^>]+atlas-personnages\.css[^>]+><script[^>]+atlas-personnages\.js[^>]+><\/script>/,''),html,file);
  assert.equal(withStoryNav(out,file),out,file);
 }
 const implicit='<html lang="fr"><style>.machine{width:100%}</style><header>Les Marmousets</header><main>…</main>';
 assert.match(withStoryNav(implicit,'arcade-marmousets.html'),/<\/style><link[^>]+>.*<header>/);
 assert.equal(withStoryNav(html,'jeux/demenagement/index.html'),html);
 assert.equal(withStoryNav(html,'jeu-frontiere.html'),html);
});
