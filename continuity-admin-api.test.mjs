import test from 'node:test';
import assert from 'node:assert/strict';
import {continuityIndex,referenceFor,normalizeDraft,createContinuityHandler} from './continuity-admin-api.mjs';
const origin='https://tectonique-des-ames.com',endpoint=origin+'/api/admin/ateliers-continuite';
const good='__Host-am_site_admin=real.session';
function fixture(){
 const cache=new Map(),calls=[];
 const handler=createContinuityHandler({now:()=>Date.parse('2026-12-11T04:50:00Z'),requestFetch:async(url,{headers})=>{
  calls.push(url);return Response.json({ok:headers.cookie===good},{status:headers.cookie===good?200:401});
 },store:()=>({
  getWithMetadata:async(k)=>cache.has(k)?{data:cache.get(k),etag:cache.get(k).revision}:null,
  setJSON:async(k,r,guard)=>{
   assert.deepEqual(guard,cache.has(k)?{onlyIfMatch:cache.get(k).revision}:{onlyIfNew:true});
   cache.set(k,r);return {modified:true};
  }
 })});
 function call({id,body,cookie=good,site=origin}={}){
  return handler(new Request(endpoint+(id?'?id='+encodeURIComponent(id):''),{
   method:body?'POST':'GET',headers:{cookie,origin:site,'content-type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})
  }));
 }
 return {call,cache,calls};
}
test('400 distinct references are present, complete, and editable',()=>{
 assert.equal(continuityIndex.length,400);
 assert.equal(new Set(continuityIndex.map(p=>p.id)).size,400);
 assert.ok(continuityIndex.every(p=>normalizeDraft(referenceFor(p.id))));
});
test('No member or anonymous access, and no cross-origin write',async()=>{
 const {call,cache}=fixture();
 assert.equal((await call({cookie:''})).status,401);
 assert.equal((await call({cookie:'__Host-am_site_admin=not.author',id:'1'})).status,401);
 assert.equal((await call({site:'https://example.com',id:'1',body:{draft:referenceFor('1')}})).status,403);
 assert.equal(cache.size,0);
});
test('Only names and roles in the directory, and persistent isolated drafts with revision guard',async()=>{
 const {call,cache}=fixture();
 const directory=await call();
 assert.match(directory.headers.get('cache-control'),/no-store/);
 assert.equal((await directory.json()).people.length,400);
 const one=await (await call({id:'1'})).json();
 assert.equal(one.revision,null);
 const draft={...one.draft,story:one.draft.story+'\n\nUne nouvelle scène.',notes:'Piste de travail.'};
 const saved=await (await call({id:'1',body:{draft,revision:null}})).json();
 assert.deepEqual(saved.draft,draft);
 const reopened=await (await call({id:'1'})).json();
 assert.deepEqual(reopened.reference,one.reference);
 assert.equal(reopened.draft.notes,'Piste de travail.');
 assert.equal((await (await call({id:'2'})).json()).draft.notes,'');
 assert.equal((await call({id:'1',body:{draft,revision:null}})).status,409);
 assert.equal((await call({id:'900000'})).status,404);
 assert.equal(cache.size,1);
});
