import tracks from './duo-articulation.json' with {type:'json'};
import {scoreLine,articulation} from './salon-performance.js';

// Timings were measured on the actual recordings, in centiseconds from the start
// of the decoded audio. The digest also distinguishes different takes of one line.
const byClip=new WeakMap();
const declaredClips=new WeakMap();
// The build validates these digests against the exact published recordings.
// Keep their alignment attached to the Blob even on mobile engines without
// WebCrypto or where a digest cannot finish while the page is rendering.
export function bindMouthTrack(blob,sha256,language){
 if(blob?.size&&tracks[sha256])declaredClips.set(blob,{cues:tracks[sha256],language});
 return blob;
}
// French phones grouped by visible articulation. Jaw, rounding, spreading,
// closure, teeth, lower-lip contact and tongue-tip elevation are independent.
const shapes={
 X:[0,0,0,0,0,0,0], A:[0,0,0,.95,0,0,0],
 D:[.71,.05,.18,0,.12,0,0], C:[.46,0,.46,0,.25,0,0],
 I:[.22,0,.72,0,.32,0,0], U:[.18,.94,0,0,0,0,0],
 Y:[.15,.80,.07,0,.05,0,0], E:[.48,.71,0,0,.06,0,0],
 Q:[.31,.53,.08,0,.08,0,0], G:[.13,0,.25,0,.53,.85,0],
 S:[.12,0,.49,0,.34,0,.18], J:[.22,.46,.04,0,.23,0,.3],
 L:[.27,.02,.21,0,.21,0,.86], K:[.25,.06,.12,0,.10,0,.08]
};
export async function prepareMouthTrack(blob,text){
 const declared=declaredClips.get(blob);
 if(declared)return declared;
 let lookup=byClip.get(blob);
 if(!lookup){
  lookup=(async()=>{
   if(!globalThis.crypto?.subtle)return null;
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
   const key=Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('');
   return tracks[key]||null;
  })().catch(()=>null);
  byClip.set(blob,lookup);
 }
 const cues=await lookup;
 return cues?{cues}:{score:scoreLine(text)};
}
export function sampleMouth(track,position){
 if(!track||!position)return null;
 const energy=Math.max(0,position.energy||0);
 const loudness=Math.min(1,Math.sqrt(energy/.12));
 if(!track.cues){
  const pose=articulation(track.score,position.fraction*track.score.duration);
  const gain=Math.min(1,Math.sqrt(energy*18));
  return {jaw:pose.jaw*gain,spread:pose.spread*.8*gain,round:pose.round*gain,seal:0,teeth:pose.spread*.26*gain,contact:0,tongue:0};
 }
 const cues=track.cues;
 // The decoded-audio clock is authoritative. Some audio players expose only
 // their relative position; use the measured track duration in that case.
 const seconds=Number.isFinite(position.seconds)?position.seconds:
  Number.isFinite(position.fraction)?Math.max(0,position.fraction)*(cues.at(-1)[0]/100):null;
 if(seconds===null)return null;
 const time=Math.max(0,seconds)*100;
 let lo=0,hi=cues.length;
 while(lo+1<hi){const mid=(lo+hi)>>1;if(cues[mid][0]<=time)lo=mid;else hi=mid;}
 const [start,code]=cues[lo],end=cues[lo+1]?.[0]??Infinity;
 const nearerStart=time-start<end-time;
 const neighbor=cues[lo+(nearerStart?-1:1)];
 const other=neighbor?shapes[neighbor[1]]:shapes[code],current=shapes[code];
 const distance=nearerStart?time-start:end-time;
 const duration=end-start;
 // Lips anticipate rounded vowels. Jaw and dental contacts change later.
 // Short sounds still reach their own target before the next transition.
 function blend(channel,window){
  const span=Math.min(window,duration*.43);
  if(!neighbor||distance>=span)return current[channel];
  const u=Math.max(0,Math.min(1,distance/span));
  const weight=.5*(1-u*u*(3-2*u));
  return current[channel]+weight*(other[channel]-current[channel]);
 }
 const seal=blend(3,2.2);
 const localized=track.language==='en'||track.language==='es';
 // Make the spoken shapes sufficiently visible on the V7 mesh and mobile
 // screen, without opening the mouth during pauses or bilabial closures.
 const jaw=blend(0,4.5)*(.62+.38*loudness);
 const scaled=(value,factor)=>localized?Math.min(1,value*factor):value;
 return {
  jaw:scaled(jaw,1.42)*(1-seal),
  round:scaled(blend(1,7.0),1.18)*(1-seal),spread:scaled(blend(2,5.0),1.20)*(1-seal),
  seal,teeth:blend(4,3.5)*(1-seal),
  contact:blend(5,3.0),tongue:blend(6,3.5)
 };
}
