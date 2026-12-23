import {episodeFilmCTA,filmLocales} from './locales/episode-film.mjs';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {films,cats} from './films-data.mjs';
import {SITE_ORIGIN} from './site-origin-build.mjs';
import {FILM_DATE_UNCONFIRMED,filmDay,filmDayLabel} from './assets/films/film-dates.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const url = film => '/films/'+film.slug+'/';
const posterName = f => esc('Regarder '+f.title+' : '+f.alt);
const poster = film => film.posterPath || '/assets/films/'+(film.poster||film.slug)+'.webp';
const igURL = film => 'https://www.instagram.com/reel/'+film.ig+'/';
const ytURL = film => 'https://www.youtube.com/watch?v='+film.yt;
const ttURL = film => 'https://www.tiktok.com/@ahmed.marie26/video/'+film.tt;
const shareImage = f => '/assets/films/'+f.shareImage;
const playerPoster = f => f.playerPoster ? '/assets/films/'+f.playerPoster : poster(f);
const source = f => f.yt?ytURL(f):f.tt?ttURL(f):f.ig?igURL(f):localVideo(f);
const sourceName = f => f.yt?'YouTube':f.tt?'TikTok':f.ig?'Instagram':'Sur le site';
const author={'@type':'Person',name:'Ahmed Marie',url:SITE_ORIGIN+'/auteur.html'};
function filmMetadata(f){
 if(!f.shareImage)return {};
 const page=SITE_ORIGIN+url(f);
 return {
  '@id':page+'#film',mainEntityOfPage:page,author,inLanguage:'fr',isAccessibleForFree:true,
  encodingFormat:'video/mp4',width:1080,height:1920,caption:'Sous-titres français intégrés',
  transcript:f.transcript.join(' '),
  image:{'@type':'ImageObject',contentUrl:SITE_ORIGIN+shareImage(f),width:1200,height:630,
   encodingFormat:'image/jpeg',caption:f.alt,name:f.watchTitle,creator:author,creditText:'Ahmed Marie'}
 };
}
function filmActions(f){
 if(!f.shareImage)return '';
 return `<div class="film-actions" data-film-actions>
 <a href="${esc(f.links[0][1])}">${esc(f.links[0][0])} ${arrow}</a>
 <button type="button" data-film-share hidden><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/></svg>Partager le film</button>
 <input type="text" aria-label="Lien du film à copier" readonly hidden>
 <span role="status" aria-live="polite"></span></div>`;
}
function transcript(f){
 if(!f.transcript)return '';
 return `<details class="film-transcript"><summary>${bookMark}<span>Lire la transcription</span>${expandMark}</summary>${f.transcript.map(p=>`<p>${esc(p)}</p>`).join('')}</details>`;
}
const readByLouise={
 'sarajevo':['le-ciel-marianne-v1.mp3','Le ciel s’est refermé'],
 'la-mansarde':['rencontre-marianne-v1.mp3','Tu veux bien t’occuper de moi ?'],
 'je-suis-fatigue':['rencontre-marianne-v1.mp3','Tu veux bien t’occuper de moi ?'],
 'le-demenagement':['rue-vaneau-louise-v1.mp3','Rue Vaneau'],
 'du-film-au-jeu-puis-au-recit':['rue-vaneau-louise-v1.mp3','Rue Vaneau'],
};
const localVideo=f=>f.localVideo?'/assets/films/'+f.localVideo:'';
function louise(f){
 const reading=readByLouise[f.slug];if(!reading)return '';
 return `<section class="film-louise lecture-audio" data-source="/assets/lectures/${reading[0]}" aria-label="Lecture de Louise : ${esc(reading[1])}"><button type="button" class="lecture-toggle" hidden>${editorialIcon('M4 13v-2a8 8 0 0 1 16 0v2M4 13h3v6H6a2 2 0 0 1-2-2zm16 0h-3v6h1a2 2 0 0 0 2-2z')}<span>Écouter Louise lire ce passage</span></button><div class="lecture-player" hidden><audio preload="none" aria-label="${esc(reading[1])}"></audio><p role="status"></p></div></section>`;
}

