import {protectMachineTranslation} from './locales/no-machine-translation.mjs';
import {withAlternateLinks} from './locales/alternate-links.mjs';
import {nextFromPrior,harmonizePrior} from './confiance-render.mjs';
import {hubPaths,fillHub} from './blog-hub.mjs';
import {latestHomePost} from './home-latest.mjs';
import {issueNumbers,footerNumbers,issueRows,issuePage,archivePage} from './journal-weekly.mjs';
import {blogReadingLinks} from './blog-reading-links.js';
import {doubleArticlePath,episodeFilmCTA} from './locales/episode-film.mjs';
import { coverHTML, normalizeCover, parseStored, plainDoc, renderDoc, otherBilletsHTML } from './blog-content.js';

import { blogArticlePath, defaultBlogDescription, FEATURE_POST_ID, readBlogSEO } from './double-backend/blog-seo.js';

const SITE = 'https://tectonique-des-ames.com';
const WORKER = 'https://ahmed-marie-double.meguiniahmed16.workers.dev';
const BLOG = '/ahmed-marie.html', DIALOGUES = '/dialogues.html';
const BLOG_SITEMAP='/sitemap-billets.xml';
const AUTHOR=SITE+'/auteur.html';
const author={'@type':'Person','@id':AUTHOR+'#ahmed-marie',name:'Ahmed Marie',url:AUTHOR};
const SAFE_CURSOR = /^[a-zA-Z0-9+/_=-]{1,288}$/;
const SAFE_ID = /^[a-zA-Z0-9_-]{1,100}$/;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
const dateFormatter = new Intl.DateTimeFormat('fr-FR', {dateStyle:'long', timeZone:'Europe/Paris'});
const shownDate = date => Number.isFinite(Date.parse(date)) ? dateFormatter.format(new Date(date)) : '';
const block = (html, marker, replacement) => html.replace(marker, () => replacement);
const asString = (v, max) => typeof v === 'string' ? v.slice(0,max) : '';
const postsOnly = posts => posts.filter(p => p && SAFE_ID.test(asString(p.id,101)) &&
  (p.status===undefined||p.status==='published') && !(Date.parse(p.published_at)>Date.now()) && typeof p.title === 'string' && p.title.trim() && typeof p.body === 'string');
const articlePath = post => blogArticlePath(post);
const iso = value => typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():'';
const jsonLD = value => '<script type="application/ld+json">'+JSON.stringify(value).replace(/[<>&]/gu,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))+'</script>';
function postParts(post){
 const rawBody=asString(post.body,50_000);
 let body, cover='',image=null;
 try { body=renderDoc(parseStored(post.content_json,plainDoc(rawBody)),WORKER+'/media/'); }
 catch { body=renderDoc(plainDoc(rawBody)); }
 body=body.replace(/<(\/?)h1(?=[ >])/g,'<$1h2');
 try {
  const visual=normalizeCover(parseStored(post.cover_json));
  if(visual){cover=coverHTML(visual,WORKER+'/media/');image={url:WORKER+'/media/'+visual.src.slice(7),alt:visual.alt.trim(),caption:visual.caption.trim()};}
 } catch {}
 const display=asString(post.display_date,10);
 const published=/^\d{4}-\d{2}-\d{2}$/.test(display)?display:asString(post.published_at,30);
 const date=shownDate(published)?'<time datetime="'+esc(published)+'">'+esc(shownDate(published))+'</time>':'';
 return {rawBody,body,cover,date,image};
}
function articleMeta(post,parts,card=null){
 const seo=readBlogSEO(post.content_json);
 return {
  title:card?.title||seo.title||asString(post.title,200)+' — Le blog d’Ahmed Marie',
  description:card?.description||seo.description||defaultBlogDescription(parts.rawBody)||'Un billet d’Ahmed Marie.',
  url:SITE+articlePath(post),type:'article',image:card?.image||parts.image,
  socialTitle:card?.socialTitle,socialDescription:card?.socialDescription,keywords:card?.keywords||[],
  published:iso(post.published_at),modified:[iso(post.updated_at),iso(card?.updatedAt)].sort().at(-1)
 };
}
const bookMark='<svg class="contact-feature-mark" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 5.5c2.8-.9 5.4 0 8 1.8v12c-2.6-1.8-5.2-2.7-8-1.8zm16 0c-2.8-.9-5.4 0-8 1.8v12c2.6-1.8 5.2-2.7 8-1.8z"/></svg>';
const rightMark='<svg class="contact-feature-arrow" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M5 12h13m-4-4 4 4-4 4"/></svg>';
const voyagePath=articlePath({id:FEATURE_POST_ID});
export function featuredBilletHTML(template,posts){
 return block(template,'<!-- autres-billets -->',otherBilletsHTML({id:FEATURE_POST_ID},posts));
}

