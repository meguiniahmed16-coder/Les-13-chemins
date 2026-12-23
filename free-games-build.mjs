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
 {title:'Choisir librement un jeu',intro:'Onze jeux, dans l’ordre que tu veux. Aucun défi préalable : choisis, joue ou rejoue.',path:'Chemin',guided:'Parcours guidé',hint:'Pour suivre le récit et conserver la progression du plateau, continue ci-dessous.',play:'Jouer'},
 {title:'Choose any game',intro:'Eleven games, in any order. No previous challenge required: choose, play or replay.',path:'Path',guided:'Guided journey',hint:'To follow the story and track your board progress, continue below.',play:'Play'},
 {title:'Elige cualquier juego',intro:'Once juegos, en el orden que quieras. Sin pruebas previas: elige, juega o vuelve a jugar.',path:'Camino',guided:'Recorrido guiado',hint:'Para seguir el relato y conservar tu progreso en el tablero, continúa abajo.',play:'Jugar'}
];
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const icon='<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5.5 18 12 8 18.5V5.5Z"/></svg>';
const style=`<style id="free-games-style">
#jeux-libres{margin:18px 0 20px;max-width:100%;min-width:0;padding:0;border:1px solid #ad9361;border-radius:12px;background:#1f463b;color:#faf3e2;text-align:left;overflow:hidden}
#jeux-libres summary{cursor:pointer;min-height:48px;display:flex;align-items:center;gap:12px;padding:13px 15px;list-style:none;font:600 clamp(20px,2.4vw,27px)/1.2 Georgia,serif;color:#fff4d7}
#jeux-libres summary::-webkit-details-marker{display:none}
#jeux-libres summary::after{content:"＋";margin-left:auto;color:#e6c982;font:600 19px/1 system-ui}
#jeux-libres[open] summary::after{content:"−"}
#jeux-libres .free-game-body{border-top:1px solid #d5b97870;padding:10px 14px 15px}
#jeux-libres .free-game-intro{margin:0 0 13px;color:#eee3c7;font:400 14px/1.5 system-ui,sans-serif}
#jeux-libres .free-game-group{margin:12px 0 0;padding:0;border:none}
#jeux-libres h3{margin:0 0 6px;font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.15em;text-transform:uppercase;color:#e6c982}
#jeux-libres ul{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
#jeux-libres li{margin:0;min-width:0;padding:0}
#jeux-libres a{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:45px;padding:8px 10px;border:1px solid #bca16c;border-radius:7px;background:#f8f2e3;color:#23483c;text-decoration:none!important;font:600 14px/1.3 system-ui,sans-serif;overflow-wrap:anywhere;box-shadow:none}
#jeux-libres a span{min-width:0}
#jeux-libres a svg{flex:0 0 20px;width:20px;height:20px;color:#846731}
#jeux-libres a:hover{background:#e8d9b6}
#jeux-libres a:focus-visible,#jeux-libres summary:focus-visible{outline:2px solid #d9b86c;outline-offset:-3px}
#jeux-libres [hidden],#parcours-guide [hidden]{display:none!important}
#parcours-guide{margin:12px 0 14px;text-align:left;border-top:1px solid #b39765;padding:14px 10px 0;color:#415247}
#parcours-guide strong{display:block;font:600 21px/1.25 Georgia,serif;color:#294a3c}
#parcours-guide p{margin:5px 0 0;font:400 13px/1.5 system-ui,sans-serif}
@media(max-width:420px){#jeux-libres summary{font-size:20px;padding:12px 11px}#jeux-libres .free-game-body{padding:10px}#jeux-libres ul{grid-template-columns:1fr}#jeux-libres a{font-size:14px}}
</style>`;
const hidden=(lang,base)=>lang===base?'':' hidden';
function catalog(lang,base){
 const i=LANGS.indexOf(lang),t=COPY[i];
 return '<div class="free-game-body" data-free-lang="'+lang+'"'+hidden(lang,base)+' lang="'+lang+'"><p class="free-game-intro">'+esc(t.intro)+'</p>'+
 ['I','II','III','IV'].map(path=>'<section class="free-game-group"><h3>'+t.path+' '+path+'</h3><ul>'+GAMES.filter(g=>g[0]===path).map(g=>'<li><a href="'+g[1]+'?playlang='+lang+'" aria-label="'+esc(t.play+' : '+g[3][i])+'"><span>'+esc(g[3][i])+'</span>'+icon+'</a></li>').join('')+'</ul></section>').join('')+'</div>';
}
export function insertFreeGames(html,base='fr'){
 if(html.includes('id="jeux-libres"'))return html;
 const marker=/<div\b[^>]*class=["']board-numbering["'][^>]*>/i;
 if(!marker.test(html))throw new Error('Voyage layout changed: '+base);
 const section='<details id="jeux-libres" open data-tda-no-game-i18n translate="no"><summary>'+LANGS.map((l,i)=>'<span data-free-lang="'+l+'"'+hidden(l,base)+' lang="'+l+'">'+COPY[i].title+'</span>').join('')+'</summary>'+LANGS.map(l=>catalog(l,base)).join('')+'</details><div id="parcours-guide" data-tda-no-game-i18n translate="no">'+LANGS.map((l,i)=>'<div data-free-lang="'+l+'"'+hidden(l,base)+' lang="'+l+'"><strong>'+COPY[i].guided+'</strong><p>'+esc(COPY[i].hint)+'</p></div>').join('')+'</div>';
 const runtime='<script id="free-games-language">(()=>{const l=window.TDAGameI18n?.lang||new URLSearchParams(location.search).get("playlang")||'+JSON.stringify(base)+';if(!["fr","en","es"].includes(l))return;document.querySelectorAll("#jeux-libres [data-free-lang],#parcours-guide [data-free-lang]").forEach(el=>{el.hidden=el.dataset.freeLang!==l;});})();</script>';
 return html.replace(/<\/head\s*>/i,style+'$&').replace(marker,m=>section+runtime+m);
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
 // Fail publication if a known playable target wasn't built.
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
