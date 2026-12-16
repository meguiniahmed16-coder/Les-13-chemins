import test from 'node:test';
import assert from 'node:assert/strict';
import {readXML,generateXML} from './backup-xml.mjs';
import {createHash} from 'node:crypto';
import {createContentHandler,normalizeFilmUrl} from './content-admin-api.mjs';

const origin='https://tectonique-des-ames.com';
const auth='__Host-am_site_admin=verified';
const film={slug:'demo',cat:'play',title:'Le déménagement',url:'https://youtu.be/yELjP3Mt8ew?is=example',seconds:30};
function setup(now){
 const values=new Map(), outgoing=[];
 let attempts=0;
 const handler=createContentHandler({now,store:()=>({
  getWithMetadata:async k=>values.get(k)??null,
  get:async k=>values.get(k)?.data??null,
  getMetadata:async k=>values.get(k)??null,
  list:async({prefix})=>({blobs:[...values.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}),
  delete:async k=>values.delete(k),
  set:async(k,data,{metadata,onlyIfNew})=>{
   if(onlyIfNew&&values.has(k))return {modified:false};
   values.set(k,{data:Uint8Array.from(data).buffer,metadata,etag:String(++attempts)});
   return {modified:true};
  },
  setJSON:async(k,data,condition)=>{
   const current=values.get(k);
   if(current?(condition.onlyIfMatch!==current.etag):!condition.onlyIfNew)return {modified:false};
   values.set(k,{data,etag:String(++attempts)});return {modified:true};
  }
 }),requestFetch:async(url,options)=>{
  outgoing.push([url,options]);
  if(url.endsWith('/web-admin/auth/session'))return Response.json({ok:options.headers.cookie===auth});
  return new Response(null,{status:302,headers:{location:'https://www.tiktok.com/@ahmed.marie26/video/7716168296189676833'}});
 }});
 const call=(path,{body,admin=false,customOrigin=origin,method=body?'PUT':'GET',raw,extra={}}={})=>
  handler(new Request(origin+path,{method,headers:{origin:customOrigin,...admin&&{cookie:auth},...body&&{'content-type':'application/json'},...raw&&{'content-type':'application/xml'},...extra},...body&&{body:JSON.stringify(body)},...raw&&{body:raw}}));
 return {call,outgoing,values};
}
test('normalizes YouTube, Instagram, and full TikTok addresses',()=>{
 assert.equal(normalizeFilmUrl(film.url),'https://www.youtube.com/watch?v=yELjP3Mt8ew');
 assert.equal(normalizeFilmUrl('https://www.youtube.com/shorts/yELjP3Mt8ew'),'https://www.youtube.com/shorts/yELjP3Mt8ew');
 assert.equal(normalizeFilmUrl('https://www.instagram.com/reel/DgrsYOuI7lX/?dmpr=xyz'),'https://www.instagram.com/reel/DgrsYOuI7lX/');
 assert.equal(normalizeFilmUrl('https://www.tiktok.com/@ahmed.marie26/video/7716168296189676833?tracking=1'),'https://www.tiktok.com/@ahmed.marie26/video/7716168296189676833');
 for(const url of ['https://youtube.com.not-youtube.example/watch?v=yELjP3Mt8ew','https://youtube.com@unsafe.example/watch?v=yELjP3Mt8ew','https://foo@youtube.com/watch?v=yELjP3Mt8ew','http://youtu.be/yELjP3Mt8ew','https://vm.tiktok.com/ZGd4a5SfD/','javascript:alert(1)'])assert.equal(normalizeFilmUrl(url),'');
});
test('only an authenticated same-origin write publishes; stale revisions and duplicate links are rejected',async()=>{
 const {call}=setup();
 assert.equal((await call('/api/admin/films')).status,401);
 assert.equal((await call('/api/admin/films',{admin:true,customOrigin:'https://example.net',body:{films:[film],revision:null}})).status,403);
 assert.equal((await call('/api/films',{admin:true,body:{films:[film],revision:null}})).status,405);
 const initial=await (await call('/api/films')).json();assert.deepEqual(initial,{films:[],revision:null});
 const response=await call('/api/admin/films',{admin:true,body:{films:[film],revision:null}});
 assert.equal(response.status,200);const payload=await response.json();
 assert.equal(payload.films[0].url,'https://www.youtube.com/watch?v=yELjP3Mt8ew');
 assert.equal((await call('/api/admin/films',{admin:true,body:{films:[],revision:null}})).status,409);
 assert.equal((await call('/api/admin/films',{admin:true,body:{films:[film,{...film,slug:'demo2'}],revision:payload.revision}})).status,400);
 const publicPayload=await (await call('/api/films')).json();assert.deepEqual(publicPayload.films,payload.films);assert.deepEqual(payload.scheduledFilms,[]);assert.ok(!Object.hasOwn(publicPayload,'scheduledFilms'));
});
test('TikTok uses only the approved short host, never forwarding the session cookie',async()=>{
 const {call,outgoing}=setup();const query=encodeURIComponent('https://vm.tiktok.com/ZGd4a5SfD/?tracking=x');
 assert.equal((await call('/api/admin/films/resolve?url='+query)).status,401);
 const lookup=await call('/api/admin/films/resolve?url='+query,{admin:true});
 assert.equal(lookup.status,200);
 assert.equal((await lookup.json()).url,'https://www.tiktok.com/@ahmed.marie26/video/7716168296189676833');
 assert.equal(outgoing[1][0],'https://vm.tiktok.com/ZGd4a5SfD/');assert.equal(outgoing[1][1].redirect,'manual');assert.equal(outgoing[1][1].headers.cookie,undefined);
 assert.equal((await call('/api/admin/films/resolve?url='+encodeURIComponent('https://vm.tiktok.com.bad.example/ZGd4a5SfD/'),{admin:true})).status,400);
});
test('site text stores are separate and exclude private page routes',async()=>{
 const {call}=setup();
 const root='/api/admin/pages?page=%2F';
 assert.equal((await call(root)).status,401);
 const changed=await call(root,{admin:true,body:{fields:[{id:'p-abc-0',value:'Un texte édité à Hyères.'}],revision:null}});
 assert.equal(changed.status,200);
 assert.equal((await (await call('/api/pages?page=%2F')).json()).fields[0].value,'Un texte édité à Hyères.');
 assert.deepEqual((await (await call('/api/pages?page=%2Fpresentation.html')).json()).fields,[]);
 for(const path of ['/admin-blog.html','/membres/intro-prive.html','/api/users','https://example.net/'])assert.equal((await call('/api/pages?page='+encodeURIComponent(path))).status,404);
});
test('the first edit preserves legacy videos and fields, including reset-page revisions',async()=>{
 const {call,values}=setup();
 values.set('films-v1',{etag:'old-film',data:{films:[film],revision:'old-film-revision'}});
 const key='page/'+createHash('sha256').update('/').digest('hex');
 values.set(key,{etag:'old-page',data:{fields:[],revision:'old-page-revision'}});
 const write=await call('/api/admin/pages?page=%2F',{admin:true,body:{fields:[{id:'p-abc-0',value:'Nouveau'}],revision:'old-page-revision'}});
 assert.equal(write.status,200);
 assert.equal((await (await call('/api/films')).json()).films[0].slug,'demo');
});
test('XML preview is inert and restore is bound to the exact file and current content',async()=>{
 const {call,values}=setup(),base='/api/admin/sauvegardes';
 assert.equal((await call(base)).status,401);
 const source=generateXML({films:[film],pages:[{path:'/',fields:[{id:'p-abc-0',value:'L’été & <histoire> à Hyères'}]}]});
 const upload={admin:true,method:'POST',raw:source};
 const seen=await (await call(base+'/inspect',upload)).json();
 assert.deepEqual(seen.counts,{films:1,pages:1});
 assert.equal(values.size,0);
 assert.equal((await call(base+'/restore',upload)).status,400);
 assert.equal((await call(base+'/restore',{...upload,raw:source+'\n',extra:{'x-backup-confirm':'RESTAURER','x-backup-fingerprint':seen.fingerprint}})).status,409);
 const succeeded=await call(base+'/restore',{...upload,extra:{'x-backup-confirm':'RESTAURER','x-backup-fingerprint':seen.fingerprint}});
 assert.equal(succeeded.status,200);const receipt=await succeeded.json();
 assert.ok(values.has('backup-undo/'+receipt.recoveryId));
 const published=await call('/api/sauvegardes/publiques');
 assert.equal(published.headers.get('x-robots-tag'),'noindex, nofollow');
 const snapshot=readXML(await published.text()).snapshot;
 assert.equal(snapshot.pages[0].fields[0].value,'L’été & <histoire> à Hyères');
 assert.equal(snapshot.films[0].url,'https://www.youtube.com/watch?v=yELjP3Mt8ew');
 assert.deepEqual(Object.keys(snapshot),['films','pages']);
 assert.equal((await call(base+'/restore',{...upload,extra:{'x-backup-confirm':'RESTAURER','x-backup-fingerprint':seen.fingerprint}})).status,409);
});
test('protected cadence updates do not alter any content, and invalid XML does nothing',async()=>{
 const {call,values}=setup(),base='/api/admin/sauvegardes';
 assert.equal((await (await call('/api/sauvegardes/rythme')).json()).cadence,'weekly');
 assert.equal((await call(base,{admin:true,body:{cadence:'daily'},customOrigin:'https://example.test'})).status,403);
 assert.equal((await call(base,{admin:true,body:{cadence:'monthly'}})).status,200);
 assert.equal((await (await call('/api/sauvegardes/rythme')).json()).cadence,'monthly');
 assert.equal((await call(base,{admin:true,body:{cadence:'hourly'}})).status,400);
 const corrupt='<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE sauvegarde><sauvegarde/>';
 assert.equal((await call(base+'/inspect',{admin:true,method:'POST',raw:corrupt})).status,400);
 const unsupported=generateXML({films:[],pages:[{path:'/admin-blog.html',fields:[]}]});
 assert.equal((await call(base+'/inspect',{admin:true,method:'POST',raw:unsupported})).status,400);
 assert.deepEqual([...values.keys()],['backup-settings-v1']);
});

test('a scheduled film is private until its instant; the displayed date does not determine release',async()=>{
 let time=new Date('2026-12-08T11:59:59Z');const {call}=setup(()=>time);
 const plan={film:{...film,date:'2025-11-02'},publishAt:'2026-12-08T12:00:00.000Z'};
 const saved=await (await call('/api/admin/films',{admin:true,body:{films:[],scheduledFilms:[plan],revision:null}})).json();
 assert.equal(saved.scheduledFilms[0].film.title,film.title);
 assert.deepEqual(await (await call('/api/films')).json(),{films:[],revision:null});
 assert.deepEqual(readXML(await (await call('/api/sauvegardes/publiques')).text()).snapshot.films,[]);
 time=new Date('2026-12-08T12:00:00Z');
 const live=await (await call('/api/films')).json();
 assert.equal(live.films[0].date,'2025-11-02');
 assert.equal(live.films[0].url,'https://www.youtube.com/watch?v=yELjP3Mt8ew');
 assert.deepEqual(Object.keys(live),['films','revision']);
 assert.deepEqual(await (await call('/api/admin/films',{admin:true})).json().then(x=>x.scheduledFilms),[]);
 assert.equal((await call('/api/admin/films',{admin:true,body:{films:[],scheduledFilms:saved.scheduledFilms,revision:saved.revision}})).status,409);
});
test('a scheduled edit preserves its old public version and may be cancelled',async()=>{
 let time=new Date('2026-12-08T10:00:00Z');const {call}=setup(()=>time);
 const original=await (await call('/api/admin/films',{admin:true,body:{films:[film],scheduledFilms:[],revision:null}})).json();
 const next={film:{...film,title:'Titre futur confidentiel'},publishAt:'2026-12-08T12:00:00.000Z'};
 const before=await (await call('/api/films')).json();
 const queued=await (await call('/api/admin/films',{admin:true,body:{films:original.films,scheduledFilms:[next],revision:original.revision}})).json();
 assert.deepEqual(await (await call('/api/films')).json(),before);
 const cancelled=await call('/api/admin/films',{admin:true,body:{films:queued.films,scheduledFilms:[],revision:queued.revision}});
 assert.equal(cancelled.status,200);
 time=new Date('2026-12-08T12:00:00Z');
 assert.deepEqual(await (await call('/api/films')).json(),before);
});
test('restore only affects released entries and keeps future schedules private',async()=>{
 const time=new Date('2026-12-08T10:00:00Z');const {call}=setup(()=>time),base='/api/admin/sauvegardes';
 const queued={film:{...film,slug:'program-me',title:'Film futur'},publishAt:'2026-12-08T12:00:00.000Z'};
 assert.equal((await call('/api/admin/films',{admin:true,body:{films:[],scheduledFilms:[queued],revision:null}})).status,200);
 const snapshot={films:[{...film,slug:'restored',url:'https://youtu.be/Ljhm-nOS3-Y'}],pages:[]};
 const upload={admin:true,method:'POST',raw:generateXML(snapshot)};
 const inspected=await (await call(base+'/inspect',upload)).json();
 const restored=await call(base+'/restore',{...upload,extra:{'x-backup-confirm':'RESTAURER','x-backup-fingerprint':inspected.fingerprint}});
 assert.equal(restored.status,200);
 const reply=await restored.json();
 const data=await (await call('/api/admin/films',{admin:true})).json();
 assert.equal(data.scheduledFilms[0].film.title,queued.film.title);
 assert.equal(data.films[0].slug,'restored');
 for(const url of ['/api/sauvegardes/publiques',base+'/xml',base+'/avant-restauration?id='+reply.recoveryId]){
  const xml=await (await call(url,{admin:true})).text();assert.ok(!xml.includes('Film futur'));assert.ok(!xml.includes('program-me'));
 }
});

const uploadPath='/api/admin/films/upload';
const meta={size:48,width:1080,height:1920,seconds:20,type:'video/mp4'};
const initMovie=(call,data=meta)=>call(uploadPath,{admin:true,method:'POST',body:data});
const putPart=(call,path,n,raw)=>call(path+'&part='+n,{admin:true,method:'PUT',raw,extra:{'content-type':'application/octet-stream'}});
const finish=(call,path)=>call(path,{admin:true,method:'POST',body:{}});
const cover=Buffer.from([255,216,255,219,0,255,217]);

test('only an authenticated editor can upload a bounded video, cancel it or preview it',async()=>{
 const {call,values}=setup();
 assert.equal((await call(uploadPath,{method:'POST',body:meta})).status,401);
 assert.equal((await call(uploadPath,{method:'POST',body:meta,admin:true,customOrigin:'https://example.org'})).status,403);
 assert.equal((await call('/api/admin/films/media')).status,401);
 for(const invalid of [{type:'text/html'},{size:512*1024*1024+1},{width:-5},{height:1.5},{seconds:0}])
  assert.equal((await initMovie(call,{...meta,...invalid})).status,400);
 const {id}=await (await initMovie(call)).json(),path=uploadPath+'?id='+id;
 assert.equal((await putPart(call,path,0,Buffer.alloc(47))).status,413);
 assert.equal((await putPart(call,path,0,Buffer.alloc(48))).status,400);
 assert.equal((await putPart(call,path,'poster',Buffer.from('bad'))).status,400);
 assert.equal((await putPart(call,path,'poster',cover)).status,200);
 assert.equal((await finish(call,path)).status,409);
 assert.equal((await call(path,{admin:true,method:'DELETE'})).status,200);
 assert.equal((await finish(call,path)).status,404);
 assert.equal(values.size,0);
});

test('multipart playback, poster visibility, scheduling, release and removal follow the film',async()=>{
 let time=new Date('2026-12-08T11:59:59Z');
 const {call}=setup(()=>time);
 const size=3*1024*1024+9;
 const {id,partSize}=await (await initMovie(call,{...meta,size})).json();
 const path=uploadPath+'?id='+id;
 const data=Buffer.alloc(size,7);data.write('ftypisom',4);data.fill(8,partSize);
 const first=data.subarray(0,partSize);
 assert.equal((await putPart(call,path,0,first)).status,200);
 assert.equal((await putPart(call,path,0,first)).status,200);
 const changed=Buffer.from(first);changed[30]=1;
 assert.equal((await putPart(call,path,0,changed)).status,409);
 assert.equal((await putPart(call,path,'poster',cover)).status,200);
 assert.equal((await finish(call,path)).status,409);
 assert.equal((await putPart(call,path,1,data.subarray(partSize))).status,200);
 const remote=await (await finish(call,path)).json();
 const item={...film,...remote};
 const url='/api/film-media?id='+id;
 assert.equal(item.url,url);
 assert.equal((await putPart(call,path,0,first)).status,409);
 assert.equal((await call(path,{admin:true,method:'DELETE'})).status,409);
 const save=body=>call('/api/admin/films',{admin:true,body});
 assert.equal((await save({revision:null,films:[{...item,width:42}]})).status,400);
 const publishAt='2026-12-08T12:00:00.000Z';
 assert.equal((await save({revision:null,films:[],scheduledFilms:[{film:item,publishAt}]})).status,200);
 for(const suffix of ['','&poster=1']){
  assert.equal((await call(url+suffix)).status,404);
  assert.equal((await call('/api/admin/films/media?id='+id+suffix,{method:'HEAD',admin:true})).status,200);
 }
 time=new Date(publishAt);
 const head=await call(url,{method:'HEAD',customOrigin:''});
 assert.equal(head.status,200);assert.equal(head.body,null);
 assert.equal(head.headers.get('content-length'),String(size));
 assert.equal(head.headers.get('content-type'),meta.type);
 const range=value=>call(url,{extra:{range:'bytes='+value}});
 const r=await range((partSize-2)+'-'+(partSize+1));
 assert.equal(r.status,206);
 assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[7,7,8,8]);
 assert.equal((await range('-4')).headers.get('content-range'),'bytes '+(size-4)+'-'+(size-1)+'/'+size);
 assert.equal((await range(size+'-')).status,416);
 assert.deepEqual(Buffer.from(await (await call(url+'&poster=1')).arrayBuffer()),cover);
 const state=await (await call('/api/admin/films',{admin:true})).json();
 assert.equal(state.films[0].height,1920);
 assert.equal((await save({revision:state.revision,films:[],scheduledFilms:[]})).status,200);
 assert.equal((await call(url)).status,404);
 assert.equal((await call(url+'&poster=1')).status,404);
});
