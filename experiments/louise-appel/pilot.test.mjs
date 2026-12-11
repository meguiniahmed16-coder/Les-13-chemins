import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reserveLifetime,spokenAnswer,MAX_TURN,BUDGET_KEY} from './budget.mjs';
import {pilotVoice} from './provider.mjs';
import {createCall} from './call-client.mjs';
const tick=()=>new Promise(r=>setImmediate(r));
test('compteur atomique sans plafond ni réinitialisation',async()=>{
  let tail=Promise.resolve();const m=new Map();
  const storage={transaction(fn){let p=tail.then(()=>fn({get:k=>m.get(k),put:(k,v)=>m.set(k,v)}));tail=p.catch(()=>{});return p;}};
  const settled=await Promise.all(Array.from({length:80},()=>reserveLifetime(storage,'é'.repeat(150))));
  assert.equal(settled.filter(Boolean).length,80);
  assert.equal(m.get(BUDGET_KEY),24000);
  assert.equal(await reserveLifetime(storage,'x'.repeat(200)),true);
  assert.equal(m.get(BUDGET_KEY),24200);
  assert.equal(await reserveLifetime(storage,'x'),true);
  assert.equal(await reserveLifetime(storage,'x'.repeat(MAX_TURN+1)),false);
  assert.equal(m.get(BUDGET_KEY),24201);
});
test('les réponses restent brèves, sans lien ni balisage vocal',()=>{
  let reply=spokenAnswer('Voici <break time="10s"/> le jeu. https://example.com Joue ici. Je suis la troisième phrase.');
  assert.equal(reply,'Voici le jeu. Joue ici.');
  assert(new TextEncoder().encode(spokenAnswer('é'.repeat(300))).length<=MAX_TURN);
});
test('aucune requête Cartesia sans activation du pilote autorisé',async()=>{
  const shouldNot=()=>assert.fail('service appelé malgré le verrou');
  assert.equal((await pilotVoice({},'Bonjour.',{credential:shouldNot,speak:shouldNot})).status,503);
  const env={LOUISE_PILOT_AUTHORIZED:'true'};
  assert.equal((await pilotVoice(env,'<break />',{credential:shouldNot,speak:shouldNot})).status,400);
  const res=await pilotVoice(env,'Bonjour.',{credential:async()=> 'clé-fictive',speak:async(key,id,text)=>{
    assert.equal(id,'e70cceed-576e-4fc1-9fc1-f1e137f15367');assert.equal(text,'Bonjour.');return new Uint8Array([1,2]);
  }});
  assert.equal(res.headers.get('content-type'),'audio/wav');
});
test('bonjour → micro → audio → micro, puis raccrochage coupe le micro',async()=>{
  let mic,N=0; const phases=[];
  class Mic { constructor(){mic=this;N++;} start(){this.onstart();} abort(){this.aborted=true;this.onend();} }
  const api=createCall({getRecognition:()=>Mic,status:x=>phases.push(x),setMuted:()=>{},play:async x=>phases.push(x),respond:async question=>{
    assert.equal(question,'Où jouer ?');return 'audio seulement';
  }});
  await api.start('bonjour');
  await mic.onresult({resultIndex:0,results:[[{transcript:'Où jouer ?'}]]});
  assert.equal(N,2);
  assert(phases.includes('audio seulement'));
  api.stop();
  assert(mic.aborted);
  assert.equal(phases.at(-1),'Appel terminé');
});
test('raccrocher interrompt une réponse et ne relance pas le micro',async()=>{
  let mic,signal,N=0; let finish;
  class Mic{constructor(){mic=this;N++;} start(){this.onstart();} abort(){}}
  const played=[];
  const api=createCall({getRecognition:()=>Mic,status:()=>{},setMuted:()=>{},play:async x=>played.push(x),respond:async(q,h,s)=>{
    signal=s;return new Promise(r=>{finish=r;});
  }});
  await api.start('bonjour');
  const pending=mic.onresult({resultIndex:0,results:[[{transcript:'Une question'}]]});
  api.stop();
  assert(signal.aborted);
  finish('réponse'); await pending; await tick();
  assert.equal(N,1); assert.deepEqual(played,['bonjour']);
});
test('route publique vocale au-delà de l’ancien plafond',async()=>{
  const {default:worker,GuideQuota}=await import('../../louise-guide/worker.mjs');
  const storage=new Map();
  const quota=new GuideQuota({storage:{transaction:fn=>fn({get:k=>storage.get(k),put:(k,v)=>storage.set(k,v)})}});
  const req=()=>new Request('https://tectonique-des-ames.com/api/louise-guide',{method:'POST',
    headers:{origin:'https://tectonique-des-ames.com','content-type':'application/json'},
    body:JSON.stringify({call:true,question:'Comment jouer au déménagement ?',page:'/jeu',scene:'demenagement'})});
  let expected=0;
  const env={LOUISE_PILOT_OPEN:'true',QUOTA:{idFromName:v=>v,get:()=>({fetch:(...a)=>quota.fetch(new Request(...a))})},
    LOUISE_VOICE:{synthesize(spoken){assert(typeof spoken==='string' && spoken.length>5);expected++;return new Response('faux WAV',{headers:{'content-type':'audio/wav'}});}}};
  assert.equal((await worker.fetch(req(),{})).status,503);
  const successful=await worker.fetch(req(),env);
  assert.equal(successful.status,200);
  assert.equal(successful.headers.get('content-type'),'audio/wav');
  assert.equal(await successful.text(),'faux WAV');
  storage.set(BUDGET_KEY,5000);
  assert.equal((await worker.fetch(req(),env)).status,200);
  assert.equal(expected,2);
  assert(storage.get(BUDGET_KEY)>5000);
});

