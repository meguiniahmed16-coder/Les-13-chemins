import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {preparePortraitMaterials} from './duo-portrait-materials.js';
import {fitPortraitNeck, blendMarianneEar, fitMarianneTempleHair} from './intro-portrait-fit.js';
import {fitKimono} from './duo-kimono.js';
import {createGazeMotion} from './duo-regard.js';
import {SalonMotion} from './salon-v27-motion.js';

const files = {m:'ahmed-c92c099e.bin',f:'rose-185ca9d0.bin'};
let restPromise;
function restPoses() {
 return restPromise ??= fetch('/membres/v27/poses.json').then(async r=>{
  if(!r.ok)throw Error('Les poses de la cinématique sont indisponibles.');
  return r.json();
 }).catch(e=>{restPromise=null;throw e;});
}
export async function loadAccueilActor(id,onProgress=()=>{},signal, sculpt) {
 const label=id==='f'?'Marianne':'Ahmed',path='/assets/duo-accueil/'+files[id];
 const [response,poses]=await Promise.all([fetch(path,{signal}),restPoses()]);
 if(!response.ok)throw Error('Le modèle de '+label+' est indisponible.');
 const total=Number(response.headers.get('content-length'));let received=0;
 const stream=response.body.pipeThrough(new TransformStream({transform(chunk,controller){
  received+=chunk.byteLength;if(total)onProgress(Math.min(.94,.94*received/total));controller.enqueue(chunk);
 }})).pipeThrough(new DecompressionStream('gzip'));
 const bytes=await new Response(stream).arrayBuffer();
 const asset=await new GLTFLoader().parseAsync(bytes,'');
 const root=new T.Group(),body=asset.scene;
 root.name=label;root.scale.setScalar(id==='m'?1.075:1.04);root.add(body);
 sculpt?.(body);
 fitPortraitNeck(body,id);
 if (id === 'f') {
  blendMarianneEar(body);
  fitMarianneTempleHair(body);
 }
 await preparePortraitMaterials(body,id);
 const rig=await Promise.all(Array.from({length:15},(_,i)=>asset.parser.getDependency('node',i)));
 const inverse=rig.map((_,i)=>new T.Matrix4().fromArray(poses[id].rest,i*16).invert());
 // The facial joints use actor-local metres and the authored skin weights.
 const face=asset.parser.json.asset.extras.faceRig;
 const [jaw,lowerLip,tongueTip,...cheeks]=await Promise.all(
  [face.jaw,face.lowerLip,face.tongueTip,...face.cheeks].map(i=>asset.parser.getDependency('node',i))
 );
 const eyeJoints=await Promise.all(['Globe oculaire D','Globe oculaire G'].map(name=>{
  const node=asset.parser.json.nodes.findIndex(entry=>entry.name===name);
  return asset.parser.getDependency('node',node);
 }));
 const eyeRotation=new T.Quaternion(),eyeElevation=new T.Quaternion();
 const jawAxis=new T.Vector3(...face.axis),up=new T.Vector3(...face.up),forward=new T.Vector3(...face.forward);
 const jawRest=jaw.position.clone(),lipRest=lowerLip.position.clone(),tongueRest=tongueTip.position.clone();
 const cheekRest=cheeks.map(b=>b.position.clone());
 const facial=[],surface=[];
 body.traverse(obj=>{
  if(!obj.isMesh)return;obj.castShadow=true;obj.frustumCulled=false;
  if(obj.morphTargetDictionary)facial.push(obj);
  if(/^(corps|kimono)-/.test(obj.name))surface.push(obj);
 });
 root.updateMatrixWorld(true);
 const eyes=new T.Box3();
 for(const n of [5,6]){
  const i=asset.parser.json.nodes.findIndex(v=>v.name==='portrait-'+n);
  eyes.union(new T.Box3().setFromObject(await asset.parser.getDependency('node',i),true));
 }
 // Nodes are authored in actor-local metres, so sample the marker before placing the root.
 const faceMarker=new T.Object3D();body.updateWorldMatrix(true,true);
 faceMarker.position.copy(body.worldToLocal(eyes.getCenter(new T.Vector3())));rig[1].add(faceMarker);
 const solver=new SalonMotion(undefined,{angle:0},undefined,()=>.42);solver.femaleHands=id==='f';
 const actor={id,root,body,parts:[],sit:0,previewHead:faceMarker,surface,variant:null};
 function apply(matrices,gesture){
  for(let i=0;i<rig.length;i++){
   const bone=rig[i];bone.matrixAutoUpdate=false;
   bone.matrix.fromArray(matrices,i*16).multiply(inverse[i]);bone.matrixWorldNeedsUpdate=true;
  }
  actor.variant?.pose(matrices);root.updateMatrixWorld(true);actor.openingDouble?.pose(matrices,gesture);
 }
 const followGaze=createGazeMotion(id);
 const drape=fitKimono(body.getObjectByName('corps-0'),body.getObjectByName('kimono-14'),rig,id === 'm');
 actor.wardrobe={apply};
 actor.pose=(sit,g={})=>{
  g??={};actor.sit=sit;
  const attention=g.attention;
  if(attention)actor.attention=followGaze(attention.yaw,attention.pitch,attention.dt,sit);
  const exp={gesture:g.poseGesture,look:g.headYaw||0,attention:attention?actor.attention:null},scale=root.scale.y,t=g.time||0;
  if(g.gait?.footwork)apply(solver.sampleFootworkPose(g.gait.footwork,t,exp,scale),g);
  else if(g.gait?.strength>.001&&sit<.01){solver.expression=exp;solver.travelPose(g.gait.phase,g.gait.strength,0);apply(solver.bones(),g);}
  else apply(solver.sampleSalonPose(sit>0?actor.introSeat:null,sit,t,exp,scale),g);
  drape(attention?.dt||0,sit);
  actor.gaze=attention?actor.attention.eyeYaw:T.MathUtils.clamp((g.headYaw||0)*.7,-.34,.34);
  const nod=g.poseGesture?.nod||0;
  actor.gazePitch=attention?T.MathUtils.clamp(actor.attention.eyePitch-nod*2.6,-.85,.85):0;
  if(attention){
   const warmth=g.kind==='complice'?.14:0;
   actor.warmth=T.MathUtils.damp(actor.warmth||0,warmth,4,attention.dt);
  }
 };
 actor.speak=(open=0,wide=0,blink=0,mouth=null)=>{
  actor.openingDouble?.speak(open,wide,blink,mouth);
  const gaze=actor.gaze||0, warmth=actor.warmth||0, eyePitch=actor.gazePitch||0;
  const lids=blink+(1-blink)*Math.max(0,eyePitch)*.18;
  // Sclera and iris share one optical centre. Translating the iris alone
  // let the white surface cut across the pupil at three-quarter angles.
  eyeRotation.setFromAxisAngle(up,gaze*(id==='f'?.31:.43));
  eyeRotation.multiply(eyeElevation.setFromAxisAngle(jawAxis,eyePitch*(id==='f'?.15:.21)));
  for(const eye of eyeJoints)eye.quaternion.copy(eyeRotation);
  jaw.quaternion.setFromAxisAngle(jawAxis,open*.245);
  jaw.position.copy(jawRest).addScaledVector(forward,.0025*open*open);
  lowerLip.position.copy(lipRest).addScaledVector(up,.0038*(mouth?.contact||0)).addScaledVector(forward,-.0025*(mouth?.contact||0));
  tongueTip.position.copy(tongueRest).addScaledVector(up,.011*(mouth?.tongue||0)).addScaledVector(forward,.003*(mouth?.tongue||0));
  for(let i=0;i<cheeks.length;i++){
   cheeks[i].position.copy(cheekRest[i]).addScaledVector(up,.0024*wide).addScaledVector(forward,.0016*(mouth?.round||0));
  }
  const values={Ouvrir:open*.91,Rond:mouth?.round||0,Pincer:mouth?.seal||0,Decouvrir:mouth?.teeth??wide*.30,SourireG:wide*.76+warmth,SourireD:wide*.76+warmth*.83,Cligner:lids};
  for(const obj of facial)for(const [name,index] of Object.entries(obj.morphTargetDictionary))obj.morphTargetInfluences[index]=values[name]||0;
 };
 onProgress(1);return actor;
}

