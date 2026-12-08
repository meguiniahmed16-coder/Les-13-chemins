import {useEffect,useMemo,useState,type FormEvent} from 'react';
// The same pure collector is used by the public page and by this preview.
import {collectEditableFields,normalizePagePath} from '../site-editor-content.js';
import './pages.css';

type Field={key:string,tag:string,original:string};
type Saved={id:string,value:string};
type PageEntry={path:string,label:string};
const editorLink=(path:string)=>'/admin-blog.html?view=pages&page='+encodeURIComponent(path);
const contentApi=(path:string)=>'/api/admin/pages?page='+encodeURIComponent(path);
const parse=(text:string,type:'text/html'|'application/xml')=>new DOMParser().parseFromString(text,type);
const home:PageEntry={path:'/',label:'Page d’accueil'};
const shortcuts:PageEntry[]=[home,{path:'/presentation.html',label:'Comprendre le projet'},{path:'/le-livre.html',label:'Le livre'},{path:'/jeu.html',label:'Le voyage et les jeux'},{path:'/videos/',label:'Les films · texte de présentation'},{path:'/ahmed-marie.html',label:'Le blog · présentation'},{path:'/soutien.html',label:'Soutenir'},{path:'/l-odeur-du-bois.html',label:'L’odeur du bois · présentation'}];
const fixedTitles=new Map(shortcuts.map(x=>[x.path,x.label]));

