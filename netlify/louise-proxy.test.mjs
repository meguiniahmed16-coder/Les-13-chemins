import {test} from 'node:test';
import assert from 'node:assert/strict';
import {forwardLouise} from './louise-proxy.mjs';
const origin='https://tectonique-des-ames.com';
const req=(headers)=>new Request(origin+'/api/louise-guide',{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:'{"authorAction":"status"}'});
test('le relais du site transmet les sessions auteur et rien d’autre, sans mise en cache',async()=>{
 const response=await forwardLouise(req({'cookie':'random=private; __Host-am_site_admin=fixture; __Host-editor-admin=edition; other_id=secret','sec-fetch-site':'same-origin'}),async(url,options)=>{
  assert.match(url,/\/api\/louise-guide$/);
  assert.equal(options.headers.cookie,'__Host-am_site_admin=fixture; __Host-editor-admin=edition');
  assert.equal(options.headers['x-louise-session'],options.headers.cookie);
  assert.equal(options.headers.origin,origin);
  return new Response(null,{status:204,headers:{'x-louise-author':'1','set-cookie':'nope=1'}});
 });
 assert.equal(response.status,204);assert.equal(response.headers.get('x-louise-author'),'1');
 assert.equal(response.headers.get('set-cookie'),null);assert.match(response.headers.get('cache-control'),/no-store/);
});
test('refuse une tentative depuis un autre site',async()=>{
 const r=await forwardLouise(req({origin:'https://example.com','sec-fetch-site':'cross-site'}),()=>assert.fail());
 assert.equal(r.status,403);
});

test('le contexte Netlify ne remplace pas le transport',async()=>{
 const {default:handler}=await import('./louise-proxy.mjs');
 const real=globalThis.fetch;
 globalThis.fetch=async()=>new Response(null,{status:204});
 try{assert.equal((await handler(req({}),{requestId:'fixture'})).status,204);}
 finally{globalThis.fetch=real;}
});

test('le diagnostic sur téléphone ne demande jamais de synthèse et ne montre pas le jeton',async()=>{
 const auth='__Host-am_site_admin=fake-cookie';
 const r=await forwardLouise(new Request(origin+'/api/louise-guide?session=1',{headers:{cookie:auth,'x-louise-session':'une valeur à ignorer'}}),async(url,options)=>{
  assert.deepEqual(JSON.parse(options.body),{authorAction:'status'});
  assert.equal(options.headers['x-louise-session'],auth);
  return Response.json({author:true});
 });
 assert.match(await r.text(),/reconnaît ta session administrateur/);
 assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
});
