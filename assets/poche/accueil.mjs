import {safeProgress,PROGRESS_KEY} from './parcours.mjs';
let wanted;
const install=document.querySelector('[data-poche-install]');
const help=document.getElementById('poche-mode-emploi');
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function sync(){
 const resume=document.querySelector('[data-poche-reprendre]');
 try{
  const old=JSON.parse(localStorage.getItem(PROGRESS_KEY)||'null');
  const data=safeProgress(old?.url,location.origin,old?.label);
  if(data&&resume){resume.href=data.url;resume.querySelector('small').textContent=data.label;resume.hidden=false}
 }catch{}
 if(install&&standalone())install.hidden=true;
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();wanted=e});
window.addEventListener('appinstalled',()=>{wanted=null;if(install)install.hidden=true;if(help)help.hidden=true});
install?.addEventListener('click',async()=>{
 if(!wanted){help.hidden=!help.hidden;install.setAttribute('aria-expanded',String(!help.hidden));return}
 const event=wanted;wanted=null;
 try {await event.prompt();const choice=await event.userChoice;if(choice.outcome==='accepted'){install.hidden=true;help.hidden=true}}
 catch {help.hidden=false;install.setAttribute('aria-expanded','true')}
});
window.addEventListener('pageshow',sync);
window.addEventListener('storage',sync);
sync();
if('serviceWorker' in navigator)navigator.serviceWorker.register('/poche-sw.js',{scope:'/'}).catch(()=>{});
if(Object.hasOwn(document.documentElement.dataset,'pocheOuverture')){
 const done=()=>delete document.documentElement.dataset.pocheOuverture;
 const hero=document.querySelector('.hero img,.hero-image,img[fetchpriority="high"]');
 const ready=Promise.allSettled([hero?.decode?.(),document.fonts?.load?.('600 2rem "Cormorant Garamond"')]);
 Promise.race([ready,new Promise(resolve=>setTimeout(resolve,750))]).then(done);
 window.addEventListener('pageshow',e=>{if(e.persisted)done();});
}
