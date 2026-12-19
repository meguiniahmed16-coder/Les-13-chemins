import {filmSlug,managedFilmSource} from './platforms.mjs?v=20261216';
import {FILM_DATE_UNCONFIRMED,filmDay,filmDayLabel} from './film-dates.mjs?v=20261208-date';

const english=document.documentElement.lang.toLowerCase().startsWith('en');
const words=(en,fr)=>english?en:fr;
const openOn=network=>words('Open on ','Ouvrir sur ')+network;
const englishDate=new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'});
const grid=document.querySelector('[data-film-grid]');
const filters=Array.from(document.querySelectorAll('[data-film-filter]'));
const count=document.querySelector('[data-film-count]');
const empty=document.querySelector('[data-film-empty]');
const categoryCaption=document.querySelector('[data-film-filter-caption]');
const categoryNotes=new Map(Array.from(document.querySelectorAll('[data-film-category-note]'),node=>[node.dataset.filmCategoryNote,node.textContent.trim()]));
const cats=Object.fromEntries(filters.filter(b=>b.dataset.filmFilter!=='all').map(b=>[b.dataset.filmFilter,b.textContent.trim()]));
let activeFilter='all',featured=null;
function filterBy(id){
 const bar=document.querySelector('.films-filters'),before=bar.getBoundingClientRect().top;
 paint(id);
 const diff=bar.getBoundingClientRect().top-before;
 if(diff)window.scrollBy({top:diff,behavior:'instant'});
}
function paint(value=activeFilter){
 activeFilter=filters.some(button=>button.dataset.filmFilter===value)?value:'all';
 filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filmFilter===activeFilter)));
 if(featured){
  const all=activeFilter==='all';
  document.querySelector('.films-hero').hidden=!all;
  if(all)featured.remove();else grid.prepend(featured);
 }
 let n=0;
 for(const card of (grid?.querySelectorAll('[data-film-category]')||[])){
  card.hidden=activeFilter!=='all'&&activeFilter!==card.dataset.filmCategory;
  if(!card.hidden)n++;
 }
 if(count)count.textContent=activeFilter==='all'?n+words(n===1?' other video':' other videos',' autres vidéos'):n+words(' video',' vidéo')+(n===1?'':'s');
 if(empty)empty.hidden=n!==0;
 if(categoryCaption){const note=categoryNotes.get(activeFilter)||'';if(note!==categoryCaption.textContent)categoryCaption.textContent=note;}
}
filters.forEach(b=>b.addEventListener('click',()=>filterBy(b.dataset.filmFilter)));

const details=document.querySelector('#version-verticale');
if(details){
 const slot=details.querySelector('[data-film-variant-slot]');
 const template=details.querySelector('[data-film-variant]');
 const openForHash=()=>{if(location.hash==='#version-verticale')details.open=true;};
 const paint=()=>{if(details.open&&!slot.firstElementChild)slot.append(template.content.cloneNode(true));};
 details.addEventListener('toggle',paint);
 addEventListener('hashchange',openForHash);
 openForHash();paint();
}


