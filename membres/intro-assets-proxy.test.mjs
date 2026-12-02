import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler from './intro-assets-proxy.mjs';

const origin='https://tectonique-des-ames.com';
const version='20261202T000000Z-0123456789ab';
const path='/api/intro-private/atelier-163/sauvegardes/'+version;

for(const view of ['atelier','portraits']){
  test('navigation privée vers '+view+' avec retour après connexion',async()=>{
    const request=new Request(origin+path+'?vue='+view,{headers:{accept:'text/html'}});
    const response=await handler(request);
    assert.equal(response.status,303);
    const login=new URL(response.headers.get('location'));
    assert.equal(login.origin,origin);
    assert.equal(login.pathname,'/admin-blog.html');
    assert.deepEqual(Object.fromEntries(login.searchParams),{view:'demenagement',version,vue:view});
    assert.match(response.headers.get('cache-control'),/no-store/);
  });
}

test('la scène, le manifeste et les requêtes de données conservent le statut de session',async()=>{
  for(const query of ['vue=scene','manifeste=1','bloc=0','vue=atelier']){
    const result=await handler(new Request(origin+path+'?'+query,{headers:{accept:'*/*'}}));
    assert.equal(result.status,401);assert.equal(result.headers.get('location'),null);
  }
});

test('une session expirée renvoie aussi le navigateur à la connexion',async(t)=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:401}));
  const response=await handler(new Request(origin+path+'?vue=atelier',{headers:{'sec-fetch-mode':'navigate',cookie:'__Host-am_site_admin=test-expire'}}));
  assert.equal(response.status,303);
});
