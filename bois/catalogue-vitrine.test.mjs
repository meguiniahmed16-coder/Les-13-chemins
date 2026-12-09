import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildResponse} from '../netlify/edge-functions/catalogue-bois.js';
const source=await readFile(new URL('../l-odeur-du-bois.html',import.meta.url),'utf8');
const site='https://tectonique-des-ames.com';
const context={next:()=>new Response(source,{headers:{'content-type':'text/html'}})};
const piece={id:'santal-rose',title:'Bague en santal rose',description:'Un anneau <artisanal>.',price:3900,photos:[{src:'/assets/atelier/bague-sur-letabli.webp'}]};
test('every dedicated entry already has a description and indicative price in fallback HTML',()=>{
 assert.equal([...source.matchAll(/data-vitrine-piece=/g)].length,6);
 assert.match(source,/Bague en chêne vert et laiton<\/a><\/h2>[\s\S]*?anneau large[\s\S]*?42\s*€/);
 assert.match(source,/alt="Bague en santal rose posée sur un bloc de bois, au milieu des copeaux\."/);
 assert.doesNotMatch(source,/catalogue complet est momentanément indisponible/);
});
test('public worker replaces snapshot, safely escaping text, retaining one source of prices',async()=>{
 const r=await buildResponse(new Request(site+'/l-odeur-du-bois.html'),context,async()=>Response.json({pieces:[piece]}));
 const html=await r.text();
 assert.equal(r.headers.get('x-bois-catalogue'),'live');
 assert.equal([...html.matchAll(/data-vitrine-piece=/g)].length,1);
 assert.match(html,/&lt;artisanal&gt;/);
 assert.doesNotMatch(html,/dernier prix affiché/);
});
test('worker failure leaves the readable catalogue and no false stock or checkout promises',async()=>{
 const r=await buildResponse(new Request(site+'/l-odeur-du-bois.html'),context,async()=>new Response(null,{status:503}));
 assert.equal(r.headers.get('x-bois-catalogue'),'vitrine');
 assert.equal(await r.text(),source);
});
test('focused links still select the right piece, and both aliases preserve query params',async()=>{
 const query='?vue=piece&piece=santal-rose';
 for(const path of ['/l-odeur-du-bois','/l-odeur-du-bois/']){
  const r=await buildResponse(new Request(site+path+query),{});
  assert.equal(r.status,301);
  assert.equal(r.headers.get('location'),site+'/l-odeur-du-bois.html'+query);
 }
 const r=await buildResponse(new Request(site+'/l-odeur-du-bois.html'+query),context,async()=>Response.json({pieces:[piece,{...piece,id:'9d49e9e3-3506-439f-a2c8-409e9cf35d9a'}]}));
 const html=await r.text();
 assert.equal([...html.matchAll(/data-vitrine-piece=/g)].length,1);
 assert.match(html,/data-vitrine-piece="santal-rose"/);
});
test('new creations get a clickable image, title and direct detail link; existing routes are kept',async()=>{
 const id='e41e50c0-f205-48ae-9377-3aba337c05b4';
 const fetchCatalog=async()=>Response.json({pieces:[piece,{...piece,id,title:'Boucles en olivier'}]});
 const list=await buildResponse(new Request(site+'/l-odeur-du-bois.html'),context,fetchCatalog);
 const html=await list.text();
 const href='/l-odeur-du-bois.html?vue=piece&amp;piece='+id;
 assert.equal(html.split('href="'+href+'"').length-1,3);
 assert.match(html,/href="\/boutique\/santal-rose"/);
 const detail=await buildResponse(new Request(site+href.replace('&amp;','&')),context,fetchCatalog);
 const page=await detail.text();
 assert.match(page,/Boucles en olivier/);
 assert.doesNotMatch(page,/Voir la fiche de la pièce|Bague en santal rose<\/a>/);
});
