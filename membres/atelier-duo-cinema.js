import { Box3, Object3D, Vector3 } from 'three';
import { loadAccueilActor } from './duo-accueil.js';
import { sampleMouth, prepareMouthTrack } from './duo-articulation.js';
import { dialogueEnregistre } from './duo-repliques.js';
import { speechFrame } from './atelier-face-fit.js';

const maleLines=['Prends place.','Un monde de masques. Un monde d’illusions.'];
const settings={jaw:.72,wide:.72,round:.85,close:.95};

async function voiceTakes(id,signal) {
 const urls=[];
 try {
  if(id==='f'){
   const res=await fetch('/membres/v27/marianne-voix.json',{signal});
   if(!res.ok)throw Error('Les repères de la voix de Marianne sont indisponibles.');
   const timing=await res.json();
   return {clips:timing.segments.filter(s=>s.text).map(s=>({...s,url:'/membres/v27/marianne-voix.mp3'})),timing,urls};
  }
  const clips=[];
  for(const text of maleLines){
   const blob=await dialogueEnregistre('m',text);signal.throwIfAborted();
   const track=await prepareMouthTrack(blob,text),url=URL.createObjectURL(blob);
   urls.push(url);clips.push({text,track,url,start:0});
  }
  return {clips,urls};
 }catch(error){urls.forEach(url=>URL.revokeObjectURL(url));throw error;}
}

export async function loadCinemaRehearsal(id,signal,progress) {
 const actor=await loadAccueilActor(id,progress,signal);
 let takes;
 try{signal.throwIfAborted();takes=await voiceTakes(id,signal);signal.throwIfAborted();}
 catch(error){takes?.urls.forEach(url=>URL.revokeObjectURL(url));disposeRehearsal(actor.root);throw error;}
 const {clips,urls,timing}=takes,media=new Audio();
 let clip=null,gazeStart=-10,gazeTest=false,phase=0,blink=0;
 actor.pose(0);actor.speak();actor.root.updateMatrixWorld(true);
 const eyeBoxes=[5,6].map(index=>new Box3().setFromObject(actor.body.getObjectByName('portrait-'+index),true));
 const eyeWidth=eyeBoxes[0].clone().union(eyeBoxes[1]).getSize(new Vector3()).x;
 const [a,b]=eyeBoxes.map(box=>box.getCenter(new Vector3()));
 const lateral=b.clone().sub(a).normalize(),up=new Vector3(0,1,0);
 const forward=lateral.clone().cross(up).normalize();
 const eyePosition=a.add(b).multiplyScalar(.5);
 const skull=actor.previewHead.parent;
 function marker(position){
  const mark=new Object3D();mark.position.copy(skull.worldToLocal(position.clone()));skull.add(mark);return mark;
 }
 const markers={
  eyes:marker(eyePosition),face:marker(eyePosition.clone().addScaledVector(up,-.034).addScaledVector(forward,-.034)),
  lateral:marker(eyePosition.clone().add(lateral)),forward:marker(eyePosition.clone().add(forward))
 };
 const middle=new Vector3(),axis=new Vector3();
 function stop(){media.pause();clip=null;actor.speak(0,0,blink);}
 media.addEventListener('ended',stop);
 const speech={clips,media,stop,
  async play(index){
   stop();clip=clips[index];media.src=clip.url;media.currentTime=clip.start;
   await media.play();
  },
  dispose(){stop();media.removeAttribute('src');media.load();urls.forEach(url=>URL.revokeObjectURL(url));}
 };
 const pulse=(age,at)=>Math.max(0,1-Math.abs(age-at)/.10);
 return {group:actor.root,model:actor.body,eyeWidth,speech,
  anchors:{body:new Vector3(0,.83,0)},
  facePoint(kind,out){return markers[kind==='eyes'?'eyes':'face'].getWorldPosition(out);},
  viewDirection(angle,out){
   markers.eyes.getWorldPosition(middle);
   markers.forward.getWorldPosition(out).sub(middle).normalize().multiplyScalar(Math.cos(angle));
   markers.lateral.getWorldPosition(axis).sub(middle).normalize();
   return out.addScaledVector(axis,Math.sin(angle)).normalize();
  },
  look(which,time){gazeTest=which==='test';gazeStart=time;},
  animate(clock,dt,distance,strength){
   phase=(phase+distance/(.65*1.10*actor.root.scale.y))%1;
   const age=clock-gazeStart;
   const yaw=gazeTest&&age<2.4?.78*Math.sin(2*Math.PI*age/2.4):0;
   const pitch=gazeTest&&age>=2.4&&age<4.2?.32*Math.sin(2*Math.PI*(age-2.4)/1.8):0;
   actor.pose(0,{time:clock,gait:{phase,strength},attention:{yaw,pitch,dt}});
   blink=Math.max(actor.attention?.blink||0,gazeTest?Math.max(pulse(age,4.5),pulse(age,4.83)):pulse(age,.10));
   let pose;
   if(clip&&!media.paused){
    if(media.currentTime>=(clip.end??Infinity))stop();
    else if(timing){
     const f=speechFrame(timing,media.currentTime,settings);
     pose={jaw:f.Ouvrir,spread:f.SourireG,round:f.Rond,seal:f.Pincer,teeth:f.Decouvrir};
    }else pose=sampleMouth(clip.track,{seconds:media.currentTime,fraction:media.currentTime/(media.duration||1),energy:.12});
   }
   actor.speak(pose?.jaw||0,pose?.spread||0,blink,pose);
  }
 };
}

export function disposeRehearsal(model){
 const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
 model.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.skeleton)skeletons.add(o.skeleton);
  for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}
 });
 for(const t of textures){t.dispose();t.source?.data?.close?.();}
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());skeletons.forEach(s=>s.dispose());
}
