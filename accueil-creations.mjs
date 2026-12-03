const SHOP='/l-odeur-du-bois.html';
const detailPages=new Map([
 ['9d49e9e3-3506-439f-a2c8-409e9cf35d9a','/boutique/bague-chene-vert-laiton'],
 ['74e03ca2-0548-48c1-bb16-bbb1ffad4d40','/boutique/bague-noyer-noir'],
 ['santal-rose','/boutique/santal-rose'],
 ['7cac210e-723f-4bae-a901-1106556a0143','/boutique/bague-chene-vert'],
 ['11408b3b-908d-41fd-87b3-a4e26ac47644','/boutique/chapelet-aux-roses-rouges'],
]);
const money=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const knownId=/^[\w-]{1,80}$/;
export function latestAvailable(pieces){
 if(!Array.isArray(pieces))return [];
 // The public catalog is already in newest-first order.
 return pieces.filter(p=>p?.state==='published'&&typeof p.id==='string'&&knownId.test(p.id)&&
  typeof p.title==='string'&&p.title.trim()&&Number.isSafeInteger(p.price)&&p.price>=0&&
  Array.isArray(p.variants)&&p.variants.some(v=>Number(v?.stock)>0)).slice(0,3);
}
export function productLink(id){return detailPages.get(id)||SHOP+'#piece-'+encodeURIComponent(id);}
export function productPhoto(src){
 if(typeof src!=='string')return '';
 if(/^\/media\/[\w.-]+\.(?:webp|jpe?g|png|avif)$/i.test(src))return '/api/creations'+src;
 if(/^\/assets\/atelier\/[\w.-]+\.(?:webp|jpe?g|png|avif)$/i.test(src))return src;
 return '';
}
function element(tag,className,text){
 const node=document.createElement(tag);if(className)node.className=className;
 if(text!==undefined)node.textContent=text;return node;
}
function card(p){
 const item=element('li','home-creation');
 const link=element('a','home-creation-link');link.href=productLink(p.id);
 const media=element('div','home-creation-media');
 const photo=p.photos?.[0], src=productPhoto(photo?.src);
 if(src){
  const img=element('img');img.src=src;img.alt=photo?.caption||p.title;img.width=400;img.height=320;img.loading='lazy';img.decoding='async';
  img.addEventListener('error',()=>{img.remove();media.classList.add('home-creation-no-photo');},{once:true});
  media.append(img);
 }else media.classList.add('home-creation-no-photo');
 const copy=element('div','home-creation-copy');
 const category=element('p','home-creation-kind',p.category||'Création artisanale');
 const title=element('h3','home-creation-name',p.title);
 const price=element('p','home-creation-price',p.price%100===0?money.format(p.price/100).replace(',00',''):money.format(p.price/100));
 copy.append(category,title,price);
 link.append(media,copy);item.append(link);
 return item;
}

async function refresh(list,status){
 try{
  const response=await fetch('/api/creations/catalog',{headers:{Accept:'application/json'},cache:'no-cache',signal:AbortSignal.timeout(8500)});
  if(!response.ok)throw Error('Catalogue indisponible');
  const {pieces}=await response.json();
  const products=latestAvailable(pieces);
  list.replaceChildren(...products.map(card));list.hidden=products.length===0;
  status.hidden=products.length>0;
  if(!products.length)status.textContent='Aucune pièce disponible pour le moment.';
 }catch{
  list.replaceChildren();list.hidden=true;
  status.hidden=false;status.textContent='Consultez la boutique pour voir les créations disponibles.';
 }
}
const list=typeof document==='undefined'?null:document.getElementById('home-latest-creations');
const status=list&&document.getElementById('home-creations-status');
if(list&&status){
 refresh(list,status);
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh(list,status);});
}