const stamp=f=>Number.isSafeInteger(f.seconds)&&f.seconds>0?Math.floor(f.seconds/60)+':'+String(f.seconds%60).padStart(2,'0'):'';
const label=(f,source)=>[source.network,stamp(f)].filter(Boolean).join(' · ');
const add=(tag,cls,value)=>{
 const el=document.createElement(tag);if(cls)el.className=cls;if(value)el.textContent=value;return el;
};
function datePlaceholder(){
 const node=add('p','films-date');node.dataset.filmsDate='';return node;
}
function renderDay(container,input){
 const wrap=container.querySelector('[data-films-date]');
 if(!wrap)return;
 const day=filmDay(input);
 if(!day&&wrap.hasAttribute('data-films-site-date'))return;
 wrap.hidden=false;
 wrap.classList.toggle('films-date--unconfirmed',!day);
 if(day){const displayed=add('time','',english?englishDate.format(new Date(day+'T12:00:00Z')):filmDayLabel(day));displayed.dateTime=day;wrap.replaceChildren(displayed);}
 else wrap.textContent=words('Publication date not available',FILM_DATE_UNCONFIRMED);
}
const createAnchor=(title,path,cls)=>{
 const a=add('a',cls,title);a.href=path;return a;
};
const svg=(d,cls)=>{
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 icon.setAttribute('aria-hidden','true');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('class',cls);
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);icon.append(path);
 return icon;
};
const route=(f)=>'/films/?film='+encodeURIComponent(f.slug);
function createCard(f,source){
 const card=add('article','films-card');
 card.dataset.filmSlug=f.slug;
 const path=route(f);
 const art=createAnchor('',path,'films-card-art');
 const img=add('img','');img.alt='';img.width=480;img.height=270;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.src=source.thumbnail||'/assets/films/partage-les-films.jpg';
 art.append(img,add('span','films-duration'));
 const copy=add('div','films-card-copy');
 const name=add('h3','');name.append(createAnchor('',path));
 const nav=add('nav','contact-feature contact-feature--one films-card-link');nav.setAttribute('aria-label',words('Watch the film','Accès au film'));
 const link=createAnchor('',path);link.append(svg('M3 5h18v14H3zm7 4 5 3-5 3z','contact-feature-mark'),add('span','',words('Watch the video','Regarder la vidéo')),svg('M5 12h13m-4-4 4 4-4 4','contact-feature-arrow'));
 nav.append(link);copy.append(add('p','films-kicker'),name,add('p','films-card-summary'),datePlaceholder(),nav);card.append(art,copy);return card;
}
function updateCard(card,f,source){
 card.classList.toggle('films-card--vertical',source.vertical);
 if(source.uploaded){
  const img=card.querySelector('.films-card-art img');
  if(img){img.src=source.thumbnail;img.alt=f.title;}
 }
 card.dataset.filmCategory=f.cat;
 card.querySelector('.films-duration').textContent=label(f,source);
 card.querySelector('.films-kicker').textContent=cats[f.cat];
 card.querySelector('h3 a').textContent=f.title;
 card.querySelector('.films-card-summary').textContent=f.blurb;
 renderDay(card,f.date);
 card.querySelectorAll('a[aria-label],.films-card-art,.films-card-link a:not([data-film-billet])').forEach(a=>{const alt=a.querySelector('img')?.alt;a.setAttribute('aria-label',words('Watch ','Regarder ')+f.title+(alt?words(': ',' : ')+alt:''));});
}
let playerAssets;
function loadPlayer(){
 if(!playerAssets){
  const styles=new Promise((resolve,reject)=>{
   const href='/assets/films/lecteur.css?v=3';
   if(document.querySelector('link[href="'+href+'"]')?.sheet)return resolve();
   const css=document.createElement('link');
   css.rel='stylesheet';css.href=href;css.onload=resolve;css.onerror=reject;document.head.append(css);
  });
  playerAssets=Promise.all([import('./lecteur.js?v=3'),styles]);
 }
 return playerAssets;
}
function makePlayer(f,s){
 if(s.hosted){
  const box=add('div','films-player films-player--native '+(s.vertical?'films-player--vertical':'films-player--wide'));
  box.dataset.lecteurFilm='';box.dataset.managed='';box.dataset.duration=String(f.seconds);
  box.style.setProperty('--film-ratio',String(f.width/f.height));
  const video=add('video','');
  video.controls=true;video.playsInline=true;video.preload='none';
  video.setAttribute('aria-label',f.title);video.poster=s.thumbnail;video.src=s.url;
  box.append(video);
  loadPlayer().then(([player])=>{if(box.isConnected)player.mountFilmPlayer(box);}).catch(()=>{/* Native controls remain usable. */});
  return box;
 }
 const box=add('div','films-player films-player--embed '+(s.vertical?'films-player--vertical':'films-player--wide'));
 if(s.thumbnail){const poster=add('img','films-player-poster');poster.src=s.thumbnail;poster.alt='';poster.loading='lazy';poster.decoding='async';box.append(poster);}
 const frame=document.createElement('iframe');frame.title=f.title;frame.loading='lazy';frame.src=s.embed;
 frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
 frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';box.append(frame);return box;
}
function updateHead(f,source){
 document.title=f.title+words(' | The Tectonics of Souls',' | La Tectonique des âmes');
 const description=document.querySelector('meta[name="description"]');if(description)description.content=f.blurb;
}
function watchManaged(main,f,s){
 const keep=main.querySelector('.films-social');
 for(const e of Array.from(main.children)) if(e!==keep&&e.className!=='films-foot')e.remove();
 main.classList.add('films-watch');
 const wrap=add('section','films-managed-watch');
 const nav=add('nav','contact-feature contact-feature--one films-back');nav.setAttribute('aria-label',words('Back to the film library','Retour à la vidéothèque'));
 const back=createAnchor('',words('/en/films/#films-explore','/films/#films-explore'));
 back.append(svg('M19 12H5m5-5-5 5 5 5','contact-feature-mark'),add('span','',words('All films','Tous les films')));
 nav.append(back);
 const body=add('div','films-watch-text');
 if(f.text)body.append(add('p','',f.text));
 const source=createAnchor('',''+s.url,'films-source');
 source.target='_blank';source.rel='noopener noreferrer';
 source.append(svg('M13 5h6v6m0-6-8 8m6 0v6H5V7h6','contact-feature-mark'),add('span','',s.hosted?words('Open video','Ouvrir la vidéo'):openOn(s.network)),svg('M5 12h13m-4-4 4 4-4 4','contact-feature-arrow'));
 const links=add('nav','contact-feature contact-feature--one');links.setAttribute('aria-label',words('Film source','Source du film'));links.append(source);body.append(links);
 const project=add('p','films-watch-note');
 project.append(createAnchor(words('How this film fits into the project','Comprendre les liens entre le film et le projet'),words('/en/presentation.html#reperes-projet','/presentation.html#reperes-projet')));
 body.append(project);
 wrap.append(nav);const heading=add('div','film-heading');
 heading.append(add('p','films-kicker',[cats[f.cat],stamp(f)].filter(Boolean).join(' · ')),add('h1','',f.title),datePlaceholder());
 renderDay(heading,f.date);
 const summary=add('div','film-summary');
 if(f.blurb)summary.append(add('p','films-sub',f.blurb));
 if(s.hosted){
  const projection=add('div','film-projection');
  projection.append(heading,makePlayer(f,s),summary);wrap.append(projection);
 }else wrap.append(heading,summary,makePlayer(f,s));
 wrap.append(body);main.prepend(wrap);updateHead(f,s);
 // The clean static catalogue remains canonical to avoid indexing arbitrary query strings.
}
function overrideWatch(main,f,s){
 main.querySelector('h1').textContent=f.title;
 main.querySelector('.films-kicker').textContent=[f.categoryLabel,stamp(f)].filter(Boolean).join(' · ');
 main.querySelector('.films-sub').textContent=f.blurb;
 renderDay(main,f.date);
 const old=main.querySelector('.films-player');
 if(old.querySelector('video')?.getAttribute('src')!==s.url){
  old.dispatchEvent(new Event('unmount-film'));
  const player=makePlayer(f,s);
  old.replaceWith(player);
  if(s.hosted&&!player.closest('.film-projection')){
   const projection=add('div','film-projection');
   const head=add('div','film-heading'),summary=add('div','film-summary');
   main.querySelector('.films-kicker').before(projection);
   head.append(...main.querySelectorAll('.films-kicker,h1,.films-date'));
   summary.append(main.querySelector('.films-sub'));
   projection.append(head,player,summary);
  }
  if(s.hosted)main.querySelector('.film-transcript')?.remove();
 }
 main.querySelector('.films-watch-text > p').textContent=f.text;
 main.querySelector('.films-watch-note')?.remove();
 const a=main.querySelector('.films-watch-text a.films-source');
 if(a){a.href=s.url;const label=a.querySelector('span');if(label)label.textContent=s.hosted?words('Open video','Ouvrir la vidéo'):openOn(s.network);}
 updateHead(f,s);
}
// Keep the site's translated labels and descriptions for its original categories.
function applyCategories(main,catalog){
 const isList=main.dataset.films==='catalogue';
 let defaults={};
 try{defaults=JSON.parse(main.dataset.filmCategories||'{}');}catch{}
 if(!isList)Object.assign(cats,defaults);
 if(!catalog)return;
 const categories=catalog.categories.map(c=>({...c,label:cats[c.id]||c.label,note:categoryNotes.get(c.id)||c.note||''}));
 for(const key of Object.keys(cats))delete cats[key];
 for(const c of categories)cats[c.id]=c.label;
 if(!isList)return;
 for(const button of filters.splice(1))button.remove();
 const bar=main.querySelector('.films-filters'),guide=main.querySelector('.films-category-guide');
 const notes=guide?.querySelector('dl');
 if(guide)guide.querySelector('summary').textContent=words('Film categories','Les catégories');
 notes?.replaceChildren();
 categoryNotes.clear();
 for(const c of categories){
  const button=add('button','',c.label);
  button.type='button';button.dataset.filmFilter=c.id;
  button.addEventListener('click',()=>filterBy(c.id));
  bar.append(button);filters.push(button);
  if(!c.note)continue;
  categoryNotes.set(c.id,c.note);
  const item=add('div',''),note=add('dd','',c.note);
  note.dataset.filmCategoryNote=c.id;
  item.append(add('dt','',c.label),note);notes?.append(item);
 }
 if(guide)guide.hidden=!categoryNotes.size;
}

