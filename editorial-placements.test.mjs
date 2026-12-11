import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlacementHandler} from './editorial-placements-api.mjs';
import {placementDocument} from './editorial-placements-build.mjs';

const origin='https://tectonique-des-ames.com';
const admin='/api/admin/billets-en-vitrine';
const publicView='/api/billets-en-vitrine';
const page='/salon-3d/', key=page+'#salon-3d';
const shell='<html><head><title>Le Salon en 3D</title></head><body><main><h1>Salon</h1><section data-editorial-slot="salon-3d"><a data-editorial-post-id="le-salon-en-3d" href="/blog/billets/le-salon-en-3d/">Le Salon</a></section></main></body></html>';

function fixture(){
 const cache={data:null,etag:'initial'},calls=[];let failedCAS=false;
 let posts=[
  {id:'le-salon-en-3d',title:'Le Salon',body:'Une présentation du Salon.',published_at:'2026-12-11T03:00:00Z'},
  {id:'live',title:'Billet publié',body:'Un article public.',published_at:'2026-12-11T03:01:00Z',content_json:'{"seo":{"slug":"article-public"}}'},
  {id:'draft',title:'Privé',body:'Ne pas montrer.',published_at:'2026-12-11T02:00:00Z',status:'draft'},
  {id:'future',title:'Planifié',body:'Ne pas montrer.',published_at:'2026-12-13T02:00:00Z',status:'published'},
 ];
 const handler=createPlacementHandler({
  catalog:placementDocument(shell,'salon-3d/index.html').targets,
  now:()=>new Date('2026-12-11T04:30:00Z'),
  store:()=>({
   async getWithMetadata(){return cache.data?structuredClone(cache):null;},
   async setJSON(_key,data,opts){
    if(failedCAS||cache.data&&opts.onlyIfMatch!==cache.etag||!cache.data&&opts.onlyIfNew!==true)return {modified:false};
    cache.data=structuredClone(data);cache.etag+='updated';return {modified:true};
   }
  }),
  requestFetch:async(url,options)=>{
   calls.push({url,options});
   if(url.endsWith('/session'))return Response.json({ok:true});
   if(url.endsWith('/blog'))return Response.json({posts});
   throw Error('Unexpected request URL');
  }
 });
 const request=(path,{authorized=false,body,foreign=false}={})=>handler(new Request(origin+path,{
  method:body?'PUT':'GET',headers:{...(authorized?{cookie:'__Host-am_site_admin=test123'}:{}),...(body?{origin:foreign?'https://different.example':origin,'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})
 }));
 const put=(rows,revision=null,target=key)=>request(admin,{authorized:true,body:{key:target,rows,revision}});
 const get=()=>request(publicView+'?page='+encodeURIComponent(page));
 return {request,put,get,calls,hide(id){posts=posts.filter(p=>p.id!==id);},race(){failedCAS=true;}};
}
test('real public page paths receive named and generic positions, no private paths',()=>{
 const named=placementDocument(shell,'salon-3d/index.html');
 assert.deepEqual(named.targets.map(t=>t.key),[key,page+'#intro',page+'#fin']);
 assert.deepEqual(named.targets[0].defaults,['le-salon-en-3d']);
 assert.match(named.html,/data-editorial-post-id="le-salon-en-3d"/);
 assert.equal(placementDocument(shell,'admin-blog.html'),null);
 assert.equal(placementDocument(shell,'membre.html'),null);
 assert.equal(placementDocument(shell.replace('<title>','<meta name="robots" content="noindex"><title>'),'salon-3d/index.html'),null);
 assert.deepEqual(placementDocument(shell.replace(/ data-editorial-slot="[^"]+"/g,''),'jeu.html').targets.map(t=>t.key),['/jeu#intro','/jeu#fin']);
});
test('authorization, origin, allowlist and explicit publication gate',async()=>{
 const x=fixture();
 assert.equal((await x.request(admin)).status,401);
 assert.equal((await x.request(admin,{authorized:true,body:{key,rows:['live'],revision:null},foreign:true})).status,403);
 assert.equal((await x.put(['live'],null,'/admin-blog.html#fin')).status,400);
 assert.equal((await x.put(['live','live'])).status,400);
 assert.equal((await x.put(['future'])).status,422);
 assert.equal((await x.put(['draft'])).status,422);
 assert.equal((await x.get()).status,200);
 assert.equal((await x.request(publicView+'?page=/admin-blog.html')).status,404);
});
test('untouched fallback, public card projection, ordered moves, removal, and delisting',async()=>{
 const x=fixture();
 assert.deepEqual(await (await x.get()).json(),{slots:[]});
 assert.deepEqual(x.calls,[]);
 const old=await (await x.request(admin,{authorized:true})).json();
 assert.deepEqual(old.targets[0].rows,['le-salon-en-3d']);
 const saved=await (await x.put(['le-salon-en-3d','live'])).json();
 assert.equal((await x.put(['live'],null)).status,409);
 assert.equal((await x.put(['live'],saved.revision,page+'#intro')).status,409);
 const move=await (await x.put(['live','le-salon-en-3d'],saved.revision)).json();
 const publicData=await (await x.get()).json();
 const cards=publicData.slots[0].cards;
 assert.deepEqual(cards.map(c=>c.id),['live','le-salon-en-3d']);
 assert.equal(cards[0].href,'/blog/billets/article-public/');
 assert.deepEqual(Object.keys(cards[0]),['id','title','href','excerpt']);
 const pub=x.calls.filter(c=>c.url.endsWith('/blog')).at(-1);
 assert.equal(pub.options.headers.cookie,undefined);
 x.hide('live');
 assert.deepEqual((await (await x.get()).json()).slots[0].cards.map(c=>c.id),['le-salon-en-3d']);
 const removed=await (await x.put([],move.revision)).json();
 assert.deepEqual(await (await x.get()).json(),{slots:[{slot:'salon-3d',cards:[]}]});
 x.race();assert.equal((await x.put([],removed.revision)).status,409);
});
