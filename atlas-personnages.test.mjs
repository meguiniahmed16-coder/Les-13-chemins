import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL(file,import.meta.url),'utf8');
const {people,cities,chapters} = JSON.parse(read('atlas-repertoire.json'));
const portraits = JSON.parse(read('atlas-continuites.json'));
const byId = new Map(people.map(p=>[p.id,p]));
const cityIds = new Set(cities.map(c=>c.id));
const context = {window:{},document:{readyState:'loading',addEventListener(){}}};
vm.runInNewContext(read('atlas-personnages.js'),context);
const {cast,games} = context.window.TreizeAtlasPersonnages;

test('Les 400 numéros ouvrent un portrait complet et au moins un lieu ou une scène sans commune',()=>{
 assert.equal(people.length,400);assert.equal(Object.keys(portraits).length,400);
 assert.equal(byId.size,400);assert.equal(cityIds.size,cities.length);
 for(let n=1;n<=400;n++){
  const p=byId.get(n);assert.ok(p.name&&p.role&&portraits[n]?.length>=2);
  assert.ok(p.places.length&&p.places.every(s=>cityIds.has(s.city)&&s.pages));
  assert.ok(p.links.every(link=>byId.has(link.id)));
 }
 const onlyUnlocated=people.filter(p=>p.places.every(s=>s.city==='sans-commune'));
 assert.equal(onlyUnlocated.length,11);assert.equal(cities.find(c=>c.id==='sans-commune').coords,null);
 assert.equal(Object.keys(chapters).length,39);
 assert.equal(new Set(Object.values(chapters).flat()).size,400);
});

test('Le Christophe du lac Bleu se retrouve à Mimizan et conserve son propre portrait',()=>{
 const p=byId.get(81);assert.equal(p.name,'Christophe');
 assert.ok(['ble','mimizan'].every(c=>p.places.some(s=>s.city===c)));
 assert.ok(people.some(other=>other.name===p.name&&other.id!==p.id));
 assert.match(portraits[p.id].join(' '),/saucisse/i);
});

test('Les distributions et les compléments de chapitre référencent les mêmes fiches',()=>{
 for(const [key,[scene,chapter]] of Object.entries(games)){
  if(key==='sarajevo-v31')assert.ok(read('passages-jeux-build.mjs').includes("'sarajevo-v31/index.html'"));
  else assert.ok(read('build-public.mjs').includes("'"+key+".html'"),key);
  assert.ok(cast[scene].every(id=>byId.has(id)));
  const rest=chapters[chapter].filter(id=>!cast[scene].includes(id));
  const all=new Set([...cast[scene],...rest]);
  assert.ok(chapters[chapter].every(id=>all.has(id)));
 }
 assert.ok(cast.stoppub.includes(203)&&cast.stoppub.includes(267));
 assert.ok(chapters[7].includes(108)&&!cast.stoppub.includes(108));
});

test('Chaque carte de jeu conserve sa distribution, ses lieux du chapitre et les homonymes',()=>{
 const ctx={document:{readyState:'loading',addEventListener(){},getElementById(){return null;}}};
 ctx.window=ctx;
 for(const file of ['chemins-en-cours-data.js','atlas-personnages.js','atlas-carte.js'])vm.runInNewContext(read(file),ctx);
 const all={people,cities,chapters,byId};
 for(const [id,chapter] of Object.values(games)){
   const local=ctx.TreizeCartesPersonnages.chapterDirectory(all,{id,chapter});
   assert.deepEqual(new Set(local.people.filter(p=>p.id).map(p=>p.id)),new Set([...chapters[chapter],...cast[id]]));
   assert.equal(new Set([...local.byCity.values()].flat()).size,local.people.length);
   assert.ok(local.cities.every(c=>local.byCity.get(c.id).length));
 }
 const local=ctx.TreizeCartesPersonnages.chapterDirectory(all,{id:'stoppub',chapter:7});
 assert.ok(local.byCity.get('paris').some(p=>p.id===203&&local.present.has(p)));
 assert.ok(local.byCity.get('paris').some(p=>p.id===108&&!local.present.has(p)));
 assert.ok(!local.byCity.has('fer'));
 const salon=ctx.TreizeCartesPersonnages.chapterDirectory(all,{id:'traitre',chapter:7});
 assert.equal(salon.byCity.get('lieu-adaptation').length,6);
});

test('Hyères possède un identifiant canonique sans casser les anciens liens',()=>{
 const ctx={document:{readyState:'loading',addEventListener(){},getElementById(){return null;}}};
 ctx.window=ctx;
 for(const file of ['atlas-personnages.js','atlas-carte.js'])vm.runInNewContext(read(file),ctx);
 assert.equal(ctx.TreizeCartesPersonnages.canonicalCityId('lac'),'hyeres');
 assert.equal(ctx.TreizeCartesPersonnages.canonicalCityId('hyeres'),'hyeres');
 assert.equal(ctx.TreizeCartesPersonnages.canonicalCityId('poi'),'poi');
 assert.equal(cities.find(c=>c.id==='hyeres').name,'Hyères · La Capte');
 assert.equal(cities.some(c=>c.id==='lac'),false);
 assert.deepEqual(people.filter(p=>p.places.some(x=>x.city==='hyeres')).map(p=>p.name),['Ahmed Marie','Cécile']);
 const doc=read('carte.html');
 assert.match(doc,/ville=hyeres[^>]*>[^\n]*Voir Hyères sur la carte/);
 assert.doesNotMatch(doc,/ville=lac/);
});
