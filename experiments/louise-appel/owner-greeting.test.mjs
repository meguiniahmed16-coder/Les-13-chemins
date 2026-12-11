import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confirmedGreetingOwner,ownerGreetingClip} from './owner-greeting.mjs';

test('le bonjour audio réutilise la session vérifiée du site, sans générer de voix',async()=>{
 const signal=new AbortController().signal;
 const source=async(url,init)=>{
  assert.equal(url,'/api/atelier/auth/session?passive=1');
  assert.equal(init.credentials,'same-origin');
  assert.equal(init.signal,signal);
  return Response.json({ok:true,username:'admin'});
 };
 assert.equal(await confirmedGreetingOwner(source,signal),true);
 assert.match(ownerGreetingClip,/bonjour-pere\.mp3/);
 assert.equal(await confirmedGreetingOwner(async()=>Response.json({ok:true,username:'membre'}),signal),false);
 assert.equal(await confirmedGreetingOwner(async()=>Response.json({ok:false}),signal),false);
 assert.equal(await confirmedGreetingOwner(async()=>new Response('indisponible',{status:503}),signal),false);
});