// Preserve the original feature as a regular card when a different film is first.
function featureCard(hero,category){
 const slug=hero.dataset.filmSlug,art=hero.querySelector('.films-hero-art');
 const card=createCard({slug},{thumbnail:art.querySelector('img').getAttribute('src')});
 card.dataset.filmCategory=category;
 card.querySelectorAll('a').forEach(a=>a.href=art.href);
 card.querySelector('.films-card-art').setAttribute('aria-label',art.getAttribute('aria-label'));
 card.querySelector('img').alt=art.querySelector('img').alt;
 card.querySelector('h3 a').textContent=hero.querySelector('h2').textContent;
 card.querySelector('.films-kicker').textContent=cats[category];
 card.querySelector('.films-card-summary').textContent=hero.querySelector('h2 + p').textContent;
 card.querySelector('.films-duration').textContent='YouTube · '+hero.querySelector('.films-duration').textContent;
 card.querySelector('[data-films-date]').replaceWith(hero.querySelector('[data-films-date]').cloneNode(true));
 return card;
}
function showFeature(hero,card){
 const original=hero.dataset.filmSlug===card.dataset.filmSlug;
 const art=hero.querySelector('.films-hero-art'),link=card.querySelector('.films-card-art'),image=link.querySelector('img');
 hero.dataset.filmSlug=card.dataset.filmSlug;
 hero.querySelector('.films-kicker').textContent=words('Featured','À la une')+' · '+cats[card.dataset.filmCategory];
 hero.querySelector('h2').textContent=card.querySelector('h3').textContent;
 hero.querySelector('h2 + p').textContent=card.querySelector('.films-card-summary').textContent;
 hero.querySelector('.films-duration').textContent=card.querySelector('.films-duration').textContent.split(' · ').at(-1);
 hero.querySelector('[data-films-date]').replaceWith(card.querySelector('[data-films-date]').cloneNode(true));
 if(!original)hero.querySelector('.films-variant')?.remove();
 art.href=link.href;
 hero.querySelector('.films-button').href=link.href;
 art.setAttribute('aria-label',link.getAttribute('aria-label')||card.querySelector('h3').textContent);
 const img=art.querySelector('img');
 img.src=image.getAttribute('src');img.alt=image.alt;
 hero.classList.toggle('films-hero--portrait',card.classList.contains('films-card--vertical'));
}
function organizeLibrary(main,accepted,catalog){
 const hero=main.querySelector('.films-hero');
 if(!hero||!grid)return;
 const remap=cat=>catalog?.redirects[cat]||cat;
 const first=featureCard(hero,remap(main.dataset.baseCategory||'route'));
 const cards=new Map([[first.dataset.filmSlug,first]]);
 for(const card of grid.querySelectorAll('[data-film-slug]')){
  const id=remap(card.dataset.filmCategory);
  card.dataset.filmCategory=id;
  if(cats[id])card.querySelector('.films-kicker').textContent=cats[id];
  cards.set(card.dataset.filmSlug,card);
 }
 const original=[...cards.keys()],added=[];
 for(const [f,s] of accepted.values()){
  if(!Object.hasOwn(cats,f.cat))continue;
  let card=cards.get(f.slug);
  if(!card){
   card=createCard(f,s);cards.set(f.slug,card);added.push(f.slug);
  }else if(english){
   card.dataset.filmCategory=f.cat;
   card.querySelector('.films-kicker').textContent=cats[f.cat];
   continue;
  }
  updateCard(card,f,s);
 }
 const slugs=[...new Set([...(catalog?.order||[]),original[0],...added,...original.slice(1)])].filter(s=>cards.has(s));
 const ordered=slugs.map(slug=>cards.get(slug));
 featured=ordered[0];
 if(catalog||accepted.has(original[0]))showFeature(hero,featured);
 grid.replaceChildren(...ordered.slice(1));
 // The DOM and its structured list expose the same sequence, including the feature.
 for(const node of document.querySelectorAll('script[type="application/ld+json"]')){
  try{
   const data=JSON.parse(node.textContent);
   if(data['@type']!=='ItemList')continue;
   data.numberOfItems=ordered.length;
   data.itemListElement=ordered.map((card,i)=>({'@type':'ListItem',position:i+1,name:card.querySelector('h3').textContent,url:card.querySelector('h3 a').href}));
   node.textContent=JSON.stringify(data).replace(/</g,'\\u003c');
  }catch{}
 }
 paint();
}


