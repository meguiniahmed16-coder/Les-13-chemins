// Original cinematic: use the authenticated ElevenLabs account, never Android TTS.
// The server keeps its API key and permanently records the fixed cinematic clips.
import {prepareMouthTrack,sampleMouth} from './duo-articulation.js';
import {voiceRequest} from './salon-conversation.js?v=eleven68&rev=rencontres1';
import {createRemoteSpeech} from './salon-conversation-audio.js?v=eleven68';
import {selectIntroVoices} from './elevenlabs-voices.js?v=eleven72';

export function createIntroElevenLabs({
 request=voiceRequest,
 recordedClip=null,
 recordedOnly=false,
 playerFactory=createRemoteSpeech,
 onState=()=>{},
 onError=()=>{},
 onNeedsSelection=()=>{},
 preferenceKey='croisee-cartesia-voix-v1'
}={}){
 let player=null,ready=null,voices=null,availableVoices=[],generation=0,playing=false,active=null,disposed=false,unavailable=null;
 let energy=0,controller=null;
 const recordings=new Map(),pending=new Map();
 function ensurePlayer(){
  return player??=playerFactory({onEnergy:value=>{energy=value;onState({playing,energy});}});
 }
 function unlock(){return ensurePlayer().unlock();}
 function preferred(){
  try{const value=JSON.parse(localStorage.getItem(preferenceKey)||'null');return value&&typeof value==='object'?value:null;}catch{return null;}
 }
 function prepare(){
  if(recordedOnly)return Promise.resolve({m:'recorded',f:'recorded'});
  if(unavailable)throw Error(unavailable);
  if(!ready)ready=Promise.resolve().then(()=>request('voices')).then(data=>{
   availableVoices=Array.isArray(data?.voices)?data.voices:[];
   voices=selectIntroVoices(availableVoices,preferred());try{localStorage.setItem(preferenceKey,JSON.stringify(voices));}catch{}return voices;
  }).catch(error=>{
   ready=null;
   if(error?.code==='VOICE_SELECTION_REQUIRED')onNeedsSelection(availableVoices);
   else unavailable=error?.message||'Le service vocal est indisponible.';
   throw error;
  });
  return ready;
 }
 function assign(m,f){
  const chosen=selectIntroVoices(availableVoices,{m,f});
  if(chosen.m!==m||chosen.f!==f)throw Error('Choisis deux voix différentes, compatibles avec Ahmed et Marianne.');
  try{localStorage.setItem(preferenceKey,JSON.stringify(chosen));}catch{}
  unavailable=null;voices=chosen;ready=Promise.resolve(chosen);
  return chosen;
 }
 function clipKey(id,text){return id+'|'+text;}
 async function getClip(id,text){
  const key=clipKey(id,text);
  if(recordings.has(key))return recordings.get(key);
  if(pending.has(key))return pending.get(key);
  const task=(async()=>{
   if(recordedClip){
    const recording=await recordedClip(id,text).catch(()=>null);
    if(recording?.size){recordings.set(key,recording);return recording;}
   }
   if(recordedOnly)throw Error('The recorded line is unavailable.');
   if(unavailable)throw Error(unavailable);
   const selected=await prepare(),gender=id==='f'?'femme':'homme';
   const clip=await request('speech',{body:{text,gender,voiceId:selected[id],strict:true,purpose:'cinema'}});
   if(clip?.voiceProvider!=='elevenlabs'&&clip?.voiceProvider!=='azure'&&clip?.voiceProvider!=='cartesia')throw Error('Le service vocal a refusé cette réplique : aucune voix de substitution ne sera utilisée.');
   if(!clip?.size)throw Error('Le service vocal a renvoyé un enregistrement vide.');
   recordings.set(key,clip);return clip;
  })().catch(error=>{
   if([429,503].includes(error?.status))unavailable=error.message||'Le service vocal est indisponible.';
   throw error;
  }).finally(()=>pending.delete(key));
  pending.set(key,task);return task;
 }
 function prefetch(id,text){
  if(disposed||!['m','f'].includes(id)||!text)return;
  void getClip(id,text).catch(()=>{}); // The visible cue reports an actionable failure.
 }
 let warming=null;
 function warmup(cues){
  if(warming)return warming;
  warming=(async()=>{
   for(const cue of cues){
    if(disposed||unavailable)break;
    if(!['m','f'].includes(cue.id)||!cue.text)continue;
    try{await getClip(cue.id,cue.text);}catch{}
   }
  })();
  return warming;
 }
 function stop(){
  generation++;active=null;playing=false;energy=0;
  player?.stop();onState({playing:false,energy:0});
 }
 async function speak(id,text,{offset=0,paused=false}={}){
  stop();
  if(disposed||!['m','f'].includes(id)||!text)return;
  const token=generation;active={id,text,offset,paused};
  if(recordedOnly&&paused)return;
  onState({playing:false,energy:0,loading:true});
  let finished=false;
  try{
   const clip=await getClip(id,text);
   if(token!==generation||disposed)return;
   const track=await prepareMouthTrack(clip,text);
   if(token!==generation||disposed)return;
   active.track=track;
   playing=true;onState({playing:true,energy:0,loading:false});
   await ensurePlayer().play(clip,{offset,followOutput:true});
   finished=token===generation&&playing;
  }catch(error){
   if(token===generation&&!disposed&&error?.name!=='AbortError')onError(error?.message||'Le service vocal est indisponible.');
  }finally{
   if(token===generation){
    if(recordedOnly)active=null;
    playing=false;energy=0;onState({playing:false,energy:0,loading:false,finished});
   }
  }
 }
 function pause(){
  if(!active||active.paused)return;
  if(recordedOnly){
   // Keep the last audible sample, even across nested pauses or a pending decode.
   active.offset=player?.position?.({audible:true})?.seconds??active.offset;
   active.paused=true;
  }
  generation++;playing=false;player?.stop();energy=0;onState({playing:false,energy:0});
 }
 function resume(){
  if(!active||playing)return;
  if(!recordedOnly)return void speak(active.id,active.text);
  if(!active.paused)return;
  unlock();
  void speak(active.id,active.text,{offset:active.offset});
 }
 function dispose(){stop();disposed=true;player?.dispose();recordings.clear();pending.clear();}
 return {unlock,prepare,assign,prefetch,warmup,speak,stop,pause,resume,dispose,
  mouth(id){
   if(!playing||active?.id!==id)return null;
   const position=player?.position?.({audible:true});
   const pose=sampleMouth(active.track,position);
   if(!pose||!Number.isFinite(position.localEnergy))return pose;
   // Rest is the same as the idle actor, including the neutral lip seal.
   if(position.localEnergy<=.002)return null;
   if(position.localEnergy<.008){
    const t=(position.localEnergy-.002)/.006;
    const gain=t*t*(3-2*t);
    for(const key of ['jaw','round','spread','teeth','contact','tongue'])pose[key]*=gain;
   }
   return pose;
  },
  get energy(){return energy;},get playing(){return playing;},get voices(){return voices;}};
}
