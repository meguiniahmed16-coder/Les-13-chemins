import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFoiCorrections} from './foi-corrections-api.mjs';
const origin='https://tectonique-des-ames.com', publicURL='/api/foi-corrections', adminURL='/api/admin/foi-corrections';
const id='bbdf5287-8fa9-4daf-a540-581919f73199';
const item={id,fiche:'prochain',note:'Préciser que le récit du Samaritain se trouve chez Luc.',source:'Lc 10, 25–37',consent:true,website:''};
const adminCookie='__Host-am_site_admin=verified';
function fixture(){
 let state=null,etag=null,version=0;
 const db={get:async()=>structuredClone(state),getWithMetadata:async()=>etag&&{etag,data:structuredClone(state)},setJSON:async(k,v,c)=>{if(etag?c.onlyIfMatch!==etag:!c.onlyIfNew)return {modified:false};state=structuredClone(v);etag=String(++version);return {modified:true};}};
 const handle=createFoiCorrections({openStore:()=>db,requestFetch:async(url,{headers})=>Response.json({ok:headers.cookie===adminCookie})});
 return (path,body,cookie,source=origin)=>handle(new Request(origin+path,{method:body?'POST':'GET',headers:{origin:source,'content-type':'application/json',...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}));
}
test('visible after submitting, verified only by authenticated admin, removable',async()=>{
 const call=fixture(), read=async()=> (await (await call(publicURL+'?fiche=prochain')).json()).entries;
 assert.deepEqual(await read(),[]);
 assert.equal((await call(publicURL,item)).status,202);
 assert.equal((await call(publicURL,item)).status,202);
 assert.deepEqual(await read(),[{id,fiche:item.fiche,note:item.note,source:item.source,verified:false}]);
 assert.deepEqual((await (await call(publicURL+'?fiche=resurrection')).json()).entries,[]);
 assert.equal((await call(adminURL)).status,401);
 assert.equal((await call(adminURL,{id,decision:'verify'},'__Host-am_site_admin=pretend')).status,401);
 assert.equal((await call(adminURL,{id,decision:'verify'},adminCookie)).status,200);
 assert.equal((await read())[0].verified,true);
 assert.equal((await call(adminURL,{id,decision:'remove'},adminCookie)).status,200);
 assert.deepEqual(await read(),[]);
});
test('bounds, explicit consent, known fiche, and same-origin writes',async()=>{
 const call=fixture();
 for(const fields of [{consent:false},{fiche:'unknown'},{website:'spam'},{note:'s'.repeat(810)},{source:'test@example.com'},{verified:true}]){
  assert.equal((await call(publicURL,{...item,...fields})).status,400);
 }
 assert.equal((await call(publicURL,item,null,'https://example.test')).status,403);
 assert.equal((await call(adminURL,{id,decision:'verify'},adminCookie,'https://example.test')).status,403);
 assert.equal((await call(publicURL+'?fiche=unknown')).status,404);
});
test('concurrent proposals do not overwrite each other',async()=>{
 const call=fixture();
 const batch=await Promise.all([call(publicURL,item),call(publicURL,{...item,id:'dbdf5287-8fa9-4daf-a540-581919f73199',note:'Indiquer que cette référence couvre toute la parabole.'})]);
 assert.deepEqual(batch.map(x=>x.status),[202,202]);
 assert.equal((await (await call(publicURL+'?fiche=prochain')).json()).entries.length,2);
});
test('the 100 new fiches can receive corrections without disturbing previous ones',async()=>{
 const call=fixture(), fiche='personnel-paroles-numeriques-2';
 assert.equal((await call(publicURL+'?fiche='+fiche)).status,200);
 assert.equal((await call(publicURL,{...item,fiche})).status,202);
 assert.deepEqual((await (await call(publicURL+'?fiche=prochain')).json()).entries,[]);
 assert.equal((await (await call(publicURL+'?fiche='+fiche)).json()).entries[0].verified,false);
});
