import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {cats} from '../films-data.mjs';
import {categoryKey} from '../film-catalog.mjs';
import type {Film} from './films';
import {managedFilmSource} from '../assets/films/platforms.mjs';
import {filmDayLabel} from '../assets/films/film-dates.mjs';

type Category={id:string,label:string,note?:string};
export type Catalog={categories:Category[],redirects:Record<string,string>,order:string[]};
export type Transfer={id:string,to:string};
type Shared={catalog:Catalog,published:Film[],busy:boolean,save:(next:Catalog,transfer?:Transfer)=>Promise<void>};
const errorText=(e:unknown)=>e instanceof Error?e.message:'Impossible d’enregistrer la modification.';
function Arrow({up=false}:{up?:boolean}){
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="19" height="19">
  <path d={up?'m5 15 7-7 7 7':'m5 9 7 7 7-7'}/>
 </svg>;
}
export function Categories({catalog,published,planned,save,busy}:Shared&{planned:Film[]}){
 const [name,setName]=useState(''),[note,setNote]=useState('');
 const [remove,setRemove]=useState(''),[to,setTo]=useState('');
 const [message,setMessage]=useState(''),[error,setError]=useState('');
 const {categories}=catalog;
 function reset(){setRemove('');setTo('');setError('');setMessage('');}
 async function add(){
  if(busy)return;
  reset();
  const label=name.trim().replace(/\s+/g,' '),key=categoryKey(label);
  if(!key||key==='tout'||categories.some(c=>categoryKey(c.label)===key)){
   setError('Choisis un nom de catégorie différent des noms existants et de « Tout ».');return;
  }
  try{
   const created={id:'c-'+crypto.randomUUID(),label,note:note.trim()};
   await save({...catalog,categories:[...categories,created]});
   setName('');setNote('');setMessage('« '+label+' » est disponible dans les fiches et les filtres.');
  }catch(e){setError(errorText(e));}
 }
 async function drop(c:Category){
  if(busy||!to||to===c.id)return;
  const redirects={...catalog.redirects};
  if(Object.hasOwn(cats,c.id))redirects[c.id]=to;
  for(const key of Object.keys(redirects))if(redirects[key]===c.id)redirects[key]=to;
  try{
   await save({...catalog,categories:categories.filter(x=>x.id!==c.id),redirects},{id:c.id,to});
   reset();setMessage('Catégorie « '+c.label+' » supprimée. Tous les films sont conservés.');
  }catch(e){setError(errorText(e));}
 }
 return <details className="am-categories" id="am-film-categories">
  <summary>Gérer les catégories <span>{categories.length}</span><Arrow/></summary>
  <div className="am-cat-body">
   <form onSubmit={e=>{e.preventDefault();void add();}}>
    <label htmlFor="am-category-name">Nouvelle catégorie</label>
    <input required id="am-category-name" placeholder="Nom de la catégorie" value={name} onChange={e=>setName(e.target.value)} maxLength={60} disabled={busy}/>
    <label htmlFor="am-category-note">Description du filtre (facultative)</label>
    <input id="am-category-note" value={note} onChange={e=>setNote(e.target.value)} maxLength={240} disabled={busy}/>
    <button className="am-button" disabled={busy||!name.trim()}>Ajouter la catégorie</button>
    {message&&<p role="status">{message}</p>}
    {error&&!remove&&<p role="alert" className="am-films-error">{error}</p>}
   </form>
   <div>
    {categories.map(c=>{
     const count=published.filter(f=>f.cat===c.id).length;
     const future=planned.filter(f=>f.cat===c.id).length;
     return <div key={c.id} className="am-cat-line">
      <div><div><strong>{c.label}</strong><small>{count} film{count===1?'':'s'} publié{count===1?'':'s'}{future>0?' · '+future+' programmé'+(future>1?'s':''):''}</small></div>
       {remove!==c.id&&<button type="button" aria-label={'Supprimer la catégorie '+c.label} className="am-cat-delete" disabled={busy||categories.length===1}
        onClick={()=>{reset();setRemove(c.id);setTo(!count&&!future?categories.find(x=>x.id!==c.id)!.id:'');}}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/></svg>
       </button>}
      </div>
      {remove===c.id&&<div className="am-cat-confirm">
       {count+future>0?<><label htmlFor="am-cat-to">Reclasser les films dans</label>
        <select id="am-cat-to" value={to} disabled={busy} onChange={e=>setTo(e.target.value)}>
         <option value="">Choisir une catégorie</option>
         {categories.filter(x=>x.id!==c.id).map(x=><option key={x.id} value={x.id}>{x.label}</option>)}
        </select><small>Les vidéos et les dates de publication seront conservées.</small></>:<small>Supprimer cette catégorie vide ?</small>}
       <div><button type="button" disabled={busy||!to} className="am-films-remove" onClick={()=>void drop(c)}>Confirmer la suppression</button>
        <button type="button" disabled={busy} className="am-film-reset" onClick={reset}>Annuler</button></div>
       {error&&<p role="alert" className="am-films-error">{error}</p>}
      </div>}
     </div>;
    })}
    {categories.length===1&&<p className="am-films-hint">Crée une autre catégorie avant de supprimer la dernière.</p>}
   </div>
  </div>
 </details>;
}

