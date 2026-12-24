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
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

// Integrate adjacent shapes over a short, symmetric time window (centiseconds).
// A 10 ms consonant should not drive the whole jaw for a single frame. Sampling
// the clip clock directly also gives the same pose after a seek or a slow frame.
function dubbedPose(cues,index,time,energy,loudness){
 const total=[0,0,0,0,0,0,0];
 const transition=(edge,radius,lead=0)=>ease(.5+(time+lead-edge)/(2*radius));
 let first=index;
 while(first>0&&cues[first][0]>time-10)first--;
 for(let i=first;i<cues.length&&cues[i][0]<time+10;i++){
  const [start,code]=cues[i],end=cues[i+1]?.[0]??Infinity;
  if(code==='X')continue;
  if(code==='A'){
   // Keep a definite lip contact even for very short /p/, /b/ and /m/.
   const inset=Math.min(1.6,(end-start)*.35);
   const closing=ease(1+(time-start-inset)/5);
   const release=ease(1+(end-inset-time)/4.5);
   total[3]=Math.max(total[3],shapes.A[3]*closing*release);
   continue;
  }
  const shape=shapes[code];
  const body=transition(start,6)-transition(end,6);
  total[0]+=body*shape[0];
  total[1]+=(transition(start,7.5,1.5)-transition(end,7.5,1.5))*shape[1];
  total[2]+=body*shape[2];
  total[4]+=body*shape[4];
  total[5]+=(transition(start,4)-transition(end,4))*shape[5];
  total[6]+=body*shape[6];
 }
 // Some phonemes in the alignment extend across a recorded pause. Relax
 // the whole face there, retaining intentional closures in quiet consonants.
 const [jaw,round,spread,seal,teeth,contact,tongue]=total;
 const activity=ease((energy-.003)/.015)*(1-seal);
 return {
  jaw:jaw*(.62+.38*loudness)*activity,
  round:round*.70*activity,spread:spread*.80*activity,seal,
  teeth:teeth*activity,contact:contact*.82*activity,tongue:tongue*activity
 };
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
 if(track.language==='en'||track.language==='es')return dubbedPose(cues,lo,time,energy,loudness);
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
 const jaw=blend(0,4.5)*(.62+.38*loudness);
 return {
  jaw:jaw*(1-seal),
  round:blend(1,7.0)*(1-seal),spread:blend(2,5.0)*(1-seal),
  seal,teeth:blend(4,3.5)*(1-seal),
  contact:blend(5,3.0),tongue:blend(6,3.5)
 };
}
