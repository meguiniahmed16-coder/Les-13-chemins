/* Player-facing localization only; built beside the original same-origin games. */
(() => {
 'use strict';
 const langs=['fr','en','es'], k='tda-game-language-v1';
 const u=new URL(location.href), chosen=u.searchParams.get('playlang'), prefix=u.pathname.split('/')[1];
 let lang=langs.includes(chosen)?chosen:langs.includes(prefix)?prefix:'fr';
 try{
  if(langs.includes(chosen)||langs.includes(prefix))sessionStorage.setItem(k,lang);
  else {
   const parents=window.top!==window.self;
   const inherited=parents?sessionStorage.getItem(k):null;
   const preference=localStorage.getItem('tda-site-language');
   lang=langs.includes(inherited)?inherited:langs.includes(preference)?preference:lang;
   sessionStorage.setItem(k,lang);
  }
 }catch{}
 const topLevel=window.top===window.self;
 // Do not change iframe routes, messages, or session state. The browser shares
 // the language within the tab; all frames remain on their existing origin.
 let dict=Object.create(null), canonical=Object.create(null);
 const clean=s=>s.normalize('NFC').replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim();
 const owns=(ob,key)=>Object.prototype.hasOwnProperty.call(ob,key);
 const patterns=[
  [/^(\d+) mots$/, '$1 words','$1 palabras'],
  [/^Lettre\s*[—–-]\s*(.+)$/,'Letter — $1','Carta — $1'],
  [/^Mots imposés manquants\s*:\s*(.+)$/,'Required words still missing: $1','Palabras obligatorias que faltan: $1'],
  [/^(\d+) clients servis sur (\d+)\.?$/, '$1 of $2 customers served.','$1 de $2 clientes atendidos.'],
 ];
 function part(raw){
   const key=raw.replace(/\s+/gu,' ').trim();
   const output=owns(dict,key)?dict[key]:canonical[clean(raw)];
   if(typeof output==='string'&&output.trim()&&output!==key)return output;
   for(const [re,en,es] of patterns)if(re.test(key))return key.replace(re,lang==='en'?en:es);
   return raw;
 }
 function text(raw){
   if(typeof raw!=='string'||raw.length===0||raw.length>1800)return raw;
   let translated=part(raw);
   if(translated===raw&&/\r?\n/.test(raw))translated=raw.split(/\r?\n/).map(part).join('\n');
   if(translated===raw)return raw;
   return (raw.match(/^\s*/u)?.[0]||'')+translated.trim()+(raw.match(/\s*$/u)?.[0]||'');
 }
 window.TDAGameI18n=Object.freeze({lang,text});
 if(!topLevel||!(/^(?:\/jeu(?:\.html)?\/?|\/(?:jeu|arcade)-[^/]+(?:\.html)?\/?|\/prison-3d-prototype(?:\.html)?\/?|\/jeux\/demenagement(?:\/index\.html|\/)?|\/sarajevo-v31(?:\/index\.html|\/)?)$/.test(location.pathname))) {
   // The parent carries the FR/EN/ES control; children do not gain a switcher.
 } else document.addEventListener('DOMContentLoaded',()=>{
   // The guest invitation opens a standalone game, not an iframe. Carry the
   // player's deliberate choice without changing their site-wide preference.
   if(/^\/jeu(?:\.html)?\/?$/.test(location.pathname)){
     for(const link of document.querySelectorAll('.voyage-first-encounter a[href]')){
       const dest=new URL(link.href,location.href);
       if(dest.origin!==location.origin||!/^\/arcade-marmousets(?:\.html)?\/?$/.test(dest.pathname)||dest.searchParams.has('playlang'))continue;
       dest.searchParams.set('playlang',lang);
       link.setAttribute('href',dest.pathname+dest.search+dest.hash);
     }
   }
   if(!document.querySelector('.tda-language-rail')){
     const rail=document.createElement('nav');rail.className='tda-language-rail tda-game-language-fallback notranslate';rail.setAttribute('translate','no');
     for(const language of langs){
       const a=document.createElement('a');a.textContent=language.toUpperCase();a.lang=language;a.hreflang=language;a.dataset.language=language;rail.append(a);
     }
     document.body.prepend(rail);
   }
   for(const a of document.querySelectorAll('.tda-language-rail a[data-language]')){
    const next=a.dataset.language;if(!langs.includes(next))continue;
    const dest=new URL(location.href);dest.searchParams.delete('lang');dest.searchParams.set('playlang',next);
    a.setAttribute('href',dest.pathname+dest.search+dest.hash);
    a.setAttribute('aria-label',({fr:'Français',en:'English',es:'Español'})[next]);a.removeAttribute('title');
    a.toggleAttribute('aria-current',false);if(lang===next)a.setAttribute('aria-current','page');
   }
   for(const span of document.querySelectorAll('.tda-language-rail > span[aria-current]')){
    const a=document.createElement('a'),dest=new URL(location.href);dest.searchParams.delete('lang');dest.searchParams.set('playlang','fr');
    a.href=dest.pathname+dest.search+dest.hash;a.lang='fr';a.hreflang='fr';a.dataset.language='fr';a.textContent='FR';a.setAttribute('aria-label','Français');
    if(lang==='fr')a.setAttribute('aria-current','page');span.replaceWith(a);
   }
   for(const rail of document.querySelectorAll('.tda-language-rail'))rail.setAttribute('aria-label',({fr:'Langue',en:'Language',es:'Idioma'})[lang]);
 },{once:true});
 if(lang==='fr')return;
 document.documentElement.lang=lang;
 document.documentElement.setAttribute('translate','no');
 const exclude='script,style,noscript,code,pre,textarea,[contenteditable],.notranslate,[data-tda-no-game-i18n],dialog.tda-trace';
 const attrs=['title','aria-label','placeholder','alt','aria-description'];
 function element(node){
  if(node.nodeType!==1||node.closest(exclude))return;
  for(const name of attrs){
   const old=node.getAttribute(name);if(old!==null){const value=text(old);if(value!==old)node.setAttribute(name,value);}
  }
 }
 function node(n){
  if(n.nodeType===3){if(!n.parentElement?.closest(exclude)){const old=n.data, value=text(old);if(value!==old)n.data=value;}return;}
  if(n.nodeType!==1||n.closest(exclude))return;
  element(n);
  const walker=document.createTreeWalker(n,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(x){return x.nodeType===1&&x.matches(exclude)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}});
  for(let x=walker.nextNode();x;x=walker.nextNode()){
   if(x.nodeType===1) element(x);
   else {const old=x.data, value=text(old);if(value!==old)x.data=value;}
  }
 }
 // Canvas captions use this same local catalogue: identifiers and metrics are
 // untouched when no matching player-facing phrase exists.
 for(const type of ['CanvasRenderingContext2D','OffscreenCanvasRenderingContext2D']){
   const p=globalThis[type]?.prototype;if(!p)continue;
   for(const method of ['fillText','strokeText','measureText']){
     const original=p[method];if(typeof original==='function'){
       try{Object.defineProperty(p,method,{value:function(value,...args){return original.call(this,text(value),...args);},writable:true,configurable:true});}catch{}
     }
   }
 }
 fetch('/trace/game-'+lang+'.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():{}).then(d=>{
  if(!d||Array.isArray(d)||typeof d!=='object')return;
  for(const [key,value] of Object.entries(d)){if(typeof value==='string'&&value.length<=2400){dict[key]=value;canonical[clean(key)]=value;}}
  const launch=()=>{
   node(document.documentElement);document.title=text(document.title);
   const watcher=new MutationObserver(records=>{
     watcher.disconnect();
     for(const r of records){
       if(r.type==='attributes')element(r.target);
       else if(r.type==='characterData')node(r.target);
       else for(const n of r.addedNodes)node(n);
     }
     watch();
   });
   const watch=()=>watcher.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
   watch();
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',launch,{once:true});else launch();
 }).catch(()=>{});
})();
