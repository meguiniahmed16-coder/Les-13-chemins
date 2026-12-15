(() => {
 const key='tda-site-language';
 const langs=['fr','en','es'];
 function get(){try{return localStorage.getItem(key)}catch{return null}}
 function set(value){try{localStorage.setItem(key,value)}catch{}}
 const current=new URL(location.href);
 const manual=current.searchParams.get('lang');
 if(langs.includes(manual)){
   set(manual);current.searchParams.delete('lang');history.replaceState(null,'',current);
 }
 document.addEventListener('click',event=>{
   const a=event.target.closest('.tda-language-rail a[data-language]');
   if(a && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) set(a.dataset.language);
 });
 // Apply automatic language only at the main entrance. Deep links, game,
 // purchases and original-language detours must never be intercepted.
 if(location.pathname!=='/' || manual || current.hash || current.search) return;
 const preference=get();
 const browser=String(navigator.languages?.[0]||navigator.language||'').toLowerCase().split('-')[0];
 const language=langs.includes(preference)?preference:browser;
 if(language==='en'||language==='es')location.replace('/'+language+'/');
})();
