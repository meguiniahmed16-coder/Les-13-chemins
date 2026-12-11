import {useEffect,useRef,useState} from 'react';
import {editionHtml,journalLinks} from './journal-mail.mjs';
import {EditorialLinks} from './editorial-links';

const api='/api/admin/journal-edition';
const kindOrder=['Billet','Film','Création','Image'];
const icons={Billet:'book',Film:'films',Création:'craft',Image:'photo'} as const;
type Entry={id:string;kind:keyof typeof icons;title:string;link:string;text:string;image:string;preview:string;alt:string};
type Draft={subject:string;intro:string;welcome:string;ids:string[]|null;interval:string;date:string;time:string};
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
function proposal(candidates:Entry[]){
 const picks=kindOrder.slice(0,3).flatMap(kind=>candidates.find(e=>e.kind===kind)||[]);
 const photo=candidates.find(e=>e.kind==='Image'&&!picks.some(p=>p.image===e.image));
 return [...picks,...(photo?[photo]:[])].map(e=>e.id);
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
 const ids=current.ids||proposal(bundle.candidates);
 const source=new Map(bundle.candidates.map(item=>[item.id,item]));
 const contents=ids.flatMap(id=>source.get(id)||[]);
 const missing=ids.length-contents.length;
 const remaining=bundle.candidates.filter(e=>!ids.includes(e.id));
 const dirty=JSON.stringify(bundle.draft)!==JSON.stringify(current);
 const change=(patch:Partial<Draft>)=>{setDraft({...current,...patch});setNotice('');};
 const move=(i:number,offset:number)=>{
  const next=ids.slice();if(i+offset<0||i+offset>=next.length)return;
  [next[i],next[i+offset]]=[next[i+offset],next[i]];change({ids:next});
 };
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
  <p>Le site propose des billets, des films, des créations disponibles et des images déjà en ligne. Tu choisis ce qui part, dans quel ordre et avec quel mot d’ouverture.</p>
  {bundle.unavailable.length>0&&<p role="status">Certaines sources ne répondent pas : {bundle.unavailable.join(', ')}. Une rubrique temporairement absente n’est pas effacée du brouillon.</p>}
  {problem&&<p role="alert" className="am-journal-error">{problem}</p>}
  {notice&&<p role="status">{notice}</p>}
  <fieldset disabled={saving} className="am-edition-fields"><legend>Composer le numéro</legend>
   <label>Objet du message<input maxLength={140} required value={current.subject} onChange={e=>change({subject:e.target.value})}/></label>
   <label>Mot d’ouverture<textarea rows={3} maxLength={1200} value={current.intro} onChange={e=>change({intro:e.target.value})}/></label>
   <ol className="am-edition-list">{ids.map((id,i)=>{const entry=source.get(id);const title=entry?.title||'Rubrique momentanément indisponible';return <li key={id}><div><small>{entry?.kind||'Non disponible'}</small><strong>{title}</strong></div><div className="am-edition-moves">
    <button type="button" disabled={i===0} aria-label={'Monter : '+title} onClick={()=>move(i,-1)}>↑</button>
    <button type="button" disabled={i===ids.length-1} aria-label={'Descendre : '+title} onClick={()=>move(i,1)}>↓</button>
    <button type="button" aria-label={'Retirer : '+title} onClick={()=>change({ids:ids.filter(x=>x!==id)})}>×</button>
   </div></li>;})}</ol>
   {!ids.length&&<p>Aucune rubrique sélectionnée.</p>}
   <label>Ajouter une rubrique <select aria-label="Ajouter une rubrique" value={pick} onChange={e=>setPick(e.target.value)}><option value="">Choisir parmi les nouveautés</option>{kindOrder.map(kind=><optgroup label={kind} key={kind}>{remaining.filter(entry=>entry.kind===kind).map(entry=><option key={entry.id} value={entry.id}>{entry.title}</option>)}</optgroup>)}</select></label>
   <div className="am-journal-actions">
    <button className="am-button am-button-secondary" type="button" disabled={!pick||!remaining.some(e=>e.id===pick)||ids.length>=12} onClick={()=>{change({ids:[...ids,pick]});setPick('');}}>Ajouter au numéro</button>
    <button className="am-button am-button-secondary" type="button" onClick={()=>change({ids:null})}>Revenir à la sélection automatique</button>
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
    {!welcome&&contents.map(entry=><section key={entry.id} className="am-edition-story">
     <p className="am-eyebrow">{entry.kind}</p>
     {entry.preview&&<img src={entry.preview} alt={entry.alt||''} loading="lazy" onError={e=>{e.currentTarget.hidden=true;}}/>}
     <h4>{entry.title}</h4>
     {entry.text&&<p>{entry.text}</p>}
     <EditorialLinks label={'Lien : '+entry.title} links={[{href:entry.link,label:journalLinks[entry.kind].label,icon:icons[entry.kind],newTab:true}]}/>
    </section>)}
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
