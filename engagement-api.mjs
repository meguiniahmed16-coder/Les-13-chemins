import {getStore} from '@netlify/blobs';
import {rows} from './engagement-catalog.mjs';
import {blogArticlePath} from './double-backend/blog-seo.js';
const origin='https://tectonique-des-ames.com';
const worker='https://ahmed-marie-double.meguiniahmed16.workers.dev';
const publicPath='/api/audience-content',adminPath='/api/admin/audience-content';
const idRule=/^[A-Za-z0-9][A-Za-z0-9_-]{0,100}$/;
const token=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const headers={'cache-control':'private, no-store','cdn-cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status)=>reply({error:message},status);
export const dayInParis=(time)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time));
function datesOf(days,time){
 const base=Date.parse(dayInParis(time)+'T12:00:00Z');
 return Array.from({length:days},(_,n)=>new Date(base-n*86400000).toISOString().slice(0,10));
}
async function smallBody(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const read=request.body?.getReader();
 if(!read)return null;
 let size=0;const chunks=[];
 for(;;){
   const {done,value}=await read.read();if(done)break;
   size+=value.byteLength;if(size>420){await read.cancel();return null;}
   chunks.push(Buffer.from(value));
 }
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return null;}
}
export function createEngagementHandler({requestFetch=fetch,store=()=>getStore({name:'mesure-contenus-v1',consistency:'strong'}),now=Date.now}={}){
 const cache={};
 function upstream(url,options={}){
   return requestFetch(url,{signal:AbortSignal.timeout(6000),redirect:'error',cache:'no-store',...options});
 }
 async function catalogue(which){
  if(cache[which]&&now()<cache[which].expires)return cache[which].promise;
  const isPost=which==='post';
  const address=isPost?worker+'/blog':origin+'/api/films';
  const promise=(async()=>{
   const r=await upstream(address,isPost?{method:'POST',headers:{'content-type':'application/json'},body:'{}'}:{});
   if(!r.ok)throw Error('catalogue');
   const d=(await r.json())[isPost?'posts':'films'];
   if(!Array.isArray(d))throw Error('catalogue');
   return Object.fromEntries(d.flatMap(x=>{
    const id=isPost?x?.id:x?.slug;
    if(typeof id!=='string'||!idRule.test(id)||typeof x?.title!=='string'||!x.title.trim())return [];
    if(isPost&&((x.status&&x.status!=='published')||!Number.isFinite(Date.parse(x.published_at))||Date.parse(x.published_at)>now()))return [];
    return [[id,{title:x.title.trim().slice(0,180),href:isPost?blogArticlePath(x):'/films/?film='+encodeURIComponent(id)}]];
   }));
  })().catch(e=>{delete cache[which];throw e;});
  cache[which]={expires:now()+120000,promise};
  return promise;
 }
 const dynamicKind=kind=>kind==='post_view'?'post':['film_view','video_open'].includes(kind)?'film':'';
 async function accepted(kind,id){
   if(Object.hasOwn(rows[kind],id))return true;
   const source=dynamicKind(kind);
   return Boolean(source&&Object.hasOwn(await catalogue(source),id));
 }
 async function increment(kind,id){
   const key='jour/'+dayInParis(now()),db=store(),idKey=kind+'/'+id;
   for(let tries=0;tries<6;tries++){
    const snapshot=await db.getWithMetadata(key,{type:'json'});
    const values={...snapshot?.data?.values};
    values[idKey]=(values[idKey]||0)+1;
    const written=await db.setJSON(key,{values},snapshot?{onlyIfMatch:snapshot.etag}:{onlyIfNew:true});
    if(written.modified)return true;
    await new Promise(resolve=>setTimeout(resolve,12+Math.random()*40));
   }
   return false;
 }
 return async request=>{
  const u=new URL(request.url);
  if(u.origin!==origin||![publicPath,adminPath].includes(u.pathname))return error('Accès interdit.',403);
  const admin=u.pathname===adminPath;
  if(request.method!==(admin?'GET':'POST'))return error('Méthode interdite.',405);
  try{
   if(!admin){
    if(request.headers.get('origin')!==origin||(request.headers.get('sec-fetch-site')||'same-origin')!=='same-origin')return error('Origine invalide.',403);
    const input=await smallBody(request);
    if(!input||typeof input.kind!=='string'||typeof input.id!=='string'||!Object.hasOwn(rows,input.kind)||!idRule.test(input.id)||Object.keys(input).some(k=>k!=='kind'&&k!=='id'))return error('Mesure inconnue.',400);
    if(!await accepted(input.kind,input.id))return error('Contenu inconnu.',404);
    return await increment(input.kind,input.id)?new Response(null,{status:204,headers}):error('Mesure momentanément indisponible.',503);
   }
   const cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>token.test(x));
   if(cookies.length!==1)return error('Connexion administrateur requise.',401);
   const auth=await upstream(worker+'/web-admin/auth/session',{headers:{cookie:cookies[0],origin}});
   if(auth.status===401||auth.status===403)return error('Connexion administrateur requise.',401);
   if(!auth.ok)return error('Session administrateur momentanément indisponible.',503);
   if((await auth.json()).ok!==true)return error('Connexion administrateur requise.',401);
   const days=u.searchParams.get('jours')==='7'?7:30,keys=datesOf(days,now()),db=store();
   const [post,film,...counts]=await Promise.all([
    catalogue('post').catch(()=>null),catalogue('film').catch(()=>null),...keys.map(key=>db.get('jour/'+key,{type:'json'}))
   ]);
   const totals={};
   for(const day of counts)for(const [key,value] of Object.entries(day?.values||{}))if(Number.isSafeInteger(value)&&value>=0)totals[key]=(totals[key]||0)+value;
   const sections=Object.fromEntries(Object.entries(rows).map(([kind,staticMap])=>{
    const current={...(dynamicKind(kind)==='post'?post:dynamicKind(kind)==='film'?film:null),...staticMap};
    const list=Object.entries(current).map(([id,item])=>({id,...item,views:totals[kind+'/'+id]||0}));
    // If a former item is no longer public, don't expose old titles or URLs.
    return [kind,list.sort((a,b)=>b.views-a.views||a.title.localeCompare(b.title,'fr'))];
   }));
   return reply({days,from:keys.at(-1),to:keys[0],hasEvents:Object.values(totals).some(Boolean),sections,unavailable:[...(!post?['billets']:[]),...(!film?['films ajoutés']:[])]});
  }catch{return error('La mesure des contenus est momentanément indisponible.',503);}
 };
}
export default createEngagementHandler();