// The garden retains its own camera, wing rig, ground shadow and navigation.
export async function attachAccueilActor(host) {
 const model=await loadAccueilActor(host.id);
 for(const part of host.parts)part.obj.visible=false;
 host.referenceFace?.detach();host.referenceFace=null;
 host.body.add(model.body);model.root=host.root;
 let phase=0,previousClock=null;
 const controller={
  get active(){return model.body.visible;},
  hide(){model.body.visible=false;},
  restore(){host.referenceFace?.detach();host.referenceFace=null;host.parts.forEach(p=>p.obj.visible=false);model.body.visible=true;model.body.rotation.x=0;},
  headPosition(out){return model.previewHead.getWorldPosition(out);},
  animate(blend,seat,dt=0,clock=performance.now()/1000){
   const elapsed=previousClock===null?0:Math.max(0,clock-previousClock);previousClock=clock;
   phase=(phase+dt)%1;model.introSeat=seat?.source||seat;
   model.pose(host.sit||0,{time:clock,gait:{phase,strength:blend},poseGesture:host.conversationPose?.gesture,attention:{yaw:host.conversationPose?.look||0,pitch:0,dt:elapsed}});
  },
  talk(p={},clock=performance.now()/1000){
   model.speak(p.jaw||0,p.spread||0,p.blink??model.attention?.blink??0,p);
  },
  glide(altitude,tilt){model.body.rotation.x=T.MathUtils.clamp(tilt,-.22,.22);},
 };
 host.accueil=controller;return controller;
}
