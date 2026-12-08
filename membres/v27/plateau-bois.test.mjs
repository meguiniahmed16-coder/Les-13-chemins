import test from 'node:test';
import assert from 'node:assert/strict';
import {availablePieces,checkoutURL,photoURL,trayDisplay} from './plateau-bois.js';
import {pouchId} from './pochette-bois.js';
const p={id:'santal-rose',price:3900,category:'Bague',variants:[{stock:1}]};
test('le plateau suit le stock de toutes les créations, y compris le chapelet',()=>{
 const chapelet={...p,id:'11408b3b-908d-41fd-87b3-a4e26ac47644',category:'Chapelet artisanal'};
 assert.deepEqual(availablePieces([p,chapelet,{...p,variants:[{stock:0,reserved:1}]},null]),[p,chapelet]);
 assert.equal(availablePieces([p]).length,1);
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
 for(const id of ['poi','rochelle','hyeres'])assert.match(section,new RegExp('ville='+id));
 assert.doesNotMatch(section,/ville=lac/);
 for(const page of ['jeu.html','l-odeur-du-bois.html'])assert.match(read(page),/carte\.html#chemin-du-bois/);
 assert.doesNotMatch(section,/commander-|Acheter/);
});
test('les quatre bagues ont leur propre profil, leur photo et la bonne taille',async()=>{
 const {ringSpec}=await import('./bagues-bois.js');
 const ids=['9d49e9e3-3506-439f-a2c8-409e9cf35d9a','74e03ca2-0548-48c1-bb16-bbb1ffad4d40','santal-rose','7cac210e-723f-4bae-a901-1106556a0143'];
 const parts=ids.map(ringSpec);
 assert.deepEqual(parts.map(p=>p.circ),[60,50,50,60]);
 assert.equal(parts.filter(p=>p.brass).length,1);
 assert.equal(new Set(parts.map(p=>p.source)).size,4);
 assert.equal(new Set(parts.map(p=>[p.width,p.wall,p.crown].join(','))).size,4);
 for(const {crop:[x,y,w,h]} of parts)assert.ok(x>=0&&y>=0&&x+w<=1&&y+h<=1);
});

test('la pochette reste à côté du plateau et ne prend la place d’aucun des cinq bijoux',()=>{
 const rings=['9d49e9e3-3506-439f-a2c8-409e9cf35d9a','74e03ca2-0548-48c1-bb16-bbb1ffad4d40','santal-rose','7cac210e-723f-4bae-a901-1106556a0143'].map(id=>({...p,id}));
 const prayer={...p,id:'11408b3b-908d-41fd-87b3-a4e26ac47644',category:'Chapelet artisanal'};
 const pouch={...p,id:pouchId,price:1800,category:'Autre création'};
 const next=trayDisplay(availablePieces([pouch,...rings,prayer]));
 assert.deepEqual(next.tray,[...rings,prayer]);
 assert.equal(next.pouch.id,pouchId);
 const sold=trayDisplay(availablePieces([{...pouch,variants:[{stock:0}]},...rings,prayer]));
 assert.deepEqual(sold.tray,next.tray);
 assert.equal(sold.pouch,undefined);
});
