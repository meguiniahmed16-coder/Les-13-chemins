import {useEffect,useRef,useState,type FormEvent} from 'react';
import {catalogFor,filmCategory} from '../film-catalog.mjs';
import {Categories,FilmOrder,type Catalog,type Transfer} from './film-organization';
import {films as builtIns} from '../films-data.mjs';
import {FilmPreview,inspectFile,uploadFile,type LocalFilm} from './film-file';
import {getFilmSource,managedFilmSource,isShortTikTok,filmSlug} from '../assets/films/platforms.mjs';
import {fromParisScheduleInput,parisScheduleInput,parisScheduleLabel} from '../assets/films/film-dates.mjs';
import {EditorialLinks} from './editorial-links';
import './films-manager.css';

type Cat=string;
export type Film={slug:string,title:string,cat:Cat,url:string,blurb:string,text:string,seconds:number,date:string,width?:number,height?:number};
type Plan={film:Film,publishAt:string};
type Api={catalog?:Catalog,films:Film[],scheduledFilms:Plan[],revision:string|null};
const endpoint='/api/admin/films';
const byDefault:Film[]=builtIns.map(f=>({
 slug:f.slug,title:f.title,cat:f.cat as Cat,
 ...(f.localVideo?{width:f.slug==='sarajevo'?540:1080,height:f.slug==='sarajevo'?960:1920}:{}),
 url:f.localVideo?'/assets/films/'+f.localVideo:f.yt?'https://www.youtube.com/watch?v='+f.yt:f.tt?'https://www.tiktok.com/@ahmed.marie26/video/'+f.tt:'https://www.instagram.com/reel/'+f.ig+'/',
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
 const [content,setContent]=useState<Api>({films:[],scheduledFilms:[],revision:null});
 const [entry,setEntry]=useState<Film>(blank);
 const [selection,setSelection]=useState('');
 const [status,setStatus]=useState('');
 const [error,setError]=useState('');
 const [ready,setReady]=useState(false);
 const [working,setBusy]=useState(false);
 const [saving,setSaving]=useState(false);
 const busy=working||saving;
 const [preview,setPreview]=useState(false);
 const [dirty,setDirty]=useState(false);
 const [plannedFor,setPlannedFor]=useState('');
 const title=useRef<HTMLInputElement>(null);
 const form=useRef<HTMLFormElement>(null);
 const source=managedFilmSource(entry);
 const [fileMode,setFileMode]=useState(true);
 const [movie,setMovie]=useState<LocalFilm|null>(null);
 const [progress,setProgress]=useState<number|null>(null);
 const abort=useRef<AbortController|null>(null);
 const input=useRef<HTMLInputElement>(null);
 const hosted=fileMode&&source?.hosted?source:null;
 const localActive=fileMode&&!!(movie||hosted);
 const previewSource=hosted?.uploaded?hosted.url.replace('/api/film-media','/api/admin/films/media'):hosted?.url;
 const originalPoster=hosted&&!hosted.uploaded&&builtIns.find(f=>f.slug===selection)?.playerPoster;
 const notice=useRef<HTMLParagraphElement>(null);
 const sending=progress!==null;
 useEffect(()=>{
  if(sending)form.current?.querySelector('.am-film-progress')?.scrollIntoView({block:'center'});
  else if(status)notice.current?.scrollIntoView({block:'center'});
 },[sending,status]);
 useEffect(()=>()=>{if(movie)URL.revokeObjectURL(movie.src);},[movie]);
 useEffect(()=>()=>abort.current?.abort(),[]);
 function mode(value:boolean){
  if(busy||fileMode===value)return;
  setFileMode(value);setPreview(false);setError('');setStatus('');
 }
 async function pick(file?:File){
  if(!file||busy)return;
  setError('');setStatus('');setBusy(true);
  try{
   const next=await inspectFile(file);
   setMovie(next);setDirty(true);setPreview(false);
   const name=file.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim();
   setEntry(old=>({...old,title:old.title||name.slice(0,150)}));
  }catch(e){setError(e instanceof Error?e.message:'Impossible de lire la vidéo.');}
  finally{setBusy(false);if(input.current)input.current.value='';}
 }
 const known=existing.has(selection);
 const catalog:Catalog=catalogFor(content);
 const published=catalog.order.map(slug=>{
  const film=content.films.find(f=>f.slug===slug)||existing.get(slug)!;
  return {...film,cat:filmCategory(film.cat,catalog)};
 });
 async function organize(next:Catalog,transfer?:Transfer){
  if(busy)throw Error('Une modification est déjà en cours.');
  setSaving(true);setStatus('');
  const reassign=(f:Film)=>transfer&&f.cat===transfer.id?{...f,cat:transfer.to}:f;
  try{
   const body={revision:content.revision,catalog:next,films:content.films.map(reassign),
    scheduledFilms:content.scheduledFilms.map(x=>({...x,film:reassign(x.film)}))};
   const saved:Api=await request(endpoint,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
   if(!saved.catalog||!Array.isArray(saved.films)||!Array.isArray(saved.scheduledFilms))throw Error('La mise à jour n’a pas été confirmée.');
   setContent(saved);
   if(transfer)setEntry(reassign);
  }finally{setSaving(false);}
 }
 const controls={catalog,published,busy,save:organize};
 const editable=[...content.scheduledFilms.map(x=>x.film),...published];
 const ownPlan=content.scheduledFilms.find(x=>x.film.slug===selection);
 const shown=published.some(f=>f.slug===selection);
 function useSnapshot(value:Api,slug:string){
  const plan=value.scheduledFilms.find(x=>x.film.slug===slug);
  const item=filmSlug(slug)?plan?.film||value.films.find(f=>f.slug===slug)||existing.get(slug):null;
  const current=item||blank;
  setSelection(item?.slug||'');setEntry({...current,cat:filmCategory(current.cat,catalogFor(value))});setPlannedFor(plan?parisScheduleInput(plan.publishAt):'');
  setMovie(null);setFileMode(!item||!!managedFilmSource(item)?.hosted);
  setDirty(false);setPreview(false);
  return item;
 }
 function load(target=selection){
  setReady(false);setError('');setStatus('');
  return request(endpoint).then((value:Api)=>{
   if(!Array.isArray(value.films)||!Array.isArray(value.scheduledFilms))throw Error('Réponse incomplète du gestionnaire.');
   setContent(value);setReady(true);
   const item=useSnapshot(value,target);
   if(target&&!item)setError('Cette fiche n’existe plus. Choisis un film dans la liste.');
  }).catch((e:unknown)=>setError(e instanceof Error?e.message:'Impossible de charger la vidéothèque.'));
 }
 useEffect(()=>{void load(initial);},[]);
 function update<K extends keyof Film>(key:K,value:Film[K]){
  setEntry(state=>({...state,[key]:value}));setDirty(true);setStatus('');if(key==='url')setPreview(false);
 }
 function choose(f:Film|null){
  if(dirty&&!window.confirm('Abandonner les modifications non enregistrées ?'))return;
  const slug=f?.slug||'';useSnapshot(content,slug);setStatus('');setError('');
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
 async function persist(films:Film[],scheduledFilms:Plan[],feedback:string){
  const next=await request(endpoint,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({films,scheduledFilms,revision:content.revision})}) as Api;
  if(!Array.isArray(next.films)||!Array.isArray(next.scheduledFilms))throw Error('La mise à jour n’a pas pu être confirmée. Recharge avant de recommencer.');
  setContent(next);setStatus(feedback);setDirty(false);
  return next;
 }
 async function publish(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!ready)return;setBusy(true);setError('');setStatus('');
  try{
   const action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
   let publishAt:string|undefined;
   if(action==='schedule'){
    const result=fromParisScheduleInput(plannedFor);
    if(!result.publishAt)throw Error(result.error||'Choisis une date et une heure.');
    if(Date.parse(result.publishAt)<=Date.now())throw Error('Choisis une date et une heure de mise en ligne dans le futur.');
    publishAt=result.publishAt;
   }
   if(!entry.title.trim())throw Error('Indique le titre du film.');
   let uploaded=null;
   if(fileMode&&movie){
    abort.current=new AbortController();setProgress(0);
    uploaded=await uploadFile(movie,abort.current.signal,setProgress);
    abort.current=null;
   }
   const nextSource=fileMode?(uploaded?managedFilmSource(uploaded):hosted):await normalizedSource();
   if(!nextSource)throw Error('Choisis la vidéo à envoyer depuis ton appareil.');
   const duplicate=editable.find(f=>f.slug!==selection&&managedFilmSource(f)?.id===nextSource.id&&managedFilmSource(f)?.network===nextSource.network);
   if(duplicate)throw Error('Ce lien figure déjà dans « '+duplicate.title+' ».');
   const f={...entry,...uploaded,slug:selection||uniqueSlug(entry.title,editable),url:nextSource.url,title:entry.title.trim(),blurb:entry.blurb.trim(),text:entry.text.trim()};
   if(!fileMode){delete f.width;delete f.height;}
   if(!shown&&!f.date)f.date=parisScheduleInput(publishAt||new Date().toISOString()).slice(0,10);
   const otherPlans=content.scheduledFilms.filter(item=>item.film.slug!==f.slug);
   const next=publishAt
    ?await persist(content.films,[...otherPlans,{film:f,publishAt}],'Mise en ligne programmée le '+parisScheduleLabel(publishAt)+' (heure de Paris).')
    :await persist(content.films.some(item=>item.slug===f.slug)?content.films.map(item=>item.slug===f.slug?f:item):[f,...content.films],
      otherPlans,shown?'Modifications publiées.':'Film ajouté à la vidéothèque.');
   useSnapshot(next,f.slug);history.replaceState(null,'','?view=films&film='+encodeURIComponent(f.slug));
  }catch(e){setError(e instanceof Error?e.message:'Publication impossible.');
   requestAnimationFrame(()=>form.current?.querySelector('[role=alert]')?.scrollIntoView({block:'center'}));
  }
  finally{setBusy(false);setProgress(null);abort.current=null;}
 }
 async function cancelPlan(){
  if(!ownPlan||busy)return;
  if(!window.confirm(shown?'Annuler la programmation et conserver la fiche actuellement visible ?':'Annuler la programmation et retirer ce film encore privé ?'))return;
  setBusy(true);setError('');setStatus('');
  try{const next=await persist(content.films,content.scheduledFilms.filter(x=>x.film.slug!==selection),'Programmation annulée.');
   useSnapshot(next,shown?selection:'');if(!shown)history.replaceState(null,'','?view=films');
  }catch(e){setError(e instanceof Error?e.message:'Annulation impossible.');}
  finally{setBusy(false);}
 }
 async function remove(){
  if(!selection||!content.films.some(f=>f.slug===selection)||busy||ownPlan)return;
  if(!window.confirm(known?'Retrouver la version d’origine de cette fiche ?':'Retirer ce film de la vidéothèque ?'))return;
  setBusy(true);setError('');setStatus('');
  try{const next=await persist(content.films.filter(f=>f.slug!==selection),content.scheduledFilms,known?'Fiche d’origine restaurée.':'Film retiré de la vidéothèque.');
   useSnapshot(next,known?selection:'');if(!known)history.replaceState(null,'','?view=films');}
  catch(e){setError(e instanceof Error?e.message:'Modification impossible.');}
  finally{setBusy(false);}
 }
 const publicHref=known?'/films/'+selection+'/':'/films/?film='+encodeURIComponent(selection);
 return <main className="am-films-manager">
  <header className="am-films-heading"><p className="am-eyebrow">Espace d’auteur · Vidéothèque</p><h1>Les films</h1><p>Envoie un fichier pour le lire sur le site ou colle un lien YouTube, Instagram ou TikTok.</p><EditorialLinks label="Raccourcis de la vidéothèque" links={[
   {href:'/films/',label:'Voir la vidéothèque',icon:'films'},
   {href:'/admin-blog.html?view=pages&page=%2Fvideos%2F',label:'Éditer l’introduction',icon:'edit'}
  ]}/></header>
  {error&&!ready&&<p role="alert" className="am-films-error">{error}</p>}
  {status&&<p ref={notice} role="status">{status}</p>}
  {!ready?<><p role="status">{error?'Gestionnaire indisponible.':'Chargement de la vidéothèque…'}</p>{error&&<button className="am-button" onClick={()=>void load(initial)}>Réessayer</button>}</>:<>
   <div className="am-organization">
    <button className="am-jump-order" type="button" onClick={()=>document.getElementById('am-order')?.scrollIntoView({block:'start'})}>
     <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/></svg>
     Organiser les films
    </button>
    <Categories {...controls} planned={content.scheduledFilms.map(x=>x.film)}/>
   </div>
   <div className="am-films-layout">
   <form ref={form} onSubmit={publish} className="am-films-form">
    <h2>{selection?'Modifier la fiche':'Ajouter un film'}</h2>
    {ownPlan&&<p className="am-films-plan-visible"><strong>Programmé le {parisScheduleLabel(ownPlan.publishAt)}</strong><br/>{shown?'La version actuelle reste visible jusqu’à cette heure.':'Cette fiche n’est pas encore visible sur le site.'}</p>}
    <div className="am-film-modes" role="group" aria-label="Source du film">
     <button type="button" aria-pressed={fileMode} disabled={busy} onClick={()=>mode(true)}>Depuis mon appareil</button>
     <button type="button" aria-pressed={!fileMode} disabled={busy} onClick={()=>mode(false)}>Lien externe</button>
    </div>
    {fileMode?<div className="am-film-device">
      <input ref={input} hidden type="file" id="am-film-file" accept="video/mp4,video/webm,.mp4,.webm,.m4v" onChange={e=>void pick(e.target.files?.[0])} disabled={busy}/>
      <div className="am-films-actions">
       <button className="am-button" disabled={busy} type="button" onClick={()=>input.current?.click()}>{localActive?'Changer de vidéo':'Choisir une vidéo'}</button>
       {movie&&<button type="button" disabled={busy} className="am-film-reset" onClick={()=>{setMovie(null);setError('');}}>Annuler le choix</button>}
      </div>
      {movie&&<p className="am-film-name">{movie.file.name} · {(movie.file.size/1048576).toLocaleString('fr-FR',{maximumFractionDigits:1})} Mio</p>}
      <p className="am-films-hint">MP4 ou WebM, 512 Mio maximum. Pour une lecture sur le plus grand nombre de téléphones, privilégie le MP4 H.264 avec son AAC.</p>
      {movie?<FilmPreview {...movie}/>:hosted&&<FilmPreview src={previewSource} poster={hosted.uploaded?previewSource+'&poster=1':originalPoster?'/assets/films/'+originalPoster:hosted.thumbnail} width={entry.width!} height={entry.height!} seconds={entry.seconds}/>}
      {movie&&<p className="am-films-hint">L’aperçu reste sur ton appareil jusqu’au clic sur « Publier » ou « Programmer ». L’affiche, le format et la durée sont automatiques.</p>}
      {working&&progress===null&&!abort.current&&<p role="status">Vérification en cours…</p>}
    </div>:<>
    <label htmlFor="am-film-url">Lien de la vidéo</label>
    <input required id="am-film-url" type="url" maxLength={1500} placeholder="https://youtu.be/…" autoCapitalize="none" spellCheck={false} value={source?.hosted?'':entry.url} onChange={e=>update('url',e.target.value)}/>
    <div className="am-films-actions"><button type="button" className="am-button" disabled={!entry.url.trim()||source?.hosted||busy} onClick={()=>void tryPreview()}>Vérifier le lien</button>
    {source&&!source.hosted&&<span>{source.network} · lien reconnu</span>}</div>
    {preview&&source&&<EditorialLinks label="Source de la vidéo" links={[{href:source.url,label:'Ouvrir la vidéo sur '+source.network,icon:'external',external:true}]}/>}
    </>}
    {error&&<p role="alert" className="am-films-error">{error}</p>}
    <fieldset className="am-film-details" disabled={busy}>
    <label htmlFor="am-film-title">Titre</label>
    <input required ref={title} id="am-film-title" maxLength={150} value={entry.title} onChange={e=>update('title',e.target.value)}/>
    <label htmlFor="am-film-cat">Catégorie</label>
    <select id="am-film-cat" value={entry.cat} onChange={e=>update('cat',e.target.value as Cat)}>{catalog.categories.map(({id:v,label})=><option key={v} value={v}>{label}</option>)}</select>
    <label htmlFor="am-film-blurb">Présentation courte</label>
    <textarea id="am-film-blurb" maxLength={260} rows={2} value={entry.blurb} onChange={e=>update('blurb',e.target.value)}/>
    <label htmlFor="am-film-text">Texte de la fiche (facultatif)</label>
    <textarea id="am-film-text" maxLength={2000} rows={4} value={entry.text} onChange={e=>update('text',e.target.value)}/>
    <div className="am-films-fields">
     <div><label htmlFor="am-film-time">Durée en secondes</label><input id="am-film-time" type="number" min={0} max={86400} step={1} readOnly={fileMode} placeholder={fileMode?"Automatique":"Facultatif"} value={(fileMode?(movie?.seconds||hosted&&entry.seconds):entry.seconds)||''} onChange={e=>update('seconds',Number(e.target.value)||0)}/></div>
     <div><label htmlFor="am-film-date">Date affichée sous le film</label><input id="am-film-date" type="date" value={entry.date||''} onChange={e=>update('date',e.target.value)}/></div>
    </div>
    <p className="am-films-hint">Cette date sert de repère aux lecteurs. Elle ne décide pas de la mise en ligne.</p>
    <div className="am-films-actions"><button className="am-button" type="submit" value="now" disabled={busy}>{busy?'En cours…':shown?'Publier les modifications maintenant':'Publier maintenant'}</button></div>
    <fieldset className="am-films-plan">
     <legend>Programmer la mise en ligne</legend>
     <label htmlFor="am-film-plan">Date et heure de Paris</label>
     <input id="am-film-plan" type="datetime-local" value={plannedFor} onChange={e=>{setPlannedFor(e.target.value);setDirty(true);setStatus('');}}/>
     <div className="am-films-actions">
      <button className="am-button" type="submit" value="schedule" disabled={busy||!plannedFor}>{ownPlan?'Mettre à jour la programmation':'Programmer ce film'}</button>
      {ownPlan&&<button type="button" className="am-films-remove" disabled={busy} onClick={()=>void cancelPlan()}>Annuler la programmation</button>}
     </div>
    </fieldset>
    </fieldset>
    {progress!==null&&<div className="am-film-progress">
     <p role="status">{progress===100?'Enregistrement de la fiche…':'Envoi de la vidéo · '+progress+' %'}</p>
     <progress value={progress} max="100" aria-label="Envoi de la vidéo"/>
     {progress<100&&<button type="button" className="am-films-remove" onClick={()=>abort.current?.abort()}>Annuler l’envoi</button>}
    </div>}
    {shown&&<EditorialLinks label="Fiche publique du film" links={[{href:publicHref,label:'Voir la fiche',icon:'page'}]}/>}
    {!ownPlan&&selection&&content.films.some(f=>f.slug===selection)&&<button type="button" className="am-films-remove" disabled={busy} onClick={()=>void remove()}>{known?'Restaurer la fiche d’origine':'Retirer de la vidéothèque'}</button>}
   </form>
   <section className="am-films-list" aria-labelledby="am-films-index">
    <div className="am-films-actions"><h2 id="am-films-index">Vidéothèque</h2><button className="am-button" disabled={busy} onClick={()=>choose(null)}>+ Ajouter</button></div>
    {content.scheduledFilms.length>0&&<div className="am-films-planning-list">
     <h3>Films programmés</h3>
     <ul>{content.scheduledFilms.map(x=><li key={x.film.slug}><button type="button" aria-current={selection===x.film.slug?'true':undefined} onClick={()=>choose(x.film)} disabled={busy}><strong>{x.film.title}</strong><span>{parisScheduleLabel(x.publishAt)} · heure de Paris</span></button></li>)}</ul>
    </div>}
    <FilmOrder {...controls} selection={selection} choose={choose}/>
   </section>
  </div></>}
 </main>;
}
