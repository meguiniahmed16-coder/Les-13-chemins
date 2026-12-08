import test from 'node:test';
import assert from 'node:assert/strict';
import {createContentHandler,normalizeFilmUrl} from './content-admin-api.mjs';

const origin='https://tectonique-des-ames.com';
const auth='__Host-am_site_admin=verified';
const film={slug:'demo',cat:'play',title:'Le déménagement',url:'https://youtu.be/yELjP3Mt8ew?is=example',seconds:30};
function setup(){
 const values=new Map(), outgoing=[];
 let attempts=0;
 const handler=createContentHandler({store:()=>({
  getWithMetadata:async k=>values.get(k)??null,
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
 const call=(path,{body,admin=false,customOrigin=origin,method=body?'PUT':'GET'}={})=>
  handler(new Request(origin+path,{method,headers:{origin:customOrigin,...admin&&{cookie:auth},...body&&{'content-type':'application/json'}},...body&&{body:JSON.stringify(body)}}));
 return {call,outgoing};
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
 assert.deepEqual(await (await call('/api/films')).json(),payload);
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
