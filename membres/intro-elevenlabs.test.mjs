import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chooseElevenVoice,selectIntroVoices} from './elevenlabs-voices.js';
import {createIntroElevenLabs} from './intro-elevenlabs.js';

const voices=[
 {id:'voice-ahmed',name:'George',gender:'homme'},
 {id:'voice-marianne',name:'Alice',gender:'femme'}
];
function fixture({override}={}){
 const requests=[],played=[],errors=[];
 const request=async(path,options={})=>{
  requests.push({path,options});
  if(override){const result=await override(path,options);if(result!==undefined)return result;}
  if(path==='voices')return {voices};
  if(path==='speech'){
   const sound=new Blob(['mp3-audio'],{type:'audio/mpeg'});
   sound.voiceProvider='elevenlabs';return sound;
  }
  throw Error('Unexpected route: '+path);
 };
 const controller=createIntroElevenLabs({
  request,
  playerFactory:()=>({unlock:()=>true,play:async blob=>{played.push(blob.voiceProvider);},stop(){},dispose(){}}),
  onError:e=>errors.push(e)
 });
 return {controller,requests,played,errors};
}

test('one male and one female account voice are selected without gender switching',()=>{
 assert.deepEqual(selectIntroVoices(voices),{m:'voice-ahmed',f:'voice-marianne'});
 assert.equal(chooseElevenVoice(voices,'homme').id,'voice-ahmed');
 assert.equal(chooseElevenVoice(voices,'femme').id,'voice-marianne');
 assert.throws(()=>selectIntroVoices([{id:'voice-a',name:'Unknown',gender:''}]),/qu’une seule voix/);
});

test('untagged multilingual voices can be selected once, without adding another ElevenLabs key',()=>{
 const untagged=[{id:'voice-uno',name:'Voix 01',gender:''},{id:'voice-dos',name:'Voix 02',gender:''}];
 assert.throws(()=>selectIntroVoices(untagged),/Choisis ci-dessous/);
 assert.deepEqual(selectIntroVoices(untagged,{m:'voice-uno',f:'voice-dos'}),{m:'voice-uno',f:'voice-dos'});
 assert.deepEqual(selectIntroVoices([
  {id:'french-man',name:'Mathis',gender:'',description:'French male narration'},
  {id:'french-woman',name:'Louise',gender:'',description:'French female conversation'}
 ]),{m:'french-man',f:'french-woman'});
});
test('cinematic requests real ElevenLabs with voiceId and strict provider for both speakers',async()=>{
 const h=fixture();assert.equal(h.controller.unlock(),true);
 await h.controller.prepare();
 await h.controller.speak('m','Bonjour, je suis Ahmed.');
 await h.controller.speak('f','Bonjour, je suis Marianne.');
 const calls=h.requests.filter(x=>x.path==='speech').map(x=>x.options.body);
 assert.deepEqual(calls,[
  {text:'Bonjour, je suis Ahmed.',gender:'homme',voiceId:'voice-ahmed',strict:true,purpose:'cinema'},
  {text:'Bonjour, je suis Marianne.',gender:'femme',voiceId:'voice-marianne',strict:true,purpose:'cinema'}
 ]);
 assert.deepEqual(h.played,['elevenlabs','elevenlabs']);assert.deepEqual(h.errors,[]);
});

test('an ElevenLabs 401 stops speech without using Android or OpenAI voices',async()=>{
 const h=fixture({override:(path)=>path==='speech'?Promise.reject(new Error('ElevenLabs refuse la synthèse vocale. Vérifie que ta clé autorise Text to Speech.')):undefined});
 h.controller.unlock();await h.controller.speak('m','Ahmed.');
 assert.equal(h.played.length,0);assert.match(h.errors[0],/Text to Speech/);
 assert.equal(h.requests.filter(x=>x.path==='speech').length,1);
});

