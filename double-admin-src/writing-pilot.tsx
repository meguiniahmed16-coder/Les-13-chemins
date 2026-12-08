import {useEffect,useRef,useState,type MouseEvent} from 'react';
import './writing-pilot.css';
type Row={key:string;text:string;style:string;editable:boolean};
type Draft={text:string;revision:string;at:string|null};
type State={mode:'local'|'drive';banner:string;local:Draft;drive?:{revision:string;rows:Row[]};mirror?:{at:string;current?:boolean}|null};
const endpoint='/.netlify/functions/editor?action=owner-writing-';
async function call<T>(path:string,body?:object):Promise<T>{
  const r=await fetch(endpoint+path,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(62000),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok||!data)throw new Error(data.error||'Le brouillon n’a pas pu être ouvert.');
  return data;
}
const timestamp=(at?:string|null)=>at?new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Paris'}).format(new Date(at)):'';
export default function WritingPilot(){
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const [shown,open]=useState(false),[busy,wait]=useState(false),[state,setState]=useState<State|null>(null),[row,setRow]=useState(''),[value,text]=useState(''),[status,msg]=useState(''),[error,fail]=useState('');
 const current=state?.drive?.rows.find(x=>x.key===row);
 const clean=state?.mode==='drive'?current?.text??'':state?.local.text??'';
 const dirty=value!==clean;
 const sync=state?.mode==='drive';
 function close(){
  if(busy||dirty&&!window.confirm('Fermer sans enregistrer le texte saisi ?'))return;
  open(false);dialog.current?.close();setState(null);text('');setRow('');fail('');msg('');trigger.current?.focus();
 }
 useEffect(()=>{
  if(!shown||!dirty)return;
  const guard=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
  window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);
 },[shown,dirty]);
 async function load(keep=false){
  wait(true);fail('');
  try{
   const next=await call<State>('load');setState(next);
   if(!keep){const first=next.drive?.rows.find(x=>x.editable);setRow(first?.key||'');text(next.mode==='local'?next.local.text:first?.text||'');}
  }catch(e){fail(e instanceof Error?e.message:'Chargement impossible.');}
  finally{wait(false);}
 }
 function show(e:MouseEvent){e.preventDefault();open(true);dialog.current?.showModal();void load();}
 function select(key:string){
  if(dirty&&!window.confirm('Changer de paragraphe sans enregistrer ?'))return;
  const next=state?.drive?.rows.find(x=>x.key===key);if(!next?.editable)return;
  setRow(key);text(next.text);fail('');msg('');
 }
 async function save(mirrorOnly=false){
  if(busy||!state)return;
  wait(true);fail('');msg('');
  try{
   if(sync&&state.drive){
    const data=await call<{siteSaved:boolean;revision:string;message?:string;at?:string}>(mirrorOnly?'retry':'drive',{revision:state.drive.revision,...(mirrorOnly?{}:{paragraph:row,text:value.replace(/[\r\n]/g,' ')})});
    const rows=state.drive.rows.map(x=>!mirrorOnly&&x.key===row?{...x,text:value.replace(/[\r\n]/g,' ')}:x);
    setState({...state,drive:{revision:data.revision||state.drive.revision,rows},mirror:data.siteSaved?{at:data.at||new Date().toISOString(),current:true}:state.mirror&&{...state.mirror,current:false}});
    if(!mirrorOnly)text(value.replace(/[\r\n]/g,' '));
    msg(data.siteSaved?'Copie d’essai actualisée sur le site.':data.message||'La copie du site doit encore être actualisée.');
   }else{
    const data=await call<{local:Draft}>('local',{revision:state.local.revision,text:value});
    setState({...state,local:data.local});msg('Brouillon d’essai enregistré sur le site seulement.');
   }
  }catch(e){fail(e instanceof Error?e.message:'Enregistrement non confirmé.');}
  finally{wait(false);}
 }
 return <><button ref={trigger} className="amd-btn amd-btn-secondary" type="button" onClick={show}>Essai du traitement de texte</button>
 <dialog ref={dialog} className="amd-writing-dialog" onCancel={e=>{e.preventDefault();close();}} aria-labelledby="amwp-title">
 {shown&&<><header className="amwp-head"><div><p>ESPACE D’AUTEUR · ESSAI PRIVÉ</p><h2 id="amwp-title">Traitement de texte</h2></div><button className="amd-btn amd-btn-secondary" type="button" disabled={busy} onClick={close}>Fermer</button></header>
 <section className="amwp-body">
  {state&&<p className="amwp-banner">{state.banner}</p>}
  {busy&&!state&&<p role="status">Ouverture du brouillon…</p>}
  {error&&<p role="alert" className="amd-error">{error}</p>}
  {error&&!state&&<button type="button" className="amd-btn amd-btn-secondary" disabled={busy} onClick={()=>void load()}>Réessayer</button>}
  {state&&<>
   <h3>{sync?'Méthode éditoriale · Copie privée':'Note de démonstration'}</h3>
   {sync&&<label>Paragraphe à modifier
    <select value={row} onChange={e=>select(e.currentTarget.value)} disabled={busy}>{state.drive?.rows.map((r,i)=><option key={r.key} value={r.key} disabled={!r.editable}>{i+1}. {r.text.slice(0,105)}{r.editable?'':' (lecture seule)'}</option>)}</select>
   </label>}
   <label>{sync?'Texte du paragraphe':'Texte du brouillon'}
    <textarea value={value} onChange={e=>text(sync?e.currentTarget.value.replace(/[\r\n]/g,' '):e.currentTarget.value)} rows={sync?6:9} maxLength={sync?6000:80000} disabled={busy||sync&&!current?.editable}/>
   </label>
   <div className="amwp-tools"><button className="amd-btn" type="button" disabled={busy||!dirty||sync&&!value.trim()} onClick={()=>void save()}>{busy?'Patiente…':sync?'Enregistrer dans Drive et copier sur le site':'Enregistrer le brouillon privé'}</button>
   {sync&&<button type="button" className="amd-btn amd-btn-secondary" disabled={busy||dirty} onClick={()=>void save(true)}>Actualiser la copie du site</button>}
   {sync&&state.mirror&&<a href={endpoint+'copy'} download="Methode-editoriale-essai.docx" className="amd-btn amd-btn-secondary">Télécharger la copie Word privée</a>}
   {error&&<button type="button" className="amd-btn amd-btn-secondary" disabled={busy} onClick={()=>{if(!dirty||window.confirm('Recharge le document. Le texte saisi sera conservé dans la zone de saisie.'))void load(dirty);}}>Relire la version enregistrée</button>}</div>
   {status&&<p className="amwp-banner" role="status">{status}</p>}
   <p className="amwp-note">{!sync&&state.local.at?'Dernier enregistrement : '+timestamp(state.local.at)+'. ':''}Rien ici n’est publié dans le dossier transmis aux éditeurs.</p>
  </>}
 </section></>}
 </dialog></>;
}