export function articleHTML(template,post,posts=[],card=null){
 const title=asString(post.title,200), parts=postParts(post), meta=articleMeta(post,parts,card);
 if(articlePath(post)==='/blog/billets/lenteur-chemin-de-compostelle/')meta.description=meta.description.replace('Conseil 1/10 · Guide du pèlerin vagabond','Conseil n° 1 du Guide du pèlerin vagabond');
 if(articlePath(post)==='/blog/billets/lenteur-chemin-de-compostelle/')parts.body=nextFromPrior(parts.body,'fr');
 const richClass=readBlogSEO(post.content_json).slug==='creer-son-double-numerique-ia-ecriture'?' blog-rich-literary':'';
 const readingLinks=blogReadingLinks(parts.body,post,posts);
 const more=otherBilletsHTML(post,posts,readingLinks.find(link=>link.rel==='prev'));
 const commentHref=BLOG+'?billet='+encodeURIComponent(post.id)+'#commentaires';
 const remark='<svg class="contact-feature-mark" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 5h16v12H9l-5 4zm4 4h8m-8 4h6"/></svg>';
 const nextLinks=[...readingLinks.filter(link=>link.rel!=='prev'),{href:commentHref,label:'Commenter ce billet',mark:remark}].map(link=>'<a href="'+esc(link.href)+'">'+(link.mark||bookMark)+'<span>'+esc(link.label)+'</span>'+rightMark+'</a>').join('');
 let html=block(template,'<!-- billet-public -->','<main class="public-billet"><article aria-labelledby="titre-billet">'+
  '<header class="billet-header"><p class="billet-kicker">Le carnet d’Ahmed Marie</p>'+
  '<h1 id="titre-billet">'+esc(title)+'</h1><p class="billet-date"><a href="/auteur.html" rel="author">Ahmed Marie</a>'+(parts.date?' · '+parts.date:'')+'</p></header>'+parts.cover+
  '<div class="blog-body blog-rich'+richClass+'">'+parts.body+'</div>'+(blogArticlePath(post)===doubleArticlePath?episodeFilmCTA('fr'):'')+'<nav class="billet-links contact-feature contact-feature--stacked" aria-label="Après la lecture">'+
  nextLinks+'</nav>'+more+'</article></main>');
 // The template gets the consent-aware script at build time; its report path
 // must be this particular billet, never the template path or a request query.
 const publicPath=articlePath(post);
 if(/^\/blog\/(?:billets\/)?[a-z0-9-]+\/$/.test(publicPath)){
  html=html.replace('data-ga4-path="/blog/billets/article.html"',()=>`data-ga4-path="${publicPath}"`);
 }
 const structured={'@context':'https://schema.org','@type':'BlogPosting',headline:title,description:meta.description,inLanguage:'fr-FR',
  mainEntityOfPage:{'@type':'WebPage','@id':meta.url},author,publisher:author,isPartOf:{'@type':'Blog',name:'Le carnet d’Ahmed Marie',url:SITE+BLOG},
  ...(meta.published?{datePublished:meta.published}:{}),
  ...(meta.modified&&meta.modified>=meta.published?{dateModified:meta.modified}:{}),
  ...(meta.keywords?.length?{keywords:meta.keywords}:{}),
  ...((parts.image||meta.image)?{image:{'@type':'ImageObject',url:(parts.image||meta.image).url,...((parts.image||meta.image).caption?{caption:(parts.image||meta.image).caption}:{}),...((parts.image||meta.image).alt?{description:(parts.image||meta.image).alt}:{})}}:{})};
 if(articlePath(post)==='/blog/billets/lenteur-chemin-de-compostelle/')html=harmonizePrior(html,'fr');
 return block(metadata(html,meta),'</head>',jsonLD(structured)+'<meta name="site-editor-page" content="'+esc(articlePath(post))+'"><meta name="site-editor-post" content="'+esc(post.id)+'"><script type="module" src="/site-context-editor.js?v=20261211-page-bas"></script></head>');
}

