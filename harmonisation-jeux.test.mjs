import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile,mkdir,mkdtemp,writeFile,rm } from 'node:fs/promises';
import { join,dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { legacyGamePages,injectLegacyGameUI,publishHarmonizedGames } from './harmonisation-jeux-build.mjs';

const html='<html lang="fr"><head><style>canvas{display:block;width:100%}button{touch-action:none}</style></head><body><main><canvas id="world" width="640" height="360"></canvas><button id="go" aria-pressed="false">Jouer</button><script>window.GAME_SETUP = "original";</script></main></body></html>';
const unwrap=s=>s.replace(/ data-game-ui="[^"]+" data-game-tone="[^"]+"/,'')
 .replace(/<link rel="stylesheet" href="\/harmonisation-jeux\.css\?v=20261204-1" data-game-style>/,'');

test('point d’accroche strict, réversible et sans retouche des scripts, médias, états ni géométrie',()=>{
 for (const [file,[game,tone]] of Object.entries(legacyGamePages)) {
  const withUI=injectLegacyGameUI(html,file);
  assert.match(withUI,new RegExp('data-game-ui="'+game+'" data-game-tone="'+tone+'"'));
  assert.ok(withUI.indexOf('data-game-style')<withUI.indexOf('</head>'));
  assert.equal(unwrap(withUI),html,file);
  assert.equal(injectLegacyGameUI(withUI,file),withUI);
 }
 for (const unchanged of ['index.html','jeu.html','jeu-demenagement.html','jeux/demenagement/index.html','jeu-bosnie.html','jeu-frontiere.html','prison-3d-prototype.html'])
  assert.equal(injectLegacyGameUI(html,unchanged),html);
 assert.throws(()=>injectLegacyGameUI('missing root','jeu-yoyo.html'),/Racine HTML/);
 const implicit='<html lang="fr"><meta charset="utf-8"><style>p{margin:0}</style><header>Les Marmousets</header><main>…</main>';
 const adapted=injectLegacyGameUI(implicit,'arcade-marmousets.html');
 assert.match(adapted,/<\/style><link [^>]+><header>/);
 assert.equal(unwrap(adapted),implicit);
});

test('la publication CSS ne touche qu’aux jeux explicitement sélectionnés dans dist',async()=>{
 const base=await mkdtemp(join(tmpdir(),'harmonisation-')),root=join(base,'root'), dist=join(base,'dist');
 try {
  await mkdir(root);await mkdir(dist);
  const css='html[data-game-ui]{--shared-test:#ead3a6}';
  await writeFile(join(root,'harmonisation-jeux.css'),css);
  for (const file of [...Object.keys(legacyGamePages),'jeu-bosnie.html','jeu-demenagement.html','sarajevo-v31/assets/scene.glb']) {
   for (const target of [root,dist]) {
    const path=join(target,file);await mkdir(dirname(path),{recursive:true});await writeFile(path,file.endsWith('.html')?html:'immutable-scene');
   }
  }
  await publishHarmonizedGames(root,dist);
  await publishHarmonizedGames(root,dist);
  assert.equal(await readFile(join(dist,'harmonisation-jeux.css'),'utf8'),css);
  for(const file of Object.keys(legacyGamePages)){
   assert.equal(await readFile(join(root,file),'utf8'),html);
   const output=await readFile(join(dist,file),'utf8');
   assert.equal(unwrap(output),html);assert.equal(output.split(' data-game-style').length,2);
  }
  for(const wrapper of ['jeu-bosnie.html','jeu-demenagement.html'])assert.equal(await readFile(join(dist,wrapper),'utf8'),html);
  assert.equal(await readFile(join(dist,'sarajevo-v31/assets/scene.glb'),'utf8'),'immutable-scene');
 }finally{await rm(base,{recursive:true,force:true});}
});