const embed = (film, vertical=false) => !vertical && film.yt
  ? 'https://www.youtube-nocookie.com/embed/'+film.yt+'?rel=0'
  : !vertical && film.tt
  ? 'https://www.tiktok.com/player/v1/'+film.tt+'?autoplay=0&loop=0'
  : igURL(film)+'embed/';
const time = s => Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const iso = s => 'PT'+Math.floor(s/60)+'M'+s%60+'S';
const play = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 3v18l15-9z"/></svg>';
const arrow = '<svg class="contact-feature-arrow" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13m-4-4 4 4-4 4"/></svg>';
const mark = '<svg class="contact-feature-mark" aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/></svg>';
const editorialIcon=(path)=>'<svg class="contact-feature-mark" aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
const backMark=editorialIcon('M19 12H5m5-5-5 5 5 5');
const bookMark=editorialIcon('M4 5.5c2.8-.9 5.4 0 8 1.8v12c-2.6-1.8-5.2-2.7-8-1.8zm16 0c-2.8-.9-5.4 0-8 1.8v12c2.6-1.8 5.2-2.7 8-1.8z');
const bagMark=editorialIcon('M4 8h16l1 12H3L4 8zm5 1V6a3 3 0 0 1 6 0v3');
const gameMark=editorialIcon('M6 8h12c2 0 3 2 3 5.5 0 2-1 3-2.5 3l-3.5-2h-6l-3.5 2C4 16.5 3 15.5 3 13.5 3 10 4 8 6 8zm0 4h4m-2-2v4m7-2h.01m3 0h.01');
const externalMark=editorialIcon('M13 5h6v6m0-6-8 8m6 0v6H5V7h6');
const expandMark=editorialIcon('m7 10 5 5 5-5');
const projectLink=['Comprendre les liens entre le film et le projet','/presentation.html#reperes-projet'];
const relatedMark=href=>href.includes('bois')?bagMark:/jeu|sarajevo-v31|salon-invite/.test(href)?gameMark:href.startsWith('https://')?externalMark:bookMark;
const social = [
 ['YouTube','https://www.youtube.com/@ahmed_marie','<path d="M22.2 7.1a2.8 2.8 0 0 0-2-2c-1.8-.5-8.2-.5-8.2-.5s-6.4 0-8.2.5a2.8 2.8 0 0 0-2 2c-.5 1.8-.5 4.9-.5 4.9s0 3.1.5 4.9a2.8 2.8 0 0 0 2 2c1.8.5 8.2.5 8.2.5s6.4 0 8.2-.5a2.8 2.8 0 0 0 2-2c.5-1.8.5-4.9.5-4.9s0-3.1-.5-4.9ZM9.8 15.3V8.7l5.8 3.3z"/>'],
 ['Instagram','https://www.instagram.com/bon_grain_malgre/','<g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/></g><circle cx="17.5" cy="6.8" r="1.1"/>'],
 ['TikTok','https://www.tiktok.com/@ahmed.marie26','<path d="M14 2h3a5 5 0 0 0 4 4.3v3.1a8 8 0 0 1-4-1.4v7.5a6.1 6.1 0 1 1-6-6.1c.3 0 .6 0 .9.1v3.2a3.1 3.1 0 1 0 2.1 3V2Z"/>']
];
function follow(){
 return `<section class="films-social" aria-labelledby="films-follow">${season}<h2 id="films-follow">Suivre les films</h2><nav aria-label="Abonnements aux réseaux sociaux">${social.map(([name,href,icon])=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="S’abonner sur ${name} (nouvel onglet)"><i><svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg></i><span><strong>${name}</strong><small>S’abonner <span aria-hidden="true">↗</span></small></span></a>`).join('')}</nav></section><p class="films-foot">La tectonique des âmes · Ahmed Marie</p>`;
}
function shell({title,description,path,image,body,data,slug,script=false,film}){
 const large=script||film?.shareImage;
 const imageAlt=esc(film?.shareImage?film.watchTitle+' — '+film.alt:title+' · La Tectonique des âmes');
 const videoTags=film?.shareImage?`<meta name="author" content="Ahmed Marie"><meta name="robots" content="max-image-preview:large, max-video-preview:-1"><meta property="video:duration" content="${film.seconds}"><meta property="video:release_date" content="${film.date}"><link rel="stylesheet" href="/assets/films/cinematiques.css?v=1"><script defer src="/assets/films/partager.js?v=1"></script>`:'';
 const canonical=SITE_ORIGIN+path;
 return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | La Tectonique des âmes</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:type" content="${film?.shareImage?'video.other':'website'}">${videoTags}<meta property="og:locale" content="fr_FR"><meta property="og:site_name" content="La Tectonique des âmes"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${SITE_ORIGIN+image}"><meta property="og:image:alt" content="${imageAlt}"><meta name="twitter:image:alt" content="${imageAlt}">${large?'<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">':''}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${SITE_ORIGIN+image}"><link rel="icon" href="/favicon-tectonique.png"><link rel="stylesheet" href="/assets/films/films.css?v=ordre1"><link rel="stylesheet" href="/assets/navigation-editoriale.css?v=3">${readByLouise[slug]?'<link rel="stylesheet" href="/assets/lectures/lecture.css?v=6"><script defer src="/assets/lectures/louise.js?v=1"></script><script defer src="/assets/lectures/lecture.js?v=8"></script>':''}<link rel="stylesheet" href="/site-nav.css?v=20261121-menu"><script type="module" src="/site-nav.js?v=20261120-compagnon"></script><script type="module" src="/assets/films/films.js?v=16"></script>${film?.localVideo?'<link rel="stylesheet" href="/assets/films/lecteur.css?v=3"><script type="module" src="/assets/films/lecteur.js?v=episode-film1"></script>':''}${data?`<script type="application/ld+json">${JSON.stringify(data).replace(/</g,'\\u003c')}</script>`:''}</head><body><main class="films-wrap${script?'':' films-watch'}" data-films="${slug||'catalogue'}" data-base-category="${film?.cat||films[0].cat}" data-film-categories="${esc(JSON.stringify(cats))}">${body}${follow()}</main></body></html>`;
}
const dateLine=film=>{
 const day=filmDay(film.date),siteDay=filmDay(film.siteDate);
 if(!day&&siteDay)return '<p class="films-date" data-films-date data-films-site-date>Sur le site depuis le <time datetime="'+siteDay+'">'+esc(filmDayLabel(siteDay))+'</time></p>';
 return day?'<p class="films-date" data-films-date><time datetime="'+day+'">'+esc(filmDayLabel(day))+'</time></p>':'<p class="films-date films-date--unconfirmed" data-films-date>'+esc(FILM_DATE_UNCONFIRMED)+'</p>';};
