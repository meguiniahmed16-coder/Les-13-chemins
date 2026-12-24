import {isGifted,displayGift,giftStamp,giftStatusNote} from '../../bois/lib/don.mjs';
import {noteFor,workshop,caption} from '../../bois/lib/notes-atelier.mjs';
import {productImagePath,productSocial} from '../../bois/lib/product-social.mjs';
import {publicPiecePath,pieceHref} from '../../bois/lib/piece-href.mjs';
const canonical = '/l-odeur-du-bois/';
const pouchId = '2663c360-2b0a-472e-9e7c-c0b73e708212';
const upstream = 'https://odeur-du-bois.meguiniahmed16.workers.dev/catalog';
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const marker = /<!-- BOIS_CATALOGUE_DEBUT -->[\s\S]*?<!-- BOIS_CATALOGUE_FIN -->/;
// The public catalogue already subtracts active reservations from remaining stock.
function availability(piece) {
 if(isGifted(piece))return 'OutOfStock';
 const variants=piece?.variants;
 if(!Array.isArray(variants)||!variants.length||!variants.every(v=>Number.isSafeInteger(v?.stock)&&v.stock>=0))return '';
 return variants.some(v=>v.stock>0)?'InStock':'OutOfStock';
}
function productData(piece,card,description) {
 const stock=availability(piece);
 if(isGifted(piece))return '';
 if(!card.href?.startsWith(canonical)||!card.title||!card.imageUrl||!stock||!Number.isSafeInteger(piece?.price)||piece.price<=0)return '';
 const product={'@context':'https://schema.org','@type':'Product',name:card.title,
  description:[piece.description?.trim()||description,noteFor(piece)].filter(Boolean).join(' '),...(piece.material?{material:piece.material}:{}),url:card.url,image:piece.photos.map(productImagePath).filter(Boolean).map(src=>'https://tectonique-des-ames.com'+src),sku:piece.id,
  brand:{'@type':'Brand',name:'L’odeur du bois'},offers:{'@type':'Offer',url:card.url,
   price:(piece.price/100).toFixed(2),priceCurrency:'EUR',availability:'https://schema.org/'+stock}};
 return '<script type="application/ld+json">'+JSON.stringify(product).replace(/[<>&]/gu,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))+'</script>';
}
export function renderCards(pieces,{snapshot=false,focus=false}={}) {
  return pieces.filter(p=>p && /^(?:santal-rose|[a-f0-9-]{36})$/.test(p.id) && typeof p.title==='string' && Number.isSafeInteger(p.price) && p.price>=0).map((original,index)=>{
    const given=isGifted(original),p=displayGift(original);
    const photo=p.photos?.[0], src=productImagePath(photo), href=focus?'':publicPiecePath(p);
    const label=p.variants?.length===1 && p.variants[0]?.label !== 'Pièce unique' ? p.variants[0]?.label : '';
    const alt=p.id==='santal-rose' && photo?.src==='/assets/atelier/bague-sur-letabli.webp' ? 'Bague en santal rose posée sur un bloc de bois, au milieu des copeaux.' : (photo?.caption||p.title);
    const description=String(p.description||'').trim().split(/\n\s*\n/).filter(Boolean).map(block=>'<p class="description">'+esc(block)+'</p>').join('');
    const price=money.format(p.price/100).replace(/,00(?=\s+€)/,'');
    const stock=focus&&availability(p);
    const stockText=stock==='InStock'?'Disponible':stock==='OutOfStock'?(p.variants.some(v=>v.reserved)?'Pièce réservée pour un paiement en cours.':'Épuisé'):'';
    const img=src?`<img class="piece-photo" src="${esc(src)}" alt="${esc(alt)}" width="640" height="640"${index===0?' fetchpriority="high"':' loading="lazy"'} decoding="async">`:'';
    return `<article class="piece bois-vitrine" aria-labelledby="titre-${p.id}" data-vitrine-piece="${p.id}">
      ${img?`<div class="gallery"><figure${given?' class="bois-gift-photo"':''}>${href?`<a href="${esc(href)}" aria-label="Voir la fiche : ${esc(p.title)}">${img}</a>`:img}${given?giftStamp:''}</figure></div>`:''}
      <div class="piece-copy"><p class="kind">${esc(p.category||'Création artisanale')}${label?' · '+esc(label):''}</p>
      <h2 id="titre-${p.id}">${href?`<a href="${esc(href)}">${esc(p.title)}</a>`:esc(p.title)}</h2>
      ${description}${focus&&noteFor(p)?'<p class="description">'+esc(noteFor(p))+'</p>':''}${p.material?`<dl class="details"><div><dt>Matière</dt><dd>${esc(p.material)}</dd></div></dl>`:''}
      <p class="prix" id="commander-${p.id}">${price}${snapshot?' <small>· dernier prix affiché</small>':''}</p>${given?'<button type="button" class="action" disabled>Donné · indisponible</button>':''}
      ${focus?'<div class="am-note"><img loading="lazy" src="'+workshop+'" alt="'+caption+'"><a class="am-action" href="/films/bagues-couture-et-manuscrit/">Voir le travail à l’atelier</a><a class="am-action" href="/conditions-de-vente/">Livraison et retours</a></div>':''}${!given&&stockText?`<p class="piece-stock">${stockText}</p>`:''}
      ${href?`<p><a class="contact-piece" aria-label="Voir la fiche : ${esc(p.title)}" href="${esc(href)}">Voir la fiche de la pièce</a></p>`:''}</div>
    </article>`;
  }).join('\n');
}
// Update the source HTML: share crawlers do not run the catalogue script.
export function withProductSocial(html,product,focused=false,includeProductData=false){
  const given=isGifted(product);
  if(given)product=displayGift(product);
  const card=productSocial(product);
  if(product && card.href.includes('?')){
    card.href=publicPiecePath(product);
    card.url='https://tectonique-des-ames.com'+card.href;
  }
  
  const size=product?.variants?.length===1 && /^taille\s+\d+/i.test(product.variants[0].label)?product.variants[0].label:'';
  const details=[card.title,product?.material,card.description].join(' ');
  const rose=/bague/i.test(details)&&/santal rose/i.test(details)&&/laiton/i.test(details);
  const title=given?card.title+' · Donné | L’Odeur du Bois':rose?"Bague en bois de santal rose & laiton faite main | L'Odeur du Bois":card.title?card.title+" | L'Odeur du Bois":'Fiche non disponible · L’odeur du bois';
  const description=given?giftStatusNote:rose ? ['Bague artisanale en santal rose et laiton, façonnée à la main.',size?size+'.':''].join(' ').trim() : card.description||(product?'Création artisanale d’Ahmed Marie, L’odeur du bois.':'Cette fiche n’est pas disponible pour le moment.');
  const fields={
    'og:type':'product','og:locale':'fr_FR','og:site_name':'L’odeur du bois · La tectonique des âmes',
    'og:title':title,'og:description':description,'og:url':card.url,
    'og:image':card.imageUrl,'og:image:secure_url':card.imageUrl,'og:image:alt':card.alt,
  };
  if(card.imageUrl)fields['og:image:type']=card.image.endsWith('.webp')?'image/webp':card.image.endsWith('.png')?'image/png':'image/jpeg';
  const tw={'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,
    'twitter:image':card.imageUrl,'twitter:image:alt':card.alt};
  const tags=(key,values)=>Object.entries(values).filter(([,v])=>v).map(([k,v])=>`<meta ${key}="${esc(k)}" content="${esc(v)}">`).join('');
  return html.replace(/<head(?:\s[^>]*)?>[\s\S]*?<\/head>/i,head=>{
    // Dedicated pages have their own Product JSON-LD; do not remove it.
    const productHead=focused?head.replace(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@type":"ItemList"[\s\S]*?<\/script>/i,''):head;
    const rest=productHead.replace(/<link\b[^>]*hreflang=[^>]+>/gi,'').replace(/<title[^>]*>[\s\S]*?<\/title>|<meta\s+(?:property|name)="(?:og:[^"]+|twitter:[^"]+|description)"[^>]*>|<link\s+rel="canonical"[^>]*>/gi,'');
    const canonical=card.url?`<link rel="canonical" href="${esc(card.url)}">`:'<meta name="robots" content="noindex">';
    return rest.replace(/<\/head>/i,()=>`<title>${esc(title)}</title><meta name="description" content="${esc(description)}">${canonical}${tags('property',fields)}${tags('name',tw)}${includeProductData?productData(product,card,description):''}</head>`);
  });
}

export async function buildResponse(request, context, fetchCatalog=fetch) {
  const url = new URL(request.url);
  // Restore the pouch address previously shared with only ?piece=… .
  // Leave salon entry, order returns and any unknown functional params alone.
  const legacyPouch=['GET','HEAD'].includes(request.method)&&
    url.searchParams.getAll('piece').length===1&&url.searchParams.get('piece')===pouchId&&
    [...url.searchParams.keys()].every(key=>key==='piece'||/^utm_[a-z0-9_]+$/.test(key)||key==='fbclid'||key==='gclid');
  const crown='c7c5f57c-39ac-4f8e-97b7-6576266238c4';
  const match=url.pathname.replace(/^\/l-odeur-du-bois\/pochette-bijoux-cousue-main\/?$/,canonical+'pochette-'+pouchId+'/').replace(/^\/l-odeur-du-bois\/bague-santal-rose-laiton\/?$/,canonical+'couronne-'+crown+'/').match(/^\/l-odeur-du-bois\/[a-z0-9-]+-([a-f0-9-]{36})\/?$/);
  const query=url.searchParams;
  const legacy=legacyPouch||query.get('vue')==='piece'&&!query.has('depuis')&&!query.has('commande')&&pieceHref(query.get('piece'));
  if(!match&&legacy){
    const id=query.get('piece');
    let destination=pieceHref(id);
    if(destination.includes('?')){
      try{
        const data=await fetchCatalog(upstream,{signal:AbortSignal.timeout(3000)}).then(r=>r.json());
        const item=data.pieces.find(p=>p.id===id);
        if(!item)return new Response('Pièce introuvable',{status:404});
        destination=publicPiecePath(item);
      }catch{return new Response('Catalogue indisponible',{status:503});}
    }
    query.delete('vue');query.delete('piece');
    url.pathname=destination;
    return Response.redirect(url,301);
  }
  if(!match&&url.pathname!==canonical){
    url.pathname=canonical;

    return Response.redirect(url,301);
  }
  if(request.method!=='GET') return;
  const response=await context.next();
  if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))return response;
  const html=await response.text();
  const headers=new Headers(response.headers);
  for(const name of ['content-length','content-encoding','etag','last-modified'])headers.delete(name);
  headers.set('cache-control','no-store');
  const requested=match?.[1]||url.searchParams.get('piece') || '';
  const focus=!!match||(url.searchParams.get('vue')==='piece'||url.searchParams.get('depuis')==='salon') && /^(?:santal-rose|[a-f0-9-]{36})$/.test(requested);
  let page=html;
  try {
    const data=await fetchCatalog(upstream,{signal:AbortSignal.timeout(1800),redirect:'error'}).then(r=>{if(!r.ok)throw Error('catalogue');return r.json();});
    if(!Array.isArray(data.pieces))throw Error('format');
    const pieces=focus ? data.pieces.filter(p=>p?.id===requested):data.pieces;
    if(match){
      if(!pieces.length)return new Response('Pièce introuvable',{status:404});
      const path=publicPiecePath(pieces[0]);
      if(url.pathname!==path){url.pathname=path;return Response.redirect(url,301);}
    }
    const cards=renderCards(pieces,{focus});
    page=html.replace(marker,()=>cards||`<p>${focus?'Cette pièce ne figure plus au catalogue.':'De nouvelles créations seront présentées ici.'}</p>`);
    if(focus)page=withProductSocial(page,pieces[0],true,!!match||url.searchParams.get('vue')==='piece'&&!url.searchParams.has('commande')&&url.searchParams.get('depuis')!=='salon');
    if(match)page=page.replace('id="bois-collection"','id="bois-collection" data-product-id="'+requested+'"')
      .replace(/<h1>.*?<\/h1>/,()=>'<h1>'+esc(pieces[0].title)+'</h1>');
    headers.set('x-bois-catalogue','live');
  }catch{
    if(match)return new Response('Catalogue indisponible',{status:503});
    headers.set('x-bois-catalogue','vitrine');
    if(focus)page=withProductSocial(html.replace(marker,()=>'<p><a href="/l-odeur-du-bois.html">Revenir aux créations</a></p>'),undefined,true);
  }
  return new Response(page,{status:response.status,headers});
}
export default (request,context)=>buildResponse(request,context);
