import {useEffect,useId,useRef,useState} from 'react';
import './blog-placements.css';

type Target={key:string;page:string;label:string;slot:string;slotLabel:string;rows:string[]};
type Registry={targets:Target[];revision:string|null;maxRows:number};
const url='/api/admin/billets-en-vitrine';
async function request(signal:AbortSignal,body?:{key:string;rows:string[];revision:string|null}){
 const response=await fetch(url,{method:body?'PUT':'GET',signal,cache:'no-store',credentials:'same-origin',...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Object.assign(Error(data.error||'Les emplacements ne sont pas disponibles.'),{status:response.status});
 return data;
}
export default function BlogPlacements({post,published,disabled}:{post:string;published:boolean;disabled:boolean}){
 const uid=useId(),[open,setOpen]=useState(false),[registry,setRegistry]=useState<Registry|null>(null);
 const [page,setPage]=useState(''),[choice,setChoice]=useState(''),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const pending=useRef<AbortController|null>(null);
 async function load(signal:AbortSignal){
  setError('');
  try{
   const data=await request(signal);
   if(signal.aborted)return;
   if(!Array.isArray(data.targets))throw Error('Liste des emplacements indisponible.');
   setRegistry(data);
  }catch(e){if(!signal.aborted)setError(e instanceof Error?e.message:'Impossible de lire les emplacements.');}
 }
 useEffect(()=>{
  if(!open)return;
  const abort=new AbortController();void load(abort.signal);
  return ()=>abort.abort();
 },[open]);
 useEffect(()=>()=>pending.current?.abort(),[]);
 function retry(){
  const abort=new AbortController();pending.current?.abort();pending.current=abort;
  void load(abort.signal);
 }
 async function save(target:Target,rows:string[],message:string){
  if(!registry||busy||disabled)return;
  const abort=new AbortController();pending.current?.abort();pending.current=abort;
  setBusy(true);setError('');setNotice('');
  try {
   const result=await request(abort.signal,{key:target.key,rows,revision:registry.revision});
   if(abort.signal.aborted)return;
   setRegistry(current=>current?{...current,revision:result.revision,targets:current.targets.map(x=>x.key===target.key?{...x,rows:result.rows}:x)}:current);
   setNotice(message);
  }catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Impossible de modifier l’emplacement.');}
  finally{if(!abort.signal.aborted)setBusy(false);}
 }
 function move(target:Target,delta:number){
  const next=target.rows.slice(),i=next.indexOf(post),j=i+delta;
  if(i<0||j<0||j>=next.length)return;
  [next[i],next[j]]=[next[j],next[i]];
  void save(target,next,'Ordre mis à jour.');
 }
 const targets=registry?.targets||[];
 const pages=[...new Map(targets.map(t=>[t.page,t.label]))].sort((a,b)=>a[1].localeCompare(b[1],'fr'));
 const selected=targets.find(t=>t.key===choice);
 const alreadyOnPage=targets.some(t=>t.page===page&&t.rows.includes(post));
 const frozen=busy||disabled;
 return <details className="amb-place" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>Afficher ce billet ailleurs sur le site</summary>
  <div className="amb-place-body">
   <p>Ajoute une carte qui renvoie au billet. Le texte reste à sa seule adresse.</p>
   {!published&&<p>Tu pourras ajouter le billet lorsqu’il sera en ligne.</p>}
   {!registry&&!error&&open&&<p role="status">Ouverture des emplacements…</p>}
   {registry&&<>
    <div className="amb-place-picker">
     <label htmlFor={uid+'-page'}>Page<select id={uid+'-page'} value={page} disabled={frozen||!published} onChange={event=>{const path=event.target.value;setPage(path);setChoice(path?(targets.find(t=>t.page===path&&t.slot!=='intro')?.key||''):'');}}>
      <option value="">Choisir une page</option>{pages.map(([path,label])=><option key={path} value={path}>{label}</option>)}
     </select></label>
     <label htmlFor={uid+'-position'}>Emplacement<select id={uid+'-position'} value={choice} disabled={!page||frozen||!published} onChange={event=>setChoice(event.target.value)}>
      <option value="">Choisir un emplacement</option>{targets.filter(t=>t.page===page).map(t=><option key={t.key} value={t.key}>{t.slotLabel}</option>)}
     </select></label>
     <button type="button" className="amb-button amb-button-secondary" disabled={!selected||frozen||!published||alreadyOnPage||selected.rows.length>=registry.maxRows} onClick={()=>selected&&void save(selected,[...selected.rows,post],'Billet ajouté à « '+selected.label+' ».')}>Insérer le billet</button>
    </div>
    {alreadyOnPage&&<p>Ce billet figure déjà sur cette page. Retire d’abord son lien si tu veux le déplacer.</p>}
    {selected&&selected.rows.length>=registry.maxRows&&!alreadyOnPage&&<p>Cet emplacement contient déjà {registry.maxRows} billets.</p>}
    {targets.some(t=>t.rows.includes(post))&&<ul className="amb-place-list" aria-label="Où ce billet est affiché">
     {targets.filter(t=>t.rows.includes(post)).map(t=>{
      const i=t.rows.indexOf(post);
      return <li key={t.key}>
       <div><a href={t.page} target="_blank" rel="noopener noreferrer">{t.label} ↗</a><small>{t.slotLabel} · {i+1}/{t.rows.length}</small></div>
       <div className="amb-place-actions">
        <button type="button" disabled={frozen||i===0} aria-label={'Monter sur '+t.label} title="Monter" onClick={()=>move(t,-1)}>↑</button>
        <button type="button" disabled={frozen||i===t.rows.length-1} aria-label={'Descendre sur '+t.label} title="Descendre" onClick={()=>move(t,1)}>↓</button>
        <button type="button" disabled={frozen} aria-label={'Retirer de '+t.label} onClick={()=>void save(t,t.rows.filter(id=>id!==post),'Billet retiré de « '+t.label+' ».')}>Retirer</button>
       </div>
      </li>;
     })}
    </ul>}
   </>}
   {error&&<div className="amb-place-error" role="alert">{error} <button type="button" className="amb-button amb-button-secondary" disabled={frozen} onClick={retry}>Recharger</button></div>}
   {notice&&<p role="status">{notice}</p>}
  </div>
 </details>;
}
