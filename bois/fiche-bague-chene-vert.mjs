import {isGifted,displayGift,giftStamp,giftStatusNote} from './lib/don.mjs';
import {noteFor,workshop,caption} from './lib/notes-atelier.mjs';
import {decorateShopPage} from '../locales/translations-build.mjs';
import languageRoutes from '../locales/routes.json' with {type:'json'};
import {navigation,siteNavAssets} from '../site-nav-build.mjs';
import {louiseGuideAssets} from '../louise-telephone-release.mjs';
import {creationImages} from '../creation-images.mjs';
import {pouchOffer,renderPouchOffer,pairOffer,renderPairOffer} from './lib/vente-associee.mjs';
const site = 'https://tectonique-des-ames.com';
const catalog = 'https://odeur-du-bois.meguiniahmed16.workers.dev/catalog';
const shop = '/l-odeur-du-bois/';
const id = '7cac210e-723f-4bae-a901-1106556a0143';
export const config = {path: '/boutique/bague-chene-vert'};
const url = site + config.path;
const shareVersion = 'chene-vert-v2';
const shareQuery = `?partage=${shareVersion}`;
const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const meta = (field, key, value) => `<meta ${field}="${key}" content="${escape(value)}">`;

export function render(original, freshShare = false, pieces = [], discount) {
  const given=isGifted(original),piece=displayGift(original);
  const price = (piece.price / 100).toFixed(2);
  const euros = new Intl.NumberFormat('fr-FR', {style:'currency',currency:'EUR',minimumFractionDigits:piece.price % 100 ? 2 : 0}).format(piece.price / 100);
  const title = given ? `${piece.title} · Donné | Ahmed Marie` : `${piece.title} · ${euros} | Ahmed Marie`;
  const summary = given ? giftStatusNote : `Anneau large en chêne vert, façonné à la main par Ahmed Marie. Pièce unique, ${piece.variants[0].label.toLowerCase()}.`;
  const photograph = piece.photos[0];
  const responsive = creationImages(photograph.src);
  const photo = site + (photograph.src.startsWith('/media/') ? '/api/creations' : '') + photograph.src;
  const useCard = !given && piece.price === 3200 && piece.title === 'Bague en chêne vert' && piece.variants.length === 1 && piece.variants[0].label === 'Taille 60' && photograph.src === '/media/ec03ae72-e8d5-497f-8faa-f7c8dbf67285.webp';
  const card = site + '/assets/atelier/bague-chene-vert-partage-32.jpg';
  const image = useCard ? card + (freshShare ? shareQuery : '') : photo;
  const socialUrl = url + (freshShare ? shareQuery : '');
  const alt = useCard ? `${photograph.caption} ${piece.title}, ${euros}, Ahmed Marie.` : photograph.caption;
  const stock = piece.variants.some(variant => variant.stock > 0);
  const reserved = !stock && piece.variants.some(variant => variant.reserved);
  const availability = stock ? 'InStock' : reserved ? 'OutOfStock' : 'SoldOut';
  const product = {'@context':'https://schema.org','@type':'Product',name:piece.title,url,sku:id,image:[photo],description:[piece.description,noteFor(piece)].filter(Boolean).join(' '),...(piece.material?{material:piece.material}:{}),brand:{'@type':'Brand',name:'L’odeur du bois'},...(!given?{offers:{'@type':'Offer',url,price,priceCurrency:'EUR',availability:'https://schema.org/'+availability}}:{})};
  const description = piece.description.split(/\n\s*\n/).map(p=>`<p>${escape(p)}</p>`).join('\n');
  const social = {'og:locale':'fr_FR','og:type':'product','og:site_name':'L’odeur du bois · La tectonique des âmes','og:url':socialUrl,'og:title':title,'og:description':summary,'og:image':image,'og:image:secure_url':image,'og:image:alt':alt,...(!given?{'product:price:amount':price,'product:price:currency':'EUR'}:{}),'product:availability':stock?'in stock':'out of stock'};
  if (useCard) Object.assign(social,{'og:image:type':'image/jpeg','og:image:width':'1200','og:image:height':'630'});
  const twitter = {'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':summary,'twitter:image':image,'twitter:image:alt':alt};
  return decorateShopPage(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title>${meta('name','description',summary)}<link rel="canonical" href="${url}">
${Object.entries(social).map(([k,v])=>meta('property',k,v)).join('\n')}
${Object.entries(twitter).map(([k,v])=>meta('name',k,v)).join('\n')}
<script type="application/ld+json">${JSON.stringify(product).replaceAll('<','\\u003c')}</script>
<link rel="stylesheet" href="/atelier.css?v=20261224-dons"><link rel="stylesheet" href="/assets/noel/noel.css?v=site3"><script defer src="/assets/noel/noel-site.js?v=site3"></script><style>.atelier-heading h1{font-size:clamp(2.5rem,6vw,5.75rem)}.fiche-texte{max-width:48ch}.fiche-texte p{overflow-wrap:anywhere}.piece-photo.original{aspect-ratio:auto;height:auto}.piece-copy{padding-top:0}.prix-propose{font:600 1.8rem Georgia,serif;margin:0 0 1rem}.atelier-heading a{white-space:nowrap}footer a{margin-right:1rem}</style>${meta('name','site-editor-page',config.path)}
${meta('name','site-editor-piece',id)}
<script type="module" src="/site-context-editor.js?v=20261208-edit"></script><link rel="stylesheet" href="/site-return.css?v=1"><script type="module" src="/site-return.js?v=1"></script>
${louiseGuideAssets()}
<link rel="stylesheet" href="/liens-atelier.css?v=1">${siteNavAssets()}
<body>${navigation(config.path.slice(1)+'/index.html')}<main class="atelier"><header class="atelier-heading"><h1>${escape(piece.title)}</h1><a href="${shop}">L’odeur du bois</a></header>
<article class="piece"><div class="gallery"><figure${given?' class="bois-gift-photo"':''}><a href="${escape(photo)}" aria-label="Agrandir la photographie"><img class="piece-photo original" src="${escape(responsive?.src||photo)}"${responsive?` srcset="${escape(responsive.srcset)}" sizes="(max-width: 700px) 94vw, 560px"`:""} alt="${escape(photograph.caption)}" fetchpriority="high" decoding="async"></a>${given?giftStamp:''}</figure></div>
<div class="piece-copy"><p class="kind">${escape(piece.category)} · Ahmed Marie</p><p class="prix-propose">${escape(euros)}</p><div class="fiche-texte">${description}${noteFor(piece)?'<p>'+escape(noteFor(piece))+'</p>':''}</div><div class="commande">
${given?`<button type="button" class="action" disabled>Donné · indisponible</button>`:stock ? `<a class="action" href="${shop}#commander-${id}">Commander la bague · ${escape(euros)}</a>` : `<p>${reserved ? 'Cette bague est actuellement réservée.' : 'Cette pièce unique est vendue.'}</p>`}
</div>${given?'':renderPairOffer(pairOffer(piece,pieces.map(displayGift),discount)) || renderPouchOffer(pouchOffer(piece,pieces.map(displayGift)))}</div></article><section class="am-note"><h2>À l’établi</h2><img loading="lazy" src="${workshop}" alt="${caption}">${given?'':'<p>Le choix de la livraison et le paiement par Stripe se font dans la boutique. Pour une question sur cette pièce, écrivez-moi avant de commander.</p>'}<a class="am-action" href="/films/bagues-couture-et-manuscrit/">Voir le film de l’atelier</a><a class="am-action" href="mailto:ahmedmarie@tectonique-des-ames.com">ahmedmarie@tectonique-des-ames.com</a><a class="am-action" href="/conditions-de-vente/">Livraison et retours</a></section><footer><a href="${shop}">Toutes les créations</a><a href="/conditions-de-vente/">Conditions de vente</a><a href="/">La tectonique des âmes</a></footer></main></body></html>`,config.path,languageRoutes);
}

export default async function handler(request) {
  if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  try {
    const response = await fetch(catalog, {signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error('Catalogue indisponible');
    const {pieces,bundleDiscount} = await response.json();
    const piece = pieces.find(item=>item.id === id);
    if (!piece) return new Response('Cette création a été retirée du catalogue.',{status:404,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'}});
    return new Response(request.method==='HEAD' ? null : render(piece, new URL(request.url).searchParams.get('partage') === shareVersion, pieces,bundleDiscount),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=0, must-revalidate','netlify-cdn-cache-control':'public, s-maxage=30','netlify-vary':'query=partage'}});
  } catch {
    return new Response('Le catalogue est momentanément indisponible.',{status:503,headers:{'retry-after':'30','cache-control':'no-store','content-type':'text/plain; charset=utf-8'}});
  }
}
