// Ne répond qu’aux navigations publiques explicitement prévues. Aucun cache pour le Salon, le compte ou la boutique.
const SHELL_CACHE='tda-poche-accueil-v2';
const PACK_CACHE='tda-lectures-poche-v1';
const OFFLINE='/hors-connexion.html';
const PACK='/extraits-a-emporter.html';
const CORE=[OFFLINE,'/assets/poche/portail-lisiere-192.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(SHELL_CACHE);
 await cache.addAll(CORE.map(url=>new Request(url,{cache:'reload',credentials:'omit'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('tda-poche-accueil-')&&k!==SHELL_CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin)return;
 const path=u.pathname.replace(/\.html$/,'');
 if(r.mode==='navigate'&&(path==='/'||path==='/index'||path==='/extraits-a-emporter'||path==='/hors-connexion')){
  e.respondWith(fetch(r,{cache:'no-store'}).catch(async()=>{
   if(path==='/extraits-a-emporter'){
    const saved=await caches.open(PACK_CACHE).then(c=>c.match(PACK));
    if(saved)return saved;
   }
   return (await caches.open(SHELL_CACHE)).match(OFFLINE);
  }));
 }else if(CORE.includes(u.pathname)&&u.pathname.endsWith('.png')){
  e.respondWith(fetch(r,{cache:'no-store'}).catch(async()=>(await caches.open(SHELL_CACHE)).match(u.pathname)));
 }
});
