import {creationImages} from './creation-images.mjs';
const SHOP='/l-odeur-du-bois.html';
const detailPages=new Map([
 ['9d49e9e3-3506-439f-a2c8-409e9cf35d9a','/boutique/bague-chene-vert-laiton'],
 ['74e03ca2-0548-48c1-bb16-bbb1ffad4d40','/boutique/bague-noyer-noir'],
 ['santal-rose','/boutique/santal-rose'],
 ['7cac210e-723f-4bae-a901-1106556a0143','/boutique/bague-chene-vert'],
 ['11408b3b-908d-41fd-87b3-a4e26ac47644','/boutique/chapelet-aux-roses-rouges'],
]);
// Cadres de l’objet mesurés sur la première photo réelle de chaque pièce.
const photoBounds = new Map(Object.entries({
 "/media/4acce3e2-b074-4a98-bbee-0dd58272549d.webp": [
  0.15,
  0.5,
  0.59,
  0.9
 ],
 "/media/6c9ec8a5-486e-4e5e-8351-57aa1985421e.webp": [
  0.39,
  0.57,
  0.65,
  0.71
 ],
 "/media/314ec18f-2869-4aea-93c8-088f10771028.webp": [
  0.18,
  0.13,
  0.56,
  0.34
 ],
 "/assets/atelier/bague-sur-letabli.webp": [
  0.31,
  0.4,
  0.61,
  0.58
 ],
 "/media/ec03ae72-e8d5-497f-8faa-f7c8dbf67285.webp": [
  0.32,
  0.37,
  0.67,
  0.63
 ],
 "/media/d8a4a29c-637e-4b0a-9ce8-4be1e98f12dd.webp": [
  0.25,
  0.25,
  0.81,
  0.82
 ]
}));

export function cropCreation(w,h,fw,fh,b){
 if(!b||![w,h,fw,fh].every(v=>Number.isFinite(v)&&v>0))return null;
 const [l,t,r,d]=b;
 if(![l,t,r,d].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||r<=l||d<=t)return null;
 const cx=(l+r)*w/2,cy=(t+d)*h/2;
 const fill=Math.max(fw/w,fh/h);
 const withAir=Math.min(fw/((r-l)*w*1.25),fh/((d-t)*h*1.25));
 if(withAir<fill)return null;
 const zoom=Math.min(withAir,fill*1.9);
 const width=w*zoom,height=h*zoom;
 const left=Math.round(Math.max(fw-width,Math.min(0,fw/2-cx*zoom))*10)/10;
 const top=Math.round(Math.max(fh-height,Math.min(0,fh/2-cy*zoom))*10)/10;
 if(l*w*zoom+left<-1||t*h*zoom+top<-1||r*w*zoom+left>fw+1||d*h*zoom+top>fh+1)return null;
 return {width,height,left,top};
}
const knownMedia=new WeakMap();
function updateCrop(media){
 const state=knownMedia.get(media); if(!state)return;
 const {img,bounds}=state;
 const crop=cropCreation(img.naturalWidth,img.naturalHeight,media.clientWidth,media.clientHeight,bounds);
 media.classList.toggle('is-cropped',!!crop);
 for(const key of ['width','height','left','top'])img.style[key]=crop?crop[key]+'px':'';
}
const resize=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const entry of entries)updateCrop(entry.target)}):null;
function clearCrops(list){for(const media of list.querySelectorAll('.home-creation-media'))resize?.unobserve(media);}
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
  const img=element('img'), variant=creationImages(src);
  if(variant){img.sizes='(max-width: 420px) 118vw, (max-width: 700px) 68vw, 430px';img.srcset=variant.srcset;}
  img.src=variant?.src||src;img.alt=photo?.caption||p.title;img.width=400;img.height=320;img.loading='lazy';img.decoding='async';
  img.addEventListener('error',()=>{img.remove();media.classList.add('home-creation-no-photo');},{once:true});
  media.append(img);
  const bounds=photoBounds.get(photo.src);
  if(bounds){
   knownMedia.set(media,{img,bounds});
   img.addEventListener('load',()=>updateCrop(media),{once:true});
   img.addEventListener('error',()=>resize?.unobserve(media),{once:true});
   resize?.observe(media);
  }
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
  clearCrops(list);list.replaceChildren(...products.map(card));list.hidden=products.length===0;
  status.hidden=products.length>0;
  if(!products.length)status.textContent='Aucune pièce disponible pour le moment.';
 }catch{
  clearCrops(list);list.replaceChildren();list.hidden=true;
  status.hidden=false;status.textContent='Consultez la boutique pour voir les créations disponibles.';
 }
}
const list=typeof document==='undefined'?null:document.getElementById('home-latest-creations');
const status=list&&document.getElementById('home-creations-status');
if(list&&status){
 refresh(list,status);
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh(list,status);});
}