export function FilmOrder({catalog,published,busy,save,selection,choose}:Shared&{selection:string,choose:(f:Film)=>void}){
 const [pending,setPending]=useState<string[]|null>(null);
 const [undo,setUndo]=useState<{before:string[],after:string[]}|null>(null);
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 const list=useRef<HTMLOListElement>(null);
 const drag=useRef<{id:number,stop:(commit:boolean)=>void,move:(y:number)=>void}|null>(null);
 const {order,categories}=catalog;
 const films=new Map(published.map(f=>[f.slug,f]));
 const names=new Map(categories.map(c=>[c.id,c.label]));
 const canUndo=undo&&undo.after.join('/')===order.join('/');
 useEffect(()=>()=>drag.current?.stop(false),[]);
 useEffect(()=>{if(busy)drag.current?.stop(false);},[busy]);
 async function apply(next:string[],cancel=false){
  if(busy||pending)return;
  setPending(next);setMessage('Enregistrement…');setError('');
  try{
   await save({...catalog,order:next});
   setUndo(cancel?null:{before:order,after:next});
   setMessage(cancel?'Ordre précédent rétabli.':'Ordre enregistré.');
  }catch(e){setError(errorText(e));setMessage('');}
  finally{setPending(null);}
 }
 function move(from:number,to:number){
  if(busy||from===to||to<0||to>=order.length)return;
  const next=order.slice();next.splice(to,0,...next.splice(from,1));
  void apply(next);
 }
 // Keep the real rows in the normal flow during a drag. Their offsets stay
 // stable even for multiline titles and while the window scrolls.
 function begin(e:PointerEvent<HTMLButtonElement>,from:number){
  if(busy||drag.current||!e.isPrimary||e.button!==0)return;
  const root=list.current!,handle=e.currentTarget,rows=Array.from(root.children) as HTMLElement[];
  const item=rows[from],id=e.pointerId,offset=e.clientY-item.getBoundingClientRect().top;
  let y=e.clientY,to=from,frame=0,last=0;
  const bounds=rows.map(row=>({top:row.offsetTop,height:row.offsetHeight}));
  const gap=bounds[1].top-bounds[0].top-bounds[0].height;
  handle.setPointerCapture(id);
  item.classList.add('am-picked');root.classList.add('am-dragging');
  handle.setAttribute('aria-pressed','true');
  function layout(){
   const base=root.getBoundingClientRect().top,original=bounds[from],bottom=bounds.at(-1)!;
   const top=Math.max(0,Math.min(y-base-offset,bottom.top+bottom.height-original.height));
   item.style.transform='translateY('+(top-original.top)+'px)';
   let target=from;
   for(let i=0;i<bounds.length;i++){
    const b=bounds[i],center=b.top+b.height/2;
    if(i<from&&top<center)target=Math.min(target,i);
    if(i>from&&top+original.height>center)target=i;
   }
   if(to===target)return;
   to=target;
   rows.forEach((row,i)=>{
    if(i===from)return;
    const sign=i>=to&&i<from?1:i>from&&i<=to?-1:0;
    row.style.transform=sign?'translateY('+sign*(original.height+gap)+'px)':'';
   });
  }
  function scroll(time:number){
   const speed=y<92?Math.max(-1,(y-92)/72):y>innerHeight-88?Math.min(1,(y-innerHeight+88)/72):0;
   if(speed)window.scrollBy({top:speed*Math.min(26,(time-last)*.8),behavior:'instant'});
   last=time;layout();frame=requestAnimationFrame(scroll);
  }
  function escape(event:KeyboardEvent){if(event.key==='Escape')stop(false);}
  function blur(){stop(false);}
  function stop(commit:boolean){
   if(!drag.current)return;
   drag.current=null;cancelAnimationFrame(frame);
   window.removeEventListener('keydown',escape);window.removeEventListener('blur',blur);
   if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
   handle.setAttribute('aria-pressed','false');
   item.classList.remove('am-picked');root.classList.remove('am-dragging');
   rows.forEach(row=>row.style.transform='');
   if(commit)move(from,to);
  }
  window.addEventListener('keydown',escape);window.addEventListener('blur',blur);
  drag.current={id,move:newY=>{y=newY;layout();},stop};
  frame=requestAnimationFrame(scroll);
 }
 return <>
  <h3 id="am-order">Ordre des films publiés</h3>
  <p id="am-drag-info" className="am-films-hint">Glisse les blocs par les six points ou utilise les flèches. Le premier film est à la une. L’ordre est enregistré automatiquement.</p>
  <div className="am-order-feedback" aria-live="polite">
   {error?<span role="alert">{error}</span>:<span>{message}</span>}
   {canUndo&&!pending&&<button type="button" className="am-film-reset" disabled={busy} onClick={()=>void apply(undo.before,true)}>Annuler le déplacement</button>}
  </div>
  <ol className="am-order" ref={list} aria-labelledby="am-order" aria-busy={!!pending}>
   {(pending??order).map((slug,i)=>{
    const f=films.get(slug)!;
    return <li key={slug} data-key={slug} className="am-film-block" data-selected={selection===slug||undefined}>
     <button type="button" className="am-grip" title="Déplacer" disabled={busy} aria-label={'Déplacer '+f.title} aria-describedby="am-drag-info" aria-pressed="false"
      onPointerDown={e=>begin(e,i)} onPointerMove={e=>{if(drag.current?.id===e.pointerId)drag.current.move(e.clientY);}}
      onPointerUp={e=>{if(drag.current?.id===e.pointerId){drag.current.move(e.clientY);drag.current.stop(true);}}}
      onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId)drag.current.stop(false);}}
      onPointerCancel={e=>{if(drag.current?.id===e.pointerId)drag.current.stop(false);}}
      onContextMenu={e=>e.preventDefault()}
      onKeyDown={e=>{if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();move(i,e.key==='Home'?0:e.key==='End'?order.length-1:i+(e.key==='ArrowUp'?-1:1));}}}>
      <svg width="20" height="27" viewBox="0 0 20 27" aria-hidden="true" fill="currentColor">{[5,13.5,22].map(y=><g key={y}><circle cx="6" cy={y} r="2"/><circle cx="14" cy={y} r="2"/></g>)}</svg>
     </button>
     <button type="button" className="am-order-title" disabled={busy} onClick={()=>choose(f)} aria-current={selection===slug?'true':undefined}>
      <small>{!i?'À la une':String(i+1).padStart(2,'0')} · {names.get(f.cat)}</small>
      <strong>{f.title}</strong><span>{[managedFilmSource(f)?.network,filmDayLabel(f.date)].filter(Boolean).join(' · ')}</span>
     </button>
     <div className="am-steps">
      <button type="button" disabled={busy||i===0} aria-label={'Monter '+f.title} onClick={()=>move(i,i-1)}><Arrow up/></button>
      <button type="button" disabled={busy||i===order.length-1} aria-label={'Descendre '+f.title} onClick={()=>move(i,i+1)}><Arrow/></button>
     </div>
    </li>;
   })}
  </ol>
 </>;
}