test('a provider fallback audio is rejected and never played',async()=>{
 const h=fixture({override:path=>{
  if(path!=='speech')return;
  const clip=new Blob(['audio'],{type:'audio/mpeg'});clip.voiceProvider='openai';return clip;
 }});
 h.controller.unlock();await h.controller.speak('m','Bonjour.');
 assert.equal(h.played.length,0);assert.match(h.errors[0],/substitution/);
});

test('replaying the same authored line does not request paid synthesis twice in one tab',async()=>{
 const h=fixture();h.controller.unlock();
 await h.controller.speak('f','Les bulles peuvent être masquées.');
 await h.controller.speak('f','Les bulles peuvent être masquées.');
 assert.equal(h.requests.filter(x=>x.path==='speech').length,1);
});

test('both the spoken Salon and the cinematic reuse the very same server credential',()=>{
 const cinematic=readFileSync(new URL('./intro-elevenlabs.js',import.meta.url),'utf8');
 const salon=readFileSync(new URL('./salon-conversation.js',import.meta.url),'utf8');
 const worker=readFileSync(new URL('./voice-conversation.mjs',import.meta.url),'utf8');
 const vault=readFileSync(new URL('./voice-settings.mjs',import.meta.url),'utf8');
 assert.match(cinematic,/import \{voiceRequest\} from '\.\/salon-conversation\.js/);
 assert.match(cinematic,/request\('speech',\{body:\{text,gender,voiceId:selected\[id\],strict:true,purpose:'cinema'\}\}\)/);
 assert.match(salon,/fetch\('\/api\/membres\/voice\/'\+path/);
 assert.match(salon,/voiceId:run\.voiceId,strict:true/);
 assert.match(worker,/const useEleven=action==='voices'\|\|action==='speech'/);
 assert.match(worker,/await voiceCredential\(env,useEleven\?'elevenlabs':'openai'\)/);
 assert.match(vault,/const name='voice:'\+provider/);
 assert.doesNotMatch(cinematic,/ELEVENLABS_API_KEY|xi-api-key|speechSynthesis|createLocalVoices/);
});

test('Les répliques fixes peuvent être préparées sans relire les voix ni les synthétiser deux fois dans un onglet',async()=>{
 const h=fixture();const cues=[{id:'m',text:'Prends place.'},{id:'f',text:'Bienvenue.'}];
 await h.controller.warmup(cues);await h.controller.speak('m',cues[0].text);await h.controller.speak('f',cues[1].text);
 assert.equal(h.requests.filter(x=>x.path==='speech').length,2);assert.deepEqual(h.played,['elevenlabs','elevenlabs']);
});

test('recorded-only dubbing never makes a paid voice request, even on a missing clip',async()=>{
 const requests=[],played=[],errors=[];
 const controller=createIntroElevenLabs({
  recordedOnly:true,request:async(...a)=>{requests.push(a);throw Error('Network forbidden')},
  recordedClip:async(id,text)=>text==='Welcome.'?new Blob(['approved audio'],{type:'audio/mpeg'}):null,
  playerFactory:()=>({unlock:()=>true,play:async clip=>played.push(clip.size),stop(){},dispose(){}}),
  onError:error=>errors.push(error)
 });
 await controller.prepare();await controller.speak('m','Welcome.');await controller.speak('f','Missing.');
 assert.equal(played.length,1);assert.equal(requests.length,0);assert.equal(errors.length,1);
});

test('both dubbed languages cover every cinematic cue and retain the original timing',async()=>{
 const {chooseIntroLanguage,localizeLines,cueRecord,cueText}=await import('./intro-locales.js');
 const {createHash}=await import('node:crypto'),{gunzipSync}=await import('node:zlib');
 const {prepareMouthTrack,sampleMouth}=await import('./duo-articulation.js');
 const source=readFileSync(new URL('./intro-cinema.js',import.meta.url),'utf8');
 const start=source.indexOf('const lines=')+'const lines='.length;
 const original=JSON.parse(source.slice(start,source.indexOf(';\nconst dojoStart',start)));
 assert.equal(localizeLines(original,'fr'),original);
 assert.equal(chooseIntroLanguage('?cinemalang=fr','es'),'fr');
 for(const lang of ['en','es']){
  const pack=JSON.parse(gunzipSync(readFileSync(new URL('../assets-source/duo-accueil/voix-'+lang+'.json.gz',import.meta.url))));
  const lines=localizeLines(original,lang);
  const cues=[];
  for(const [i,l] of lines.entries()){
   assert.equal(l.ms,original[i].ms);
   if(l.speaker){const c=cueRecord(l.speaker,l.text,lang);assert(c,l.id);assert.ok(c.seconds*1000<=l.ms,l.id);cues.push(c);}
   if(l.secondary){const c=cueRecord(l.secondary.speaker,l.secondary.text,lang);assert(c);cues.push(c);}
  }
  for(const [id,speaker] of [['finale-invitation-0','m'],['finale-invitation-1','f'],['finale-invitation-2','m'],['finale-jardin','m']]){
   const c=cueRecord(speaker,cueText(id,'',lang),lang);assert(c,id);cues.push(c);
  }
  assert.equal(cues.length,33);assert.equal(Object.keys(pack).length,33);
  for(const c of cues){
   const b=Buffer.from(pack[c.id+'.mp3'].base64,'base64');
   assert.equal(createHash('sha256').update(b).digest('hex'),c.sha256);
   const track=await prepareMouthTrack(new Blob([b],{type:'audio/mpeg'}),c.text);
   assert.ok(track.cues?.length>2,c.id);
   assert.ok(track.cues.some(([ms])=>{const pose=sampleMouth(track,{seconds:ms/100,energy:.12});return pose&&(pose.jaw>.1||pose.seal>.1||pose.round>.1);}),c.id);
  }
 }
});

test('dubbed recordings pass timed visemes to the visible actor throughout actual audio playback',async()=>{
 const {cueRecord,cueText}=await import('./intro-locales.js');
 const {dialogueEnregistre}=await import('./duo-repliques.js');
 const {gunzipSync}=await import('node:zlib');
 const originalFetch=globalThis.fetch;
 try{
  for(const lang of ['en','es']){
   const pack=JSON.parse(gunzipSync(readFileSync(new URL('../assets-source/duo-accueil/voix-'+lang+'.json.gz',import.meta.url))));
   for(const [id,speaker] of [['question-initiale','m'],['miroir','f']]){
    const text=cueText(id,'',lang),cue=cueRecord(speaker,text,lang);
    globalThis.fetch=async url=>{
      assert.equal(url,cue.url);
      return new Response(Buffer.from(pack[id+'.mp3'].base64,'base64'),{headers:{'Content-Type':'audio/mpeg'}});
    };
    let second=0,controller,count=0,maximum=0;
    const player={unlock:()=>true,stop(){},dispose(){},position:()=>({seconds:second,fraction:second/cue.seconds,energy:.1}),
     async play(blob){
      assert.ok(blob.size);
      for(second=0;second<cue.seconds;second+=1/60){
       const mouth=controller.mouth(speaker);
       assert(mouth);assert(Object.values(mouth).every(Number.isFinite));
       assert.equal(controller.mouth(speaker==='m'?'f':'m'),null);
       maximum=Math.max(maximum,mouth.jaw);if(mouth.jaw>.12)count++;
      }
     }};
    controller=createIntroElevenLabs({recordedOnly:true,recordedClip:(actor,line)=>dialogueEnregistre(actor,line,lang),request(){throw Error('No paid voices')},playerFactory:()=>player,onError:error=>{throw Error(error)}});
    await controller.speak(speaker,text);
    assert.ok(count>30&&maximum>.50&&maximum<=.71,lang+' '+id+' mouth motion reaches the actor');
    assert.equal(controller.mouth(speaker),null);
   }
  }
 }finally{globalThis.fetch=originalFetch;}
});

test('translated cinematic follows the actual output clock without modifying French playback',async()=>{
 const {audibleAudioTime}=await import('./salon-conversation-audio.js');
 const context={currentTime:7.25,baseLatency:.01,outputLatency:.12,getOutputTimestamp:()=>({contextTime:7.06,performanceTime:1000})};
 assert.ok(Math.abs(audibleAudioTime(context,1050)-7.11)<1e-8);
 assert.ok(Math.abs(audibleAudioTime({...context,getOutputTimestamp:()=>({contextTime:0,performanceTime:0})},1050)-7.12)<1e-8);
 const options=[];
 let controller;
 const player={unlock:()=>true,stop(){},dispose(){},position(o){options.push(o);return {seconds:0,fraction:0,energy:.1};},
 async play(){controller.mouth('m');}};
 for(const recordedOnly of [false,true]){
  controller=createIntroElevenLabs({recordedOnly,recordedClip:async()=>new Blob(['audio']),playerFactory:()=>player});
  await controller.speak('m','Test');
 }
 assert.deepEqual(options,[{audible:false},{audible:true}]);
});

test('Dubbed vowels stay within the French jaw range and return to rest during an audio pause',async()=>{
 const {sampleMouth}=await import('./duo-articulation.js');
 const {refinedSpeechPose}=await import('./intro-v7-mouth.js');
 const {default:locales}=await import('./intro-locales-data.json',{with:{type:'json'}});
 const {default:tracks}=await import('./duo-articulation.json',{with:{type:'json'}});
 const rest=sampleMouth({cues:[[0,'X']]},{seconds:0,energy:0});
 for(const language of ['en','es']){
  for(const [name,cue] of Object.entries(locales[language])){
   const id=cue.speaker,track={language,cues:tracks[cue.sha256]};
   const max=refinedSpeechPose(.71,0,0,null,id);
   let opens=false;
   for(let frame=0;frame<cue.seconds*60;frame++){
    const mouth=sampleMouth(track,{seconds:frame/60,energy:.12});
    const pose=refinedSpeechPose(0,0,0,mouth,id);
    assert.ok(Object.values(mouth).every(n=>Number.isFinite(n)&&n>=0&&n<=1));
    assert.ok(pose.jawAngle<=max.jawAngle+1e-8,name);
    assert.ok(pose.round<=.66&&pose.spread<=.58,name);
    if(pose.jaw>.18)opens=true;
   }
   assert.ok(opens,language+' '+name);
   assert.deepEqual(sampleMouth(track,{seconds:cue.seconds,energy:0}),rest);
  }
  const cue=locales[language]['question-initiale'];
  const track={language,cues:tracks[cue.sha256]};
  const seconds=language==='en'?3.34:.035;
  assert.deepEqual(sampleMouth(track,{seconds,energy:.001}),rest);
 }
});

test('Dubbed consonants preserve lip closures and short vowels blend independently of frame rate',async()=>{
 const {sampleMouth}=await import('./duo-articulation.js');
 const {refinedSpeechPose}=await import('./intro-v7-mouth.js');
 const {default:locales}=await import('./intro-locales-data.json',{with:{type:'json'}});
 const {default:tracks}=await import('./duo-articulation.json',{with:{type:'json'}});
 for(const language of ['en','es']){
  const cue=locales[language].miroir;
  const track={language,cues:tracks[cue.sha256]};
  // /p/ in “space” and “espacio”, between the hiss and the released vowel.
  const at=language==='en'?3.065:2.86;
  const pose=seconds=>refinedSpeechPose(0,0,0,sampleMouth(track,{seconds,energy:.09}),'f');
  const closed=pose(at);
  assert.ok(closed.seal>.9&&closed.jaw===0);
  assert.ok(pose(at+.085).jaw>.25);
  assert.deepEqual(pose(at),closed);
  const flash={language,cues:[[0,'S'],[50,'D'],[51,'S'],[85,'X']]};
  const vowel=sampleMouth(flash,{seconds:.505,energy:.12});
  assert.ok(vowel.jaw>.12&&vowel.jaw<.24);
  assert.equal(sampleMouth({cues:flash.cues},{seconds:.505,energy:.12}).jaw,.71);
 }
});
