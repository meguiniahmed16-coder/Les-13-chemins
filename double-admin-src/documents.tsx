import {useEffect,useRef,useState,type FormEvent,type PointerEvent as ReactPointerEvent,type ReactNode} from 'react';
import {EditorialLinks} from './editorial-links';
import './documents.css';
import WritingPilot from './writing-pilot';

type Folder={id:string;name:string};
type Version={id:string;title:string;name:string;mime:string;bytes:number;sha256:string;updatedAt:string;parts:string[]};
type Doc=Version&{folderId:string|null;category:string;trashedAt:string|null;visibility:'owner'|'editor';versions:Version[]};
type Vault={revision:string;folders:Folder[];documents:Doc[]};
type View='files'|'access';
type PanelMode='details'|'actions'|'move'|'versions'|'trash'|'rename'|'order'|'open'|'folder'|'batch';
type Panel={mode:PanelMode;id?:string;folderId?:string};
type UploadEntry={file:File;folderId:string|null;category?:string;replacement?:Doc};
type Grant={id:string;label:string;status:'active'|'expired'|'revoked';expiresAt:number};
type Generated={id:string;code:string;label:string;expiresAt:number};
const ENDPOINT='/.netlify/functions/editor';
const PORTAL='https://tectonique-des-ames.com/contact#espace-editeur';
const PART=3*1024*1024;
const MAX=200000000;
const CATEGORIES=['Manuscrits','Cartes et atlas','Présentation','Méthodes et révisions','Personnages et repères'];
const MIME:Record<string,string>={pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',txt:'text/plain'};
type DocStats={words:number|null;pages:number|null;charactersWithSpaces:number|null;pageSource:'word-properties'|'pdf'|null};
const AMARKS={
 folder:'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
 file:'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
 search:'M15 15l4 4 M16.6 10.8a5.8 5.8 0 1 1-11.6 0 5.8 5.8 0 0 1 11.6 0',
 more:'M5 12h.01m6.99 0h.01m6.99 0h.01', grip:'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',
 arrow:'M5 12h14m-5-5 5 5-5 5',left:'M19 12H5m7-7-7 7 7 7',
 download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',upload:'M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4',
 details:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-8h.01',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
 trash:'M4 6h16M9 6V3h6v3m-9 0 1 14h10l1-14m-8 4v6m4-6v6',
 edit:'M12 5H5v14h14v-7m-9 3 3-.8 7-7-2.2-2.2-7 7-.8 3Z',
 mail:'M3 6h18v12H3zm0 1 9 6 9-6',plus:'M12 5v14M5 12h14',
 up:'m5 14 7-7 7 7',down:'m5 10 7 7 7-7',close:'m6 6 12 12M6 18 18 6',
 restore:'M5 7v5h5m8-5a7 7 0 1 1-13 5',
};
type Mark=keyof typeof AMARKS;
const norm=(value:string)=>value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{Diacritic}/gu,'');
const ext=(name:string)=>name.split('.').at(-1)?.toLowerCase()||'';
const when=(value:string|number)=>{const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',day:'numeric',month:'short',year:'numeric'}):'Date inconnue';};
const size=(n:number)=>n<1000000?Math.ceil(n/1000)+' Ko':(n/1000000).toLocaleString('fr-FR',{maximumFractionDigits:1})+' Mo';
const info=(d:Version)=>[ext(d.name).toUpperCase(),size(d.bytes),when(d.updatedAt)].join(' · ');
const sha=async(buffer:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');
const errorMessage=(err:unknown)=>err instanceof Error?err.message:'La demande n’a pas abouti. Réessaie.';
const endpoint=(action:string,data:Record<string,string>={})=>ENDPOINT+'?'+new URLSearchParams({action,...data});
type ApiError=Error&{status?:number};
async function request<T>(action:string,init:RequestInit={},query:Record<string,string>={}):Promise<T>{
  const r=await fetch(endpoint(action,query),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(25000),...init});
  const result=await r.json().catch(()=>null);
  if(!r.ok||!result){const e=new Error(result?.error||(r.status===401?'Reconnecte-toi pour ouvrir les documents privés.':'Le service des documents ne répond pas. Réessaie.')) as ApiError;e.status=r.status;throw e;}
  return result as T;
}
const post=<T,>(action:string,json:unknown)=>request<T>(action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(json)});
async function connect(){
  try{await request('owner-session');}
  catch(e){if((e as ApiError).status!==401)throw e;await post('unified-login',{});}
}
function mail(code?:Generated){
  const paragraphs=['Bonjour,','Voici l’accès protégé au dossier éditorial de La Tectonique des âmes :',PORTAL,
    code?`Code : ${code.code}\nValable jusqu’au ${when(code.expiresAt)}.`:'Un code est nécessaire pour ouvrir le dossier.',
    'Ces documents sont confiés pour une lecture éditoriale. Merci de ne pas les diffuser.','Ahmed Meguini'];
  return 'mailto:?subject='+encodeURIComponent('Dossier éditorial · La Tectonique des âmes')+'&body='+encodeURIComponent(paragraphs.join('\n\n'));
}
function Icon({name,className}:{name:Mark;className?:string}){
  return <svg className={className} aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d={AMARKS[name]}/></svg>;
}
function FileIcon({name}:{name:Mark}){return <span className="amd-icon"><Icon name={name}/></span>;}
function Action({name,children,onClick,warning=false,disabled=false}:{name:Mark;children:ReactNode;onClick:()=>void;warning?:boolean;disabled?:boolean}){
  return <button type="button" className={warning?'amd-action amd-danger':'amd-action'} disabled={disabled} onClick={onClick}><Icon name={name}/><span>{children}</span><Icon name="arrow" className="amd-arrow"/></button>;
}

