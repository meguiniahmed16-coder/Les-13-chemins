import { coverHTML, parseStored, plainDoc, renderDoc } from './blog-content.js';

const SITE = 'https://tectonique-des-ames.com';
const WORKER = 'https://ahmed-marie-double.meguiniahmed16.workers.dev';
const BLOG = '/ahmed-marie.html', DIALOGUES = '/dialogues.html';
const SAFE_CURSOR = /^[a-zA-Z0-9+/_=-]{1,288}$/;
const SAFE_ID = /^[a-zA-Z0-9_-]{1,100}$/;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
const dateFormatter = new Intl.DateTimeFormat('fr-FR', {dateStyle:'long', timeZone:'Europe/Paris'});
const shownDate = date => Number.isFinite(Date.parse(date)) ? dateFormatter.format(new Date(date)) : '';
const block = (html, marker, replacement) => html.replace(marker, () => replacement);
const asString = (v, max) => typeof v === 'string' ? v.slice(0,max) : '';

function metadata(html, {title, description, url}) {
  html = block(html, /<title>[^<]*<\/title>/, '<title>'+esc(title)+'</title>');
  html = html.replace(/<meta name="description" content="[^"]*">\s*/i, '').replace(/<link rel="canonical" href="[^"]*">\s*/i, '').replace(/<meta property="og:(?:title|description|url|type)" content="[^"]*">\s*/gi, '');
  return block(html, '</head>', [
    ['name','description',description],['property','og:title',title],
    ['property','og:description',description],['property','og:url',url],['property','og:type','website'],
  ].map(([kind,key,value])=>'<meta '+kind+'="'+key+'" content="'+esc(value)+'">').join('')+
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
  const available = posts.filter(p => p && SAFE_ID.test(asString(p.id,101)) &&
    typeof p.title === 'string' && p.title.trim() && typeof p.body === 'string');
  const exact = available.find(p=>p.id === requested);
  const post = exact || available[0];
  const baseMeta = {title:'Le blog et Ahmed numérique — Ahmed Marie',
    description:'Lisez le blog d’Ahmed Marie et ses dialogues avec un double numérique : une expérience littéraire qui rend visible le rôle de l’intelligence artificielle.',
    url:SITE+BLOG};
  if (!post) return metadata(template,baseMeta);

  const items = available.map(p=>'<li><a href="'+BLOG+'?billet='+encodeURIComponent(p.id)+'#billet"'+
    (p===post?' aria-current="true"':'')+'>'+esc(asString(p.title,200))+'</a></li>').join('');
  const list = '<nav class="blog-public-links" aria-label="Billets publiés"><ul>'+items+'</ul></nav>';
  const rawBody = asString(post.body,50_000);
  let body, cover = '';
  try { body = renderDoc(parseStored(post.content_json,plainDoc(rawBody)),WORKER+'/media/'); }
  catch { body = renderDoc(plainDoc(rawBody)); }
  try { cover = coverHTML(parseStored(post.cover_json),WORKER+'/media/'); } catch {}
  const display = asString(post.display_date,10);
  const published = /^\d{4}-\d{2}-\d{2}$/.test(display) ? display : asString(post.published_at,30);
  const date = shownDate(published) ? '<time datetime="'+esc(published)+'">'+esc(shownDate(published))+'</time>' : '';
  let html = block(template,'<nav class="blog-public-links" aria-label="Billets publiés"></nav>',list);
  html = block(html,'<div id="postBanner"></div>','<div id="postBanner">'+cover+'</div>');
  html = block(html,'<p class="blog-date" id="postDate"></p>','<p class="blog-date" id="postDate">'+date+'</p>');
  html = block(html,/<h2 id="postTitle">[^<]*<\/h2>/,'<h2 id="postTitle">'+esc(asString(post.title,200))+'</h2>');
  html = block(html,/<div id="postBody" class="blog-body blog-rich">[\s\S]*?<\/div>(?=<div id="postPager")/,'<div id="postBody" class="blog-body blog-rich">'+body+'</div>');
  return metadata(html, exact ? {
    title:asString(post.title,200)+' — Le blog d’Ahmed Marie',
    description:rawBody.replace(/\s+/gu,' ').trim().slice(0,170) || baseMeta.description,
    url:post.id==='ou-demarre-le-voyage' ? SITE+'/blog/ou-demarre-le-voyage/' : SITE+BLOG+'?billet='+encodeURIComponent(post.id)
  } : baseMeta);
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

export function editorialHandler(templates, fetcher=fetch) {
  return async request => {
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    const url = new URL(request.url);
    const blog = /^\/ahmed-marie(?:\.html)?\/?$/.test(url.pathname);
    if (!blog && !/^\/dialogues(?:\.html)?\/?$/.test(url.pathname)) return new Response(null,{status:404});
    const headers = {'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
    const reply = (html,status=200,extra={}) => new Response(request.method==='HEAD'?null:html,{status,headers:{...headers,...extra}});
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
