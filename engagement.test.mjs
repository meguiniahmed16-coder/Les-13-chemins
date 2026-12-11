import test from 'node:test';
import assert from 'node:assert/strict';
import {createEngagementHandler,dayInParis} from './engagement-api.mjs';
import {withContentMeasure} from './engagement-build.mjs';
const origin='https://tectonique-des-ames.com',pub=origin+'/api/audience-content',priv=origin+'/api/admin/audience-content';
const valid='__Host-am_site_admin=real.session';
function fixture(){
 const bank=new Map();
 let etag=0;
 const handler=createEngagementHandler({now:()=>Date.parse('2026-12-11T00:00:00+01:00'),requestFetch:async(url,{headers})=>{
  if(url.endsWith('/blog'))return Response.json({posts:[{id:'p1',title:'Billet publié',published_at:'2026-12-10',status:'published'},{id:'draft',title:'Brouillon',published_at:'2026-12-10',status:'draft'}]});
  if(url.endsWith('/api/films'))return Response.json({films:[{slug:'film-ajoute',title:'Film ajouté'}]});
  return Response.json({ok:headers.cookie===valid},{status:headers.cookie===valid?200:401});
 },store:()=>({
  get:async k=>bank.get(k)?.data||null,
  getWithMetadata:async k=>bank.get(k)||null,
  setJSON:async(k,data,condition)=>{
   assert.deepEqual(condition,bank.has(k)?{onlyIfMatch:bank.get(k).etag}:{onlyIfNew:true});
   bank.set(k,{data,etag:String(++etag)});return {modified:true};
  }
 })});
 const count=(input,from=origin)=>handler(new Request(pub,{method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify(input)}));
 const stats=(cookie=valid)=>handler(new Request(priv+'?jours=7',{headers:{cookie}}));
 return {count,stats,bank};
}
test('Only public content, exact event shape and same origin are accepted; report is owner-only',async()=>{
 const {count,stats,bank}=fixture();
 assert.equal((await stats('')).status,401);
 assert.equal((await stats('__Host-am_site_admin=fake')).status,401);
 assert.equal((await count({kind:'post_view',id:'p1'},'https://example.com')).status,403);
 assert.equal((await count({kind:'post_view',id:'draft'})).status,404);
 assert.equal((await count({kind:'post_view',id:'p1',visitor:'private-data'})).status,400);
 assert.equal((await count({kind:'audio_play',id:'arbitrary'})).status,404);
 assert.equal(bank.size,0);
});
test('Totals distinguish openings, film/video, audio, games and guest salon; no visitor records',async()=>{
 const {count,stats,bank}=fixture();
 for(const [kind,id] of [['post_view','p1'],['post_view','p1'],['film_view','film-ajoute'],['video_play','prison-cafe'],['video_open','la-tectonique-des-ames'],['game_view','a410'],['game_start','a410'],['text_view','papillons'],['text_view','peguy'],['audio_play','lycee'],['salon_visit','invite']]){
  const expected=kind==='text_view'&&id==='papillons'?404:204;
  assert.equal((await count({kind,id})).status,expected,kind+'/'+id);
 }
 const report=await (await stats()).json();
 assert.equal(report.days,7);assert.equal(report.to,'2026-12-11');assert.equal(report.sections.post_view[0].views,2);
 for(const kind of ['film_view','video_play','video_open','game_view','game_start','text_view','audio_play','salon_visit'])assert.equal(report.sections[kind][0].views,1,kind);
 assert.deepEqual([...bank.keys()],['jour/2026-12-11']);
 assert.equal(Object.keys(bank.get('jour/2026-12-11').data.values).length,9);
 assert.equal(dayInParis(Date.parse('2026-12-10T23:30:00Z')),'2026-12-11');
});
test('Only editorial and actual public game pages get the bundle',()=>{
 const html='<html><head></head><body></body></html>';
 for(const file of ['index.html','ahmed-marie.html','blog/billets/article.html','films/sarajevo/index.html','salon-invite.html','salon-3d/index.html','arcade-a410.html','lecture.html','sarajevo-v31/index.html'])assert.match(withContentMeasure(html,file),/site-engagement\.js/);
 for(const file of ['admin-blog.html','membre.html','membres/intro-prive.html','membres/v27/salon.html','membre-atelier.html','confidentialite.html'])assert.equal(withContentMeasure(html,file),html);
});
