import {injectAnalytics} from './site-analytics-build.mjs';
const origin='https://tectonique-des-ames.com';
import {data} from './confiance-content.mjs';
export {data};
export const frPath=data.fr.url;
export const visual={"cover": {"path": "/assets/blog/la-confiance/ahmed-marie-soleil-horizon-compostelle.webp", "width": 1152, "height": 2048}, "share": {"fr": {"path": "/assets/blog/la-confiance/la-confiance-compostelle-partage-fr.jpg", "width": 1200, "height": 630}, "en": {"path": "/assets/blog/la-confiance/la-confiance-compostelle-partage-en.jpg", "width": 1200, "height": 630}, "es": {"path": "/assets/blog/la-confiance/la-confiance-compostelle-partage-es.jpg", "width": 1200, "height": 630}}, "alt": {"fr": "Un portrait en contre-jour, le soleil à l’horizon derrière des collines et la brume dans la vallée.", "en": "A backlit portrait with the sun on the horizon beyond the hills and mist in the valley.", "es": "Un retrato a contraluz, con el sol en el horizonte tras las colinas y la niebla en el valle."}};
const langs=['fr','en','es'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const json=value=>JSON.stringify(value).replace(/[<>&]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const abs=p=>origin+p;
const prefix=l=>l==='fr'?'':'/'+l;
const guide=l=>prefix(l)+'/blog/preparer-chemin-de-compostelle/';
const prior=l=>prefix(l)+'/blog/billets/lenteur-chemin-de-compostelle/';
const archive=l=>prefix(l)+'/blog/';
const author=l=>prefix(l)+'/auteur.html';
const meta={fr:{locale:'fr_FR',date:'23 décembre 2026',guide:'Guide du pèlerin vagabond',category:'Préparer le chemin de Compostelle',previous:'Relire le conseil n° 1 : La lenteur',next:'Lire le conseil n° 2 : La confiance',back:'Retrouver les conseils du guide',blog:'Revenir au Carnet',card:'Conseil n° 2',read:'Lire le deuxième conseil',nav:'Continuer la lecture',site:'La tectonique des âmes'},en:{locale:'en_GB',date:'23 December 2026',guide:'Wandering Pilgrim’s Guide',category:'Preparing for the Camino de Santiago',previous:'Read tip #1 again: Slowness',next:'Read tip #2: Trust',back:'See all tips in the guide',blog:'Back to the journal',card:'Tip #2',read:'Read the second tip',nav:'Continue reading',site:'The Tectonics of Souls'},es:{locale:'es_ES',date:'23 de diciembre de 2026',guide:'Guía del peregrino vagabundo',category:'Preparar el Camino de Santiago',previous:'Volver al consejo n.º 1: La lentitud',next:'Leer el consejo n.º 2: La confianza',back:'Ver todos los consejos de la guía',blog:'Volver al diario',card:'Consejo n.º 2',read:'Leer el segundo consejo',nav:'Seguir leyendo',site:'La tectónica de las almas'}};
const icon='M4 5c3-1 5 0 8 2v12c-3-2-5-3-8-2zm16 0c-3-1-5 0-8 2v12c3-2 5-3 8-2z';
const arrow='M5 12h13m-4-4 4 4-4 4';
const svg=(kind,path)=>`<svg class="contact-feature-${kind}" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const link=(href,label)=>`<a href="${esc(href)}">${svg('mark',icon)}<span>${esc(label)}</span>${svg('arrow',arrow)}</a>`;
const editorial=(l,items)=>`<nav class="contact-feature contact-feature--stacked confiance-links" aria-label="${esc(meta[l].nav)}">${items.map(x=>link(...x)).join('')}</nav>`;
export function renderBody(l){
 // The author's supplied blocks are the single source of truth. No paraphrasing.
 return data[l].body.split(/\n\s*\n/).map((block,i)=>{
  if(block.startsWith('## '))return `<h2>${esc(block.slice(3))}</h2>`;
  const lines=block.split('\n');
  if(lines.some(x=>x.startsWith('• '))){const paragraphs=lines.filter(x=>!x.startsWith('• '));return `${paragraphs.map(x=>`<p>${esc(x)}</p>`).join('')}<ul>${lines.filter(x=>x.startsWith('• ')).map(x=>`<li>${esc(x.slice(2))}</li>`).join('')}</ul>`;}
  if(i===1){const needles={fr:'le premier conseil de ce guide',en:'the first tip of this guide',es:'el primer consejo de esta guía'};const n=needles[l];return `<p>${esc(block).replace(esc(n),`<a href="${prior(l)}">${esc(n)}</a>`)}</p>`;}
  return `<p>${esc(block)}</p>`;
 }).join('\n');
}
export function article(l,image=visual){
 const d=data[l],m=meta[l],photo=image.alt[l],cover=image.cover,share=image.share[l],day='2026-12-23';
 const schema={'@context':'https://schema.org','@type':'BlogPosting','@id':abs(d.url)+'#article',headline:d.h1,description:d.desc,url:abs(d.url),mainEntityOfPage:abs(d.url),datePublished:day,dateModified:day,inLanguage:l,author:{'@type':'Person',name:'Ahmed Marie',url:abs(author('fr'))},isPartOf:{'@type':'CreativeWorkSeries',name:m.guide,url:abs(guide(l))},articleSection:m.category,image:{'@type':'ImageObject',contentUrl:abs(cover.path),url:abs(cover.path),width:cover.width,height:cover.height,name:photo,description:photo,encodingFormat:'image/webp',creator:{'@type':'Person',name:'Ahmed Marie'},creditText:'Ahmed Marie'}};
 const tags=[['name','description',d.desc],['name','author','Ahmed Marie'],['name','robots','max-image-preview:large'],['property','og:type','article'],['property','og:title',d.title],['property','og:description',d.desc],['property','og:url',abs(d.url)],['property','og:site_name',m.site],['property','og:locale',m.locale],...langs.filter(k=>k!==l).map(k=>['property','og:locale:alternate',meta[k].locale]),['property','og:image',abs(share.path)],['property','og:image:type','image/jpeg'],['property','og:image:width',share.width],['property','og:image:height',share.height],['property','og:image:alt',photo],['property','article:section',m.category],['property','article:published_time',day],['property','article:author',abs(author('fr'))],['name','twitter:card','summary_large_image'],['name','twitter:title',d.title],['name','twitter:description',d.desc],['name','twitter:image',abs(share.path)],['name','twitter:image:alt',photo]];
 return injectAnalytics(`<!doctype html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203b33"><title>${esc(d.title)}</title><link rel="canonical" href="${abs(d.url)}">${tags.map(([kind,k,v])=>`<meta ${kind}="${esc(k)}" content="${esc(v)}">`).join('\n')}<script type="application/ld+json">${json(schema)}</script><link rel="icon" href="/favicon-tectonique.png"><link rel="stylesheet" href="/assets/blog/compostelle.css?v=3"><link rel="stylesheet" href="/assets/navigation-editoriale.css?v=3"></head><body><nav class="site-nav"></nav><main class="camino confiance" id="contenu"><article><header class="camino-intro"><p class="camino-kicker"><a href="${guide(l)}">${esc(d.series)}</a></p><h1>${esc(d.h1)}</h1><p class="date"><a href="${author(l)}" rel="author">Ahmed Marie</a> · <time datetime="${day}">${m.date}</time></p></header><figure><img src="${esc(cover.path)}" width="${cover.width}" height="${cover.height}" alt="${esc(photo)}" fetchpriority="high" decoding="async"><figcaption>${esc(image.caption?.[l]||photo)}</figcaption></figure><div class="copy">${renderBody(l)}</div>${editorial(l,[[prior(l),m.previous],[guide(l),m.back],[archive(l),m.blog]])}</article></main></body></html>`,d.url.slice(1)+'index.html');
}
export function addGuideCard(html,l,image=visual){
 const d=data[l],m=meta[l];html=numberGuideCards(html,l);if(html.includes(d.url))return html;
 const card=`<li style="margin-top:1rem"><a class="camino-card" href="${d.url}"><img src="${image.cover.path}" width="${image.cover.width}" height="${image.cover.height}" alt="${esc(image.alt[l])}" loading="lazy" decoding="async"><span class="camino-card-copy"><span class="camino-kicker">${esc(m.card)}</span><strong>${esc(d.h1)}</strong><span>${esc(d.desc)}</span><span class="camino-cta">${esc(m.read)} <span aria-hidden="true">→</span></span></span></a></li>`;
 if(!/<\/ol>/.test(html))throw Error('Missing guide list '+l);return html.replace('</ol>',card+'</ol>');
}
export function nextFromPrior(html,l){
 const d=data[l];if(html.includes(d.url))return html;
 const pattern={fr:/<p\b[^>]*>La lenteur, c’est le début d’un autre exercice : la confiance\. Ce sera peut-être le sujet d’un autre billet\.<\/p>/u,en:/<p\b[^>]*>Slowness is the beginning of another exercise: confidence\. It may be the subject of another ticket\.<\/p>/u,es:/<p\b[^>]*>La lentitud es el comienzo de otro ejercicio: la confianza\. Puede ser el tema de otro billete\.<\/p>/u}[l];
 const card=editorial(l,[[d.url,meta[l].next]]);return pattern.test(html)?html.replace(pattern,m=>m+card):html+card;
}
export const blogLink=l=>editorial(l,[[data[l].url,data[l].h1]]);

// The existing first post stays editable in the administration. Change only its public presentation.
// Localized snapshots and server-rendered French use the exact same style as the second post.
const firstLabels={fr:'Conseil n° 1 du Guide du pèlerin vagabond',en:'Tip #1 from the Wandering Pilgrim’s Guide',es:'Consejo n.º 1 de la Guía del peregrino vagabundo'};
const guideNumber={fr:n=>'Conseil n° '+n,en:n=>'Tip #'+n,es:n=>'Consejo n.º '+n};
export function numberGuideCards(html,l){
 return html.replace(/(<span class="camino-kicker">)(?:Conseil|Council|Tip|Consejo)\s+(\d+)\/10(<\/span>)/g,(_,a,n,b)=>a+guideNumber[l](n)+b)
 .replace(/compostelle\.css\?v=[12]/g,'compostelle.css?v=3');
}
export function harmonizePrior(html,l){
 if(!/<main class="public-billet">/.test(html))return html;
 const oldLead={fr:'Conseil 1/10 · Guide du pèlerin vagabond',en:'Council 1/10 · Guide to the wandering pilgrim',es:'Consejo 1/10 · Guía del peregrino errante'}[l];
 // Match the exact old label, not unrelated occurrences in the body.
 const lead=new RegExp('<p[^>]*>\\s*<em>'+oldLead.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</em>\\s*</p>');
 let out=html.replace(lead,'')
  .replace('<main class="public-billet">','<main class="camino confiance" id="contenu">')
  .replace('<header class="billet-header">','<header class="camino-intro">')
  .replace(/<p class="billet-kicker">[^<]*<\/p>/,()=>'<p class="camino-kicker"><a href="'+guide(l)+'">'+esc(firstLabels[l])+'</a></p>')
  .replace('<p class="billet-date">','<p class="date">')
  .replace('<figure class="blog-banner">','<figure>')
  .replace(/<div class="blog-body blog-rich([^"]*)">/,'<div class="copy blog-body blog-rich$1">')
  .replace('</head>','<link rel="stylesheet" href="/assets/blog/compostelle.css?v=3"></head>');
 return out;
}
