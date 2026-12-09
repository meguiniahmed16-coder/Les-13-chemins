import React,{useEffect,useRef,useState} from 'react';
import {saveConfirmation} from '../bois/confirmation.mjs';
import {uploadPhoto} from './rich-editor';
import {Piece,api,countryLabel,imageSrc,sortCountries} from '../bois/piece';
import {productSocial} from '../bois/lib/product-social.mjs';
import {money} from '../bois/model.mjs';
import {countries,worldZone} from '../bois/livraison.mjs';
const deliveryCountries=sortCountries(countries);
import './creations.css';
const fresh=()=>({id:crypto.randomUUID(),revision:0,state:'draft',title:'',description:'',category:'Bague',material:'',dimensions:'',price:0,photos:[],variants:[{id:'unique',label:'Pièce unique',stock:1}],zones:[{id:'france',label:'Envoi suivi en France',countries:['FR'],fee:0,pickup:false}]});
const states={draft:'Brouillon',published:'En ligne',archived:'Archivée'};
function Field({label,children}){return <label className="bc-field"><span>{label}</span>{children}</label>;}
const cents=s=>Math.round(Number(String(s).replace(',','.'))*100);
function Euros({value,onChange,disabled=false}){const [text,setText]=useState(value?String(value/100):'');useEffect(()=>{if(cents(text)!==value)setText(value?String(value/100):'');},[value]);return <input type="number" min="0" step=".01" inputMode="decimal" disabled={disabled} placeholder="0,00" value={text} onChange={e=>{setText(e.target.value);onChange(cents(e.target.value));}}/>;}
export default function Creations(){
 const [data,setData]=useState<any>(null),[p,setPiece]=useState<any>(null),[tab,setTab]=useState(()=>{const asked=new URLSearchParams(location.search).get('onglet');return asked&&['orders','returns','stripe'].includes(asked)?asked:'catalog';}),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[err,setErr]=useState(''),[preview,setPreview]=useState(false),[dirty,setDirty]=useState(false),[filter,setFilter]=useState('all');
 const [withdrawals,setWithdrawals]=useState([]);
 async function readWithdrawals(){setWithdrawals((await api('admin/retractations')).items);}
 useEffect(()=>{if(tab==='returns')readWithdrawals().catch(e=>setErr(e.message));},[tab]);
 const requestedPiece=useRef(new URLSearchParams(location.search).get('piece'));
 const openedFromPage=useRef(false);
 const keyField=useRef<HTMLInputElement>(null);
 async function load(){const res=await api('admin/catalog');setData(res);return res;}
 useEffect(()=>{load().catch(e=>setErr(e.message));},[]);
 useEffect(()=>{
  if(!data||openedFromPage.current||!requestedPiece.current)return;
  openedFromPage.current=true;
  const row=data.pieces.find(item=>item.id===requestedPiece.current);
  if(!row){setErr('Cette création est introuvable. Choisis une autre fiche dans le catalogue.');return;}
  setPiece(structuredClone(row));setPreview(false);setDirty(false);setTab('edit');
 },[data]);
 useEffect(()=>{const before=e=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',before);return()=>window.removeEventListener('beforeunload',before);},[dirty]);
 function change(delta){setDirty(true);setPiece(old=>({...old,...delta}));}
 function rows(name,id,delta){change({[name]:p[name].map(row=>row.id===id?{...row,...delta}:row)});}
 function open(row){if(dirty&&!window.confirm('Quitter cette fiche sans enregistrer les modifications ?'))return;setPiece(structuredClone(row));setPreview(false);setDirty(false);setNotice('');setErr('');setTab('edit');}
 function leave(to){if(dirty&&!window.confirm('Quitter cette fiche sans enregistrer les modifications ?'))return;setDirty(false);setTab(to);setErr('');}
 async function run(fn){setBusy(true);setErr('');setNotice('');try{await fn();}catch(e){setErr(e.message);}finally{setBusy(false);}}
 async function save(state){await run(async()=>{const result=await api('admin/save',{...p,state});setPiece({...p,state,revision:result.revision});setDirty(false);setNotice(state==='published'?'La création est en ligne.':state==='archived'?'Création retirée du catalogue.':'Brouillon enregistré.');const list=await load();setPiece(list.pieces.find(x=>x.id===p.id));});}
 function photos(files,cover=false){if(!files.length)return;void run(async()=>{
  if(!cover&&files.length+p.photos.length>8)throw Error('Huit photos maximum par création.');
  const added=[];
  for(const file of files){const image=await uploadPhoto(file);added.push({src:image.src,caption:''});}
  setPiece(old=>({...old,photos:cover?[added[0],...old.photos.slice(1)]:[...old.photos,...added]}));setDirty(true);
 });}
 const social=productSocial(p);

 const toolbar=<header className="bc-top"><a href="/admin-blog.html">Espace d’auteur</a><a href="/l-odeur-du-bois.html">Voir L’odeur du bois</a></header>;
 return <main className="bc">{toolbar}<div className="bc-main"><header className="bc-head"><div><p>L’odeur du bois</p><h1>Mes créations</h1></div><button disabled={busy||!data} onClick={()=>open(fresh())}>Nouvelle création</button></header>
 <nav className="bc-nav" aria-label="Gestion des ventes">{[['catalog','Catalogue'],['orders','Commandes'],['returns','Rétractations'],['stripe','Stripe']].map(([id,label])=><button key={id} disabled={busy} aria-pressed={tab===id||id==='catalog'&&tab==='edit'} onClick={()=>leave(id)}>{label}</button>)}</nav>
 {err&&<p className="bc-error" role="alert">{err}</p>}{notice&&<p className="bc-notice" role="status">{notice}</p>}
 {!data?<p>Ouverture du catalogue… <button className="bc-quiet" onClick={()=>run(load)}>Actualiser</button></p>:<>
 {tab==='catalog'&&<section><div className="bc-list-head"><h2>Catalogue</h2><label>Afficher <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Toutes les créations</option>{Object.entries(states).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>{data.pieces.filter(x=>filter==='all'||x.state===filter).map(x=><article className="bc-item" key={x.id}>{x.photos[0]&&<img src={imageSrc(x.photos[0].src,true)} alt=""/>}<div><strong>{x.title}</strong><small>{states[x.state]} · {money(x.price)} · {x.variants.reduce((a,v)=>a+v.stock,0)} en stock</small></div><button className="bc-quiet" onClick={()=>open(x)}>Modifier</button></article>)}{!data.pieces.some(x=>filter==='all'||x.state===filter)&&<p>Aucune création dans cette sélection.</p>}</section>}
 {tab==='edit'&&p&&<section className="bc-editor"><div className="bc-list-head"><h2>{p.revision?'Modifier la création':'Nouvelle création'}</h2><span>{states[p.state]}</span></div>
 <fieldset disabled={busy}><legend>La création</legend><div className="bc-pair"><Field label="Nom"><input autoComplete="off" maxLength={120} value={p.title} onChange={e=>change({title:e.target.value})}/></Field><Field label="Catégorie"><select value={p.category} onChange={e=>change({category:e.target.value})}>{['Bague','Pendentif','Boucles d’oreilles','Bracelet','Collier','Sculpture','Autre création'].map(k=><option key={k}>{k}</option>)}</select></Field></div>
 <Field label="Description de la création (aussi utilisée au partage)"><textarea rows={3} maxLength={2500} value={p.description} onChange={e=>change({description:e.target.value})}/></Field><div className="bc-pair"><Field label="Matière"><input value={p.material} placeholder="Bois de santal rose" maxLength={100} onChange={e=>change({material:e.target.value})}/></Field><Field label="Dimensions (facultatif)"><input value={p.dimensions} placeholder="Hauteur, largeur, diamètre…" maxLength={140} onChange={e=>change({dimensions:e.target.value})}/></Field></div></fieldset>
 <fieldset disabled={busy}><legend>Photographies</legend><p>La première photo sert de couverture à la fiche et au partage. Tu peux en ajouter jusqu’à huit.</p><Field label={p.photos.length?"Remplacer la photo de couverture":"Importer la photo de couverture"}><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const selected=Array.from(e.target.files||[]);e.target.value='';photos(selected,true);}}/></Field>{p.photos.map((im,i)=><div className="bc-photo" key={im.src}><img src={imageSrc(im.src,true)} alt=""/><Field label={'Légende · photo '+(i+1)}><input maxLength={180} value={im.caption} onChange={e=>change({photos:p.photos.map((v,j)=>i===j?{...v,caption:e.target.value}:v)})}/></Field><div>{i>0&&<button className="bc-quiet" onClick={()=>change({photos:[im,...p.photos.filter((_,j)=>j!==i)]})}>En couverture</button>}<button className="bc-quiet" onClick={()=>change({photos:p.photos.filter((_,j)=>i!==j)})}>Retirer</button></div></div>)}{p.photos.length<8&&<Field label="Ajouter des photos"><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>{const selected=Array.from(e.target.files||[]);e.target.value='';photos(selected);}}/></Field>}</fieldset>
 <fieldset className="bc-social"><legend>Aperçu du partage sur les réseaux</legend>
  <div className="bc-social-card">{p.photos[0]?<img src={imageSrc(p.photos[0].src,true)} alt={social.alt}/>:<p>Importe une photo de couverture.</p>}
   <div><small>TECTONIQUE-DES-AMES.COM</small><strong>{social.title||'Ajoute le nom de la création'}</strong>
    <p>{social.description||'Ajoute une description pour accompagner le lien.'}</p></div>
  </div>
  {p.state==='published'&&social.href&&<p><a href={social.href} target="_blank" rel="noopener">Ouvrir la fiche publique</a>{dirty&&<small> · Modifications non enregistrées</small>}</p>}
 </fieldset>
 {p.legacy&&<aside className="bc-notice">La bague Santal rose utilise son lien Stripe d’origine, limité à une vente. <a href="https://dashboard.stripe.com/payment-links/plink_1UdiTMPdtc1VYes6qnX4Tkte" target="_blank" rel="noreferrer">Gérer ce lien dans Stripe</a>.{data.connected&&<button className="bc-quiet" disabled={busy||dirty} onClick={()=>run(async()=>{await api('admin/convert',{id:p.id,revision:p.revision});const updated=await load();setPiece(updated.pieces.find(v=>v.id===p.id));setNotice('Les conditions de vente se gèrent maintenant ici.');})}>Reprendre ici un lien désactivé</button>}</aside>}
 <fieldset disabled={busy||p.legacy}><legend>Prix, tailles et stock</legend><Field label="Prix de la pièce (€)"><Euros value={p.price} onChange={price=>change({price})}/></Field>{p.variants.map(v=><div className="bc-row" key={v.id}><Field label="Taille ou format"><input maxLength={64} value={v.label} onChange={e=>rows('variants',v.id,{label:e.target.value})}/></Field><Field label="Stock"><input type="number" inputMode="numeric" min="0" max="9999" value={v.stock} onChange={e=>rows('variants',v.id,{stock:Number(e.target.value)})}/></Field>{p.variants.length>1&&<button className="bc-quiet" onClick={()=>change({variants:p.variants.filter(x=>x.id!==v.id)})}>Retirer</button>}{v.held>0&&<small>{v.held} en cours de paiement</small>}</div>)}<button className="bc-quiet" onClick={()=>change({variants:[...p.variants,{id:crypto.randomUUID(),label:'',stock:1}]})}>Ajouter une taille ou un format</button></fieldset>
 <fieldset disabled={busy}><legend>Livraison et retrait</legend>
 {p.zones.map(z=><fieldset key={z.id} className="bc-zone" disabled={p.legacy&&!z.world}>
  <legend>{z.world?'Reste du monde':z.pickup?'Retrait':'Pays sélectionnés'}</legend>
  <div className="bc-pair"><Field label={z.pickup?'Lieu du retrait':'Nom affiché à l’acheteur'}><input maxLength={100} value={z.label} onChange={e=>rows('zones',z.id,{label:e.target.value})}/></Field>
  {!z.pickup&&<Field label="Frais de port (€) · 0 pour offrir"><Euros value={z.fee} onChange={fee=>rows('zones',z.id,{fee})}/></Field>}</div>
  {z.world?<p>Ce tarif couvre les destinations qui n’ont pas leur propre tarif.</p>:!z.pickup&&<details><summary>Pays desservis · {z.countries.map(countryLabel).join(', ')||'choisir'}</summary><div className="bc-countries">{deliveryCountries.map(c=><label key={c}><input type="checkbox" checked={z.countries.includes(c)} onChange={e=>rows('zones',z.id,{countries:e.target.checked?[...z.countries,c]:z.countries.filter(v=>v!==c)})}/>{countryLabel(c)}</label>)}</div></details>}
  <button className="bc-quiet" onClick={()=>change({zones:p.zones.filter(v=>v.id!==z.id)})}>Retirer ce mode</button>
 </fieldset>)}
 <div className="bc-actions">{!p.zones.some(z=>z.world)&&<button className="bc-quiet" onClick={()=>change({zones:[...p.zones,worldZone()]})}>Ajouter le reste du monde</button>}
 {!p.legacy&&<><button className="bc-quiet" onClick={()=>change({zones:[...p.zones,{id:crypto.randomUUID(),label:'',countries:[],fee:0,pickup:false}]})}>Ajouter un tarif par pays</button><button className="bc-quiet" onClick={()=>change({zones:[...p.zones,{id:crypto.randomUUID(),label:'Retrait sur place',countries:[],fee:0,pickup:true}]})}>Ajouter un retrait sur place</button></>}</div></fieldset>
 <div className="bc-actions"><button disabled={busy} className="bc-quiet" onClick={()=>setPreview(!preview)}>{preview?'Fermer l’aperçu':'Aperçu acheteur'}</button>{p.state!=='published'&&<button disabled={busy} className="bc-quiet" onClick={()=>save('draft')}>Enregistrer le brouillon</button>}<button disabled={busy} onClick={()=>save('published')}>{busy?'Enregistrement…':p.state==='published'?'Enregistrer les modifications':'Publier la création'}</button>{p.revision>0&&p.state!=='archived'&&<button className="bc-quiet" disabled={busy} onClick={()=>save('archived')}>Archiver</button>}</div>
 {preview&&<div className="bc-preview"><h3>Aperçu acheteur</h3><Piece key={p.id} p={p} preview/></div>}</section>}
 {tab==='returns'&&<section><h2>Rétractations du site</h2><button className="bc-quiet" onClick={()=>run(readWithdrawals)}>Actualiser</button>{!withdrawals.length&&<p>Aucune déclaration enregistrée.</p>}{withdrawals.map(w=>{
  const at=new Date(w.received).toLocaleString('fr-FR',{timeZone:'Europe/Paris',timeZoneName:'short'});
  const body='Bonjour '+w.name+',\n\nNous accusons réception de votre rétractation le '+at+'.\nContrat concerné : '+w.contract+'\nRéférence : '+w.id+'\n\nAhmed Marie';
  return <article key={w.id}><h3>{w.name}</h3><p>{at} · {w.email}</p><p>{w.contract}</p><p>Référence {w.id}</p><a href={'mailto:'+encodeURIComponent(w.email)+'?subject='+encodeURIComponent('Accusé de réception de votre rétractation')+'&body='+encodeURIComponent(body)}>Préparer le courriel d’accusé de réception</a> {w.acknowledged?<small>Envoi confirmé</small>:<button disabled={busy} onClick={()=>run(async()=>{await api('admin/accuse',{id:w.id});await readWithdrawals();})}>Marquer le courriel comme envoyé</button>}</article>;
 })}</section>}
 {tab==='stripe'&&<section><h2>Paiements Stripe</h2><p>{data.connected?'Stripe est relié au catalogue.':'Relie Stripe une fois pour vendre les créations depuis cet espace.'}</p><form className="bc-connect" onSubmit={e=>{e.preventDefault();const key=keyField.current.value;keyField.current.value='';void run(async()=>{await api('admin/stripe',{key});await load();setNotice('Stripe est connecté.');});}}><p>Dans ton compte de production « Tectoniques des âmes », choisis « Créer une clé limitée ». Accorde l’écriture aux Sessions Checkout et la lecture aux Liens de paiement.</p><a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noreferrer">Ouvrir les clés API dans Stripe</a><Field label="Clé restreinte de production"><input type="password" ref={keyField} required autoComplete="off" spellCheck={false} placeholder="rk_live_…"/></Field><button disabled={busy}>{data.connected?'Remplacer la clé':'Relier Stripe'}</button></form></section>}
 {tab==='orders'&&<section><div className="bc-list-head"><h2>Commandes payées</h2><button className="bc-quiet" disabled={busy} onClick={()=>run(load)}>Actualiser</button></div>{!data.orders.length&&<p>Aucune commande payée pour le moment.</p>}{data.orders.map(o=><article className="bc-order" key={o.id}><div><h3>{o.snapshot.title} · {money(o.snapshot.price+o.snapshot.fee)}</h3><p>{o.snapshot.variant} · {o.snapshot.delivery} · {new Date(o.created*1000).toLocaleDateString('fr-FR')}</p><p>{o.buyer.name} {o.buyer.email}</p>{o.buyer.address&&<address>{[o.buyer.address.line1,o.buyer.address.line2,o.buyer.address.postal_code,o.buyer.address.city,o.buyer.address.country].filter(Boolean).join(', ')}</address>}<button className="bc-quiet" onClick={()=>run(()=>saveConfirmation({...o.snapshot,id:o.id,created:o.created}))}>Confirmation et CGV à remettre au client</button></div><button className="bc-quiet" disabled={busy} onClick={()=>run(async()=>{await api('admin/shipped',{id:o.id,shipped:!o.shipped});await load();})}>{o.shipped?'Remettre à préparer':o.snapshot.pickup?'Marquer comme remise':'Marquer comme expédiée'}</button>{o.shipped&&<strong>Traitée</strong>}</article>)}</section>}
 </>}</div></main>;
}