test('la limite vocale ne laisse pas le prénom seul en fin de phrase',()=>{
 const reply=spokenAnswer('a'.repeat(306)+' Ahmed Marie écrit le récit');
 assert(!reply.endsWith('Ahmed.'));
});

test('l’invitation au journal suit la réponse sans la remplacer, dans le budget existant',async()=>{
 const {prepareSpeech}=await import('./pilot-route.mjs');
 const t=prepareSpeech('Le premier jeu, ce sont Les Marmousets.',true);
 assert(t.offered);
 assert.match(t.spoken,/^Le premier jeu, ce sont Les Marmousets[.] Si tu veux garder le fil/);
 assert(!prepareSpeech('Essaie Les Marmousets pour commencer.',false).offered);
 const long=prepareSpeech('Essaye '.repeat(39)+'ce jeu.',true);
 assert(!long.offered);
 assert.equal(prepareSpeech('Pour t’abonner, ouvre le Journal des chemins.',true).spoken.match(/Journal des chemins/g).length,1);
});

test('une invitation au journal n’envoie pas au service vocal une troisième phrase refusée',async()=>{
 const {prepareSpeech}=await import('./pilot-route.mjs');
 const response=prepareSpeech('Ouvre Le Voyage. Choisis ensuite un jeu.',true);
 assert(response.offered);
 assert.equal(spokenAnswer(response.spoken),response.spoken);
});

test('pas d’invitation au premier tour, même avec un ancien téléphone ; ensuite seulement à propos',async()=>{
 const {allowJournalCue,removeUnaskedJournal}=await import('./pilot-route.mjs');
 assert.equal(allowJournalCue('Comment rester au courant ?',undefined,true),false);
 assert.equal(allowJournalCue('Comment rester au courant ?',1,true),false);
 assert.equal(allowJournalCue('Comment jouer aux Marmousets ?',3,true),false);
 assert.equal(allowJournalCue('Je ne veux pas recevoir des nouvelles.',3,true),false);
 assert.equal(allowJournalCue('Comment suivre le projet ?',3,true),true);
 assert.equal(removeUnaskedJournal('Abonne-toi à la newsletter ! Ouvre Le Voyage.','Où jouer ?'),'Ouvre Le Voyage.');
 assert.equal(removeUnaskedJournal('Tu peux t’abonner au Journal des chemins.','Où est la newsletter ?'),'Tu peux t’abonner au Journal des chemins.');
 const {default:worker}=await import('../../louise-guide/worker.mjs');
 let spoken='';
 const env={LOUISE_PILOT_OPEN:'true',QUOTA:{idFromName:v=>v,get:()=>({fetch:async()=>new Response(null,{status:204})})},LOUISE_VOICE:{synthesize:s=>{spoken=s;return new Response('faux WAV',{headers:{'content-type':'audio/wav'}});}}};
 const req=()=>new Request('https://tectonique-des-ames.com/api/louise-guide',{method:'POST',headers:{origin:'https://tectonique-des-ames.com','content-type':'application/json'},body:JSON.stringify({call:true,question:'Bonjour Louise',journalInvite:true,callTurn:1,page:'/'})});
 assert.equal((await worker.fetch(req(),env)).status,200);
 assert.equal(spoken,'Je t’écoute.');
});
