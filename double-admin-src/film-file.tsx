import {useEffect,useRef} from 'react';
import {maxFilmBytes} from '../assets/films/platforms.mjs';
import {mountFilmPlayer} from '../assets/films/lecteur.js';
import '../assets/films/lecteur.css';

export type Dimensions={width:number,height:number,seconds:number};
type Remote=Dimensions&{url:string};
export type LocalFilm=Dimensions&{file:File,type:string,src:string,poster:Blob,saved?:Remote};
const endpoint='/api/admin/films/upload';
const decodeError='Lecture impossible sur cet appareil. Essaie un MP4 avec vidéo H.264 et son AAC.';
export function orientation(width:number,height:number){
 return width===height?'Carré':height>width?'Vertical':'Horizontal';
}

// Use the frame as displayed by the browser, including the phone's rotation.
function capture(video:HTMLVideoElement){
 const canvas=document.createElement('canvas');
 const scale=Math.min(1,1080/Math.max(video.videoWidth,video.videoHeight));
 canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
 canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
 const context=canvas.getContext('2d');
 if(!context||video.readyState<2)throw Error(decodeError);
 context.drawImage(video,0,0,canvas.width,canvas.height);
 return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
  if(blob&&blob.size<=1024*1024)resolve(blob);
  else reject(Error('Impossible de créer l’affiche de cette vidéo.'));
 },'image/jpeg',.87));
}
export async function inspectFile(file:File):Promise<LocalFilm>{
 if(file.size<32||file.size>maxFilmBytes)throw Error('Choisis une vidéo de 512 Mio maximum.');
 const head=new Uint8Array(await file.slice(0,128).arrayBuffer());
 const magic=String.fromCharCode(...head);
 const type=magic.slice(4,8)==='ftyp'&&magic.slice(8,12)!=='qt  '?'video/mp4':
  head[0]===26&&head[1]===69&&head[2]===223&&head[3]===163&&magic.includes('webm')?'video/webm':'';
 if(!type)throw Error('Choisis une vidéo MP4 ou WebM.');
 const video=document.createElement('video');
 video.muted=true;video.playsInline=true;video.preload='auto';
 const src=URL.createObjectURL(file);
 try{
  await new Promise<void>((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error(decodeError)),25000);
   const finish=()=>{clearTimeout(timeout);resolve();};
   video.onerror=()=>{clearTimeout(timeout);reject(Error(decodeError));};
   video.onloadeddata=()=>{
    if(Number.isFinite(video.duration)&&video.duration>.25){
     video.onseeked=finish;
     video.currentTime=Math.min(1,video.duration*.1);
    }else finish();
   };
   video.src=src;
  });
  const {videoWidth:width,videoHeight:height,duration}=video;
  if(!width||!height||!Number.isFinite(duration)||duration<=0||duration>86400)throw Error(decodeError);
  const poster=await capture(video);
  return {file,type,src,width,height,seconds:Math.max(1,Math.round(duration)),poster};
 }catch(error){URL.revokeObjectURL(src);throw error;}
 finally{video.onloadeddata=video.onseeked=video.onerror=null;video.removeAttribute('src');video.load();}
}

export function FilmPreview({src,poster,width,height,seconds}:Dimensions&{src:string,poster:Blob|string}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const box=ref.current!;
  const thumb=typeof poster==='string'?poster:URL.createObjectURL(poster);
  const video=document.createElement('video');
  video.controls=true;video.playsInline=true;video.preload='none';
  video.setAttribute('aria-label','Aperçu de la vidéo');
  video.src=src;video.poster=thumb;
  box.style.setProperty('--film-ratio',String(width/height));
  box.replaceChildren(video);
  const dispose=mountFilmPlayer(box);
  return ()=>{
   dispose?.();video.pause();video.removeAttribute('src');video.load();box.replaceChildren();
   if(typeof poster!=='string')URL.revokeObjectURL(thumb);
  };
 },[src,poster,width,height,seconds]);
 return <div className="am-film-preview">
  <p>{orientation(width,height)} · {width} × {height} px · {Math.floor(seconds/60)} min {String(seconds%60).padStart(2,'0')} s</p>
  <div ref={ref} className={'films-player films-player--native '+(height>width?'films-player--vertical':'films-player--wide')}
    data-lecteur-film="" data-managed="" data-duration={seconds}/>
 </div>;
}

class Refused extends Error{}
async function transfer(path:string,signal:AbortSignal,body?:Blob|object){
 const binary=body instanceof Blob;
 const response=await fetch(endpoint+path,{
  method:binary?'PUT':'POST',credentials:'same-origin',cache:'no-store',
  headers:{'Content-Type':binary?'application/octet-stream':'application/json'},
  signal:AbortSignal.any([signal,AbortSignal.timeout(60000)]),
  body:binary?body:JSON.stringify(body||{})
 });
 const result=await response.json().catch(()=>null);
 if(response.status===401)throw new Refused('Session expirée. Reconnecte-toi pour envoyer le film.');
 if(!response.ok||!result){
  const msg=result?.error||'Le serveur n’a pas confirmé le transfert.';
  if(response.status>=400&&response.status<500&&response.status!==429)throw new Refused(msg);
  throw Error(msg);
 }
 return result;
}
export async function uploadFile(movie:LocalFilm,signal:AbortSignal,progress:(value:number)=>void):Promise<Remote>{
 if(movie.saved)return movie.saved;
 const {file,type,seconds,width,height,poster}=movie;
 const {id,partSize}=await transfer('',signal,{size:file.size,type,seconds,width,height});
 if(!id||!Number.isSafeInteger(partSize)||partSize<1)throw Error('Le transfert ne peut pas démarrer.');
 const base='?id='+encodeURIComponent(id);
 async function send(part:string,data:Blob){
  for(let tries=0;;tries++){
   try{await transfer(base+'&part='+part,signal,data);return;}
   catch(e){
    if(signal.aborted||e instanceof Refused||tries>=2)throw e;
    await new Promise(resolve=>setTimeout(resolve,500*(tries+1)));
   }
  }
 }
 try{
  for(let start=0;start<file.size;start+=partSize){
   const end=Math.min(start+partSize,file.size);
   await send(String(start/partSize),file.slice(start,end));
   progress(Math.floor(98*end/file.size));
  }
  await send('poster',poster);
  progress(99);
  const result=await transfer(base,signal);
  if(!result.url||result.width!==width||result.height!==height||result.seconds!==seconds)throw Error('Vidéo non confirmée.');
  movie.saved=result;
  progress(100);
  return result;
 }catch(error){
  void fetch(endpoint+base,{method:'DELETE',credentials:'same-origin',keepalive:true}).catch(()=>{});
  if(signal.aborted)throw Error('Envoi annulé. Ton fichier reste sélectionné.');
  throw error instanceof Refused?error:Error('Envoi interrompu. Vérifie ta connexion et réessaie sans quitter la page.');
 }
}
