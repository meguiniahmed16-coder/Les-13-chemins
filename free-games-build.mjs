import {readFile,writeFile,access} from 'node:fs/promises';
import {join} from 'node:path';

const LANGS=['fr','en','es'];
// Only the eleven published narrative games, never prototypes or private scenes.
// Each URL is the existing standalone game, not a progression-dependent board link.
export const GAMES=[
 ['I','/arcade-marmousets','arcade-marmousets.html',['Les Marmousets','Les Marmousets','Les Marmousets']],
 ['I','/arcade-a410','arcade-a410.html',['Le départ du lycée','Leaving school','La salida del instituto']],
 ['I','/arcade-catalogne-3d','arcade-catalogne-3d.html',['Place de Catalogne','Plaça de Catalunya','Plaça de Catalunya']],
 ['II','/sarajevo-v31/','sarajevo-v31/index.html',['Sarajevo','Sarajevo','Sarajevo']],
 ['II','/jeu-danse','jeu-danse.html',['Le danseur','The Dancer','El bailarín']],
 ['II','/jeu-manifestation','jeu-manifestation.html',['Camarades !','Comrades!','¡Camaradas!']],
 ['III','/jeu-yoyo','jeu-yoyo.html',['Un fil entre les barreaux','A Thread Between the Bars','Un hilo entre los barrotes']],
 ['III','/jeu-cyrano-bd','jeu-cyrano-bd.html',['Cyrano · La planche vivante','Cyrano · The Living Comic','Cyrano · La viñeta viviente']],
 ['III','/jeu-rencontre','jeu-rencontre.html',['Tu veux bien t’occuper de moi ?','Will you look after me?','¿Quieres cuidar de mí?']],
 ['IV','/jeu-stoppub','jeu-stoppub.html',['À vos marqueurs !','Get Your Markers Ready!','¡Preparad los rotuladores!']],
 ['IV','/jeu-demenagement','jeu-demenagement.html',['D’un trottoir à l’autre','From One Pavement to the Other','De una acera a otra']]
];
const COPY=[
 {intro:'Cliquez sur une vignette pour explorer le jeu de votre choix. Ces parties libres ne rapportent aucun point au parcours.',play:'Explorer le jeu',read:'Lire / écouter',tip:'Les extraits du livre et les cartes permettent de découvrir le contexte de chaque scène.'},
 {intro:'Click a picture to explore any game. Free play does not award points in the guided journey.',play:'Explore the game',read:'Read / listen',tip:'Book passages and maps help you discover the context of each scene.'},
 {intro:'Pulsa una ilustración para explorar el juego que quieras. Las partidas libres no suman puntos al recorrido.',play:'Explorar el juego',read:'Leer / escuchar',tip:'Los fragmentos del libro y los mapas permiten descubrir el contexto de cada escena.'}
];
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const style=`<style id="free-games-style">
.board .board-numbering{box-sizing:border-box;width:100%;max-width:62ch;min-width:0;padding:0 clamp(13px,4vw,25px);overflow-wrap:break-word}
.board .board-numbering dl>div{min-width:0;gap:2px .5em}
.board .board-numbering dt,.board .board-numbering dd{min-width:0;max-width:100%;overflow-wrap:break-word}
@media(max-width:600px){.board .board-numbering dl{gap:10px}.board .board-numbering dl>div{display:block}.board .board-numbering dt,.board .board-numbering dd{display:block}.board .board-numbering dd{font-size:.92em;margin-top:1px}}
#jeux-libres{box-sizing:border-box;max-width:62ch;margin:12px auto 16px;padding:3px clamp(13px,4vw,25px) 0;color:#315b49;font:500 13px/1.6 'DM Sans',system-ui,sans-serif;text-align:left;scroll-margin-top:100px}
#jeux-libres [hidden],.journey-reading-tip [hidden]{display:none!important}
#board #boardTargets .free-game-card{min-width:0;width:100%;display:flex;flex-direction:column;gap:5px;align-self:start;position:relative}
#board #boardTargets .chapter-card-route>.free-game-card>button.chapter-part-label{
 position:relative;display:block;box-sizing:border-box;width:100%;height:auto;min-width:0;min-height:0;aspect-ratio:1;padding:0;margin:0;border:0;border-radius:8px;overflow:hidden;background-color:#243e37;background-image:url('/assets/perf/board/scene-cards-v1.webp');background-repeat:no-repeat;box-shadow:0 3px 8px #49382020;opacity:1;filter:none;transition:box-shadow .16s,transform .16s;
}
#board #boardTargets .free-game-actions{display:flex;align-items:stretch;justify-content:center;gap:4px;min-width:0}
#board #boardTargets .free-game-actions a,#board #boardTargets .free-game-actions button{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:0;box-sizing:border-box;min-height:40px;padding:7px 8px;border:1px solid #b39765;border-radius:5px;color:#294b3f;background:#f8eed9;text-decoration:none!important;font:600 11px/1.35 'DM Sans',system-ui,sans-serif;cursor:pointer;text-align:center;flex:1}
#board #boardTargets .free-game-actions a{background:#23483c;color:#fff4db;flex:1.55}
#board #boardTargets .free-game-actions svg{display:block;width:15px;height:15px;flex:0 0 15px;margin:0;color:#d9bd7a}
#board #boardTargets .free-game-actions button svg{color:#8e713f}
#board #boardTargets .free-game-actions :is(a,button):focus-visible{outline:2px solid #31594c;outline-offset:2px}
@media(max-width:600px){#board #boardTargets .free-game-actions :is(a,button){min-height:44px;font-size:12px}}
@media(hover:none),(prefers-reduced-motion:reduce){#board #boardTargets .free-game-card>button.chapter-part-label{transform:none!important;transition:none!important}}
</style>`;
const languageKeys=['fr','en','es'];
function enhanceBoard(config){
 const langs=['fr','en','es'];
 const explicit=new URLSearchParams(location.search).get('playlang'),base=location.pathname.split('/')[1];
 const found=window.TDAGameI18n?.lang||explicit||(langs.includes(base)?base:config.base);
 const lang=langs.includes(found)?found:config.base, i=langs.indexOf(lang),words=config.copy[i];
 const showLocale=()=>document.querySelectorAll('#jeux-libres [data-free-lang],.journey-reading-tip [data-free-lang]').forEach(n=>{n.hidden=n.dataset.freeLang!==lang});
 const host=document.getElementById('boardTargets');if(!host)return;
 const records=new WeakMap();
 const selector='button.chapter-part-label[data-part],button.chapter-part-label[data-chapter-two-part],button.chapter-part-label[data-rendezvous-part],button.upcoming-tile[data-game-available="true"]';
 function indexFor(tile){
  const d=tile.dataset;
  if(d.part&&/^[123]$/.test(d.part))return Number(d.part)-1;
  if(d.chapterTwoPart&&/^[123]$/.test(d.chapterTwoPart))return Number(d.chapterTwoPart)+2;
  if(d.rendezvousPart&&/^[123]$/.test(d.rendezvousPart))return Number(d.rendezvousPart)+5;
  if(d.gameAvailable==='true'&&d.upcomingOpen==='stoppub')return 9;
  if(d.gameAvailable==='true'&&d.upcomingOpen==='demenagement')return 10;
  return -1;
 }
 function icon(type){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',type==='play'?'M8 5 19 12 8 19V5Z':'M12 5v15M12 5C8 2 4 3 2 5v14c3-2 7-2 10 1 3-3 7-3 10-1V5c-2-2-6-3-10 0');svg.append(path);return svg;
 }
 function decorate(){
  showLocale();
  const third=host.querySelector('#chemin-iii');
  if(third?.dataset.gameLocked==='true'){
   const status=third.querySelector('.chapter-card-status');
   const message=['Parcours guidé avec points : après le chemin II.','Guided journey with points: after Path II.','Recorrido guiado con puntos: después del Camino II.'][i];
   if(status&&status.textContent!==message){status.setAttribute('data-tda-no-game-i18n','');status.textContent=message;}
  }
  for(const tile of host.querySelectorAll(selector)){
   const index=indexFor(tile);if(index<0)continue;
   const [path, title]=config.games[index],href=path+'?playlang='+lang;
   const label=words.play+' : '+title[i];
   if(!records.has(tile)){
    const original=tile.onclick;
    const wrapper=document.createElement('div');wrapper.className='free-game-card';
    tile.before(wrapper);wrapper.append(tile);
    const actions=document.createElement('div');actions.className='free-game-actions';actions.setAttribute('data-tda-no-game-i18n','');actions.lang=lang;
    const play=document.createElement('a');play.href=href;play.setAttribute('aria-label',label);play.append(icon('play'),document.createTextNode(words.play));
    const read=document.createElement('button');read.type='button';read.setAttribute('aria-label',words.read+' : '+title[i]);read.append(icon('read'),document.createTextNode(words.read));
    // The existing reader action remains intact, including its original guided
    // eligibility checks and eventual score. Free play never invokes it.
    read.onclick=e=>{if(typeof original==='function')original.call(tile,e)};
    actions.append(play,read);wrapper.append(actions);records.set(tile,{read,play});
    tile.onclick=()=>{location.assign(href)};
   }
   if(tile.getAttribute('aria-label')!==label)tile.setAttribute('aria-label',label);
   records.get(tile).read.disabled=tile.disabled;
  }
 }
 decorate();
 if(typeof render==='function'){
  const previous=render;
  render=function(...args){const result=previous.apply(this,args);decorate();return result;};
 }
 // Handle cards mounted after the initial render; ignore unrelated page activity.
 new MutationObserver(decorate).observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-label']});
}
export function insertFreeGames(html,base='fr'){
 if(html.includes('id="free-games-style"'))return html;
 const marker=/<div\b[^>]*\bid=["']board["'][^>]*>/i;
 if(!marker.test(html))throw new Error('Voyage layout changed: '+base);
 const spans=key=>languageKeys.map((lang,i)=>'<span data-free-lang="'+lang+'" lang="'+lang+'"'+(lang===base?'':' hidden')+'>'+esc(COPY[i][key])+'</span>').join('');
 const note='<p id="jeux-libres" data-tda-no-game-i18n translate="no">'+spans('intro')+'</p>';
 // Remove the obsolete Astuce heading while retaining its useful meaning.
 html=html.replace(/(<p\b[^>]*class=["']journey-reading-tip["'][^>]*>)[\s\S]*?<\/p>/i,(_,start)=>start.replace('>',' data-tda-no-game-i18n translate="no">')+spans('tip')+'</p>');
 const config={base,copy:COPY,games:GAMES.map(g=>[g[1],g[3]])};
 const script='<script id="free-games-vignettes">('+enhanceBoard.toString()+')('+JSON.stringify(config).replaceAll('<','\\u003c')+');</script>';
 const closing=/<\/body\s*>/i;
 html=html.replace(/<\/head\s*>/i,style+'$&').replace(marker,m=>note+m);
 return closing.test(html)?html.replace(closing,script+'$&'):html+script;
}
// Preserve the explicitly selected game language when returning from standalone
// play. Embedded games still use their original parent messages and navigation.
export function withFreeGameReturn(html){
 if(html.includes('id="free-game-return"'))return html;
 const js=`<script id="free-game-return">(()=>{
  if(window.top!==window.self)return;
  const lang=new URLSearchParams(location.search).get("playlang");
  if(!["fr","en","es"].includes(lang))return;
  const target="/jeu?playlang="+lang+"#jeux-libres";
  function update(a){
   const raw=a.getAttribute("href");if(!raw||raw.startsWith("#"))return;
   let u;try{u=new URL(raw,location.href)}catch{return;}
   if(u.origin!==location.origin||u.search||u.hash)return;
   if(/^\\/jeu(?:\\.html)?\\/?$/.test(u.pathname)||/^(?:\\.\\/)?jeu\\.html$/.test(raw)){
    a.setAttribute("href",target);return;
   }
   if(u.pathname==="/jeux/demenagement/"||u.pathname==="/jeux/demenagement/index.html")a.setAttribute("href",u.pathname+"?playlang="+lang);
  }
  function scan(root){if(root.nodeType!==1&&root.nodeType!==9)return;if(root.matches?.("a[href]"))update(root);root.querySelectorAll?.("a[href]").forEach(update);}
  scan(document);
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(document),{once:true});
  new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)scan(n)}).observe(document.documentElement,{childList:true,subtree:true});
 })();</script>`;
 const closing=/<\/body\s*>/i.test(html)?/<\/body\s*>/i:/<\/html\s*>/i;
 return closing.test(html)?html.replace(closing,js+'$&'):html+js;
}
export async function publishFreeGames(output){
 await Promise.all(GAMES.map(g=>access(join(output,g[2]))));
 for(const path of [...GAMES.map(g=>g[2]),'jeux/demenagement/index.html']){
  const file=join(output,path);
  await writeFile(file,withFreeGameReturn(await readFile(file,'utf8')));
 }
 for(const [lang,p] of [['fr','jeu.html'],['en','en/jeu/index.html'],['es','es/jeu/index.html']]){
  const file=join(output,p);
  await writeFile(file,insertFreeGames(await readFile(file,'utf8'),lang));
 }
}
