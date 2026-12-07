import {useEffect,useRef,useState} from 'react';
import {Node} from '@tiptap/core';
import {NodeViewWrapper,ReactNodeViewRenderer,type NodeViewProps} from '@tiptap/react';
import {editorialLinkHTML,normalizeEditorialLink} from '../blog-content.js';
import {DEFAULT_EDITORIAL_ICON,EDITORIAL_ICONS,editorialIconSVG} from '../double-backend/editorial-icons.js';

export type EditorialLinkData={label:string;href:string;icon:string;newTab:boolean};
export const freshEditorialLink=():EditorialLinkData=>({label:'',href:'',icon:DEFAULT_EDITORIAL_ICON,newTab:false});
function LinkView({node,selected,editor,getPos}:NodeViewProps){
 const pick=()=>{if(editor.isEditable){const pos=getPos();if(typeof pos==='number')editor.commands.setNodeSelection(pos);}};
 return <NodeViewWrapper className="rte-editorial-node" contentEditable={false}
   aria-label={`Lien éditorial : ${node.attrs.label}`} onClick={pick}>
   <div dangerouslySetInnerHTML={{__html:editorialLinkHTML(node.attrs,true)}}/>
   {selected&&editor.isEditable&&<span className="rte-photo-hint">Utilise « Modifier le lien éditorial » dans la barre d’outils.</span>}
 </NodeViewWrapper>;
}
export const EditorialLinkNode=Node.create({
 name:'editorialLink',group:'block',atom:true,draggable:true,selectable:true,
 addAttributes(){
  const defaults=freshEditorialLink();
  return Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,{default:value,
   parseHTML:(el:HTMLElement)=>key==='newTab'?el.getAttribute('data-new-tab')==='true':el.getAttribute('data-'+key)??value,
   rendered:false,
  }]));
 },
 parseHTML(){return [{tag:'div[data-editorial-link]'}];},
 renderHTML({node}){
  const a=node.attrs;
  return ['div',{'data-editorial-link':'true','data-label':a.label,'data-href':a.href,'data-icon':a.icon,'data-new-tab':String(a.newTab===true)},a.label||'Lien éditorial'];
 },
 addNodeView(){return ReactNodeViewRenderer(LinkView);},
});

const searchWords=(s:string)=>s.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const catalogue=EDITORIAL_ICONS.map(([id,label,group,tags])=>({id,label,group,index:searchWords([id,label,group,tags].join(' '))}));
const groups=[...new Set(catalogue.map(i=>i.group))];
const labels=new Map(catalogue.map(i=>[i.id,i.label]));

export default function EditorialLinkDialog({initial,editing,onClose,onSave}:{
 initial:EditorialLinkData;editing:boolean;onClose:()=>void;onSave:(attrs:EditorialLinkData)=>boolean;
}){
 const ref=useRef<HTMLDialogElement>(null);
 const [data,setData]=useState(initial);
 const [query,setQuery]=useState('');
 const [group,setGroup]=useState('');
 const [error,setError]=useState('');
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>dialog?.close();},[]);
 const terms=searchWords(query).split(' ').filter(Boolean);
 const visible=catalogue.filter(icon=>(!group||icon.group===group)&&terms.every(term=>icon.index.includes(term)));
 const update=(patch:Partial<EditorialLinkData>)=>{setData(d=>({...d,...patch}));setError('');};
 function save(){
  try{
   if(!onSave(normalizeEditorialLink(data)))setError('Impossible de placer le lien ici. Essaie depuis un paragraphe.');
  }catch(err){setError(err instanceof Error?err.message:'Ce lien n’est pas valide.');}
 }
 return <dialog ref={ref} className="rte-editorial-dialog" aria-labelledby="rte-editorial-title"
   onCancel={event=>{event.preventDefault();onClose();}}
   onKeyDown={event=>{if(event.key==='Enter'&&event.target instanceof HTMLInputElement){event.preventDefault();if(event.target.type!=='search')save();}}}>
  <header className="rte-editorial-header"><div><p>L’ÉCRITURE · MISE EN PAGE</p><h3 id="rte-editorial-title">{editing?'Modifier le lien éditorial':'Ajouter un lien éditorial'}</h3></div><button type="button" className="amb-button amb-button-quiet" aria-label="Fermer" onClick={onClose}>×</button></header>
  <div className="rte-editorial-content">
   <div className="rte-editorial-fields">
    <label>Texte affiché<input value={data.label} onChange={event=>update({label:event.target.value})} placeholder="Lire un extrait du livre" maxLength={160} /></label>
    <label>Adresse de destination<input value={data.href} onChange={event=>update({href:event.target.value})} placeholder="https://… ou /page-du-site" inputMode="url" maxLength={2000}/></label>
   </div>
   <label className="rte-editorial-option"><input type="checkbox" checked={data.newTab} onChange={event=>update({newTab:event.target.checked})}/>Ouvrir dans un nouvel onglet</label>
   <div className="rte-editorial-example blog-rich"><p className="rte-editorial-kicker">Aperçu</p><div dangerouslySetInnerHTML={{__html:editorialLinkHTML(data,true)}}/></div>
   <fieldset className="rte-editorial-picker">
    <legend>Bibliothèque d’icônes <small>{catalogue.length}</small></legend>
    <div className="rte-editorial-fields">
     <label>Rechercher une icône<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Livre, montagne, bateau…" /></label>
     <label>Catégorie<select value={group} onChange={event=>setGroup(event.target.value)}><option value="">Toutes les catégories</option>{groups.map(name=><option key={name}>{name}</option>)}</select></label>
    </div>
    <div className="rte-editorial-result"><span role="status">{visible.length} {visible.length===1?'icône':'icônes'}</span><span>Choix : {labels.get(data.icon)||'Livre ouvert'}</span></div>
    {visible.length?<div className="rte-editorial-grid">{visible.map(({id,label})=><button key={id} type="button" title={label} aria-label={label} aria-pressed={data.icon===id} onClick={()=>update({icon:id})}><span aria-hidden="true" dangerouslySetInnerHTML={{__html:editorialIconSVG(id)}}/><span>{label}</span></button>)}</div>:<p className="rte-editorial-empty">Aucune icône trouvée. Essaie un autre mot ou une autre catégorie.</p>}
   </fieldset>
  </div>
  <footer className="rte-editorial-actions">{error&&<p role="alert">{error}</p>}<button type="button" className="amb-button amb-button-secondary" onClick={onClose}>Annuler</button><button type="button" className="amb-button" onClick={save}>{editing?'Appliquer les modifications':'Insérer le lien'}</button></footer>
 </dialog>;
}
