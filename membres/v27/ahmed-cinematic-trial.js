import {AnimationMixer, Box3, Vector3, Quaternion, MathUtils} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {makeOpeningDouble} from '../intro-new-duo.js';
import {SalonMotion} from '../salon-v27-motion.js';
import {createGazeMotion} from '../duo-regard.js';

export const trialModelURL='/assets/membres/ahmed-numerique-cinema-v1.glb';
const jawAxis=new Vector3(1,0,0);

export async function loadAhmedCinematicTrial() {
  const response=await fetch(trialModelURL,{signal:AbortSignal.timeout(14000)});
  if(!response.ok)throw Error('Modèle cinématique indisponible');
  const bytes=await response.arrayBuffer();
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const {scene:model,animations}=await loader.parseAsync(bytes,'');
  const jaw=model.getObjectByName('jaw');
  const idle=animations.find(clip=>clip.name==='Attente');
  const talking=animations.find(clip=>clip.name==='Parle avec les mains');
  if(!jaw?.isBone||!idle||!talking)throw Error('Animation du modèle incomplète');
  const box=new Box3().setFromObject(model,true);
  const height=box.max.y-box.min.y;
  if(!Number.isFinite(height)||height<.1||height>4)throw Error('Échelle du modèle invalide');
  const scale=1.72/height;
  model.scale.multiplyScalar(scale);
  model.position.y-=box.min.y*scale;
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=false;o.frustumCulled=false;}});
  const baseJaw=jaw.quaternion.clone(), delta=new Quaternion();
  const mixer=new AnimationMixer(model), waiting=mixer.clipAction(idle), speaking=mixer.clipAction(talking);
  waiting.play();
  let active=waiting,opened=0;
  return {model,update(pose,dt) {
    const next=pose?.speaking? speaking:waiting;
    if(active!==next){
      active.fadeOut(.22);
      next.reset().setEffectiveTimeScale(next===speaking?.85:1).setEffectiveWeight(1).fadeIn(.22).play();
      active=next;
    }
    mixer.update(dt);
    const target=pose?.speaking? .19*Math.pow(MathUtils.clamp(Number(pose.jaw)||0,0,1),.85):0;
    opened=MathUtils.lerp(opened,target,1-Math.exp(-dt*31));
    jaw.quaternion.copy(baseJaw).multiply(delta.setFromAxisAngle(jawAxis,opened));
  }};
}

// Same retargeting, arm posture and facial finish as the Salon's V5 cinematic.
// The existing solo scene stays in charge of the camera and call permissions.
async function loadSalonV7(actor){
  const modelState={
    id:'m',root:actor.root,body:actor.body,previewHead:actor.previewHead,sit:0,
    testAppuis:true,reviewCut:true,faceCut:true,fluidCut:true,
  };
  const portrait=await makeOpeningDouble(modelState,{signal:AbortSignal.timeout(18000)});
  const motion=new SalonMotion(undefined,{angle:0},undefined,()=>.42);
  const gaze=createGazeMotion('m');
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let clock=0,jaw=0,round=0,spread=0;
  let attached=false;
  return {version:'v7',model:portrait.outer,update(pose,dt){
    if(!attached){attached=true;portrait.show(true);actor.previewHead=modelState.previewHead;}
    const elapsed=MathUtils.clamp(Number(dt)||0,0,.1);
    clock+=elapsed;
    const quiet=reduced?.matches===true;
    const gesture=quiet?null:pose?.gesture;
    // Keep eyes mostly on the visitor, with a little follow-through on gestures.
    const gazeYaw=quiet?0:MathUtils.clamp((gesture?.yaw||0)*.62+Math.sin(clock*.53)*.045,-.18,.18);
    const gazePitch=quiet?0:MathUtils.clamp((gesture?.pitch||0)*.27,-.11,.11);
    modelState.attention=gaze(gazeYaw,gazePitch,elapsed,0);
    const expression={gesture,look:gazeYaw,attention:modelState.attention};
    portrait.pose(motion.sampleSalonPose(null,0,clock,expression,actor.root.scale.y),{time:clock,poseGesture:gesture});
    const speaking=pose?.speaking===true;
    const f=1-Math.exp(-elapsed*39);
    jaw=MathUtils.lerp(jaw,speaking?MathUtils.clamp(Number(pose.jaw)||0,0,1):0,f);
    round=MathUtils.lerp(round,speaking?MathUtils.clamp(Number(pose.round)||0,0,1):0,f);
    spread=MathUtils.lerp(spread,speaking?MathUtils.clamp(Number(pose.spread)||0,0,1):0,f);
    portrait.speak(jaw,spread,quiet?0:Math.max(pose?.blink||0,modelState.attention.blink),{jaw,round,spread});
  }};
}
export async function loadAhmedConversationAvatar(actor){
  try{return await loadSalonV7(actor);}
  catch{return loadAhmedCinematicTrial();}
}