const season='<span class="neige-bord" aria-hidden="true"></span><span class="noel-houx" aria-hidden="true"></span>';
const categoryNotes=Object.freeze({
 route:'Récits de marche, voyages à pied et visages rencontrés en chemin.',
 wood:'Travail du bois brut, fabrication artisanale de bagues et sculptures, et gestes de l’établi.',
 write:'Scènes écrites, voix, carnets et passages du manuscrit mis en image.',
 play:'Passages entre cinématique, fiction interactive et choix narratifs dans Les Treize Chemins.',
});
function categoryGuide(){
 return `<details class="films-category-guide"><summary>Les quatre catégories</summary><dl>${Object.entries(cats).map(([key,title])=>`<div><dt>${esc(title)}</dt><dd data-film-category-note="${key}">${esc(categoryNotes[key])}</dd></div>`).join('')}</dl></details><p class="films-filter-caption" data-film-filter-caption role="status"></p>`;
}
const homeCrumb='<p class="films-crumb"><a href="/">Le voyage</a><span aria-hidden="true">›</span>Les films</p>';
function card(f){
 return `<article class="films-card${f.yt?'':' films-card--vertical'}" data-film-category="${f.cat}" data-film-slug="${f.slug}"><a href="${url(f)}" class="films-card-art" aria-label="${posterName(f)}"><img src="${poster(f)}" alt="${esc(f.alt)}" width="${f.posterWidth||480}" height="${f.posterHeight||270}" loading="lazy" decoding="async"><span class="films-duration">${sourceName(f)} · ${time(f.seconds)}</span></a><div class="films-card-copy"><p class="films-kicker">${cats[f.cat]}</p><h3><a href="${url(f)}">${esc(f.title)}</a></h3><p class="films-card-summary">${esc(f.blurb)}</p>${dateLine(f)}<nav class="contact-feature contact-feature--${f.billet?'stacked':'one'} films-card-link" aria-label="Autour du film"><a href="${url(f)}" aria-label="Regarder ${esc(f.title)}">${mark}<span>Regarder la vidéo</span>${arrow}</a>${f.billet?`<a data-film-billet href="${esc(f.billet)}">${bookMark}<span>${esc(f.billetLabel||'Lire « Au milieu du gué »')}</span>${arrow}</a>`: ''}</nav></div></article>`;
}
export function catalogue(){
 const f=films[0]; const body=`${homeCrumb}<p class="films-kicker">De la route à l’écran</p><h1>Les films</h1><div class="films-intro"><p class="films-sub">Des visages croisés sur les chemins, des gestes de sculpture sur bois, des scènes de récit et de fiction interactive qui prennent vie à l’écran.</p><p class="films-sub">Chaque film d’Ahmed Marie se regarde sur sa propre page, comme une halte ouverte : selon le chemin emprunté, vous y retrouvez le passage à lire ou à écouter, la scène de jeu narratif associée ou les pièces façonnées à l’atelier.</p></div><article class="films-hero" data-film-slug="${f.slug}">${season}<a class="films-hero-art" href="${url(f)}" aria-label="${posterName(f)}"><img src="${poster(f)}" alt="${esc(f.alt)}" width="960" height="540" fetchpriority="high"><span class="films-play">${play}</span><span class="films-duration">${time(f.seconds)}</span></a><div class="films-hero-copy"><p class="films-kicker">À la une · Pèlerinage</p><h2>${esc(f.title)}</h2><p>${esc(f.blurb)}</p>${dateLine(f)}<a class="films-button" href="${url(f)}">Découvrir le film&nbsp; →</a><a href="${url(f)}#version-verticale" class="films-variant">Voir la version verticale</a></div></article><section class="films-list" aria-labelledby="films-explore"><div class="films-list-head"><h2 id="films-explore">À explorer</h2><p class="films-count" data-film-count aria-live="polite">${films.length-1} autres vidéos</p></div><div class="films-filters" aria-label="Filtrer les films"><button type="button" data-film-filter="all" aria-pressed="true">Tout</button>${Object.entries(cats).map(([k,v])=>`<button type="button" data-film-filter="${k}" aria-pressed="false">${esc(v)}</button>`).join('')}</div>${categoryGuide()}<div class="films-grid" data-film-grid>${films.slice(1).map(card).join('')}</div><p data-film-empty hidden>D’autres scènes sont en cours de montage et viendront s’ajouter à ce chemin.</p></section><nav class="contact-feature contact-feature--one" aria-label="Présentation de l’œuvre"><a href="/le-projet"><svg class="contact-feature-mark" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 5.5c2.8-.9 5.4 0 8 1.8v12c-2.6-1.8-5.2-2.7-8-1.8zm16 0c-2.8-.9-5.4 0-8 1.8v12c2.6-1.8 5.2-2.7 8-1.8z"/></svg><span>Découvrir l’œuvre dans son ensemble</span><svg class="contact-feature-arrow" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M5 12h13m-4-4 4 4-4 4"/></svg></a></nav>`;
 return shell({title:'Les films : récits filmés et cinématiques',description:'Films courts d’Ahmed Marie : récits de voyage dans les Pyrénées, sculpture sur bois et cinématiques de jeu narratif à regarder sur le site.',path:'/films/',image:'/assets/films/partage-les-films.jpg',body,script:true,
  data:{'@context':'https://schema.org','@type':'ItemList',name:'Les films d’Ahmed Marie',numberOfItems:films.length,
   itemListElement:films.map((film,i)=>({'@type':'ListItem',position:i+1,name:film.title,url:SITE_ORIGIN+url(film)}))}});
}
function player(f,variant=false){
 const vertical=!f.yt||variant;
 const kind=vertical?'films-player--vertical':'films-player--wide';
 if(!variant&&localVideo(f))return `<div class="films-player ${kind} films-player--native" data-lecteur-film data-duration="${f.seconds}"><video src="${esc(localVideo(f))}" controls playsinline preload="none" poster="${esc(playerPoster(f))}" aria-label="${esc(f.title+' : '+f.alt)}"></video></div>`;
 return `<div class="films-player ${kind} films-player--embed"><img class="films-player-poster" src="${poster(f)}" alt="${esc(f.alt)}" width="${f.posterWidth||480}" height="${f.posterHeight||270}" loading="lazy" decoding="async"><iframe src="${esc(embed(f,variant))}" title="${esc(f.title)}${variant?' · version verticale':''}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
}
const inlineGames=Object.freeze({
 'sarajevo':['/sarajevo-v31/','/sarajevo-v31/','Sarajevo'],
 'la-mansarde':['/jeu-rencontre.html','/jeu-rencontre.html?embedded=1','La rencontre'],
 'je-suis-fatigue':['/jeu-rencontre.html','/jeu-rencontre.html?embedded=1','La rencontre'],
 'le-demenagement':['/jeu-demenagement.html','/jeux/demenagement/index.html','Le déménagement'],
 'du-film-au-jeu-puis-au-recit':['/jeu-demenagement.html','/jeux/demenagement/index.html','Le déménagement'],
});
function filmGame(config){
 if(!config)return '';
 const [href,frame,title]=config;
 return `<section class="scene-bridge film-game" aria-label="Du film au jeu"><details data-film-game data-game-src="${esc(frame)}" data-game-title="${esc(title)}"><summary>${gameMark}<span>Jouer</span>${expandMark}</summary><div class="film-game-panel"><div data-film-game-slot></div><p class="film-game-status" role="status" hidden></p><nav aria-label="Options du jeu"><a href="${esc(href)}">${externalMark}<span>Ouvrir le jeu sur une page entière</span></a></nav></div></details></section>`;
}
function relatedFilmLinks(f,game){
 const links=f.links.filter(([,href])=>!game||href!==game[0]);
 const primary=game||f.shareImage?null:links.splice(f.slug==='the-guy-with-a-trolley'?1:0,1)[0];
 const row=([label,href])=>`<a href="${esc(href)}">${relatedMark(href)}<span>${esc(label)}</span>${arrow}</a>`;
 const extra=[...(f.shareImage?links.slice(1):links),projectLink];
 return `${primary?`<nav class="contact-feature contact-feature--one" aria-label="Prolonger le film">${row(primary)}</nav>`:''}<details class="films-related"><summary><svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24"><path d="M5 6h14M5 12h14M5 18h10"/></svg><span>Autres liens autour du film</span><svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></summary><nav class="contact-feature contact-feature--stacked" aria-label="Autres liens autour du film">${extra.map(row).join('')}<a class="films-source" href="${esc(source(f))}" target="_blank" rel="noopener noreferrer">${externalMark}<span>${f.yt||f.tt||f.ig?'Ouvrir sur '+sourceName(f):'Ouvrir la vidéo au format MP4'}</span>${arrow}</a></nav></details>`;
}
export function watch(f){
 const game=inlineGames[f.slug];
 const afterFilm=filmGame(game);
 const media=localVideo(f);
 const synopsis=[f.text,f.note].filter(Boolean).join(" ");
 const heading=`<p class="films-kicker">${cats[f.cat]} · ${time(f.seconds)}</p><h1>${esc(f.title)}</h1>${dateLine(f)}`;
 const blurb=`<p class="films-sub">${esc(f.blurb)}</p>`;
 const opening=media
  ? `<div class="film-projection"><div class="film-heading">${heading}</div>${player(f)}<div class="film-summary">${blurb}${filmActions(f)}${f.slug==='ahmed-numerique'?episodeFilmCTA('fr'):''}</div></div>`
  : heading+blurb+player(f)+filmActions(f);
 const body=`${opening}${afterFilm}${louise(f)}<div class="films-watch-text"><h2 class="films-context-title">À propos du film</h2><p>${esc(f.text)}</p>${f.note?`<p class="films-watch-note">${esc(f.note)}</p>`:""}${transcript(f)}${relatedFilmLinks(f,game)}${(f.yt||f.tt)&&f.ig?`<details id="version-verticale"><summary>${mark}<span>${f.yt?'Voir la version verticale':'Voir la version Instagram'}</span>${expandMark}</summary><template data-film-variant>${player(f,true)}</template><div data-film-variant-slot></div><a class="films-source" href="${esc(igURL(f))}" target="_blank" rel="noopener noreferrer">Ouvrir la version sur Instagram&nbsp; ↗</a></details>`:''}</div><nav id="tda-return" class="tda-return" aria-label="Revenir dans le site"><a class="tda-return-link" href="/films/#films-explore">${backMark}<span>Tous les films</span></a></nav>`;
 const data=filmDay(f.date)?{'@context':'https://schema.org','@type':'VideoObject',name:f.title,description:synopsis,thumbnailUrl:[SITE_ORIGIN+poster(f)],...filmMetadata(f),uploadDate:f.date,duration:iso(f.seconds),...(media?{contentUrl:SITE_ORIGIN+media}:{embedUrl:embed(f)}),url:SITE_ORIGIN+url(f)}:filmDay(f.siteDate)?{'@context':'https://schema.org','@type':'WebPage',name:f.title,url:SITE_ORIGIN+url(f),description:f.blurb,datePublished:filmDay(f.siteDate)}:null;
 return shell({title:f.watchTitle||f.title,description:f.blurb,path:url(f),image:f.shareImage?shareImage(f):poster(f),body,data,slug:f.slug,film:f});
}
export function videoSitemap(){
 return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${films.filter(f=>!f.customPage&&filmDay(f.date)).map(f=>`  <url><loc>${SITE_ORIGIN+url(f)}</loc><video:video><video:thumbnail_loc>${SITE_ORIGIN+poster(f)}</video:thumbnail_loc><video:title>${esc(f.title)}</video:title><video:description>${esc([f.text,f.note].filter(Boolean).join(" "))}</video:description>${localVideo(f)?`<video:content_loc>${SITE_ORIGIN+esc(localVideo(f))}</video:content_loc>`:`<video:player_loc>${esc(embed(f))}</video:player_loc>`}<video:duration>${f.seconds}</video:duration><video:publication_date>${f.date}</video:publication_date></video:video></url>`).join('\n')}\n</urlset>\n`;
}
export const filmsAssets=['assets/films/films.css','assets/films/films.js','assets/films/partage-les-films.jpg',...films.filter(f=>!f.customPage).map(f=>poster(f).slice(1)),'assets/films/cinematiques.css','assets/films/partager.js','assets/films/intro-ahmed.js','assets/films/lecteur.css','assets/films/lecteur.js',
 ...films.filter(f=>f.shareImage).map(f=>shareImage(f).slice(1)),...films.filter(f=>f.playerPoster).map(f=>playerPoster(f).slice(1)),...films.filter(f=>f.localVideo).map(f=>localVideo(f).slice(1))];
export async function publishFilms(output,layout=x=>x){
 await mkdir(join(output,'assets/films'),{recursive:true});
 for(const helper of ['platforms.mjs','film-dates.mjs'])await copyFile(new URL('./assets/films/'+helper,import.meta.url),join(output,'assets/films/'+helper));
 const documents=new Map([['films/index.html',catalogue()],...films.filter(f=>!f.customPage).map(f=>[`films/${f.slug}/index.html`,watch(f)])]);
 for(const [path,html] of documents){
  await mkdir(dirname(join(output,path)),{recursive:true});
  await writeFile(join(output,path),layout(html,path));
 }
 await writeFile(join(output,'sitemap-videos.xml'),videoSitemap());
 const sitemap=join(output,'sitemap.xml');
 const current=await readFile(sitemap,'utf8');
 const urls=['/films/', ...films.filter(f=>!f.customPage).map(url)];
 await writeFile(sitemap,current.replace('</urlset>',urls.map(x=>`  <url><loc>${SITE_ORIGIN+x}</loc></url>`).join('\n')+'\n</urlset>'));
 const robots=join(output,'robots.txt');
 const currentRobots=await readFile(robots,'utf8');
 if(!currentRobots.includes('/sitemap-videos.xml')) await writeFile(robots,currentRobots.trimEnd()+'\nSitemap: '+SITE_ORIGIN+'/sitemap-videos.xml\n');
}


function localizedDoubleFilm(slug,lang) {
 const base=films.find(f=>f.slug===slug), ui=filmLocales[lang];
 const [title,watchTitle,alt,blurb,text,note,links]=slug==='ahmed-numerique'?ui.ahmed:ui.episode;
 const localized=href=>{
   if(href==='/blog/podcast/un-double-numerique/')return href;
   return /^\/(?:ahmed-marie\.html|blog\/billets\/creer-son-double-numerique-ia-ecriture\/|blog\/ou-demarre-le-voyage\/|le-livre\.html|films\/ahmed-numerique\/)/.test(href)?'/'+lang+href:href;
 };
 return {...base,title,watchTitle,alt,blurb,text,note,links:base.links.map(([,href],i)=>[links[i],localized(href)])};
}
export function localizedEpisodeFilmCard(lang) {
 const f=localizedDoubleFilm('un-double-numerique',lang), ui=filmLocales[lang];
 return card(f).replaceAll(url(f),'/'+lang+url(f)).replaceAll(cats[f.cat],ui.category)
   .replace('Sur le site',ui.native).replaceAll('Regarder la vidéo',ui.watch).replaceAll('Regarder ',ui.watch+' : ')
   .replace('Accès au film',ui.watch).replace(/(<time datetime="2026-12-17">)[^<]*/,'$1'+new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'}).format(new Date(f.date)));
}
export function localizedDoubleFilmPage(slug,lang) {
 const f=localizedDoubleFilm(slug,lang), ui=filmLocales[lang], edition='/'+lang;
 let html=watch(f).replace('<html lang="fr">','<html lang="'+lang+'">')
   .replace(/(?<=")https:\/\/tectonique-des-ames\.com\/films\/(?:ahmed-numerique|un-double-numerique)\//g,w=>w.replace('/films/',edition+'/films/'))
   .replace('fr_FR',lang==='en'?'en_GB':'es_ES')
   .replace('href="/films/#films-explore"','href="'+edition+'/films/#films-explore"')
   .replace('href="/presentation.html#reperes-projet"','href="'+edition+'/presentation.html#reperes-projet"')
   .replace(episodeFilmCTA('fr'),episodeFilmCTA(lang))
   .replace('<div class="film-summary">','<div class="film-summary"><p class="films-watch-note">'+ui.original+'</p>')
   .replace(/(<time datetime="[^"]+">)[^<]*/,'$1'+new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'}).format(new Date(f.date)));
 const pairs=[
  ['À propos du film',ui.about],['Partager le film',ui.share],['Lien du film à copier',ui.copy],
  ['Lire la transcription',ui.transcript],['Autres liens autour du film',ui.more],['Ouvrir la vidéo au format MP4',ui.mp4],
  ['Comprendre les liens entre le film et le projet',ui.project],['Tous les films',ui.back],['Revenir dans le site',ui.home],
  ['Suivre les films',ui.follow],['Abonnements aux réseaux sociaux',ui.socials],['S’abonner',ui.subscribe],
  [cats[f.cat],f.cat==='play'?(lang==='en'?'Games and cutscenes':'Juegos y cinemáticas'):ui.category]
 ];
 for(const [a,b] of pairs)html=html.replaceAll(a,b);
 return html.replace('<details class="film-transcript">','<details class="film-transcript" lang="fr">');
}
