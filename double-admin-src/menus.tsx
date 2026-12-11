import {useEffect,useRef,useState,type ReactNode} from 'react';
import './menu-admin.css';

const endpoint='/api/admin/menus';
const mainId='navigation-principale';
const maxMenus=20,maxItems=24;
const marks={
 book:['Livre ouvert','M4 5.5c2.8-.9 5.4 0 8 1.8v12c-2.6-1.8-5.2-2.7-8-1.8zm16 0c-2.8-.9-5.4 0-8 1.8v12c2.6-1.8 5.2-2.7 8-1.8z'],
 audio:['Écoute','M4 11v2m4-5v8m4-12v16m4-12v8m4-5v2'],
 game:['Jeu','M6 8h12l3 7-2 2-4-3H9l-4 3-2-2 3-7zm2 2v3m-1.5-1.5h3m6.5 0h.01m2 1.5h.01'],
 film:['Film','M4 5h16v14H4zm6 4 5 3-5 3z'],
 map:['Carte','M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5zm6-2v16m6-14v16'],
 home:['Accueil','m3 10 9-7 9 7M5 9v12h14V9M10 21v-6h4v6'],
 star:['Étoile','M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z'],
 person:['Personnage','M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 20v-1a7 7 0 0 1 14 0v1'],
 bag:['Sac','M4 8h16l1 12H3L4 8zm5 1V6a3 3 0 0 1 6 0v3'],
 link:['Lien','m10 14 4-4M7 17l-2 2a3.5 3.5 0 0 1-5-5l5-5a3.5 3.5 0 0 1 5 0m4 6 2-2 4-4a3.5 3.5 0 0 0-5-5l-3 3'],
 menu:['Menu','M4 6h16M4 12h16M4 18h16'],
 mail:['Courrier','M3 6h18v12H3zM3 7l9 6 9-6'],
} as const;
type Icon=keyof typeof marks;
type Format='dropdown'|'accordion'|'links';
type Source={kind:'manual'|'category'|'keyword';value:string};
type Item={id:string;title:string;href:string;icon:Icon};
type Menu={id:string;title:string;icon:Icon;format:Format;placement:'navigation'|'page';page:string;source:Source;items:Item[]};
type CatalogItem={title:string;href:string;kind:string;categories?:string[];keywords?:string[];description?:string};
type Data={draft:{menus:Menu[]};published:{menus:Menu[]};revision:string|null;catalog:CatalogItem[]};
const formatNames:Record<Format,string>={links:'Liste de liens',dropdown:'Menu déroulant',accordion:'Accordéon'};
const arrow='M4.5 12h14M13.5 7l5 5-5 5';
const chevron='m6 9 6 6 6-6';
const cross='m6 6 12 12M18 6 6 18';
const normal=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const same=(a:Menu[],b:Menu[])=>JSON.stringify(a)===JSON.stringify(b);
const catalogType=(c:CatalogItem)=>c.kind==='category'?'Catégorie':c.kind==='post'||c.kind==='billet'||c.href.includes('/blog/billets/')?'Billet':'Page';
const contentIcon=(c:CatalogItem):Icon=>catalogType(c)==='Billet'||catalogType(c)==='Catégorie'?'book':c.href.startsWith('/films/')?'film':c.href.startsWith('/podcast')?'audio':c.href.startsWith('/carte')?'map':c.href==='/jeu'?'game':c.href==='/l-odeur-du-bois.html'?'bag':'link';
function newId(prefix:string){return prefix+'-'+crypto.randomUUID().replace(/-/g,'').slice(0,12);}
function validLink(value:string){
 const t=value.trim();
 if(!t||/[\u0000-\u001f\\]/.test(t)||!(t.startsWith('/')&&!t.startsWith('//')||/^https:\/\//i.test(t)))return false;
 try { const u=new URL(t,location.origin);return [location.origin,'https://tectonique-des-ames.com','https://www.tectonique-des-ames.com'].includes(u.origin)&&!u.username&&!u.password; } catch{return false}
}
function kindMatches(c:CatalogItem,s:Source){
 const val=normal(s.value);
 if(!val||s.kind==='manual')return false;
 const matches=(a:string[])=>a.some(x=>normal(x)===val);
 if(s.kind==='category')return matches(c.categories||[]);
 return matches(c.keywords||[])||normal([c.title,c.description||'',...(c.categories||[])].join(' ')).includes(val);
}
function options(list:CatalogItem[],type:'categories'|'keywords'){
 return [...new Set(list.flatMap(i=>i[type]||[]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
}
function move<T>(rows:T[],from:number,to:number){
 if(from<0||to<0||from>=rows.length||to>=rows.length||from===to)return rows;
 const n=rows.slice();n.splice(to,0,n.splice(from,1)[0]);return n;
}
function svg(d:string){return <svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24"><path d={d}/></svg>;}
function Mark({icon}:{icon:Icon}){
 return svg(marks[icon]?.[1]||marks.link[1]);
}
function IconPicker({label,value,onChange}:{label:string;value:Icon;onChange:(i:Icon)=>void}){
 return <label className="mam-label mam-icon-field"><span>{label}</span><span className="mam-icon-control"><Mark icon={value}/><select aria-label={label} value={value} onChange={e=>onChange(e.currentTarget.value as Icon)}>{Object.entries(marks).map(([v,[text]])=><option key={v} value={v}>{text}</option>)}</select></span></label>;
}
function Reorder({index,total,name,onMove}:{index:number;total:number;name:string;onMove:(to:number)=>void}){
 return <span className="mam-reorder">
  <button type="button" className="mam-mini" aria-label={'Monter '+name} title={'Monter '+name} disabled={index===0} onClick={()=>onMove(index-1)}>{svg('M12 20V4m-6 6 6-6 6 6')}</button>
  <button type="button" className="mam-mini" aria-label={'Descendre '+name} title={'Descendre '+name} disabled={index===total-1} onClick={()=>onMove(index+1)}>{svg('M12 4v16m-6-6 6 6 6-6')}</button>
 </span>;
}
function previewItems(menu:Menu,catalog:CatalogItem[]){
 const manual=menu.items.filter(i=>i.title.trim()&&i.href.trim());
 const seen=new Set(manual.map(i=>i.href));
 return [...manual,...catalog.filter(c=>kindMatches(c,menu.source)&&!seen.has(c.href)).map((c,index)=>({id:'auto-'+index,title:c.title,href:c.href,icon:contentIcon(c)}))];
}
function Preview({menu,catalog}:{menu:Menu;catalog:CatalogItem[]}){
 const [open,setOpen]=useState(true);
 const [remote,setRemote]=useState<{menu:Menu;links:Item[];error?:string}|null>(null);
 const automatic=menu.source.kind!=='manual'&&!!menu.source.value.trim();
 useEffect(()=>{
  if(!automatic)return;
  const abort=new AbortController();
  const t=setTimeout(async()=>{
   try{
    const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',signal:abort.signal,headers:{'content-type':'application/json'},body:JSON.stringify({menus:[menu]})});
    const body=await response.json().catch(()=>({}));
    if(!response.ok||!Array.isArray(body?.menus?.[0]?.items))throw Error(body.error||'Les résultats automatiques n’ont pas pu être vérifiés.');
    if(!abort.signal.aborted)setRemote({menu,links:body.menus[0].items});
   }catch(e){if(!abort.signal.aborted)setRemote({menu,links:previewItems(menu,catalog),error:e instanceof Error?e.message:'Aperçu exact indisponible.'});}
  },160);
  return()=>{clearTimeout(t);abort.abort();};
 },[menu,automatic,catalog]);
 const links=automatic&&remote?.menu===menu?remote.links:previewItems(menu,catalog);
 const title=menu.title.trim()||'Nouveau menu';
 const content=<ul className="mam-preview-list" aria-label="Liens dans l’ordre choisi">
  {links.map(item=><li key={item.id}><Mark icon={item.icon}/><span><strong>{item.title}</strong><small>{item.href}</small></span>{svg(arrow)}</li>)}
  {!links.length&&<li className="mam-preview-empty">Ce menu n’a pas encore de liens à afficher.</li>}
 </ul>;
 return <div className={'mam-preview mam-preview-'+menu.format}>
  {automatic&&<p className="mam-help" role="status">{remote?.menu!==menu?'Vérification des liens automatiques…':remote.error?'Aperçu provisoire : '+remote.error:'Liens automatiques vérifiés à partir des contenus publiés.'}</p>}
  {menu.format==='links'?<><p className="mam-preview-heading"><Mark icon={menu.icon}/>{title}</p>{content}</>:
   <><button type="button" className="mam-preview-trigger" onClick={()=>setOpen(!open)} aria-expanded={open}><Mark icon={menu.icon}/><span>{title}</span>{svg(chevron)}</button>
   {open&&(menu.format==='dropdown'?<div className="mam-preview-bubble"><header><strong>{title}</strong><button type="button" className="mam-mini" onClick={()=>setOpen(false)} aria-label="Fermer le menu d’aperçu">{svg(cross)}</button></header>{content}</div>:<div className="mam-preview-accordion-body">{content}</div>)}</>}
 </div>;
}
async function request(payload?:{revision:Data['revision'];menus:Menu[];publish:boolean},signal?:AbortSignal):Promise<Data>{
 const response=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',signal,...(payload?{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{})});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(response.status===401?'Reconnecte-toi à l’espace d’auteur.':response.status===409?'Une autre modification a été enregistrée. Ton brouillon est toujours affiché ici ; recharge seulement si tu veux récupérer la version du serveur.':body.error||'Le service des menus ne répond pas. Réessaie.');
 if(!Array.isArray(body?.draft?.menus)||!Array.isArray(body?.published?.menus))throw Error('Le service a renvoyé un brouillon illisible.');
 return {...body,catalog:Array.isArray(body.catalog)?body.catalog:[]};
}
function explanation(m:Menu){
 if(!m.title.trim())return 'Donne un titre à chaque menu.';
 if(m.placement==='page'&&!m.page.trim())return 'Choisis la page sur laquelle placer le menu « '+m.title+' ».';
 if(m.source.kind!=='manual'&&!m.source.value.trim())return 'Indique une catégorie ou un mot-clé pour « '+m.title+' ».';
 if(m.items.some(i=>!i.title.trim()||!validLink(i.href)))return 'Vérifie les titres et les adresses des liens dans « '+m.title+' ». Seuls les liens de ton site sont acceptés.';
 if(m.source.kind==='manual'&&!m.items.length)return 'Ajoute au moins un lien ou une règle qui trouve un contenu à « '+m.title+' ».';
 return '';
}
function EditorBlock({title,action,children}:{title:string;action?:ReactNode;children:ReactNode}){
 return <section className="mam-card"><div className="mam-heading-line"><h2>{title}</h2>{action}</div>{children}</section>;
}
export default function Menus(){
 const [server,setServer]=useState<Data|null>(null),[menus,setMenus]=useState<Menu[]>([]);
 const [selectedId,select]=useState(''),[selectedItem,setSelectedItem]=useState(''),[chooseCatalog,setChooseCatalog]=useState(false),[search,setSearch]=useState(''),[catalogFilter,setCatalogFilter]=useState<'all'|'pages'|'posts'|'categories'>('all');
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(false),[preview,setPreview]=useState(false),[reloading,setReloading]=useState(false);
 const editBlock=useRef<HTMLDivElement>(null),itemBlock=useRef<HTMLDivElement>(null);
 const mounted=useRef(false);
 const catalog=server?.catalog||[];
 const menu=menus.find(m=>m.id===selectedId);
 const selectedLink=menu?.items.find(i=>i.id===selectedItem);
 const principal=menu?.id===mainId;
 const dirty=!!server&&!same(menus,server.draft.menus);
 const unpublished=!!server&&!same(menus,server.published.menus);
 function pick(m:Menu|undefined){
  select(m?.id||'');setSelectedItem('');setChooseCatalog(false);setSearch('');setPreview(false);setConfirm(false);
 }
 async function load(signal?:AbortSignal){
  setBusy('open');setError('');setNotice('');
  try{
   const data=await request(undefined,signal);
   if(mounted.current&&!signal?.aborted){setServer(data);setMenus(data.draft.menus);pick(data.draft.menus.find(m=>m.id===selectedId)||data.draft.menus[0]);setReloading(false);}
  }catch(e){if(mounted.current&&!signal?.aborted)setError(e instanceof Error?e.message:'Impossible de charger les menus.');}
  finally{if(mounted.current&&!signal?.aborted)setBusy('');}
 }
 useEffect(()=>{const abort=new AbortController();mounted.current=true;void load(abort.signal);return()=>{mounted.current=false;abort.abort();};},[]);
 function revise(f:(rows:Menu[])=>Menu[]){
  setMenus(f);setConfirm(false);setNotice('');
 }
 function edit(patch:Partial<Menu>){revise(rows=>rows.map(m=>m.id===selectedId?{...m,...patch}:m));}
 function editItem(patch:Partial<Item>){if(menu&&selectedLink)edit({items:menu.items.map(i=>i.id===selectedItem?{...i,...patch}:i)});}
 function addMenu(){
  if(menus.length>=maxMenus)return;
  const item:Menu={id:newId('menu'),title:'Nouveau menu',icon:'menu',format:'dropdown',placement:'page',page:'/',source:{kind:'manual',value:''},items:[]};
  revise(rows=>[...rows,item]);pick(item);
  setTimeout(()=>editBlock.current?.scrollIntoView({block:'start'}),25);
 }
 function addLink(entry?:CatalogItem){
  if(!menu||menu.items.length>=maxItems)return;
  const item:Item={id:newId('lien'),title:entry?.title||'',href:entry?.href||'',icon:entry?contentIcon(entry):'link'};
  edit({items:[...menu.items,item]});setSelectedItem(item.id);setChooseCatalog(false);
  setTimeout(()=>itemBlock.current?.scrollIntoView({block:'nearest'}),25);
 }
 function useEntry(entry:CatalogItem){
  if(selectedLink){editItem({href:entry.href,title:entry.title,icon:contentIcon(entry)});setChooseCatalog(false);}
  else addLink(entry);
 }
 function keyboardSelect(id:string){setSelectedItem(id);setChooseCatalog(false);setSearch('');}
 async function save(publish:boolean){
  if(!server||busy)return;
  if(publish){const issue=menus.map(explanation).find(Boolean);if(issue){setError(issue);setConfirm(false);return;}}
  const incomplete=menus.find(m=>!m.title.trim()||m.placement==='page'&&!m.page.trim()||m.source.kind!=='manual'&&!m.source.value.trim()||m.items.some(i=>!i.title.trim()||!i.href.trim()||!validLink(i.href)));
  if(incomplete){setError('Vérifie le titre, la destination et les adresses dans « '+(incomplete.title||'Menu sans titre')+' ». Les liens doivent pointer vers le site.');setConfirm(false);return;}
  setBusy(publish?'publish':'save');setError('');setNotice('');
  try{
   const body=await request({revision:server.revision,menus,publish},AbortSignal.timeout(25000));
   if(!mounted.current)return;
   setServer(body);setMenus(body.draft.menus);setConfirm(false);
   if(!body.draft.menus.some(m=>m.id===selectedId))pick(body.draft.menus[0]);
   setNotice(publish?'Les menus ont été publiés.':'Brouillon enregistré. Les menus publics n’ont pas changé.');
  }catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Le service ne répond pas.');}
  finally{if(mounted.current)setBusy('');}
 }
 const filtered=catalog.filter(i=>(catalogFilter==='all'||(catalogFilter==='pages'?catalogType(i)==='Page':catalogFilter==='posts'?catalogType(i)==='Billet':catalogType(i)==='Catégorie'))&&normal(i.title+' '+i.href).includes(normal(search)));
 const pages=catalog.filter(i=>!/[?#]/.test(i.href));
 const categories=options(catalog,'categories'),keywords=options(catalog,'keywords');
 const nth=menu?menu.items.findIndex(i=>i.id===selectedItem)+1:0;
 return <main className="am-menu-builder">
  <header className="mam-cover"><p className="mam-kicker">Espace d’auteur · Navigation</p><h1>Atelier des menus</h1><p>Choisis les liens, l’ordre et la façon de les présenter. Le brouillon reste privé jusqu’à ce que tu le publies.</p></header>
  {notice&&<p className="mam-notice" role="status">{notice}</p>}
  {error&&<p className="mam-warning" role="alert">{error}</p>}
  {!server?(error?<button className="mam-button" type="button" disabled={!!busy} onClick={()=>void load()}>Réessayer</button>:<p role="status">Chargement des menus…</p>):
   <fieldset className="mam-fields" disabled={!!busy}>
    <EditorBlock title="Tes menus" action={<button type="button" className="mam-button" disabled={menus.length>=maxMenus} onClick={addMenu}>Nouveau menu</button>}>
     <p className="mam-help">Les flèches changent l’ordre des menus. Le menu principal regroupe les liens habituels du site : l’accès au compte reste à part.</p>
     <ul className="mam-rows">{menus.map((m,i)=><li className={m.id===menu?.id?'mam-active':''} key={m.id}>
      <button type="button" className="mam-pick" aria-pressed={m.id===menu?.id} onClick={()=>pick(m)}><Mark icon={m.icon}/><span><strong>{m.title||'Menu sans titre'}</strong><small>{m.id===mainId?'Navigation principale':formatNames[m.format]+' · '+(m.placement==='navigation'?'En-tête':'Sur une page')}</small></span></button>
      <Reorder name={m.title||'ce menu'} index={i} total={menus.length} onMove={to=>revise(rows=>move(rows,i,to))}/>
     </li>)}</ul>
    </EditorBlock>
    {menu&&<div ref={editBlock} className="mam-edit-anchor">
     <EditorBlock title={principal?'Navigation principale':'Modifier le menu'}>
      <div className="mam-field-grid">
       <label className="mam-label">Titre du menu<input maxLength={90} value={menu.title} onChange={e=>edit({title:e.currentTarget.value})}/></label>
       <IconPicker label="Icône du menu" value={menu.icon} onChange={icon=>edit({icon})}/>
       {!principal&&<>
        <label className="mam-label">Présentation<select value={menu.format} onChange={e=>edit({format:e.currentTarget.value as Format})}>{Object.entries(formatNames).map(([format,name])=><option key={format} value={format}>{name}</option>)}</select></label>
        <label className="mam-label">Emplacement<select value={menu.placement} onChange={e=>edit({placement:e.currentTarget.value as Menu['placement']})}><option value="page">Après le contenu d’une page</option><option value="navigation">Dans le menu général</option></select></label>
        {menu.placement==='page'&&<label className="mam-label mam-wide">Page ou billet qui accueillera le menu<select value={menu.page} onChange={e=>edit({page:e.currentTarget.value})}><option value="">Choisir une page</option>{!pages.some(c=>c.href==='/')&&<option value="/">Accueil</option>}{menu.page&&!pages.some(c=>c.href===menu.page)&&menu.page!=='/'&&<option value={menu.page}>{menu.page}</option>}{pages.map(i=><option key={i.href} value={i.href}>{catalogType(i)} · {i.title}</option>)}</select></label>}
       </>}
      </div>
      {!principal&&<div className="mam-rules">
       <h3>Ajouter des liens automatiquement</h3><p className="mam-help">Tu peux compléter tes liens choisis à la main avec des contenus publiés qui correspondent à une catégorie ou à un mot-clé.</p>
       <div className="mam-field-grid">
        <label className="mam-label">Source<select value={menu.source.kind} onChange={e=>edit({source:{kind:e.currentTarget.value as Source['kind'],value:''}})}><option value="manual">Liens choisis à la main uniquement</option><option value="category">Une catégorie</option><option value="keyword">Un mot-clé</option></select></label>
        {menu.source.kind!=='manual'&&<label className="mam-label">{menu.source.kind==='category'?'Catégorie':'Mot-clé'}<input list="mam-source-options" value={menu.source.value} maxLength={100} onChange={e=>edit({source:{...menu.source,value:e.currentTarget.value}})} /><datalist id="mam-source-options">{(menu.source.kind==='category'?categories:keywords).map(s=><option key={s} value={s}/>)}</datalist></label>}
       </div>
       {menu.source.kind!=='manual'&&menu.source.value.trim()&&<p className="mam-help">Prévisualise le menu pour vérifier les liens trouvés sur le site.</p>}
      </div>}
      <div className="mam-rules">
       <div className="mam-heading-line"><h3>Liens choisis à la main</h3><div className="mam-actions">
        <button type="button" className="mam-button mam-quiet" disabled={menu.items.length>=maxItems} onClick={()=>{setSelectedItem('');setChooseCatalog(true);setSearch('');setCatalogFilter('all');}}>Choisir une page ou un billet</button>
        <button type="button" className="mam-button mam-quiet" disabled={menu.items.length>=maxItems} onClick={()=>addLink()}>Ajouter un lien personnalisé</button>
       </div></div>
       {menu.items.length>0?<ul className="mam-rows">{menu.items.map((item,i)=><li key={item.id} className={item.id===selectedItem?'mam-active':''}>
        <button type="button" className="mam-pick" aria-pressed={item.id===selectedItem} onClick={()=>keyboardSelect(item.id)}><Mark icon={item.icon}/><span><strong>{item.title||'Lien sans titre'}</strong><small>{item.href||'Adresse à renseigner'}</small></span></button>
        <Reorder name={item.title||'ce lien'} index={i} total={menu.items.length} onMove={to=>edit({items:move(menu.items,i,to)})}/>
       </li>)}</ul>:<p className="mam-help">Tu peux reprendre un titre du site ou écrire le tien, puis y associer l’adresse de la page ou du billet.</p>}
       {selectedLink&&<div className="mam-link-form" ref={itemBlock}>
        <h4>Modifier le lien {nth}</h4>
        <div className="mam-field-grid">
         <label className="mam-label">Titre du lien<input maxLength={180} value={selectedLink.title} onChange={e=>editItem({title:e.currentTarget.value})}/></label>
         <IconPicker label="Icône du lien" value={selectedLink.icon} onChange={icon=>editItem({icon})}/>
         <label className="mam-label mam-wide">Adresse du lien<input inputMode="url" maxLength={450} value={selectedLink.href} placeholder="/blog/billets/…" onChange={e=>editItem({href:e.currentTarget.value})}/></label>
        </div>
        <div className="mam-actions">
         <button type="button" className="mam-button mam-quiet" onClick={()=>{setChooseCatalog(true);setSearch('');setCatalogFilter('all');}}>Reprendre un titre du catalogue</button>
         <button type="button" className="mam-button mam-danger" onClick={()=>{edit({items:menu.items.filter(i=>i.id!==selectedItem)});setSelectedItem('');setChooseCatalog(false);}}>Retirer ce lien</button>
        </div>
       </div>}
       {chooseCatalog&&<section className="mam-catalog" aria-label="Catalogue des pages et billets publics">
        <div className="mam-heading-line"><h4>{selectedLink?'Choisir le titre et l’adresse du lien':'Ajouter un lien du site'}</h4><button type="button" className="mam-mini" onClick={()=>setChooseCatalog(false)} aria-label="Fermer le catalogue">{svg(cross)}</button></div>
        <label className="mam-label">Rechercher un titre<input type="search" value={search} onChange={e=>setSearch(e.currentTarget.value)} placeholder="Les Marmousets, Compostelle…"/></label>
        <div className="mam-actions mam-tabs" aria-label="Types de contenu">{([['all','Tout'],['pages','Pages'],['posts','Billets'],['categories','Catégories']] as const).map(([v,text])=><button type="button" key={v} className="mam-button mam-quiet" aria-pressed={catalogFilter===v} onClick={()=>setCatalogFilter(v)}>{text}</button>)}</div>
        <ul className="mam-rows mam-results">{filtered.slice(0,24).map(c=><li key={c.href}><button type="button" className="mam-pick" onClick={()=>useEntry(c)}><Mark icon={contentIcon(c)}/><span><strong>{c.title}</strong><small>{catalogType(c)} · {c.href}</small></span>{svg(arrow)}</button></li>)}</ul>
        <p className="mam-help" role="status">{filtered.length>24?'Affichage des 24 premiers résultats. Affine ta recherche pour la suite.':filtered.length?'Choisis un résultat. Tu pourras ensuite renommer le lien.':'Aucun contenu ne correspond.'}</p>
       </section>}
      </div>
      <div className="mam-actions mam-preview-actions">
       <button type="button" className="mam-button mam-quiet" aria-expanded={preview} onClick={()=>setPreview(!preview)}>{preview?'Fermer l’aperçu':'Prévisualiser ce menu'}</button>
       {!principal&&<button type="button" className="mam-button mam-danger" onClick={()=>{revise(rows=>rows.filter(m=>m.id!==menu.id));pick(menus.find(m=>m.id!==menu.id));}}>Retirer ce menu du brouillon</button>}
      </div>
      {preview&&<section className="mam-preview-wrap" aria-label="Aperçu privé du menu"><p className="mam-kicker">Aperçu privé · Les liens ne s’ouvrent pas</p><Preview key={menu.id+menu.format} menu={menu} catalog={catalog}/></section>}
     </EditorBlock>
    </div>}
    <EditorBlock title="Enregistrer ou publier">
     <p className="mam-help">{unpublished?'Le brouillon est différent des menus en ligne.':'Le brouillon correspond aux menus en ligne.'}</p>
     {confirm?<div className="mam-confirm"><p>Publier ce brouillon remplacera les menus actuellement visibles sur le site. Les pages et billets eux-mêmes ne sont pas modifiés.</p><div className="mam-actions"><button type="button" className="mam-button" onClick={()=>void save(true)}>Confirmer la publication</button><button type="button" className="mam-button mam-quiet" onClick={()=>setConfirm(false)}>Annuler</button></div></div>:
     <div className="mam-actions"><button type="button" className="mam-button mam-quiet" disabled={!dirty} onClick={()=>void save(false)}>{busy==='save'?'Enregistrement…':'Enregistrer le brouillon'}</button><button type="button" className="mam-button" disabled={!unpublished} onClick={()=>setConfirm(true)}>Préparer la publication</button></div>}
     {reloading?<div className="mam-confirm"><p>Recharger abandonne les changements locaux non enregistrés.</p><div className="mam-actions"><button type="button" className="mam-button mam-quiet" onClick={()=>void load()}>Recharger la version enregistrée</button><button type="button" className="mam-button mam-quiet" onClick={()=>setReloading(false)}>Garder ce brouillon</button></div></div>:<button type="button" className="mam-reload" onClick={()=>dirty?setReloading(true):void load()}>Recharger depuis le serveur</button>}
    </EditorBlock>
   </fieldset>}
 </main>;
}