export default function PagesEditor(){
 const route=new URLSearchParams(location.search).get('page');
 const path=route?normalizePagePath(route):null;
 const [listing,setListing]=useState<PageEntry[]>(shortcuts);
 const [title,setTitle]=useState('');
 const [fields,setFields]=useState<Field[]>([]);
 const [saved,setSaved]=useState<Record<string,string>>({});
 const [draft,setDraft]=useState<Record<string,string>>({});
 const [revision,setRevision]=useState<string|null>(null);
 const [query,setQuery]=useState('');
 const [busy,setBusy]=useState(false);
 const [published,setPublished]=useState(false);
 const [loading,setLoading]=useState(Boolean(path));
 const [loadError,setLoadError]=useState('');
 const [saveError,setSaveError]=useState('');
 useEffect(()=>{
   const abort=new AbortController();
   if(!path){
    void (async()=>{try{
     const r=await fetch('/sitemap.xml',{signal:abort.signal});
     if(!r.ok)return;
     const xml=parse(await r.text(),'application/xml');
     const found=new Map(shortcuts.map(x=>[x.path,x]));
     for(const loc of xml.getElementsByTagNameNS('*','loc')){
      const url=new URL(loc.textContent||'',location.origin);
      if(url.origin!==location.origin)continue;
      const key=normalizePagePath(url.pathname);if(!key||found.has(key)||/\.xml$/.test(key))continue;
      const last=key.split('/').filter(Boolean).at(-1)?.replace(/\.html$/,'').replace(/-/g,' ')||key;
      found.set(key,{path:key,label:last[0].toLocaleUpperCase('fr')+last.slice(1)});
     }setListing([...found.values()]);
    }catch{}})();
    return ()=>abort.abort();
   }
   setLoading(true);
   void (async()=>{try{
    const [page,settings]=await Promise.all([
     fetch(path,{signal:abort.signal,redirect:'follow'}),
     fetch(contentApi(path),{signal:abort.signal,cache:'no-store',credentials:'same-origin'})
    ]);
    if(!page.ok||!(page.headers.get('content-type')||'').includes('text/html')||new URL(page.url).origin!==location.origin)throw Error('Cette page publique est introuvable.');
    if(!settings.ok)throw Error(settings.status===401?'Reconnecte-toi pour éditer cette page.':'Impossible de charger les textes enregistrés.');
    const document=parse(await page.text(),'text/html');
    const data=await settings.json();
    const available=collectEditableFields(document).slice(0,100) as Field[];
    const values=Object.fromEntries((data.fields as Saved[]).map(x=>[x.id,x.value])) as Record<string,string>;
    if(abort.signal.aborted)return;
    setTitle(fixedTitles.get(path)||document.querySelector('main h1')?.textContent?.trim()||document.title||path);
    setFields(available);setSaved(values);setDraft(values);setRevision(data.revision??null);
   }catch(e){if(!abort.signal.aborted)setLoadError(e instanceof Error?e.message:'Page indisponible.');}
   finally{if(!abort.signal.aborted)setLoading(false);}})();
   return ()=>abort.abort();
 },[path]);
 const q=query.trim().toLocaleLowerCase('fr');
 const visible=useMemo(()=>fields.filter(f=>(saved[f.key]??f.original).toLocaleLowerCase('fr').includes(q)),[fields,saved,q]);
 const changed=fields.some(f=>(draft[f.key]??f.original)!==(saved[f.key]??f.original));
 useEffect(()=>{
  if(!changed)return;
  const guard=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
  window.addEventListener('beforeunload',guard);
  return ()=>window.removeEventListener('beforeunload',guard);
 },[changed]);
 async function publish(event:FormEvent){
  event.preventDefault();if(!path||!changed||busy)return;
  setBusy(true);setSaveError('');setPublished(false);
  try{
   const next=fields.filter(f=>draft[f.key]!==undefined&&draft[f.key]!==f.original).map(f=>({id:f.key,value:draft[f.key]}));
   const response=await fetch(contentApi(path),{method:'PUT',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({fields:next,revision})});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Publication impossible.');
   const values=Object.fromEntries((data.fields as Saved[]).map(x=>[x.id,x.value]));
   setSaved(values);setDraft(values);setRevision(data.revision);setPublished(true);
  }catch(e){setSaveError(e instanceof Error?e.message:'Publication impossible.');}
  finally{setBusy(false);}
 }
 return <main className="am-pages">
 <p className="am-eyebrow">Administration · Édition du site</p>
 <h1>{path?(title||'Éditer la page'):'Pages du site'}</h1>
 <div className="am-pages-nav"><a className="am-button am-button-secondary" href="/admin-blog.html?view=dashboard">Tableau de bord</a>
 {path&&<><a className="am-button am-button-secondary" href="/admin-blog.html?view=pages">Choisir une page</a><a className="am-button am-button-secondary" href={path} target="_blank" rel="noopener">Voir la page ↗</a></>}</div>
 {!path?<><p>Choisis la page dont tu veux modifier les textes. Tu peux aussi partir du bouton « Éditer » sur la page elle-même.</p>
 {route&&<p role="alert">Cette adresse ne correspond pas à une page publique éditable.</p>}
 <label>Rechercher une page<input type="search" value={query} onChange={e=>setQuery(e.currentTarget.value)}/></label>
 <ul className="am-pages-links">{listing.filter(item=>(item.label+' '+item.path).toLocaleLowerCase('fr').includes(q)).map(item=><li key={item.path}><a href={editorLink(item.path)}>{item.label} <span aria-hidden="true">→</span></a></li>)}</ul></>:
 loading?<p role="status">Lecture des textes de la page…</p>:
 loadError?<p role="alert">{loadError}</p>:
 !fields.length?<p>Cette page ne comporte pas de texte éditable ici. Les outils interactifs conservent leurs propres réglages.</p>:
 <form onSubmit={publish}>
 <p>Modifie les titres et les textes ci-dessous. Les liens, les images et la mise en page ne changent pas.</p>
 <label>Rechercher dans les textes<input type="search" value={query} onChange={e=>setQuery(e.currentTarget.value)}/></label>
 <div className="am-pages-save"><button className="am-button" disabled={!changed||busy}>{busy?'Publication…':'Publier les modifications'}</button>
 {published&&<span role="status">Modifications publiées.</span>}{saveError&&<span role="alert">{saveError}</span>}</div>
 <ol className="am-pages-fields">{visible.map(f=>{
  const current=draft[f.key]??f.original;
  const heading=/^h[1-6]$/.test(f.tag);
  const rename=(value:string)=>{setDraft(previous=>({...previous,[f.key]:value}));setPublished(false);};
  return <li key={f.key}><label htmlFor={'field-'+f.key}>{heading?'Titre':'Texte'} <small>{current!==f.original?'· personnalisé':''}</small></label>
   {heading?<input id={'field-'+f.key} maxLength={3500} value={current} required onChange={e=>rename(e.currentTarget.value)}/>:<textarea id={'field-'+f.key} rows={Math.min(7,Math.max(2,Math.ceil(current.length/95)))} maxLength={3500} value={current} onChange={e=>rename(e.currentTarget.value)}/>}
   {current!==f.original&&<button type="button" className="am-button am-button-secondary" onClick={()=>rename(f.original)}>Rétablir le texte d’origine</button>}
  </li>;
 })}</ol>{!visible.length&&<p>Aucun texte ne correspond à cette recherche.</p>}
 </form>}
 </main>;
}
