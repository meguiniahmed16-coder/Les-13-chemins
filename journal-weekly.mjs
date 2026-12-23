import {hubRecords} from './blog-hub.mjs';
import {films} from './films-data.mjs';
const DAY=86400000, WEEK=7*DAY, FIRST=Date.parse('2026-12-08T00:00:00Z');
const site='https://tectonique-des-ames.com';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const paris=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
const iso=t=>new Date(t).toISOString().slice(0,10);
const dateKey=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)?s:Number.isFinite(Date.parse(s))?paris.format(new Date(s)):'';
const dayLabel=d=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
export const numberPath=n=>n===1?'/journal/':'/journal/numeros/'+n+'/';
export function issueNumbers(now=Date.now()){
 const today=Date.parse(paris.format(new Date(now))+'T00:00:00Z');
 const n=Math.max(1,1+Math.floor((today-FIRST-DAY)/WEEK));
 return Array.from({length:Math.min(n,5200)},(_,i)=>{const number=i+1,end=FIRST+i*WEEK;return {number,path:numberPath(number),start:iso(end-6*DAY),end:iso(end)};});
}
export function footerNumbers(now=Date.now()){const all=issueNumbers(now);return all.length<=4?all:[all[0],...all.slice(-3)];}
export function issueRows(issue,posts,additionalFilms=[]){
 const inWeek=d=>{const day=dateKey(d);return day>=issue.start&&day<=issue.end;};
 const articleRows=hubRecords('fr',posts).filter(r=>inWeek(r.date)&&/^\/blog\/(?:billets\/|podcast\/)?[a-z0-9-]+\/$/.test(r.path)).map(r=>({kind:r.category==='podcast'?'Podcast':'Billet',title:r.title,text:r.desc,path:r.path,image:r.image,alt:r.alt,date:r.date}));
 const staticFilms=new Map(films.map(f=>[f.slug,f]));
 for(const f of additionalFilms){if(f&&/^[a-z0-9-]{1,90}$/.test(f.slug||'')&&typeof f.title==='string'&&inWeek(f.date||f.siteDate))staticFilms.set(f.slug,{...staticFilms.get(f.slug),...f});}
 const filmRows=[...staticFilms.values()].filter(f=>inWeek(f.date||f.siteDate)&&/^[a-z0-9-]{1,90}$/.test(f.slug||'')).map(f=>({kind:'Film',title:f.title,text:f.blurb,path:films.some(x=>x.slug===f.slug)?'/films/'+f.slug+'/':'/films/?film='+encodeURIComponent(f.slug),image:f.posterPath?site+f.posterPath:f.poster?site+'/assets/films/'+f.poster.replace(/\.webp$/,'')+'.webp':'',alt:f.alt,date:f.date||f.siteDate}));
 return [...articleRows,...filmRows.sort((a,b)=>dateKey(b.date).localeCompare(dateKey(a.date)))];
}
const imageOK=v=>typeof v==='string'&&/^https:\/\/(?:tectonique-des-ames\.com\/assets\/|ahmed-marie-double\.meguiniahmed16\.workers\.dev\/media\/)[a-zA-Z0-9._/-]+$/.test(v);
const style='body{margin:0;background:#e8e5d9;color:#203b34;font:15px/1.5 system-ui,sans-serif}.journal-paper{box-sizing:border-box;width:min(94%,600px);margin:14px auto;background:#fbf6ea;border:1px solid #bca782}.journal-mast{text-align:center;background:#203b34;color:#fff4d8;border-bottom:4px double #c2a16a;padding:20px 16px}.journal-mast h1{font:normal clamp(27px,6vw,36px)/1.1 Georgia,serif;margin:6px 0}.journal-mast p{margin:4px 0;color:#ead0a2}.journal-kicker{font:700 11px/1.5 system-ui;letter-spacing:2px;color:#76552b;text-transform:uppercase}.journal-body{padding:clamp(15px,4vw,25px)}.journal-story{margin:0 0 20px}.journal-story h2{font:normal clamp(23px,5vw,29px)/1.2 Georgia,serif;margin:8px 0;color:#203b34}.journal-story img{display:block;width:100%;max-height:300px;object-fit:contain;background:#f3ecdc;border:1px solid #cbbb99;box-sizing:border-box;border-radius:4px}.journal-story p{font:16px/1.55 Georgia,serif;margin:8px 0}.journal-row{display:flex;align-items:center;gap:12px;padding:12px 0;border-block:1px solid #cbbb99;color:#203b34;text-decoration:none;min-height:44px;box-sizing:border-box;font-weight:650}.journal-row span:first-child{color:#76552b}.journal-row span:nth-child(2){flex:1}.journal-row+.journal-row{border-top:0}.journal-free{font-size:.87rem;color:#596357}.journal-nav{margin-top:24px}.journal-story a:focus-visible,.journal-row:focus-visible{outline:2px solid #a48042;outline-offset:3px}';
const row=(href,label,icon='▤')=>'<a class="journal-row" href="'+esc(href)+'"><span aria-hidden="true">'+icon+'</span><span>'+esc(label)+'</span><span aria-hidden="true">→</span></a>';
const page=(title,sub,path,body)=>'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203b34"><title>'+esc(title)+'</title><meta name="description" content="'+esc(sub)+'"><link rel="canonical" href="'+site+path+'"><link rel="icon" href="/favicon-tectonique.png"><style>'+style+'</style></head><body><main class="journal-paper"><header class="journal-mast"><p class="journal-kicker" style="color:#ead0a2">✦ LA TECTONIQUE DES ÂMES</p><h1>Le Journal des chemins</h1><p>'+esc(sub)+'</p></header><div class="journal-body">'+body+'<nav class="journal-nav" aria-label="Le Journal des chemins">'+row('/#journal-des-chemins','S’inscrire au Journal des chemins','✉')+row('/journal/archives/','Tous les numéros')+row('/','Revenir à l’accueil','⌂')+'</nav><p class="journal-free">Ahmed Marie · La tectonique des âmes</p></div></main></body></html>';
export function archivePage(now=Date.now()){return page('Le Journal des chemins · Archives','Tous les numéros à feuilleter','/journal/archives/',issueNumbers(now).slice().reverse().map(n=>row(n.path,'Feuilleter le numéro '+n.number+' · '+dayLabel(n.end))).join(''));}
export function issuePage(issue,rows){
 const posts=rows.filter(x=>x.kind!=='Film');const movies=rows.filter(x=>x.kind==='Film');
 const story=(e)=>'<article class="journal-story"><p class="journal-kicker">'+esc(e.kind)+'</p>'+(imageOK(e.image)?'<a href="'+esc(e.path)+'"><img src="'+esc(e.image)+'" alt="'+esc(e.alt||e.title)+'" loading="lazy" decoding="async"></a>':'')+'<h2>'+esc(e.title)+'</h2>'+(e.text?'<p>'+esc(String(e.text).slice(0,260))+'</p>':'')+row(e.path,e.kind==='Film'?'Voir le film':e.kind==='Podcast'?'Écouter le podcast':'Lire le billet',e.kind==='Film'?'▷':e.kind==='Podcast'?'♫':'▤')+'</article>';
 const copy='<p class="journal-free">Les nouvelles publiées sur le site du '+esc(dayLabel(issue.start))+' au '+esc(dayLabel(issue.end))+'. Édition web.</p>'+(posts.length?'<p class="journal-kicker">À lire et à écouter</p>'+posts.slice(0,2).map(story).join('')+posts.slice(2).map(e=>row(e.path,e.title,e.kind==='Podcast'?'♫':'▤')).join(''):'')+(movies.length?'<p class="journal-kicker">À voir</p>'+movies.slice(0,2).map(story).join('')+movies.slice(2).map(e=>row(e.path,e.title,'▷')).join(''):'')+(!rows.length?'<p>Pas de nouvelle publication cette semaine. Retrouvez les billets précédents dans le blog.</p>'+row('/blog/','Lire le blog'):'')+row(numberPath(issue.number-1),'Feuilleter le numéro '+(issue.number-1));
 return page('Le Journal des chemins · N° '+issue.number,'N° '+issue.number+' · '+dayLabel(issue.end)+' · Ahmed Marie',issue.path,copy);
}
