import {gamesToTrack,PACK,OFFLINE} from './assets/poche/parcours.mjs';
const selected=[[1,1],[9,1],[12,1]];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mark='<img src="/assets/poche/portail-192.png" width="48" height="48" alt="">';
const style=`*{box-sizing:border-box}html{background:#f6eedc;color:#203b33}body{margin:0;font:1rem/1.55 system-ui,sans-serif}main{max-width:780px;padding:22px max(16px,4vw) 55px;margin:auto}header{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:.88rem}header img{display:block}h1{font:500 clamp(38px,7vw,65px)/1.05 Georgia,serif;letter-spacing:-.04em;margin:19px 0 9px}h2{font:500 clamp(24px,4.7vw,35px)/1.12 Georgia,serif;margin:8px 0}p{margin:8px 0}a{color:inherit;text-underline-offset:.18em}header a{padding:8px 0}.ajout{background:#e5eadc;padding:15px 17px;border-radius:10px;margin:20px 0}.choix{display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap}.bouton,button{display:inline-flex;align-items:center;min-height:44px;padding:7px 13px;margin:5px 0;background:#203b33;color:#fff4db;border:1px solid #203b33;border-radius:6px;text-decoration:none;font:600 14px/1.25 system-ui;cursor:pointer}button:disabled{opacity:.62;cursor:default}.secondaire{background:transparent;color:#203b33}.sommaire{margin:18px 0 25px;padding:0;list-style:none}li{margin:6px 0}article{padding:21px clamp(17px,4vw,36px);background:#fffaf0;border:1px solid #dac495;border-radius:11px;margin:14px 0 23px;scroll-margin-top:12px}.repere{font-size:.77rem;letter-spacing:.09em;text-transform:uppercase;color:#5c593e}.citation{font:1.13rem/1.6 Georgia,serif;color:#28392e;margin:13px 0 0}.citation p{margin:0 0 .85rem}.pied{font-size:.86rem;color:#485448}[hidden]{display:none!important}:focus-visible{outline:3px solid #96703b;outline-offset:3px}`;
function page(title,body,script=''){
 return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><meta name="theme-color" content="#203b33"><title>${title} · La tectonique des âmes</title><link rel="icon" href="/favicon-tectonique.png"><link rel="manifest" href="/treize-chemins.webmanifest"><style>${style}</style></head><body><main><header>${mark}<a href="/?appli=1">Retour au site</a></header>${body}</main>${script}</body></html>\n`;
}
const saveScript=`<script>
(()=>{const URL_PACK='${PACK}',KEY='tda-lectures-poche-v1',status=document.querySelector('[data-statut]'),save=document.querySelector('[data-emporter]'),remove=document.querySelector('[data-retirer]');
if(!('serviceWorker' in navigator)||!('caches' in window)){status.textContent='Ce navigateur ne permet pas de garder ces textes hors connexion.';return}
save.hidden=false;
async function sync(){
 let stored=false;
 try{stored=Boolean(await caches.match(URL_PACK,{cacheName:KEY}))}catch{}
 save.disabled=stored||!navigator.onLine;
 remove.hidden=!stored;
 status.textContent=stored?'Les trois extraits sont gardés sur cet appareil.':navigator.onLine?'À garder avant de partir, avec une connexion.':'Ces extraits ne sont pas encore enregistrés sur cet appareil.';
}
save.addEventListener('click',async()=>{
 save.disabled=true;status.textContent='Enregistrement des extraits…';
 try{
  await navigator.serviceWorker.register('/poche-sw.js',{scope:'/'});
  const timer=new Promise((_,no)=>setTimeout(()=>no(Error('worker')),6500));
  await Promise.race([navigator.serviceWorker.ready,timer]);
  const response=await fetch(URL_PACK,{cache:'no-store',credentials:'omit'});
  if(!response.ok||new URL(response.url).origin!==location.origin||!response.headers.get('content-type')?.includes('text/html'))throw Error('lecture');
  const sample=await response.clone().text();
  if(!sample.includes('data-lecture-de-poche'))throw Error('pack');
  await (await caches.open(KEY)).put(URL_PACK,response);
  await sync();
 }catch{await sync();status.textContent='Les textes n’ont pas pu être enregistrés. Réessaie avec une connexion.'}
});
remove.addEventListener('click',async()=>{
 try{await (await caches.open(KEY)).delete(URL_PACK);await sync();status.textContent='Les textes ont été retirés de cet appareil.'}catch{status.textContent='Impossible de retirer les textes.'}
});
window.addEventListener('online',sync);window.addEventListener('offline',sync);sync();
})();
</script>`;
export function pochePages(arrivalData){
 const data=arrivalData.flatMap(s=>(s.plateaux||[s]).map(p=>({...p.passage,plateau:p.plateau||1})));
 const readings=selected.map(([n,p])=>{
  const d=data.find(x=>x.level===n&&x.plateau===p);
  if(!d?.quote||!d.scene||!d.title)throw Error('Extrait public manquant : '+n+':'+p);
  return {...d,id:'passage-'+n+'-'+p};
 });
 const contents=readings.map(d=>`<li><a href="#${d.id}">${escape(d.scene)}</a></li>`).join('');
 const articles=readings.map(d=>`<article id="${d.id}"><p class="repere">Chapitre ${escape(Number(d.chapter))} · ${escape(d.title)}</p><h2>${escape(d.scene)}</h2><blockquote class="citation">${d.quote.trim().split(/\n\s*\n/).map(x=>`<p>${escape(x).replace(/\n/g,'<br>')}</p>`).join('')}</blockquote><p class="pied">Ahmed Marie · ${escape(d.pageLabel)}</p></article>`).join('');
 const pack=page('Lectures de poche',`<p class="repere">Les Treize Chemins · Le livre des passages</p><h1>Lectures de poche</h1><p data-lecture-de-poche>Trois extraits publics de <em>La tectonique des âmes</em>, à lire même sans réseau une fois enregistrés.</p><section class="ajout" aria-label="Lecture sans connexion"><p data-statut role="status">L’enregistrement hors connexion nécessite JavaScript.</p><div class="choix"><button type="button" data-emporter hidden>Garder les 3 extraits sur cet appareil</button><button type="button" class="secondaire" data-retirer hidden>Retirer du stockage</button></div></section><nav aria-label="Les trois extraits"><ul class="sommaire">${contents}</ul></nav>${articles}`,saveScript);
 const shell=page('Sans connexion',`<p class="repere">Les Treize Chemins</p><h1>Une halte sans réseau</h1><p>Le jeu, le Salon et la boutique restent accessibles avec une connexion.</p><p data-verifier>Si tu as enregistré les extraits avant de partir, tu peux les retrouver ici.</p><div class="choix"><a class="bouton" data-pack href="${PACK}">Ouvrir les textes enregistrés</a><a class="bouton secondaire" href="/?appli=1">Réessayer la connexion</a></div>`,`<script>(async()=>{try{if(!await caches.match('${PACK}',{cacheName:'tda-lectures-poche-v1'})){document.querySelector('[data-pack]').hidden=true;document.querySelector('[data-verifier]').textContent='Aucun extrait n’a été enregistré sur cet appareil. Tu pourras en garder trois depuis l’accueil, une fois reconnecté.'}}catch{document.querySelector('[data-pack]').hidden=true}})()</script>`);
 return new Map([[PACK.slice(1),pack],[OFFLINE.slice(1),shell]]);
}
const svg='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10v18l-5-3-5 3Z"/></svg>';
const phone='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg>';
const startup='<div class="poche-ouverture" aria-hidden="true"><img src="/assets/poche/portail-512.png" alt="" width="160" height="160" decoding="async" loading="lazy"><p class="poche-ouverture-titre">La tectonique des âmes</p><p class="poche-ouverture-sous-titre">Les Treize Chemins</p><i class="poche-ouverture-trait"></i></div>';
const startupFlag='<script>if(new URLSearchParams(location.search).get("appli")==="1"&&(matchMedia("(display-mode: standalone)").matches||navigator.standalone===true)){document.documentElement.dataset.pocheOuverture="";setTimeout(()=>delete document.documentElement.dataset.pocheOuverture,1100)}</script>';
export function injectPoche(html,name){
 if(name==='index.html'){
  const tools=`<section class="home-poche" id="chemin-a-emporter" aria-label="Le chemin à emporter"><p class="home-poche-kicker"><span aria-hidden="true">✦</span> Le chemin à emporter</p><div class="home-poche-tools"><a href="/lecture.html" data-poche-reprendre hidden>${svg}<span>Reprendre mon chemin<small></small></span></a><a href="${PACK}">${svg} Lectures hors connexion</a><button type="button" data-poche-install aria-controls="poche-mode-emploi" aria-expanded="false">${phone} Installer le site</button></div><p class="home-poche-mode" id="poche-mode-emploi" hidden><b>Sur Android :</b> ouvre cette page dans Chrome, puis ⋮ et « Ajouter à l’écran d’accueil » ou « Installer ». <b>Sur iPhone :</b> ouvre-la dans Safari, touche Partager puis « Sur l’écran d’accueil ».</p></section>`;
  if(!html.includes('<p class="hero-caption">'))throw Error('Emplacement accueil introuvable');
  return html.replace('<p class="hero-caption">',tools+'<p class="hero-caption">').replace(/<body\b[^>]*>/i,tag=>tag+startup)
    .replace('</head>','<link rel="manifest" href="/treize-chemins.webmanifest"><link rel="apple-touch-icon" href="/assets/poche/portail-masquable-512.png"><meta name="theme-color" content="#203b33"><link rel="stylesheet" href="/assets/poche/accueil.css?v=2"><script type="module" src="/assets/poche/accueil.mjs?v=2"></script>'+startupFlag+'</head>');
 }
 if(name==='lecture.html'||name==='jeu.html'||gamesToTrack.includes('/'+name.replace(/\.html$/,''))){
  return html.replace('</body>','<script type="module" src="/assets/poche/reprendre.mjs"></script></body>');
 }
 return html;
}
