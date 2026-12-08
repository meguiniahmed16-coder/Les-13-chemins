import test from 'node:test';
import assert from 'node:assert/strict';
import {createJournalHandler,config} from './journal-admin-api.mjs';

const origin='https://tectonique-des-ames.com';
const id='78e32566-f2da-11f1-99fb-cfd4da6e3f8e';
const created='2026-12-07T08:11:23+00:00',version='2026-12-07T08:11:25+00:00';
const clock=new Date('2026-12-08T08:55:00Z');
const pending={id,email_address:'manchette@example.test',created_at:created,last_updated_at:version,status:'pending',fields:{free_text:'Interne'},tags:['Tag privé']};
const consent={id,version,attested:true,channel:'email',date:'2026-12-08'};
function setup({key='injected-test-key',authorization=200,rows=[pending],replies=[pending,pending],errorPut=false,auditFailure=false}={}){
  const calls=[],writes=[];const records=new Map();
  const handler=createJournalHandler({readKey:()=>key,now:()=>clock,requestFetch:async(url,options)=>{
    const target=new URL(url);
    calls.push({target,options});
    assert.equal(options.redirect,'error');
    if(target.origin==='https://ahmed-marie-double.meguiniahmed16.workers.dev'){
      assert.equal(target.pathname,'/web-admin/auth/session');
      assert.equal(options.headers.cookie,'__Host-am_site_admin=trusted.session-123');
      assert.equal(options.headers.authorization,undefined);
      return Response.json({ok:authorization===200},{status:authorization});
    }
    assert.equal(target.origin,'https://api.emailoctopus.com');
    assert.match(target.pathname,/^\/lists\/7fc918ee-f2d8-11f1-adec-75914dbdf65a\/contacts/);
    assert.equal(options.headers.authorization,'Bearer '+key);
    assert.equal(options.headers.cookie,undefined);
    if(options.method==='PUT'){
      assert.equal(target.pathname.endsWith('/'+id),true);
      assert.deepEqual(JSON.parse(options.body),{status:'subscribed'});
      return errorPut?Response.json({error:'sensitive test string'},{status:409}):Response.json({...pending,status:'subscribed'});
    }
    if(!target.pathname.endsWith('/'+id)){
      assert.equal(target.searchParams.get('status'),'pending');
      return Response.json({data:rows,paging:{next:{url:'https://third-party.invalid/never-follow',starting_after:'YWJjZA'}}});
    }
    return Response.json(replies.shift()||pending);
  },store:()=>({setJSON:async(key,value,options)=>{
    if(auditFailure)throw Error('Storage not available');
    if(options?.onlyIfNew&&records.has(key))return {modified:false};
    records.set(key,value);writes.push({key,value});return {modified:true};
  }})});
  const get=(options={})=>handler(new Request((options.site||origin)+config.path+(options.search||''),{headers:{cookie:options.cookie??'__Host-am_site_admin=trusted.session-123'}}));
  const post=(body,requestOrigin=origin)=>handler(new Request(origin+config.path,{method:'POST',headers:{cookie:'__Host-am_site_admin=trusted.session-123',origin:requestOrigin,'content-type':'application/json'},body:JSON.stringify(body)}));
  return {calls,writes,get,post,records};
}
test('session author obligatoire et refus de modifier depuis un site tiers',async()=>{
  const {get,post,calls}=setup();
  assert.equal((await get({cookie:'__Host-chemins-membre=member'})).status,401);
  assert.equal((await get({site:'https://other.invalid'})).status,403);
  assert.equal((await post(consent,'https://other.invalid')).status,403);
  assert.equal(calls.length,0);
  const old=setup({authorization:401});
  assert.equal((await old.get()).status,401);
  assert.equal(old.calls.length,1);
});
test('en l’absence de clé, aucun appel opérateur',async()=>{
  const {get,calls}=setup({key:''});
  const result=await get();
  assert.deepEqual(await result.json(),{connected:false});
  assert.match(result.headers.get('cache-control'),/no-store/);
  assert.equal(calls.length,1);
});
test('liste limitée aux demandes en attente et champs nécessaires; pagination locale',async()=>{
  const {get,calls}=setup({rows:[pending,{...pending,status:'unsubscribed'},null]});
  const response=await get({search:'?cursor=YWJjZA'});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{connected:true,next:'YWJjZA',contacts:[{id,email:pending.email_address,created,version,status:'pending'}]});
  assert.equal(calls[1].target.searchParams.get('starting_after'),'YWJjZA');
  assert.equal((await get({search:'?cursor='+encodeURIComponent('https://third-party.invalid')})).status,400);
  assert.equal(calls.length,3);
});
test('consentement daté et attesté obligatoire',async()=>{
  for(const body of [{...consent,attested:false},{...consent,channel:'inconnu'},{...consent,date:'2026-12-09'},{...consent,date:'2026-12-06'},{...consent,date:'2026-11-31'},{...consent,id:'../../contacts'},{...consent,note:'x'.repeat(1600)}]){
    const {post,calls,writes}=setup();
    assert.equal((await post(body)).status,400);
    assert.ok(calls.every(({options})=>options.method!=='PUT'));
    assert.equal(writes.length,0);
  }
});
test('aucune reprise d’un désabonné ou d’un statut qui a changé',async()=>{
  for(const replies of [[{...pending,status:'unsubscribed'}],[pending,{...pending,status:'unsubscribed'}],[{...pending,last_updated_at:created}],[{...pending,status:'subscribed'}]]){
    const {post,calls}=setup({replies});
    assert.equal((await post(consent)).status,409);
    assert.ok(calls.every(({options})=>options.method!=='PUT'));
  }
});
test('un seul changement, vérifié et consigné sans stocker d’adresse',async()=>{
  const {post,calls,writes}=setup();
  const response=await post(consent);
  assert.deepEqual(await response.json(),{connected:true,validated:true});
  assert.equal(writes.length,2);
  assert.match(writes[0].key,/^[0-9a-f]{64}$/);
  assert.deepEqual(writes[1].value,{status:'subscribed',channel:'email',consentDate:consent.date,attemptedAt:clock.toISOString(),confirmedAt:clock.toISOString()});
  assert.equal((await post(consent)).status,409);
  assert.equal(calls.filter(({options})=>options.method==='PUT').length,1);
});
test('échec de journalisation bloque la mutation; erreur du prestataire masquée',async()=>{
  const audit=setup({auditFailure:true});
  assert.equal((await audit.post(consent)).status,503);
  assert.ok(audit.calls.every(({options})=>options.method!=='PUT'));
  const api=setup({errorPut:true});
  const response=await api.post(consent);
  assert.equal(response.status,502);
  assert.doesNotMatch(await response.text(),/sensitive test string|injected-test-key/);
  assert.equal((await api.post(consent)).status,409);
});
