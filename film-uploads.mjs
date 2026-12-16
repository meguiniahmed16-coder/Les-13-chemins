import {createHash,randomUUID} from 'node:crypto';
import {filmMediaId,filmMediaURL,maxFilmBytes,validDimensions,managedFilmSource} from './assets/films/platforms.mjs';

// Each transfer belongs to the existing, authenticated editorial service.
// Only the film manifest is published. Parts are immutable and can be retried.
export const PART=3*1024*1024;
const COVER=1024*1024;
const key=id=>'film-uploads/'+id;
const prefix=id=>'film-parts/'+id+'/';
const partKey=(id,n)=>prefix(id)+n;
const sizeAt=(file,n)=>Math.min(PART,file.size-n*PART);
const count=file=>Math.ceil(file.size/PART);
const getFile=async(db,id)=>filmMediaId(id)?db.getWithMetadata(key(id),{type:'json'}):null;
const privateHeaders={'cache-control':'private, no-store','netlify-cdn-cache-control':'no-store','x-content-type-options':'nosniff'};
const reply=(object,status=200)=>Response.json(object,{status,headers:privateHeaders});
const fail=(error,status=400)=>reply({error},status);
const notFound=()=>fail('Média introuvable.',404);

async function bytes(request,limit){
 if(!request.body||Number(request.headers.get('content-length'))>limit)return null;
 const reader=request.body.getReader(), chunks=[];
 let size=0;
 for(;;){
  const {done,value}=await reader.read();
  if(done)break;
  size+=value.byteLength;
  if(size>limit){await reader.cancel();return null;}
  chunks.push(value);
 }
 return Buffer.concat(chunks,size);
}
function headerMatches(b,type){
 if(type==='video/mp4')return b.toString('ascii',4,8)==='ftyp';
 if(type==='video/webm')return b.length>4&&b.readUInt32BE(0)===0x1a45dfa3&&b.subarray(0,128).includes('webm');
 return false;
}
export async function uploadFilm(request,db,body){
 const query=new URL(request.url).searchParams;
 const id=query.get('id');
 if(request.method==='POST'&&!query.has('id')){
  if(!body||!validDimensions(body)||!Number.isSafeInteger(body.seconds)||body.seconds<1||body.seconds>86400||
     !Number.isSafeInteger(body.size)||body.size<32||body.size>maxFilmBytes||
     !['video/mp4','video/webm'].includes(body.type))return fail('Vérifie le format et la taille de la vidéo (MP4 ou WebM, 512 Mio maximum).');
  const {width,height,seconds,size,type}=body;
  const upload=randomUUID();
  const saved=await db.setJSON(key(upload),{width,height,seconds,size,type,ready:false},{onlyIfNew:true});
  if(!saved.modified)return fail('Réessaie le transfert.',409);
  return reply({id:upload,partSize:PART},201);
 }
 const record=await getFile(db,id);
 if(!record||record.data.cancelled)return notFound();
 const file=record.data;
 if(request.method==='DELETE'){
  if(file.ready)return fail('Le fichier est déjà enregistré.',409);
  const closed=await db.setJSON(key(id),{cancelled:true},{onlyIfMatch:record.etag});
  if(!closed.modified)return fail('Le transfert a changé.',409);
  const {blobs}=await db.list({prefix:prefix(id)});
  for(let i=0;i<blobs.length;i+=8)await Promise.all(blobs.slice(i,i+8).map(x=>db.delete(x.key)));
  await db.delete(key(id));
  return reply({cancelled:true});
 }
 if(request.method==='PUT'){
  if(file.ready)return fail('Le transfert est déjà terminé.',409);
  const part=query.get('part'),poster=part==='poster';
  if(!poster&&(!/^(0|[1-9]\d{0,2})$/.test(part)||Number(part)>=count(file)))return fail('Numéro de partie inconnu.');
  const size=poster?COVER:sizeAt(file,Number(part));
  const chunk=await bytes(request,size);
  if(!chunk||(!poster&&chunk.length!==size))return fail('Partie incomplète ou trop grande.',413);
  if(poster){
   if(chunk.length<4||chunk[0]!==255||chunk[1]!==216||chunk[2]!==255||chunk.at(-2)!==255||chunk.at(-1)!==217)return fail('Affiche JPEG invalide.');
  }else if(part==='0'&&!headerMatches(chunk,file.type))return fail('Le fichier ne correspond pas au format annoncé.');
  const digest=createHash('sha256').update(chunk).digest('hex');
  const address=partKey(id,part);
  const saved=await db.set(address,chunk,{metadata:{digest},onlyIfNew:true});
  if(!saved.modified&&(await db.getMetadata(address))?.metadata?.digest!==digest)return fail('Le contenu de la partie a changé.',409);
  return reply({ok:true});
 }
 if(!file.ready){
  const {blobs}=await db.list({prefix:prefix(id)});
  const keys=new Set(blobs.map(b=>b.key));
  if(!keys.has(partKey(id,'poster'))||Array.from({length:count(file)},(_,i)=>partKey(id,i)).some(k=>!keys.has(k)))return fail('Le transfert est incomplet. Réessaie.',409);
  const saved=await db.setJSON(key(id),{...file,ready:true},{onlyIfMatch:record.etag});
  if(!saved.modified)return fail('Le transfert a changé. Réessaie.',409);
 }
 return reply({url:filmMediaURL(id),width:file.width,height:file.height,seconds:file.seconds});
}

