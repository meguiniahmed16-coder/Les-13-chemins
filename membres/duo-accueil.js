import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {SalonMotion} from './salon-v27-motion.js';

const files = {m:'ahmed-2c58f966.bin',f:'rose-d396a16a.bin'};
let restPromise;
function restPoses() {
 return restPromise ??= fetch('/membres/v27/poses.json').then(async r=>{
  if(!r.ok)throw Error('Les poses de la cinématique sont indisponibles.');
  return r.json();
 }).catch(e=>{restPromise=null;throw e;});
}
export async function loadAccueilActor(id,onProgress=()=>{}) {
 const label=id==='f'?'Marianne':'Ahmed',path='/assets/duo-accueil/'+files[id];
 const [response,poses]=await Promise.all([fetch(path),restPoses()]);
 if(!response.ok)throw Error('Le modèle de '+label+' est indisponible.');
 const total=Number(response.headers.get('content-length'));let received=0;
 const stream=response.body.pipeThrough(new TransformStream({transform(chunk,controller){
  received+=chunk.byteLength;if(total)onProgress(Math.min(.94,.94*received/total));controller.enqueue(chunk);
 }})).pipeThrough(new DecompressionStream('gzip'));
 const bytes=await new Response(stream).arrayBuffer();
 const asset=await new GLTFLoader().parseAsync(bytes,'');
 const root=new T.Group(),body=asset.scene;
 root.name=label;root.scale.setScalar(id==='m'?1.075:1.04);root.add(body);
 const rig=await Promise.all(Array.from({length:15},(_,i)=>asset.parser.getDependency('node',i)));
 const inverse=rig.map((_,i)=>new T.Matrix4().fromArray(poses[id].rest,i*16).invert());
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
 function apply(matrices){
  for(let i=0;i<rig.length;i++){
   const bone=rig[i];bone.matrixAutoUpdate=false;
   bone.matrix.fromArray(matrices,i*16).multiply(inverse[i]);bone.matrixWorldNeedsUpdate=true;
  }
  actor.variant?.pose(matrices);root.updateMatrixWorld(true);
 }
 actor.wardrobe={apply};
 actor.pose=(sit,g={})=>{
  g??={};actor.sit=sit;
  const exp={gesture:g.poseGesture,look:g.headYaw||0},scale=root.scale.y,t=g.time||0;
  if(g.gait?.footwork)apply(solver.sampleFootworkPose(g.gait.footwork,t,exp,scale));
  else if(g.gait?.strength>.001&&sit<.01){solver.expression=exp;solver.travelPose(g.gait.phase,g.gait.strength,0);apply(solver.bones());}
  else apply(solver.sampleSalonPose(sit>0?actor.introSeat:null,sit,t,exp,scale));
  actor.gaze=T.MathUtils.clamp((g.headYaw||0)*.7,-.34,.34);
 };
 actor.speak=(open=0,wide=0,blink=0,mouth=null)=>{
  const gaze=actor.gaze||0;
  const values={Ouvrir:open,Rond:mouth?.round||0,Pincer:mouth?.seal||0,Decouvrir:mouth?.teeth??wide*.30,SourireG:wide*.48,SourireD:wide*.48,Cligner:blink,RegardG:Math.max(gaze,0),RegardD:Math.max(-gaze,0)};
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
 let phase=0;
 const controller={
  get active(){return model.body.visible;},
  hide(){model.body.visible=false;},
  restore(){host.referenceFace?.detach();host.referenceFace=null;host.parts.forEach(p=>p.obj.visible=false);model.body.visible=true;model.body.rotation.x=0;},
  headPosition(out){return model.previewHead.getWorldPosition(out);},
  animate(blend,seat,dt=0,clock=performance.now()/1000){
   phase=(phase+dt)%1;model.introSeat=seat?.source||seat;
   model.pose(host.sit||0,{time:clock,gait:{phase,strength:blend},poseGesture:host.conversationPose?.gesture,headYaw:host.conversationPose?.look});
  },
  talk(p={},clock=performance.now()/1000){
   const t=(clock+(host.id==='f'?2.6:1.65))%5.1;
   model.speak(p.jaw||0,p.spread||0,p.blink??(t<.16?Math.sin(t*Math.PI/.16):0),p);
  },
  glide(altitude,tilt){model.body.rotation.x=T.MathUtils.clamp(tilt,-.22,.22);},
 };
 host.accueil=controller;return controller;
}
