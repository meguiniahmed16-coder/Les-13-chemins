import {useEffect,useRef,useState} from 'react';
import {editionHtml} from './journal-mail.mjs';
import {journalSelection,journalPresentation,MAX_EDITORIAL_ITEMS} from './journal-selection.mjs';
import {applyEdits,JournalVisual,ReadonlyStory,type Entry,type Override} from './journal-visual';

const api='/api/admin/journal-edition';
const kindOrder=['Billet','Film','Création','Image'];
type Draft={subject:string;intro:string;welcome:string;ids:string[]|null;interval:string;date:string;time:string;edits?:Record<string,Override>;excludedWeeklyIds?:string[]};
type Bundle={draft:Draft;revision:string|null;savedAt:string|null;candidates:Entry[];unavailable:string[]};
const calendar='https://dashboard.emailoctopus.com/campaigns';
const automation='https://dashboard.emailoctopus.com/automations';
const parisDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
const scheduleLabel=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'});
async function read(body?:object){
 const response=await fetch(api,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(19000),...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||!data.draft)throw Error(data.error||'Le brouillon est momentanément indisponible.');
 return data;
}
function downloadHtml(markup:string,name:string){
 const url=URL.createObjectURL(new Blob([markup],{type:'text/html;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export default function JournalEdition(){
 const [bundle,setBundle]=useState<Bundle|null>(null);
 const [draft,setDraft]=useState<Draft|null>(null);
 const [problem,setProblem]=useState(''),[notice,setNotice]=useState('');
 const [saving,setSaving]=useState(false),[busy,setBusy]=useState(true);
 const [preview,setPreview]=useState(false),[narrow,setNarrow]=useState(true),[welcome,setWelcome]=useState(false);
 const [pick,setPick]=useState('');
 const previewPanel=useRef<HTMLElement>(null);
 const version=useRef(0);
 async function load(){
  const request=++version.current;
  setBusy(true);setProblem('');
  try{const data:Bundle=await read();if(request===version.current){setBundle(data);setDraft(data.draft);}}
  catch(e){if(request===version.current)setProblem(e instanceof Error?e.message:'Impossible de charger le brouillon.');}
  finally{if(request===version.current)setBusy(false);}
 }
 useEffect(()=>{void load();return()=>{version.current++;};},[]);
 useEffect(()=>{if(preview){previewPanel.current?.focus();}},[preview]);
 if(!bundle||!draft)return <section className="am-journal-card"><h2>Prochain numéro</h2>{busy?<p role="status">Le brouillon se charge…</p>:<><p role="alert">{problem}</p><button className="am-button am-button-secondary" onClick={()=>void load()}>Réessayer</button></>}</section>;
 const current=draft;
 const omitted=current.excludedWeeklyIds||[];
 const ids=journalSelection(bundle.candidates,current.ids,omitted);
 const source=new Map(bundle.candidates.map(item=>[item.id,item]));
 const edits=current.edits||{};
 const contents=ids.flatMap(id=>{const entry=source.get(id);return entry?applyEdits(entry,edits,source):[];});
 const missing=ids.length-contents.length;
 const remaining=bundle.candidates.filter(e=>!ids.includes(e.id));
 const dirty=JSON.stringify(bundle.draft)!==JSON.stringify(current);
 const change=(patch:Partial<Draft>)=>{setDraft({...current,...patch});setNotice('');};
 const move=(i:number,offset:number)=>{
  const next=ids.slice();if(i+offset<0||i+offset>=next.length)return;
  [next[i],next[i+offset]]=[next[i+offset],next[i]];change({ids:next});
 };
 function insert(from:string,before:string|null){
  if(from===before||!ids.includes(from)||(before!==null&&!ids.includes(before)))return;
  const order=ids.filter(id=>id!==from);
  order.splice(before===null?order.length:order.indexOf(before),0,from);
  if(order.some((id,i)=>id!==ids[i]))change({ids:order});
 }
 function modify(id:string,patch:Override){
  const next={...edits,[id]:{...edits[id],...patch}};
  for(const key of ['title','text','photo'] as const)if(next[id][key]===undefined)delete next[id][key];
  if(!Object.keys(next[id]).length)delete next[id];
  change({ids,edits:next});
 }
 function remove(id:string){
  const next={...edits};delete next[id];
  // An intentional removal stays removed when the source list is refreshed.
  const exclude=source.get(id)?.kind==='Billet'?[...new Set([...omitted,id])]:omitted;
  change({ids:ids.filter(x=>x!==id),edits:next,excludedWeeklyIds:exclude});
 }
 async function save(){
  if(saving||!bundle)return;
  setSaving(true);setProblem('');setNotice('');
  try{
   const next=await read({draft:current,revision:bundle.revision});
   setBundle({...bundle,...next});setDraft(next.draft);setNotice('Brouillon et réglages enregistrés. Aucun envoi programmé.');
  }catch(e){setProblem(e instanceof Error?e.message:'Le brouillon n’a pas pu être enregistré.');}
  finally{setSaving(false);}
 }
 function show(w:boolean){setWelcome(w);if(preview)setTimeout(()=>previewPanel.current?.focus(),0);setPreview(true);}
 async function exportMail(w:boolean){
  if(!w&&!contents.length){setProblem('Ajoute au moins une rubrique au numéro.');return;}
  if(w&&!current.welcome.trim()){setProblem('Écris un mot de bienvenue avant de l’exporter.');return;}
  const markup=editionHtml(w?'Bienvenue dans le Journal des chemins':current.subject,w?current.welcome:current.intro,w?[]:contents);
  try{await navigator.clipboard.writeText(markup);setNotice('HTML copié. Colle-le dans l’éditeur HTML d’EmailOctopus. Aucun message envoyé.');}
  catch{downloadHtml(markup,w?'bienvenue-journal.html':'prochain-journal.html');setNotice('Fichier HTML téléchargé. Aucun message envoyé.');}
 }
 const planned=current.date&&scheduleLabel.format(new Date(current.date+'T12:00:00Z'));
 return <section className="am-journal-card am-edition" aria-labelledby="am-edition-title">
  <h2 id="am-edition-title">Prochain numéro</h2>
  <p>La sélection reprend tous les billets publiés dans les 7 derniers jours. Les deux premiers ont un aperçu ; les suivants apparaissent sous forme de liens. Tu peux modifier l’ordre ou retirer un billet.</p>
  {bundle.unavailable.length>0&&<p role="status">Certaines sources ne répondent pas : {bundle.unavailable.join(', ')}. Une rubrique temporairement absente n’est pas effacée du brouillon.</p>}
  {problem&&<p role="alert" className="am-journal-error">{problem}</p>}
  {notice&&<p role="status">{notice}</p>}
  <fieldset disabled={saving} className="am-edition-fields"><legend>Composer le numéro</legend>
   <JournalVisual ids={ids} source={source} overrides={edits} subject={current.subject} intro={current.intro} disabled={saving}
    onHeading={(field,value)=>change({[field]:value})} onEdit={modify} onMove={move} onDrop={insert} onRemove={remove}/>
   <label>Ajouter une rubrique <select aria-label="Ajouter une rubrique" value={pick} onChange={e=>setPick(e.target.value)}><option value="">Choisir parmi les nouveautés</option>{kindOrder.map(kind=><optgroup label={kind} key={kind}>{remaining.filter(entry=>entry.kind===kind).map(entry=><option key={entry.id} value={entry.id}>{entry.title}</option>)}</optgroup>)}</select></label>
   <div className="am-journal-actions">
    <button className="am-button am-button-secondary" type="button" disabled={!pick||!remaining.some(e=>e.id===pick)||ids.length>=MAX_EDITORIAL_ITEMS} onClick={()=>{change({ids:[...ids,pick],excludedWeeklyIds:omitted.filter(id=>id!==pick)});setPick('');}}>Ajouter au numéro</button>
    <button className="am-button am-button-secondary" type="button" onClick={()=>{if(!Object.keys(edits).length||window.confirm('Revenir à la sélection automatique et retirer les retouches des rubriques ?'))change({ids:null,edits:{},excludedWeeklyIds:[]});}}>Revenir à la sélection automatique</button>
   </div>
  </fieldset>
  <div className="am-journal-actions">
   <button className="am-button" type="button" onClick={()=>show(false)} aria-expanded={preview&&!welcome}>Prévisualiser la prochaine newsletter</button>
   <button className="am-button am-button-secondary" type="button" disabled={saving||!dirty||!current.subject.trim()} onClick={()=>void save()}>{saving?'Enregistrement…':'Enregistrer le brouillon'}</button>
   <button className="am-button am-button-secondary" type="button" disabled={saving} onClick={()=>{if(!dirty||window.confirm('Recharger les nouveautés et abandonner les modifications non enregistrées ?'))void load();}}>Actualiser les nouveautés</button>
  </div>
  {preview&&<section ref={previewPanel} tabIndex={-1} className="am-edition-view" aria-label={welcome?'Aperçu du mot de bienvenue':'Aperçu du prochain numéro'}>
   <div className="am-journal-actions" role="group" aria-label="Format de l’aperçu">
    <button className="am-button am-button-secondary" type="button" onClick={()=>setNarrow(true)} aria-pressed={narrow}>Téléphone</button>
    <button className="am-button am-button-secondary" type="button" onClick={()=>setNarrow(false)} aria-pressed={!narrow}>Ordinateur</button>
    <button className="am-button am-button-secondary" type="button" onClick={()=>setPreview(false)}>Fermer l’aperçu</button>
   </div>
   <article className={'am-edition-paper'+(narrow?' am-edition-paper-phone':'')}>
    <p className="am-eyebrow">✦ La Tectonique des âmes · Aperçu privé</p>
    <h3>{welcome?'Bienvenue dans le Journal des chemins':current.subject}</h3>
    <p className="am-edition-word">{welcome?current.welcome:current.intro}</p>
    {!welcome&&journalPresentation(contents).map(({entry,brief})=><ReadonlyStory key={entry.id} entry={entry} brief={brief}/>)}
    <p className="am-edition-end">Ahmed Marie · Le lien de désabonnement est ajouté par EmailOctopus.</p>
   </article>
   {!welcome&&missing>0&&<p>{missing} rubrique(s) indisponible(s) ne figurent pas dans cet aperçu.</p>}
   <button className="am-button am-button-secondary" type="button" disabled={!welcome&&(missing>0||!contents.length)} onClick={()=>void exportMail(welcome)}>Copier le HTML pour EmailOctopus</button>
  </section>}
  <fieldset className="am-edition-fields" disabled={saving}><legend>Rythme souhaité</legend>
   <p>Ces réglages servent de repère. Ils ne déclenchent aucun envoi : la date effective se confirme dans EmailOctopus.</p>
   <div className="am-edition-calendar">
    <label>Fréquence<select aria-label="Fréquence" value={current.interval} onChange={e=>change({interval:e.target.value})}><option value="manual">À la demande</option><option value="7">Chaque semaine</option><option value="14">Toutes les deux semaines</option><option value="28">Toutes les quatre semaines</option></select></label>
    <label>Prochaine date souhaitée<input type="date" min={parisDate.format(new Date())} value={current.date} onChange={e=>change({date:e.target.value})}/></label>
    <label>Heure de Paris<input type="time" required value={current.time} onChange={e=>change({time:e.target.value})}/></label>
   </div>
   {planned&&<p>Repère : {planned}, {current.time} (Paris).</p>}
   <div className="am-journal-actions">
    <button className="am-button am-button-secondary" type="button" disabled={saving||!dirty||!current.subject.trim()} onClick={()=>void save()}>Enregistrer les réglages</button>
    <a className="am-button am-button-secondary" href={calendar} target="_blank" rel="noopener noreferrer">Programmer dans EmailOctopus ↗</a>
   </div>
  </fieldset>
  <fieldset className="am-edition-fields" disabled={saving}><legend>Bienvenue et envoi ponctuel</legend>
   <label>Mot de bienvenue<textarea rows={4} maxLength={1400} value={current.welcome} onChange={e=>change({welcome:e.target.value})}/></label>
   <p>Pour un envoi ponctuel, choisis le destinataire confirmé ou le segment dans EmailOctopus et vérifie l’audience avant de programmer ou d’envoyer. Pour les nouveaux abonnés confirmés, le mot de bienvenue peut servir de modèle à une automation.</p>
   <div className="am-journal-actions">
    <button className="am-button am-button-secondary" type="button" onClick={()=>show(true)}>Prévisualiser la bienvenue</button>
    <button className="am-button am-button-secondary" type="button" disabled={saving||!dirty||!current.subject.trim()} onClick={()=>void save()}>Enregistrer le mot de bienvenue</button>
    <a className="am-button am-button-secondary" href={automation} target="_blank" rel="noopener noreferrer">Ouvrir les automations ↗</a>
   </div>
  </fieldset>
 </section>;
}
