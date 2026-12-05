import test from 'node:test';
import assert from 'node:assert/strict';
import {availableRings,checkoutURL,photoURL} from './plateau-bois.js';
const p={id:'santal-rose',price:3900,category:'Bague',variants:[{stock:1}]};
test('le plateau suit le stock réel et ignore les objets autres que les bagues',()=>{
 assert.deepEqual(availableRings([p,{...p,category:'Chapelet'},{...p,variants:[{stock:0,reserved:1}]},null]),[p]);
 assert.equal(availableRings([p]).length,1);
});
test('les adresses restent locales et la commande vise une seule bague',()=>{
 assert.equal(checkoutURL(p.id),'/l-odeur-du-bois.html?depuis=salon&piece=santal-rose#commander-santal-rose');
 assert.equal(checkoutURL('https://example.com'), '');
 assert.equal(photoURL('//example.com/test.webp'), '');
 assert.equal(photoURL('/assets/atelier/bague-sur-letabli.webp'),'/assets/atelier/bague-sur-letabli.webp');
});
test('le parcours du bois relie la boutique au récit et distingue l’étape actuelle',async()=>{
 const {readFileSync}=await import('node:fs');
 const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
 const section=read('carte.html').match(/<section id="chemin-du-bois"[\s\S]+?<\/section>/)[0];
 assert.match(section,/Poitiers[\s\S]+Pyrénées[\s\S]+La Rochelle · Le Marucca[\s\S]+Hors du manuscrit[\s\S]+Hyères/);
 for(const id of ['poi','rochelle','lac'])assert.match(section,new RegExp('ville='+id));
 for(const page of ['jeu.html','l-odeur-du-bois.html'])assert.match(read(page),/carte\.html#chemin-du-bois/);
 assert.doesNotMatch(section,/commander-|Acheter/);
});
