import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DAY,createGreeting,createCallContext} from './continuation.mjs';
import {createCall} from './call-client.mjs';
function storage() {
 const m=new Map();
 return () => ({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
}
test('présentation une fois, bonjour seul après 24 h glissantes, aucun accueil avant',()=>{
 const browser=storage(); let now=Date.UTC(2026,11,11,17,55);
 assert.equal(createGreeting(browser,()=>now).next(),'intro');
 now+=DAY-1;
 assert.equal(createGreeting(browser,()=>now).next(),null);
 now++;
 assert.equal(createGreeting(browser,()=>now).next(),'bonjour');
 assert.equal(createGreeting(browser,()=>now).next(),null);
});
test('les rappels restent possibles sans accès au stockage',()=>{
 const greet=createGreeting(()=>{throw Error('bloqué');},()=>100);
 assert.equal(greet.next(),'intro');
 assert.equal(greet.next(),null);
});
test('le rappel reprend les questions de cet onglet seulement, sans rejouer le bonjour',async()=>{
 const tab=storage(); let now=100; let mic;
 class Mic { constructor(){mic=this;} start(){this.onstart();} abort(){} }
 const played=[]; const histories=[];
 const make=()=>createCall({getRecognition:()=>Mic,status:()=>{},setMuted:()=>{},
  context:createCallContext(tab,()=>now),
  play:async audio=>played.push(audio),
  respond:async(q,h)=>{histories.push(h);return 'réponse';}
 });
 const ask=t=>mic.onresult({resultIndex:0,results:[[{transcript:t}]]});
 const first=make(); await first.start('intro');
 await ask('Comment jouer à Sarajevo ?'); first.stop();
 const second=make(); await second.start(null);
 await ask('Et ensuite ?'); second.stop();
 assert.deepEqual(histories,[[],[{role:'user',content:'Comment jouer à Sarajevo ?'}]]);
 assert.deepEqual(played,['intro','réponse','réponse']);
 assert.deepEqual(createCallContext(storage(),()=>now).read(),[]);
 now+=DAY;
 assert.deepEqual(createCallContext(tab,()=>now).read(),[]);
});

test('une seule invitation discrète dans une conversation, y compris après rappel',async()=>{
 const {createJournalCue}=await import('./continuation.mjs');
 const tab=storage(); let now=100;
 const cue=createJournalCue(tab,()=>now);
 assert(cue.shouldOffer()); cue.markOffered();
 assert(!createJournalCue(tab,()=>now).shouldOffer());
 now+=DAY;
 assert(createJournalCue(tab,()=>now).shouldOffer());
});
