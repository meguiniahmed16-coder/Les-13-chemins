import {randomUUID} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import {films} from './films-data.mjs';
import {blogArticlePath,defaultBlogDescription} from './double-backend/blog-seo.js';
import {normalizeCover,parseStored} from './blog-content.js';
import {isWeeklyPublication,MAX_EDITORIAL_ITEMS} from './double-admin-src/journal-selection.mjs';

const site='https://tectonique-des-ames.com';
const worker='https://ahmed-marie-double.meguiniahmed16.workers.dev';
const endpoint='/api/admin/journal-edition';
const authUrl=worker+'/web-admin/auth/session';
const token=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const asset=/^\/media\/([a-f0-9-]{36})\.(webp|jpe?g|png)$/i;
const headers={'cache-control':'private, no-store','cdn-cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow',vary:'Cookie'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status)=>reply({error:message},status);
const plain=(s,max)=>typeof s==='string'?s.trim().slice(0,max):'';
const key=/^(post|film|piece|photo):[a-zA-Z0-9_-]{1,105}$/;
const dateOnly=(s)=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const staticPoster=/^\/assets\/films\/[\w.-]+\.(?:webp|jpe?g|png)$/i;
const ts=x=>Number.isFinite(Date.parse(x))?Date.parse(x):0;
export const defaults={subject:'Le Journal des chemins',intro:'Quelques nouvelles du carnet, des films et de l’atelier.',welcome:'Bienvenue dans le Journal des chemins. Tu y retrouveras les derniers billets, des films et des nouvelles de mon atelier. Merci de faire un bout de chemin avec moi.',ids:null,interval:'manual',date:'',time:'09:00'};
export function cleanEdition(data){
 if(!data||typeof data.subject!=='string'||!data.subject.trim()||data.subject.length>140||typeof data.intro!=='string'||data.intro.length>1200||typeof data.welcome!=='string'||data.welcome.length>1400)return null;
 if(!['manual','7','14','28'].includes(data.interval)||typeof data.date!=='string'||(data.date!==''&&!dateOnly(data.date))||typeof data.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time))return null;
 if(data.ids!==null&&(!Array.isArray(data.ids)||data.ids.length>MAX_EDITORIAL_ITEMS||data.ids.some(id=>typeof id!=='string'||!key.test(id))||new Set(data.ids).size!==data.ids.length))return null;
 const excluded=data.excludedWeeklyIds??[];
 if(!Array.isArray(excluded)||excluded.length>MAX_EDITORIAL_ITEMS||new Set(excluded).size!==excluded.length||excluded.some(id=>typeof id!=='string'||!key.test(id)||!id.startsWith('post:')))return null;
 const edits={};
 if(data.edits!==undefined){
  if(!data.edits||typeof data.edits!=='object'||Array.isArray(data.edits)||Object.keys(data.edits).length>MAX_EDITORIAL_ITEMS)return null;
  for(const [id,edit] of Object.entries(data.edits)){
   if(!data.ids?.includes(id)||!edit||typeof edit!=='object'||Array.isArray(edit)||Object.keys(edit).some(k=>!['title','text','photo'].includes(k)))return null;
   const cleaned={};
   if(Object.hasOwn(edit,'title')){if(typeof edit.title!=='string'||!edit.title.trim()||edit.title.length>180)return null;cleaned.title=plain(edit.title,180);}
   if(Object.hasOwn(edit,'text')){if(typeof edit.text!=='string'||edit.text.length>1200)return null;cleaned.text=plain(edit.text,1200);}
   if(Object.hasOwn(edit,'photo')){if(edit.photo!==null&&(typeof edit.photo!=='string'||!key.test(edit.photo)||!edit.photo.startsWith('photo:')))return null;cleaned.photo=edit.photo;}
   if(Object.keys(cleaned).length)edits[id]=cleaned;
  }
 }
 return {...(Object.keys(edits).length?{edits}:{}),...(excluded.length?{excludedWeeklyIds:excluded}:{}),subject:plain(data.subject,140),intro:plain(data.intro,1200),welcome:plain(data.welcome,1400),ids:data.ids,interval:data.interval,date:data.date,time:data.time};
}
export function buildJournalSources(posts,dynamic,pieces,now=Date.now(),pins=[]){
 const pinned=new Set(pins);
 const photoId=id=>'photo:'+id.replace(':','-');
 const keeps=(id)=>pinned.has(id)||pinned.has(photoId(id));
 const articles=(Array.isArray(posts)?posts:[]).filter(p=>(!p.status||p.status==='published')&&ts(p.published_at)>0&&ts(p.published_at)<=now&&/^[\w-]{1,100}$/.test(p.id)&&plain(p.title,180))
 .sort((a,b)=>ts(b.published_at)-ts(a.published_at)).filter((p,i)=>i<9||isWeeklyPublication(p.published_at,now)||keeps('post:'+p.id)).map(p=>{
   const cover=normalizeCover(parseStored(p.cover_json)), photo=asset.exec(cover?.src||'');
   const image=photo&&uuid.test(photo[1])?worker+photo[0]:'';
   return {id:'post:'+p.id,kind:'Billet',weekly:isWeeklyPublication(p.published_at,now),title:plain(p.title,180),link:site+blogArticlePath(p),text:plain(defaultBlogDescription(plain(p.body,4000)),230),image,preview:image?endpoint+'?image='+encodeURIComponent(photo[0].slice(7)):'',alt:plain(cover?.alt,180),caption:plain(cover?.caption,230)};
 });
 const originals=films.map(f=>({...f,poster:'/assets/films/'+(f.poster||f.slug)+'.webp'}));
 const filmRows=new Map(originals.map(f=>[f.slug,f]));
 for(const f of Array.isArray(dynamic)?dynamic:[]){
  if(!/^[a-z0-9-]{1,90}$/.test(f.slug)||!plain(f.title,180)||!ts(f.date)||ts(f.date)>now)continue;
  const old=filmRows.get(f.slug);
  filmRows.set(f.slug,{...old,...f,poster:staticPoster.test(f.poster||'')?f.poster:old?.poster});
 }
 const movies=[...filmRows.values()].filter(f=>!ts(f.date||f.siteDate)||ts(f.date||f.siteDate)<=now).sort((a,b)=>ts(b.date||b.siteDate)-ts(a.date||a.siteDate)).filter((f,i)=>i<8||keeps('film:'+f.slug)).map(f=>{
  const image=staticPoster.test(f.poster||'')?site+f.poster:'';
  return {id:'film:'+f.slug,kind:'Film',title:plain(f.title,180),link:site+(originals.some(o=>o.slug===f.slug)?'/films/'+f.slug+'/':'/films/?film='+encodeURIComponent(f.slug)),text:plain(f.blurb,230),image,preview:image,alt:plain(f.alt,180)};
 });
 const creations=(Array.isArray(pieces)?pieces:[]).filter(p=>p.state==='published'&&typeof p.id==='string'&&/^[\w-]{1,80}$/.test(p.id)&&plain(p.title,180)&&p.variants?.some?.(v=>Number(v.stock)>0)).filter((p,i)=>i<8||keeps('piece:'+p.id)).map(p=>{
  const photo=p.photos?.[0],src=photo?.src||'';
  const image=asset.test(src)?site+'/api/creations'+src:/^\/assets\/atelier\/[\w.-]+\.(?:webp|jpe?g|png)$/i.test(src)?site+src:'';
  return {id:'piece:'+p.id,kind:'Création',title:plain(p.title,180),link:site+'/l-odeur-du-bois.html?vue=piece&piece='+encodeURIComponent(p.id),text:defaultBlogDescription(plain(p.description||p.category,4000),230),image,preview:image,alt:plain(photo?.caption||p.title,180)};
 });
 const images=[...articles,...creations,...movies].filter(p=>p.image).map(p=>({...p,id:photoId(p.id),kind:'Image',title:p.alt||p.title,text:p.caption||''})).filter((p,i)=>i<18||pinned.has(p.id));
 return [...articles,...movies,...creations,...images];
}
async function smallBody(request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return null;
 const chunks=[],read=request.body?.getReader();
 if(!read)return null;
 let size=0;
 for(;;){
   const {done,value}=await read.read();if(done)break;
   size+=value.byteLength;if(size>1500000){await read.cancel();return null;}
   chunks.push(Buffer.from(value));
 }
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return null;}
}
export function createEditionHandler({requestFetch=fetch,store=()=>getStore({name:'journal-edition-v1',consistency:'strong'}),now=Date.now}={}){
 async function upstream(url,options={}){
   return requestFetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(7000),...options});
 }
 return async request=>{
  const url=new URL(request.url);
  if(url.origin!==site||url.pathname!==endpoint)return error('Accès interdit.',403);
  if(!['GET','POST'].includes(request.method))return error('Méthode interdite.',405);
  if(request.method==='POST'&&request.headers.get('origin')!==site)return error('Origine invalide.',403);
  const cookies=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>token.test(s));
  if(cookies.length!==1)return error('Connexion administrateur requise.',401);
  try{
   const auth=await upstream(authUrl,{headers:{cookie:cookies[0],origin:site}});
   if(auth.status===401||auth.status===403)return error('Reconnecte-toi à ton espace administrateur.',401);
   if(!auth.ok)return error('Session administrateur momentanément impossible à vérifier.',503);
   if((await auth.json()).ok!==true)return error('Connexion administrateur requise.',401);
   if(request.method==='GET'&&url.searchParams.has('image')){
    const filename=url.searchParams.get('image'),match=asset.exec('/media/'+filename);
    if(!match||!uuid.test(match[1]))return error('Image introuvable.',404);
    const photo=await upstream(worker+'/media/'+filename);
    const type=photo.headers.get('content-type');
    if(!photo.ok||!/^image\/(?:webp|jpeg|png)$/.test(type||''))return error('Image introuvable.',404);
    return new Response(photo.body,{headers:{...headers,'content-type':type}});
   }
   const db=store(),snapshot=await db.getWithMetadata('next',{type:'json'});
   const previous=snapshot?.data;
   if(request.method==='POST'){
    const body=await smallBody(request),draft=cleanEdition(body?.draft);
    if(!draft)return error('Vérifie le titre, le contenu et la date du brouillon.',400);
    if(body.revision!==(previous?.revision??null))return error('Le brouillon a changé dans un autre onglet. Recharge la page avant de remplacer cette version.',409);
    const revision=randomUUID(),savedAt=new Date(now()).toISOString();
    const updated=await db.setJSON('next',{draft,revision,savedAt},snapshot?{onlyIfMatch:snapshot.etag}:{onlyIfNew:true});
    if(!updated.modified)return error('Le brouillon vient de changer. Recharge la page.',409);
    return reply({draft,revision,savedAt});
   }
   const addresses=[worker+'/blog',site+'/api/films',site+'/api/creations/catalog'];
   const fetched=await Promise.allSettled(addresses.map(async (address,i)=>{
    const found=await upstream(address,i===0?{method:'POST',headers:{'content-type':'application/json'},body:'{}'}:{});
    if(!found.ok)throw Error('Source indisponible');
    const data=(await found.json())?.[['posts','films','pieces'][i]];
    if(!Array.isArray(data))throw Error('Source absente');
    return data;
   }));
   const pins=[...(previous?.draft?.ids||[]),...Object.values(previous?.draft?.edits||{}).flatMap(edit=>edit.photo||[])];
   return reply({draft:previous?.draft||defaults,revision:previous?.revision??null,savedAt:previous?.savedAt??null,
    candidates:buildJournalSources(...fetched.map(f=>f.status==='fulfilled'?f.value:[]),now(),pins),
    unavailable:fetched.flatMap((f,i)=>f.status==='rejected'?[['billets','films récents','créations'][i]]:[])});
  }catch{return error('La préparation du Journal est momentanément indisponible.',503);}
 };
}
export default createEditionHandler();
export const config={path:endpoint};
