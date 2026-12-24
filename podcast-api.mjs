import {searchMetadata} from './search-entities.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import {inspectAudio,formats} from './podcast-audio.mjs';

export const SITE='https://tectonique-des-ames.com';
export const ADMIN='/api/admin/podcast';
export const MEDIA='/assets/podcast/episodes/';
const auth='https://ahmed-marie-double.meguiniahmed16.workers.dev/web-admin/auth/session';
const token=/^__Host-am_site_admin=[a-zA-Z0-9.\-]{1,200}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const ajax={'cache-control':'private, no-store','netlify-cdn-cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow',vary:'Cookie'};
const publicHead={'cache-control':'public, max-age=30','x-content-type-options':'nosniff'};
const stateKey='series-v1';
export const LIMIT=16*1024*1024;
export const PART=3*1024*1024;
const MAX_MANAGED=100;
const reply=(data,status=200)=>Response.json(data,{status,headers:ajax});
const fail=(error,status)=>reply({error},status);
const changed=()=>fail('Une modification a été enregistrée ailleurs. Tes champs restent affichés ; recharge avant de réessayer.',409);
const page='/podcast/';
const marker='<!-- podcast-managed-episodes -->';
const builtIn={title:'Les Marmousets',number:1,href:'/podcast/#les-marmousets'};
const builtIns=[builtIn,{title:"J’ai essayé de me fabriquer un double",number:2,href:"/blog/podcast/un-double-numerique/"}];
const partKey=(id,n)=>'part/'+id+'/'+n;
const uploadKey=id=>'upload/'+id;
const hash=b=>createHash('sha256').update(b).digest('hex');
const isID=(v)=>typeof v==='string'&&uuid.test(v);
const files=(entry)=>entry.audio?MEDIA+entry.audio.key+'.'+entry.audio.ext:'';
const previewPath=(entry)=>ADMIN+'/preview/'+entry.id;
const entryPath=(entry)=>page+'#episode-'+entry.id;
const isUTC=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&/Z$/.test(s);
const cleanText=(s,max,lines=false)=>{
 if(typeof s!=='string'||s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))return null;
 const v=s.replace(/\r\n?/g,'\n').trim();
 return lines?v:v.replace(/\s+/g,' ');
};
function empty(){return {revision:null,episodes:[]};}
function snapshotValue(snapshot){
 const data=snapshot?.data;
 if(data===undefined||data===null)return empty();
 if(!Array.isArray(data.episodes)||data.episodes.length>MAX_MANAGED||!isID(data.revision))throw Error('État du podcast invalide.');
 return data;
}
const countParts=size=>Math.ceil(size/PART);
const partSize=(size,n)=>Math.min(PART,size-PART*n);
const mediaUploadValid=v=>v&&Number.isInteger(v.size)&&v.size>=256&&v.size<=LIMIT&&Object.hasOwn(formats,v.ext)&&isID(v.id)&&isID(v.entry);
const contentType=r=>(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
async function readBounded(request,max){
 const stated=Number(request.headers.get('content-length')||0);
 if(stated>max)return null;
 const reader=request.body?.getReader();if(!reader)return null;
 let size=0;const chunks=[];
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null;}chunks.push(Buffer.from(value));}
  return Buffer.concat(chunks,size);
 }catch{return null;}
}
async function smallBody(request){
 if(contentType(request)!=='application/json')return null;
 const buf=await readBounded(request,19000);if(!buf)return null;
 try{const j=JSON.parse(buf.toString('utf8'));return j&&typeof j==='object'&&!Array.isArray(j)?j:null;}catch{return null;}
}
async function authorize(request,requestFetch){
 const cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>token.test(x));
 if(cookies.length!==1)return fail('Connexion administrateur requise.',401);
 try{
  const verified=await requestFetch(auth,{headers:{cookie:cookies[0],origin:SITE},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
  if(verified.status===401||verified.status===403)return fail('Reconnecte-toi à ton espace administrateur.',401);
  if(!verified.ok)return fail('La connexion administrateur ne répond pas.',503);
  if((await verified.json()).ok!==true)return fail('Connexion administrateur requise.',401);
  return null;
 }catch{return fail('La connexion administrateur ne répond pas.',503);}
}
function formatTime(seconds){const s=Math.floor(seconds);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const escapeXML=s=>escape(s).replace(/[\ufffe\uffff]/g,'');
const normTitle=s=>s.normalize('NFD').replace(/\p{M}+/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').toLocaleLowerCase('fr').trim();
function playable(state){
 return state.episodes.filter(e=>isID(e?.id)&&e.audio&&isID(e.audio.key)&&Object.hasOwn(formats,e.audio.ext)&&Number.isFinite(e.audio.seconds)&&Number.isInteger(e.audio.size)&&isUTC(e.publishedAt)&&Number.isInteger(e.number)&&typeof e.title==='string'&&typeof e.description==='string').sort((a,b)=>a.number-b.number);
}
function basicCard(e){
 const heading='podcast-episode-'+e.id, title=escape(e.title), ts=formatTime(e.audio.seconds);
 return '<section class="podcast-player" aria-labelledby="'+heading+'" data-podcast-player data-title="'+title+'" data-duration="'+e.audio.seconds+'">\n'
  +'<p class="podcast-kicker">Épisode '+e.number+'</p><h2 id="'+heading+'">'+title+'</h2>'
  +'<audio hidden preload="none" aria-labelledby="'+heading+'" src="'+files(e)+'"></audio><noscript><a href="'+files(e)+'" download>Télécharger l’épisode</a></noscript>'
  +'<div class="podcast-controls"><button class="podcast-play" type="button" aria-label="Écouter '+title+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.6v14.8L20 12z"/></svg><span>Écouter</span></button>'
  +'<div class="podcast-timeline"><input type="range" min="0" max="'+e.audio.seconds+'" step="0.1" value="0" aria-label="Position dans l’épisode" aria-valuetext="0:00 sur '+ts+'"><div class="podcast-times"><span data-current>0:00</span><span data-duration>'+ts+'</span></div></div></div><p class="podcast-error" role="status" hidden></p></section>';
}
export function htmlWithEpisodes(html, episodes){
 if(!html.includes(marker)||!episodes.length)return html;
 const flagship=html.match(/<section\b[^>]*\bdata-podcast-player\b[^>]*>[\s\S]*?<\/section>/i)?.[0];
 const cards=episodes.map(e=>{
  const ts=formatTime(e.audio.seconds),heading='podcast-episode-'+e.id,title=escape(e.title);
  const player=flagship?flagship.replaceAll('lecteur-titre',heading).replaceAll('/assets/podcast/les-marmousets.m4a',files(e))
   .replaceAll('Les Marmousets',()=>title).replaceAll('Épisode 1',()=>('Épisode '+e.number)).replaceAll('Chemin I · Épisode ','Épisode ')
   .replaceAll('235.31',()=>String(e.audio.seconds)).replaceAll('3:55',()=>ts):basicCard(e);
  const text=e.description.split(/\n\s*\n/).map(x=>'<p>'+escape(x.replace(/\n/g,' '))+'</p>').join('');
  return '<article class="podcast-paper podcast-episode" id="episode-'+e.id+'" aria-labelledby="'+heading+'">'+player+text+'</article>';
 }).join('\n');
 const planned=new Set(episodes.map(e=>normTitle(e.title)));
 return html.replace(marker,()=>'<section aria-labelledby="episodes-publies"><h2 id="episodes-publies" class="podcast-series-label">Les autres épisodes</h2>'+cards+'</section>')
  .replace(/<ul class="podcast-upcoming">([\s\S]*?)<\/ul>/,(tag,list)=>{
   const remaining=list.replace(/<li><strong>([^<]+)<\/strong>[\s\S]*?<\/li>/g,(item,name)=>planned.has(normTitle(name))?'':item);
   return remaining.trim()?'<ul class="podcast-upcoming">'+remaining+'</ul>':'<p>La suite du Chemin est en préparation.</p>';
  });
}
export function rssWithEpisodes(xml,episodes){
 if(!episodes.length)return xml;
 const list=episodes.slice().reverse().map(e=>{
  const file=SITE+files(e), mime=e.audio.ext==='m4a'?'audio/x-m4a':formats[e.audio.ext];
  return '<item><title>'+escapeXML(e.title)+'</title><link>'+SITE+entryPath(e)+'</link><guid isPermaLink="false">les-voix-du-chemin-'+e.id+'</guid>'
   +'<pubDate>'+new Date(e.publishedAt).toUTCString()+'</pubDate><description>'+escapeXML(e.description)+'</description>'
   +'<enclosure url="'+file+'" length="'+e.audio.size+'" type="'+mime+'"/><itunes:duration>'+Math.round(e.audio.seconds)+'</itunes:duration>'
   +'<itunes:episode>'+e.number+'</itunes:episode><itunes:episodeType>full</itunes:episodeType><itunes:explicit>'+(e.explicit?'true':'false')+'</itunes:explicit></item>\n';
 }).join('');
 const index=xml.indexOf('<item>');return index<0?xml:xml.slice(0,index)+list+xml.slice(index);
}
function parseRange(input,size){
 if(!input)return null;
 const m=/^bytes=(\d*)-(\d*)$/i.exec(input.trim());if(!m||!m[1]&&!m[2])return false;
 if(!m[1]){
  const n=Number(m[2]);return Number.isSafeInteger(n)&&n>0?[Math.max(0,size-n),size-1]:false;
 }
 const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),size-1):size-1;
 return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start<=end&&start<size?[start,end]:false;
}
function mediaReply(request,db,file,isPrivate){
 const mode=isPrivate?ajax:{'cache-control':'public, max-age=86400, immutable','x-content-type-options':'nosniff'};
 const etag='"'+file.sha+'"';
 const headers={...mode,'accept-ranges':'bytes','content-type':formats[file.ext],etag};
 const cas=request.headers.get('if-range');
 const range=parseRange(cas&&cas!==etag?'':request.headers.get('range'),file.size);
 if(range===false)return new Response(null,{status:416,headers:{...headers,'content-range':'bytes */'+file.size}});
 if(range===null&&!isPrivate&&request.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers});
 const [start,end]=range??[0,file.size-1], length=end-start+1;
 headers['content-length']=String(length);
 if(range)headers['content-range']='bytes '+start+'-'+end+'/'+file.size;
 if(request.method==='HEAD')return new Response(null,{status:range?206:200,headers});
 let p=start;
 const stream=new ReadableStream({
  async pull(controller){
   if(p>end){controller.close();return;}
   const n=Math.floor(p/PART), bytes=await db.get(partKey(file.key,n),{type:'arrayBuffer'});
   if(!bytes||bytes.byteLength!==partSize(file.size,n)){controller.error(Error('Audio incomplet.'));return;}
   const offset=p-n*PART, remaining=Math.min(end-p+1,bytes.byteLength-offset);
   controller.enqueue(new Uint8Array(bytes,offset,remaining));p+=remaining;
   if(p>end)controller.close();
  }
 });
 return new Response(stream,{status:range?206:200,headers});
}

