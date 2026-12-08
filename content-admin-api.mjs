import {createHash,randomUUID} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import {getFilmSource} from './assets/films/platforms.mjs';

const site='https://tectonique-des-ames.com';
const authUrl='https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session';
const headers={'cache-control':'private, no-store','netlify-cdn-cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff',vary:'Cookie'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status)=>reply({error:message},status);
const routes=new Set(['/api/films','/api/admin/films','/api/admin/films/resolve','/api/pages','/api/admin/pages']);
const categories=new Set(['route','wood','write','play']);
const token=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const slugRule=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const shortTT=new Set(['vm.tiktok.com','vt.tiktok.com']);
function safeUrl(s){
 if(typeof s!=='string'||s.length>1500) return null;
 try{const u=new URL(s.trim());return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}
}
export function normalizeFilmUrl(input){return getFilmSource(input)?.url||'';}
function shortFilm(input){
 const u=safeUrl(input);
 return u&&shortTT.has(u.hostname)&&/^\/[A-Za-z0-9]{4,24}\/?$/.test(u.pathname)?'https://'+u.hostname+u.pathname:'';
}
async function smallJson(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return null;
 const decode=new TextDecoder('utf-8',{fatal:true});
 const reader=request.body?.getReader();
 if(!reader)return null;
 try{let size=0,text='';for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;
  if(size>320000){await reader.cancel();return null;}text+=decode.decode(value,{stream:true});
 }return JSON.parse(text+decode.decode());}catch{return null;}
}
function trim(s, max){return typeof s==='string'&&s.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s)?s.trim():null;}
function cleanFilms(rows){
 if(!Array.isArray(rows)||rows.length>100)return null;
 const slugs=new Set(),urls=new Set(),films=[];
 for(const a of rows){
  if(!a||typeof a.slug!=='string'||a.slug.length>100||!slugRule.test(a.slug)||slugs.has(a.slug)||!categories.has(a.cat))return null;
  const title=trim(a.title,150),blurb=trim(a.blurb??'',260),text=trim(a.text??'',2000),source=getFilmSource(a.url);
  if(!title||blurb===null||text===null||!source)return null;
  const {url,network,id}=source;const key=network+':'+id;
  if(urls.has(key))return null;
  if(a.seconds!=null&&(!Number.isInteger(a.seconds)||a.seconds<0||a.seconds>86400))return null;
  if(a.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||!Number.isFinite(Date.parse(a.date))||new Date(a.date+'T00:00:00Z').toISOString().slice(0,10)!==a.date))return null;
  slugs.add(a.slug);urls.add(key);
  films.push({slug:a.slug,title,cat:a.cat,url,blurb,text,...a.seconds&&{seconds:a.seconds},...a.date&&{date:a.date}});
 }
 return films;
}
function pageIdentity(path){
 if(typeof path!=='string'||path.length>180||!/^\/(?:[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?(?:\/|$))*$/.test(path)||path.includes('//'))return null;
 if(/^\/(?:api|admin[^/]*|membres|atelier-prive|\.netlify|editeurs|connexion)(?:\/|\.|$)/i.test(path))return null;
 return path==='/index.html'?'/':path;
}
function cleanFields(fields){
 if(!Array.isArray(fields)||fields.length>100)return null;
 const ids=new Set(),clean=[];
 for(const f of fields){
  const id=f?.id, value=trim(f?.value,3500);
  if(typeof id!=='string'||!/^[a-z0-9][a-z0-9:_-]{0,80}$/i.test(id)||ids.has(id)||value===null)return null;
  ids.add(id);clean.push({id,value});
 }
 return clean;
}
function keyForPage(path){return 'page/'+createHash('sha256').update(path).digest('hex');}

export function createContentHandler({store=()=>getStore({name:'tda-site-content-v1',consistency:'strong'}),requestFetch=(...args)=>fetch(...args)}={}){
 return async function(request){
  const u=new URL(request.url);
  const admin=u.pathname.startsWith('/api/admin/');
  const films=u.pathname.endsWith('/films');
  const pages=u.pathname.endsWith('/pages');
  const resolve=u.pathname==='/api/admin/films/resolve';
  if(u.origin!==site||!routes.has(u.pathname))return error('Adresse indisponible.',404);
  if(request.method!=='GET'&&(!admin||resolve||request.method!=='PUT'))return error('Méthode refusée.',405);
  if(request.method==='PUT'&&request.headers.get('origin')!==site)return error('Origine refusée.',403);
  try{
   if(admin){
    const cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>token.test(x));
    if(cookies.length!==1)return error('Connexion administrateur requise.',401);
    const auth=await requestFetch(authUrl,{headers:{cookie:cookies[0],origin:site},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(auth.status===401||auth.status===403)return error('Connexion administrateur requise.',401);
    if(!auth.ok)return error('Vérification de la session indisponible.',503);
    if((await auth.json()).ok!==true)return error('Connexion administrateur requise.',401);
   }
   if(resolve){
    const raw=u.searchParams.get('url');
    const canonical=normalizeFilmUrl(raw);
    if(canonical)return reply({url:canonical});
    let next=shortFilm(raw);
    if(!next)return error('Colle l’adresse d’une vidéo TikTok, Instagram ou YouTube.',400);
    for(let i=0;i<3;i++){
     const result=await requestFetch(next,{redirect:'manual',signal:AbortSignal.timeout(4200),headers:{accept:'text/html'}});
     const location=result.headers.get('location');
     await result.body?.cancel();
     if(![301,302,303,307,308].includes(result.status)||!location)break;
     const dest=new URL(location,next).href;
     const expanded=normalizeFilmUrl(dest);
     if(expanded?.startsWith('https://www.tiktok.com/'))return reply({url:expanded});
     next=shortFilm(dest);
     if(!next)break;
    }
    return error('Ouvre le lien TikTok, puis copie l’adresse complète de la vidéo.',422);
   }
   const page=pages?pageIdentity(u.searchParams.get('page')):null;
   if(pages&&!page)return error('Page introuvable.',404);
   const key=films?'films-v1':keyForPage(page);
   const dataKey=films?'films':'fields';
   const db=store(), current=await db.getWithMetadata(key,{type:'json'});
   const previous=current?.data?.revision??null;
   if(request.method==='GET')return reply({[dataKey]:current?.data?.[dataKey]??[],revision:previous});
   const body=await smallJson(request);
   if(!body||typeof body!=='object')return error('Données invalides.',400);
   const content=films?cleanFilms(body.films):cleanFields(body.fields);
   if(!content)return error(films?'Vérifie les titres, les liens ou les doublons.':'Champs de page invalides.',400);
   if(body.revision!==previous)return error('Cette version a changé. Recharge avant de publier.',409);
   const record={[dataKey]:content,revision:randomUUID()};
   const result=await db.setJSON(key,record,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
   if(!result.modified)return error('Cette version a changé. Recharge avant de publier.',409);
   return reply(record);
  }catch{return error('Service indisponible. Réessaie dans quelques instants.',503);}
 };
}
export default createContentHandler();
export const config={path:['/api/films','/api/admin/films','/api/admin/films/resolve','/api/pages','/api/admin/pages']};
