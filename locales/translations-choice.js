(() => {
 // Frames used by games and previews keep their original, unobstructed UI.
 if(window.self!==window.top)document.documentElement.classList.add('tda-language-embedded');
 const key='tda-site-language';
 const langs=['fr','en','es'];
 function get(){try{return localStorage.getItem(key)}catch{return null}}
 function set(value){try{localStorage.setItem(key,value)}catch{}}
 const current=new URL(location.href);
 const manual=current.searchParams.get('lang');
 if(/^\/l-odeur-du-bois(?:\.html|\/)?$/.test(current.pathname)&&current.searchParams.has('piece')){
   const markShopLinks=()=>{
     for(const a of document.querySelectorAll('.tda-language-rail [data-language]:not([data-language="fr"])')){
       const label=a.getAttribute('aria-label')+' · Voir la boutique dans cette langue (la fiche reste en français)';
       a.setAttribute('aria-label',label);a.title=label;
     }
   };
   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',markShopLinks,{once:true});else markShopLinks();
 }
 if(langs.includes(manual)){
   set(manual);current.searchParams.delete('lang');history.replaceState(null,'',current);
 }
 document.addEventListener('click',event=>{
   const a=event.target.closest?.('.tda-language-rail a[data-language],a[href="/"]');
   if(a && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) set(a.dataset.language||"fr");
 });
 // Apply automatic language only at the main entrance. Deep links, game,
 // purchases and original-language detours must never be intercepted.
 if(location.pathname!=='/' || manual || current.hash || current.search) return;
 const preference=get();
 const browser=String(navigator.languages?.[0]||navigator.language||'').toLowerCase().split('-')[0];
 const language=langs.includes(preference)?preference:browser;
 if(language==='en'||language==='es')location.replace('/'+language+'/');
})();
