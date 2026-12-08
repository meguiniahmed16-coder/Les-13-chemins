import test from 'node:test';
import assert from 'node:assert/strict';
import {localFonts} from './performance-build.mjs';
import {creationImages} from './creation-images.mjs';
import proxy from './double-admin-api.mjs';

test('Local fonts replace only supported normal faces',()=>{
  const map=new Map([['Cormorant Garamond','FACE1'],['DM Sans','FACE2']]);
  assert.equal(localFonts("@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;700&family=DM+Sans:wght@400;600&display=swap');",map),'FACE1\nFACE2');
  const italic='@import url("https://fonts.googleapis.com/css2?family=DM+Sans:ital@1");';
  assert.equal(localFonts(italic,map),italic);
});
test('Public renditions use only known files; private and newer images are untouched',()=>{
  const publicSource='/api/creations/media/4acce3e2-b074-4a98-bbee-0dd58272549d.webp';
  assert.match(creationImages(publicSource).srcset,/256w.*640w.*1024w/);
  assert.equal(creationImages(publicSource,true),null);
  assert.equal(creationImages('/api/atelier/media/4acce3e2-b074-4a98-bbee-0dd58272549d.webp'),null);
  assert.equal(creationImages('/media/new.webp'),null);
});
test('Passive author check exposes no admin data without a valid backend session',async()=> {
  const request=(suffix='',cookie='')=>new Request('https://tectonique-des-ames.com/api/atelier/'+suffix,{headers:{cookie}});
  const original=globalThis.fetch;
  try {
    let calls=0;
    globalThis.fetch=async()=>{calls++;return Response.json({error:'Connexion requise'},{status:401});};
    let response=await proxy(request('auth/session?passive=1'));
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{ok:false});
    assert.match(response.headers.get('cache-control'),/no-store/);
    assert.equal(calls,0);
    response=await proxy(request('auth/session?passive=1','__Host-am_site_admin=expired'));
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{ok:false});
    assert.equal(calls,1);
    assert.equal((await proxy(request('double/admin/blog?passive=1'))).status,401);
    assert.equal((await proxy(request('auth/session'))).status,401);
    globalThis.fetch=async()=>Response.json({ok:true});
    assert.deepEqual(await (await proxy(request('auth/session?passive=1','__Host-am_site_admin=verified'))).json(),{ok:true});
  }finally{globalThis.fetch=original;}
});
