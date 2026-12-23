import {useEffect,useRef,useState} from 'react';
import {defaultBlogDescription} from '../double-backend/blog-seo.js';
import './share-card.css';
type Card={title:string;kicker:string;bg:string;x:number;y:number;alt:string;seoTitle:string;description:string;socialTitle:string;socialDescription:string;keywords:string[];picture:string;revision:string|null;card?:string;digest?:string;updatedAt?:string};
type Post={id:string;title:string;body:string;seo:{title:string;description:string};cover?:{src:string;alt:string;caption:string;x:number;y:number}|null};
const defaultCard=(p:Post):Card=>({title:p.title.slice(0,150),kicker:'La tectonique des âmes',bg:'#203b33',x:50,y:50,alt:p.cover?.alt||'',seoTitle:p.seo.title||p.title.slice(0,120),description:p.seo.description||defaultBlogDescription(p.body),socialTitle:'',socialDescription:'',keywords:[],picture:'',revision:null});
const site='https://tectonique-des-ames.com';
const cardFont='TDA Card Serif, Georgia, serif';
function loadImage(src:string):Promise<HTMLImageElement>{return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Impossible de lire la photo. Choisis une autre image.'));img.src=src;});}
async function resizeImage(src:string){
 const img=await loadImage(src);
 const ratio=Math.min(1,1500/Math.max(img.naturalWidth,img.naturalHeight));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
 const c=canvas.getContext('2d');if(!c)throw Error('Le dessin de la carte est indisponible sur ce navigateur.');
 c.fillStyle='#f7f1e4';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(img,0,0,canvas.width,canvas.height);
 for(const q of [.9,.82,.72,.6,.48]){const data=canvas.toDataURL('image/jpeg',q);if(data.length<1060000)return data;}
 throw Error('Cette photo est trop volumineuse.');
}
function wrap(c:CanvasRenderingContext2D,s:string,max:number){
 const words=s.trim().split(/\s+/),lines:string[]=[];let line='';
 for(const word of words){
  if(c.measureText(word).width>max){
   if(line){lines.push(line);line='';}
   let fragment='';for(const letter of Array.from(word)){if(fragment&&c.measureText(fragment+letter).width>max){lines.push(fragment);fragment=letter;}else fragment+=letter;}line=fragment;continue;
  }
  if(line&&c.measureText(line+' '+word).width>max){lines.push(line);line=word;}else line+=(line?' ':'')+word;
 }
 if(line)lines.push(line);return lines;
}
function luminance(hex:string){
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
async function drawCard(canvas:HTMLCanvasElement,data:Card){
 await Promise.allSettled([document.fonts.load('700 90px "TDA Card Serif"'),document.fonts.load('500 26px "TDA Card Sans"')]);
 const img=data.picture?await loadImage(data.picture):null;
 canvas.width=1200;canvas.height=630;const c=canvas.getContext('2d');if(!c)throw Error('Le dessin de la carte est indisponible.');
 const dark=luminance(data.bg)<.34,ink=dark?'#f7eedc':'#18342d',gold=dark?'#d7bd80':'#634b25';
 c.fillStyle=data.bg;c.fillRect(0,0,1200,630);
 c.fillStyle=dark?'#36564a':'#e9dfc5';c.fillRect(594,20,586,590);
 if(img){
  const r=Math.max(586/img.naturalWidth,590/img.naturalHeight),w=img.naturalWidth*r,h=img.naturalHeight*r;
  c.save();c.beginPath();c.rect(594,20,586,590);c.clip();c.drawImage(img,594+(586-w)*data.x/100,20+(590-h)*data.y/100,w,h);c.restore();
 }else{c.fillStyle=ink;c.font='500 24px "TDA Card Sans", sans-serif';c.textAlign='center';c.fillText('Ta photo',887,305);c.textAlign='left';}
 c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(15,15,1170,600);c.lineWidth=1;c.strokeRect(23,23,1154,584);
 c.textBaseline='middle';c.textAlign='left';
 c.fillStyle=gold;c.font='500 24px "TDA Card Sans", sans-serif';
 let kicker=data.kicker.toLocaleUpperCase('fr');let size=24;
 while(c.measureText(kicker).width>475&&size>15)c.font='500 '+(--size)+'px "TDA Card Sans", sans-serif';
 c.fillText(kicker,62,77);c.fillRect(62,129,223,2);
 let fontSize=91,lines:string[]=[];
 do{c.font='700 '+fontSize+'px '+cardFont;lines=wrap(c,data.title,490);if(lines.length*fontSize*1.04<=290&&fontSize<=91)break;fontSize-=2;}while(fontSize>25);
 c.fillStyle=ink;const step=fontSize*1.04,top=292-(lines.length-1)*step/2;
 lines.forEach((line,i)=>c.fillText(line,62,top+i*step));
 c.fillStyle=gold;c.font='700 45px '+cardFont;c.fillText('Ahmed Marie',62,482);
 c.fillStyle=ink;c.font='500 23px "TDA Card Sans", sans-serif';c.fillText('tectonique-des-ames.com',62,549);
 if(!img)return '';
 for(const q of [.91,.85,.76,.66]){const image=canvas.toDataURL('image/jpeg',q);if(image.length<1060000)return image;}
 throw Error('La carte est trop volumineuse.');
}
function suggestKeywords(post:Post){
 const body=(post.title+' '+post.body).toLocaleLowerCase('fr');
 const themes:[RegExp,string][]=[[/compostelle|camino/,'chemin de Compostelle'],[/pèlerin|pèlerinage/,'pèlerinage'],[/écrit|manuscrit|écrivain/,'écriture'],[/réécri|corrig|correction/,'réécriture'],[/mémoire|souvenir/,'mémoire'],[/rencontre|rencontré/,'rencontres'],[/march(e|ant|eur)|route/,'marche'],[/bois|ébén|bagues?/,'travail du bois'],[/couture|coudre/,'couture'],[/sculpt/,'sculpture'],[/jeu|cinématique/,'récit interactif'],[/numérique|intelligence artificielle/,'intelligence artificielle'],[/podcast|épisode/,'podcast'],[/foi|dieu|christ/,'spiritualité'],[/pauvreté|précarité/,'pauvreté']];
 return [...themes.filter(([re])=>re.test(body)).map(([,label])=>label),'Ahmed Marie','La tectonique des âmes'].slice(0,8);
}
async function requestCard(id:string,method='GET',body?:unknown){
 const r=await fetch('/api/admin/blog/partage?post='+encodeURIComponent(id),{method,credentials:'same-origin',cache:'no-store',headers:method==='PUT'?{'content-type':'application/json'}:{Accept:'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json().catch(()=>null);
 if(!r.ok||!data)throw Error(data?.error||'Le service de partage est momentanément indisponible.');
 return data as {card:Card|null;path:string};
}
export default function ShareCardEditor({post,disabled,onBusy}:{post:Post;disabled:boolean;onBusy:(busy:boolean)=>void}){
 const [data,setData]=useState<Card>(()=>defaultCard(post)),[path,setPath]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[seoStatus,setSeoStatus]=useState(''),[dirty,setDirty]=useState(false),[ready,setReady]=useState(false);
 const [keywordText,setKeywordText]=useState('');
 const canvas=useRef<HTMLCanvasElement>(null),file=useRef<HTMLInputElement>(null),drawVersion=useRef(0);
 async function verifySitemap(page:string){
  setSeoStatus('');
  try{const r=await fetch('/sitemap-billets.xml',{cache:'no-store'});if(!r.ok)throw Error();const xml=new DOMParser().parseFromString(await r.text(),'application/xml');const found=Array.from(xml.getElementsByTagNameNS('*','loc')).some(x=>x.textContent===site+page);setSeoStatus(found?'Ce billet est présent dans le sitemap public.':'Le sitemap répond, mais ce billet n’y figure pas encore.');}
  catch{setSeoStatus('Sitemap : vérification momentanément indisponible.');}
 }
 useEffect(()=>{
  let live=true;void(async()=>{try{const result=await requestCard(post.id);if(!live)return;setPath(result.path);const item=result.card||defaultCard(post);setData(item);setKeywordText(item.keywords.join(', '));void verifySitemap(result.path);}catch(e){if(live)setError(e instanceof Error?e.message:'Chargement impossible.');}finally{if(live)setLoading(false);}})();
  return()=>{live=false;drawVersion.current++;};
 },[post.id]);
 useEffect(()=>{const n=++drawVersion.current;setReady(false);const current=canvas.current;if(!current||loading)return;
  const draft=document.createElement('canvas');
  void drawCard(draft,data).then(()=>{if(n===drawVersion.current){current.width=1200;current.height=630;current.getContext('2d')?.drawImage(draft,0,0);setReady(true);}}).catch(e=>{if(n===drawVersion.current)setError(e instanceof Error?e.message:'Aperçu indisponible.');});
 },[data,loading]);
 useEffect(()=>{if(!dirty)return;const fn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn);},[dirty]);
 const lock=disabled||busy||loading||!path;
 const change=(patch:Partial<Card>)=>{setData(d=>({...d,...patch}));setDirty(true);setNotice('');};
 async function choose(src:string,alt?:string){
  setBusy(true);onBusy(true);setError('');try{const picture=await resizeImage(src);change({picture,alt:alt||''});}catch(e){setError(e instanceof Error?e.message:'Photo impossible.');}finally{setBusy(false);onBusy(false);}
 }
 function selectedFile(f?:File){if(!f)return;if(!['image/jpeg','image/webp','image/png'].includes(f.type)||f.size>30000000){setError('Choisis une photo JPEG, PNG ou WebP de moins de 30 Mo.');return;}const url=URL.createObjectURL(f);void choose(url).finally(()=>URL.revokeObjectURL(url));if(file.current)file.current.value='';}
 async function save(){
  if(lock||!canvas.current||!data.picture)return;
  setBusy(true);onBusy(true);setError('');setNotice('');
  try{
   const card=await drawCard(canvas.current,data);
   const payload={...data,keywords:keywordText.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean).slice(0,12),card};
   const result=await requestCard(post.id,'PUT',payload);
   if(!result.card?.digest||!result.card?.revision||!result.path)throw Error('La relecture ne confirme pas la carte.');
   setData(result.card);setPath(result.path);setKeywordText(result.card.keywords.join(', '));setDirty(false);setNotice('Carte et métadonnées enregistrées. Les réseaux sociaux peuvent conserver une ancienne vignette en cache.');void verifySitemap(result.path);
  }catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.');}finally{setBusy(false);onBusy(false);}
 }
 function download(){if(!canvas.current||!data.picture)return;const a=document.createElement('a');a.href=!dirty&&data.card?data.card:canvas.current.toDataURL('image/jpeg',.91);a.download='carte-'+post.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,70)+'.jpg';a.click();}
 async function copy(){if(!path)return;try{await navigator.clipboard.writeText(site+path);setNotice('Lien public copié.');}catch{setError('Copie automatique indisponible ; le lien public est affiché ci-dessous.');}}
 return <section className="amb-share-card" aria-label="Atelier de la carte de partage et SEO">
 <div className="asc-header"><p className="amb-eyebrow">Réseaux sociaux · Référencement</p><h3>Atelier de carte de partage</h3><p>Une carte indépendante du bandeau de ton billet. Format 1200 × 630, à la charte du site.</p></div>
 {loading?<p role="status">Chargement de la carte…</p>:<>
 <div className="asc-preview"><canvas ref={canvas} width="1200" height="630" aria-label="Aperçu de la carte de partage"/>{!data.picture&&<p>Choisis une photo, ou reprends celle du bandeau.</p>}</div>
 <div className="asc-actions">
 <button type="button" className="amb-button amb-button-secondary" disabled={lock} onClick={()=>file.current?.click()}>Choisir une photo</button>
 <input type="file" ref={file} hidden accept="image/jpeg,image/png,image/webp" onChange={e=>selectedFile(e.target.files?.[0])}/>
 {!!post.cover?.src&&<button type="button" className="amb-button amb-button-secondary" disabled={lock} onClick={()=>void choose('/api/atelier/media/'+post.cover!.src.slice(7),post.cover!.alt)}>Utiliser le bandeau</button>}
 </div>
 <div className="asc-grid">
 <label>Couleur du fond <input type="color" value={data.bg} disabled={lock} onChange={e=>change({bg:e.target.value})}/></label>
 <label>Rubrique ou surtitre <input maxLength={65} value={data.kicker} disabled={lock} onChange={e=>change({kicker:e.target.value})}/></label>
 <label className="asc-wide">Titre de la carte <textarea rows={2} maxLength={150} value={data.title} disabled={lock} onChange={e=>change({title:e.target.value})}/></label>
 <label>Cadrage horizontal <input type="range" min="0" max="100" value={data.x} disabled={lock||!data.picture} onChange={e=>change({x:+e.target.value})}/></label>
 <label>Cadrage vertical <input type="range" min="0" max="100" value={data.y} disabled={lock||!data.picture} onChange={e=>change({y:+e.target.value})}/></label>
 <label className="asc-wide">Texte alternatif de la carte <textarea rows={2} maxLength={300} value={data.alt} placeholder="Décris la photo et le titre visible." disabled={lock} onChange={e=>change({alt:e.target.value})}/></label>
 </div>
 <div className="asc-seo"><h4>Google et aperçus de partage</h4>
 <div className="amb-seo-preview"><p className="amb-seo-url">{site+path}</p><strong>{data.seoTitle||post.title}</strong><p>{data.description||defaultBlogDescription(post.body)}</p></div>
 <button className="amb-button amb-button-secondary" type="button" disabled={lock} onClick={()=>{change({seoTitle:post.seo.title||post.title.slice(0,120),description:post.seo.description||defaultBlogDescription(post.body)});setKeywordText(suggestKeywords(post).join(', '));}}>Proposer depuis le billet</button>
 <label>Titre SEO <small>{data.seoTitle.length}/120</small><input maxLength={120} value={data.seoTitle} disabled={lock} onChange={e=>change({seoTitle:e.target.value})}/></label>
 <label>Meta-description <small>{data.description.length}/250</small><textarea maxLength={250} rows={3} value={data.description} disabled={lock} onChange={e=>change({description:e.target.value})}/></label>
 <label>Mots-clés / thèmes <textarea rows={2} maxLength={780} value={keywordText} placeholder="Écriture, Compostelle, rencontres…" disabled={lock} onChange={e=>{setKeywordText(e.target.value);setDirty(true);setNotice('');}}/></label><p className="asc-hint">Jusqu’à 12 thèmes séparés par des virgules. Ils décrivent le billet ; Google ne classe pas les pages sur une balise de mots-clés.</p>
 <label>Titre réseaux sociaux (facultatif)<input maxLength={120} value={data.socialTitle} placeholder={data.seoTitle||post.title} disabled={lock} onChange={e=>change({socialTitle:e.target.value})}/></label>
 <label>Description réseaux sociaux (facultatif)<textarea rows={2} maxLength={250} value={data.socialDescription} placeholder={data.description} disabled={lock} onChange={e=>change({socialDescription:e.target.value})}/></label>
 </div>
 <div className="asc-actions">
 <button className="amb-button" type="button" disabled={lock||!ready||!data.picture||!data.title.trim()||!data.alt.trim()} onClick={()=>void save()}>{busy?'Enregistrement…':'Enregistrer la carte et le référencement'}</button>
 <button className="amb-button amb-button-secondary" type="button" disabled={lock||!ready||!data.picture} onClick={download}>Télécharger la carte</button>
 {path&&<button className="amb-button amb-button-secondary" type="button" onClick={()=>void copy()}>Copier le lien public</button>}
 </div>
 {dirty&&<p className="asc-hint">Modifications de la carte non enregistrées.</p>}
 {seoStatus&&<p className="asc-status">{seoStatus} <a href="/sitemap-billets.xml" target="_blank" rel="noopener noreferrer">Voir le sitemap</a>. Google choisit sa prochaine exploration ; l’indexation n’est pas instantanée.</p>}
 {path&&<p className="asc-hint"><a href={path} target="_blank" rel="noopener noreferrer">Voir le billet publié</a> · <a href={'https://developers.facebook.com/tools/debug/?q='+encodeURIComponent(site+path)} target="_blank" rel="noopener noreferrer">Actualiser l’aperçu Facebook</a></p>}
 {notice&&<p className="asc-status" role="status">{notice}</p>}
 </>}{error&&<p role="alert" className="asc-error">{error}</p>}</section>;
}
