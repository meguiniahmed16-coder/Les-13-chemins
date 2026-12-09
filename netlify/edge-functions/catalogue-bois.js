import {productImagePath,productSocial} from '../../bois/lib/product-social.mjs';
import {pieceHref} from '../../bois/lib/piece-href.mjs';
const canonical = '/l-odeur-du-bois.html';
const upstream = 'https://odeur-du-bois.meguiniahmed16.workers.dev/catalog';
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const marker = /<!-- BOIS_CATALOGUE_DEBUT -->[\s\S]*?<!-- BOIS_CATALOGUE_FIN -->/;
export function renderCards(pieces,{snapshot=false,focus=false}={}) {
  return pieces.filter(p=>p && /^(?:santal-rose|[a-f0-9-]{36})$/.test(p.id) && typeof p.title==='string' && Number.isSafeInteger(p.price) && p.price>=0).map((p,index)=>{
    const photo=p.photos?.[0], src=productImagePath(photo), href=focus?'':pieceHref(p.id);
    const label=p.variants?.length===1 && p.variants[0]?.label !== 'Pièce unique' ? p.variants[0]?.label : '';
    const alt=p.id==='santal-rose' && photo?.src==='/assets/atelier/bague-sur-letabli.webp' ? 'Bague en santal rose posée sur un bloc de bois, au milieu des copeaux.' : (photo?.caption||p.title);
    const description=String(p.description||'').trim().split(/\n\s*\n/).filter(Boolean).map(block=>'<p class="description">'+esc(block)+'</p>').join('');
    const price=money.format(p.price/100).replace(/,00(?=\s+€)/,'');
    const img=src?`<img class="piece-photo" src="${esc(src)}" alt="${esc(alt)}" width="640" height="640"${index===0?' fetchpriority="high"':' loading="lazy"'} decoding="async">`:'';
    return `<article class="piece bois-vitrine" aria-labelledby="titre-${p.id}" data-vitrine-piece="${p.id}">
      ${img?`<div class="gallery"><figure>${href?`<a href="${esc(href)}" aria-label="Voir la fiche : ${esc(p.title)}">${img}</a>`:img}</figure></div>`:''}
      <div class="piece-copy"><p class="kind">${esc(p.category||'Création artisanale')}${label?' · '+esc(label):''}</p>
      <h2 id="titre-${p.id}">${href?`<a href="${esc(href)}">${esc(p.title)}</a>`:esc(p.title)}</h2>
      ${description}${p.material?`<dl class="details"><div><dt>Matière</dt><dd>${esc(p.material)}</dd></div></dl>`:''}
      <p class="prix" id="commander-${p.id}">${price}${snapshot?' <small>· dernier prix affiché</small>':''}</p>
      ${href?`<p><a class="contact-piece" href="${esc(href)}">Voir la fiche de la pièce</a></p>`:''}</div>
    </article>`;
  }).join('\n');
}
// Update the source HTML: share crawlers do not run the catalogue script.
export function withProductSocial(html,product,focused=false){
  const card=productSocial(product);
  const title=card.title||'Fiche non disponible · L’odeur du bois';
  const description=card.description||(product?'Création artisanale d’Ahmed Marie, L’odeur du bois.':'Cette fiche n’est pas disponible pour le moment.');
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
    const rest=productHead.replace(/<title[^>]*>[\s\S]*?<\/title>|<meta\s+(?:property|name)="(?:og:[^"]+|twitter:[^"]+|description)"[^>]*>|<link\s+rel="canonical"[^>]*>/gi,'');
    const canonical=card.url?`<link rel="canonical" href="${esc(card.url)}">`:'<meta name="robots" content="noindex">';
    return rest.replace(/<\/head>/i,()=>`<title>${esc(title)}</title><meta name="description" content="${esc(description)}">${canonical}${tags('property',fields)}${tags('name',tw)}</head>`);
  });
}

export async function buildResponse(request, context, fetchCatalog=fetch) {
  const url = new URL(request.url);
  const dedicated=url.pathname.startsWith('/boutique/');
  if(url.pathname!==canonical&&!dedicated){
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
  const requested=url.searchParams.get('piece') || '';
  const focus=(url.searchParams.get('vue')==='piece'||url.searchParams.get('depuis')==='salon') && /^(?:santal-rose|[a-f0-9-]{36})$/.test(requested);
  let page=html;
  try {
    const data=await fetchCatalog(upstream,{signal:AbortSignal.timeout(1800),redirect:'error'}).then(r=>{if(!r.ok)throw Error('catalogue');return r.json();});
    if(!Array.isArray(data.pieces))throw Error('format');
    if(dedicated){
      const product=data.pieces.find(p=>pieceHref(p.id)===url.pathname.replace(/\/$/,''));
      if(product)page=withProductSocial(page,product);
      return new Response(page,{status:response.status,headers});
    }
    const pieces=focus ? data.pieces.filter(p=>p?.id===requested):data.pieces;
    const cards=renderCards(pieces,{focus});
    page=html.replace(marker,()=>cards||`<p>${focus?'Cette pièce ne figure plus au catalogue.':'De nouvelles créations seront présentées ici.'}</p>`);
    if(focus)page=withProductSocial(page,pieces[0],true);
    headers.set('x-bois-catalogue','live');
  }catch{
    headers.set('x-bois-catalogue','vitrine');
    if(focus)page=withProductSocial(html.replace(marker,()=>'<p><a href="/l-odeur-du-bois.html">Revenir aux créations</a></p>'),undefined,true);
  }
  return new Response(page,{status:response.status,headers});
}
export default (request,context)=>buildResponse(request,context);