function metadata(html, {title, description, url, type='website', image, published, modified,socialTitle,socialDescription,keywords=[]}) {
  html = block(html, /<title>[^<]*<\/title>/, '<title>'+esc(title)+'</title>');
  html = html.replace(/<meta name="description" content="[^"]*">\s*/i, '').replace(/<link rel="canonical" href="[^"]*">\s*/i, '').replace(/<meta property="og:(?:title|description|url|type)" content="[^"]*">\s*/gi, '');
  if(type==='article')html=html.replace(/<meta (?:name|property)="(?:og:image[^"]*|twitter:(?:card|title|description|image[^"]*)|article:(?:published_time|modified_time|tag))" content="[^"]*">\s*/gi,'');
  const tags=[
    ['name','description',description],['property','og:title',socialTitle||title],
    ['property','og:description',socialDescription||description],['property','og:url',url],['property','og:type',type]
  ];
  if(type==='article'){
   tags.push(['property','og:locale','fr_FR'],['name','twitter:card',image?'summary_large_image':'summary'],['name','twitter:title',socialTitle||title],['name','twitter:description',socialDescription||description]);
   if(image){tags.push(['property','og:image',image.url],['name','twitter:image',image.url]);if(image.alt)tags.push(['property','og:image:alt',image.alt],['name','twitter:image:alt',image.alt]);if(image.width&&image.height)tags.push(['property','og:image:width',image.width],['property','og:image:height',image.height]);if(image.type)tags.push(['property','og:image:type',image.type]);}
   for(const keyword of keywords)tags.push(['property','article:tag',keyword]);
   if(published)tags.push(['property','article:published_time',published]);
   if(modified&&modified>=published)tags.push(['property','article:modified_time',modified]);
  }
  return block(html, '</head>', tags.map(([kind,key,value])=>'<meta '+kind+'="'+key+'" content="'+esc(value)+'">').join('')+
  '<link rel="canonical" href="'+esc(url)+'"></head>');
}

async function publicData(fetcher, url, init) {
  // Never send cookies, invitation codes, user headers or a credential.
  const r = await fetcher(url, {...init, cache:'no-store', redirect:'error', signal:AbortSignal.timeout(6000)});
  if (!r.ok || !r.headers.get('content-type')?.includes('application/json')) throw Error('Editorial service unavailable');
  const chunks = [];
  let size = 0;
  const reader = r.body?.getReader();
  if (!reader) throw Error('No editorial response');
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 2_500_000) { await reader.cancel(); throw Error('Editorial response too large'); }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function blogHTML(template, posts, requested) {
  const available = postsOnly(posts);
  const exact = available.find(p=>p.id === requested);
  const post = exact || available[0];
  const baseMeta = {title:'Le blog d’Ahmed Marie et Ahmed numérique — Carnet & IA',
    description:'Billets d’Ahmed Marie, dialogues avec son double numérique IA nourri de ses manuscrits et retours d’atelier : un espace vivant entre écriture et rencontre.',
    url:SITE+BLOG};
  if (!post) return metadata(template,baseMeta);

  const items = available.map(p=>'<li><a href="'+articlePath(p)+'" data-post-id="'+esc(p.id)+'"'+
    (p===post?' aria-current="true"':'')+'>'+esc(asString(p.title,200))+'</a></li>').join('');
  const list = '<nav class="blog-public-links" aria-label="Billets publiés"><ul>'+items+'</ul></nav>';
  const parts=postParts(post);let {body}=parts;const {cover,date}=parts;
  if(articlePath(post)==='/blog/billets/lenteur-chemin-de-compostelle/')body=body.replace('Conseil 1/10 · Guide du pèlerin vagabond','Conseil n° 1 du Guide du pèlerin vagabond');
  let html = block(template,'<nav class="blog-public-links" aria-label="Billets publiés"></nav>',list);
  html = block(html,'<div id="postBanner"></div>','<div id="postBanner">'+cover+'</div>');
  html = block(html,'<p class="blog-date" id="postDate"></p>','<p class="blog-date" id="postDate">'+date+'</p>');
  html = block(html,/<h2 id="postTitle">[^<]*<\/h2>/,'<h2 id="postTitle">'+esc(asString(post.title,200))+'</h2>');
  html = block(html,/<div id="postBody" class="blog-body blog-rich">[\s\S]*?<\/div>(?=<div id="postPager")/,'<div id="postBody" class="blog-body blog-rich">'+body+'</div>');
  html=block(html,'<!-- carnet-autres-billets -->',otherBilletsHTML(post,available));
  return metadata(html, exact ? articleMeta(post,parts) : baseMeta);
}

const message = (kind,speaker,text) => '<article class="dialogue-message '+kind+'"><h2 class="dialogue-speaker">'+speaker+'</h2><p class="dialogue-text">'+esc(asString(text,50_000))+'</p></article>';
export function dialoguesHTML(template, data, cursor) {
  if (!Array.isArray(data.dialogues)) throw Error('Invalid public dialogue list');
  const blocks = data.dialogues.slice(0,10).map(section=>{
    if (!section || !Array.isArray(section.turns)) return '';
    const turns = section.turns
      .filter(t=>t && typeof t.prompt==='string' && typeof t.response==='string')
      .map(t=>message('human','Ahmed Marie',t.prompt)+message('digital','Ahmed numérique',t.response)).join('');
    if (!turns) return '';
    const time = shownDate(section.date);
    return (time ? '<div class="dialogue-day"><time datetime="'+esc(section.date)+'">'+esc(time)+'</time></div>' : '')+turns;
  }).join('');
  const next = SAFE_CURSOR.test(asString(data.next,289)) ? data.next : '';
  let html = block(template,/<section id="dialogueFeed"[^>]*><\/section>/,
    '<section id="dialogueFeed" aria-label="Dialogue entre Ahmed Marie et Ahmed numérique" data-server-rendered="true"'+
    (next?' data-next="'+esc(next)+'"':'')+'>'+blocks+'</section>');
  html = block(html,/<p id="dialogueStatus" role="status">[\s\S]*?<\/p>/,
    '<p id="dialogueStatus" role="status">'+(blocks?'':'Aucun dialogue publié sur cette page.')+'</p>');
  if (next) html = block(html,'<a id="dialogueMore" hidden>Lire la suite du dialogue</a>',
    '<a id="dialogueMore" href="'+DIALOGUES+'?after='+encodeURIComponent(next)+'">Lire la suite du dialogue</a>');
  return metadata(html,{
    title:'Ahmed Marie et Ahmed numérique — Les dialogues publiés',
    description:'Les échanges choisis, relus et publiés par Ahmed Marie entre l’auteur de La tectonique des âmes et son double numérique.',
    url:SITE+DIALOGUES+(cursor?'?after='+encodeURIComponent(cursor):'')
  });
}

export function editorialHandler(templates, fetcher=fetch, shareLookup=async()=>null) {
  return async request => {
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    const url = new URL(request.url);
    const journalResponse=(html,status=200)=>new Response(request.method==='HEAD'?null:protectMachineTranslation(html,url.pathname),{status,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
    if(url.pathname==='/api/journal/numeros')return new Response(request.method==='HEAD'?null:JSON.stringify({issues:footerNumbers()}),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
    if(/^\/journal\/archives\/?$/.test(url.pathname))return journalResponse(archivePage());
    const journalMatch=url.pathname.match(/^\/journal\/numeros\/(\d{1,4})\/?$/);
    if(journalMatch){
      const issue=issueNumbers().find(x=>x.number===Number(journalMatch[1]));
      if(!issue)return journalResponse('<h1>Numéro pas encore disponible</h1><a href="/journal/archives/">Les archives</a>',404);
      if(issue.number===1||url.pathname!==issue.path)return new Response(null,{status:301,headers:{location:SITE+issue.path}});
      try{
        const data=await publicData(fetcher,WORKER+'/blog',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
        if(!Array.isArray(data.posts))throw Error('Invalid public posts');
        let extra=[];try{const f=await publicData(fetcher,SITE+'/api/films',{});if(Array.isArray(f.films))extra=f.films;}catch{}
        return journalResponse(issuePage(issue,issueRows(issue,postsOnly(data.posts),extra)));
      }catch{return journalResponse('<h1>Le Journal des chemins</h1><p>Les nouvelles de la semaine sont momentanément indisponibles.</p><a href="/journal/archives/">Les archives</a>',503);}
    }
    if(url.pathname==='/api/blog/dernier-billet'){
      const l=url.searchParams.get('lang')||'fr';if(!['fr','en','es'].includes(l))return new Response(null,{status:400});
      try{const data=await publicData(fetcher,WORKER+'/blog',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});if(!Array.isArray(data.posts))throw Error('Invalid public posts');const rec=latestHomePost(l,postsOnly(data.posts));return new Response(request.method==='HEAD'?null:JSON.stringify(rec),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});}catch{return new Response(null,{status:503,headers:{'retry-after':'120'}});}
    }
    const hubLang=Object.keys(hubPaths).find(l=>url.pathname.replace(/\/$/,'')===hubPaths[l].slice(0,-1));
    if(hubLang&&templates.blogHub?.[hubLang]){
      if(url.pathname!==hubPaths[hubLang])return new Response(null,{status:301,headers:{location:SITE+hubPaths[hubLang]+url.search}});
      let posts=null;
      try{const data=await publicData(fetcher,WORKER+'/blog',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});if(Array.isArray(data.posts))posts=postsOnly(data.posts);}catch{}
      const page=fillHub(templates.blogHub[hubLang],hubLang,posts);
      return new Response(request.method==='HEAD'?null:protectMachineTranslation(page,url.pathname),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
    }
    const blog = /^\/ahmed-marie(?:\.html)?\/?$/.test(url.pathname);
    const article = url.pathname.match(/^\/blog\/billets\/([a-zA-Z0-9_-]{1,100})\/?$/);
    const feature = templates.feature && url.pathname.replace(/\/$/,'')===voyagePath.slice(0,-1);
    const sitemap = url.pathname===BLOG_SITEMAP;
    if (!blog && !article && !feature && !sitemap && !/^\/dialogues(?:\.html)?\/?$/.test(url.pathname)) return new Response(null,{status:404});
    const headers = {'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
    const reply = (html,status=200,extra={}) => {
      // The final canonical can differ from the request (e.g. ?billet=...).
      // Match the canonical, and never advertise translations on error responses.
      if(status===200 && !sitemap){
        const canonical=/<link rel="canonical" href="([^"]+)">/i.exec(html)?.[1];
        const row=templates.languageRows?.find(({fr})=>SITE+fr===canonical);
        html=withAlternateLinks(html,row);
      }
      return new Response(request.method==='HEAD'?null:sitemap?html:protectMachineTranslation(html,url.pathname),{status,headers:{...headers,...extra}});
    };
    if(feature&&url.pathname!==voyagePath)return new Response(null,{status:301,headers:{location:SITE+voyagePath+url.search}});
    const staticPath=article&&'/blog/billets/'+article[1]+'/';
    if(staticPath&&Object.hasOwn(templates.staticBillets||{},staticPath)){
      if(url.pathname!==staticPath)return new Response(null,{status:301,headers:{location:SITE+staticPath+url.search}});
      return reply(templates.staticBillets[staticPath]);
    }
    if (sitemap||article||feature) {
      try {
        const data = await publicData(fetcher,WORKER+'/blog',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
        if(!Array.isArray(data.posts))throw Error('Invalid public post list');
        const available=postsOnly(data.posts);
        if(feature){
         let page=featuredBilletHTML(templates.feature,available);
         const post=available.find(p=>p.id===FEATURE_POST_ID);let card=null;
         if(post)try{card=await shareLookup(post.id);}catch{}
         if(card&&post){
           const meta=articleMeta(post,postParts(post),card);
           page=metadata(page,meta);
           page=page.replace(/<script type="application\/ld\+json">([^<]+)<\/script>/g,(m,raw)=>{try{const data=JSON.parse(raw);if(data['@type']!=='BlogPosting')return m;data.description=meta.description;data.dateModified=meta.modified;data.keywords=meta.keywords;return jsonLD(data);}catch{return m;}});
         }
         return reply(page);
        }
        if(sitemap){
          const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
            [...new Set([...Object.keys(templates.staticBillets||{}),...available.map(articlePath)])].map(path=>'<url><loc>'+esc(SITE+path)+'</loc></url>').join('')+'</urlset>';
          return reply(xml,200,{'content-type':'application/xml; charset=utf-8'});
        }
        const post=available.find(p=>p.id===article[1]) || available.find(p=>readBlogSEO(p.content_json).slug===article[1]);
        if(!post)return reply('<!doctype html><html lang="fr"><meta charset="utf-8"><title>Billet introuvable</title><p><a href="'+BLOG+'#blog">Revenir au carnet</a></p></html>',404,{'x-robots-tag':'noindex'});
        if(post.id===FEATURE_POST_ID||url.pathname!==articlePath(post))return new Response(null,{status:301,headers:{location:SITE+articlePath(post)+url.search}});
        let card=null;try{card=await shareLookup(post.id);}catch{}
        return reply(articleHTML(templates.article,post,available,card));
      }catch{ if(feature)return reply(featuredBilletHTML(templates.feature,[])); return reply('<!doctype html><html lang="fr"><meta charset="utf-8"><title>Le carnet</title><p><a href="'+BLOG+'#blog">Revenir au carnet</a></p></html>',503,{'retry-after':'120'}); }
    }
    if (blog) {
      try {
        const data = await publicData(fetcher,WORKER+'/blog',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
        if (!Array.isArray(data.posts)) throw Error('Invalid public post list');
        const requested = url.searchParams.get('billet');
        return reply(blogHTML(templates.blog,data.posts,requested));
      } catch { return reply(blogHTML(templates.blog,[],null)); }
    }
    const cursor = url.searchParams.get('after') || '';
    if (cursor && !SAFE_CURSOR.test(cursor)) return reply(templates.dialogues,404,{'x-robots-tag':'noindex'});
    try {
      const data = await publicData(fetcher,WORKER+'/dialogues'+(cursor?'?after='+encodeURIComponent(cursor):''));
      return reply(dialoguesHTML(templates.dialogues,data,cursor));
    } catch { return reply(templates.dialogues,503,{'retry-after':'120'}); }
  };
}