// Validate references, including scheduled releases and imported editorial backups.
export async function mediaReady(db,films,prior=[]){
 const same=(a,b)=>a.width===b.width&&a.height===b.height&&a.seconds===b.seconds;
 const check=films.filter(f=>managedFilmSource(f)?.uploaded&&!prior.some(x=>x.url===f.url&&same(x,f)));
 for(let i=0;i<check.length;i+=6){
  const valid=await Promise.all(check.slice(i,i+6).map(async f=>{
   const row=await getFile(db,managedFilmSource(f).id);
   return row?.data.ready&&same(row.data,f);
  }));
  if(!valid.every(Boolean))return false;
 }
 return true;
}

function readRange(value,size){
 if(!value)return [0,size-1];
 const m=/^bytes=(\d*)-(\d*)$/i.exec(value.trim());
 if(!m||(!m[1]&&!m[2]))return null;
 const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
 if(!Number.isSafeInteger(start)||start<0||start>end)return null;
 // Bound open-ended range responses even for long smartphone recordings.
 return [start,Math.min(end,start+PART-1)];
}
export async function readFilm(request,db,published){
 const query=new URL(request.url).searchParams;
 const id=query.get('id');
 if(!filmMediaId(id)||(published&&!published.some(f=>f.url===filmMediaURL(id))))return notFound();
 const file=(await getFile(db,id))?.data;
 if(!file?.ready)return notFound();
 const poster=query.get('poster')==='1';
 const headers={...privateHeaders,'content-type':poster?'image/jpeg':file.type,
  'cross-origin-resource-policy':'same-origin'};
 if(poster){
  const image=await db.get(partKey(id,'poster'),{type:'arrayBuffer'});
  if(!image)return notFound();
  headers['content-length']=String(image.byteLength);
  return new Response(request.method==='HEAD'?null:image,{headers});
 }
 headers['accept-ranges']='bytes';
 headers.etag='"'+id+'"';
 const range=request.headers.get('range');
 const pair=readRange(range,file.size);
 if(!pair)return new Response(null,{status:416,headers:{...headers,'content-range':'bytes */'+file.size}});
 const [start,end]=pair;
 headers['content-length']=String(end-start+1);
 if(range)headers['content-range']='bytes '+start+'-'+end+'/'+file.size;
 const init={status:range?206:200,headers};
 if(request.method==='HEAD')return new Response(null,init);
 let pos=start;
 const stream=new ReadableStream({
  async pull(controller){
   const n=Math.floor(pos/PART);
   const part=await db.get(partKey(id,n),{type:'arrayBuffer'});
   if(!part||part.byteLength!==sizeAt(file,n))throw Error('Film incomplet.');
   const offset=pos-n*PART;
   const length=Math.min(end-pos+1,part.byteLength-offset);
   controller.enqueue(new Uint8Array(part,offset,length));
   pos+=length;
   if(pos>end)controller.close();
  }
 });
 return new Response(stream,init);
}
