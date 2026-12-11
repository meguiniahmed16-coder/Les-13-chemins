import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker,{journalForTurn} from './worker.mjs';
const request=data=>new Request('https://tectonique-des-ames.com/api/louise-guide',{method:'POST',
  headers:{origin:'https://tectonique-des-ames.com','content-type':'application/json'},body:JSON.stringify(data)});
const history=[{role:'user',content:'Je découvre le site'},{role:'user',content:'Où écouter le podcast ?'}];
test('le téléphone existant ne déclenche jamais une invitation au premier tour',async()=>{
 const raw={call:true,acceptText:true,authorFirst:true,page:'/',journalInvite:true,lastReply:'Une réponse précédente',history,question:'Bonjour'};
 let speech='';
 const env={LOUISE_PILOT_OPEN:'true',QUOTA:{idFromName:v=>v,get:()=>({fetch:async()=>new Response(null,{status:204})})},
  LOUISE_VOICE:{synthesize:s=>{speech=s;return new Response('faux WAV',{headers:{'content-type':'audio/wav'}});}}};
 const response=await worker.fetch(request(raw),env);
 assert.equal(response.status,200);
 assert.equal(speech,'Je t’écoute.');
 assert.equal(response.headers.get('x-louise-journal'),null);
});
test('l’invitation attend au moins deux réponses et un intérêt pour la suite',()=>{
 const raw={journalInvite:true,lastReply:'Le podcast est dans la rubrique Audio.'};
 const question='Comment rester au courant ?';
 assert(!journalForTurn({...raw,authorFirst:true},{question,history}));
 assert(!journalForTurn(raw,{question,history:[]}));
 assert(!journalForTurn(raw,{question:'Où écouter le podcast ?',history}));
 assert(!journalForTurn(raw,{question:'Je ne veux pas recevoir des nouvelles.',history}));
 assert(!journalForTurn(raw,{question:'Où est la newsletter ?',history}));
 assert(journalForTurn(raw,{question,history}));
});
