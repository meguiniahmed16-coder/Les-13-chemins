import test from 'node:test';
import assert from 'node:assert/strict';
import {createMenuHandler,normalizeMenus,menuIcons} from './menu-admin-api.mjs';

const origin='https://tectonique-des-ames.com',admin=origin+'/api/admin/menus',visitor=origin+'/api/menus';
const goodCookie='__Host-am_site_admin=real.session';
const when=Date.parse('2026-12-11T08:30:00Z');
const published=[
 {id:'lenteur-chemin-de-compostelle',title:'Marcher sans se presser',body:'La cadence et les genoux.',published_at:'2026-12-10'},
 {id:'derniers-mots',title:'Des nouvelles du chemin',body:'Un récit à trois voix dans le salon.',published_at:'2026-12-09',content_json:JSON.stringify({seo:{slug:'trois-voix'},categories:['compostelle'],keywords:['étape lente']})},
 {id:'ou-demarre-le-voyage',title:'Où démarre le voyage ?',body:'La marche à deux sons et plusieurs voix.',published_at:'2026-12-05',status:'published'},
 {id:'tomorrow',title:'Le secret à paraître',body:'Un récit à trois voix dans le salon.',status:'published',published_at:'2026-12-13'},
 {id:'draft',title:'Le secret de la maison',body:'Un récit à trois voix dans le salon.',status:'draft',published_at:'2026-12-08'}
];
const toc=(data={})=>({id:'m1',title:'Sur les chemins',icon:'book',format:'dropdown',placement:'page',page:'/jeu',source:{kind:'manual',value:''},items:[{id:'one',title:'Les lectures',href:'/lecture.html?niveau=2&plateau=1#lire',icon:'book'}],...data});
function fixture({posts=published,match=true,blogOK=true}={}){
 let state=null,etag=null,writes=0,reads=0,seq=0;const calls=[];
 const handler=createMenuHandler({now:()=>when,catalog:[{title:'Histoire publique',href:'/histoire.html',kind:'page'},{title:'Do not publish',href:'/admin-blog.html',kind:'page'}],
   requestFetch:async(url,o)=>{
     calls.push([url,o.headers.cookie]);
     if(url.includes('/web-admin/auth/session'))return Response.json({ok:o.headers.cookie===goodCookie},{status:o.headers.cookie===goodCookie?200:401});
     if(url.endsWith('/blog'))return Response.json({posts},{status:blogOK?200:503});
     throw Error('unexpected network');
   },
   store:()=>({
     getWithMetadata:async()=>{reads++;return state?{data:structuredClone(state),etag}:null;},
     setJSON:async(k,v,condition)=>{
       assert.deepEqual(condition,state?{onlyIfMatch:etag}:{onlyIfNew:true});
       if(!match)return {modified:false};
       state=structuredClone(v);etag='etag-'+(++seq);writes++;return {modified:true};
     }
   })
 });
 const get=(url=admin,headers={cookie:goodCookie})=>handler(new Request(url,{headers}));
 const put=(payload,headers={})=>handler(new Request(admin,{method:'PUT',headers:{cookie:goodCookie,origin,'content-type':'application/json',...headers},body:JSON.stringify(payload)}));
 return {handler,calls,get,put,writes:()=>writes,reads:()=>reads};
}
test('Only a confirmed author may see or mutate private state; mutation origin is checked first',async()=>{
 const x=fixture();
 assert.equal((await x.get(admin,{})).status,401);
 assert.equal((await x.get(admin,{cookie:goodCookie+'; '+goodCookie})).status,401);
 assert.equal((await x.put({menus:[],publish:true,revision:null},{origin:'https://another.site'})).status,403);
 assert.equal((await x.put({menus:[],publish:true,revision:null},{origin:''})).status,403);
 assert.equal((await x.get(admin,{cookie:'__Host-am_site_admin=forged'})).status,401);
 assert.equal(x.reads(),0);assert.equal(x.writes(),0);
 assert.ok(x.calls.every(([url])=>url.endsWith('auth/session')));
 assert.equal((await x.handler(new Request(visitor,{method:'PUT'}))).status,405);
 assert.equal((await x.get('https://someone.net/api/menus',{})).status,404);
});
test('Initial view seeds the navigation without modifying public navigation',async()=>{
 const x=fixture();
 const pub=await (await x.get(visitor,{})).json();
 assert.deepEqual(pub,{menus:[]});assert.equal(x.calls.length,0);
 const menu=await (await x.get()).json();
 assert.equal(menu.revision,null);
 assert.equal(menu.draft.menus[0].id,'navigation-principale');
 assert.equal(menu.draft.menus[0].items.length,6);
 assert.deepEqual(menu.published,menu.draft);
 assert.ok(menu.catalog.some(c=>c.title==='Histoire publique'&&c.href==='/histoire.html'));
 assert.ok(!menu.catalog.some(c=>c.title==='Do not publish'||/secret/i.test(c.title)));
 assert.ok(menu.catalog.some(c=>c.href==='/blog/billets/trois-voix/'&&c.kind==='post'));
 assert.equal(x.writes(),0);
});
test('Saving draft first, explicit publication and edit-after-publish are separate and race-safe',async()=>{
 const x=fixture(),m=toc();
 const saved=await (await x.put({menus:[m],publish:false,revision:null})).json();
 assert.notEqual(saved.revision,null);
 assert.deepEqual(saved.draft.menus,[m]);assert.equal(saved.published.menus[0].id,'navigation-principale');
 assert.equal((await x.put({menus:[m],publish:true,revision:null})).status,409);
 assert.deepEqual(await (await x.get(visitor,{})).json(),{menus:[]});
 const live=await (await x.put({menus:[m],publish:true,revision:saved.revision})).json();
 assert.deepEqual(live.published.menus,[m]);assert.deepEqual(await (await x.get(visitor,{})).json(),{menus:[m]});
 const newer={...m,title:'Mon brouillon'};
 await x.put({menus:[newer],publish:false,revision:live.revision});
 const read=await (await x.get(visitor,{})).json();
 assert.deepEqual(Object.keys(read),['menus']);assert.equal(read.menus[0].title,m.title);
 assert.equal(x.writes(),3);
 const conflict=fixture({match:false});
 assert.equal((await conflict.put({menus:[m],publish:true,revision:null})).status,409);
});
test('Route, malformed icons, data bounds, private query and unpublished destination are rejected',async()=>{
 const x=fixture();
 const put=(menu)=>x.put({revision:null,publish:true,menus:[menu]});
 for(const href of ['javascript:alert(1)','//example.com/livre','https://example.com/le-livre.html','/admin-blog.html','/api/menus','/membres/v27/salon.html','/le-livre.html?token=secret','/le-livre.html?email=x','/blog/billets/tomorrow/','/blog/billets/draft/','/inconnue','/membres/../le-livre.html?preview=1']){
  assert.equal((await put(toc({items:[{id:'one',title:'Lien',href,icon:'link'}]}))).status,422,href);
 }
 for(const menu of [toc({icon:'<svg>'}),toc({page:'/admin-blog.html'}),toc({title:'<img onerror=alert(1)>'}),toc({title:'x'.repeat(91)}),toc({items:Array.from({length:25},(_,id)=>({id:String(id),title:'x',href:'/',icon:'home'}))})]){
  assert.equal((await put(menu)).status,422,JSON.stringify(menu).slice(0,100));
 }
 assert.equal((await x.put({revision:null,publish:'true',menus:[]})).status,400);
 assert.equal((await x.put({revision:null,publish:true,menus:[],padding:'x'.repeat(256001)})).status,400);
 assert.equal(x.writes(),0);
 assert.ok(menuIcons.includes('mail'));
});
test('Category and accent-insensitive keyword rules resolve against published titles and text, preserve hand-picked entries',async()=>{
 const x=fixture(),cat=toc({id:'category',format:'accordion',source:{kind:'category',value:'Guide du pèlerin vagabond'}}),
   keywords=toc({id:'kw',source:{kind:'keyword',value:'TROIS VOIX'}});
 const res=await x.put({revision:null,publish:true,menus:[cat,keywords]});assert.equal(res.status,200);
 const live=await (await x.get(visitor,{})).json();
 assert.deepEqual(live.menus[0].items.map(i=>i.title),['Les lectures','Marcher sans se presser','Des nouvelles du chemin']);
 assert.deepEqual(live.menus[1].items.map(i=>i.title),['Les lectures','Des nouvelles du chemin']);
 assert.ok(!JSON.stringify(live).includes('secret'));
});
test('Manually linked articles stay tied to public availability and absolute site URLs are normalized',async()=>{
 const x=fixture();
 const save=await x.put({revision:null,publish:true,menus:[toc({items:[{id:'one',title:'Entendre les voix',href:origin+'/blog/billets/trois-voix/#lire',icon:'audio'}]})]});
 assert.equal(save.status,200);
 const a=await save.json();
 assert.equal(a.published.menus[0].items[0].href,'/blog/billets/trois-voix/#lire');
 published[1].status='draft';
 try{assert.deepEqual(await (await x.get(visitor,{})).json(),{menus:[]});}
 finally{delete published[1].status;}
 const safe=normalizeMenus([toc({items:[{id:'one',title:'Le livre',href:origin+'/le-livre.html',icon:'book'}]})],[{href:'/jeu'},{href:'/le-livre.html'}]);
 assert.equal(safe[0].items[0].href,'/le-livre.html');
});
test('Owner dry-run resolves the exact public rules but never reads or writes menu storage',async()=>{
 const x=fixture(),m=toc({source:{kind:'keyword',value:'trois voix'}});
 const preview=(menus,headers={})=>x.handler(new Request(admin,{method:'POST',
  headers:{origin,cookie:goodCookie,'content-type':'application/json',...headers},body:JSON.stringify({menus})}));
 assert.equal((await preview([m],{origin:'https://third-party.test'})).status,403);
 assert.equal((await preview([m],{cookie:''})).status,401);
 const r=await preview([m]);
 assert.equal(r.status,200);assert.equal(x.reads(),0);assert.equal(x.writes(),0);
 assert.equal((await preview([toc({page:'/admin-blog.html'})])).status,422);
 const out=await r.json();assert.deepEqual(out.menus[0].items.map(i=>i.title),['Les lectures','Des nouvelles du chemin']);
 await x.put({revision:null,publish:true,menus:[m]});
 assert.deepEqual(out,await (await x.get(visitor,{})).json());
});
