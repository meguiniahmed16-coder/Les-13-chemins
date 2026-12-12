import {getStore} from '@netlify/blobs';

const origin='https://tectonique-des-ames.com';
const authURL='https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session';
const publicPath='/api/mars-wiki';
const moderationPath='/api/admin/mars-wiki';
const cookiePattern=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const topics=new Set(['Trajectoires et escales','Secours et refuges','Robots et ateliers','Vie à bord','Autre proposition']);
const empty={pending:[],published:[]};
const storageKey='contributions';
const maxBytes=12000;
function reply(data,status=200,cache='private, no-store'){
 return Response.json(data,{status,headers:{'cache-control':cache,'x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer'}});
}
const failure=(error,status)=>reply({error},status);
const publicItems=({published})=>published.map(({id,title,body,pseudonym,topic,reference,publishedAt})=>({id,title,body,pseudonym,topic,reference,publishedAt}));
async function parseBody(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=request.body?.getReader();
 if(!reader)return null;
 let size=0;const chunks=[];
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;if(size>maxBytes){await reader.cancel();return null;}
   chunks.push(Buffer.from(value));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
 }catch{return null;}
}
function pick(value,max,min=0){
 if(typeof value!=='string')return null;
 const t=value.trim().normalize('NFC');
 return t.length>=min&&t.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u.test(t)?t:null;
}
function proposal(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['id','title','body','pseudonym','topic','reference','website','consent'].includes(k)))return null;
 if(!uuid.test(input.id)||!topics.has(input.topic)||input.consent!==true||input.website!=='')return null;
 const title=pick(input.title,120,5),body=pick(input.body,2400,30),pseudonym=pick(input.pseudonym,50),reference=pick(input.reference,350);
 if(!title||!body||pseudonym===null||reference===null)return null;
 return {id:input.id,title,body,pseudonym:pseudonym||'Anonyme',topic:input.topic,reference};
}
function verifiedBody(request){
 return request.headers.get('origin')===origin&&(!request.headers.has('sec-fetch-site')||request.headers.get('sec-fetch-site')==='same-origin');
}
export function createMarsWikiHandler({openStore=()=>getStore({name:'tda-mars-wiki-v1',consistency:'strong'}),requestFetch=fetch,now=()=>new Date()}={}){
 async function author(request){
  const found=(request.headers.get('cookie')||'').split(';').map(c=>c.trim()).filter(c=>cookiePattern.test(c));
  if(found.length!==1)return false;
  const response=await requestFetch(authURL,{headers:{cookie:found[0],origin},signal:AbortSignal.timeout(6000),redirect:'error',cache:'no-store'});
  if(response.status===401||response.status===403)return false;
  if(!response.ok)throw Error('Authentication unavailable');
  return (await response.json()).ok===true;
 }
 return async request=>{
  const u=new URL(request.url),admin=u.pathname===moderationPath;
  if(u.origin!==origin||(!admin&&u.pathname!==publicPath))return failure('Accès interdit.',403);
  if(!['GET','POST'].includes(request.method))return failure('Méthode interdite.',405);
  if(request.method==='POST'&&!verifiedBody(request))return failure('Origine non autorisée.',403);
  try{
   if(admin&&!await author(request))return failure('Connecte-toi à l’administration du site.',401);
   if(request.method==='GET'){
    const state=await openStore().get(storageKey,{type:'json'})||empty;
    return admin?reply(state):reply({published:publicItems(state)},200,'public, max-age=0, s-maxage=30');
   }
   const input=await parseBody(request);
   const item=admin?null:proposal(input);
   if(admin?!input||!uuid.test(input.id)||!['publish','reject','withdraw'].includes(input.decision)||Object.keys(input).length!==2:!item)return failure('Vérifie les champs du formulaire.',400);
   const db=openStore();
   for(let tries=0;tries<6;tries++){
    const snapshot=await db.getWithMetadata(storageKey,{type:'json'});
    const {pending,published}=snapshot?.data||empty;
    let next;
    if(!admin){
     if(pending.some(x=>x.id===item.id)||published.some(x=>x.id===item.id))return reply({accepted:true},202);
     if(pending.length>=80)return failure('La file de relecture est pleine. Réessaie plus tard.',503);
     next={pending:[...pending,{...item,submittedAt:now().toISOString()}],published};
    }else if(input.decision==='withdraw'){
     if(!published.some(x=>x.id===input.id))return failure('Contribution introuvable.',404);
     next={pending,published:published.filter(x=>x.id!==input.id)};
    }else{
     const target=pending.find(x=>x.id===input.id);
     if(!target)return failure('Cette contribution a déjà été traitée.',409);
     if(input.decision==='publish'&&published.length>=120)return failure('Le dossier a atteint sa limite de contributions publiées.',409);
     next={pending:pending.filter(x=>x.id!==input.id),published:input.decision==='publish'?[{...target,publishedAt:now().toISOString()},...published]:published};
    }
    const saved=await db.setJSON(storageKey,next,snapshot?{onlyIfMatch:snapshot.etag}:{onlyIfNew:true});
    if(saved.modified)return admin?reply(next):reply({accepted:true},202);
   }
   return failure('Le dossier est occupé. Réessaie dans un instant.',503);
  }catch{return failure('Le wiki est momentanément indisponible.',503);}
 };
}
export default createMarsWikiHandler();
