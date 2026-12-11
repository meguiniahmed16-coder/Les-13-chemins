import {mountLouiseSpace} from '../assets/louise-guide/espace.js';
import {useEffect,useRef,useState, type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import Blog from './blog';
import Films from './films';
import Menus from './menus';
import Podcast from './podcast';
import Backups from './backups';
import PagesEditor from './pages';
import JournalAdmin from './journal';
import Creations from './creations';
import Atelier from './atelier';
import ContinuityWorkshops from './continuity-workshops';
import Archives from './archives';
import AuthorHeader from './author-header';
import {Statistics} from './dashboard';
import Documents from './documents';
import DashboardHome from './dashboard-home';
import MembersAdmin from './members';

import './base.css';
import './login.css';

function LegacySoftwareRedirect(){useEffect(()=>{location.replace('/membre.html?auteur=atelier#avatar');},[]);return <main className="am-login"><p>Ouverture de la personnalisation des personnages…</p></main>;}

const entry=new URLSearchParams(location.search);
const opensDemenagement=entry.get('view')==='demenagement';

async function openDemenagement(){
  const version=entry.get('version')||'';
  const vue=entry.get('vue')||'atelier';
  if(!/^\d{8}T\d{6}Z-[a-f0-9]{12,64}$/.test(version)||!['atelier','portraits'].includes(vue))throw Error('Le lien vers cette version est incomplet.');
  const path='/api/intro-private/atelier-163/sauvegardes/'+version;
  const result=await fetch(path+'?manifeste=1',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(result.status===401)return false;
  if(result.status===404)throw Error('Cette version de l’atelier est introuvable.');
  if(!result.ok)throw Error('L’atelier ne répond pas. Tu peux réessayer.');
  location.replace(path+'?vue='+vue);
  return true;
}

function LouiseHelp({screen}:{screen:string}){
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>mountLouiseSpace(host.current,{role:'author',screen,siteButton:true}),[screen]);
  return <div ref={host} className="louise-admin-help"/>;
}

function App(){
  const [state,setState]=useState<'loading'|'login'|'ready'|'error'>('loading');
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function check(){
    setState('loading');setError('');
    try{const r=await fetch('/api/atelier/auth/session',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});if(r.status===401){setState('login');return;}if(!r.ok)throw new Error('La connexion est momentanément indisponible. Réessaie.');
      if(opensDemenagement){
        if(!await openDemenagement()){setError('Reconnecte-toi pour ouvrir ton atelier privé.');setState('login');}
        return;
      }
      setState('ready');
    }
    catch(e){setError(e instanceof Error?e.message:'La connexion est indisponible.');setState('error');}
  }
  useEffect(()=>{
    void check();
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)void check();};
    const menu=document.getElementById('author-menu') as HTMLDetailsElement;
    const outside=(event:Event)=>{if(menu?.open&&!menu.contains(event.target as Node))menu.open=false;};
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'&&menu?.open){menu.open=false;menu.querySelector('summary')?.focus();}};
    window.addEventListener('pageshow',restore);
    document.addEventListener('pointerdown',outside);document.addEventListener('focusin',outside);document.addEventListener('keydown',escape);
    return ()=>{window.removeEventListener('pageshow',restore);document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside);document.removeEventListener('keydown',escape);};
  },[]);
  async function login(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;const data=new FormData(event.currentTarget);setBusy(true);setError('');
    try{const r=await fetch('/api/atelier/auth/login',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({username:data.get('username'),password:data.get('password')}),signal:AbortSignal.timeout(20000)});const result=await r.json();if(!r.ok)throw new Error(result.error||'Connexion impossible.');await check();}
    catch(e){setError(e instanceof Error?e.message:'Connexion impossible.');}finally{setBusy(false);}
  }
  if(state==='ready'){
    const view=new URLSearchParams(location.search).get('view');
    const onLogout=()=>{history.replaceState(null,'','/admin-blog.html');setError('');setState('login');};
    if(!view||view==='dashboard')return <DashboardHome help={<LouiseHelp screen="dashboard"/>} account={<AuthorHeader compact onLogout={onLogout}/>}/>;
    const header=<AuthorHeader onLogout={onLogout}/>;
    return <>{header}<LouiseHelp screen={view}/>{
      view==='creations'?<Creations/>:
      view==='films'?<Films/>:
      view==='podcast'?<Podcast/>:
      view==='backups'?<Backups/>:
      view==='menus'?<Menus/>:
      view==='pages'?<PagesEditor/>:
      view==='journal'?<JournalAdmin/>:
      view==='archives'?<Archives/>:
      view==='continuity'?<ContinuityWorkshops/>:
      view==='atelier'||view==='review'?<Atelier/>:
      view==='members'||view==='membres'?<MembersAdmin/>:
      view==='logiciel'?<LegacySoftwareRedirect/>:
      view==='documents'?<Documents/>:
      view==='statistics'?<Statistics/>:
      view==='blog'?<Blog/>:<DashboardHome account={<AuthorHeader compact onLogout={onLogout}/>}/>
    }</>;
  }
  return <main className="am-login"><p className="am-eyebrow">Ahmed Marie · Espace d’auteur</p><h1>Connexion administrateur</h1>{opensDemenagement&&<p>Connecte-toi pour ouvrir l’atelier Ahmed et Marianne · Le déménagement.</p>}{state==='loading'?<p role="status">Ouverture de ton espace…</p>:state==='error'?<><p role="alert">{error}</p><button className="am-button" onClick={()=>void check()}>Réessayer</button></>:<form onSubmit={login}><label htmlFor="username">Adresse e-mail ou identifiant</label><input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required/><label htmlFor="password">Mot de passe</label><input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200}/>{error&&<p className="am-login-error" role="alert">{error}</p>}<button className="am-button" disabled={busy}>{busy?'Connexion…':'Se connecter'}</button></form>}<a className="am-login-back" href="/ahmed-marie.html">← Revenir au blog public</a></main>;
}
createRoot(document.getElementById('admin-root')!).render(<App/>);