function EditorAccess(){
  const [codes,setCodes]=useState<Grant[]>([]),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false);
  const [label,setLabel]=useState(''),[days,setDays]=useState('30'),[newCode,setNewCode]=useState<Generated|null>(null);
  const [withCode,setWithCode]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  async function load(signal?:AbortSignal){const result=await request<{codes:Grant[]}>('admin-state',signal?{signal}:{});setCodes(result.codes);setLoaded(true);}
  useEffect(()=>{
    const controller=new AbortController();let live=true;
    void load(controller.signal).catch(e=>{if(live)setError(errorMessage(e));});
    function clear(){setNewCode(null);setWithCode(false);}
    window.addEventListener('pagehide',clear);
    return ()=>{live=false;controller.abort();window.removeEventListener('pagehide',clear);};
  },[]);
  async function generate(event:FormEvent){
    event.preventDefault();if(busy||newCode||!label.trim())return;setError('');setNotice('');setBusy(true);
    try{
      const data=await post<Generated>('create-code',{label:label.trim(),days:Number(days)});
      if(!data.code)throw new Error('La création n’a pas pu être confirmée.');
      setNewCode(data);setWithCode(false);void load().catch(e=>setError(errorMessage(e)));
    }catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  async function copy(){
    if(!newCode)return;
    try{await navigator.clipboard.writeText(newCode.code);setNotice('Code copié.');}
    catch{document.querySelector<HTMLInputElement>('#amd-code')?.select();setNotice('Sélectionne le code pour le copier manuellement.');}
  }
  async function revoke(grant:Grant){
    if(busy||!window.confirm(`Révoquer l’accès de « ${grant.label} » ? Sa session ne pourra plus ouvrir le dossier.`))return;
    setBusy(true);setError('');setNotice('');
    try{await post('revoke-code',{id:grant.id});if(newCode?.id===grant.id){setNewCode(null);setWithCode(false);}await load();setNotice('Accès révoqué.');}
    catch(e){setError(errorMessage(e));}finally{setBusy(false);}
  }
  return <div className="amd-access">
    <section className="amd-card" aria-labelledby="amd-access-label">
      <h2 id="amd-access-label">Accès éditeurs</h2>
      <p>Un code individuel donne accès aux seuls documents du dossier partagé. Les fichiers marqués « Privé » et l’historique des versions restent dans ton espace.</p>
      <div className="amd-access-actions">
        <a className="amd-btn amd-btn-secondary" href={mail()}><Icon name="mail"/>Partager par mail, sans code</a>
      </div>
      {error&&<p className="amd-error" role="alert">{error}</p>}
      {notice&&<p className="amd-note" role="status">{notice}</p>}
      {!newCode?<form className="amd-access-form" onSubmit={generate}>
        <label>Pour qui ?<input maxLength={80} required value={label} onChange={e=>setLabel(e.target.value)} placeholder="Nom de l’éditeur ou de la maison"/></label>
        <label>Durée<select value={days} onChange={e=>setDays(e.target.value)}><option value="7">7 jours</option><option value="30">30 jours</option><option value="90">90 jours</option><option value="180">180 jours</option></select></label>
        <button className="amd-btn" type="submit" disabled={busy||!label.trim()}>Générer un code</button>
      </form>:<div className="amd-code-box">
        <p>Code pour <strong>{newCode.label}</strong>, valable jusqu’au {when(newCode.expiresAt)}. Il n’est affiché qu’ici : copie-le avant de fermer.</p>
        <label>Code d’accès<input id="amd-code" readOnly value={newCode.code} onFocus={e=>e.target.select()}/></label>
        <div className="amd-access-actions"><button className="amd-btn" type="button" onClick={()=>void copy()}>Copier le code</button><button className="amd-btn amd-btn-secondary" type="button" onClick={()=>{setNewCode(null);setWithCode(false);setLabel('');setNotice('');}}>Masquer le code</button></div>
        <label className="amd-checkbox"><input type="checkbox" checked={withCode} onChange={e=>setWithCode(e.target.checked)}/> Inclure ce code dans le brouillon de mail</label>
        {withCode&&<a className="amd-btn amd-btn-secondary" href={mail(newCode)}><Icon name="mail"/>Ouvrir le brouillon avec le code</a>}
      </div>}
    </section>
    <section className="amd-card" aria-labelledby="amd-codes-label">
      <h2 id="amd-codes-label">Codes déjà créés</h2>
      {!loaded&&!error&&<p role="status">Ouverture des accès…</p>}
      {loaded&&!codes.length&&<p>Aucun code individuel pour le moment.</p>}
      {!!codes.length&&<ul className="amd-list">{codes.map(c=><li className="amd-grant" key={c.id}><span><strong>{c.label}</strong><small>{({active:'Actif',expired:'Expiré',revoked:'Révoqué'})[c.status]} · jusqu’au {when(c.expiresAt)}</small></span>{c.status==='active'&&<button type="button" className="amd-btn amd-btn-secondary" disabled={busy} onClick={()=>void revoke(c)}>Révoquer</button>}</li>)}</ul>}
      <EditorialLinks label="Autres réglages du dossier" links={[{href:'/admin-edition.html',label:'Ouvrir les réglages des codes',icon:'edit'}]}/>
    </section>
  </div>;
}

