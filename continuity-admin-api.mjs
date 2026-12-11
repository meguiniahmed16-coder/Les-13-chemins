import {randomUUID} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import atlas from './atlas-repertoire.json' with {type:'json'};
import stories from './atlas-continuites.json' with {type:'json'};

const origin='https://tectonique-des-ames.com';
const urlPath='/api/admin/ateliers-continuite';
const auth='https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session';
const token=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const pathId=/^[1-9]\d{0,5}$/;
const headers={'cache-control':'private, no-store','cdn-cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow',vary:'Cookie'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status)=>reply({error:message},status);
const people=new Map(atlas.people.map(person=>[String(person.id),person]));
export const continuityIndex=[...people.values()].map(({id,name,role})=>({id:String(id),name,role}));
export function referenceFor(id){
 const p=people.get(id);
 if(!p||!Object.hasOwn(stories,id))return null;
 return {name:p.name,role:p.role,story:stories[id].join('\n\n'),notes:''};
}
export function normalizeDraft(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const fields={name:180,role:500,story:28000,notes:10000};
 if(Object.keys(value).some(k=>!Object.hasOwn(fields,k)))return null;
 const r={};
 for(const [k,max] of Object.entries(fields)){
  const s=value[k];
  if(typeof s!=='string'||s.length>max||s.includes('\0'))return null;
  r[k]=s.replace(/\r\n?/g,'\n').trim();
 }
 return r.name&&r.story?r:null;
}
async function smallBody(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const read=request.body?.getReader();
 if(!read)return null;
 const chunks=[];let bytes=0;
 for(;;){
   const {done,value}=await read.read();if(done)break;
   bytes+=value.byteLength;if(bytes>155000){await read.cancel();return null;}
   chunks.push(Buffer.from(value));
 }
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return null;}
}
export function createContinuityHandler({requestFetch=fetch,store=()=>getStore({name:'ateliers-continuite-v1',consistency:'strong'}),now=Date.now}={}){
 return async request=>{
  const u=new URL(request.url);
  if(u.origin!==origin||u.pathname!==urlPath)return error('Accès interdit.',403);
  if(!['GET','POST'].includes(request.method))return error('Méthode interdite.',405);
  if(request.method==='POST'&&request.headers.get('origin')!==origin)return error('Origine invalide.',403);
  const cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>token.test(x));
  if(cookies.length!==1)return error('Connexion administrateur requise.',401);
  try{
   const authorized=await requestFetch(auth,{headers:{cookie:cookies[0],origin},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(authorized.status===401||authorized.status===403)return error('Reconnecte-toi à ton espace administrateur.',401);
   if(!authorized.ok)return error('La session administrateur ne répond pas.',503);
   if((await authorized.json()).ok!==true)return error('Connexion administrateur requise.',401);
   const id=u.searchParams.get('id');
   if(request.method==='GET'&&id===null)return reply({people:continuityIndex});
   const reference=pathId.test(id||'')?referenceFor(id):null;
   if(!reference)return error('Personnage introuvable.',404);
   const db=store(),key='personnage/'+id,snapshot=await db.getWithMetadata(key,{type:'json'});
   const previous=snapshot?.data;
   if(request.method==='GET')return reply({id,reference,draft:previous?.draft||reference,revision:previous?.revision??null,savedAt:previous?.savedAt??null});
   const data=await smallBody(request),draft=normalizeDraft(data?.draft);
   if(!draft)return error('Renseigne au moins le nom et le texte de continuité.',400);
   if(data.revision!==(previous?.revision??null))return error('Cette fiche a été modifiée ailleurs. Tes changements restent affichés ; copie-les avant de recharger.',409);
   const revision=randomUUID(),savedAt=new Date(now()).toISOString();
   const saved=await db.setJSON(key,{draft,revision,savedAt},snapshot?{onlyIfMatch:snapshot.etag}:{onlyIfNew:true});
   if(!saved.modified)return error('Un autre enregistrement vient d’arriver. Tes changements restent affichés ; copie-les avant de recharger.',409);
   return reply({id,draft,revision,savedAt});
  }catch{return error('L’atelier ne répond pas. Aucun enregistrement n’a été confirmé.',503);}
 };
}
export default createContinuityHandler();
