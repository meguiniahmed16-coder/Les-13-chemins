import * as T from 'three';
import {createMovingTruck} from './demenagement-utilitaire.js';
import {harmoniseAhmedDemenagement,dressAhmedDemenagement} from './ahmed-demenagement.js';
import {loadAccueilActor} from './duo-accueil.js';
import {finishMarianneRencontre} from './marianne-rencontre-finitions.js';
import {sculptMarianneRencontre} from './marianne-rencontre-sculpt.js';
const status = document.querySelector('[role=status]');
const holder = document.getElementById('scene');
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.10;
holder.append(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0xece5db);
scene.add(new T.HemisphereLight(0xffffff,0xb9aaa0,2));
const key = new T.DirectionalLight(0xfff4ea,2.1);
key.position.set(-2,5,4);
scene.add(key);
const fill = new T.DirectionalLight(0xffffff,.8);
fill.position.set(3,2,-2);
scene.add(fill);
const camera = new T.PerspectiveCamera(31,1,.01,10);
const angle = document.getElementById('angle');
const size = document.getElementById('size');
const character = document.getElementById('character');
const pose = document.getElementById('pose');
const expression = document.getElementById('expression');
const clock = new T.Clock();
const stick = document.getElementById('stick');
const knob = stick.firstElementChild;
const keys = new Set();
const input = new T.Vector2(), target = new T.Vector2(), velocity = new T.Vector2();
const movingKeys = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','z','q'];
let pointer = null, phase = 0;
function moveStick(event) {
 const box = stick.getBoundingClientRect();
 input.set((event.clientX-box.left-box.width/2)/(box.width*.31),
  (event.clientY-box.top-box.height/2)/(box.height*.31)).clampLength(0,1);
 knob.style.transform = 'translate('+input.x*32+'px,'+input.y*32+'px)';
}
function release() {
 pointer=null;input.set(0,0);knob.style.transform='';
}
stick.onpointerdown = event => {
 pointer=event.pointerId;stick.setPointerCapture(pointer);moveStick(event);
};
stick.onpointermove = event => { if (event.pointerId===pointer) moveStick(event); };
stick.onlostpointercapture=release;
stick.onpointerup=release;
stick.onpointercancel=release;
window.addEventListener('keydown', event => {
 if (!movingKeys.includes(event.key) || (event.target.matches('input, select, button') && event.target!==stick)) return;
 event.preventDefault();keys.add(event.key);
});
window.addEventListener('keyup', event => keys.delete(event.key));
window.addEventListener('blur',()=>{keys.clear();release();});
const grid = new T.GridHelper(14,28,0xbcaa9a,0xd1c2b5);
scene.add(grid);
const truck=createMovingTruck();
scene.add(truck);
const truckSpace=new T.Vector3();
const bellyPose={
 left:1,right:1,
 leftTarget:{reach:12,height:-23,forward:32,palmDirection:[.44,-.10,-.89],fingerDirection:[.82,-.30,.20]},
 rightTarget:{reach:13,height:-37,forward:31,palmDirection:[-.43,.27,-.86],fingerDirection:[-.83,.31,.17]}
};
try {
 const marianne = await loadAccueilActor('f', fraction => status.textContent = 'Chargement ' + Math.round(fraction*100) + ' %', undefined, sculptMarianneRencontre);
 await finishMarianneRencontre(marianne.body);
 let actor=marianne,ahmed=null,pendingAhmed=null,poseAmount=0;
 scene.add(actor.root);
 character.disabled=false;
 character.onchange=async()=>{
  const id=character.value;
  character.disabled=true;
  try {
   if(id==='m'&&!ahmed){
    status.textContent='Ahmed se prépare…';
    pendingAhmed??=loadAccueilActor('m').then(async model=>{
     await dressAhmedDemenagement(model);
     harmoniseAhmedDemenagement(model.body);
     return model;
    }).catch(error=>{pendingAhmed=null;throw error;});
    ahmed=await pendingAhmed;
   }
   actor.root.removeFromParent();
   actor=id==='m'?ahmed:marianne;
   scene.add(actor.root);
   pose.checked=false;
   pose.disabled=id==='m';
   status.textContent='Modèle prêt';
  }catch(error){
   character.value=actor.id;
   status.textContent=error.message;
  }finally{
   character.disabled=false;
  }
 };
 pose.onchange=()=>{if(pose.checked){size.value='body';angle.value='.68';}};
 function resize() {
  renderer.setSize(holder.clientWidth,holder.clientHeight);
  camera.aspect=holder.clientWidth/holder.clientHeight;
  camera.updateProjectionMatrix();
 }
 new ResizeObserver(resize).observe(holder);
 resize();
 status.textContent = 'Modèle prêt';
 document.getElementById('reset').onclick=()=>{
  actor.root.position.set(0,0,0);actor.root.rotation.y=0;
  velocity.set(0,0);angle.value='.30';size.value='face';
 };

 renderer.setAnimationLoop(()=>{
  const dt=Math.min(clock.getDelta(),.08), t=clock.elapsedTime;
  const has=(...list)=>list.some(key=>keys.has(key));
  target.set(Number(has('ArrowRight','d'))-Number(has('ArrowLeft','a','q')),
   Number(has('ArrowDown','s'))-Number(has('ArrowUp','w','z'))).add(input).clampLength(0,1);
  if(target.lengthSq()>.01){size.value='body';pose.checked=false;}
  velocity.lerp(target,1-Math.exp(-dt*12));
  const step=velocity.length(), view=Number(angle.value);
  if(step>.025){
   const vx=Math.cos(view)*velocity.x+Math.sin(view)*velocity.y;
   const vz=-Math.sin(view)*velocity.x+Math.cos(view)*velocity.y;
   const nextX=T.MathUtils.clamp(actor.root.position.x+vx*dt*1.2,-4.5,4.5);
   const nextZ=T.MathUtils.clamp(actor.root.position.z+vz*dt*1.2,-4.5,4.5);
   const clearTruck=(x,z)=>{
    truck.worldToLocal(truckSpace.set(x,0,z));
    return Math.abs(truckSpace.x)>1.18 || truckSpace.z>2.12 || truckSpace.z<-2.57;
   };
   if(clearTruck(nextX,actor.root.position.z))actor.root.position.x=nextX;
   if(clearTruck(actor.root.position.x,nextZ))actor.root.position.z=nextZ;
   const heading=Math.atan2(vx,vz);
   const difference=heading-actor.root.rotation.y;
   actor.root.rotation.y+=Math.atan2(Math.sin(difference),Math.cos(difference))*(1-Math.exp(-dt*9));
   phase=(phase+dt*step*1.65)%1;
  }
  truck.visible=size.value==='body';
  grid.visible=size.value==='body';
  const a=Number(angle.value), close=size.value==='face', targetY=close?(actor.id==='m'?1.65:1.59):.87, radius=close?.73:4.35;
  camera.position.set(Math.sin(a)*radius,targetY+.01,Math.cos(a)*radius);
  camera.position.x+=actor.root.position.x;
  camera.position.z+=actor.root.position.z;
  camera.lookAt(actor.root.position.x,targetY,actor.root.position.z+.018);
  poseAmount=T.MathUtils.damp(poseAmount,pose.checked&&actor.id==='f'?1:0,5,dt);
  const poseGesture=poseAmount>.008?{...bellyPose,left:poseAmount,right:poseAmount}:null;
  actor.pose(0,{time:t,gait:step>.025?{phase,strength:step}:null,poseGesture,attention:{yaw:0,pitch:0,dt}});
  const jaw=expression.checked ? .26*Math.pow(.5+.5*Math.sin(t*8),2) : 0;
  actor.speak(jaw,jaw*.3,actor.attention?.blink||0,{round:jaw*.4});
  renderer.render(scene,camera);
 });
} catch (error) {
 status.textContent=error.message;
 throw error;
}