export function podcastHandler(templates,{requestFetch=fetch,store=()=>getStore({name:'podcast-episodes-v1',consistency:'strong'}),now=Date.now}={}){
 async function publishState(db,snap,state,episodes){
  const revision=randomUUID(),updated={...state,revision,episodes};
  const guard=snap?{onlyIfMatch:snap.etag}:{onlyIfNew:true};
  const write=await db.setJSON(stateKey,updated,guard);return write.modified?updated:null;
 }
 return async request=>{
  const u=new URL(request.url),m=request.method,p=u.pathname;
  if(u.origin!==SITE)return new Response('Origine non permise.',{status:403});
  const read=m==='GET'||m==='HEAD';
  if(read&&[page,'/podcast',page+'rss.xml'].includes(p)){
   const feed=p.endsWith('.xml');let episodes=[];
   try{episodes=playable(snapshotValue(await store().getWithMetadata(stateKey,{type:'json'})));}catch{/* Le premier épisode demeure disponible en cas d’incident de stockage. */}
   const rss=rssWithEpisodes(templates.rss,episodes);
   const result=feed?rss:searchMetadata(htmlWithEpisodes(templates.page,episodes),'podcast/index.html',rss);
   return new Response(m==='HEAD'?null:result,{headers:{...publicHead,'content-type':feed?'application/rss+xml; charset=utf-8':'text/html; charset=utf-8'}});
  }
  if(read&&p.startsWith(MEDIA)){
   const match=/^([a-f0-9-]{36})\.(mp3|m4a)$/.exec(p.slice(MEDIA.length));
   if(!match||!isID(match[1]))return new Response(null,{status:404});
   try{
    const db=store(),state=snapshotValue(await db.getWithMetadata(stateKey,{type:'json'})), entry=playable(state).find(e=>e.audio.key===match[1]&&e.audio.ext===match[2]);
    return entry?mediaReply(request,db,entry.audio,false):new Response(null,{status:404,headers:{'cache-control':'no-store'}});
   }catch{return new Response(null,{status:503,headers:{'cache-control':'no-store'}});}
  }
  if(p!==ADMIN&&!p.startsWith(ADMIN+'/'))return new Response(null,{status:404});
  if(!['GET','HEAD','POST','PUT'].includes(m))return fail('Méthode interdite.',405);
  if(!read&&request.headers.get('origin')!==SITE)return fail('Origine invalide.',403);
  const denied=await authorize(request,requestFetch);if(denied)return denied;
  try{
   const db=store(),snap=await db.getWithMetadata(stateKey,{type:'json'}),state=snapshotValue(snap);
   if(m==='GET'&&p===ADMIN)return reply({...state,builtIn,builtIns,limit:LIMIT,part:PART});
   if(read&&p.startsWith(ADMIN+'/preview/')){
    const id=p.slice((ADMIN+'/preview/').length);
    const e=isID(id)?state.episodes.find(x=>x.id===id):null;
    return e?.audio?mediaReply(request,db,e.audio,true):fail('Aucun audio disponible pour cet épisode.',404);
   }
   if(m==='PUT'){
    const a=/^\/api\/admin\/podcast\/upload\/([a-f0-9-]{36})\/(\d{1,2})$/.exec(p);
    if(!a||!isID(a[1]))return fail('Transfert introuvable.',404);
    const upload=await db.get(uploadKey(a[1]),{type:'json'}),n=Number(a[2]);
    if(!mediaUploadValid(upload)||n>=countParts(upload.size)||!state.episodes.some(e=>e.id===upload.entry&&!e.publishedAt))return fail('Transfert introuvable ou épisode déjà publié.',404);
    if(contentType(request)!=='application/octet-stream')return fail('Type de fichier invalide.',415);
    const byteCount=partSize(upload.size,n),buf=await readBounded(request,byteCount);
    if(!buf||buf.length!==byteCount)return fail('Une partie du fichier est incomplète.',400);
    const digest=hash(buf),key=partKey(upload.id,n),write=await db.set(key,buf,{metadata:{size:buf.length,sha:digest},onlyIfNew:true});
    if(!write.modified){
     const old=await db.getMetadata(key);
     if(old?.metadata?.sha!==digest||old.metadata.size!==buf.length)return fail('Cette partie est différente. Relance le transfert.',409);
    }
    return reply({part:n,bytes:buf.length});
   }
   if(m!=='POST'||p!==ADMIN)return fail('Action introuvable.',404);
   const payload=await smallBody(request);if(!payload)return fail('Données invalides.',400);
   const {action,id}=payload, e=isID(id)?state.episodes.find(x=>x.id===id):undefined;
   if(payload.revision!==state.revision)return changed();
   const replace=(data)=>state.episodes.map(x=>x.id===data.id?data:x);
   const respond=(updated)=>updated?reply({...updated,builtIn,builtIns,limit:LIMIT,part:PART}):changed();
   if(action==='save'){
    const title=cleanText(payload.title,160),description=cleanText(payload.description,4000,true);
    if(!title||description===null||typeof payload.explicit!=='boolean')return fail('Renseigne un titre et une description valides.',400);
    if(id!==null&&!e)return fail('Épisode introuvable.',404);
    const t=normTitle(title);
    if(!t||builtIns.some(x=>t===normTitle(x.title))||state.episodes.some(x=>x.id!==id&&normTitle(x.title)===t))return fail('Un épisode porte déjà ce titre, ou le titre est vide.',409);
    if(!e&&state.episodes.length>=MAX_MANAGED)return fail('La série contient déjà le nombre maximal d’épisodes.',409);
    const next={...(e??{id:randomUUID(),number:null,audio:null,publishedAt:null}),title,description,explicit:payload.explicit,updatedAt:new Date(now()).toISOString()};
    const result=await publishState(db,snap,state,e?replace(next):[...state.episodes,next]);
    return result?reply({...result,builtIn,builtIns,limit:LIMIT,part:PART,id:next.id}):changed();
   }
   if(!e)return fail('Épisode introuvable.',404);
   if(action==='start'){
    if(e.publishedAt)return fail('L’audio d’un épisode publié est conservé tel quel.',409);
    const ext=payload.ext,size=payload.size;
    if(typeof ext!=='string'||!Object.hasOwn(formats,ext)||!Number.isInteger(size)||size<256||size>LIMIT)return fail('Choisis un fichier MP3 ou M4A de 16 Mo maximum.',400);
    const upload={id:randomUUID(),entry:e.id,ext,size,revision:state.revision};
    const result=await db.setJSON(uploadKey(upload.id),upload,{onlyIfNew:true});
    if(!result.modified)return fail('Le transfert n’a pas pu commencer. Réessaie.',503);
    return reply({upload:upload.id,part:PART});
   }
   if(action==='finish'){
    if(e.publishedAt)return fail('L’audio d’un épisode publié est conservé tel quel.',409);
    const up=isID(payload.upload)?await db.get(uploadKey(payload.upload),{type:'json'}):null;
    if(!mediaUploadValid(up)||up.entry!==e.id||up.revision!==state.revision)return fail('Ce transfert a expiré ou le brouillon a changé. Relance-le.',409);
    const buffers=await Promise.all(Array.from({length:countParts(up.size)},(_,n)=>db.get(partKey(up.id,n),{type:'arrayBuffer'})));
    if(buffers.some((value,n)=>!value||value.byteLength!==partSize(up.size,n)))return fail('Le transfert est incomplet. Renvoie le fichier.',409);
    const bytes=Buffer.concat(buffers.map(x=>Buffer.from(x)),up.size), values=inspectAudio(bytes,up.ext);
    if(!values)return fail('Fichier audio invalide. Exporte la piste seule en MP3 ou en M4A standard.',415);
    const audio={key:up.id,ext:up.ext,size:up.size,seconds:values.seconds,sha:hash(bytes)};
    return respond(await publishState(db,snap,state,replace({...e,audio,updatedAt:new Date(now()).toISOString()})));
   }
   if(action==='publish'){
    if(e.publishedAt)return fail('Cet épisode est déjà publié.',409);
    if(!e.audio||!e.description)return fail('Ajoute un audio et une description avant de publier.',400);
    const number=1+Math.max(...builtIns.map(x=>x.number),...state.episodes.map(x=>x.number||0));
    const time=new Date(now()).toISOString();
    return respond(await publishState(db,snap,state,replace({...e,number,publishedAt:time,updatedAt:time})));
   }
   return fail('Action inconnue.',400);
  }catch{return fail('Le service podcast ne répond pas. Aucun changement n’a été confirmé.',503);}
 };
}
