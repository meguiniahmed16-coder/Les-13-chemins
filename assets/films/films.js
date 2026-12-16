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
let activeFilter='all';
function paint(value=activeFilter){
 activeFilter=filters.some(button=>button.dataset.filmFilter===value)?value:'all';
 filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filmFilter===activeFilter)));
 let n=0;
 for(const card of (grid?.querySelectorAll('[data-film-category]')||[])){
  card.hidden=activeFilter!=='all'&&activeFilter!==card.dataset.filmCategory;
  if(!card.hidden)n++;
 }
 if(count)count.textContent=activeFilter==='all'?n+words(n===1?' other video':' other videos',' autres vidéos'):n+words(' video',' vidéo')+(n===1?'':'s');
 if(empty)empty.hidden=n!==0;
 if(categoryCaption){const note=categoryNotes.get(activeFilter)||'';if(note!==categoryCaption.textContent)categoryCaption.textContent=note;}
}
filters.forEach(b=>b.addEventListener('click',()=>paint(b.dataset.filmFilter)));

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
 card.querySelectorAll('a[aria-label],.films-card-art,.films-card-link a').forEach(a=>{const alt=a.querySelector('img')?.alt;a.setAttribute('aria-label',words('Watch ','Regarder ')+f.title+(alt?words(': ',' : ')+alt:''));});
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
 if(main.dataset.films!=='catalogue'){
  const entry=accepted.get(main.dataset.films),category=entry&&document.querySelector('[data-film-categories]')?.getAttribute('data-film-categories');
  let all={};try{all=JSON.parse(category||'{}');}catch{}
  if(!english&&entry&&Object.hasOwn(all,entry[0].cat))overrideWatch(main,{...entry[0],categoryLabel:all[entry[0].cat]},entry[1]);
  return;
 }
 const current=new URLSearchParams(location.search).get('film');
 if(current&&accepted.has(current)){
  const [f,s]=accepted.get(current);if(Object.hasOwn(cats,f.cat)){watchManaged(main,f,s);return;}
 }
 const added=document.createDocumentFragment();
 for(const [f,s] of accepted.values()){
  if(!Object.hasOwn(cats,f.cat))continue;
  const existing=Array.from(grid.querySelectorAll('[data-film-slug]')).find(el=>el.dataset.filmSlug===f.slug);
  const isHero=main.querySelector('.films-hero')?.dataset.filmSlug===f.slug;
  // The management feed is French; do not overwrite reviewed English copy.
  if(english&&(existing||isHero))continue;
  if(!existing&&isHero){
   const hero=main.querySelector('.films-hero');
   hero.querySelector('h2').textContent=f.title;hero.querySelector('.films-hero-copy > p:nth-of-type(2)').textContent=f.blurb;
   renderDay(hero,f.date);hero.querySelector('.films-hero-art').setAttribute('aria-label','Regarder '+f.title+(hero.querySelector('img')?.alt?' : '+hero.querySelector('img').alt:''));hero.querySelector('.films-duration').textContent=stamp(f);
  }else{
   const card=existing||createCard(f,s);updateCard(card,f,s);if(!existing)added.append(card);
  }
 }
 grid.prepend(added);paint();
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
