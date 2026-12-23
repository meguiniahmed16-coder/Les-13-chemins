import test from 'node:test';
import assert from 'node:assert/strict';
import {GAMES,insertFreeGames} from './free-games-build.mjs';
import vm from 'node:vm';
const fixture='<html><head></head><body><main><div class="board-numbering"></div><div id="boardTargets"></div></main></body></html>';
test('All 11 released games have real standalone URLs, with no gated paths or unbuilt scenes',()=>{
 assert.equal(GAMES.length,11);
 assert.equal(new Set(GAMES.map(g=>g[1])).size,11);
 const out=insertFreeGames(fixture,'fr');
 for(const [,url] of GAMES)for(const lang of ['fr','en','es'])assert.ok(out.includes('href="'+url+'?playlang='+lang+'"'));
 assert.doesNotMatch(out, /href="[^"]*(?:embedded=1|niveau=|frontiere|faire-rire|le-traitre|peguy)/);
 assert.ok(out.includes('id="boardTargets"'));
 assert.ok(out.includes('id="jeux-libres" open'));
 assert.equal(insertFreeGames(out),out);
});
test('Language switching makes the proper catalog and guided instructions visible, without touching saved progress',()=>{
 for(const lang of ['fr','en','es']){
  const out=insertFreeGames(fixture,'fr');
  const js=out.match(/<script id="free-games-language">([\s\S]*?)<\/script>/)[1];
  const els=['fr','en','es'].flatMap(l=>Array.from({length:3},()=>({dataset:{freeLang:l},hidden:false})));
  vm.runInNewContext(js,{window:{TDAGameI18n:{lang}},document:{querySelectorAll:()=>els}});
  assert.equal(els.filter(e=>!e.hidden).length,3);
  assert.ok(els.filter(e=>!e.hidden).every(e=>e.dataset.freeLang===lang));
 }
});
test('Localized HTML starts with the right language even without javascript',()=>{
 for(const l of ['fr','en','es']){
  const out=insertFreeGames(fixture,l);
  assert.match(out,new RegExp('class="free-game-body" data-free-lang="'+l+'" lang="'+l+'"'));
  assert.equal((out.match(/class="free-game-body" data-free-lang="[^"]+" hidden/g)||[]).length,2);
 }
});
