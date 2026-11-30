import tracks from './duo-articulation.json' with {type:'json'};
import {scoreLine,articulation} from './salon-performance.js';

// Timings were measured on the actual recordings, in centiseconds from the start
// of the decoded audio. The digest also distinguishes different takes of one line.
const byClip=new WeakMap();
const shapes={
 X:[0,0,0,0,0], A:[0,0,0,.58,0], B:[.073,0,.32,0,.13],
 C:[.26,0,.24,0,.12], D:[.39,0,.10,0,.08], E:[.22,.56,0,0,.04],
 F:[.088,.78,0,0,0], G:[.055,0,.11,.12,.32], H:[.19,0,.16,0,.13]
};
export async function prepareMouthTrack(blob,text){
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
 const gain=Math.min(1,Math.sqrt(Math.max(0,position.energy-.0005)*16));
 if(!track.cues){
  const pose=articulation(track.score,position.fraction*track.score.duration);
  return {jaw:pose.jaw*.7*gain,spread:pose.spread*.55*gain,round:pose.round*.86*gain,seal:0,teeth:pose.spread*.14*gain};
 }
 const t=position.seconds*100,cues=track.cues;
 let lo=0,hi=cues.length;
 while(lo+1<hi){const mid=(lo+hi)>>1;if(cues[mid][0]<=t)lo=mid;else hi=mid;}
 const [start,code]=cues[lo],end=cues[lo+1]?.[0]??Infinity;
 const before=t-start<end-t;
 const other=cues[lo+(before?-1:1)];
 const d=before?t-start:end-t;
 const mix=other?.length?Math.max(0,.5-d/5):0;
 const a=shapes[code],b=other?shapes[other[1]]:a;
 const weight=i=>a[i]+(b[i]-a[i])*mix;
 // Keep the bilabial closure through its naturally quiet interval. Energy
 // modulates a vowel within its measured shape and never opens a silent rest.
 return {jaw:weight(0)*gain,round:weight(1)*gain,spread:weight(2)*gain,seal:weight(3),teeth:weight(4)*gain};
}
