import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMarsWikiHandler} from './mars-wiki-api.mjs';
const origin='https://tectonique-des-ames.com';
const publicPath='/api/mars-wiki',adminPath='/api/admin/mars-wiki';
const input={id:'aada1c38-7132-4234-8232-198548969487',title:'Atelier à proximité de Mars',body:'Comparer deux emplacements pour un atelier civil, sur des trajectoires distinctes.',topic:'Robots et ateliers',pseudonym:'Lectrice',reference:'Chapitre de référence',website:'',consent:true};
function fixtures(){
 let state=null,etag=null,writes=0;
 const store={get:async()=>structuredClone(state),getWithMetadata:async()=>state&&({data:structuredClone(state),etag}),setJSON:async(k,v,c)=>{if(etag!==null?c.onlyIfMatch!==etag:!c.onlyIfNew)return {modified:false};state=structuredClone(v);etag=String(++writes);return {modified:true};}};
 const call=createMarsWikiHandler({openStore:()=>store,requestFetch:async(url,opts)=>{
  assert.match(url,/\/web-admin\/auth\/session$/);assert.equal(opts.redirect,'error');
  return Response.json({ok:opts.headers.cookie==='__Host-am_site_admin=verified-1'});
 }});
 const pick=(path,{body,cookie,source=origin,contentType='application/json',method}={})=>call(new Request(origin+path,{method:method??(body===undefined?'GET':'POST'),headers:{origin:source,'content-type':contentType,...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})}));
 return {pick};
}
const cookie='__Host-am_site_admin=verified-1';
test('proposal is private until authorized review; then published and withdrawn',async()=>{
 const {pick}=fixtures();
 assert.equal((await pick(publicPath,{body:input})).status,202);
 assert.equal((await pick(publicPath,{body:input})).status,202);
 assert.deepEqual(await (await pick(publicPath)).json(),{published:[]});
 assert.equal((await pick(adminPath)).status,401);
 assert.equal((await pick(adminPath,{cookie:'__Host-am_site_admin=fake'})).status,401);
 assert.equal((await pick(adminPath,{body:{id:input.id,decision:'publish'}})).status,401);
 const queue=await (await pick(adminPath,{cookie})).json();
 assert.equal(queue.pending.length,1);
 assert.equal((await pick(adminPath,{cookie,body:{id:input.id,decision:'publish'}})).status,200);
 const post=(await (await pick(publicPath)).json()).published[0];
 assert.equal(post.title,input.title); assert.equal('submittedAt' in post,false);
 assert.equal((await pick(adminPath,{cookie,body:{id:input.id,decision:'withdraw'}})).status,200);
 assert.deepEqual(await (await pick(publicPath)).json(),{published:[]});
});
test('no cross-origin, oversized or non-consenting proposals',async()=>{
 const {pick}=fixtures();
 assert.equal((await pick(publicPath,{body:input,source:'https://example.com'})).status,403);
 assert.equal((await pick(publicPath,{body:{...input,consent:false}})).status,400);
 assert.equal((await pick(publicPath,{body:{...input,website:'bot'}})).status,400);
 assert.equal((await pick(publicPath,{body:{...input,title:'t'.repeat(14000)}})).status,400);
 assert.equal((await pick(publicPath,{body:input,contentType:'text/plain'})).status,400);
 assert.equal((await pick(adminPath,{cookie,body:{id:input.id,decision:'inject'},source:'https://example.com'})).status,403);
 assert.deepEqual(await (await pick(adminPath,{cookie})).json(),{pending:[],published:[]});
});
test('reject never publishes; two simultaneous proposals preserve both',async()=>{
 const {pick}=fixtures();
 const second={...input,id:'d9d06d64-4aa3-4ea6-9aa4-a4bd01efbb54'};
 assert.deepEqual((await Promise.all([pick(publicPath,{body:input}),pick(publicPath,{body:second})])).map(x=>x.status),[202,202]);
 assert.equal((await (await pick(adminPath,{cookie})).json()).pending.length,2);
 assert.equal((await pick(adminPath,{cookie,body:{id:input.id,decision:'reject'}})).status,200);
 assert.equal((await (await pick(adminPath,{cookie})).json()).pending.length,1);
 assert.deepEqual(await (await pick(publicPath)).json(),{published:[]});
});
