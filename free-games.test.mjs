import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {GAMES,insertFreeGames,withFreeGameReturn} from './free-games-build.mjs';
const fixture='<html><head></head><body><p class="journey-reading-tip"><strong>Astuce :</strong> chaque épreuve.</p><div class="board-numbering"></div><div id="board"><div id="boardTargets"></div></div></body></html>';
test('No duplicated catalogue; mobile chapter margins and integrated free-play script',()=>{
 const out=insertFreeGames(fixture);
 assert.ok(out.includes('id="free-games-vignettes"'));
 assert.ok(out.includes('id="boardTargets"'));
 assert.doesNotMatch(out,/<details id="jeux-libres"|<strong>Astuce/);
 assert.match(out,/padding:0 clamp\(13px,4vw,25px\)/);
 assert.match(out,/@media\(max-width:600px\).*board-numbering/s);
 assert.equal(insertFreeGames(out),out);
 assert.equal(GAMES.length,11);
 assert.equal(new Set(GAMES.map(g=>g[1])).size,11);
});
test('Every existing released illustration and its Explore link open the same direct game; reader is retained; no draft exposed',()=>{
 class E{constructor(){this.children=[];this.attrs={};this.dataset={};this.disabled=false;this.parent=null;this.onclick=null}
 append(...nodes){for(const node of nodes){if(node instanceof E){if(node.parent)node.parent.children=node.parent.children.filter(x=>x!==node);node.parent=this;}this.children.push(node)}}
 before(node){node.parent=this.parent;const pos=this.parent.children.indexOf(this);this.parent.children.splice(pos,0,node)}
 setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]}}
 const host=new E(),tiles=[],reads=[],starts=[];
 for(const d of [...[1,2,3].map(n=>({part:String(n)})),...[1,2,3].map(n=>({chapterTwoPart:String(n)})),...[1,2,3].map(n=>({rendezvousPart:String(n)})),{upcomingOpen:'stoppub',gameAvailable:'true'},{upcomingOpen:'demenagement',gameAvailable:'true'},{upcomingOpen:'frontiere',gameAvailable:'false'}]){
  const t=new E();t.dataset=d;t.onclick=()=>reads.push(d);tiles.push(t);host.append(t);
 }
 host.querySelectorAll=()=>tiles;host.querySelector=()=>null;
 const out=insertFreeGames(fixture,'en'),js=out.match(/<script id="free-games-vignettes">([\s\S]*?)<\/script>/)[1];
 vm.runInNewContext(js,{window:{TDAGameI18n:{lang:'en'}},URLSearchParams,location:{search:'?playlang=en',pathname:'/jeu',assign:url=>starts.push(url)},document:{querySelectorAll:()=>[],getElementById:()=>host,createElement:()=>new E(),createElementNS:()=>new E(),createTextNode:t=>t},MutationObserver:class{observe(){}}});
 for(let j=0;j<11;j++){const t=tiles[j];t.onclick();assert.equal(starts.at(-1),GAMES[j][1]+'?playlang=en');assert.match(t.attrs['aria-label'],/^Explore the game/);const actions=t.parent.children[1];assert.equal(actions.children[0].href,starts.at(-1));actions.children[1].onclick({});assert.equal(reads.at(-1),t.dataset)}
 assert.equal(starts.length,11);assert.equal(reads.length,11);assert.equal(tiles[11].parent,host);
});
test('Standalone return preserves selected language and the board anchor; embedded and guided links unchanged',()=>{
 const js=withFreeGameReturn('<html><body></body></html>').match(/<script id="free-game-return">([\s\S]*?)<\/script>/)[1];
 const values=['/jeu','/jeu.html','/jeu/','/jeu?niveau=5','/jeu#foo','/membre.html','https://example.com/jeu'];
 for(const embedded of [false,true]){
  const els=values.map(value=>({getAttribute:()=>value,setAttribute:(_,v)=>{value=v},get value(){return value}}));
  const w={};w.self=w;w.top=embedded?{}:w;
  vm.runInNewContext(js,{window:w,URL,URLSearchParams,location:new URL('https://tectonique-des-ames.com/sarajevo-v31/?playlang=es'),document:{nodeType:9,readyState:'complete',documentElement:{},querySelectorAll:()=>els},MutationObserver:class{observe(){}}});
  assert.deepEqual(els.map(e=>e.value),embedded?values:['/jeu?playlang=es#jeux-libres','/jeu?playlang=es#jeux-libres','/jeu?playlang=es#jeux-libres',...values.slice(3)]);
 }
});
