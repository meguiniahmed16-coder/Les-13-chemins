import test from 'node:test';
import assert from 'node:assert/strict';
import {firstGiftId,giftOne,isGifted,giftCount,displayGift,initialGiftPending} from './lib/don.mjs';
import {normalize,seed,project,origin} from './model.mjs';
import {renderCards} from '../netlify/edge-functions/catalogue-bois.js';
import proxy from './proxy.mjs';
const piece = {...seed,legacy:false,id:crypto.randomUUID(),revision:1,state:'published',variants:[{id:'unique',label:'Pièce unique',stock:2}],photos:seed.photos};
test('Un don retire une unité, garde le prix et la fiche publiée sans faux paiement',()=>{
 let record=giftOne(piece,'unique');assert.equal(record.variants[0].stock,1);assert.equal(giftCount(record),1);assert.equal(isGifted(record),false);assert.equal(record.price,piece.price);assert.equal(record.state,'published');
 record=giftOne(record,'unique');assert.equal(record.variants[0].stock,0);assert.equal(giftCount(record),2);assert.equal(isGifted(record),true);
 const normalized=normalize(record,'published');const saved=project({id:piece.id,state:'published',revision:2,data:JSON.stringify(normalized)},[],false);
 assert.equal(saved.variants[0].stock,0);assert.ok(isGifted(saved));assert.equal(displayGift(saved).gifted,true);assert.ok(isGifted(displayGift(saved)));
 assert.throws(()=>giftOne(saved,'unique'));
 assert.throws(()=>giftOne({...piece,variants:[{...piece.variants[0],stock:1,held:1}]},'unique'));
 assert.equal(isGifted({...piece,variants:[{...piece.variants[0],stock:0}]}),false);
});
test('Le premier chapelet reste exposé avec prix et achat inactif',()=>{
 const p={...piece,id:firstGiftId,title:'Chapelet aux roses rouges',variants:[{id:'unique',stock:1,label:'Pièce unique'}]};assert.ok(initialGiftPending(p));assert.equal(displayGift(p).variants[0].stock,0);assert.equal(p.variants[0].stock,1);
 const html=renderCards([p]);assert.match(html,/DONNÉ/);assert.match(html,/disabled>Donné · indisponible/);assert.match(html,/39\s*€/);assert.match(html,/chapelet-aux-roses-rouges/);
 assert.equal(initialGiftPending({...p,revision:2}),false);
});
test('Le proxy empêche la création ou la reprise d’une commande du chapelet donné',async t=>{
 const fake=t.mock.method(globalThis,'fetch',async()=>{throw Error('ne doit pas atteindre Stripe ou le service');});
 for(const path of ['checkout','reservation']){
 const r=await proxy(new Request(origin+'/api/creations/'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({piece:firstGiftId,id:crypto.randomUUID()})}));assert.equal(r.status,409);assert.match((await r.json()).error,/donnée/);
 }assert.equal(fake.mock.calls.length,0);
});
