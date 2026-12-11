import {useEffect,useState} from 'react';
import {EditorialLink,EditorialLinks,EditorialMark,type EditorialIconName} from './editorial-links';
import './content-audience.css';

const sections={
 post_view:['Billets','Ouvertures de billets'],
 film_view:['Films','Ouvertures des fiches de film'],
 video_play:['Vidéos','Lectures vidéo lancées dans un lecteur du site'],
 video_open:['Lecteurs externes','Ouvertures du lecteur externe à partir du site'],
 text_view:['Textes','Ouvertures des extraits'],
 audio_play:['Lectures audio','Écoutes lancées sur le site'],
 game_view:['Jeux · vues','Ouvertures des jeux'],
 game_start:['Jeux · démarrages','Premières interactions dans les jeux suivis'],
 salon_visit:['Salon 3D','Entrées dans le Salon en mode invité'],
 salon_info:['Page du Salon','Ouvertures de la page de présentation du Salon']
} as const;
type Key=keyof typeof sections;
const icons:Record<Key,EditorialIconName>={
 post_view:'book',text_view:'book',audio_play:'book',film_view:'films',video_play:'films',video_open:'films',
 game_view:'page',game_start:'page',salon_visit:'page',salon_info:'page'
};
type Row={id:string;title:string;href:string|null;views:number};
type Report={days:number;from:string;to:string;hasEvents:boolean;sections:Record<Key,Row[]>;unavailable:string[]};
const format=new Intl.NumberFormat('fr-FR');
const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:'UTC'});
const displayDay=(day:string)=>date.format(new Date(day+'T12:00:00Z'));

export default function ContentAudience({postsOnly=false}:{postsOnly?:boolean}){
 const [category,setCategory]=useState<Key>('post_view'),[days,setDays]=useState(7),[refresh,setRefresh]=useState(0);
 const [report,setReport]=useState<Report|null>(null),[problem,setProblem]=useState(''),[all,setAll]=useState(false);
 const [query,setQuery]=useState('');
 useEffect(()=>{
  const ctrl=new AbortController();
  setProblem('');setReport(null);
  fetch('/api/admin/audience-content?jours='+days,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(18000)])})
   .then(async r=>{const value=await r.json();if(!r.ok||!value.sections)throw Error(value.error||'Le classement ne répond pas.');if(!ctrl.signal.aborted)setReport(value);})
   .catch(error=>{if(!ctrl.signal.aborted)setProblem(error.message||'Le classement ne répond pas.');});
  return ()=>ctrl.abort();
 },[days,refresh]);
 const list=report?.sections[category]||[];
 const shown=list.filter(row=>row.title.toLowerCase().includes(query.trim().toLowerCase()));
 const total=list.reduce((sum,row)=>sum+row.views,0);
 return <section className={'am-unified-group am-content-audience'+(postsOnly?' amb-card amb-panel':'')} aria-labelledby="am-content-audience-title" id="mesure-des-contenus">
  <p className="am-eyebrow">Mesure interne · distincte de Google Analytics</p>
  <h2 id="am-content-audience-title">{postsOnly?'Vues par billet':'Vues et lectures par contenu'}</h2>
  <p>Seules les actions effectuées sur le site après accord de mesure d’audience sont comptées. Il ne s’agit pas de visiteurs uniques, ni des vues YouTube ou Instagram. Le classement n’est pas rétroactif.</p>
  <div className="am-content-audience-filters">
   {!postsOnly&&<label>Contenu <select aria-label="Contenu" value={category} onChange={event=>{setCategory(event.target.value as Key);setQuery('');setAll(false);}}>{Object.entries(sections).map(([id,[label]])=><option value={id} key={id}>{label}</option>)}</select></label>}
   <label>Période <select aria-label="Période" value={days} onChange={e=>{setDays(Number(e.target.value));setAll(false);}}><option value={7}>7 jours</option><option value={30}>30 jours</option></select></label>
   <label>Chercher un titre <input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
  </div>
  {problem&&<div role="alert"><p>{problem}</p><button className="am-button am-button-secondary" onClick={()=>setRefresh(i=>i+1)}>Réessayer</button></div>}
  {!report&&!problem&&<p role="status">Lecture des compteurs…</p>}
  {report&&<>
   <p><strong>{format.format(total)}</strong> {sections[category][1].toLowerCase()} du {displayDay(report.from)} au {displayDay(report.to)}.</p>
   {!report.hasEvents&&<p>Aucune mesure enregistrée pour cette période.</p>}
   {category==='video_play'&&<p>Les lecteurs externes ne transmettent pas leurs lectures à ce compteur.</p>}
   {category==='audio_play'&&<p>Une écoute est comptée après le démarrage effectif, une fois par texte et par page ouverte.</p>}
   {report.unavailable.length>0&&<p role="status">Le catalogue est partiel : {report.unavailable.join(', ')}.</p>}
   {shown.length>0?<ol className="am-content-audience-list" aria-label="Classement, du plus consulté au moins consulté">
    {(all?shown:shown.slice(0,8)).map(row=>{
      const count=<strong aria-label={format.format(row.views)+' actions'}>{format.format(row.views)}</strong>;
      const icon=icons[category];
      return <li key={row.id} className="contact-feature contact-feature--one">
       {row.href?<EditorialLink href={row.href} label={row.title} icon={icon} newTab meta={count}/>:
        <div className="am-content-audience-unlinked"><EditorialMark icon={icon}/><span>{row.title}</span>{count}</div>}
      </li>;
    })}
   </ol>:<p>{query?'Aucun titre correspondant.':'Aucun contenu dans cette rubrique.'}</p>}
   {shown.length>8&&<button className="am-button am-button-secondary" type="button" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Afficher moins de titres':'Afficher tous les titres'}</button>}
  </>}
  {postsOnly&&<EditorialLinks label="Autres classements" links={[{href:'/admin-blog.html?view=statistics#mesure-des-contenus',label:'Films, textes, jeux et Salon',icon:'films'}]}/>}
 </section>;
}
