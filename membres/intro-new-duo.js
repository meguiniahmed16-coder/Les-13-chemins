import {softenNeck} from './intro-v7-soft.js';
import {refinedSpeechPose,dubbedSpeechPose} from './intro-v7-mouth.js';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {retargetContactPoint} from './intro-foot-contact.js';
import {finishV7Surface,speechTargets} from './intro-v7-finish.js';

const urls={m:'/assets/membres/intro-ahmed-duo-v7.glb',f:'/assets/membres/intro-marianne-duo-v7.glb'};
const hipsRef=new T.Vector3(0,.858,-.021), ankleRef=new T.Vector3();
// Essayage : les vêtements font partie du modèle, on change donc leur teinte sur
// le personnage lui-même (haut, bas), dans l'ordre de DOJO_LOOKS. Le tissage,
// les plis et les coutures de la texture d'origine sont conservés.
const outfitMasks={m:'/assets/membres/intro-ahmed-duo-v7-tenues.png',f:'/assets/membres/intro-marianne-duo-v7-tenues.png'};
const OUTFITS={
 m:[null,['#3a3d43','#2b2f35'],['#dfcda8','#41566f'],['#f1ede4','#41566f']],
 f:[null,['#723e4a','#303844'],['#7c9b8e','#2d3f59'],['#f1e8d6','#41566f']]
};
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
function recolorPixels(base,mask,colors){
 const out=new Uint8ClampedArray(base);
 for(let c=0;c<2;c++){
  const target=colors[c];if(!target)continue;const [tr,tg,tb]=rgb(target);
  let sum=0,weight=0;
  for(let i=0;i<base.length;i+=4){const w=mask[i+c];if(w){const l=.299*base[i]+.587*base[i+1]+.114*base[i+2];sum+=l*w;weight+=w;}}
  const mean=Math.max(1,sum/Math.max(1,weight));
  for(let i=0;i<base.length;i+=4){
   const w=mask[i+c]/255;if(!w)continue;
   const l=.299*base[i]+.587*base[i+1]+.114*base[i+2],rel=Math.min(1.9,Math.max(.35,l/mean));
   out[i]=out[i]*(1-w)+tr*rel*w;out[i+1]=out[i+1]*(1-w)+tg*rel*w;out[i+2]=out[i+2]*(1-w)+tb*rel*w;
  }
 }
 return out;
}
const axis=new T.Vector3(1,0,0);
export async function makeOpeningDouble(actor,{signal}={}){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 let gltf;
 if(signal){
  const response=await fetch(urls[actor.id],{signal});
  if(!response.ok)throw Error('Modèle du salon indisponible.');
  const bytes=await response.arrayBuffer();
  signal.throwIfAborted();
  gltf=await loader.parseAsync(bytes,'');
  signal.throwIfAborted();
 }else gltf=await loader.loadAsync(urls[actor.id]);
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
 const shoulderDrop=pos(bone('upperarmL'),new T.Vector3()).y-restHip.y;
 // Mesures enregistrées dans le modèle : angle de repos qui frôle le vêtement
 // sans le traverser, et avancée du torse (manteau compris) devant l'épaule.
 const measured=mesh.getObjectByName('personnage')?.userData||{};
 const restAngle=T.MathUtils.degToRad(Number(measured.brasRepos)||15),torsoFront=Number(measured.torseAvant)||.07;
 const radiusArm=Number(measured.rayonBras)||.056,experimental=!!actor.testAppuis,review=experimental&&!!actor.reviewCut,faceCut=review&&!!actor.faceCut;
 const fluid=faceCut&&!!actor.fluidCut;
 const clearHands=fluid||(faceCut&&new URLSearchParams(globalThis.location?.search||'').get('mains')==='2');
 const upAxis=new T.Vector3(0,1,0),frontAxis=new T.Vector3(0,0,1);
 const bodyTurn=new T.Quaternion(),handAim=new T.Quaternion(),palmTurn=new T.Quaternion();
 const jawRest=jaw.quaternion.clone();
 const rotations=Array.from({length:15},()=>new T.Quaternion());
 const transforms=Array.from({length:15},()=>new T.Matrix4());
 const qRoot=new T.Quaternion(),parentQ=new T.Quaternion(),resultQ=new T.Quaternion(),swing=new T.Quaternion(),delta=new T.Quaternion();
 const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3(),pole=new T.Vector3(),firstDir=new T.Vector3(),secondDir=new T.Vector3();
 const hipTarget=new T.Vector3(),armPole=new T.Vector3(),safeHead=new T.Quaternion(),headEuler=new T.Euler(0,0,0,'YXZ');
 for(const limb of arms){
  limb.handAxis=new T.Vector3(.25*limb.sign,-.96,actor.id==='f'?.15:.09).normalize();
  limb.restUpper=pos(limb.upper,new T.Vector3());
  limb.restOffset=pos(limb.hand,new T.Vector3()).sub(limb.restUpper);
  limb.a=limb.lower.position.length();limb.b=limb.hand.position.length();
  limb.first=limb.lower.position.clone().normalize();limb.second=limb.hand.position.clone().normalize();
 }
 for(const l of legs){
  l.restFoot=pos(l.foot,new T.Vector3());l.contactTarget=new T.Vector3();
  l.a=l.shin.position.length();l.b=l.foot.position.length();
  l.firstDir=l.shin.position.clone().normalize();l.secondDir=l.foot.position.clone().normalize();
 }
 const marker=new T.Object3D();
 marker.position.set(0,actor.id==='m'?.085:.064,.038);head.add(marker);
 const originalMarker=actor.previewHead;
 mesh.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
  // Textures nettes quand la surface est vue de biais (gros plans de trois quarts).
  for(const key of ['map','normalMap','roughnessMap','metalnessMap'])if(o.material?.[key])o.material[key].anisotropy=8;}});
 // Only the dubbed cast: the supplied V7 models already include separate
 // upper teeth and a cavity. Make the upper incisors visible on an open vowel,
 // while keeping the rest pose and the original French rig unchanged.
 if(actor.dubbed&&faceCut)mesh.traverse(o=>{
  if(!o.isMesh||!o.material)return;
  if(/^teeth_up(?:_s)?$/.test(o.material.name||'')){
   const a=o.geometry.getAttribute('position');
   if(a){for(let i=0;i<a.count;i++){a.setY(i,a.getY(i)-.0007);a.setZ(i,a.getZ(i)+.0023);}a.needsUpdate=true;o.geometry.computeBoundingSphere();}
  }else if(o.material.name==='cavity')o.material.color.multiplyScalar(.62);
  else if(o.material.name==='tongue')o.material.color.multiplyScalar(.80);
 });
 jaw.quaternion.copy(jawRest).multiply(delta.setFromAxisAngle(axis,-.026));
 function orient(b,q){
  b.parent.getWorldQuaternion(parentQ);
  b.quaternion.copy(parentQ.invert().multiply(qRoot).multiply(q));
  b.updateWorldMatrix(false,true);
 }
 // Bras : au repos ils tombent le long du corps (le modèle source est en pose A,
 // bras écartés) ; pendant la parole, chaque main suit la cible du geste
 // (hauteur, avance, écart, paume) calculée par conversationGesture.
 const hipPoint=new T.Vector3(),kneePoint=new T.Vector3(),lapPoint=new T.Vector3(),restDir=new T.Vector3(),gestureTarget=new T.Vector3(),twist=new T.Quaternion(),poleRest=new T.Vector3(),poleGesture=new T.Vector3(),poleSit=new T.Vector3(),outside=new T.Vector3(),candidate=new T.Vector3();
 function solveArms(sit,g){
  const gesture=g.poseGesture||{},gait=g.gait;
  const flow=fluid?gait?.flow:null,clock=g.time||0;
  for(const limb of arms){
   const {sign}=limb;
   const raw=T.MathUtils.clamp((Number(gesture[limb.gesture])||0)/.5,0,1);
   let lift=raw*raw*(3-2*raw),target=gesture[limb.gesture+'Target']||gesture;
   if(fluid){
    // Ease out an interrupted cue instead of snapping to the default pose.
    const dt=clock-limb.lastClock;
    if(!Number.isFinite(dt)||dt<0||dt>.28)limb.effort=raw;
    else limb.effort=T.MathUtils.damp(limb.effort,raw,raw>limb.effort?15:11,dt);
    limb.lastClock=clock;lift=limb.effort<.001?0:limb.effort;
    if(raw>0)limb.cue=target;
    else if(lift&&limb.cue)target=limb.cue;
   }
   const walk=(gait?.strength||0)*Math.sin((gait?.phase||0)*2*Math.PI)*sign;
   const seatedEase=experimental?T.MathUtils.smoothstep(sit,.03,.92):sit;
   const swingAmplitude=experimental?.053:.034;
   pos(limb.upper,A);
   const reach=limb.a+limb.b;
   // Debout : main près de la cuisse, coude à peine fléchi.
   restDir.set(sign*Math.sin(restAngle),-Math.cos(restAngle),.06).normalize().multiplyScalar(reach*.965);
   B.copy(restDir);
   // Shoulder leads, wrist follows. An arc preserves elbow flexion at both
   // ends of the swing. Rest and turns have their own smaller movements.
   const phase=flow?.phase??(gait?.phase||0)*2*Math.PI;
   const amp=fluid?(flow?.drive??gait?.strength??0):0;
   const stride=amp*(flow?.firstSide??-1)*sign;
   const swingArc=stride*Math.cos(phase-.22);
   const trail=stride*Math.cos(phase-.52);
   if(fluid){
    const sway=.013*Math.sin(1.31*clock+sign*.57);
    const turn=(flow?.turn||0)*sign;
    const spread=restAngle-.052+.014*amp+.013*Math.sin(1.52*clock+sign);
    const arc=.077+.29*swingArc+.064*turn+sway;
    const elbow=.37+.16*amp+.16*swingArc+.055*Math.sin(1.33*clock+sign*1.6)+.06*Math.abs(turn);
    const radius=Math.sqrt(limb.a**2+limb.b**2+2*limb.a*limb.b*Math.cos(elbow));
    B.set(sign*Math.sin(spread),-Math.cos(arc)*Math.cos(spread),Math.sin(arc)*Math.cos(spread)).multiplyScalar(radius);
   }
   const breath=fluid?clock:performance.now()/1000,lead=sign>0?1:0;
   // Assis : la main se pose sur le dessus de la cuisse (mesurée sur la jambe
   // déjà placée), plus ou moins près du genou ; de temps en temps elle glisse
   // vers le genou puis revient, chaque main à son rythme.
   const drift=T.MathUtils.smoothstep(Math.sin(breath*.13+sign*2.1),.45,.95);
   if(sit>0){
    const leg=sign===legs[0].side?legs[0]:legs[1];
    pos(leg.thigh,hipPoint);pos(leg.shin,kneePoint);
    const along=review?.50+.05*lead+.12*drift:.42+.1*lead+.25*drift;lapPoint.lerpVectors(hipPoint,kneePoint,along);
    // la cuisse est plus épaisse près de la hanche
    lapPoint.y+=.046+.045*(1-along)+.003*Math.sin(breath*1.25+sign);lapPoint.x+=sign*(review?.038:experimental?.028:.008);
    if(fluid){
     lapPoint.x-=sign*.017;
     lapPoint.y-=actor.id==='f'?.013:.012;
     lapPoint.y+=.016*Math.sin(Math.PI*seatedEase);
     // Hands clear the knees while the chest leans over them.
     const pass=Math.sin(Math.PI*seatedEase);
     B.x+=sign*.034*pass;B.z+=.072*pass;B.y+=.038*pass;
    }
    lapPoint.sub(A);B.lerp(lapPoint,seatedEase);B.z+=walk*swingAmplitude*(1-sit);
   }else if(!fluid)B.z+=walk*swingAmplitude;
   if(lift>0){
    // Cibles en centimètres pour une silhouette d'environ 1,70 m ; ramenées à l'échelle du modèle.
    const cm=1/(100*k);
    const h=T.MathUtils.clamp(Number(target.height)||-30,-45,-5)*cm,f=T.MathUtils.clamp(Number(target.forward)||17,4,40)*cm,r=T.MathUtils.clamp(Number(target.reach)||20,8,40)*cm;
    // Les mains passent toujours devant le torse, manteau compris.
    gestureTarget.set(sign*Math.max(r,.075)-A.x,h,Math.max(f,torsoFront+.035));
    if(Math.sign(A.x+gestureTarget.x)!==sign)gestureTarget.x=sign*.075-A.x;
    // Assis, on ne tend pas les bras : l'avant-bras se soulève depuis la cuisse,
    // coude posé près du corps, la main monte d'une dizaine de centimètres.
    const sx=B.x,sy=B.y,sz=B.z;
    const seatedX=sx+sign*(experimental?.014:0)+sign*Math.min(.03,Math.max(0,gestureTarget.x*sign-sx*sign))*.6;
    const seatedY=sy+.05+.05*T.MathUtils.clamp((h/cm+45)/40,0,1);
    const seatedZ=experimental?Math.min(sz+.016,torsoFront+.12):Math.min(sz,torsoFront+.12)-.01;
    gestureTarget.set(T.MathUtils.lerp(gestureTarget.x,seatedX,sit),T.MathUtils.lerp(gestureTarget.y,seatedY,sit),T.MathUtils.lerp(gestureTarget.z,seatedZ,sit));
    if(fluid){
     gestureTarget.z+=.018*Math.sin(Math.PI*lift);
     gestureTarget.x+=sign*.010*Math.sin(Math.PI*lift);
    }
    B.lerp(gestureTarget,lift);
   }
   if(clearHands && sit>0){
    // Keep a margin above the clothed thigh, including during speech gestures.
    const blend=T.MathUtils.smoothstep(sit,.40,.88);
    const floor=lapPoint.y+.026;
    B.y+=blend*Math.max(0,floor-B.y);
    B.x+=sign*blend*Math.max(0,sign*lapPoint.x+.009-sign*B.x);
   }
   if(fluid){
    // Leave elbow flexion in reserve and ease through the reach limit.
    // Avoid locking straight just before either hand starts a gesture.
    const cap=reach*(.991-.019*seatedEase),band=reach*.04;
    const distance=B.length(),excess=distance-(cap-band);
    if(excess>0)B.setLength(cap-band*Math.exp(-excess/band));
   }
   D.copy(B).normalize();const length=T.MathUtils.clamp(B.length(),Math.abs(limb.a-limb.b)+.0001,limb.a+limb.b-.0001);
   const along=(limb.a*limb.a-limb.b*limb.b+length*length)/(2*length);
   // Coude : vers l'arrière au repos, vers l'extérieur et le bas pendant un geste.
   poleRest.set(sign*.28,0,-1);poleGesture.set(sign*.62,-.55,-.55);poleSit.set(sign*(experimental?1:.47),-.10,experimental?-.32:-.87);
   if(fluid){
    poleRest.set(sign*(.19+.07*amp),-.08,-1);
    poleSit.set(sign*.93,-.42,-.49);
   }
   armPole.copy(poleRest).lerp(poleSit,seatedEase).lerp(poleGesture,lift*.85*(1-(experimental?.87:.7)*sit)).normalize();
   armPole.addScaledVector(D,-armPole.dot(D)).normalize();
   const elbowRadius=Math.sqrt(Math.max(0,limb.a*limb.a-along*along));
   C.copy(D).multiplyScalar(along).addScaledVector(armPole,elbowRadius);
   if(experimental&&seatedEase>.001){
    // Outward pole in the plane orthogonal to the wrist vector. Select
    // just enough outward rotation to clear the coat; never stretch bones.
    // Measured V7 torso half-widths at seated-elbow height (metres
    // in the original GLB). Use the actual coat/sleeve radius and
    // shoulder offset rather than a fixed outward angle.
    pos(pelvis,hipPoint);
    const torsoHalf=actor.id==='m'?.097:.122;
    const desired=Math.max(review?.038:.026,torsoHalf+radiusArm*(review?1.03:.80)-sign*(A.x-hipPoint.x))*seatedEase;
    outside.set(sign,0,0).addScaledVector(D,-sign*D.x);
    if(sign*C.x<desired&&outside.lengthSq()>1e-8){
     outside.normalize();
     const initial=armPole.clone();
     if(review){
      // Continuous elbow correction: the old eight discrete pole steps could
      // snap sideways at a threshold when the shoulder or wrist moved.
      let lo=0,hi=1;
      for(let i=0;i<9;i++){
       const t=(lo+hi)*.5;
       candidate.copy(initial).lerp(outside,t).normalize();
       C.copy(D).multiplyScalar(along).addScaledVector(candidate,elbowRadius);
       if(sign*C.x>=desired)hi=t;else lo=t;
      }
      candidate.copy(initial).lerp(outside,hi).normalize();
      C.copy(D).multiplyScalar(along).addScaledVector(candidate,elbowRadius);
     }else for(let i=1;i<=8;i++){
      candidate.copy(initial).lerp(outside,i/8).normalize();
      C.copy(D).multiplyScalar(along).addScaledVector(candidate,elbowRadius);
      if(sign*C.x>=desired)break;
     }
    }
   }
   B.copy(D).multiplyScalar(length);
   firstDir.copy(C).normalize();secondDir.subVectors(B,C).normalize();
   orient(limb.upper,swing.setFromUnitVectors(limb.first,firstDir));
   orient(limb.lower,swing.setFromUnitVectors(limb.second,secondDir));
   // Paume : rotation autour de l'avant-bras, vers le haut pour une question ou une offre.
   const palm=T.MathUtils.clamp(Number(target.palm)||0,-1,1)*lift;
   twist.setFromAxisAngle(secondDir,-sign*(.35*(1-sit)-.25*sit+palm*1.05));
   resultQ.copy(twist).multiply(swing).slerp(rotations[14],.1);
   if(clearHands && !fluid && sit>0){
    // Limit downward finger pitch independently of elbow direction.
    const blend=T.MathUtils.smoothstep(sit,.40,.88);
    firstDir.copy(limb.second).applyQuaternion(resultQ);
    D.copy(firstDir);D.y=Math.max(D.y,-.15);D.normalize();
    swing.setFromUnitVectors(firstDir,D);
    twist.identity().slerp(swing,blend);
    resultQ.premultiply(twist);
   }
   if(fluid){
    // Separate finger direction from forearm rotation, gradually lay the
    // palm over the thigh and allow supination during a speaking gesture.
    const relax=.057*Math.sin(1.37*clock+sign)+.14*(trail-swingArc);
    firstDir.copy(secondDir).applyAxisAngle(axis,.105+relax);
    D.set(-sign*.31,(actor.id==='f'?-.40-.21*T.MathUtils.smoothstep(sit,.90,1):-.16)+.36*lift,1).normalize();
    firstDir.lerp(D,seatedEase*(1-.45*lift)).normalize();
    handAim.setFromUnitVectors(limb.handAxis,firstDir);
    const roll=sign*(.12+seatedEase*1.06-palm*.93-.32*lift);
    palmTurn.setFromAxisAngle(firstDir,roll);
    resultQ.copy(palmTurn).multiply(handAim);
   }
   orient(limb.hand,resultQ);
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
  if(fluid){
   const flow=g.gait?.flow,clock=g.time||0;
   const swing=flow?.rotation??0,weight=flow?.balance??0,turn=flow?.turn??0;
   const breath=Math.sin(clock*1.47+(actor.id==='f'?.45:0));
   // Opposing pelvic and shoulder rotation around the supporting leg.
   rotations[0].premultiply(bodyTurn.setFromAxisAngle(upAxis,.073*swing-.045*turn));
   rotations[0].premultiply(bodyTurn.setFromAxisAngle(frontAxis,.029*weight));
   rotations[14].premultiply(bodyTurn.setFromAxisAngle(upAxis,-.103*swing+.106*turn+.009*breath));
   rotations[14].premultiply(bodyTurn.setFromAxisAngle(frontAxis,-.036*weight+.007*Math.cos(clock*1.27)));
   rotations[14].multiply(bodyTurn.setFromAxisAngle(axis,.025*(flow?.drive||0)+.009*breath));
  }
  for(const {b,i} of links)orient(b,rotations[i]);
  if(fluid){
   // Lower the shoulder line as the weight settles into the seat.
   for(const limb of arms){
    const shoulder=limb.upper.parent;
    if(!limb.shoulderRest)limb.shoulderRest=shoulder.quaternion.clone();
    const release=T.MathUtils.smoothstep(sit,.68,1)*(actor.id==='f'?.193:.040);
    shoulder.quaternion.copy(limb.shoulderRest).multiply(bodyTurn.setFromAxisAngle(frontAxis,-limb.sign*release));
    shoulder.updateWorldMatrix(false,true);
   }
  }
  headEuler.setFromQuaternion(rotations[1],'YXZ');
  headEuler.x=T.MathUtils.clamp(headEuler.x,-.20,.20);
  headEuler.y=T.MathUtils.clamp(headEuler.y,-.55,.55);
  headEuler.z=T.MathUtils.clamp(headEuler.z,-.09,.09);
  orient(head,safeHead.setFromEuler(headEuler));
  const directed=actor.testAppuis&&sit<.01&&g.gait?.footwork?.feet?.length===2;
  // The old rig has different ankle coordinates. Apply the measured V7
  // correction in the planted foot's orientation, not in the turning pelvis.
  // Lower the pelvis when necessary so the measured V7 legs can reach.
  if(directed){
   let drop=0;
   for(const l of legs){
    const foot=g.gait.footwork.feet.find(f=>f.side===l.side);
    l.contactTarget.fromArray(retargetContactPoint(foot.point,foot.yaw,l.side,l.restFoot.toArray(),k));
    pos(l.thigh,A);
    const reach=l.a+l.b-.0002,dx=A.x-l.contactTarget.x,dz=A.z-l.contactTarget.z;
    const available=Math.sqrt(Math.max(0,reach*reach-dx*dx-dz*dz));
    drop=Math.max(drop,A.y-l.contactTarget.y-available);
   }
   if(drop>0){pelvis.position.y-=Math.min(drop,.09/k);pelvis.updateWorldMatrix(false,true);}
  }
  for(const l of legs){
   pos(l.thigh,A);
   if(directed){B.copy(l.contactTarget);}
   else{
    ankleRef.set(l.side*.157455,.078552,-.018594).applyMatrix4(transforms[l.first+2]);
    B.copy(l.restFoot).addScaledVector(ankleRef,1/k);
    B.x-=l.side*.157455/k*(1-.38*sit);
    B.y-=.078552/k;
    B.x=l.side*Math.max(l.side*B.x,.030);
    B.z+=.018594/k;
   }
   D.subVectors(B,A);const distance=Math.max(.001,D.length());D.divideScalar(distance);
   const length=T.MathUtils.clamp(distance,Math.abs(l.a-l.b)+.0001,l.a+l.b-.0001);
   const along=(l.a*l.a-l.b*l.b+length*length)/(2*length);
   pole.set(l.side*.09,0,1);
   if(experimental&&directed){const foot=g.gait.footwork.feet.find(f=>f.side===l.side);pole.applyAxisAngle(new T.Vector3(0,1,0),T.MathUtils.clamp(foot.yaw,-.85,.85)*.45);}
   pole.addScaledVector(D,-pole.dot(D)).normalize();
   C.copy(A).addScaledVector(D,along).addScaledVector(pole,Math.sqrt(Math.max(0,l.a*l.a-along*along)));
   B.copy(A).addScaledVector(D,length);
   firstDir.subVectors(C,A).normalize();secondDir.subVectors(B,C).normalize();
   orient(l.thigh,swing.setFromUnitVectors(l.firstDir,firstDir));
   orient(l.shin,swing.setFromUnitVectors(l.secondDir,secondDir));
   orient(l.foot,rotations[l.first+2]);
  }
  solveArms(sit,g);
 }
 function show(wanted){
  outer.visible=wanted;actor.body.visible=!wanted;actor.previewHead=wanted?marker:originalMarker;
 }
 function speak(open,wide=0,blink=0,mouth=null){
  if(!outer.visible)return;
  if(experimental&&finish){
   const values=faceCut?(actor.dubbed?dubbedSpeechPose(open,wide,blink,mouth,actor.id):refinedSpeechPose(open,wide,blink,mouth,actor.id)):speechTargets(open,wide,blink,mouth,review);
   const jawAngle=faceCut?values.jawAngle:(review?.183:.198)*values.jaw-.026-(review?.004:.010)*values.seal;
   jaw.quaternion.copy(jawRest).multiply(delta.setFromAxisAngle(axis,jawAngle));
   finish.apply(values);
   if(faceCut)finish.gaze(actor.attention?.eyeYaw,actor.attention?.eyePitch,values.blink);
  }else jaw.quaternion.copy(jawRest).multiply(delta.setFromAxisAngle(axis,.125*T.MathUtils.clamp(open,0,1)-.026));
 }
 let skin=null;mesh.traverse(o=>{if(!skin&&o.isSkinnedMesh&&o.material?.map)skin=o;});
 const originalMap=skin?.material.map||null,outfitTextures=new Map();let outfitTask=null,currentOutfit=0;
 let finish=null;
 if(experimental&&skin)finish=finishV7Surface(T,skin,actor.id,outfitMasks[actor.id],review,faceCut,!!actor.dubbed);
 if(fluid)softenNeck(mesh,actor.id);
 function prepareOutfits(){
  if(outfitTask||!originalMap)return outfitTask||Promise.resolve(false);
  outfitTask=(async()=>{
   const image=originalMap.image,w=Math.min(2048,image.width),h=Math.min(2048,image.height);
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(image,0,0,w,h);const base=ctx.getImageData(0,0,w,h).data;
   const blob=await (await fetch(outfitMasks[actor.id])).blob(),maskImage=await createImageBitmap(blob);
   ctx.clearRect(0,0,w,h);ctx.drawImage(maskImage,0,0,w,h);const mask=ctx.getImageData(0,0,w,h).data;maskImage.close?.();
   for(let index=1;index<OUTFITS[actor.id].length;index++){
    await new Promise(r=>setTimeout(r,0));
    const view=document.createElement('canvas');view.width=w;view.height=h;
    view.getContext('2d').putImageData(new ImageData(recolorPixels(base,mask,OUTFITS[actor.id][index]),w,h),0,0);
    const texture=originalMap.clone();texture.source=new T.Source(view);texture.needsUpdate=true;
    outfitTextures.set(index,texture);
   }
   return true;
  })().catch(error=>{outfitTask=null;throw error;});
  return outfitTask;
 }
 function dress(index=0){
  if(!skin)return;
  const wanted=outfitTextures.has(index)?index:0;
  if(index&&!outfitTextures.has(index))void prepareOutfits().catch(()=>{});
  if(wanted===currentOutfit)return;
  skin.material.map=wanted?outfitTextures.get(wanted):originalMap;skin.material.needsUpdate=true;finish?.refreshMap();currentOutfit=wanted;
 }
 return {outer,pose,show,speak,dress,prepareOutfits};
}
