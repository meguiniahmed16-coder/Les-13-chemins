import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createIntroElevenLabs} from './intro-elevenlabs.js';
import {createRemoteSpeech} from './salon-conversation-audio.js';
import {bindMouthTrack} from './duo-articulation.js';
import locales from './intro-locales-data.json' with {type:'json'};

const flush=()=>new Promise(resolve=>setImmediate(resolve));

for(const language of ['en','es'])test(`Dubbed ${language} speech resumes at the same audible sample and mouth pose`,async t=>{
 const cue=locales[language]['question-initiale'];
 const clip=bindMouthTrack(new Blob(['voice']),cue.sha256,language);
 const samples=new Float32Array(5000).fill(.1,750);
 const starts=[],errors=[],finishes=[];
 class Context{
  state='running';currentTime=1;outputLatency=.125;destination={};
  decodeAudioData(){return Promise.resolve({duration:5,sampleRate:1000,numberOfChannels:1,length:samples.length,getChannelData:()=>samples});}
  createBufferSource(){
   return {connect(){},disconnect(){},stop(){},start(at,offset=0){starts.push({at,offset,source:this});}};
  }
 }
 let audio;
 const voices=createIntroElevenLabs({
  recordedOnly:true,recordedClip:async()=>clip,
  playerFactory:options=>audio=createRemoteSpeech({...options,dependencies:{AudioContext:Context}}),
  onState:state=>{if(state.finished)finishes.push(state);},onError:e=>errors.push(e)
 });
 t.after(()=>voices.dispose());
 await voices.speak('m',cue.text,{paused:true});
 assert.equal(starts.length,0);
 voices.resume();await flush();
 assert.equal(starts[0].offset,0);
 assert.equal(voices.mouth('m'),null,'No motion before the speaker emits its first sample');
 audio.context.currentTime=1.875;
 const pose=voices.mouth('m');
 assert.ok(pose?.jaw>0);
 voices.pause();voices.pause();
 assert.equal(voices.mouth('m'),null);
 audio.context.currentTime=8;
 voices.resume();voices.resume();await flush();
 assert.equal(starts.length,2);
 assert.equal(starts[1].offset,.75);
 audio.context.currentTime=8.125;
 assert.deepEqual(voices.mouth('m'),pose);
 assert.equal(voices.mouth('f'),null);
 audio.context.currentTime=8.625;
 voices.pause();voices.resume();await flush();
 assert.equal(starts[2].offset,1.25,'Repeated pauses preserve the absolute clip time');
 starts[2].source.onended();await flush();
 voices.pause();voices.resume();await flush();
 assert.equal(starts.length,3,'A completed line cannot replay on resume');
 assert.equal(finishes.length,1);
 assert.deepEqual(errors,[]);
});

test('A pending dubbed dojo line holds the shot until playback ends, with a bounded wait',()=>{
 const source=readFileSync(new URL('./intro-cinema.js',import.meta.url),'utf8');
 const next=source.slice(source.indexOf('function next(){'),source.indexOf('function automatic('));
 function invoke(recordedLanguage,voicePending,elapsed=7100){
  const events=[];
  runInNewContext(next+';next()',{
   started:true,pending:false,stage:'dojo',step:0,lines:[{speaker:'f',ms:7000},{}],
   invitationMotion:null,recordedLanguage,voicePending,shotElapsed:()=>elapsed,
   scheduleNext:ms=>events.push('wait '+ms),showScene:i=>events.push('advance '+i)
  });
  return events;
 }
 assert.deepEqual(invoke(true,true),['wait 200']);
 assert.deepEqual(invoke(true,false),['advance 1']);
 assert.deepEqual(invoke(false,true),['advance 1']);
 assert.deepEqual(invoke(true,true,38000),['advance 1']);
});

test('Nearby audio does not animate the lips before onset, in a gap or after the last syllable',async t=>{
 const samples=new Float32Array(1000).fill(.1,150,300).fill(.1,420,600);
 let context;
 class Context{
  state='running';currentTime=1;outputLatency=.1;destination={};
  constructor(){context=this;}
  decodeAudioData(){return Promise.resolve({duration:1,sampleRate:1000,numberOfChannels:1,length:1000,getChannelData:()=>samples});}
  createBufferSource(){return {connect(){},disconnect(){},stop(){},start(){}};}
 }
 for(const language of ['fr','en','es']){
  const clip=bindMouthTrack(new Blob(['voice']),locales.en.miroir.sha256,language);
  const voices=createIntroElevenLabs({
   recordedOnly:language!=='fr',recordedClip:async()=>clip,
   playerFactory:options=>createRemoteSpeech({...options,dependencies:{AudioContext:Context}})
  });
  t.after(()=>voices.dispose());
  void voices.speak('f','test');
  await flush();
  const at=second=>{context.currentTime=1.1+second;return voices.mouth('f');};
  for(const time of [.13,.315,.40,.615])assert.equal(at(time),null,language+' '+time);
  for(const time of [.18,.47])assert.ok(at(time)?.jaw>.1,language+' '+time);
  voices.stop();
 }
});
