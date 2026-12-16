import {createHash,randomUUID} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import {catalogFor,cleanCatalog,validCategories} from './film-catalog.mjs';
import {uploadFilm,readFilm,mediaReady} from './film-uploads.mjs';
import {getFilmSource,managedFilmSource} from './assets/films/platforms.mjs';
import {canonicalPublishAt} from './assets/films/film-dates.mjs';
import {backupFingerprint,generateXML,readXML,LIMIT_XML,LIMIT_CONTENT} from './backup-xml.mjs';
const editablePaths = null;

const site='https://tectonique-des-ames.com';
const authUrl='https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session';
const headers={'cache-control':'private, no-store','netlify-cdn-cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff',vary:'Cookie'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status)=>reply({error:message},status);
const rootBackup='/api/admin/sauvegardes';
const publicExport='/api/sauvegardes/publiques';
const publicCadence='/api/sauvegardes/rythme';
const routes=new Set(['/api/admin/films/upload','/api/admin/films/media','/api/film-media','/api/films','/api/admin/films','/api/admin/films/resolve','/api/pages','/api/admin/pages',rootBackup,rootBackup+'/xml',rootBackup+'/inspect',rootBackup+'/restore',rootBackup+'/avant-restauration',publicExport,publicCadence]);
const editorialState='editorial-state-v2', scheduleKey='backup-settings-v1';
const cadences=new Set(['daily','weekly','monthly']);
const xmlHeaders={...headers,'content-type':'application/xml; charset=utf-8','x-robots-tag':'noindex, nofollow'};
const properPath=(value,paths)=>{const page=pageIdentity(value);return page&&(!paths||paths.has(page))?page:null;};
const counts=s=>({films:s.films.length,pages:s.pages.length});
const fallbackPaths=['/','/ahmed-marie.html','/videos/','/presentation.html'];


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
async function readText(request,limit){
 const given=Number(request.headers.get('content-length')||0);
 if(given>limit)return null;
 const decode=new TextDecoder('utf-8',{fatal:true});
 const reader=request.body?.getReader();
 if(!reader)return null;
 try{let size=0,text='';for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;
  if(size>limit){await reader.cancel();return null;}text+=decode.decode(value,{stream:true});
 }return text+decode.decode();}catch{return null;}
}
async function smallJson(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return null;
 const raw=await readText(request,320000);
 try{return raw===null?null:JSON.parse(raw);}catch{return null;}
}
function trim(s, max){return typeof s==='string'&&s.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s)?s.trim():null;}
function cleanFilms(rows){
 if(!Array.isArray(rows)||rows.length>100)return null;
 const slugs=new Set(),urls=new Set(),films=[];
 for(const a of rows){
  if(!a||typeof a.slug!=='string'||a.slug.length>100||!slugRule.test(a.slug)||slugs.has(a.slug)||typeof a.cat!=='string'||a.cat.length>50)return null;
  const title=trim(a.title,150),blurb=trim(a.blurb??'',260),text=trim(a.text??'',2000),source=managedFilmSource(a);
  if(!title||blurb===null||text===null||!source)return null;
  const {url,network,id}=source;const key=network+':'+id;
  if(urls.has(key))return null;
  if(a.seconds!=null&&(!Number.isInteger(a.seconds)||a.seconds<0||a.seconds>86400))return null;
  if(a.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||!Number.isFinite(Date.parse(a.date))||new Date(a.date+'T00:00:00Z').toISOString().slice(0,10)!==a.date))return null;
  slugs.add(a.slug);urls.add(key);
  films.push({slug:a.slug,title,cat:a.cat,url,blurb,text,...source.hosted&&{width:a.width,height:a.height},...a.seconds&&{seconds:a.seconds},...a.date&&{date:a.date}});
 }
 return films;
}
function cleanScheduledFilms(rows){
 if(!Array.isArray(rows)||rows.length>100)return null;
 const slugs=new Set(), scheduled=[];
 for(const a of rows){
  const film=cleanFilms([a?.film])?.[0],publishAt=canonicalPublishAt(a?.publishAt);
  if(!film||!publishAt||slugs.has(film.slug))return null;
  slugs.add(film.slug);scheduled.push({film,publishAt});
 }
 return scheduled.sort((a,b)=>a.publishAt.localeCompare(b.publishAt)||a.film.slug.localeCompare(b.film.slug));
}
function placeFilm(films,film){
 return films.some(f=>f.slug===film.slug)?films.map(f=>f.slug===film.slug?film:f):[film,...films];
}
function releaseFilms(state,clock){
 let films=state?.films??[];
 const scheduledFilms=[], released=[];
 for(const x of (state?.scheduledFilms??[])){
  if(Date.parse(x.publishAt)<=+clock){films=placeFilm(films,x.film);released.push(x.film.slug);}
  else scheduledFilms.push(x);
 }
 return {films,scheduledFilms,released};
}
function validPlan(films,scheduled){
 for(const x of scheduled){
  films=placeFilm(films,x.film);
  if(!cleanFilms(films))return false;
 }
 return true;
}
function layoutOf(state,films){
 return state?.catalog?{catalog:catalogFor({films,catalog:state.catalog})}:{};
}
const publicFilmRevision=(films,layout)=>films.length||layout.catalog?createHash('sha256').update(JSON.stringify({films,...layout})).digest('base64url'):null;
const editingFilmRevision=(state,projection)=>{
 const base=state?.filmsRevision??null;
 return projection.released.length?(base??'ancien')+':'+createHash('sha256').update(JSON.stringify(projection.released)).digest('base64url'):base;
};
function pageIdentity(path){
 if(typeof path!=='string'||path.length>180||!/^\/(?:[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?(?:\/|$))*$/.test(path)||path.includes('//'))return null;
 if(/^\/(?:api|admin[^/]*|membres|atelier-prive|\.netlify|editeurs|connexion)(?:\/|\.|$)/i.test(path))return null;
 return path==='/index.html'?'/':/^\/films(?:\/index\.html|\/)?$/i.test(path)?'/videos/':path;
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

function cleanSnapshot(raw,paths){
 if(!raw||!Array.isArray(raw.pages)||raw.pages.length>150)return null;
 const films=cleanFilms(raw.films);if(!films)return null;
 const catalog=Object.hasOwn(raw,'catalog')?cleanCatalog(raw.catalog,films):catalogFor({films});
 if(!catalog||!validCategories(films,catalog))return null;
 const pages=[],seen=new Set();
 for(const input of raw.pages){
  const page=properPath(input?.path,paths),fields=cleanFields(input?.fields);
  if(!page||!fields||seen.has(page))return null;
  seen.add(page);
  if(fields.length)pages.push({path:page,fields});
 }
 return {films,...raw.catalog&&{catalog},pages:pages.sort((a,b)=>a.path.localeCompare(b.path))};
}
async function captureLegacy(db,paths,extraPage=null){
 const names=[...new Set([...(paths||fallbackPaths),...extraPage?[extraPage]:[]])];
 const films=await db.getWithMetadata('films-v1',{type:'json'});
 const pages=[];
 for(let i=0;i<names.length;i+=16){
  const group=names.slice(i,i+16);
  const items=await Promise.all(group.map(path=>db.getWithMetadata(keyForPage(path),{type:'json'})));
  items.forEach((v,j)=>{if(Array.isArray(v?.data?.fields))pages.push({path:group[j],fields:v.data.fields,revision:v.data.revision??null});});
 }
 return {films:films?.data?.films??[],filmsRevision:films?.data?.revision??null,pages};
}
const cas=current=>current?{onlyIfMatch:current.etag}:{onlyIfNew:true};
const stateVersion=(value)=>value?.etag??'legacy';
const makeXML=(snapshot,now)=>{
 const xml=generateXML(snapshot,now());
 const name='tectonique-des-ames-'+now().toISOString().slice(0,10)+'.xml';
 return new Response(xml,{headers:{...xmlHeaders,'content-disposition':'attachment; filename="'+name+'"'}});
};
async function schedule(db){
 const r=await db.getWithMetadata(scheduleKey,{type:'json'});
 return {record:r,cadence:cadences.has(r?.data?.cadence)?r.data.cadence:'weekly'};
}
export function createContentHandler({store=()=>getStore({name:'tda-site-content-v1',consistency:'strong'}),requestFetch=(...args)=>fetch(...args),now=()=>new Date(),paths=editablePaths}={}){
 return async function(request){
  const u=new URL(request.url);
  const admin=u.pathname.startsWith('/api/admin/');
  const films=u.pathname.endsWith('/films');
  const pages=u.pathname.endsWith('/pages');
  const resolve=u.pathname==='/api/admin/films/resolve';
  if(u.origin!==site||!routes.has(u.pathname))return error('Adresse indisponible.',404);
  const inspect=u.pathname===rootBackup+'/inspect', restore=u.pathname===rootBackup+'/restore';
  const managesSchedule=u.pathname===rootBackup, backupRoute=u.pathname.startsWith(rootBackup)||u.pathname===publicExport||u.pathname===publicCadence;
  const upload=u.pathname==='/api/admin/films/upload';
  const media=u.pathname==='/api/film-media'||u.pathname==='/api/admin/films/media';
  const methods=upload?['POST','PUT','DELETE']:media?['GET','HEAD']:(inspect||restore)?['POST']:(admin&&!resolve&&(films||pages||managesSchedule))?['GET','PUT']:['GET'];
  if(!methods.includes(request.method))return error('Méthode refusée.',405);
  if(request.method!=='GET'&&request.method!=='HEAD'&&request.headers.get('origin')!==site)return error('Origine refusée.',403);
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
   const db=store();
   if(upload){
    const body=request.method==='POST'&&!u.searchParams.has('id')?await smallJson(request):null;
    return await uploadFilm(request,db,body);
   }
   if(media){
    const published=admin?null:releaseFilms((await db.getWithMetadata(editorialState,{type:'json'}))?.data,now()).films;
    return await readFilm(request,db,published);
   }
   if(u.pathname===rootBackup+'/avant-restauration'){
    const id=u.searchParams.get('id')||'';
    if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))return error('Copie introuvable.',404);
    const record=await db.getWithMetadata('backup-undo/'+id,{type:'json'});
    const snapshot=cleanSnapshot(record?.data?.snapshot,paths);
    if(!snapshot)return error('Copie introuvable.',404);
    return makeXML(snapshot,()=>new Date(record.data.createdAt));
   }
   if(u.pathname===publicCadence)return reply({cadence:(await schedule(db)).cadence});
   const page=pages?properPath(u.searchParams.get('page'),paths):null;
   if(pages&&!page)return error('Page introuvable.',404);
   const active=await db.getWithMetadata(editorialState,{type:'json'});
   if(backupRoute){
    const inactive=active?.data??await captureLegacy(db,paths);
    const filmProjection=releaseFilms(inactive,now());
    const snapshot=cleanSnapshot({...inactive,films:filmProjection.films},paths);
    if(!snapshot)return error('Les contenus n’ont pas pu être réunis sans erreur.',503);
    if(u.pathname===publicExport||u.pathname===rootBackup+'/xml')return makeXML(snapshot,now);
    if(managesSchedule){
     const settings=await schedule(db);
     if(request.method==='GET')return reply({cadence:settings.cadence,counts:counts(snapshot)});
     const body=await smallJson(request);
     if(!cadences.has(body?.cadence))return error('Choisis tous les jours, toutes les semaines ou tous les mois.',400);
     const save=await db.setJSON(scheduleKey,{cadence:body.cadence,updatedAt:now().toISOString()},cas(settings.record));
     if(!save.modified)return error('La fréquence vient de changer. Recharge la page.',409);
     return reply({cadence:body.cadence,counts:counts(snapshot)});
    }
    if(!/^(?:text|application)\/xml(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return error('Choisis un fichier XML de sauvegarde.',415);
    const source=await readText(request,LIMIT_XML), parsed=readXML(source);
    if(!parsed)return error('Ce fichier XML n’est pas une sauvegarde reconnue du site.',400);
    const replacement=cleanSnapshot(parsed.snapshot,paths);
    if(!replacement)return error('La sauvegarde contient des textes ou des vidéos incompatibles.',400);
    if(!await mediaReady(db,replacement.films))return error('Une vidéo de cette sauvegarde est absente du stockage.',400);
    const known=generateXML(snapshot,new Date('2000-01-01T00:00:00.000Z'));
    const fingerprint=backupFingerprint(source+'\n'+stateVersion(active)+'\n'+backupFingerprint(known));
    if(inspect)return reply({counts:counts(replacement),current:counts(snapshot),createdAt:parsed.createdAt,fingerprint});
    if(request.headers.get('x-backup-confirm')!=='RESTAURER')return error('Confirme explicitement la restauration.',400);
    if(request.headers.get('x-backup-fingerprint')!==fingerprint)return error('Le fichier ou le site a changé. Vérifie à nouveau la sauvegarde.',409);
    if(!validCategories(filmProjection.scheduledFilms.map(x=>x.film),catalogFor(replacement))||
       !validPlan(replacement.films,filmProjection.scheduledFilms))return error('Cette sauvegarde entre en conflit avec un film programmé. Vérifie la programmation avant de restaurer.',409);
    const recoveryId=randomUUID();
    const recovery=await db.setJSON('backup-undo/'+recoveryId,{snapshot,createdAt:now().toISOString()},{onlyIfNew:true});
    if(!recovery.modified)return error('La copie avant restauration a échoué. Rien n’a été modifié.',503);
    const next={...replacement,scheduledFilms:filmProjection.scheduledFilms,filmsRevision:randomUUID(),pages:replacement.pages.map(x=>({...x,revision:randomUUID()}))};
    const updated=await db.setJSON(editorialState,next,cas(active));
    if(!updated.modified)return error('Le site vient de changer. Rien n’a été remplacé.',409);
    return reply({counts:counts(replacement),recoveryId});
   }
   const dataKey=films?'films':'fields';
   if(request.method==='GET'){
    if(films){
     const legacy=active?null:await db.getWithMetadata('films-v1',{type:'json'});
     const state=active?.data??{films:legacy?.data?.films??[],filmsRevision:legacy?.data?.revision??null};
     const projection=releaseFilms(state,now());
     const layout=layoutOf(state,projection.films);
     return admin?reply({films:projection.films,...layout,scheduledFilms:projection.scheduledFilms,revision:editingFilmRevision(state,projection)}):reply({films:projection.films,...layout,revision:publicFilmRevision(projection.films,layout)});
    }
    if(active){
     const record=active.data;
     const one=record?.pages?.find(p=>p.path===page);
     return reply({fields:one?.fields??[],revision:one?.revision??null});
    }
    const current=await db.getWithMetadata(films?'films-v1':keyForPage(page),{type:'json'});
    return reply({[dataKey]:current?.data?.[dataKey]??[],revision:current?.data?.revision??null});
   }
   const body=await smallJson(request);
   if(!body||typeof body!=='object')return error('Données invalides.',400);
   const content=films?cleanFilms(body.films):cleanFields(body.fields);
   if(!content)return error(films?'Vérifie les titres, les liens ou les doublons.':'Champs de page invalides.',400);
   const next=structuredClone(active?.data??await captureLegacy(db,paths,page));
   const clock=now();
   const projection=films?releaseFilms(next,clock):null;
   const previous=films?editingFilmRevision(next,projection):next.pages.find(p=>p.path===page)?.revision;
   if(body.revision!==(previous??null))return error('Cette version a changé. Recharge avant de publier.',409);
   const revision=randomUUID();
   if(films){
    const pending=Object.hasOwn(body,'scheduledFilms')?cleanScheduledFilms(body.scheduledFilms):projection.scheduledFilms;
    if(!pending||pending.some(x=>Date.parse(x.publishAt)<=+clock))return error('Vérifie la date et l’heure de mise en ligne. Elles doivent être dans le futur.',400);
    const editLayout=Object.hasOwn(body,'catalog');
    const catalog=editLayout?cleanCatalog(body.catalog,content):catalogFor({films:content,catalog:next.catalog});
    if(!catalog)return error('Vérifie l’ordre des films et les noms de catégories. Chaque nom doit être unique.',400);
    if(!validCategories([...content,...pending.map(x=>x.film)],catalog))return error('Choisis une catégorie existante pour chaque film, y compris les films programmés.',400);
    if(editLayout||next.catalog)next.catalog=catalog;
    if(!validPlan(content,pending))return error('Un lien figure déjà dans une fiche publiée ou programmée.',400);
    const previousFilms=[...projection.films,...projection.scheduledFilms.map(x=>x.film)];
    if(!await mediaReady(db,[...content,...pending.map(x=>x.film)],previousFilms))return error('La vidéo n’est pas prête. Termine le transfert avant de publier.',400);
    next.films=content;next.scheduledFilms=pending;next.filmsRevision=revision;
   }
   else{
    next.pages=next.pages.filter(p=>p.path!==page);
    next.pages.push({path:page,fields:content,revision});
   }
   if(next.pages.length>150||Buffer.byteLength(JSON.stringify(next))>LIMIT_CONTENT)return error('L’espace éditorial a atteint sa limite de sauvegarde.',413);
   const result=await db.setJSON(editorialState,next,cas(active));
   if(!result.modified)return error('Cette version a changé. Recharge avant de publier.',409);
   return reply({[dataKey]:content,revision,...films&&{scheduledFilms:next.scheduledFilms,...layoutOf(next,content)}});
  }catch{return error('Service indisponible. Réessaie dans quelques instants.',503);}
 };
}
export default createContentHandler();
export const config={path:['/api/admin/films/upload','/api/admin/films/media','/api/film-media','/api/films','/api/admin/films','/api/admin/films/resolve','/api/pages','/api/admin/pages','/api/admin/sauvegardes','/api/admin/sauvegardes/xml','/api/admin/sauvegardes/inspect','/api/admin/sauvegardes/restore','/api/admin/sauvegardes/avant-restauration','/api/sauvegardes/publiques','/api/sauvegardes/rythme']};
