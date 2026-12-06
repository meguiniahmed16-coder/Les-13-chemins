import {safeProgress,PROGRESS_KEY} from './parcours.mjs';
function remember(){
 const u=new URL(location.href);
 let title='';
 const picker=document.getElementById('stage');
 if(/^\/lecture(?:\.html)?\/?$/.test(u.pathname)&&picker instanceof HTMLSelectElement){
  const [n,p]=(picker.value||'1:1').split(':');
  u.searchParams.set('niveau',n);u.searchParams.set('plateau',p);
  title=document.querySelector('#reading h2')?.textContent||'';
 }
 const data=safeProgress(u.href,location.origin,title);
 if(data)try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(data))}catch{}
}
document.addEventListener('change',e=>{if(e.target instanceof HTMLSelectElement&&e.target.id==='stage')queueMicrotask(remember)});
window.addEventListener('pageshow',remember);
window.addEventListener('popstate',()=>queueMicrotask(remember));
window.addEventListener('hashchange',remember);
document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
remember();
