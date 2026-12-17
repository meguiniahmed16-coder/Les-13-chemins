import {useEffect,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import {EditorialLink} from './editorial-links';
import './podcast-admin.css';

const endpoint='/api/admin/podcast';
type AudioInfo={key:string;ext:'mp3'|'m4a';seconds:number;size:number;};
type Episode={id:string;title:string;description:string;explicit:boolean;audio:AudioInfo|null;number:number|null;publishedAt:string|null;};
type Data={episodes:Episode[];builtIn:{title:string;href:string;number:number};builtIns?:{title:string;href:string;number:number}[];revision:string|null;part:number;limit:number;id?:string;};
type Draft={title:string;description:string;explicit:boolean;};
const empty:Draft={title:'',description:'',explicit:false};
const duration=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const date=(v:string)=>new Intl.DateTimeFormat('fr-FR',{year:'numeric',month:'long',day:'numeric',timeZone:'Europe/Paris'}).format(new Date(v));
const message=(e:unknown)=>e instanceof Error?e.message:'Le service ne répond pas. Réessaie.';
async function request<T>(path:string,init?:RequestInit):Promise<T>{
 const response=await fetch(endpoint+path,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(60000),...init});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(response.status===401?'Reconnecte-toi à l’espace d’auteur.':body.error||'Le service ne répond pas. Réessaie.');
 return body as T;
}
const post=<T,>(data:object)=>request<T>('',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
export default function Podcast(){
 const [server,setServer]=useState<Data|null>(null),[selection,select]=useState<string|null>(null);
 const [draft,setDraft]=useState<Draft>(empty),[busy,setBusy]=useState(''),[progress,setProgress]=useState<number|null>(null);
 const [error,setError]=useState(''),[note,setNote]=useState(''),[preview,setPreview]=useState(false),[confirm,setConfirm]=useState(false);
 const mounted=useRef(true);
 const current=server?.episodes.find(x=>x.id===selection);
 const mode=current?.publishedAt?'published':'draft';
 const dirty=!current?Boolean(draft.title||draft.description||draft.explicit):Object.keys(empty).some(k=>draft[k as keyof Draft]!==current[k as keyof Draft]);
 function choose(value:Episode|null){
  select(value?.id??null);setDraft(value?{title:value.title,description:value.description,explicit:value.explicit}:empty);
  setError('');setNote('');setPreview(false);setConfirm(false);
 }
 async function load(){
  setError('');setBusy('open');
  try{const b=await request<Data>('');if(mounted.current)setServer(b);}
  catch(e){if(mounted.current)setError(message(e));}
  finally{if(mounted.current)setBusy('');}
 }
 useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false}},[]);
 function update<K extends keyof Draft>(k:K,v:Draft[K]){setDraft(s=>({...s,[k]:v}));setConfirm(false);}
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!server||busy)return;
  setBusy('save');setError('');setNote('');
  try{
   const data=await post<Data>({action:'save',revision:server.revision,id:selection,...draft});const id=data.id??selection;
   setServer(data);select(id??null);
   const saved=data.episodes.find(e=>e.id===id);if(saved)setDraft({title:saved.title,description:saved.description,explicit:saved.explicit});
   setNote(mode==='published'?'Les informations de l’épisode ont été mises à jour.':'Brouillon enregistré. Il n’est pas public.');
  }catch(e){setError(message(e));}finally{setBusy('');}
 }
 async function loadAudio(event:ChangeEvent<HTMLInputElement>){
  const field=event.currentTarget,file=field.files?.[0];field.value='';
  if(!file||!server||busy||!current||current.publishedAt)return;
  setError('');setNote('');setConfirm(false);
  const ext=file.name.split('.').pop()?.toLowerCase();
  if(!ext||!['mp3','m4a'].includes(ext)||file.size<256||file.size>server.limit){setError('Choisis un fichier MP3 ou M4A de 16 Mo maximum.');return;}
  setBusy('upload');setProgress(0);setPreview(false);
  try{
   const start=await post<{upload:string;part:number}>({action:'start',revision:server.revision,id:current.id,ext,size:file.size});
   for(let pos=0,n=0;pos<file.size;pos+=start.part,n++){
    const end=Math.min(pos+start.part,file.size);
    await request('/upload/'+start.upload+'/'+n,{method:'PUT',headers:{'content-type':'application/octet-stream'},body:file.slice(pos,end)});
    setProgress(Math.round(end/file.size*100));
   }
   const data=await post<Data>({action:'finish',revision:server.revision,id:current.id,upload:start.upload});
   setServer(data);setPreview(true);setNote('Audio reçu. Écoute-le avant la mise en ligne.');
  }catch(e){setError(message(e));}finally{setBusy('');setProgress(null);}
 }
 async function publish(){
  if(!server||!current||busy||dirty||!confirm)return;
  setBusy('publish');setError('');setNote('');
  try{
   const data=await post<Data>({action:'publish',revision:server.revision,id:current.id});
   setServer(data);setConfirm(false);setNote('Épisode publié sur le site et ajouté au flux RSS.');
  }catch(e){setError(message(e));}finally{setBusy('');}
 }
 return <main className="am-podcast">
  <header className="am-podcast-heading"><div><p className="am-podcast-label">Espace d’auteur · Podcast</p><h1>La Voix des chemins</h1><p>Prépare tes épisodes ici, préécoute-les, puis ajoute-les au site et au flux RSS.</p></div><nav className="contact-feature contact-feature--one am-podcast-public" aria-label="Le podcast sur le site"><EditorialLink href="/podcast/" label="Voir la page publique" icon="external"/></nav></header>
  {note&&<p className="am-podcast-note" role="status">{note}</p>}
  {error&&<p className="am-podcast-error" role="alert">{error}</p>}
  {!server?(error?<button className="am-button" onClick={()=>void load()}>Réessayer</button>:<p role="status">Chargement des épisodes…</p>):<>
   <section className="am-podcast-card" aria-labelledby="am-podcast-catalog">
    <div className="am-podcast-catalog-title"><h2 id="am-podcast-catalog">Tes épisodes</h2><button className="am-button" type="button" disabled={!!busy} onClick={()=>choose(null)}>Nouvel épisode</button></div>
    <ul className="am-podcast-list">
     {(server.builtIns??[server.builtIn]).map(ep=><li key={ep.number}><nav className="contact-feature contact-feature--one am-podcast-published-row" aria-label={'Épisode '+ep.number}><EditorialLink href={ep.href} label={ep.number+' · '+ep.title} icon="book" meta={<small>Publié</small>}/></nav></li>)}
     {[...server.episodes].reverse().map(item=><li key={item.id}><button type="button" aria-pressed={item.id===selection} disabled={!!busy} onClick={()=>choose(item)}><span>{item.number?item.number+' · ':''}{item.title}</span><small>{item.publishedAt?'Publié':'Brouillon'}</small></button></li>)}
    </ul>
   </section>
   <section className="am-podcast-card" aria-labelledby="am-podcast-edit">
    <p className="am-podcast-label">{current?.publishedAt?'Publié le '+date(current.publishedAt):'Non publié'}</p>
    <h2 id="am-podcast-edit">{current?'Éditer l’épisode':'Nouvel épisode'}</h2>
    <form className="am-podcast-edit" onSubmit={save}>
     <label>Titre<input required maxLength={160} value={draft.title} onChange={e=>update('title',e.currentTarget.value)} disabled={!!busy}/></label>
     <label>Description<textarea rows={5} maxLength={4000} value={draft.description} onChange={e=>update('description',e.currentTarget.value)} disabled={!!busy} placeholder="Présente l’épisode et ajoute ses crédits ici."/></label>
     <label className="am-podcast-check"><input type="checkbox" checked={draft.explicit} onChange={e=>update('explicit',e.currentTarget.checked)} disabled={!!busy}/> Cet épisode contient du contenu explicite.</label>
     <button className="am-button" type="submit" disabled={!!busy||!dirty||!draft.title.trim()}>{busy==='save'?'Enregistrement…':mode==='published'?'Mettre à jour la description publique':'Enregistrer le brouillon'}</button>
    </form>
    {current&&<div className="am-podcast-audio">
     <h3>Fichier audio</h3>
     {current.audio&&<p>Fichier prêt · {current.audio.ext.toUpperCase()} · {duration(current.audio.seconds)}</p>}
     {!current.publishedAt&&<label className="am-podcast-upload"><span>{current.audio?'Remplacer l’audio du brouillon':'Envoyer un audio'}</span><input type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a" onChange={e=>void loadAudio(e)} disabled={!!busy}/><small>MP3 ou M4A · 16 Mo maximum</small></label>}
     {progress!==null&&<div role="status" className="am-podcast-progress"><progress value={progress} max={100}/><span>{progress===100?'Vérification du fichier…':progress+' % envoyé'}</span></div>}
     {current.audio&&<><button type="button" className="am-button am-podcast-quiet" onClick={()=>setPreview(x=>!x)} aria-expanded={preview}>{preview?'Fermer la préécoute':'Préécouter l’audio'}</button>{preview&&<audio key={current.audio.key} controls preload="metadata" aria-label="Préécoute de l’épisode" src={endpoint+'/preview/'+current.id+'?audio='+current.audio.key}/>}</>}
     {!current.publishedAt&&current.audio&&<div className="am-podcast-publish">
      {!confirm?<button type="button" className="am-button" disabled={!!busy||dirty||!current.description} onClick={()=>setConfirm(true)}>Préparer la publication</button>:<>
       <p>« {current.title} » sera accessible sur le site et dans le flux RSS. Les applications d’écoute le reprendront après leur prochaine mise à jour.</p>
       <button type="button" className="am-button" disabled={!!busy} onClick={()=>void publish()}>{busy==='publish'?'Publication…':'Publier l’épisode'}</button>
       <button type="button" className="am-button am-podcast-quiet" disabled={!!busy} onClick={()=>setConfirm(false)}>Annuler</button>
      </>}
      {(dirty||!current.description)&&<p>Enregistre le titre et la description avant de publier.</p>}
     </div>}
     {current.publishedAt&&<nav className="am-podcast-live contact-feature contact-feature--one" aria-label="Épisode public"><EditorialLink href={'/podcast/#episode-'+current.id} label="Voir l’épisode en ligne" icon="external"/></nav>}
    </div>}
   </section>
  </>}
 </main>;
}
