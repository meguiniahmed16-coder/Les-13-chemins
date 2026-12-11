import {randomUUID} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import {blogArticlePath,defaultBlogDescription,readBlogSEO} from './double-backend/blog-seo.js';

const site='https://tectonique-des-ames.com';
const worker='https://ahmed-marie-double.meguiniahmed16.workers.dev';
const publicPath='/api/billets-en-vitrine',adminPath='/api/admin/billets-en-vitrine';
const stateKey='placements-v1',maxRows=8;
const token=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const postId=/^[a-zA-Z0-9_-]{1,100}$/;
const cacheHeaders={'cache-control':'private, no-store','netlify-cdn-cache-control':'no-store','x-content-type-options':'nosniff'};
const reply=(data,status=200)=>Response.json(data,{status,headers:cacheHeaders});
const fail=(error,status)=>reply({error},status);
const safeTarget=value=>typeof value==='string'&&value.length<=210;
function ids(values){
 if(!Array.isArray(values)||values.length>maxRows||values.some(id=>typeof id!=='string'||!postId.test(id))||new Set(values).size!==values.length)return null;
 return values;
}
async function smallJSON(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return null;
 const n=Number(request.headers.get('content-length')||0);if(n>8000)return null;
 const reader=request.body?.getReader();if(!reader)return null;
 const decoder=new TextDecoder('utf-8',{fatal:true});let length=0,raw='';
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>8000){await reader.cancel();return null;}raw+=decoder.decode(value,{stream:true});}
  return JSON.parse(raw+decoder.decode());
 }catch{return null;}
}
async function publishedIndex(requestFetch,now){
 const response=await requestFetch(worker+'/blog',{method:'POST',headers:{'content-type':'application/json'},body:'{}',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
 if(!response.ok)throw Error('Blog unavailable');
 const data=await response.json();if(!Array.isArray(data.posts))throw Error('Blog unavailable');
 const at=+now();
 return new Map(data.posts.filter(p=>p&&postId.test(p.id)&&typeof p.id==='string'&&
  (p.status===undefined||p.status==='published')&&Number.isFinite(Date.parse(p.published_at))&&Date.parse(p.published_at)<=at&&typeof p.title==='string'&&p.title.trim())
  .map(post=>[post.id,post]));
}
function card(post){
 const seo=readBlogSEO(post.content_json);
 return {id:post.id,title:post.title.trim().slice(0,160),href:blogArticlePath(post,seo),
  excerpt:(seo.description||defaultBlogDescription(post.body,145)).slice(0,155)};
}
export function createPlacementHandler({catalog=[],store=()=>getStore({name:'tda-blog-placements-v1',consistency:'strong'}),requestFetch=(...args)=>fetch(...args),now=()=>new Date()}={}){
 const byKey=new Map(catalog.map(t=>[t.key,t]));
 const group=page=>catalog.filter(t=>t.page===page);
 const idList=(record,target)=>ids(record?.rows)||ids(target.defaults)||[];
 return async request=>{
  const u=new URL(request.url),admin=u.pathname===adminPath;
  if(u.origin!==site||(!admin&&u.pathname!==publicPath))return fail('Adresse indisponible.',404);
  if(!['GET',...(admin?['PUT']:[])].includes(request.method))return fail('Méthode refusée.',405);
  if(request.method!=='GET'&&request.headers.get('origin')!==site)return fail('Origine refusée.',403);
  try{
   if(admin){
    const cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>token.test(x));
    if(cookies.length!==1)return fail('Connexion administrateur requise.',401);
    const auth=await requestFetch(worker+'/web-admin/auth/session',{headers:{cookie:cookies[0],origin:site},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(auth.status===401||auth.status===403)return fail('Connexion administrateur requise.',401);
    if(!auth.ok)return fail('Vérification de la session indisponible.',503);
    if((await auth.json()).ok!==true)return fail('Connexion administrateur requise.',401);
   }
   const page=u.searchParams.get('page'),targets=admin?catalog:group(page);
   if(!admin&&!targets.length)return fail('Page indisponible.',404);
   const db=store(),snapshot=await db.getWithMetadata(stateKey,{type:'json'});
   const previous=snapshot?.data??{},saved=previous.targets??{};
   if(request.method==='GET'){
    if(admin)return reply({targets:targets.map(t=>({key:t.key,page:t.page,label:t.label,slot:t.slot,slotLabel:t.slotLabel,rows:idList(saved[t.key],t)})),revision:previous.revision??null,maxRows});
    const selected=targets.filter(t=>Object.hasOwn(saved,t.key));
    if(!selected.length)return reply({slots:[]});
    const index=selected.some(t=>idList(saved[t.key],t).length)?await publishedIndex(requestFetch,now):new Map();
    return reply({slots:selected.map(t=>({slot:t.slot,cards:idList(saved[t.key],t).map(id=>index.get(id)).filter(Boolean).map(card)}))});
   }
   const p=await smallJSON(request),target=p&&safeTarget(p.key)?byKey.get(p.key):null;
   const next=ids(p?.rows);
   if(!target||!next)return fail('Emplacement ou liste de billets invalide.',400);
   if(p.revision!==(previous.revision??null))return fail('Les emplacements ont changé. Recharge avant de modifier.',409);
   const current=idList(saved[target.key],target);
   const newRows=next.filter(id=>!current.includes(id));
   if(newRows.length){
    const adjacent=group(target.page).filter(t=>t.key!==target.key);
    if(newRows.some(id=>adjacent.some(t=>idList(saved[t.key],t).includes(id))))return fail('Ce billet figure déjà à un autre endroit de cette page.',409);
    const live=await publishedIndex(requestFetch,now);
    if(newRows.some(id=>!live.has(id)))return fail('Seuls les billets déjà publiés peuvent être ajoutés au site.',422);
   }
   const revision=randomUUID();
   const updatedTargets={...saved,[target.key]:{rows:next}};
   const updated=await db.setJSON(stateKey,{targets:updatedTargets,revision},snapshot?{onlyIfMatch:snapshot.etag}:{onlyIfNew:true});
   if(!updated.modified)return fail('Les emplacements ont changé. Recharge avant de modifier.',409);
   return reply({rows:next,revision});
  }catch{return fail('Les emplacements sont momentanément indisponibles.',503);}
 };
}
