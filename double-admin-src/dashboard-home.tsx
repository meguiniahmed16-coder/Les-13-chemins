import {useEffect,useRef,useState,type ReactNode} from 'react';
import './dashboard-home.css';

const admin=(view:string,extra='')=>'/admin-blog.html?view='+view+extra;
const fast=[
 ['Nouveau billet','Blog','pen',admin('blog','&new=1')],
 ['Ajouter un film','Les films','film',admin('films')],
 ['Modifier l’accueil','Pages du site','home',admin('pages','&page=%2F')],
 ['Gérer la boutique','L’odeur du bois','shop',admin('creations')]
] as const;
const sections=[
 ['Publier sur le site','Billets, films, podcasts et pages','book',[
  ['Blog et billets',admin('blog')],['Billets proposés par les membres','/membres/carnet-relecture.html'],['Les films',admin('films')],['La Voix des chemins : publier un podcast',admin('podcast')],['Pages du site',admin('pages')],['Menus du site',admin('menus')]]],
 ['Journal et membres','Newsletter, inscriptions et invitations','people',[
  ['Journal des chemins : prochain numéro et inscriptions',admin('journal')],['Membres et invitations',admin('members')]]],
 ['Boutique et commandes','Créations, ventes et rétractations','shop',[
  ['Catalogue des créations',admin('creations')],['Commandes',admin('creations','&onglet=orders')],['Rétractations',admin('creations','&onglet=returns')],['Stripe',admin('creations','&onglet=stripe')]]],
 ['Atelier et manuscrit','Documents, archives et monde 3D','box',[
  ['Documents et accès éditeurs',admin('documents')],['Archives',admin('archives')],['Conversations et révision',admin('review')],['Ateliers de continuité',admin('continuity')]]],
 ['Salon et personnages','Ouverture à la demande, sans cinématique imposée','people',[
  ['Ouvrir le Salon 3D','/membre.html?auteur=atelier&intro=terminee#salon'],
  ['Laboratoire de personnages','/membre-atelier.html?auteur=atelier'],
  ['Personnaliser les personnages','/membre.html?auteur=atelier&intro=terminee#avatar'],
  ['Voir la cinématique et les salles 3D','/membres/intro-prive.html?auteur=atelier']]],
 ['Suivi du site','Visites et partages','chart',[
  ['Statistiques du site',admin('statistics')],['Origine des visites et partages',admin('blog','#visites')],['Sauvegardes XML',admin('backups')]]]
] as const;
const strokes={
 search:'M15 15l4 4 M16.6 10.8a5.8 5.8 0 1 1-11.6 0 5.8 5.8 0 0 1 11.6 0',
 pen:'m15 5 4 4M5 19l4-1L19 8l-3-3L6 15zM12 19h8',
 film:'M5.5 5h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm4.5 4 5 3-5 3z',
 home:'M3 11 12 4l9 7M6 10v10h12V10m-8 10v-6h4v6',
 shop:'M4.5 9.5h15L21 5H3zM6 10v10h12V10m-8 10v-5h4v5',
 book:'M4 5c3-1 6-.5 8 2v13c-2-2-5-3-8-2zm16 0c-3-1-6-.5-8 2v13c2-2 5-3 8-2z',
 people:'M4 19v-2a6 6 0 0 1 12 0v2m1-14a3 3 0 0 1 0 6m1 3a4 4 0 0 1 3 4v1M13 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 box:'m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
 chart:'M4 4v16h16M8 16v-3m4 3V9m4 7v-5m4 5V6',
 arrow:'M5 12h14m-5-5 5 5-5 5',
 chev:'m6 9 6 6 6-6',
};
const Icon=({name,className}:{name:keyof typeof strokes,className?:string})=><svg aria-hidden="true" className={className} viewBox="0 0 24 24"><path d={strokes[name]}/></svg>;
const normalize=(value:string)=>value.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const index=[...fast.map(([title,desc,,link])=>({title,link,text:title+' '+desc})),...sections.flatMap(([group,desc,,items])=>items.map(([title,link])=>({title,link,text:title+' '+group+' '+desc})))];
function Row({title,link}:{title:string,link:string}){
 return <a className="row" href={link}><span>{title}</span><Icon name="arrow"/></a>;
}
export default function DashboardHome({account,help}:{account:ReactNode;help?:ReactNode}){
 const [query,setQuery]=useState('');
 const [expanded,setExpanded]=useState<string|null>(()=>location.hash==='#google-analytics'?'Suivi du site':null);
 const q=normalize(query);const results=q?index.filter(option=>q.split(/\s+/).every(word=>normalize(option.text).includes(word))):[];
 const search=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  if(location.hash!=='#google-analytics')return;
  document.getElementById('suivi-admin')?.scrollIntoView({block:'nearest'});
 },[]);
 return <div className="author-dash">
  <header className="mast"><div className="mast-inner"><div className="brand"><span className="star" aria-hidden="true">✦</span>La tectonique des âmes</div><span className="mode">Privé</span></div></header>
  <main>
   <header className="hero"><p className="eyebrow">Ahmed Marie · Administration</p><h1>Espace d’auteur</h1><p>Écrire, publier et faire vivre le site.</p><a className="author-parcours-link" href="/membre.html#parcours">← Mon parcours</a></header>
   {help}
   <label className="srch"><Icon name="search"/><input ref={search} type="search" placeholder="Trouver un outil…" aria-label="Trouver un outil" autoComplete="off" value={query} onChange={event=>setQuery(event.currentTarget.value)} onKeyDown={event=>{if(event.key==='Escape')setQuery('');if(event.key==='Enter'&&results.length===1)location.assign(results[0].link);}}/></label>
   {q&&<section className="search-list" aria-label="Résultats de recherche" aria-live="polite">
    {results.length?results.map(item=><Row key={item.title} {...item}/>):<p>Aucun outil correspondant.</p>}
   </section>}
   <div className="columns" hidden={!!q}>
    <section aria-labelledby="am-dash-quick-title"><h2 className="label" id="am-dash-quick-title">Accès rapides</h2><p className="cols-note">Les quatre gestes du quotidien, directement accessibles.</p><div className="actions">
     {fast.map(([title,desc,icon,link])=><a className="quick" href={link} key={title}><span className="icon"><Icon name={icon}/></span><span><strong>{title}</strong><span className="desc">{desc}</span></span><Icon name="arrow" className="arrow"/></a>)}
    </div></section>
    <section className="group" aria-labelledby="am-dash-group-title"><h2 className="label" id="am-dash-group-title">Toutes les rubriques</h2><p className="cols-note">Une seule rubrique ouverte à la fois.</p><div className="groups">
     {sections.map(([title,hint,icon,items])=><details id={icon==='chart'?'suivi-admin':undefined} open={expanded===title} key={title}>
      <summary onClick={event=>{event.preventDefault();setExpanded(current=>current===title?null:title);}}><span className="icon"><Icon name={icon}/></span><span className="legend"><strong>{title}</strong><span className="hint">{hint}</span></span><Icon name="chev" className="chev"/></summary>
      <div className="sections">{items.map(([item,link])=><Row title={item} link={link} key={item}/>)}</div>
     </details>)}
    </div></section>
   </div>
   <footer className="foot"><a href="/admin-blog.html?view=backups">Sauvegardes XML</a><a href="/">Voir le site public ↗</a>{account}</footer>
  </main>
 </div>;
}
