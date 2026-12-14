import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const urls={m:'/assets/membres/intro-ahmed-duo-v4.glb',f:'/assets/membres/intro-marianne-duo-v4.glb'};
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
  ['hips',0],['spine',0],['chest',14],['neck',14]
 ].map(([name,i])=>({b:bone(name),i}));
 const arms=['R','L'].map(side=>({
  upper:bone('upperarm'+side),lower:bone('forearm'+side),hand:bone('hand'+side),
  sign:side==='R'?-1:1,gesture:side==='R'?'left':'right'
 }));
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
 const hipTarget=new T.Vector3(),armPole=new T.Vector3(),safeHead=new T.Quaternion(),headEuler=new T.Euler(0,0,0,'YXZ');
 for(const limb of arms){
  limb.restUpper=pos(limb.upper,new T.Vector3());
  limb.restOffset=pos(limb.hand,new T.Vector3()).sub(limb.restUpper);
  limb.a=limb.lower.position.length();limb.b=limb.hand.position.length();
  limb.first=limb.lower.position.clone().normalize();limb.second=limb.hand.position.clone().normalize();
 }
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
 function solveArms(sit,g){
  const gesture=g.poseGesture||{},gait=g.gait;
  for(const limb of arms){
   const {sign}=limb,lift=T.MathUtils.clamp(Number(gesture[limb.gesture])||0,0,1);
   const walk=(gait?.strength||0)*Math.sin((gait?.phase||0)*2*Math.PI)*sign;
   pos(limb.upper,A);
   // Direct the wrists in this model's own proportions, not the old rig's
   // orientations. Each hand stays on its own side, clear of the coat.
   B.copy(limb.restOffset);
   B.x=T.MathUtils.lerp(B.x,sign*.104,sit);
   B.y=T.MathUtils.lerp(B.y,-.226,sit)+lift*(.060-.020*sit);
   B.z=T.MathUtils.lerp(B.z,.142,sit)+lift*.126+walk*.030;
   B.x+=sign*.025*lift;
   D.copy(B).normalize();const length=T.MathUtils.clamp(B.length(),Math.abs(limb.a-limb.b)+.0001,limb.a+limb.b-.0001);
   const along=(limb.a*limb.a-limb.b*limb.b+length*length)/(2*length);
   // At rest use the direction already present in the model; move toward a
   // stable outward elbow only during gestures and when sitting.
   armPole.copy(limb.first).lerp(pole.set(sign*.47,-.10,-.87),T.MathUtils.clamp(.12+.68*lift+.72*sit,0,1));
   armPole.addScaledVector(D,-armPole.dot(D)).normalize();
   C.copy(D).multiplyScalar(along).addScaledVector(armPole,Math.sqrt(Math.max(0,limb.a*limb.a-along*along)));
   B.copy(D).multiplyScalar(length);
   firstDir.copy(C).normalize();secondDir.subVectors(B,C).normalize();
   orient(limb.upper,swing.setFromUnitVectors(limb.first,firstDir));
   orient(limb.lower,swing.setFromUnitVectors(limb.second,secondDir));
   orient(limb.hand,resultQ.copy(swing).slerp(rotations[14],.13));
  }
 }
 function pose(matrices,g={}){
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
  headEuler.setFromQuaternion(rotations[1],'YXZ');
  headEuler.x=T.MathUtils.clamp(headEuler.x,-.20,.20);
  headEuler.y=T.MathUtils.clamp(headEuler.y,-.55,.55);
  headEuler.z=T.MathUtils.clamp(headEuler.z,-.09,.09);
  orient(head,safeHead.setFromEuler(headEuler));
  solveArms(sit,g);
  for(const l of legs){
   pos(l.thigh,A);
   ankleRef.set(l.side*.157455,.078552,-.018594).applyMatrix4(transforms[l.first+2]);
   B.copy(l.restFoot).addScaledVector(ankleRef,1/k);
   B.x-=l.side*.157455/k*(1-.38*sit);
   B.y-=.078552/k;
   B.x=l.side*Math.max(l.side*B.x,.030);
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
  if(outer.visible)jaw.quaternion.copy(jawRest).multiply(delta.setFromAxisAngle(axis,.084*T.MathUtils.clamp(open,0,1)));
 }
 return {outer,pose,show,speak};
}
