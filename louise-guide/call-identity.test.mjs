import {test} from 'node:test';
import assert from 'node:assert/strict';
import {authorCallIdentityStore} from './call-identity.mjs';
import worker,{GuideQuota} from './worker.mjs';
const origin='https://tectonique-des-ames.com';
const cookie='__Host-am_site_admin=1234567890.1.00000000-0000-0000-0000-000000000000.'+'f'.repeat(64);
const fixture=()=>{const map=new Map();const storage={get:k=>map.get(k),put:(k,v)=>map.set(k,v),transaction:fn=>fn(storage)};return {map,storage};};
const req=(data,signed=false)=>new Request(origin+'/api/louise-guide',{method:'POST',
 headers:{origin,'content-type':'application/json',...(signed?{cookie}:{})},body:JSON.stringify(data)});
test('l’appel conserve une identité vérifiée entre ses réponses, sans ouvrir de droits privés',async()=>{
 const byName=new Map();
 const env={QUOTA:{idFromName:v=>v,get:id=>{
  if(!byName.has(id))byName.set(id,new GuideQuota({storage:fixture().storage}));
  return {fetch:(...args)=>byName.get(id).fetch(new Request(...args))};
 }},AUTHOR_AUTH:{fetch:async r=>Response.json({ok:r.headers.get('cookie')===cookie,username:'admin'})},
 LOUISE_PILOT_OPEN:'true',LOUISE_VOICE:{synthesize:()=>new Response('voix simulée',{headers:{'content-type':'audio/wav'}})}};
 assert.deepEqual(await (await worker.fetch(req({authorAction:'voice-session'}),env)).json(),{author:false});
 const open=await (await worker.fetch(req({authorAction:'voice-session'},true),env)).json();
 assert.equal(open.author,true);
 assert.match(open.callSession,/^[a-f0-9]{64}$/);
 const payload={call:true,acceptText:true,authorExpected:true,callSession:open.callSession,page:'/'};
 for(const question of ['Bah, je suis Ahmed Mari, je te le dis !','Mais non, je suis Amed Mary.','Tu sais qui je suis ?']){
  const data=await (await worker.fetch(req({...payload,question}),env)).json();
  assert.equal(data.author,true);
  assert.match(data.answer,/^Oui, tu es Ahmed Marie/);
  assert.equal(data.voiceStatus,'identity-check');
 }
 const ordinary=await worker.fetch(req({...payload,question:'Comment ça va ?'}),env);
 assert.equal(ordinary.headers.get('x-louise-author'),'1');
 assert.equal(await ordinary.text(),'voix simulée');
 assert.equal((await worker.fetch(req({authorAction:'profile',callSession:open.callSession}),env)).status,401);
 assert.equal((await worker.fetch(req({authorAction:'save',callSession:open.callSession,version:0,tone:'X',continuity:'Y'}),env)).status,401);
 env.LOUISE_VOICE.synthesize=()=>assert.fail('aucun crédit ne doit être utilisé');
 const fail=await (await worker.fetch(req({...payload,callSession:'e'.repeat(64),question:'Comment ça va ?'}),env)).json();
 assert.equal(fail.author,false);
 assert.equal(fail.voiceStatus,'identity-check');
});
test('la preuve a une durée courte et ne se réutilise pas sur un autre domaine',async()=>{
 const {storage,map}=fixture(),hash='f'.repeat(64);
 const check=(action,at,actual=origin)=>authorCallIdentityStore(storage,new Request('https://quota/louise-call-identity',{
  method:'POST',body:JSON.stringify({hash,origin:actual,action})}),at);
 assert.equal((await check('start',1000)).status,204);
 assert.equal((await check('check',1001)).status,204);
 assert.equal((await check('check',1001,'https://other.invalid')).status,401);
 assert.equal((await check('check',181001)).status,401);
 assert.deepEqual([...map.keys()],['sessions']);
});
