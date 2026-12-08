import {useEffect,useState} from 'react';
import './dashboard.css';
import Analytics from './analytics';
export function Statistics(){
 return <main className="am-unified-home"><p className="am-eyebrow">Administration · Suivi du site</p><h1>Statistiques du site</h1><p><a className="am-button am-button-secondary" href="/admin-blog.html?view=dashboard#google-analytics">Retour au tableau de bord</a></p><Analytics/></main>;
}
export function Documents(){
 const [state,setState]=useState<'loading'|'ready'|'error'>('loading');
 const [message,setMessage]=useState('');
 useEffect(()=>{let active=true;async function open(){
  try{
   const response=await fetch('/.netlify/functions/editor?action=unified-login',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(15000)});
   const result=await response.json();
   if(!response.ok||!result.ok)throw Error(result.error||'Connexion aux documents indisponible.');
   if(active)setState('ready');
  }catch(e){if(active){setMessage(e instanceof Error?e.message:'Accès aux documents interrompu.');setState('error')}}
 }void open();return()=>{active=false}},[]);
 return <main className="am-docs"><div className="am-docs-top"><div><p className="am-eyebrow">Manuscrit et maison d’édition</p><h1>Mes documents et mes éditeurs</h1><p>Les fichiers et les accès existants sont conservés. La connexion se fait depuis ton administration actuelle.</p></div><a className="am-button am-button-secondary" href="/admin-blog.html?view=dashboard">Tableau de bord</a></div>
 {state==='loading'&&<p role="status">Ouverture des documents privés…</p>}
 {state==='error'&&<div role="alert"><p>{message}</p><button type="button" className="am-button" onClick={()=>location.reload()}>Réessayer</button></div>}
 {state==='ready'&&<iframe className="am-docs-frame" title="Documents privés et codes éditeurs" src="/admin-edition.html" referrerPolicy="same-origin"/>}
 </main>
}
