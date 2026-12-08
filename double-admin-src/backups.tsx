import {useEffect,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import {EditorialLinks} from './editorial-links';
import './backups.css';

const api='/api/admin/sauvegardes';
const maxBytes=5*1024*1024;
type Cadence='daily'|'weekly'|'monthly';
type Counts={pages:number,films:number};
type Settings={cadence:Cadence,counts:Counts,sections?:string[]};
type Preview={counts:Counts,createdAt:string,fingerprint:string};
const cadenceLabels:Record<Cadence,string>={daily:'Tous les jours',weekly:'Toutes les semaines',monthly:'Tous les mois'};

function counts(value:unknown):Counts {
 const c=value as Counts;
 if(!c||!Number.isSafeInteger(c.pages)||c.pages<0||!Number.isSafeInteger(c.films)||c.films<0)throw Error('Le récapitulatif reçu est incomplet.');
 return c;
}
function settings(value:unknown):Settings {
 const x=value as Settings;
 if(!x||!Object.hasOwn(cadenceLabels,x.cadence))throw Error('Le réglage de fréquence est indisponible.');
 return {...x,counts:counts(x.counts)};
}
function previewOf(value:unknown):Preview{
 const x=value as Preview;
 if(!x||typeof x.createdAt!=='string'||!Number.isFinite(Date.parse(x.createdAt))||typeof x.fingerprint!=='string'||!x.fingerprint||x.fingerprint.length>150||/[\x00-\x20\x7f]/.test(x.fingerprint))throw Error('Impossible de vérifier ce fichier.');
 return {...x,counts:counts(x.counts)};
}
function dated(date:string){
 return new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'}).format(new Date(date));
}
async function request(path='',options:RequestInit={}){
 const response=await fetch(api+path,{credentials:'same-origin',cache:'no-store',...options});
 const data=await response.json().catch(()=>({}));
 if(response.status===401)throw Error('Ta session a expiré. Reconnecte-toi puis recharge cette page.');
 if(!response.ok)throw Error(typeof data.error==='string'&&data.error.length<=280?data.error:'L’opération n’a pas abouti. Réessaie dans un instant.');
 return data;
}
const errorText=(error:unknown,fallback:string)=>error instanceof Error?error.message:fallback;

function CountLine({value}:{value:Counts}) {
 return <dl className="am-backup-counts">
   <div><dt>Pages modifiées</dt><dd>{value.pages}</dd></div>
   <div><dt>Fiches vidéo gérées</dt><dd>{value.films}</dd></div>
 </dl>;
}

export default function Backups(){
 const [current,setCurrent]=useState<Settings|null>(null);
 const [cadence,setCadence]=useState<Cadence>('weekly');
 const [file,setFile]=useState<File|null>(null);
 const [preview,setPreview]=useState<Preview|null>(null);
 const [confirmation,setConfirmation]=useState('');
 const [busy,setBusy]=useState<'load'|'save'|'inspect'|'restore'|null>('load');
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [recovery,setRecovery]=useState('');
 const [retry,setRetry]=useState(0);
 const fileInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  setBusy('load');setError('');
  request('',{signal:controller.signal}).then(value=>{
   if(!active)return;const next=settings(value);setCurrent(next);setCadence(next.cadence);
  }).catch((e:unknown)=>{if(active)setError(errorText(e,'Impossible de charger les sauvegardes.'));})
  .finally(()=>{if(active)setBusy(null);});
  return()=>{active=false;controller.abort();};
 },[retry]);

 async function save(event:FormEvent){
  event.preventDefault();if(busy||!current||cadence===current.cadence)return;
  setBusy('save');setError('');setNotice('');
  try{
   const next=settings(await request('',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({cadence})}));
   setCurrent(next);setCadence(next.cadence);setNotice('Nouveau rythme enregistré : '+cadenceLabels[next.cadence].toLowerCase()+'.');
  }catch(e){setError(errorText(e,'Impossible d’enregistrer le rythme.'));}
  finally{setBusy(null);}
 }

 function choose(event:ChangeEvent<HTMLInputElement>){
  const next=event.currentTarget.files?.[0]??null;
  setPreview(null);setConfirmation('');setNotice('');setError('');setFile(null);
  if(!next)return;
  if(!next.name.toLowerCase().endsWith('.xml')||!next.size||next.size>maxBytes){
   event.currentTarget.value='';setError('Choisis un fichier XML de sauvegarde non vide, de 5 Mo maximum.');return;
  }
  setFile(next);
 }

 async function inspect(){
  if(!file||busy)return;
  setBusy('inspect');setError('');setNotice('');setPreview(null);setConfirmation('');
  try{setPreview(previewOf(await request('/inspect',{method:'POST',headers:{'Content-Type':'application/xml'},body:file})));}
  catch(e){setError(errorText(e,'Ce fichier n’a pas pu être vérifié.'));}
  finally{setBusy(null);}
 }

 async function restore(event:FormEvent){
  event.preventDefault();
  if(!file||!preview||busy||confirmation.trim()!=='RESTAURER')return;
  setBusy('restore');setError('');setNotice('');
  try{
   const result=await request('/restore',{method:'POST',headers:{'Content-Type':'application/xml','X-Backup-Fingerprint':preview.fingerprint,'X-Backup-Confirm':'RESTAURER'},body:file});
   const restored=counts(result.counts);
   setCurrent(previous=>previous?{...previous,counts:restored}:null);
   setFile(null);setPreview(null);setConfirmation('');if(fileInput.current)fileInput.current.value='';
   setRecovery(typeof result.recoveryId==='string'&&/^[a-f0-9-]{36}$/.test(result.recoveryId)?result.recoveryId:'');
   setNotice('Restauration terminée.');
  }catch(e){setError(errorText(e,'La restauration n’a pas abouti.'));}
  finally{setBusy(null);}
 }

 return <main className="am-backups">
  <header className="am-backup-hero">
   <p className="am-eyebrow">Espace d’auteur · Administration</p>
   <h1>Sauvegardes</h1>
   <p>Retrouve une copie datée des textes modifiés dans « Pages du site » et des fiches gérées dans « Les films ».</p>
   <EditorialLinks label="Navigation des sauvegardes" links={[{href:'/admin-blog.html?view=dashboard',label:'Revenir au tableau de bord',icon:'page'}]}/>
  </header>

  {notice&&<p role="status" className="am-backup-feedback">{notice}</p>}
  {recovery&&<a className="am-button am-button-secondary" href={api+'/avant-restauration?id='+encodeURIComponent(recovery)} download>Télécharger l’état d’avant restauration</a>}
  {error&&<p role="alert" className="am-backup-feedback am-backup-error">{error}</p>}
  {busy==='load'&&<p role="status">Recherche du dernier réglage…</p>}
  {!current&&busy!=='load'&&<button type="button" className="am-button am-button-secondary" onClick={()=>setRetry(x=>x+1)}>Réessayer</button>}

  {current&&<section aria-labelledby="am-backup-export" className="am-backup-card">
   <h2 id="am-backup-export">Exporter une copie</h2>
   <p>L’export automatique suit le rythme choisi et conserve chaque fichier dans ton dossier Drive privé. Le téléchargement ci-dessous sert à faire une copie manuelle.</p>
   <p>Le code du site, les images et vidéos d’origine, les comptes, les commandes, les abonnés et les billets gérés dans l’éditeur du blog ne sont pas inclus.</p>
   <CountLine value={current.counts}/>
   <a className="am-button" href={api+'/xml'} download>Télécharger la sauvegarde XML</a>
   <form onSubmit={save} className="am-backup-frequency">
    <label htmlFor="am-backup-frequency">Rythme des sauvegardes</label>
    <div>
     <select id="am-backup-frequency" value={cadence} onChange={event=>setCadence(event.currentTarget.value as Cadence)} disabled={busy!==null}>
      <option value="daily">Tous les jours</option><option value="weekly">Toutes les semaines</option><option value="monthly">Tous les mois</option>
     </select>
     <button className="am-button am-button-secondary" disabled={busy!==null||cadence===current.cadence}>{busy==='save'?'Enregistrement…':'Enregistrer le rythme'}</button>
    </div>
   </form>
  </section>}

  <section aria-labelledby="am-backup-restore" className="am-backup-card">
   <h2 id="am-backup-restore">Restaurer une copie</h2>
   <p>Le choix du fichier ne change rien au site. Vérifie son contenu avant de confirmer.</p>
   <label htmlFor="am-backup-file">Fichier XML · 5 Mo maximum</label>
   <input ref={fileInput} id="am-backup-file" type="file" accept=".xml,application/xml,text/xml" disabled={busy!==null} onChange={choose}/>
   <button type="button" className="am-button am-button-secondary" disabled={!file||busy!==null} onClick={()=>void inspect()}>{busy==='inspect'?'Vérification…':'Examiner le fichier'}</button>
   {preview&&<form onSubmit={restore} className="am-backup-review">
    <h3>Avant de restaurer</h3>
    <p>Copie du {dated(preview.createdAt)}.</p>
    <CountLine value={preview.counts}/>
    <p><strong>La restauration remplace les modifications de pages et les fiches vidéo gérées actuellement.</strong> Le fichier peut être plus ancien que le contenu en ligne.</p>
    <a className="am-button am-button-secondary" href={api+'/xml'} download>Garder une copie de l’état actuel</a>
    <label htmlFor="am-backup-confirm">Pour confirmer, saisis RESTAURER</label>
    <input id="am-backup-confirm" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={confirmation} onChange={event=>setConfirmation(event.currentTarget.value)} disabled={busy!==null}/>
    <div className="am-backup-actions">
     <button className="am-button am-button-danger" disabled={busy!==null||confirmation.trim()!=='RESTAURER'}>{busy==='restore'?'Restauration…':'Restaurer cette copie'}</button>
     <button type="button" className="am-button am-button-secondary" disabled={busy!==null} onClick={()=>{setPreview(null);setConfirmation('');}}>Annuler</button>
    </div>
   </form>}
  </section>
  <p className="am-backup-note">Le fichier ne contient ni mots de passe, ni données des membres, ni commandes. Les vidéos restent sur leurs plateformes ; seuls leurs liens et leurs fiches sont sauvegardés.</p>
 </main>;
}
