import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {gunzipSync, gzipSync} from 'node:zlib';
import {Vector3} from 'three';
import {loadAccueilActor} from './duo-accueil.js';

// Keep the real positions, skin, morph targets and hierarchy. A headless loader
// can evaluate their deformation without a browser image decoder.
async function geometryResponse(name) {
 const dir=new URL('../assets-source/duo-accueil/'+name+'/',import.meta.url);
 const parts=(await readdir(dir)).filter(p=>p.endsWith('.gzpart')).sort();
 const source=gunzipSync(Buffer.concat(await Promise.all(parts.map(p=>readFile(new URL(p,dir))))));
 const jsonEnd=20+source.readUInt32LE(12);
 const model=JSON.parse(source.subarray(20,jsonEnd));
 delete model.images;delete model.textures;delete model.materials;
 for(const mesh of model.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 const json=Buffer.from(JSON.stringify(model));
 const padded=Buffer.alloc(Math.ceil(json.length/4)*4,0x20);
 json.copy(padded);
 const header=Buffer.from(source.subarray(0,20));
 header.writeUInt32LE(20+padded.length+source.length-jsonEnd,8);
 header.writeUInt32LE(padded.length,12);
 return new Response(gzipSync(Buffer.concat([header,padded,source.subarray(jsonEnd)])));
}

function toothPoints(mesh) {
 const positions=mesh.geometry.attributes.position;
 let front=0;
 for(let i=1;i<positions.count;i++)if(positions.getZ(i)>positions.getZ(front))front=i;
 return [0,front,positions.count-1].map(index=>mesh.getVertexPosition(index,new Vector3()).applyMatrix4(mesh.matrixWorld));
}

function assertRigidEyes(actor){
 const group=actor.body.getObjectByName('portrait-5'),[white,iris]=group.children.filter(o=>o.isMesh);
 const points=()=>[white,iris].map(mesh=>mesh.getVertexPosition(0,new Vector3()).applyMatrix4(mesh.matrixWorld));
 const before=points();
 for(let i=0;i<40;i++)actor.pose(0,{time:2.5,attention:{yaw:.65,pitch:.06,dt:1/60}});
 actor.speak();actor.root.updateMatrixWorld(true);
 const after=points();
 assert.ok(Math.abs(before[0].distanceTo(before[1])-after[0].distanceTo(after[1]))<.00002,'The iris stays on the same globe during a glance');
 const globe=iris.skeleton.bones.find(b=>b.name.includes('Globe_oculaire_D'));
 assert.ok(globe && Math.abs(globe.quaternion.y)>.015,'The optical joint turns');
 actor.pose(0,{time:2.5});actor.speak();actor.root.updateMatrixWorld(true);
}

function assertContinuousLipSurface(actor){
 const surfaces=[];
 actor.body.getObjectByName('portrait-2').traverse(mesh=>{if(mesh.isMesh)surfaces.push(mesh);});
 assert.ok(surfaces.length>0);
 for(const lips of surfaces){
  const surface=open=>{
   actor.speak(open,open*.32,0,{round:open*.1,teeth:open*.4});
   actor.root.updateMatrixWorld(true);
   return Array.from({length:lips.geometry.attributes.position.count},(_,i)=>lips.getVertexPosition(i,new Vector3()));
  };
  const closed=surface(0),opened=surface(.68),indices=lips.geometry.index.array;
  for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
   const a=indices[i+k],b=indices[i+(k+1)%3];
   const length=closed[a].distanceTo(closed[b]);
   if(length<=.003)assert.ok(opened[a].distanceTo(opened[b])-length<.004,'A short lip edge must not stretch across the teeth');
  }
 }
 actor.speak();actor.root.updateMatrixWorld(true);
}

function assertNeckDeformation(actor, neck) {
 const {position, skinWeight} = neck.geometry.attributes;
 const sample = [];
 for (let i = 0; i < position.count; i++) {
  const y = position.getY(i);
  if (y < 1.388 || y > 1.412) continue;
  assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i)
   + skinWeight.getZ(i) + skinWeight.getW(i) - 1) < .002);
  sample.push(i);
 }
 assert.ok(sample.length > 100);
 const neutral = new Map(sample.map(i => [i, neck.getVertexPosition(i, new Vector3())]));
 const indices = neck.geometry.index.array;
 for (const yaw of [-.72, .72]) {
  for (let i = 0; i < 55; i++) actor.pose(0, {time: 2.5, attention: {yaw, pitch: .08, dt: 1/60}});
  const turned = new Map(sample.map(i => [i, neck.getVertexPosition(i, new Vector3())]));
  for (let i = 0; i < indices.length; i += 3) {
   for (let j = 0; j < 3; j++) {
    const a = indices[i + j], b = indices[i + (j + 1) % 3];
    if (!neutral.has(a) || !neutral.has(b)) continue;
    const length = neutral.get(a).distanceTo(neutral.get(b));
    if (length > .001 && length < .006) {
     assert.ok(turned.get(a).distanceTo(turned.get(b)) - length < .0025,
      'Short neck edges stay close under a head turn');
    }
   }
  }
 }
 actor.pose(0,{time:2.5});
}

test('both published actors have the same facial joints and a hinged lower dental arch',async t=>{
 const poses=await readFile(new URL('./v27/poses.json',import.meta.url));
 t.mock.method(globalThis,'fetch',async url=>{
  if(url.endsWith('/poses.json'))return new Response(poses);
  const match=/\/(ahmed|rose)-[a-f0-9]+\.bin$/.exec(url);
  assert.ok(match,url);return geometryResponse(match[1]);
 });
 let firstSkeleton;
 for(const id of ['m','f']){
  const actor=await loadAccueilActor(id);
  actor.pose(0,{time:2.5});
  assertRigidEyes(actor);
  const lower=actor.body.getObjectByName('portrait-8');
  const upper=actor.body.getObjectByName('portrait-9');
  const bones=lower.skeleton.bones.map(b=>b.name).sort();
  assert.equal(bones.length,54);
  if(firstSkeleton)assert.deepEqual(bones,firstSkeleton);
  firstSkeleton=bones;
  if(id==='f')assertContinuousLipSurface(actor);
  const neck=actor.body.getObjectByName('nuque-13');
  assertNeckDeformation(actor, neck);
  for(const bone of upper.skeleton.bones)assert.ok(neck.skeleton.bones.includes(bone),'The neck and face must share the same live bones');
  const closed=toothPoints(lower),fixed=toothPoints(upper);
  actor.speak(.72,.2,0,{round:.3});actor.root.updateMatrixWorld(true);
  const open=toothPoints(lower),still=toothPoints(upper);
  assert.ok(open[1].y<closed[1].y-.006,'The front incisors descend as the jaw opens');
  for(let i=0;i<closed.length;i++){
   assert.ok(fixed[i].distanceTo(still[i])<.00005,'The upper arch stays on the skull');
   assert.ok(open[i].distanceTo(closed[i])>.003,'The lower arch moves with the jaw');
   assert.ok(Math.abs(open[i].distanceTo(open[0])-closed[i].distanceTo(closed[0]))<.00005,'The teeth move as a rigid arch');
  }
  actor.speak();actor.root.updateMatrixWorld(true);
  assert.ok(toothPoints(lower).every((p,i)=>p.distanceTo(closed[i])<.00005),'The relaxed bite is repeatable');
 }
});
