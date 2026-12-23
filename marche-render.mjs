import {labels,paths,date,published,asset} from './marche-content.mjs';
import {injectLegal} from './legal-build.mjs';
import {injectAnalytics} from './site-analytics-build.mjs';
import {injectSharedNavigation} from './site-nav-build.mjs';
const origin='https://tectonique-des-ames.com';
export const movie=asset+'ecrire-en-marchant.mp4';
export const movieFor=lang=>lang==='fr'?movie:asset+'ecrire-en-marchant-'+lang+'.mp4';
const posterFor=lang=>lang==='fr'?portrait:asset+'portrait-'+lang+'.webp';
const thumb=asset+'miniature.webp',portrait=asset+'portrait.webp',wide=asset+'lecteur-large.webp',narrow=asset+'lecteur-mobile.webp';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const abs=p=>origin+p;
const author={'@type':'Person',name:'Ahmed Marie',url:abs('/auteur/')};
const icons={book:'M4 5c3-1 5 0 8 2v12c-3-2-5-3-8-2zm16 0c-3-1-5 0-8 2v12c3-2 5-3 8-2z',film:'M3 5h18v14H3zm7 4 5 3-5 3z',arrow:'M5 12h13m-4-4 4 4-4 4',back:'M19 12H5m5-5-5 5 5 5'};
const svg=(kind)=>`<svg class="contact-feature-${kind==='arrow'?'arrow':'mark'}" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="${icons[kind]}"/></svg>`;
const editorial=(label,items,cls='gue-footer')=>`<nav class="${cls} contact-feature contact-feature--stacked" aria-label="${esc(label)}">${items.map(([href,t,icon])=>`<a href="${esc(href)}">${svg(icon)}<span>${esc(t)}</span>${svg('arrow')}</a>`).join('')}</nav>`;
export function player(lang,preview=false){
 const l=labels[lang];
 const pic=`<button class="gue-preview" type="button" data-gue-preview hidden aria-label="${esc(l.play)}"><picture><source media="(max-width: 600px)" srcset="${narrow}"><img width="1280" height="720" src="${wide}" alt="${esc(l.montage)}" fetchpriority="high" decoding="async"></picture></button>`;
 return `<figure class="gue-media" id="video" aria-label="${esc(l.title)}">${preview?pic:''}<div class="gue-viewer am-film-preview" data-gue-viewer><div class="films-player films-player--vertical films-player--native" data-lecteur-film data-duration="77"><video controls playsinline preload="none" src="${movieFor(lang)}" poster="${posterFor(lang)}" width="1080" height="1920" aria-label="${esc(l.title)}"></video></div></div><figcaption class="gue-credit">${esc(l.music)} : <i>Solitary Walk</i> · Flow Music<br><span>${esc(l.languageNote)}</span></figcaption></figure>`;
}
export function marchePage(kind,lang='fr',nav='<nav class="site-nav"></nav>'){
 const l=labels[lang],p=paths[lang],article=kind==='article',canonical=abs(p[kind]),cover=asset+'partage-'+lang+'.jpg';
 const title=article?l.seoTitle:l.title+' | '+l.series,desc=article?l.desc:l.filmDesc;
 const image={'@type':'ImageObject',contentUrl:abs(cover),width:1200,height:630,caption:l.photo,creditText:'Ahmed Marie',encodingFormat:'image/jpeg',creator:author};
 const video={'@type':'VideoObject','@id':abs(p.film)+'#film',name:l.title,description:l.filmDesc,thumbnailUrl:[abs(thumb)],contentUrl:abs(movieFor(lang)),url:abs(p.film),uploadDate:published,duration:'PT1M17S',inLanguage:lang,width:1080,height:1920,encodingFormat:'video/mp4',isAccessibleForFree:true,author,caption:l.languageNote,image};
 const blog={'@type':'BlogPosting','@id':canonical+'#article',headline:l.title,description:desc,url:canonical,mainEntityOfPage:canonical,datePublished:published,inLanguage:lang,articleSection:l.category,author,isPartOf:{'@type':'CreativeWorkSeries',name:l.series,url:abs('/')},image,video:{'@id':video['@id']}};
 const graph={'@context':'https://schema.org','@graph':article?[blog,video]:[{...video,mainEntityOfPage:canonical}]};
 const html=`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203b33"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="author" content="Ahmed Marie"><meta name="robots" content="max-image-preview:large, max-video-preview:-1"><link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:type" content="${article?'article':'video.other'}"><meta property="og:locale" content="${l.locale}"><meta property="og:site_name" content="${esc(l.series)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${abs(cover)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(l.photo)}">${article?`<meta property="article:published_time" content="${published}"><meta property="article:section" content="${esc(l.category)}"><meta property="article:author" content="${author.url}">`:`<meta property="og:video" content="${abs(movieFor(lang))}"><meta property="og:video:type" content="video/mp4"><meta property="og:video:width" content="1080"><meta property="og:video:height" content="1920"><meta property="video:duration" content="77">`}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${abs(cover)}"><meta name="twitter:image:alt" content="${esc(l.photo)}"><script type="application/ld+json">${JSON.stringify(graph).replace(/</g,'\\u003c')}</script><link rel="icon" href="/favicon-tectonique.png"><link rel="stylesheet" href="/assets/navigation-editoriale.css?v=3"><link rel="stylesheet" href="/assets/blog/au-milieu-du-gue/gue.css?v=locales"><link rel="stylesheet" href="/assets/films/lecteur.css?v=3"><script type="module" src="/assets/films/lecteur.js?v=episode-film1"></script>${article?'<script type="module" src="/assets/blog/au-milieu-du-gue/preview.js"></script>':''}${lang==='fr'?'':'<link rel="stylesheet" href="/site-nav.css?v=20261223-compact"><script type="module" src="/site-nav.js?v=20261212-menu-compact"></script>'}<style>video::cue{color:#fff;background:rgba(15,35,29,.92)}.gue-credit{font-size:.84rem}</style></head>
 <body>${nav}<main class="gue${article?'':' gue-watch'}"><article><header class="gue-header"><p class="gue-eyebrow"><a href="${p.category}">${esc(l.category)}</a></p><h1>${esc(l.title)}</h1><p class="gue-date">Ahmed Marie · <time datetime="${date}">${esc(l.date)}</time></p></header>${player(lang,article)}${article?`<div class="gue-copy">${l.p.map(t=>'<p>'+esc(t)+'</p>').join('')}</div>`:`<p class="gue-deck">${esc(l.filmDesc)}</p>`}${editorial(l.more,article?[[p.film,l.watch,'film'],[p.category,l.category,'book'],[p.blog,l.back,'back']]:[[p.article,l.read,'book'],[p.films,l.films,'film']])}</article></main></body></html>`;
 const file=p[kind].slice(1)+'index.html';
 return injectAnalytics(injectLegal(lang==='fr'?injectSharedNavigation(html,file):html,file),file);
}
export function addMarcheCategory(html,lang){
 const l=labels[lang],p=paths[lang];
 const marker='<article class="gue-copy gue-category">';
 if(!html.includes(marker))throw Error('Missing writing category card: '+lang);
 const card=`<article class="gue-copy gue-category"><a href="${p.article}" aria-label="${esc(l.title)}"><picture><source media="(max-width: 600px)" srcset="${narrow}"><img width="1280" height="720" src="${wide}" alt="${esc(l.montage)}" loading="lazy" decoding="async"></picture></a><h2><a href="${p.article}" style="text-decoration:none">${esc(l.title)}</a></h2><p>${esc(l.desc)}</p>${editorial(l.more,[[p.article,l.read,'book']])}</article>`;
 return html.replace(marker,card+marker);
}
export function localMarcheFilmCard(lang){
 const l=labels[lang],p=paths[lang],cat=lang==='en'?'Story and writing':'Relato y escritura',native=lang==='en'?'On the site':'En el sitio';
 return `<article class="films-card" data-film-category="write" data-film-slug="ecrire-en-marchant"><a href="${p.film}" class="films-card-art" aria-label="${esc(l.watch)}"><img src="${thumb}" alt="${esc(l.photo)}" width="960" height="540" loading="lazy" decoding="async"><span class="films-duration">${native} · 1:17</span></a><div class="films-card-copy"><p class="films-kicker">${cat}</p><h3><a href="${p.film}">${esc(l.title)}</a></h3><p class="films-card-summary">${esc(l.filmDesc)}</p><nav class="contact-feature contact-feature--stacked films-card-link" aria-label="${esc(l.more)}"><a href="${p.film}">${svg('film')}<span>${esc(l.watch)}</span>${svg('arrow')}</a><a href="${p.article}" data-film-billet>${svg('book')}<span>${esc(l.read)}</span>${svg('arrow')}</a></nav></div></article>`;
}