async function loadManagerFilms(){
 const main=document.querySelector('main[data-films]');
 if(!main)return;
 let result;
 try{
  const response=await fetch('/api/films',{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(8000)});
  if(!response.ok)return;
  result=await response.json();
 }catch{return;}
 if(!Array.isArray(result?.films))return;
 const accepted=new Map();
 for(const f of result.films.slice(0,200)){
  if(!f||!filmSlug(f.slug)||typeof f.title!=='string'||typeof f.blurb!=='string'||typeof f.text!=='string')continue;
  const source=managedFilmSource(f);if(source)accepted.set(f.slug,[f,source]);
 }
 const catalog=result.catalog;
 applyCategories(main,catalog);
 if(main.dataset.films!=='catalogue'){
  const entry=accepted.get(main.dataset.films);
  const base=main.dataset.baseCategory;
  const cat=entry?.[0]?.cat||catalog?.redirects[base];
  if(!cat||!Object.hasOwn(cats,cat))return;
  if(!english&&entry)overrideWatch(main,{...entry[0],categoryLabel:cats[cat]},entry[1]);
  else{
   const heading=main.querySelector('.films-kicker');
   if(heading)heading.textContent=[cats[cat],...heading.textContent.split(' · ').slice(1)].join(' · ');
  }
  return;
 }
 const current=new URLSearchParams(location.search).get('film');
 if(current&&accepted.has(current)){
  const [f,s]=accepted.get(current);if(Object.hasOwn(cats,f.cat)){watchManaged(main,f,s);return;}
 }
 organizeLibrary(main,accepted,catalog);
}
void loadManagerFilms();

