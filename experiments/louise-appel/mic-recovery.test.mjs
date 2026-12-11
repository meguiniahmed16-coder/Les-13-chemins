import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCall} from './call-client.mjs';
function fixture(respond=async()=> 'réponse'){
 const mikes=[],status=[];
 class Mic {
  constructor(){mikes.push(this);}
  start(){this.onstart();}
  abort(){this.aborted=true;this.onend();}
 }
 const call=createCall({getRecognition:()=>Mic,status:(label,opts)=>status.push([label,opts]),setMuted:()=>{},play:async()=>{},respond});
 return {call,mikes,status};
}
const rest=()=>new Promise(r=>setTimeout(r,260));
const speak=(mic,transcript)=>mic.onresult({resultIndex:0,results:[[{transcript}]]});

test('fin du micro Android sans résultat : le même appel reprend au toucher',async()=>{
 const questions=[];
 const {call,mikes,status}=fixture(async(q,h)=>{questions.push([q,h]);return 'audio';});
 await call.start(null);
 await speak(mikes[0],'Où est le podcast ?');
 mikes[1].onend();
 await rest();
 assert.match(status.at(-1)[0],/Touche le micro/);
 assert.equal(status.at(-1)[1].canRetry,true);
 call.toggleMute();
 assert.equal(status.at(-1)[0],'Louise écoute');
 await speak(mikes[2],'Et ensuite ?');
 assert.equal(questions[1][1][0].content,'Où est le podcast ?');
 call.stop();
});
test('un résultat tardif après end reste pris en compte une seule fois',async()=>{
 let replies=0;
 const {call,mikes,status}=fixture(async()=>{replies++;return 'audio';});
 await call.start(null); const mic=mikes[0];
 mic.onend();
 await speak(mic,'Les Marmousets');
 await rest();
 assert.equal(replies,1);
 assert.equal(status.at(-1)[0],'Louise écoute');
 call.stop();
});
test('aucune ouverture automatique après un refus ; le bouton permet de réessayer',async()=>{
 const {call,mikes,status}=fixture();
 await call.start(null);
 mikes[0].onerror({error:'not-allowed'});
 assert.equal(status.at(-1)[1].canRetry,true);
 assert.equal(mikes.length,1);
 call.toggleMute();
 assert.equal(mikes.length,2);
 call.stop();
 assert(mikes[1].aborted);
});

test('le clavier reprend le fil et ne relance pas le micro automatiquement',async()=>{
 const questions=[];
 const {call,mikes,status}=fixture(async(q,h,signal,mode)=>{questions.push([q,h,mode]);return 'audio';});
 await call.start(null);
 await speak(mikes[0],'Où est la platine ?');
 mikes[1].onerror({error:'not-allowed'});
 assert(call.useKeyboard());
 assert(await call.askWithKeyboard('Et je peux écouter quoi ?'));
 assert.equal(questions[1][1][0].content,'Où est la platine ?');
 assert.equal(questions[1][2].keyboard,true);
 assert.match(status.at(-1)[0],/Écris ou dicte/);
 assert.equal(mikes.length,2);
 call.stop();
});
