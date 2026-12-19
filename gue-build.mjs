import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {injectSharedNavigation} from './site-nav-build.mjs';
import {injectLegal} from './legal-build.mjs';
import {SITE_ORIGIN} from './site-origin-build.mjs';
import {paragraphs} from './gue-text.mjs';

export const billetPath='/blog/billets/au-milieu-du-gue/';
const watchPath='/films/ecrire-puis-corriger/';
const embedPath='/espace-film/au-milieu-du-gue/';
const categoryPath='/blog/carnet-d-ecriture/';
const categoryName='Carnet d’écriture';
const assets='/assets/blog/au-milieu-du-gue/';
const movie=assets+'ecrire-puis-corriger.mp4';
const thumbnail=assets+'ecrire-puis-corriger-miniature.webp';
const wide=assets+'au-milieu-du-gue-collage-lecteur.webp';
const narrow=assets+'au-milieu-du-gue-lecteur-mobile.webp';
const portrait=assets+'ahmed-marie-ecrire-puis-corriger-portrait.webp';
const share=assets+'au-milieu-du-gue-partage.jpg';
const atelierShare=assets+'au-milieu-du-gue-atelier-partage.jpg';
const socialAlt='Ahmed Marie, son manuscrit sur l’établi et une tasse de café : trois images du film Écrire, puis corriger dans le lecteur vert et laiton.';
const atelierAlt='Le manuscrit de La tectonique des âmes ouvert sur l’établi d’Ahmed Marie, devant des bagues en bois et un pot de pousses vertes.';
const filmName='Écrire, puis corriger';
const filmSeoName='Au milieu du gué — La tectonique des âmes (carnet de réécriture)';
const articleName='Au milieu du gué : réécrire La tectonique des âmes entre mémoire et fatigue';
const articleDescription='Ahmed Marie raconte la réécriture de La tectonique des âmes : réveiller les souvenirs, tenir malgré la fatigue et poursuivre au milieu du gué.';
const filmDescription='Ahmed Marie raconte le passage de l’écriture à la correction de son manuscrit, entre une pizza, un lit à faire et le doute au milieu du gué.';
const filmSeoDescription='Ahmed Marie raconte la réécriture de La tectonique des âmes, le passage de la liberté d’écrire aux contraintes de la correction et le doute au milieu du gué. Musique : Whispers of Truth (Flow Music).';
const date='2026-12-19';
const uploadDate='2026-12-19T12:25:09+01:00';
const duration=88;
const chapters=[
 ['Écrire ivre, corriger à jeun',0],
 ['Écrire où l’on veut',20],
 ['Quand vient la correction',31],
 ['Au milieu du gué : continuer la traversée',69]
];
const chapterLink=second=>watchPath+'?t='+second+'#video';
const timecode=second=>Math.floor(second/60)+':'+String(second%60).padStart(2,'0');
const abs=path=>SITE_ORIGIN+path;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const author={'@type':'Person',name:'Ahmed Marie',url:abs('/auteur.html')};
const image={'@type':'ImageObject','@id':abs(share),contentUrl:abs(share),width:1200,height:630,name:'Au milieu du gué : extrait du film dans le lecteur du site',caption:socialAlt,encodingFormat:'image/jpeg',creator:author,creditText:'Ahmed Marie'};
const atelierImage={...image,'@id':abs(atelierShare),contentUrl:abs(atelierShare),name:'Le manuscrit ouvert sur l’établi d’Ahmed Marie',caption:atelierAlt};
const video={'@type':'VideoObject','@id':abs(watchPath)+'#film',name:filmSeoName,description:filmSeoDescription,thumbnailUrl:[abs(thumbnail)],contentUrl:abs(movie),embedUrl:abs(embedPath),url:abs(watchPath),uploadDate,duration:'PT1M28S',inLanguage:'fr',width:1080,height:1920,encodingFormat:'video/mp4',isAccessibleForFree:true,author,caption:'Sous-titres français intégrés',image};
const article={'@type':'BlogPosting','@id':abs(billetPath)+'#article',headline:articleName,description:articleDescription,url:abs(billetPath),mainEntityOfPage:abs(billetPath),datePublished:date,inLanguage:'fr',author,isPartOf:{'@type':'CreativeWorkSeries',name:'La tectonique des âmes',url:abs('/')},image:atelierImage,video:{'@id':video['@id']}};
const keyMoments=chapters.map(([name,startOffset],index)=>({'@type':'Clip',name,startOffset,endOffset:chapters[index+1]?.[1]??duration,url:abs(chapterLink(startOffset))}));
const chapterNav=()=>`<nav class="gue-chapters" aria-label="Chapitres de la vidéo"><h2>Dans la vidéo</h2><ul>${chapters.map(([label,second])=>`<li><a href="${chapterLink(second)}" data-gue-chapter="${second}"><span class="gue-time">${timecode(second)}</span><span>${esc(label)}</span>${svg('arrow','M5 12h13m-4-4 4 4-4 4')}</a></li>`).join('')}</ul></nav>`;
const metadata=(isArticle)=>{
 const title=isArticle?articleName:filmSeoName, desc=isArticle?articleDescription:filmSeoDescription;
 const canonical=abs(isArticle?billetPath:watchPath);
 const cardImage=isArticle?atelierShare:share,cardAlt=isArticle?atelierAlt:socialAlt;
 return `<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="author" content="Ahmed Marie"><meta name="robots" content="max-image-preview:large, max-video-preview:-1"><link rel="canonical" href="${canonical}">
 <meta property="og:type" content="${isArticle?'article':'video.other'}"><meta property="og:url" content="${canonical}"><meta property="og:locale" content="fr_FR"><meta property="og:site_name" content="La tectonique des âmes"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${abs(cardImage)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(cardAlt)}">
 ${isArticle?`<meta property="article:published_time" content="${uploadDate}"><meta property="article:author" content="${author.url}"><meta property="article:section" content="Carnet d’écriture">`:`<meta property="og:video" content="${abs(movie)}"><meta property="og:video:type" content="video/mp4"><meta property="og:video:width" content="1080"><meta property="og:video:height" content="1920"><meta property="video:duration" content="${duration}">`}
 <meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${abs(cardImage)}"><meta name="twitter:image:alt" content="${esc(cardAlt)}">
 <script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':isArticle?[article,video]:[{...video,mainEntityOfPage:canonical,hasPart:keyMoments}]}).replace(/</g,'\\u003c')}</script>`;
};
const player=`<div class="gue-viewer am-film-preview" data-gue-viewer><div class="films-player films-player--vertical films-player--native" data-lecteur-film data-duration="${duration}"><video controls playsinline preload="none" src="${movie}" poster="${portrait}" width="1080" height="1920" aria-label="${filmName}"></video></div></div>`;
const preview=`<button class="gue-preview" type="button" data-gue-preview hidden aria-label="Lire la vidéo Écrire, puis corriger dans la page"><picture><source media="(max-width: 600px)" srcset="${narrow}"><img width="1280" height="720" src="${wide}" alt="" fetchpriority="high" decoding="async"></picture></button>`;
const iconPaths={
 book:'M4 5c3-1 5 0 8 2v12c-3-2-5-3-8-2zm16 0c-3-1-5 0-8 2v12c3-2 5-3 8-2z',
 back:'M19 12H5m5-5-5 5 5 5',
 film:'M3 5h18v14H3zm7 4 5 3-5 3z'
};
const svg=(kind,path)=>`<svg class="contact-feature-${kind}" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const editorial=(label,items)=>`<nav class="gue-footer contact-feature contact-feature--stacked" aria-label="${esc(label)}">${items.map(([href,title,icon])=>`<a href="${esc(href)}">${svg('mark',iconPaths[icon])}<span>${esc(title)}</span>${svg('arrow','M5 12h13m-4-4 4 4-4 4')}</a>`).join('')}</nav>`;
export function guePage(isArticle){
 const path=isArticle?billetPath:watchPath,filename=path.slice(1)+'index.html';
 const html=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203b33">${metadata(isArticle)}
 <link rel="icon" href="/favicon-tectonique.png"><link rel="stylesheet" href="/assets/films/lecteur.css?v=3"><link rel="stylesheet" href="/assets/navigation-editoriale.css?v=3"><link rel="stylesheet" href="${assets}gue.css"><script type="module" src="/assets/films/lecteur.js?v=episode-film1"></script>${isArticle?`<script type="module" src="${assets}preview.js"></script>`:`<script type="module" src="${assets}chapters.js"></script>`}</head>
 <body><nav class="site-nav"></nav><main class="gue${isArticle?'':' gue-watch'}"><article>
 <header class="gue-header"><p class="gue-eyebrow"><a href="${categoryPath}">${categoryName}</a></p><h1>${esc(isArticle?articleName:filmName)}</h1>${isArticle?`<p class="gue-date">Ahmed Marie · <time datetime="${date}">19 décembre 2026</time></p>`:''}</header>
 <figure class="gue-media" id="video" aria-label="Écrire, puis corriger">${isArticle?preview:''}${player}<figcaption class="gue-credit">Musique : <a href="https://www.flowmusic.app/song/5432d79d-8da1-4e58-98cb-e1870808082d">Whispers of Truth</a> · Flow Music</figcaption></figure>
 ${isArticle?`<div class="gue-copy">${paragraphs.map(x=>'<p>'+esc(x)+'</p>').join('')}</div>`:`<p class="gue-deck">${esc(filmDescription)}</p>${chapterNav()}`}
 ${editorial('Continuer la visite',isArticle?[[watchPath,'Ouvrir la page vidéo','film'],['/ahmed-marie.html#blog','Revenir au blog','back']]:[[billetPath,'Lire « Au milieu du gué »','book'],['/films/#films-explore','Tous les films','back']])}</article></main></body></html>`;
 return injectLegal(injectSharedNavigation(html,filename),filename);
}
function embedPage(){
 return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,follow"><title>${esc(filmName)} · Lecteur</title><link rel="stylesheet" href="/assets/films/lecteur.css?v=3"><link rel="stylesheet" href="${assets}gue.css"><script type="module" src="/assets/films/lecteur.js?v=episode-film1"></script></head><body class="gue-embed"><main>${player}</main></body></html>`;
}
function categoryPage(){
 const path=categoryPath.slice(1)+'index.html';
 const description='Les notes d’Ahmed Marie sur l’écriture et la réécriture de La tectonique des âmes.';
 const html=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${categoryName} | La tectonique des âmes</title><link rel="canonical" href="${abs(categoryPath)}"><meta name="description" content="${esc(description)}"><link rel="stylesheet" href="/assets/navigation-editoriale.css?v=3"><link rel="stylesheet" href="${assets}gue.css"><link rel="icon" href="/favicon-tectonique.png"></head><body><nav class="site-nav"></nav><main class="gue"><header class="gue-header"><p class="gue-eyebrow">Le blog d’Ahmed Marie</p><h1>${categoryName}</h1></header><p class="gue-deck">${esc(description)}</p><article class="gue-copy gue-category"><a href="${billetPath}" aria-label="${esc(articleName)}"><picture><source media="(max-width: 600px)" srcset="${narrow}"><img width="1280" height="720" src="${wide}" alt="" decoding="async"></picture></a><h2><a href="${billetPath}">${esc(articleName)}</a></h2><p>${esc(articleDescription)}</p></article>${editorial('Retour au blog', [['/ahmed-marie.html#blog','Revenir au blog','back']])}</main></body></html>`;
 return injectLegal(injectSharedNavigation(html,path),path);
}
function appendBefore(s,marker,html){
 if(!s.includes(marker))throw Error('Point d’insertion manquant : '+marker);
 return s.replace(marker,()=>html+marker);
}
export async function publishGue(root,output){
 const buffers=await Promise.all(Array.from({length:17},(_,i)=>readFile(join(root,'media-source/au-milieu-du-gue',String(i).padStart(2,'0')+'.bin'))));
 if(buffers.some((b,i)=>b.length!==(i===16?404840:1500000)))throw Error('Partie vidéo du billet invalide');
 const bytes=Buffer.concat(buffers);
 if(createHash('sha256').update(bytes).digest('hex')!=='815fe44d7cc772a6ed28003dc0d526d4d4afd16958a661667cae0e1c4e9c9b01')throw Error('Vidéo du billet incomplète');
 for(const [path,data] of [[movie,bytes],[billetPath+'index.html',guePage(true)],[watchPath+'index.html',guePage(false)],[categoryPath+'index.html',categoryPage()],[embedPath+'index.html',embedPage()]]){
  const dest=join(output,path.slice(1));
  await mkdir(dirname(dest),{recursive:true});await writeFile(dest,data);
 }
 for(const name of ['gue.css','preview.js','chapters.js','chapters-en.vtt','chapters-es.vtt','photo-mobile.webp',...[thumbnail,wide,narrow,portrait,share,atelierShare].map(path=>path.split('/').pop())]){
   const file=join(assets.slice(1),name);
   await copyFile(join(root,file),join(output,file));
 }
 const blogFile=join(output,'ahmed-marie.html');
 const card=`<nav class="contact-feature" aria-label="Dernier billet du carnet"><a href="${billetPath}"><svg class="contact-feature-mark" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5c3-1 5 0 8 2v12c-3-2-5-3-8-2zm16 0c-3-1-5 0-8 2v12c3-2 5-3 8-2z"/></svg><span>${esc(articleName)}</span><svg class="contact-feature-arrow" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13m-4-4 4 4-4 4"/></svg></a></nav>`;
 const blogAnchor='<div id="postPager">';
 const blog=appendBefore(await readFile(blogFile,'utf8'),blogAnchor,card);
 const categoryLink=`<a class="carnet-category" href="${categoryPath}">${categoryName} <span aria-hidden="true">↗</span></a>`;
 await writeFile(blogFile,appendBefore(blog,'<a class="carnet-category" href="#podcast">',categoryLink));
 for(const xml of ['sitemap.xml','sitemap-videos.xml']){
  const file=join(output,xml);
  const links=xml==='sitemap.xml'?[billetPath,watchPath,categoryPath].map(p=>'<url><loc>'+abs(p)+'</loc></url>').join('\n'):
    `<url><loc>${abs(watchPath)}</loc><video:video><video:thumbnail_loc>${abs(thumbnail)}</video:thumbnail_loc><video:title>${esc(filmName)}</video:title><video:description>${esc(filmDescription)}</video:description><video:content_loc>${abs(movie)}</video:content_loc><video:duration>${duration}</video:duration><video:publication_date>${uploadDate}</video:publication_date></video:video></url>`;
  await writeFile(file,appendBefore(await readFile(file,'utf8'),'</urlset>',links+'\n'));
 }
}
