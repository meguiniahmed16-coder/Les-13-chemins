import {useEffect,useRef,useState,type FormEvent} from 'react';
import {EditorialLinks} from './editorial-links';
import './continuity-workshops.css';

const api='/api/admin/ateliers-continuite';
const normal=(s:string)=>s.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const clock=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'});
type Person={id:string;name:string;role:string};
type Draft={name:string;role:string;story:string;notes:string};
type Workshop={id:string;reference:Draft;draft:Draft;revision:string|null;savedAt:string|null};

async function request<T>(id?:string,payload?:object):Promise<T>{
 const response=await fetch(api+(id?'?'+new URLSearchParams({id}):''),{
  cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(13000),
  ...(payload?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{})
 });
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(result.error||'L’atelier est momentanément indisponible.');
 return result as T;
}

export default function ContinuityWorkshops(){
 const [people,setPeople]=useState<Person[]>([]),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false);
 const [problem,setProblem]=useState(''),[notice,setNotice]=useState('');
 const [workshop,setWorkshop]=useState<Workshop|null>(null),[draft,setDraft]=useState<Draft|null>(null),[wanted,setWanted]=useState('');
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const panel=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null),search=useRef<HTMLInputElement>(null),revision=useRef(0);
 const indexRun=useRef(0);
 const changed=Boolean(draft&&workshop&&JSON.stringify(workshop.draft)!==JSON.stringify(draft));
 const person=people.find(p=>p.id===wanted);
 const normalized=normal(query);
 const matches=people.filter(p=>normal(p.name+' '+p.role+' '+p.id).includes(normalized));
 async function directory(){
   const run=++indexRun.current;
   setProblem('');setBusy(true);
   try{
    const {people:list}=await request<{people:Person[]}>();
    if(indexRun.current!==run)return;
    if(!Array.isArray(list))throw Error('Le répertoire reçu est incomplet.');
    list.sort((a,b)=>a.name.localeCompare(b.name,'fr',{sensitivity:'base'})||Number(a.id)-Number(b.id));
    setPeople(list);setLoaded(true);
    const id=new URLSearchParams(location.search).get('personnage');
    if(!id||!list.some(p=>p.id===id))setBusy(false);else void select(id);
   }catch(e){if(indexRun.current===run){setProblem(e instanceof Error?e.message:'Le répertoire ne répond pas.');setBusy(false);}}
 }
 useEffect(()=>{void directory();return()=>{indexRun.current++;revision.current++;};},[]);
 useEffect(()=>{
  if(!open)return;
  search.current?.focus({preventScroll:true});
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!panel.current?.contains(e.target))setOpen(false);};
  document.addEventListener('pointerdown',outside);
  return ()=>document.removeEventListener('pointerdown',outside);
 },[open]);
 useEffect(()=>{
  if(!changed)return;
  const leave=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
  window.addEventListener('beforeunload',leave);
  return ()=>window.removeEventListener('beforeunload',leave);
 },[changed]);
 async function select(id:string){
   if(saving||id===workshop?.id)return;
   if(changed&&!window.confirm('Changer de personnage sans enregistrer les modifications ?'))return;
   const run=++revision.current;
   setOpen(false);setQuery('');setProblem('');setNotice('');setWanted(id);setBusy(true);
   setWorkshop(null);setDraft(null);
   button.current?.focus({preventScroll:true});
   try{
    const data=await request<Workshop>(id);
    if(run!==revision.current)return;
    setWorkshop(data);setDraft(data.draft);
    const url=new URL(location.href);url.searchParams.set('personnage',id);history.replaceState(null,'',url);
   }catch(e){if(run===revision.current)setProblem(e instanceof Error?e.message:'Impossible de lire la fiche.');}
   finally{if(run===revision.current)setBusy(false);}
 }
 function edit(k:keyof Draft,value:string){setDraft(d=>d?{...d,[k]:value}:d);setNotice('');}
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!draft||!workshop||saving||!changed)return;
  setProblem('');setNotice('');setSaving(true);
  try{
   const data=await request<Omit<Workshop,'reference'>>(workshop.id,{draft,revision:workshop.revision});
   setWorkshop({...workshop,...data});setDraft(data.draft);setNotice('Fiche enregistrée sur le serveur. Elle reste privée.');
  }catch(e){setProblem(e instanceof Error?e.message:'Enregistrement non confirmé.');}
  finally{setSaving(false);}
 }
 return <main className="am-unified-home am-continuity">
  <p className="am-eyebrow">Atelier et manuscrit · Espace privé</p>
  <h1>Ateliers de continuité</h1>
  <p className="am-unified-lead">Une fiche par personnage. Tu peux reprendre son histoire, préciser sa voix ou noter des pistes. Tes modifications restent privées et ne changent pas les dialogues publics.</p>
  {loaded&&<div className="am-continuity-selector" ref={panel} onKeyDown={e=>{if(e.key==='Escape'&&open){e.preventDefault();setOpen(false);button.current?.focus();}}}>
   <p className="am-eyebrow">{people.length} personnages</p>
   <button ref={button} type="button" className="am-continuity-toggle" aria-expanded={open} aria-controls="am-continuity-panel" disabled={saving} onClick={()=>setOpen(!open)}>
    <span>{person?.name||'Choisir un personnage'}</span><span aria-hidden="true">{open?'×':'⌄'}</span>
   </button>
   {open&&<div id="am-continuity-panel" className="am-continuity-panel">
    <label htmlFor="am-continuity-search">Retrouver un personnage</label>
    <input id="am-continuity-search" ref={search} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nom, rôle ou numéro" autoComplete="off"/>
    <p className="am-continuity-count" role="status">{matches.length} {matches.length===1?'résultat':'résultats'}</p>
    <ul className="am-continuity-options" aria-label="Personnages du récit">
     {matches.map(p=><li key={p.id}><button type="button" aria-current={p.id===wanted?true:undefined} onClick={()=>{if(workshop?.id===p.id){setOpen(false);button.current?.focus();}else void select(p.id);}}><strong>{p.name}</strong><small>{p.role||'Personnage du récit'} · n° {p.id}</small></button></li>)}
    </ul>
   </div>}
  </div>}
  {busy&&<p role="status">{wanted?'Ouverture de la fiche…':'Lecture du répertoire…'}</p>}
  {problem&&<div role="alert" className="am-continuity-error"><p>{problem}</p>{!busy&&(!loaded||!draft)&&<button className="am-button am-button-secondary" onClick={()=>wanted?void select(wanted):void directory()}>Réessayer</button>}</div>}
  {notice&&<p role="status">{notice}</p>}
  {workshop&&draft&&<form className="am-continuity-card" onSubmit={save} key={workshop.id}>
   <h2>{workshop.reference.name}</h2>
   <p>{workshop.savedAt?'Dernier enregistrement : '+clock.format(new Date(workshop.savedAt)):'Texte de référence · Aucune retouche enregistrée'}</p>
   <fieldset disabled={saving}>
    <label>Nom du personnage <input value={draft.name} required maxLength={180} onChange={e=>edit('name',e.target.value)}/></label>
    <label>Rôle dans le récit <input value={draft.role} maxLength={500} onChange={e=>edit('role',e.target.value)}/></label>
    <label>Texte de continuité <textarea value={draft.story} required rows={10} maxLength={28000} onChange={e=>edit('story',e.target.value)}/></label>
    <label>Notes privées : voix, liens, pistes à développer <textarea value={draft.notes} rows={4} maxLength={10000} onChange={e=>edit('notes',e.target.value)}/></label>
   </fieldset>
   <p>{changed?'Modifications non enregistrées.':'Le texte de référence est conservé.'}</p>
   <button className="am-button" type="submit" disabled={saving||!changed||!draft.name.trim()||!draft.story.trim()}>{saving?'Enregistrement…':'Enregistrer la fiche'}</button>
   <details className="am-continuity-reference"><summary>Relire le texte de référence</summary><p>{workshop.reference.story}</p></details>
  </form>}
  <EditorialLinks label="Autres ateliers" links={[{href:'/admin-blog.html?view=atelier',label:'Relecture des réponses d’Ahmed numérique',icon:'book'}]}/>
 </main>;
}
