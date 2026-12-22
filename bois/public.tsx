import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {saveConfirmation} from './confirmation.mjs';
import {Piece,api,getReservation,clearReservation} from './piece';
import {pouchOffer,pairOffer} from './lib/vente-associee.mjs';
function Collection({initial,initialDiscount}){
 const params=new URLSearchParams(location.search);
 const returned=params.get('commande')==='retour';
 const fromSalon=params.get('depuis')==='salon';
 const routeId=document.getElementById('bois-collection')?.dataset.productId;
 const wanted=routeId||params.get('piece')||'';
 const focused=!!routeId||params.get('vue')==='piece';
 const single=(fromSalon||focused)&&/^(?:[a-f0-9-]{36}|santal-rose)$/.test(wanted);
 const wasSalon=()=>{try{return sessionStorage.getItem('bois-depuis-salon')==='1';}catch{return false;}};
 useEffect(()=>{if(fromSalon){try{sessionStorage.setItem('bois-depuis-salon','1');}catch{}}},[fromSalon]);
 const [order,setOrder]=useState(null),[receiptError,setReceiptError]=useState('');
 async function confirmation(){
  setReceiptError('');
  try{
   const id=sessionStorage.getItem('bois-derniere-commande');
   if(!id)return;
   const r=await api('confirmation',{id});
   if(r.paid)setOrder(r);else setReceiptError('Le paiement n’est pas encore confirmé.');
  }catch{setReceiptError('La confirmation est momentanément indisponible.');}
 }
 useEffect(()=>{if(returned)void confirmation();},[]);
 const [pieces,setPieces]=useState(initial),[discount,setDiscount]=useState(initialDiscount),[error,setError]=useState('');
 useEffect(()=>{
  const target=location.hash.slice(1);
  if(target.startsWith('commander-'))document.getElementById(target)?.scrollIntoView();
 },[]);
 async function reload(){try{const data=await api('catalog');setPieces(data.pieces);setDiscount(data.bundleDiscount);setError('');}catch{setError('Le catalogue est temporairement indisponible.');}}
 useEffect(()=>{const fresh=e=>{if(e.persisted)void reload();};window.addEventListener('pageshow',fresh);return()=>window.removeEventListener('pageshow',fresh);},[]);
 const displayed=single?pieces.filter(p=>p.id===wanted):pieces;
 return <>{((fromSalon&&single)||(returned&&wasSalon()))&&<p><a className="bois-lien" href="/salon-invite.html">Revenir au salon</a><br/>Ton salon reste ouvert dans l’onglet précédent.</p>}{focused&&!fromSalon&&<p><a className="bois-lien" href="/l-odeur-du-bois/">Toutes les créations</a></p>}{returned&&<section><h2>{order?'Commande confirmée':'Retour du paiement'}</h2>{order?<button type="button" onClick={()=>saveConfirmation(order).catch(e=>setReceiptError(e.message))}>Télécharger ma confirmation et mes conditions de vente</button>:<button type="button" onClick={confirmation}>Vérifier la confirmation</button>}{receiptError&&<p role="status">{receiptError}</p>}<p><a className="bois-lien bois-lien--info" href="/retractation.html">Renoncer au contrat ici</a></p></section>}{error&&<p role="alert">{error}</p>}{displayed.length?displayed.map((p,index)=><Piece inCatalogue={!single} priority={index===0} key={p.id} p={p} onRefresh={reload} pouch={pouchOffer(p,pieces)} duo={pairOffer(p,pieces,discount)} workshopNote={p.id==='7cac210e-723f-4bae-a901-1106556a0143' ? 'Je sculpte le bois sur les chemins. La vente de ces pièces m’aide à poursuivre mes pèlerinages et à faire vivre ce récit.' : undefined}/>):<p>{single?'Cette pièce n’est plus disponible.':'De nouvelles créations seront présentées ici.'}</p>}</>;
}
const root=document.getElementById('bois-collection');
async function loadCatalog(){
 const params=new URLSearchParams(location.hash.slice(1));
 const piece=params.get('piece');
 if(piece){
  const current=getReservation(piece);
  if(params.get('commande')&&/^[a-f0-9-]{36}$/.test(params.get('commande')))sessionStorage.setItem('bois-derniere-commande',params.get('commande'));
  if(current&&params.get('annuler')===current.id){
   try{await api('cancel',{id:current.id});clearReservation(piece,current);}
   catch(e){if(e.status===409)clearReservation(piece,current);}
  }else if(current&&params.get('commande')===current.id){
   clearReservation(piece,current);
  }
  history.replaceState(null,'',location.pathname+location.search);
 }
 return api('catalog');
}
const initialParams=new URLSearchParams(location.search);
const singleRequest=!!root.dataset.productId||initialParams.get('depuis')==='salon'||initialParams.get('vue')==='piece';
const markReady=()=>root.setAttribute('data-catalogue-ready','');
loadCatalog().then(({pieces,bundleDiscount})=>{markReady();createRoot(root).render(<Collection initial={pieces} initialDiscount={bundleDiscount}/>);}).catch(()=>{markReady();if(!singleRequest&&initialParams.get('commande')!=='retour')return;const p=document.createElement('p');p.setAttribute('role','status');p.textContent='Le service de commande ne répond pas. Réessayez en rechargeant la page.';root.prepend(p);});
