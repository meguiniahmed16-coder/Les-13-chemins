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
test('a focused product exposes its own social card, never the featured ring',async()=>{
 const id='e41e50c0-f205-48ae-9377-3aba337c05b4';
 const pic='0a2836e6-5d16-4981-9d1e-dee0d7b2689d.webp';
 const path='/l-odeur-du-bois.html?vue=piece&piece='+id;
 const published={...piece,id,title:'Boucles « Roses & bois »',description:'En olivier, avec roses rouges.',photos:[{src:'/media/'+pic,caption:'Boucles en olivier'}]};
 const r=await buildResponse(new Request(site+path),context,async()=>Response.json({pieces:[piece,published]}));
 const head=(await r.text()).split('</head>')[0];
 assert.match(head,/property="og:title" content="Boucles « Roses &amp; bois »"/);
 assert.match(head,/property="og:description" content="En olivier, avec roses rouges."/);
 assert.ok(head.includes('property="og:image" content="'+site+'/api/creations/media/'+pic+'"'));
 assert.ok(head.includes('property="og:url" content="'+site+path.replace('&','&amp;')+'"'));
 assert.equal(head.split('property="og:image"').length,2);
 assert.doesNotMatch(head,/bague-chene-vert-partage|og:image:width/);
 const offline=await buildResponse(new Request(site+path),context,async()=>Response.error());
 const offlineHead=(await offline.text()).split('</head>')[0];
 assert.doesNotMatch(offlineHead,/property="og:image"/);
 assert.match(offlineHead,/name="robots" content="noindex"/);
});

test('the old pouch sharing link redirects once and preserves attribution, not functional flows',async()=>{
 const id='2663c360-2b0a-472e-9e7c-c0b73e708212';
 const path='/l-odeur-du-bois.html',params='piece='+id+'&utm_source=facebook';
 for(const route of [path,'/l-odeur-du-bois','/l-odeur-du-bois/']){
  const r=await buildResponse(new Request(site+route+'?'+params),{});
  assert.equal(r.status,301);
  assert.equal(r.headers.get('location'),site+path+'?vue=piece&'+params);
 }
 const fetchCatalog=async()=>Response.json({pieces:[{...piece,id,title:'Pochette cousue main'}]});
 for(const query of ['vue=piece&'+params,'depuis=salon&'+params,'commande=retour&'+params,'piece='+id+'&piece='+id,'piece=e41e50c0-f205-48ae-9377-3aba337c05b4']){
  const r=await buildResponse(new Request(site+path+'?'+query),context,fetchCatalog);
  assert.equal(r.status,200);
 }
});

test('focused new products expose current price, photo and net sellable stock to search',async()=>{
 const id='e41e50c0-f205-48ae-9377-3aba337c05b4',path='/l-odeur-du-bois.html?vue=piece&piece='+id;
 const readProduct=html=>[...html.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g)].map(([,data])=>JSON.parse(data)).filter(data=>data['@type']==='Product');
 for(const [stock,reserved,expected] of [[1,false,'InStock'],[0,true,'OutOfStock'],[0,false,'OutOfStock']]){
  const item={...piece,id,title:'Boucles en olivier',price:5230,description:'Roses rouges </script>.',variants:[{id:'one',stock,reserved}]};
  const get=async()=>Response.json({pieces:[item]});
  const html=await (await buildResponse(new Request(site+path),context,get)).text();
  const products=readProduct(html);
  assert.equal(products.length,1);
  assert.deepEqual(products[0].offers,{'@type':'Offer',url:site+path,price:'52.30',priceCurrency:'EUR',availability:'https://schema.org/'+expected});
  assert.deepEqual(products[0].image,[site+'/assets/atelier/bague-sur-letabli.webp']);
  assert.equal(products[0].description,item.description);
  assert.ok(html.includes(stock?'Disponible':reserved?'Pièce réservée pour un paiement en cours.':'Épuisé'));
  assert.doesNotMatch(html,/"@type":"ItemList"/);
  for(const entry of ['/l-odeur-du-bois.html','/l-odeur-du-bois.html?depuis=salon&piece='+id,path+'&commande=retour']){
   const other=await (await buildResponse(new Request(site+entry),context,get)).text();
   assert.deepEqual(readProduct(other),[]);
  }
 }
});
