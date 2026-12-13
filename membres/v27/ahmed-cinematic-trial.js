import {AnimationMixer, Box3, Vector3, Quaternion, MathUtils} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';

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
