import {useEffect,useRef,useState,type FormEvent} from 'react';
import {films as builtIns,cats} from '../films-data.mjs';
import {getFilmSource,isShortTikTok,filmSlug} from '../assets/films/platforms.mjs';
import {EditorialLinks} from './editorial-links';
import './films-manager.css';

type Cat=keyof typeof cats;
type Film={slug:string,title:string,cat:Cat,url:string,blurb:string,text:string,seconds:number,date:string};
type Api={films:Film[],revision:string|null};
const endpoint='/api/admin/films';
const byDefault:Film[]=builtIns.map(f=>({
 slug:f.slug,title:f.title,cat:f.cat as Cat,
 url:f.yt?'https://www.youtube.com/watch?v='+f.yt:f.tt?'https://www.tiktok.com/@ahmed.marie26/video/'+f.tt:'https://www.instagram.com/reel/'+f.ig+'/',
 blurb:f.blurb,text:f.text,seconds:f.seconds,date:f.date?.slice(0,10)||'',
}));
const existing=new Map(byDefault.map(f=>[f.slug,f]));
const initial=new URLSearchParams(location.search).get('film')||'';
const blank:Film={slug:'',title:'',cat:'play',url:'',blurb:'',text:'',seconds:0,date:''};
function fromTitle(title:string){
 return title.toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75).replace(/-$/,'');
}
function uniqueSlug(title:string,films:Film[]){
 const base=fromTitle(title)||'film';let slug=base;let suffix=2;
 while(existing.has(slug)||films.some(f=>f.slug===slug))slug=base+'-'+suffix++;
 return slug;
}
async function request(url:string,options:RequestInit={}){
 const r=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000),...options});
 const body=await r.json().catch(()=>({}));
 if(r.status===401)throw Error('Ta session a expiré. Reconnecte-toi puis recharge le gestionnaire.');
 if(r.status===409)throw Error('La vidéothèque vient de changer dans un autre onglet. Recharge-la avant de publier.');
 if(!r.ok)throw Error(typeof body.error==='string'?body.error:'La vidéothèque ne répond pas. Réessaie dans un instant.');
 return body;
}
export default function Films(){
 const [content,setContent]=useState<Api>({films:[],revision:null});
 const [entry,setEntry]=useState<Film>(blank);
 const [selection,setSelection]=useState('');
 const [status,setStatus]=useState('');
 const [error,setError]=useState('');
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [preview,setPreview]=useState(false);
 const [dirty,setDirty]=useState(false);
 const title=useRef<HTMLInputElement>(null);
 const form=useRef<HTMLFormElement>(null);
 const source=getFilmSource(entry.url);
 const known=existing.has(selection);
 const editable=[...content.films.filter(f=>!existing.has(f.slug)),...byDefault.map(f=>content.films.find(x=>x.slug===f.slug)||f)];
 function load(target=selection){
  setReady(false);setError('');setStatus('');
  return request(endpoint).then((value:Api)=>{
   if(!Array.isArray(value.films))throw Error('Réponse incomplète du gestionnaire.');
   setContent(value);setReady(true);
   const item=filmSlug(target)?value.films.find(f=>f.slug===target)||existing.get(target):null;
   setSelection(item?.slug||'');setEntry(item||blank);setDirty(false);setPreview(false);
   if(target&&!item)setError('Cette fiche n’existe plus. Choisis un film dans la liste.');
  }).catch((e:unknown)=>setError(e instanceof Error?e.message:'Impossible de charger la vidéothèque.'));
 }
 useEffect(()=>{void load(initial);},[]);
 function update<K extends keyof Film>(key:K,value:Film[K]){
  setEntry(state=>({...state,[key]:value}));setDirty(true);setStatus('');if(key==='url')setPreview(false);
 }
 function choose(f:Film|null){
  if(dirty&&!window.confirm('Abandonner les modifications non enregistrées ?'))return;
  const slug=f?.slug||'';setSelection(slug);setEntry(f||blank);setDirty(false);setPreview(false);setStatus('');setError('');
  history.replaceState(null,'','?view=films'+(slug?'&film='+encodeURIComponent(slug):''));
  requestAnimationFrame(()=>{title.current?.focus();form.current?.scrollIntoView({block:'nearest'});});
 }
 async function normalizedSource(){
  const local=getFilmSource(entry.url);
  if(local)return local;
  if(!isShortTikTok(entry.url))throw Error('Colle le lien d’une vidéo YouTube, d’un Reel Instagram ou d’une vidéo TikTok.');
  const result=await request(endpoint+'/resolve?url='+encodeURIComponent(entry.url.trim()));
  const resolved=getFilmSource(result.url);
  if(resolved?.network==='TikTok')return resolved;
  throw Error('TikTok ne donne pas accès à ce lien court. Ouvre la vidéo sur TikTok puis copie son adresse complète.');
 }
 async function tryPreview(){
  setError('');setBusy(true);
  try{const s=await normalizedSource();update('url',s.url);setPreview(true);}
  catch(e){setError(e instanceof Error?e.message:'Impossible d’ouvrir l’aperçu.');}
  finally{setBusy(false);}
 }
 async function persist(films:Film[],feedback:string){
  const next=await request(endpoint,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({films,revision:content.revision})}) as Api;
  if(!Array.isArray(next.films))throw Error('La mise à jour n’a pas pu être confirmée. Recharge avant de recommencer.');
  setContent(next);setStatus(feedback);setDirty(false);
  return next;
 }
 async function publish(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!ready)return;setBusy(true);setError('');setStatus('');
  try{
   const nextSource=await normalizedSource();
   const duplicate=editable.find(f=>f.slug!==selection&&getFilmSource(f.url)?.id===nextSource.id&&getFilmSource(f.url)?.network===nextSource.network);
   if(duplicate)throw Error('Ce lien figure déjà dans « '+duplicate.title+' ».');
   const f={...entry,slug:selection||uniqueSlug(entry.title,editable),url:nextSource.url,title:entry.title.trim(),blurb:entry.blurb.trim(),text:entry.text.trim()};
   if(!f.title)throw Error('Indique le titre du film.');
   await persist(selection?content.films.some(item=>item.slug===selection)?content.films.map(item=>item.slug===selection?f:item):[f,...content.films]:[f,...content.films],selection?'Modifications publiées.':'Film ajouté à la vidéothèque.');
   setSelection(f.slug);setEntry(f);history.replaceState(null,'','?view=films&film='+encodeURIComponent(f.slug));
  }catch(e){setError(e instanceof Error?e.message:'Publication impossible.');}
  finally{setBusy(false);}
 }
 async function remove(){
  if(!selection||!content.films.some(f=>f.slug===selection)||busy)return;
  if(!window.confirm(known?'Retrouver la version d’origine de cette fiche ?':'Retirer ce film de la vidéothèque ?'))return;
  setBusy(true);setError('');setStatus('');
  try{await persist(content.films.filter(f=>f.slug!==selection),known?'Fiche d’origine restaurée.':'Film retiré de la vidéothèque.');
   setEntry(existing.get(selection)||blank);if(!known){setSelection('');history.replaceState(null,'','?view=films');}setPreview(false);setDirty(false);}
  catch(e){setError(e instanceof Error?e.message:'Modification impossible.');}
  finally{setBusy(false);}
 }
 const publicHref=known?'/videos/'+selection+'/':'/videos/?film='+encodeURIComponent(selection);
 return <main className="am-films-manager">
  <header className="am-films-heading"><p className="am-eyebrow">Espace d’auteur · Vidéothèque</p><h1>Les films</h1><p>Ajoute une vidéo depuis YouTube, Instagram ou TikTok. Elle reste consultable depuis le site.</p><EditorialLinks label="Raccourcis de la vidéothèque" links={[
   {href:'/videos/',label:'Voir la vidéothèque',icon:'films'},
   {href:'/admin-blog.html?view=pages&page=%2Fvideos%2F',label:'Éditer l’introduction',icon:'edit'}
  ]}/></header>
  {error&&<p role="alert" className="am-films-error">{error}</p>}
  {status&&<p role="status">{status}</p>}
  {!ready?<><p role="status">{error?'Gestionnaire indisponible.':'Chargement de la vidéothèque…'}</p>{error&&<button className="am-button" onClick={()=>void load(initial)}>Réessayer</button>}</>:<div className="am-films-layout">
   <form ref={form} onSubmit={publish} className="am-films-form">
    <h2>{selection?'Modifier la fiche':'Ajouter un film'}</h2>
    <label htmlFor="am-film-url">Lien de la vidéo</label>
    <input required id="am-film-url" type="url" maxLength={1500} placeholder="https://youtu.be/…" autoCapitalize="none" spellCheck={false} value={entry.url} onChange={e=>update('url',e.target.value)}/>
    <div className="am-films-actions"><button type="button" className="am-button" disabled={!entry.url.trim()||busy} onClick={()=>void tryPreview()}>Vérifier le lien</button>
    {source&&<span>{source.network} · lien reconnu</span>}</div>
    {preview&&source&&<EditorialLinks label="Source de la vidéo" links={[{href:source.url,label:'Ouvrir la vidéo sur '+source.network,icon:'external',external:true}]}/>}
    <label htmlFor="am-film-title">Titre</label>
    <input required ref={title} id="am-film-title" maxLength={150} value={entry.title} onChange={e=>update('title',e.target.value)}/>
    <label htmlFor="am-film-cat">Catégorie</label>
    <select id="am-film-cat" value={entry.cat} onChange={e=>update('cat',e.target.value as Cat)}>{Object.entries(cats).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select>
    <label htmlFor="am-film-blurb">Présentation courte</label>
    <textarea id="am-film-blurb" maxLength={260} rows={2} value={entry.blurb} onChange={e=>update('blurb',e.target.value)}/>
    <label htmlFor="am-film-text">Texte de la fiche (facultatif)</label>
    <textarea id="am-film-text" maxLength={2000} rows={4} value={entry.text} onChange={e=>update('text',e.target.value)}/>
    <div className="am-films-fields">
     <div><label htmlFor="am-film-time">Durée en secondes</label><input id="am-film-time" type="number" min={0} max={43200} step={1} placeholder="Facultatif" value={entry.seconds||''} onChange={e=>update('seconds',Number(e.target.value)||0)}/></div>
     <div><label htmlFor="am-film-date">Date de publication</label><input id="am-film-date" type="date" value={entry.date||''} onChange={e=>update('date',e.target.value)}/></div>
    </div>
    <div className="am-films-actions"><button className="am-button" disabled={busy}>{busy?'En cours…':selection?'Publier les modifications':'Publier ce film'}</button>
    </div>
    {selection&&<EditorialLinks label="Fiche publique du film" links={[{href:publicHref,label:'Voir la fiche',icon:'page'}]}/>}
    {selection&&content.films.some(f=>f.slug===selection)&&<button type="button" className="am-films-remove" disabled={busy} onClick={()=>void remove()}>{known?'Restaurer la fiche d’origine':'Retirer de la vidéothèque'}</button>}
   </form>
   <section className="am-films-list" aria-labelledby="am-films-index">
    <div className="am-films-actions"><h2 id="am-films-index">Films publiés</h2><button className="am-button" disabled={busy} onClick={()=>choose(null)}>+ Ajouter</button></div>
    <ul>{editable.map(f=><li key={f.slug}><button type="button" aria-current={selection===f.slug?'true':undefined} onClick={()=>choose(f)} disabled={busy}><strong>{f.title}</strong><span>{getFilmSource(f.url)?.network||''} · {cats[f.cat]}</span></button></li>)}</ul>
   </section>
  </div>}
 </main>;
}
