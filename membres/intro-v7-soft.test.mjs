import test from 'node:test';
import assert from 'node:assert/strict';
import {approach,softenNeck} from './intro-v7-soft.js';
import * as T from 'three';
for(const [id,yaw,heading,final,distance,scale] of [
 ['Ahmed',Math.PI/2,.543218,2.443816,.725744,1.075],
 ['Marianne',-Math.PI/2,-.50210,-2.443816,.69382,1.04]
]){
 test(id+' · continuous turns and planted steps to the chair',()=>{
  let last=null;
  const fixed=new Map();
  for(let t=1200;t<=5350;t+=5){
   const f=approach(t,yaw,heading,final,distance,scale);
   assert.ok(f.progress>=0 && f.progress<=1);
   if(last){
    assert.ok(f.progress>=last.progress-1e-8 && f.progress-last.progress<.004);
    assert.ok(Math.abs(f.yaw-last.yaw)<.014);
    assert.ok(Math.abs(f.flow.rotation-last.flow.rotation)<.04);
   }
   for(const foot of f.footwork.feet){
    if(!foot.planted){fixed.delete(foot.side);continue;}
    const v=new T.Vector3(...foot.point).multiplyScalar(scale/100).applyAxisAngle(new T.Vector3(0,1,0),f.yaw);
    v.x+=Math.sin(heading)*distance*f.progress;
    v.z+=Math.cos(heading)*distance*f.progress;
    if(fixed.has(foot.side))assert.ok(v.distanceTo(fixed.get(foot.side))<1e-6);
    fixed.set(foot.side,v);
   }
   last=f;
  }
  assert.ok(Math.abs(last.yaw-final)<1e-6);
  assert.equal(last.progress,1);
  assert.equal(last.strength,0);
 });
}
test('Both materials of the neckline preserve the preceding shader hooks',()=>{
 for(const useMap of [true,false]){
  const m=new T.MeshStandardMaterial();if(useMap)m.map=new T.Texture();else m.name='peau_cou';
  const o=new T.SkinnedMesh(new T.BufferGeometry(),m);
  m.onBeforeCompile=shader=>{shader.uniforms.previous=true;};
  softenNeck(o,'f');
  const shader={...T.ShaderLib.standard,uniforms:{}};m.onBeforeCompile(shader);
  assert.ok(shader.uniforms.previous);
  assert.ok(shader.fragmentShader.includes('collarSoftness=softZone;'));
  assert.ok(shader.vertexShader.includes('vSalonRest=position;'));
 }
});