export default function Documents(){
  const [view,setView]=useState<View>(()=>new URLSearchParams(location.search).get('onglet')==='acces'?'access':'files');
  const [statsById,setStatsById]=useState<Record<string,DocStats>>({}),[connected,setConnected]=useState(false);
  const [vault,setVault]=useState<Vault|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [folder,setFolder]=useState<string|null>(null),[query,setQuery]=useState(''),[format,setFormat]=useState(''),[trash,setTrash]=useState(false);
  const [panel,setPanel]=useState<Panel|null>(null),[chosenFolder,setChosenFolder]=useState(''),[rename,setRename]=useState(''),[preview,setPreview]=useState<{url:string;name:string}|null>(null);
  const [batchFiles,setBatchFiles]=useState<File[]>([]),[batchTargets,setBatchTargets]=useState<string[]>([]);
  const batchPicker=useRef<HTMLInputElement>(null);
  const [progress,setProgress]=useState(''),[busy,setBusy]=useState(false);
  const [dragView,setDragView]=useState<{id:string;target:string}|null>(null);
  const latest=useRef<Vault|null>(null), working=useRef<AbortController|null>(null), dialog=useRef<HTMLDialogElement>(null), picker=useRef<HTMLInputElement>(null);
  const uploadPlan=useRef<{folderId:string|null;replacement?:Doc;category?:string}|null>(null),resetFocus=useRef<HTMLElement|null>(null),activeLoad=useRef<AbortController|null>(null),wasDragged=useRef(false);
  const drag=useRef<{id:string;target:string;x:number;y:number;active:boolean;timer:number;pointer:number}|null>(null);
  function put(value:Vault){
    if(!value||!value.revision||!Array.isArray(value.documents)||!Array.isArray(value.folders))throw new Error('La liste des documents reçue est incomplète.');
    latest.current=value;setVault(value);
  }
  async function load(){
    activeLoad.current?.abort();const controller=new AbortController();activeLoad.current=controller;setLoading(true);setError('');
    try{await connect();if(!controller.signal.aborted){setConnected(true);put(await request<Vault>('owner-documents',{signal:controller.signal}));}}
    catch(e){if(!controller.signal.aborted)setError(errorMessage(e));}
    finally{if(!controller.signal.aborted)setLoading(false);}
  }
  useEffect(()=>{
    void load();
    const leave=()=>{working.current?.abort();activeLoad.current?.abort();};
    window.addEventListener('pagehide',leave);
    const restore=(event:PageTransitionEvent)=>{if(event.persisted){setPanel(null);putEmpty();void load();}};
    window.addEventListener('pageshow',restore);
    return()=>{leave();window.removeEventListener('pagehide',leave);window.removeEventListener('pageshow',restore);if(drag.current)window.clearTimeout(drag.current.timer);};
  },[]);
  function putEmpty(){latest.current=null;setVault(null);setStatsById({});setConnected(false);}
  useEffect(()=>{
    const d=dialog.current;if(panel&&d&&!d.open)d.showModal();
    if(!panel&&d?.open)d.close();
  },[panel]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url);},[preview]);
  const customFolders=vault?.folders||[], documents=vault?.documents||[];
  const categoryId=(category:string)=>'category:'+category;
  const groupOf=(doc:Doc)=>doc.folderId||categoryId(doc.category);
  // The legacy catalogue already classified files by category. Show these as
  // browseable groups without changing any saved folder, file or editor grant.
  const categoryFolders=CATEGORIES.filter(category=>documents.some(d=>!d.trashedAt&&!d.folderId&&d.category===category)).map(category=>({id:categoryId(category),name:category}));
  const folders=[...categoryFolders,...customFolders];
  const byFolder=Object.fromEntries(folders.map(f=>[f.id,f.name]));
  const virtualFolder=folder?.startsWith('category:')===true;
  const inFolder=documents.filter(d=>!d.trashedAt&&groupOf(d)===folder);
  const q=norm(query.trim());
  const matches=(d:Doc)=>!q||norm([d.title,d.name,byFolder[groupOf(d)]||'',d.category].join(' ')).includes(q);
  const shown=documents.filter(d=>Boolean(d.trashedAt)===trash&&(trash||q||groupOf(d)===folder||(!!format&&!folder))&&matches(d)&&(!format||ext(d.name)===format));
  const shownFolders=!trash&&!folder&&!format?folders.filter(f=>!q||norm(f.name).includes(q)):!trash&&q&&!format?folders.filter(f=>norm(f.name).includes(q)):[];
  const orderEnabled=!trash&&!q&&!format&&inFolder.length>1;
  const item=panel?.id?documents.find(d=>d.id===panel.id):undefined;
  const folderLabel=folder?byFolder[folder]||'Dossier':'Mes documents';
  const restoreFocus=()=>{const previous=resetFocus.current;requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus();else document.querySelector<HTMLElement>('#amd-folder-crumb')?.focus();});};

  function openPanel(next:Panel,trigger?:HTMLElement){
    if(trigger)resetFocus.current=trigger;
    setError('');setPreview(null);
    const chosen=next.id?documents.find(d=>d.id===next.id):undefined;
    setChosenFolder(chosen?.folderId||'');setRename(next.mode==='folder'?(next.folderId?byFolder[next.folderId]||'':''):chosen?.title||'');
    setPanel(next);
  }
  function closePanel(){if(busy)return;setPanel(null);setPreview(null);setError('');setBatchFiles([]);setBatchTargets([]);restoreFocus();}
  async function change(operation:string,args:Record<string,unknown>,success:string,keep=false){
    const snapshot=latest.current;if(!snapshot||busy)return;
    setBusy(true);setError('');setNotice('');
    try{
      put(await post<Vault>('owner-document-change',{revision:snapshot.revision,operation,...args}));
      if(!keep){setPanel(null);restoreFocus();}
      setNotice(success);
    }catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  function reorder(id:string,target:string){
    if(id===target||busy||!orderEnabled)return;
    const base=documents.filter(d=>!d.trashedAt);
    const order=inFolder.map(d=>d.id),from=order.indexOf(id),to=order.indexOf(target);
    if(from<0||to<0)return;
    order.splice(to,0,order.splice(from,1)[0]);
    let cursor=0;
    const ids=base.map(row=>groupOf(row)===folder?order[cursor++]:row.id);
    void change('reorder',{ids},'Ordre des fichiers enregistré.');
  }
  function grab(e:ReactPointerEvent<HTMLButtonElement>,id:string){
    if(!orderEnabled||busy||e.button!==0)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    wasDragged.current=false;
    const timer=window.setTimeout(()=>{
      if(drag.current?.id!==id)return;
      drag.current.active=true;wasDragged.current=true;setDragView({id,target:id});
      setNotice('Déplace le fichier vers sa nouvelle position, puis relâche.');
    },480);
    drag.current={id,target:id,x:e.clientX,y:e.clientY,active:false,timer,pointer:e.pointerId};
  }
  function dragMove(e:ReactPointerEvent<HTMLButtonElement>){
    const pick=drag.current;if(!pick||pick.pointer!==e.pointerId)return;
    if(!pick.active){if(Math.hypot(e.clientX-pick.x,e.clientY-pick.y)>14){window.clearTimeout(pick.timer);drag.current=null;}return;}
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-amd-doc]')?.dataset.amdDoc;
    if(target&&inFolder.some(row=>row.id===target)&&target!==pick.target){pick.target=target;setDragView({id:pick.id,target});}
    if(e.clientY<90)window.scrollBy(0,-12);
    if(e.clientY>innerHeight-65)window.scrollBy(0,12);
  }
  function release(e:ReactPointerEvent<HTMLButtonElement>,cancel=false){
    const pick=drag.current;if(!pick||pick.pointer!==e.pointerId)return;
    window.clearTimeout(pick.timer);drag.current=null;setDragView(null);
    if(pick.active){
      if(!cancel&&pick.id!==pick.target)reorder(pick.id,pick.target);else setNotice('');
      window.setTimeout(()=>{wasDragged.current=false;},100);
    }
  }

  async function verifiedBlob(file:Version,controller:AbortController,mime:string){
      if(!file.parts?.length)throw new Error('Ce document est incomplet.');
      const parts:ArrayBuffer[]=[];
      for(let part=0;part<file.parts.length;part++){
        setProgress(`Lecture du fichier : ${part+1} / ${file.parts.length}…`);
        const response=await fetch(endpoint('owner-document-part',{id:file.id,part:String(part)}),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(25000)])});
        if(!response.ok)throw new Error(response.status===401?'Ta session a expiré. Actualise les documents.':'Le fichier est indisponible. Réessaie.');
        const bytes=await response.arrayBuffer();
        if(await sha(bytes)!==file.parts[part])throw new Error('Le fichier reçu est incomplet. Réessaie.');
        parts.push(bytes);
      }
      const blob=new Blob(parts,{type:mime});
      if(blob.size!==file.bytes||await sha(await blob.arrayBuffer())!==file.sha256)throw new Error('Le contrôle du fichier a échoué. Réessaie.');
      if(controller.signal.aborted)throw new DOMException('Lecture annulée','AbortError');
      return blob;
  }
  async function details(file:Doc,trigger?:HTMLElement){
    if(busy)return;
    openPanel({mode:'details',id:file.id},trigger);
    if(statsById[file.sha256])return;
    const controller=new AbortController();working.current=controller;setBusy(true);setError('');setNotice('');
    try{
      const blob=await verifiedBlob(file,controller,MIME[ext(file.name)]||'application/octet-stream');
      setProgress('Analyse du document sur ton appareil…');
      const {analyseDocument}=await import('./document-stats');
      const result=await analyseDocument(blob,file.name);
      if(!controller.signal.aborted)setStatsById(old=>({...old,[file.sha256]:result}));
    }catch(e){if(!controller.signal.aborted)setError(errorMessage(e));}
    finally{if(working.current===controller)working.current=null;setBusy(false);setProgress('');}
  }
  async function actFile(file:Version,mode:'open'|'download',trigger?:HTMLElement){
    if(busy)return;
    const canPreview=mode==='open'&&['pdf','txt'].includes(ext(file.name));
    if(canPreview)openPanel({mode:'open',id:file.id},trigger);
    const controller=new AbortController();working.current=controller;setBusy(true);setError('');setNotice('');
    try{
      const blob=await verifiedBlob(file,controller,canPreview?MIME[ext(file.name)]:'application/octet-stream');
      const url=URL.createObjectURL(blob);
      if(canPreview)setPreview({url,name:file.name});
      else{
        const link=document.createElement('a');link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();
        window.setTimeout(()=>URL.revokeObjectURL(url),60_000);
        setNotice('Téléchargement préparé.');
      }
    }catch(e){if(!controller.signal.aborted)setError(errorMessage(e));}
    finally{if(working.current===controller)working.current=null;setBusy(false);setProgress('');}
  }
  function pickFile(opts:{folderId:string|null;replacement?:Doc;category?:string}){
    if(busy||!vault)return;
    uploadPlan.current=opts;if(picker.current){picker.current.value='';picker.current.click();}
  }
  function selectionError(files:File[]){
    if(!files.length||files.length>7||files.reduce((n,f)=>n+f.size,0)>400000000)return 'Sélectionne 1 à 7 fichiers, pour un maximum de 400 Mo au total.';
    if(new Set(files.map(f=>f.name)).size!==files.length)return 'Deux fichiers portent le même nom. Renomme l’un des deux avant de recommencer.';
    if(files.some(f=>!Object.hasOwn(MIME,ext(f.name))||!f.size||f.size>MAX))return 'Choisis des fichiers PDF, DOCX, XLSX ou TXT de 200 Mo maximum chacun.';
    return '';
  }
  function selectBatch(files:File[]){
    if(!files.length)return;
    const err=selectionError(files);if(err){setError(err);setBatchFiles([]);setBatchTargets([]);return;}
    setError('');setBatchFiles(files);setBatchTargets(files.map(()=> ''));
  }
  const eligible=(file:File)=>documents.filter(d=>!d.trashedAt&&ext(d.name)===ext(file.name));
  const batchReady=batchFiles.length>0&&batchTargets.every(t=>!!t)&&new Set(batchTargets).size===batchFiles.length;
  async function submitBatch(event:FormEvent){
    event.preventDefault();
    if(!batchReady||busy)return;
    const matches=batchFiles.map((f,i)=>eligible(f).find(d=>d.id===batchTargets[i]));
    if(matches.some(d=>!d)){setError('Un des documents a changé. Vérifie les fichiers à remplacer.');return;}
    await sendUploads(batchFiles.map((file,i)=>({file,folderId:matches[i]!.folderId,replacement:matches[i]!})),true);
  }
  async function upload(file:File){
    const plan=uploadPlan.current;
    if(plan)await sendUploads([{...plan,file}],false);
    uploadPlan.current=null;
  }
  async function sendUploads(entries:UploadEntry[],isBatch:boolean){
    const snapshot=latest.current;if(!snapshot||busy)return;
    const selection=selectionError(entries.map(e=>e.file));
    if(selection){setError(selection);return;}
    if(entries.some(({file,replacement})=>replacement&&ext(replacement.name)!==ext(file.name))){setError('Choisis un fichier du même format pour garder cette fiche et son historique.');return;}
    const controller=new AbortController();working.current=controller;setBusy(true);setError('');setNotice('');
    const postHeaders=(mime:string)=>({'Content-Type':mime});
    const options=()=>({method:'POST',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(120000)])});
    try{
      const payload=[];
      for(const [i,{file,folderId,category,replacement}] of entries.entries()){
        setProgress(isBatch?`Vérification : fichier ${i+1} sur ${entries.length}…`:'Vérification du fichier…');
        const checksum=await sha(await file.arrayBuffer());const parts:string[]=[];
        for(let offset=0;offset<file.size;offset+=PART){
          if(controller.signal.aborted)return;
          parts.push(await sha(await file.slice(offset,offset+PART).arrayBuffer()));
        }
        payload.push({name:file.name,title:replacement?.title||file.name.replace(/\.[^.]+$/,''),category:replacement?.category||category||CATEGORIES.find(c=>c===byFolder[folderId||''])||'Présentation',mime:MIME[ext(file.name)],bytes:file.size,parts,sha256:checksum,folderId,...(replacement?{id:replacement.id,expectedSha256:replacement.sha256}:{})});
      }
      const draft=await request<{uploadId:string;files:{id:string}[]}>('owner-begin-upload',{
        ...options(),headers:postHeaders('application/json'),body:JSON.stringify({revision:snapshot.revision,files:payload}),
      });
      if(!draft.uploadId||draft.files?.length!==entries.length||draft.files.some(f=>!f.id))throw new Error('L’import n’a pas été préparé.');
      let sent=0;const total=payload.reduce((n,p)=>n+p.parts.length,0);
      for(const [i,{file}] of entries.entries()){
        const {id}=draft.files[i];const {parts}=payload[i];
        for(let part=0;part<parts.length;part++){
          setProgress(`Import : ${++sent} / ${total}…`);
          await request('owner-upload-part',{...options(),headers:{'X-Content-SHA256':parts[part],'Content-Type':'application/octet-stream'},body:file.slice(part*PART,(part+1)*PART)},{
            upload:draft.uploadId,id,part:String(part)
          });
        }
      }
      setProgress('Vérification et rangement…');
      await request('owner-publish-upload',{...options(),headers:postHeaders('application/json'),body:JSON.stringify({uploadId:draft.uploadId})});
      put(await request<Vault>('owner-documents',{signal:controller.signal}));
      setPanel(null);setBatchFiles([]);setBatchTargets([]);restoreFocus();
      setNotice(entries.length>1?`${entries.length} nouvelles versions enregistrées. Les anciennes restent dans l’historique.`:entries[0].replacement?'Nouvelle version enregistrée. L’ancienne reste dans l’historique.':'Document importé. Il reste privé.');
      if(!isBatch){
        const {file}=entries[0];const checksum=payload[0].sha256;
        void import('./document-stats').then(({analyseDocument})=>analyseDocument(file,file.name)).then(stats=>{if(!controller.signal.aborted)setStatsById(old=>({...old,[checksum]:stats}));}).catch(()=>{});
      }
    }catch(e){if(!controller.signal.aborted)setError(errorMessage(e));}
    finally{if(working.current===controller)working.current=null;setBusy(false);setProgress('');}
  }

  function goFolder(id:string|null){setFolder(id);setQuery('');setFormat('');setTrash(false);setError('');}
  const panelTitle=panel?.mode==='batch'?'Remplacer des fichiers':panel?.mode==='folder'?(panel.folderId?'Renommer le dossier':'Nouveau dossier'):panel?.mode==='move'?'Déplacer dans un dossier':panel?.mode==='versions'?'Historique des versions':panel?.mode==='trash'?'Mettre à la corbeille':panel?.mode==='rename'?'Renommer le document':panel?.mode==='order'?'Changer la position':panel?.mode==='open'?'Ouvrir le document':panel?.mode==='details'?'Détails du document':item?.title||'Actions du fichier';
  return <main className="amd-documents">
    <header className="amd-hero"><p>Espace d’auteur · Privé</p><h1>Documents et éditeurs</h1><p>Tes fichiers et les accès éditeurs, au même endroit.</p></header>
    <nav className="amd-tabs" aria-label="Documents et autorisations">
      <button type="button" aria-pressed={view==='files'} data-site-return-action={view==='access'||undefined} onClick={()=>setView('files')}>Documents</button>
      <button type="button" aria-pressed={view==='access'} onClick={()=>setView('access')}>Accès éditeurs</button>
    </nav>
    {loading&&<p className="amd-note" role="status">Ouverture des documents privés…</p>}
    {error&&!panel&&<p className="amd-error" role="alert">{error}{!vault&&!loading&&<> <button className="amd-btn amd-btn-secondary" type="button" onClick={()=>void load()}>Réessayer</button></>}</p>}
    {notice&&!panel&&<p className="amd-note" role="status">{notice}</p>}
    {progress&&!panel&&<p className="amd-note" role="status">{progress}</p>}
    {view==='access'&&connected&&<EditorAccess/>}
    {view==='files'&&vault&&<section aria-label="Mes documents privés">
      <div className="amd-search-controls">
        <label className="amd-search"><Icon name="search"/><input type="search" aria-label="Rechercher un fichier ou un dossier" placeholder="Rechercher un fichier ou un dossier…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <label className="amd-filter"><span className="am-sr-only">Filtrer par type de document</span><select value={format} onChange={e=>setFormat(e.target.value)}><option value="">Tous les types</option>{Object.keys(MIME).map(t=><option key={t} value={t}>{t.toUpperCase()}</option>)}</select></label>
      </div>
      <div className="amd-toolbar">
        <div className="amd-crumb" id="amd-folder-crumb" tabIndex={-1}>{folder||trash?<button className="amd-crumb-back" type="button" data-site-return-action disabled={busy} onClick={()=>goFolder(null)}><Icon name="left"/>Dossiers</button>:'Mes documents'}{folder&&<span> / {folderLabel}</span>}{trash&&<span> / Corbeille</span>}</div>
        {!trash&&<button className="amd-btn" type="button" disabled={busy} onClick={()=>pickFile({folderId:virtualFolder?null:folder,category:virtualFolder?folder?.slice('category:'.length):undefined})}><Icon name="upload"/>Importer un fichier</button>}
      </div>
      <div className="amd-tools">
        {!trash&&<WritingPilot/>}
        {!trash&&<button className="amd-btn amd-btn-secondary" type="button" disabled={busy} onClick={e=>openPanel({mode:'folder',folderId:folder&&!virtualFolder?folder:undefined},e.currentTarget)}><Icon name={folder&&!virtualFolder?'edit':'plus'}/>{folder&&!virtualFolder?'Renommer le dossier':'Nouveau dossier'}</button>}
        {!trash&&<button className="amd-btn amd-btn-secondary" type="button" disabled={busy} onClick={e=>openPanel({mode:'batch'},e.currentTarget)}><Icon name="upload"/>Remplacer en lot</button>}
        <button className="amd-btn amd-btn-secondary" type="button" aria-pressed={trash} disabled={busy} onClick={()=>{setTrash(!trash);setQuery('');setFormat('');}}><Icon name="trash"/>Corbeille</button>
      </div>
      {!!shownFolders.length&&<><h2 className="amd-section-label">{q?'Dossiers trouvés':'Dossiers'}</h2><ul className="amd-list amd-folders" role="list">
        {shownFolders.map(f=><li key={f.id}><button className="amd-folder-row" type="button" onClick={()=>goFolder(f.id)}><FileIcon name="folder"/><span><strong>{f.name}</strong><small>{documents.filter(d=>!d.trashedAt&&groupOf(d)===f.id).length} document(s)</small></span><Icon name="arrow" className="amd-arrow"/></button></li>)}
      </ul></>}
      {(trash||q||folder||!!shown.length||!shownFolders.length)&&<>
        <h2 className="amd-section-label">{trash?'Fichiers à la corbeille':q?'Fichiers trouvés':folder?'Fichiers du dossier':'Fichiers non classés'}</h2>
        {orderEnabled&&<p className="amd-help" id="amd-order-hint">Appui long sur la poignée pour déplacer un fichier. Un appui simple ouvre « Monter / Descendre ».</p>}
        {shown.length?<ul className="amd-list" role="list">{shown.map(d=><li key={d.id} data-amd-doc={d.id} className={`amd-file-row${dragView?.id===d.id?' is-grabbed':''}${dragView?.target===d.id?' is-drop-target':''}`}>
          <button type="button" className="amd-file-name" disabled={busy} onClick={e=>{if(trash)openPanel({mode:'actions',id:d.id},e.currentTarget);else void actFile(d,'open',e.currentTarget);}}>
            <FileIcon name="file"/><span><strong>{d.title}</strong><small>{info(d)}{q&&byFolder[groupOf(d)]&&' · '+byFolder[groupOf(d)]}{trash&&d.trashedAt&&' · Mise à la corbeille le '+when(d.trashedAt)}</small><small className="amd-visibility">{d.visibility==='editor'?'Dossier partagé':'Privé'} · {statsById[d.sha256]?.pages!=null?`${statsById[d.sha256].pages} page(s)`:statsById[d.sha256]?'Pages indisponibles':'Pages : voir Détails'}</small></span>
          </button>
          {orderEnabled&&<button className="amd-icon-btn amd-grip" type="button" aria-label={'Réordonner « '+d.title+' »'} aria-describedby="amd-order-hint" disabled={busy} onPointerDown={e=>grab(e,d.id)} onPointerMove={dragMove} onPointerUp={e=>release(e)} onPointerCancel={e=>release(e,true)} onClick={e=>{if(!wasDragged.current)openPanel({mode:'order',id:d.id},e.currentTarget);}}><Icon name="grip"/></button>}
          <button type="button" className="amd-icon-btn" disabled={busy} aria-label={'Actions pour « '+d.title+' »'} onClick={e=>openPanel({mode:'actions',id:d.id},e.currentTarget)}><Icon name="more"/></button>
        </li>)}</ul>:<p className="amd-note">{trash?'La corbeille est vide.':q||format?'Aucun document ne correspond.':'Aucun fichier dans ce dossier.'}</p>}
      </>}
      <input ref={picker} type="file" accept=".pdf,.docx,.xlsx,.txt" tabIndex={-1} aria-hidden="true" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);}}/>
    </section>}

    <dialog ref={dialog} className="amd-dialog" aria-labelledby="amd-dialog-title" onCancel={e=>{e.preventDefault();closePanel();}}>
      {panel&&<>
        <header className="amd-dialog-head"><div><p>{panel.mode==='actions'?'Actions du fichier':'Mes documents privés'}</p><h2 id="amd-dialog-title">{panelTitle}</h2>{item&&<p>{info(item)}</p>}</div><button className="amd-icon-btn" type="button" aria-label="Fermer" disabled={busy} onClick={closePanel}><Icon name="close"/></button></header>
        {error&&<p className="amd-error" role="alert">{error}</p>}
        {progress&&<p className="amd-note" role="status">{progress}</p>}
        {notice&&<p className="amd-note" role="status">{notice}</p>}
        {panel.mode==='batch'&&<form className="amd-dialog-form" onSubmit={submitBatch}>
          <p>Choisis jusqu’à 7 fichiers d’un coup, puis indique le document à remplacer pour chacun. Les anciennes versions restent récupérables.</p>
          <input ref={batchPicker} type="file" multiple accept=".pdf,.docx,.xlsx,.txt" tabIndex={-1} aria-hidden="true" hidden onChange={e=>selectBatch(Array.from(e.target.files||[]))}/>
          <button type="button" className="amd-btn amd-btn-secondary" disabled={busy} onClick={()=>{if(batchPicker.current){batchPicker.current.value='';batchPicker.current.click();}}}><Icon name="upload"/>{batchFiles.length?'Modifier la sélection':'Choisir les fichiers'}</button>
          {batchFiles.map((file,i)=><label className="amd-batch-file" key={file.name}><strong>{file.name}</strong><span>{size(file.size)} · Remplacer :</span><select aria-label={'Document à remplacer par '+file.name} disabled={busy} value={batchTargets[i]} onChange={e=>{const target=e.target.value;setBatchTargets(old=>old.map((id,j)=>i===j?target:id));}}>
            <option value="">Choisir le document existant</option>
            {eligible(file).map(d=><option key={d.id} value={d.id} disabled={batchTargets.some((id,j)=>j!==i&&id===d.id)}>{d.title} · {d.category}</option>)}
          </select></label>)}
          {batchFiles.length>0&&<button type="submit" className="amd-btn" disabled={!batchReady||busy}>{batchFiles.length===1?'Remplacer le fichier':`Remplacer les ${batchFiles.length} fichiers`}</button>}
        </form>}
        {panel.mode==='actions'&&item&&<div className="amd-action-list">
          {item.trashedAt?
            <Action name="restore" disabled={busy} onClick={()=>void change('restore',{id:item.id},'Document restauré.')}>Restaurer le document</Action>:
            <>
              <Action name="download" disabled={busy} onClick={()=>void actFile(item,'download')}>Télécharger</Action>
              <Action name="details" disabled={busy} onClick={()=>void details(item)}>Détails<small>Pages, poids, mots et signes</small></Action>
              <Action name="upload" disabled={busy} onClick={()=>pickFile({folderId:item.folderId,replacement:item})}>Remplacer par un fichier<small>L’ancienne version reste disponible</small></Action>
              <Action name="edit" disabled={busy} onClick={()=>openPanel({mode:'rename',id:item.id})}>Renommer le document</Action>
              <Action name="folder" disabled={busy} onClick={()=>openPanel({mode:'move',id:item.id})}>Déplacer dans un dossier</Action>
              <Action name="clock" disabled={busy} onClick={()=>openPanel({mode:'versions',id:item.id})}>Voir l’historique des versions</Action>
              {item.visibility==='editor'&&<a className="amd-action" href={mail()}><Icon name="mail"/><span>Partager par mail<small>Ouvre un brouillon avec le lien de l’accès protégé, sans code.</small></span><Icon name="arrow"/></a>}
              <Action name="trash" warning disabled={busy} onClick={()=>openPanel({mode:'trash',id:item.id})}>Mettre à la corbeille</Action>
            </>}
        </div>}
        {panel.mode==='open'&&preview&&<div className="amd-dialog-actions"><a className="amd-btn" href={preview.url} target="_blank" rel="noopener noreferrer">Ouvrir dans un onglet</a><a className="amd-btn amd-btn-secondary" href={preview.url} download={preview.name}>Télécharger</a></div>}
        {panel.mode==='move'&&item&&<form className="amd-dialog-form" onSubmit={e=>{e.preventDefault();void change('move',{id:item.id,folderId:chosenFolder||null},'Document déplacé.');}}>
          <p>Les autorisations d’accès ne changent pas.</p><label>Dossier de destination<select value={chosenFolder} onChange={e=>setChosenFolder(e.target.value)}><option value="">Mes documents (sans dossier)</option>{customFolders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
          <button className="amd-btn" type="submit" disabled={busy||(chosenFolder||null)===item.folderId}>Déplacer</button>
        </form>}
        {panel.mode==='trash'&&item&&<div className="amd-dialog-form"><p>Le fichier et ses versions restent récupérables. Les éditeurs ne pourront plus ouvrir ce fichier tant qu’il est à la corbeille.</p><div className="amd-dialog-actions"><button type="button" className="amd-btn amd-btn-secondary" onClick={()=>openPanel({mode:'actions',id:item.id})}>Annuler</button><button type="button" className="amd-btn amd-btn-danger" disabled={busy} onClick={()=>void change('trash',{id:item.id},'Document mis à la corbeille.')}>Mettre à la corbeille</button></div></div>}
        {panel.mode==='rename'&&item&&<form className="amd-dialog-form" onSubmit={e=>{e.preventDefault();void change('edit',{id:item.id,title:rename.trim()},'Document renommé.');}}><label>Nouveau titre<input value={rename} maxLength={180} required onChange={e=>setRename(e.target.value)}/></label><button className="amd-btn" type="submit" disabled={busy||!rename.trim()||rename.trim()===item.title}>Enregistrer le titre</button></form>}
        {panel.mode==='folder'&&<form className="amd-dialog-form" onSubmit={e=>{e.preventDefault();void change(panel.folderId?'rename-folder':'create-folder',{id:panel.folderId,name:rename.trim()},panel.folderId?'Dossier renommé.':'Dossier créé.');}}><label>Nom du dossier<input value={rename} maxLength={80} required onChange={e=>setRename(e.target.value)}/></label><button className="amd-btn" type="submit" disabled={busy||!rename.trim()||(panel.folderId!==undefined&&rename.trim()===byFolder[panel.folderId])}>Enregistrer le dossier</button></form>}
        {panel.mode==='order'&&item&&<div className="amd-action-list">
          {(()=>{
            const n=inFolder.findIndex(x=>x.id===item.id);
            return <><Action name="up" disabled={busy||n<1} onClick={()=>reorder(item.id,inFolder[n-1].id)}>Monter le fichier</Action><Action name="down" disabled={busy||n<0||n===inFolder.length-1} onClick={()=>reorder(item.id,inFolder[n+1].id)}>Descendre le fichier</Action></>;
          })()}
        </div>}
        {panel.mode==='details'&&item&&(()=>{
          const stats=statsById[item.sha256];
          return <div className="amd-file-details">
            <h3>{item.title}</h3>
            <dl>
              <dt>Poids</dt><dd>{size(item.bytes)}</dd>
              <dt>Pages</dt><dd>{stats?.pages?.toLocaleString('fr-FR')??(busy?'Analyse en cours…':'Indisponible')}</dd>
              <dt>Mots</dt><dd>{stats?.words?.toLocaleString('fr-FR')??(busy?'Analyse en cours…':'Indisponible')}</dd>
              <dt>Signes, espaces compris</dt><dd>{stats?.charactersWithSpaces?.toLocaleString('fr-FR')??(busy?'Analyse en cours…':'Indisponible')}</dd>
            </dl>
            {!busy&&<p>{stats?.pageSource==='word-properties'?'Nombre de pages tiré de la dernière mise en page enregistrée dans Word.':stats?.pageSource==='pdf'?'Les mots et les signes sont calculés sur le texte extractible du PDF, sans reconnaissance des images.':'Le nombre de pages dépend parfois de la mise en page ou du format.'}</p>}
          </div>;
        })()}
        {panel.mode==='versions'&&item&&<div className="amd-version-list">
          <p><strong>Version actuelle</strong> · {when(item.updatedAt)}</p>
          {!item.versions?.length&&<p>Aucune version antérieure enregistrée.</p>}
          {item.versions?.map(v=><section className="amd-version" key={v.id}><h3>Version du {when(v.updatedAt)}</h3><p>{info(v)}</p>
            <div className="amd-dialog-actions"><button className="amd-btn amd-btn-secondary" type="button" disabled={busy} onClick={()=>void actFile(v,'download')}><Icon name="download"/>Télécharger</button><button className="amd-btn amd-btn-secondary" type="button" disabled={busy} onClick={()=>{if(window.confirm('Rétablir cette version ? La version actuelle sera conservée dans l’historique.'))void change('restore-version',{id:item.id,versionId:v.id},'Version antérieure rétablie.');}}>Rétablir cette version</button></div>
          </section>)}
        </div>}
      </>}
    </dialog>
  </main>;
}
