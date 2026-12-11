import {useEffect,useRef,useState,type FormEvent} from 'react';
import JournalEdition from './journal-edition';
import './journal.css';

const api='/api/admin/journal';
const dashboard='https://dashboard.emailoctopus.com/lists';
const format=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'});
const localDate=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/Paris'});
type Contact={id:string;email:string;version:string;created:string|null};
type Data={connected:boolean;contacts?:Contact[];next?:string|null;validated?:boolean;error?:string};

async function call(cursor='',body?:object):Promise<Data>{
  const url=cursor?api+'?'+new URLSearchParams({cursor}):api;
  const response=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(29000),
    ...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok||typeof data.connected!=='boolean')throw Error(data.error||'Le Journal est momentanément indisponible.');
  return data;
}

export default function JournalAdmin(){
  const [data,setData]=useState<Data|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [selected,setSelected]=useState<Contact|null>(null);
  const [saving,setSaving]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement|null>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const sequence=useRef(0);

  async function load(cursor='',more=false){
    const request=++sequence.current;
    setLoading(true);setError('');
    try{
      const next=await call(cursor);
      if(request===sequence.current)setData(previous=>more?{...next,contacts:[...new Map([...(previous?.contacts||[]),...(next.contacts||[])].map(item=>[item.id,item])).values()]}:next);
    }catch(e){if(request===sequence.current)setError(e instanceof Error?e.message:'Connexion interrompue.');}
    finally{if(request===sequence.current)setLoading(false);}
  }
  useEffect(()=>{void load();return()=>{sequence.current++;};},[]);
  useEffect(()=>{if(selected&&!dialog.current?.open)dialog.current?.showModal();},[selected]);
  function close(){
    dialog.current?.close();setSelected(null);
    if(trigger.current?.isConnected)trigger.current.focus();else heading.current?.focus();
  }
  async function validate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(saving||!selected)return;
    const values=new FormData(event.currentTarget);
    setSaving(true);setError('');setNotice('');
    try{
      const result=await call('',{id:selected.id,version:selected.version,attested:values.get('attestation')==='on',channel:values.get('consent-channel'),date:values.get('consent-date')});
      if(!result.validated)throw Error('La validation n’a pas été confirmée. Ouvre EmailOctopus pour vérifier le statut.');
      setData(previous=>previous?{...previous,contacts:previous.contacts?.filter(item=>item.id!==selected.id)}:previous);
      close();
      heading.current?.focus();
      setNotice('Inscription validée. La personne peut recevoir le Journal.');
    }catch(e){
      close();
      setError(e instanceof Error?e.message:'Validation non confirmée. Vérifie le statut dans EmailOctopus.');
    }finally{setSaving(false);}
  }
  return <main className="am-unified-home am-journal-admin">
    <p className="am-eyebrow">Publications · Lettre et inscriptions</p>
    <h1 ref={heading} tabIndex={-1}>Le Journal des chemins</h1>
    <JournalEdition/>
    <h2>Inscriptions au Journal</h2>
    <p className="am-unified-lead">La confirmation par mail reste la règle. Si le lien n’est pas arrivé, tu peux valider une demande en attente uniquement après avoir reçu l’accord explicite de la personne par un autre moyen.</p>
    <div className="am-journal-actions">
      <a className="am-button am-button-secondary" href={dashboard} target="_blank" rel="noopener noreferrer">Ouvrir les contacts dans EmailOctopus ↗</a>
      <button className="am-button am-button-secondary" type="button" disabled={loading||saving} onClick={()=>{setNotice('');void load();}}>Actualiser</button>
    </div>
    <section className="am-journal-card" aria-labelledby="am-journal-pending">
      <h2 id="am-journal-pending">Inscriptions en attente</h2>
      {notice&&<p role="status">{notice}</p>}
      {error&&<p className="am-journal-error" role="alert">{error}</p>}
      {loading&&<p role="status">Lecture des inscriptions…</p>}
      {data?.connected===false&&<p>L’accès direct n’est pas encore connecté. Dans EmailOctopus, ouvre la liste du Journal et filtre les contacts sur « En attente » pour traiter une demande.</p>}
      {data?.connected&&data.contacts?.length===0&&!data.next&&!loading&&!error&&<p>Aucune inscription à valider.</p>}
      {data?.connected&&!!data.contacts?.length&&<ul className="am-journal-list">{data.contacts.map(contact=><li key={contact.id}>
        <div><strong>{contact.email}</strong>{contact.created&&<span>Demande du {format.format(new Date(contact.created))}</span>}</div>
        <button className="am-button am-button-secondary" type="button" disabled={loading||saving||!contact.created} aria-label={'Examiner l’inscription de '+contact.email}
          onClick={event=>{trigger.current=event.currentTarget;setSelected(contact);}}>Examiner</button>
      </li>)}</ul>}
      {data?.next&&<button type="button" className="am-button am-button-secondary" disabled={loading||saving} onClick={()=>void load(data.next!,true)}>Voir les suivantes</button>}
    </section>
    <dialog ref={dialog} className="am-journal-dialog" aria-labelledby="am-journal-confirm-title" onCancel={event=>{event.preventDefault();if(!saving)close();}}>
      {selected&&<form key={selected.id} onSubmit={validate}>
        <h2 id="am-journal-confirm-title">Valider cette inscription ?</h2>
        <p className="am-journal-address">{selected.email}</p>
        <p>Ne la valide pas d’après le seul formulaire. Conserve la preuve écrite de l’accord séparément.</p>
        <label htmlFor="am-journal-consent-channel">Comment as-tu obtenu l’accord ?</label>
        <select id="am-journal-consent-channel" name="consent-channel" defaultValue="" required disabled={saving}>
          <option value="" disabled>Choisir</option><option value="email">Par écrit depuis cette adresse e-mail</option><option value="ecrit">Par un autre écrit avec identité vérifiée</option>
        </select>
        <label htmlFor="am-journal-consent-date">Date de l’accord</label>
        <input id="am-journal-consent-date" name="consent-date" type="date" min={selected.created?localDate.format(new Date(selected.created)):undefined} max={localDate.format(new Date())} required disabled={saving}/>
        <label className="am-journal-consent"><input name="attestation" type="checkbox" required disabled={saving}/><span>Je confirme que cette personne a accepté de recevoir le Journal et qu’elle ne m’a pas signalé de refus depuis.</span></label>
        <div className="am-journal-actions">
          <button className="am-button" type="submit" disabled={saving}>{saving?'Validation…':'Valider l’inscription'}</button>
          <button className="am-button am-button-secondary" type="button" disabled={saving} onClick={close}>Annuler</button>
        </div>
      </form>}
    </dialog>
  </main>;
}
