import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const urls={m:'/assets/membres/intro-ahmed-duo-v2.glb',f:'/assets/membres/intro-marianne-duo-v2.glb'};
const hipsRef=new T.Vector3(0,.858,-.021), ankleRef=new T.Vector3();
const axis=new T.Vector3(1,0,0);
export async function makeOpeningDouble(actor){
 const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(urls[actor.id]);
 const mesh=gltf.scene,outer=new T.Group();
 const bone=name=>{
  const b=mesh.getObjectByName(name);
  if(!b?.isBone)throw Error('Articulation du nouveau modèle manquante : '+name);
  return b;
 };
 const pelvis=bone('hips'), head=bone('head'), jaw=bone('jaw');
 const links=[
  ['hips',0],['spine',0],['chest',14],['neck',14],['head',1],
  ['upperarmR',2],['forearmR',3],['handR',4],['upperarmL',5],['forearmL',6],['handL',7]
 ].map(([name,i])=>({b:bone(name),i}));
 const legs=['R','L'].map((side,i)=>({
  thigh:bone('thigh'+side),shin:bone('shin'+side),foot:bone('foot'+side),
  first:8+i*3,side:side==='R'?-1:1
 }));
 const k=actor.id==='m'?1.68:1.60;
 outer.scale.setScalar(k);outer.add(mesh);
 outer.updateMatrixWorld(true);
 const invWorld=new T.Matrix4().copy(outer.matrixWorld).invert();
 const pos=(b,out)=>out.setFromMatrixPosition(b.matrixWorld).applyMatrix4(invWorld);
 const restHip=pos(pelvis,new T.Vector3());
 const jawRest=jaw.quaternion.clone();
 const rotations=Array.from({length:15},()=>new T.Quaternion());
 const transforms=Array.from({length:15},()=>new T.Matrix4());
 const qRoot=new T.Quaternion(),parentQ=new T.Quaternion(),resultQ=new T.Quaternion(),swing=new T.Quaternion(),delta=new T.Quaternion();
 const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3(),pole=new T.Vector3(),firstDir=new T.Vector3(),secondDir=new T.Vector3();
 const hipTarget=new T.Vector3();
 for(const l of legs){
  l.restFoot=pos(l.foot,new T.Vector3());
  l.a=l.shin.position.length();l.b=l.foot.position.length();
  l.firstDir=l.shin.position.clone().normalize();l.secondDir=l.foot.position.clone().normalize();
 }
 const marker=new T.Object3D();
 marker.position.set(0,actor.id==='m'?.085:.064,.038);head.add(marker);
 const originalMarker=actor.previewHead;
 mesh.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
 function orient(b,q){
  b.parent.getWorldQuaternion(parentQ);
  b.quaternion.copy(parentQ.invert().multiply(qRoot).multiply(q));
  b.updateWorldMatrix(false,true);
 }
 function pose(matrices){
  if(!outer.visible)return;
  actor.root.updateWorldMatrix(true,false);outer.updateWorldMatrix(true,true);
  invWorld.copy(outer.matrixWorld).invert();outer.getWorldQuaternion(qRoot);
  for(let i=0;i<15;i++)rotations[i].setFromRotationMatrix(transforms[i].fromArray(matrices,16*i));
  const sit=T.MathUtils.clamp(actor.sit||0,0,1);
  hipTarget.copy(hipsRef).applyMatrix4(transforms[0]);
  const offset=restHip.y-.858/k;
  // Keep the taller pelvis over its own legs when standing, and meet the
  // authored chair height when seated. All limbs retain their source lengths.
  pelvis.position.set(restHip.x+hipTarget.x/k,hipTarget.y/k+offset*(1-sit)+.012*sit,restHip.z+(hipTarget.z-hipsRef.z)/k);
  pelvis.updateWorldMatrix(false,true);
  for(const {b,i} of links)orient(b,rotations[i]);
  for(const l of legs){
   pos(l.thigh,A);
   ankleRef.set(l.side*.157455,.078552,-.018594).applyMatrix4(transforms[l.first+2]);
   B.copy(l.restFoot).addScaledVector(ankleRef,1/k);
   B.x-=l.side*.157455/k*(1-.38*sit);
   B.y-=.078552/k;
   B.z+=.018594/k;
   D.subVectors(B,A);const distance=Math.max(.001,D.length());D.divideScalar(distance);
   const length=T.MathUtils.clamp(distance,Math.abs(l.a-l.b)+.0001,l.a+l.b-.0001);
   const along=(l.a*l.a-l.b*l.b+length*length)/(2*length);
   pole.set(l.side*.09,0,1);pole.addScaledVector(D,-pole.dot(D)).normalize();
   C.copy(A).addScaledVector(D,along).addScaledVector(pole,Math.sqrt(Math.max(0,l.a*l.a-along*along)));
   B.copy(A).addScaledVector(D,length);
   firstDir.subVectors(C,A).normalize();secondDir.subVectors(B,C).normalize();
   orient(l.thigh,swing.setFromUnitVectors(l.firstDir,firstDir));
   orient(l.shin,swing.setFromUnitVectors(l.secondDir,secondDir));
   orient(l.foot,rotations[l.first+2]);
  }
 }
 function show(wanted){
  outer.visible=wanted;actor.body.visible=!wanted;actor.previewHead=wanted?marker:originalMarker;
 }
 function speak(open){
  if(outer.visible)jaw.quaternion.copy(jawRest).multiply(delta.setFromAxisAngle(axis,.19*T.MathUtils.clamp(open,0,1)));
 }
 return {outer,pose,show,speak};
}