for(const game of document.querySelectorAll('details[data-film-game]')){
 const slot=game.querySelector('[data-film-game-slot]'),status=game.querySelector('.film-game-status');
 const local=new URL(game.dataset.gameSrc,location.origin);
 if(local.origin!==location.origin||!['/sarajevo-v31/','/jeu-rencontre.html?embedded=1','/jeux/demenagement/index.html'].includes(local.pathname+local.search))continue;
 let slow;
 const update=()=>{
  clearTimeout(slow);
  status.hidden=true;
  if(!game.open){slot.replaceChildren();return;}
  if(slot.firstElementChild)return;
  for(const media of game.closest('main')?.querySelectorAll('video,audio')||[])media.pause();
  const frame=document.createElement('iframe');
  frame.title=words('Game: ','Jeu : ')+game.dataset.gameTitle;
  frame.allowFullscreen=true;
  frame.setAttribute('allow','fullscreen');
  frame.addEventListener('load',()=>{
   if(!frame.isConnected)return;
   clearTimeout(slow);status.hidden=true;
  },{once:true});
  slow=setTimeout(()=>{
   if(!frame.isConnected)return;
   status.textContent=words('If the game doesn’t load, try opening it in its own page.','Si le jeu ne s’affiche pas, essaie de l’ouvrir sur une page entière.');
   status.hidden=false;
  },10000);
  frame.src=local.href;
  slot.append(frame);
  requestAnimationFrame(()=>{
   if(!frame.isConnected)return;
   const nav=document.querySelector('.site-nav');
   const top=nav?.getBoundingClientRect().bottom||0;
   const y=slot.getBoundingClientRect().top+(window.scrollY||0);
   window.scrollTo({top:Math.max(0,y-Math.max(8,top+8)),behavior:'instant'});
  });
 };
 game.addEventListener('toggle',update);
 update();
}
