import {useEffect,useRef,useState,type FormEvent,type MouseEvent} from 'react';
import {EditorialLinks} from './editorial-links';
import {journalLinks} from './journal-mail.mjs';
import {useJournalDrag} from './journal-drag';

const icons={Billet:'book',Film:'films',Création:'craft',Image:'photo'} as const;
export type Entry={id:string;kind:keyof typeof icons;weekly?:boolean;title:string;link:string;text:string;image:string;preview:string;alt:string};
export type Override={title?:string;text?:string;photo?:string|null};
type Edit={id:string;field:'title'|'text'|'photo'}|{id:'heading';field:'subject'|'intro'};
const original='__original';
export function applyEdits(entry:Entry,overrides:Record<string,Override>|undefined,source:Map<string,Entry>):Entry{
 const e=overrides?.[entry.id]; if(!e)return entry;
 const selected=e.photo?source.get(e.photo):null;
 const image=e.photo===null?{image:'',preview:'',alt:''}:selected?{image:selected.image,preview:selected.preview,alt:selected.alt}:{};
 return {...entry,...image,title:e.title??entry.title,text:e.text??entry.text};
}

function StoryLink({entry,brief=false}:{entry:Entry;brief?:boolean}){
 return <EditorialLinks label={'Lien : '+entry.title} links={[{href:entry.link,label:brief?entry.title:journalLinks[entry.kind].label,icon:icons[entry.kind],newTab:true}]}/>;
}
export function ReadonlyStory({entry,brief=false}:{entry:Entry;brief?:boolean}){
 if(brief)return <section className="am-edition-story am-edition-story-brief"><StoryLink entry={entry} brief/></section>;
 return <section className="am-edition-story">
  <p className="am-eyebrow">{entry.kind}</p>
  {entry.preview&&<img key={entry.preview} src={entry.preview} alt={entry.alt||''} loading="lazy" onError={e=>{e.currentTarget.hidden=true;}}/>}
  <h4>{entry.title}</h4>
  {entry.text&&<p>{entry.text}</p>}
  <StoryLink entry={entry}/>
 </section>;
}
type Props={
 ids:string[];source:Map<string,Entry>;overrides:Record<string,Override>;subject:string;intro:string;
 disabled:boolean;onHeading:(field:'subject'|'intro',value:string)=>void;onEdit:(id:string,patch:Override)=>void;
 onMove:(index:number,offset:number)=>void;onDrop:(from:string,before:string|null)=>void;onRemove:(id:string)=>void;
};
export function JournalVisual({ids,source,overrides,subject,intro,disabled,onHeading,onEdit,onMove,onDrop,onRemove}:Props){
 const list=useRef<HTMLOListElement>(null),modal=useRef<HTMLDialogElement>(null),editor=useRef<HTMLInputElement|HTMLTextAreaElement>(null);
 const trigger=useRef<HTMLButtonElement|null>(null);
 const [edit,setEdit]=useState<Edit|null>(null),[value,setValue]=useState('');
 const photos=[...source.values()].filter(e=>e.kind==='Image'&&e.id.startsWith('photo:')&&e.preview);
 const drag=useJournalDrag(list,onDrop);
 function open(e:MouseEvent<HTMLButtonElement>,next:Edit,val:string){
   if(disabled)return;trigger.current=e.currentTarget;setValue(val);setEdit(next);
 }
 useEffect(()=>{if(edit&&!modal.current?.open){modal.current?.showModal();editor.current?.focus();}},[edit]);
 function close(){modal.current?.close();setEdit(null);trigger.current?.focus({preventScroll:true});}
 function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();if(!edit)return;
   if(edit.field==='subject'||edit.field==='intro'){onHeading(edit.field,value);close();return;}
   if(edit.field==='title'||edit.field==='text'){onEdit(edit.id,{[edit.field]:value});close();}
 }
 function photoChoice(id:string|null|undefined){
   if(edit?.field!=='photo')return;
   onEdit(edit.id,{photo:id});close();
 }
 const heading=edit?.field==='subject'?'Modifier l’objet':edit?.field==='intro'?'Modifier le mot d’ouverture':edit?.field==='title'?'Modifier le titre':edit?.field==='text'?'Modifier le texte':'Choisir une vignette';
 return <div className="am-journal-visual">
  <p className="am-journal-visual-tip">Touche une vignette ou un texte pour le modifier. Pour déplacer une rubrique, maintiens la poignée sur téléphone ou saisis-la à la souris. Les flèches restent disponibles.</p>
  <div className="am-edition-paper am-journal-editable">
   <p className="am-eyebrow">✦ La Tectonique des âmes · Maquette du prochain numéro</p>
   <h3><button className="am-journal-ink" type="button" disabled={disabled} onClick={e=>open(e,{id:'heading',field:'subject'},subject)} aria-label={'Modifier l’objet : '+subject}>{subject||'Écrire l’objet'} <span aria-hidden="true">✎</span></button></h3>
   <button className="am-journal-ink am-edition-word" type="button" disabled={disabled} onClick={e=>open(e,{id:'heading',field:'intro'},intro)} aria-label="Modifier le mot d’ouverture">{intro||'Écrire le mot d’ouverture'} <span aria-hidden="true">✎</span></button>
   <ol className="am-journal-canvas" ref={list} data-drop-end={Boolean(drag.indicator&&drag.indicator.before===null)}>
   {ids.map((id,i)=>{
    const entry=source.get(id);const item=entry&&applyEdits(entry,overrides,source);
    const title=item?.title||'Rubrique momentanément indisponible';
    return <li key={id} className="am-edition-story" data-journal-id={id} data-dragging={drag.indicator?.id===id} data-drop-before={drag.indicator?.before===id&&drag.indicator.id!==id}>
    <div className="am-journal-storybar"><p className="am-eyebrow">{item?.kind||'Non disponible'}</p><div className="am-edition-moves">
      <button className="am-journal-grip" type="button" disabled={disabled||ids.length<2} aria-label={'Maintenir et déplacer : '+title} title="Maintenir et déplacer" onPointerDown={e=>drag.start(id,e)} onPointerMove={drag.move} onPointerUp={drag.finish} onPointerCancel={drag.cancel} onLostPointerCapture={drag.cancel} onContextMenu={e=>e.preventDefault()}><span aria-hidden="true">⠿</span></button>
      <button type="button" disabled={disabled||i===0} aria-label={'Monter : '+title} onClick={()=>onMove(i,-1)}>↑</button>
      <button type="button" disabled={disabled||i===ids.length-1} aria-label={'Descendre : '+title} onClick={()=>onMove(i,1)}>↓</button>
      <button type="button" disabled={disabled} aria-label={'Retirer : '+title} onClick={()=>onRemove(id)}>×</button>
    </div></div>
    {item&&<>
      <button type="button" className="am-journal-thumb" disabled={disabled} aria-label={'Changer la vignette : '+title} onClick={e=>open(e,{id,field:'photo'},'')}>
       {item.preview&&<img key={item.preview} src={item.preview} alt={item.alt||''} loading="lazy" onError={e=>{e.currentTarget.hidden=true;}}/>}
       <span>{item.preview?'Changer la vignette':'Choisir une vignette'}</span>
      </button>
      <h4><button type="button" className="am-journal-ink" disabled={disabled} aria-label={'Modifier le titre : '+title} onClick={e=>open(e,{id,field:'title'},title)}>{title} <span aria-hidden="true">✎</span></button></h4>
      <button type="button" className="am-journal-ink am-journal-storytext" disabled={disabled} aria-label={'Modifier le texte : '+title} onClick={e=>open(e,{id,field:'text'},item.text)}>{item.text||'Ajouter un texte'} <span aria-hidden="true">✎</span></button>
      <StoryLink entry={item}/>
    </>}
    {!item&&<p>{title}</p>}
    </li>;
   })}
   </ol>
   {!ids.length&&<p>Aucune rubrique sélectionnée.</p>}
  </div>
  <dialog ref={modal} className="am-journal-dialog am-journal-edit-dialog" aria-labelledby="am-journal-edit-heading" onCancel={e=>{e.preventDefault();close();}} onClose={()=>{if(edit){setEdit(null);trigger.current?.focus({preventScroll:true});}}}>
  {edit&&<><h2 id="am-journal-edit-heading">{heading}</h2>
   {edit.field==='photo'?<>
     <p>Choisis parmi les images déjà publiées sur le site. Cette sélection ne modifie que le Journal.</p>
     <div className="am-journal-actions">
      <button type="button" className="am-button am-button-secondary" onClick={()=>photoChoice(undefined)}>Vignette d’origine</button>
      <button type="button" className="am-button am-button-secondary" onClick={()=>photoChoice(null)}>Sans vignette</button>
     </div>
     <div className="am-journal-photo-picker">{photos.map(photo=><button type="button" key={photo.id} aria-pressed={(overrides[edit.id]?.photo??original)===photo.id} onClick={()=>photoChoice(photo.id)}>
       <img src={photo.preview} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true;}}/><span>{photo.title}</span>
     </button>)}</div>
     {!photos.length&&<p>Aucune image disponible pour le moment.</p>}
     <div className="am-journal-actions"><button type="button" className="am-button am-button-secondary" onClick={close}>Annuler</button></div>
    </>:<form onSubmit={submit}>
      <label htmlFor="am-journal-edit-value">{heading}</label>
      {edit.field==='subject'||edit.field==='title'?
       <input ref={el=>{editor.current=el;}} id="am-journal-edit-value" value={value} required maxLength={edit.field==='subject'?140:180} onChange={e=>setValue(e.target.value)}/>:
       <textarea ref={el=>{editor.current=el;}} id="am-journal-edit-value" value={value} rows={6} maxLength={1200} onChange={e=>setValue(e.target.value)}/>}
       <div className="am-journal-actions"><button type="submit" className="am-button" disabled={(edit.field==='subject'||edit.field==='title')&&!value.trim()}>Appliquer à la maquette</button><button type="button" className="am-button am-button-secondary" onClick={close}>Annuler</button></div>
     </form>}
  </>}
  </dialog>
 </div>;
}
