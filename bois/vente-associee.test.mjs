import test from 'node:test';
import assert from 'node:assert/strict';
import {pouchOffer,renderPouchOffer} from './lib/vente-associee.mjs';
import {render as ring} from './fiche-bague-chene-vert.mjs';
import {render as rings} from './fiche-bagues-50.mjs';
import {render as rosary} from './fiche-chapelet.mjs';
const published={state:'published',variants:[{label:'Pièce unique',stock:1}],photos:[{src:'/media/photo.webp',caption:'Photo'}],price:3200,title:'Une création',description:'Une pièce de l’atelier.'};
const pouch={...published,id:'2663c360-2b0a-472e-9e7c-c0b73e708212',category:'Autre création',price:1800};
const jewel={...published,id:'une-bague',category:'Bague'};
const cloneWithStock=(piece,stock,reserved=false)=>({...piece,variants:[{label:'Pièce unique',stock,reserved}]});
test('Suggests only available jewelry and uses the pouch’s current live price',()=>{
 for(const category of ['Bague','Chapelet artisanal','Boucles d’oreilles','Collier','Bracelet','Pendentif']){
  const offer=pouchOffer({...jewel,category},[{...pouch,price:1950}]);
  assert.match(offer.price,/19,50\s€/);
  assert.equal(offer.href,'/l-odeur-du-bois/pochette-bijoux-cousue-main/');
 }
 assert.equal(pouchOffer(pouch,[pouch]),null);
 assert.equal(pouchOffer({...jewel,category:'Sculpture'},[pouch]),null);
});
test('Hides the offer if either item is unavailable',()=>{
 for(const source of [[cloneWithStock(pouch,0)], [cloneWithStock(pouch,1,true)], [{...pouch,state:'draft'}], []]){
  assert.equal(pouchOffer(jewel,source),null);
 }
 assert.equal(pouchOffer(cloneWithStock(jewel,0),[pouch]),null);
});
test('Each product page shows a separate link without altering product metadata',()=>{
 const examples=[
  [ring,[jewel,false]],
  [rings,[jewel,'/boutique/bague-chene-vert-laiton',false]],
  [rings,[jewel,'/boutique/bague-noyer-noir',false]],
  [rings,[jewel,'/boutique/santal-rose',false]],
  [rosary,[{...jewel,category:'Chapelet artisanal'}]],
 ];
 for(const [render,args] of examples){
  const html=render(...args,[pouch]);
  assert.equal((html.match(/class="bois-pochette"/g)||[]).length,1);
  assert.match(html,/vendue séparément/);
  assert.match(html,/<nav class="site-nav site-responsive-nav"/);
  assert.match(html,/data-nav-section="atelier" aria-current="page"/);
  assert.match(html,/src="\/site-nav\.js\?v=20261212-menu-compact"/);
  assert.match(html,/<footer><a href="\/l-odeur-du-bois\/">Toutes les créations<\/a>/);
  assert.match(html,/property="product:price:amount" content="32\.00"/);
  assert.doesNotMatch(render(...args,[cloneWithStock(pouch,0)]),/class="bois-pochette"/);
 }
 assert.doesNotMatch(renderPouchOffer(pouchOffer(jewel,[{...pouch,photos:[{src:'//example.com/external.webp'}]}])),/<img/);
});
