import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const data=JSON.parse(read('atlas-repertoire.json'));
const profiles=JSON.parse(read('atlas-continuites.json'));
const map={getContainer:()=>({}),project:([lat,lng])=>({x:lng,y:lat,add:([x,y])=>[lng+x,lat+y]}),unproject:p=>p,distance:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])*100000};
const L={};const window={L,TreizeAtlasPersonnages:{normal:s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}};
vm.runInNewContext(read('atlas-rencontres-ville.js'),{window,map,L,location:{search:''},URLSearchParams});
const C=window.TreizeCityMeetings;
test('progressive city layers use stable, distinct illustrative positions and actual identities',()=>{
 for(const [id,count] of [['roche',3],['sar',6],['strasbourg',24],['rochelle',41]]){
  const city=data.cities.find(c=>c.id===id),people=data.people.filter(p=>p.places.some(x=>x.city===id));
  assert.equal(people.length,count);const locations=C.locs(people,city),again=C.locs(people,city);
  assert.equal(new Set(locations.map(x=>x.person.id)).size,count);assert.equal(JSON.stringify(locations),JSON.stringify(again));
  for(let i=0;i<locations.length;i++)for(let j=i+1;j<locations.length;j++){
   const a=locations[i].pos,b=locations[j].pos;assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>=24);
  }
 }
 assert.equal(C.cityFor(data,{lieu:'Paris — place des Fêtes'}).id,'paris');assert.equal(C.cityFor(data,{lieu:'La Roche-sur-Foron'}).id,'roche');
 assert.equal(C.towns.a410,'roche');assert.equal(Object.keys(C.towns).length,11);
});
test('400 compact portrait tiles and continuity records are available',()=>{
 for(let id=1;id<=400;id++)assert.ok(profiles[id]?.length);
 for(let i=1;i<=4;i++){const b=readFileSync(new URL(`assets/atlas/portraits-${i}.webp`,import.meta.url));assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length<400000);}
 assert.ok(read('carte.html').includes('atlas-rencontres-ville.js'));assert.ok(read('chemins-atlas.js').includes('cm.open(cityKey,{preserveDetail:true})'));
});

test('Paris groups reflect only named public places, with an explicit unlocated drawer',()=>{
 const people=data.people.filter(p=>p.places.some(x=>x.city==='paris'));const {sites,unknown}=C.parisGroups(people);
 assert.equal(people.length,54);assert.equal(sites.length,10);assert.equal(unknown.length,26);
 assert.equal(new Set([...sites.flatMap(s=>s.people),...unknown].map(p=>p.id)).size,54);
 for(const site of sites){assert(site.people.every(p=>p.places.some(x=>x.city==='paris'&&site.places.includes(x.place))));const points=C.parisSpots(site);assert.equal(points.length,site.people.length);assert.equal(JSON.stringify(points),JSON.stringify(C.parisSpots(site)));assert.equal(new Set(points.map(x=>JSON.stringify(x.pos))).size,points.length);for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){const a=points[i].pos,b=points[j].pos;assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>=24);}}
 assert.equal(sites.find(s=>s.id==='montmartre').people.length,4);assert.equal(sites.find(s=>s.id==='pierre-leroux').people.length,3);assert.equal(sites.find(s=>s.id==='theatre').people.length,9);
 assert.ok(sites.find(s=>s.id==='pierre-leroux').coords[0]>48.849&&sites.find(s=>s.id==='pierre-leroux').coords[0]<48.85);
});

test('all populated city layouts are irregular, stable and remain separated',()=>{
 for(const city of data.cities.filter(c=>c.coords&&c.id!=='paris')){
  const people=data.people.filter(p=>p.places.some(x=>x.city===city.id));
  if(!people.length)continue;
  const points=C.locs(people,city);assert.equal(points.length,people.length);
  assert.equal(JSON.stringify(points),JSON.stringify(C.locs(people,city)));
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    const a=points[i].pos,b=points[j].pos;assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>=24,city.id);
  }
  if(points.length>=4){
   const spans=points.map(p=>p.pos);
   assert.ok(new Set(spans.map(p=>Math.round(p[0]/4))).size>=Math.min(points.length,3),city.id+' x');
   assert.ok(new Set(spans.map(p=>Math.round(p[1]/4))).size>=Math.min(points.length,3),city.id+' y');
  }
 }
});
