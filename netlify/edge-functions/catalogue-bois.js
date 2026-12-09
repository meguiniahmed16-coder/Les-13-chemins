const canonical = '/l-odeur-du-bois.html';
const upstream = 'https://odeur-du-bois.meguiniahmed16.workers.dev/catalog';
const known = {
  'santal-rose':'/boutique/santal-rose',
  '9d49e9e3-3506-439f-a2c8-409e9cf35d9a':'/boutique/bague-chene-vert-laiton',
  '74e03ca2-0548-48c1-bb16-bbb1ffad4d40':'/boutique/bague-noyer-noir',
  '7cac210e-723f-4bae-a901-1106556a0143':'/boutique/bague-chene-vert',
  '11408b3b-908d-41fd-87b3-a4e26ac47644':'/boutique/chapelet-aux-roses-rouges',
};
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const marker = /<!-- BOIS_CATALOGUE_DEBUT -->[\s\S]*?<!-- BOIS_CATALOGUE_FIN -->/;
function imagePath(photo) {
  const src=photo?.src;
  if(typeof src!=='string') return '';
  if(/^\/media\/[a-f0-9-]+\.webp$/i.test(src)) return '/api/creations'+src;
  return /^\/assets\/atelier\/[\w.-]+\.(?:webp|jpe?g|png)$/i.test(src) ? src : '';
}
export function renderCards(pieces,{snapshot=false}={}) {
  return pieces.filter(p=>p && /^(?:santal-rose|[a-f0-9-]{36})$/.test(p.id) && typeof p.title==='string' && Number.isSafeInteger(p.price) && p.price>=0).map((p,index)=>{
    const photo=p.photos?.[0], src=imagePath(photo), href=known[p.id];
    const label=p.variants?.length===1 && p.variants[0]?.label !== 'Pièce unique' ? p.variants[0]?.label : '';
    const alt=p.id==='santal-rose' && photo?.src==='/assets/atelier/bague-sur-letabli.webp' ? 'Bague en santal rose posée sur un bloc de bois, au milieu des copeaux.' : (photo?.caption||p.title);
    const description=String(p.description||'').trim().split(/\n\s*\n/).filter(Boolean).map(block=>'<p class="description">'+esc(block)+'</p>').join('');
    const price=money.format(p.price/100).replace(/,00(?=\s+€)/,'');
    return `<article class="piece bois-vitrine" aria-labelledby="titre-${p.id}" data-vitrine-piece="${p.id}">
      ${src?`<div class="gallery"><figure><img class="piece-photo" src="${esc(src)}" alt="${esc(alt)}" width="640" height="640"${index===0?' fetchpriority="high"':' loading="lazy"'} decoding="async"></figure></div>`:''}
      <div class="piece-copy"><p class="kind">${esc(p.category||'Création artisanale')}${label?' · '+esc(label):''}</p>
      <h2 id="titre-${p.id}">${href?`<a href="${href}">${esc(p.title)}</a>`:esc(p.title)}</h2>
      ${description}${p.material?`<dl class="details"><div><dt>Matière</dt><dd>${esc(p.material)}</dd></div></dl>`:''}
      <p class="prix" id="commander-${p.id}">${price}${snapshot?' <small>· dernier prix affiché</small>':''}</p>
      ${href?`<p><a class="contact-piece" href="${href}">Voir la fiche de la pièce</a></p>`:''}</div>
    </article>`;
  }).join('\n');
}
export async function buildResponse(request, context, fetchCatalog=fetch) {
  const url = new URL(request.url);
  if(url.pathname!==canonical){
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
    const pieces=focus ? data.pieces.filter(p=>p?.id===requested):data.pieces;
    const cards=renderCards(pieces);
    page=html.replace(marker,()=>cards||`<p>${focus?'Cette pièce ne figure plus au catalogue.':'De nouvelles créations seront présentées ici.'}</p>`);
    headers.set('x-bois-catalogue','live');
  }catch{
    headers.set('x-bois-catalogue','vitrine');
    if(focus)page=html.replace(marker,()=>'<p><a href="/l-odeur-du-bois.html">Revenir aux créations</a></p>');
  }
  return new Response(page,{status:response.status,headers});
}
export default (request,context)=>buildResponse(request,context);
