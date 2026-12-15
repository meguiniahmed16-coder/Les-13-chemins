/* CAMARADES ! — Chemin III, page 59–60, personnages du salon.
 * Le plateau seul attribue les points et les sauvegarde, sans doublons.
 */
import * as T from 'three';
import {crowdLayout,crowdMotion,cordonPosition} from './manifestation-formation.js';
import {loadCortege,makeMarcher,poseMarcher,backgroundMarchers} from './manifestation-personnages.js';
import {newDemo,demoAction,DEMO_STEPS} from './manifestation-demo.js';
import {followPalm,bannerCorners,readableTextGeometry} from './manifestation-props.js';
import {ParkSoftwareRenderer} from './catalogne-software.js';
import {createParisCity,schoolFrontages} from './manifestation-paris.js';
import {imported,loadParisAssets} from './manifestation-imports.js';
import {createOfficer} from './manifestation-crs.js';
import {createRepublicMonument} from './manifestation-monument.js';
import {PARIS_NODES,PARIS_STREETS,newWalk,streetChoices,chooseStreet,advanceWalk,restoreWalk,mapMarkup} from './manifestation-walk.js';
import {newRun,advance,yellow,callFromStatue,selectTarget,selectNext,availableTargets,activeWave,gameInstruction,red,clamp,distance,OBJECTIFS,behindNarrator,CRS_WAVES,WEAPONS,FLAG,STATUE} from './manifestation-core.js';
const $=id=>document.getElementById(id);
const canvas=$('world'),score=$('score'),hint=$('hint'),title=$('goal'),label=$('phase');
const steps=[1,2,3].map(n=>$('step'+n)),overlay=$('overlay'),speech=$('speech');
const meter=$('meter'),meterValue=$('meterValue');
const embedded=new URLSearchParams(location.search).get('embedded')==='1';
let sessionId='standalone',serverSteps=[],run=newRun(),playing=false,paused=false,gameReady=false;
let previous=0,stageInWorld=0,sceneGroup=null,hero=null,crowdActors=[],stageFlags=[],bastilleCrowd=null,bastilleActors=[],policeGroups=[],heartBursts=[],heartAscents=[],escortInstances=null,redHeld=false,soundOn=false,voices=null,cheerUntil=0;
let walk=null,trail=[],trailDistance=0,rallyUntil=0,talkIndex=0,lastWalkSave=0;
const WALK_KEY='treize-camarades-promenade-v1';
const NEAR_CROWD=44,FAR_CROWD=144;
let demoSession=null,demoReturn=null,demoWasPaused=false;
let crowdLoading=false,carriedProps=[],carriedBanners=[],pedestrians=[],nextChant=0,chantIndex=0,chantUntil=0,ambientTime=0,previousPedestrianRefresh=0;
let joy={x:0,y:0},keys=new Set(),pointerId=null,actionTransition=0,showSpeechUntil=0,lastHud=0;
let squareReveal=0,viewYaw=0,viewLift=0;
let sightPanels=[],officerPool=[],nextAllyShot=0;
let cameraOrbit=0,cameraOrbitLeft=0,cornerTurn=0,avenueExtended=false,bastilleReady=false;
let lastControlDisplay=0,renderFailureReported=false,lastInstructionKey=null;
let pickableMeshes=[],pickupActors=[],selectionMarker=null,allyEffects=[],targetRaycaster=new T.Raycaster(),weaponProp=null,extraFollowersActive=false;
let redGuide=null,guideStop=0;
const GUIDE_STOPS=[{x:-2.8,z:-3},{x:0,z:4.2},{x:3.1,z:10}];
const rnd=(n)=>{let x=Math.sin(n*289.117+21.7)*43931.883;return x-Math.floor(x);};
const mat=(c,metal=0)=>new T.MeshStandardMaterial({color:c,roughness:.86,metalness:metal});
const colors={
 stone:[0xd8d1bb,0xc5c1b0,0xbfb7a1,0xe0d6bd,0xddd8c8],
 coat:[0x476e65,0xb45f4a,0x364c68,0x90774f,0x5b4d64,0x3b5952,0x9f8c6d,0x635b4d,0x9e665c],
 skin:[0xd9a176,0x966044,0xe4bf95,0x6b4738,0xc78a65,0xa97a58,0xf1c8a4],
 hair:[0x382b27,0x67402c,0x9b6a3d,0x26272b,0x513b34]
};
const world=new T.Scene();world.background=new T.Color(0xc3d3d5);world.fog=new T.FogExp2(0xc3d3d5,.0055);
const camera=new T.PerspectiveCamera(62,16/9,.08,190);
let renderer;
try{
 renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.setPixelRatio(Math.min(1.4,devicePixelRatio||1));
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.19;
 gameReady=false;
}catch(error){
 try{renderer=new ParkSoftwareRenderer({canvas});camera.far=76;camera.updateProjectionMatrix();canvas.dataset.renderer='compatible';}
 catch{ $('overlayTitle').textContent='La 3D ne démarre pas';$('overlayText').textContent='Réessaie après avoir fermé les autres jeux.';$('start').hidden=true;}
}
canvas.dataset.version='camarades-cortege-v3';
canvas.dataset.renderer??='webgl';
const ambient=new T.HemisphereLight(0xe8f3ff,0x90816e,1.85);world.add(ambient);
const sun=new T.DirectionalLight(0xffebcb,2.55);sun.position.set(-13,34,21);world.add(sun);
const gBox=new T.BoxGeometry(1,1,1),gSphere=new T.SphereGeometry(1,10,8);
const gCyl=new T.CylinderGeometry(1,1,1,9),gCone=new T.ConeGeometry(1,1,8);
function mesh(geo,m,x=0,y=0,z=0,sx=1,sy=1,sz=1){const ob=new T.Mesh(geo,m);ob.position.set(x,y,z);ob.scale.set(sx,sy,sz);return ob;}
function addBox(group,x,y,z,sx,sy,sz,color){
 const b=mesh(gBox,mat(color),x,y,z,sx,sy,sz);group.add(b);return b;
}
function roundedText(text,width=3,background='#f0e2c2',color='#344c40'){
 // DOM overlay only; no web fonts or text textures need to download.
 const c=document.createElement('canvas');c.width=512;c.height=128;
 const cx=c.getContext('2d');cx.fillStyle=background;cx.fillRect(0,0,512,128);
 cx.fillStyle=color;cx.font='bold 45px Georgia';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(text,256,68,488);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const obj=new T.Mesh(readableTextGeometry(width,width/4),new T.MeshBasicMaterial({map:tex,side:T.FrontSide}));
 return obj;
}
function flag(parent,style,x,y,z,height=3.1){
 const root=new T.Group();root.position.set(x,y,z);parent.add(root);
 const pole=mesh(gCyl,mat(0x5a4e3b,.1),0,height/2,0,.027,height,.027);root.add(pole);
 const cs=style==='france'?[0x1c376a,0xe8ece2,0xbb342e]:[0xc2363e,0xc2363e,0xc2363e];
 const fabric=[];
 for(let n=0;n<3;n++){
  const gm=new T.PlaneGeometry(.46,.78,7,3);
  const cloth=mesh(gm,new T.MeshStandardMaterial({color:cs[n],side:T.DoubleSide,roughness:.94}),
   .23+n*.46,height-.55,0);
  root.add(cloth);fabric.push({gm,base:gm.attributes.position.array.slice(),phase:n*.4});
 }
 stageFlags.push({fabric,root});return root;
}

function person(id,opts={}){
 return makeMarcher(id,opts);
}
function walking(actor,time,strength,signal=false){
 poseMarcher(actor,time,strength,signal,camera.position);
}
function buildings(root,start,end,light=false){
 const len=end-start,mid=(start+end)/2;
 const canopy=mat(0x587359),slate=mat(0x4f5d64);
 // Chaussée, trottoirs surélevés et bordures en pierre (style rue parisienne).
 addBox(root,0,-.18,mid,17,.28,len+8,0x595d60);
 addBox(root,0,-.029,mid,16,.025,len+8,0x777773);
 for(const side of [-1,1]){
  addBox(root,side*10.35,-.02,mid,4.65,.22,len+8,0xd8cbb5);
  addBox(root,side*8.15,.11,mid,.25,.24,len+8,0xb0a596);
 }
 root.add(schoolFrontages(start,end,imported.quartier.scene));
 for(let z=start+4;z<end;z+=light?19:11){
  addBox(root,-2.9,-.004,z,.09,.022,2.15,0xe7dfcc);
  addBox(root,2.9,-.004,z,.09,.022,2.15,0xe7dfcc);
 }
 // Passages piétons, terrasses, platanes et réverbères à intervalles espacés.
 for(let z=start+15;z<end;z+=55)
  for(let x=-6.6;x<=6.6;x+=1.5)addBox(root,x,.003,z,.78,.026,2.4,0xece6d8);
 for(let z=start+12;z<end;z+=light?35:25)for(const side of [-1,1]){
  addBox(root,side*8.85,2.75,z,.12,5.5,.12,0x3f4b47);
  addBox(root,side*8.5,5.45,z,.7,.16,.3,0xdfd4b3);
  addBox(root,side*10.25,1.8,z+8,.3,3.6,.3,0x735c47);
  root.add(mesh(gSphere,canopy,side*10.25,4.35,z+8,1.45,1.9,1.35));
 }
}

function parisBackdrop(root,start,end){
 // L'ancienne couronne bouchait la perspective : façades uniquement sur les flancs.
 // 36 maisons à x >= 32, en laissant l'avenue centrale totalement dégagée.
 const count=36,facades=new T.InstancedMesh(gBox,mat(0xffffff),count);
 const roofs=new T.InstancedMesh(gBox,mat(0xffffff),count);
 const chimneys=new T.InstancedMesh(gBox,mat(0xffffff),count);
 const obj=new T.Object3D();
 const shades=[0xd9b69f,0xebd2b5,0xb2ced1,0xd4c4aa,0xd7b4ae,0xc4d0b9,0xd2c0d3];
 for(let i=0;i<count;i++){
  const side=i%2===0?-1:1,rank=Math.floor(i/2);
  const x=side*(32+(rank%3)*2.4),z=start-10+rank*(end-start+26)/17;
  const h=15+rnd(i+12)*13,width=9+rnd(i+29)*5;
  obj.rotation.set(0,0,0);
  obj.position.set(x,h/2,z);obj.scale.set(width,h,9.6);obj.updateMatrix();
  facades.setMatrixAt(i,obj.matrix);facades.setColorAt(i,new T.Color(shades[i%shades.length]));
  obj.position.y=h+.65;obj.scale.set(width+1.3,1.3,10.4);obj.updateMatrix();
  roofs.setMatrixAt(i,obj.matrix);roofs.setColorAt(i,new T.Color(i%3===0?0x526174:0x75838b));
  obj.position.set(x+side*1.1,h+2,z);obj.scale.set(.7,1.75,.6);obj.updateMatrix();
  chimneys.setMatrixAt(i,obj.matrix);chimneys.setColorAt(i,new T.Color(0xb39278));
 }
 root.add(facades,roofs,chimneys);
}
function parisStreetDetails(root,start,end){
 // Bancs, bornes, commerces, stores, une entrée de métro et un kiosque.
 for(let i=0,z=start+13;z<end-6;z+=27,i++){
  const side=i%2===0?-1:1,x=side*9.7;
  addBox(root,x,.47,z,1.7,.16,.50,0x395648);
  addBox(root,x,.88,z-.19,1.7,.72,.14,0x3c5b4d);
  for(const dx of [-.68,.68])addBox(root,x+dx,.24,z,.12,.46,.38,0x243c39);
  for(const dz of [-2.3,2.3]){
   root.add(mesh(gCyl,mat(0x364644),side*8.1,.47,z+dz,.14,.90,.14));
   root.add(mesh(gSphere,mat(0x6f786e),side*8.1,.95,z+dz,.17,.14,.17));
  }
  const awning=addBox(root,side*11.25,3.1,z+5,1.8,.15,3.7,
   [0xb64338,0x4c7768,0xe5b35b][i%3]);awning.rotation.z=side*.14;
  for(const dz of [-1.4,0,1.4])addBox(root,side*11.25,2.98,z+5+dz,1.7,.035,.06,0xf4eedf);
 }
 const metroZ=Math.max(start+7,-8),mx=-9.65;
 for(const side of [-1,1]){
  addBox(root,mx+side*.98,.87,metroZ,.12,1.6,.12,0x3e6d57);
  root.add(mesh(gSphere,mat(0x416f55),mx+side*.98,1.74,metroZ,.15,.15,.15));
 }
 const metro=roundedText('MÉTRO',2.1,'#ce3e36','#fff8e8');
 metro.position.set(mx,2.03,metroZ);metro.rotation.y=Math.PI/2;root.add(metro);
 const z=start+26,x=10.25;
 addBox(root,x,1.35,z,2.3,2.65,1.5,0x375449);
 addBox(root,x,2.83,z,2.8,.28,2.1,0x60745e);
 addBox(root,x,1.49,z-.79,1.5,1.0,.09,0xe6d4aa);
 const news=roundedText('JOURNAUX',2.2,'#ebc56e','#3e504a');
 news.position.set(x,2.5,z-.87);root.add(news);
 // Végétation et éclairage sur les trottoirs, jamais devant le joueur.
 for(let row=0,at=start+7;at<end-5;at+=19,row++){
  for(const side of [-1,1]){
   const treeX=side*10.45,lightX=side*9.4;
   root.add(mesh(gCyl,mat(0x725b43),treeX,1.75,at,.22,3.5,.22));
   root.add(mesh(gSphere,mat(row%2?0x64855b:0x769661),treeX,4.35,at,1.18,1.75,1.18));
   root.add(mesh(gCyl,mat(0x334745),lightX,2.6,at+8,.065,5.2,.065));
   root.add(mesh(gSphere,new T.MeshBasicMaterial({color:0xffe6aa}),lightX,5.25,at+8,.22,.26,.22));
  }
 }
 parisSidewalkPedestrians(root,start,end);
}
// Passants légers instanciés : 16 silhouettes exclusivement sur les trottoirs.
function parisSidewalkPedestrians(root,start,end){
 const passants=backgroundMarchers(root,16);
 for(let i=0;i<passants.count;i++){
  const side=i%2===0?-1:1,rank=Math.floor(i/2);
  passants.set(i,side*(10.1+(rank%3)*.55),.08,start+6+rank*(end-start-9)/8,side*(.6+rnd(i)*1.5));
 }
 passants.finish();
}
function statue(sceneRoot){
 const root=new T.Group();root.position.x=STATUE.x;sceneRoot.add(root);
 const monument=createRepublicMonument(imported.monument.scene);monument.position.z=STATUE.z;root.add(monument);
}
function makeCrowd(root,count,baseZ,{reveal=false,spread=7}={}){
 const layout=crowdLayout(count,spread,count===16?6.7:12.8,count===16?415:721,count===16);
 return layout.map((slot,i)=>{
  const guy=person(i+17+(reveal?221:0),count===NEAR_CROWD&&i===3?{role:'firmin'}:{});
  guy.position.set(slot.x,0,baseZ-slot.back);guy.rotation.y=slot.turn;root.add(guy);
  return {guy,slot,x:slot.x,z:baseZ-slot.back,seed:i};
 });
}
function distantCrowd(root,baseZ,count,follow=false){
 const group=backgroundMarchers(root,count);
 group.layout=crowdLayout(count,6.65,30.5,1205);
 group.layout.forEach((s,i)=>group.set(i,s.x,0,baseZ-s.back,s.turn));
 group.finish();if(follow)escortInstances=group;
}
function moveEscortInstances(time){
 if(!escortInstances)return;
 const center=(run.phase===3?run.leaderZ:run.z-6.8)-14;
 escortInstances.layout.forEach((s,i)=>{
  const m=crowdMotion(s,time);
  escortInstances.set(i,clamp(run.x*.17+s.x+m.side,-7.7,7.7),m.bob,center-s.back+m.forward,m.yaw,m.lift,m.stride);
 });
 escortInstances.finish();
}
function heldFlag(actor,style,height=3.15){
 const prop=flag(actor,style,0,0,0,height);actor.userData.holding=true;
 watchPanel(prop,prop.children.slice(1));
 carriedProps.push({prop,actor,grip:1.15});return prop;
}
function heldSign(actor,text,paint='#f3e1b9',width=2.8){
 const prop=new T.Group();actor.add(prop);actor.userData.holding=true;
 prop.add(mesh(gCyl,mat(0x80664b),0,1.25,0,.026,2.5,.026));
 const board=roundedText(text,width,paint,'#3d493d');board.position.set(0,2.6,0);prop.add(board);watchPanel(prop,[board]);
 carriedProps.push({prop,actor,grip:1.15});return prop;
}
function carriedBanner(root,left,right,text,paint='#f5d16e'){
 left.userData.holding=true;right.userData.holding=true;
 const group=new T.Group();root.add(group);
 const board=roundedText(text,5.5,paint,'#343e53');board.geometry.dispose();
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(24),3).setUsage(T.DynamicDrawUsage));
 geo.setAttribute('uv',new T.Float32BufferAttribute([1,1,0,1,0,0,1,0,0,1,1,1,1,0,0,0],2));geo.setIndex([0,1,2,0,2,3,4,6,5,4,7,6]);board.geometry=geo;group.add(board);
 const poles=[0,1].map(()=>{const pole=mesh(gCyl,mat(0x685a48),0,0,0,.03,2.45,.03);group.add(pole);return pole;});
 watchPanel(group,[board]);
 carriedBanners.push({group,left,right,board,poles});
}
function crowdSymbols(root,tricolor=false){
 for(const [index,text,paint]of [[0,'NON À LE PEN','#ffdf80'],[8,'SOLIDARITÉ','#ffd2dc'],[18,'DÉMOCRATIE','#cdecc1'],[24,'TOUS ENSEMBLE','#f1c174']])heldSign(crowdActors[index].guy,text,paint);
 for(const [index,style]of [[3,'red'],[12,'france'],[21,'red'],[33,'france']])heldFlag(crowdActors[index].guy,style);
}
function updateCarriedProps(){
 for(const {prop,actor,grip}of carriedProps)followPalm(prop,actor,grip);
 for(const {group,left,right,board,poles}of carriedBanners){
  const {a,b,vertices}=bannerCorners(left,right,group);
  board.geometry.attributes.position.array.set([...vertices,...vertices]);board.geometry.attributes.position.needsUpdate=true;
  board.geometry.computeVertexNormals();board.geometry.computeBoundingSphere();
  for(const [i,p]of [a,b].entries())poles[i].position.set(p.x,p.y+.425,p.z);
 }
}

function watchPanel(root,surfaces){
 sightPanels.push({root,surfaces,bounds:new T.Box3(),opacity:1});
}
const sightRay=new T.Ray(),sightHit=new T.Vector3(),sightBox=new T.Box3();
function clearCordonSight(dt){
 const wave=!walk&&run.phase===3&&activeWave(run),rays=[];
 if(wave){
  const display=activePoliceWave(wave.id);
  if(display?.group.visible){
   for(const o of display.actors){
    if(!o.actor.visible)continue;
    for(const y of [1.05,1.70]){
     const point=o.actor.localToWorld(new T.Vector3(0,y,0)).sub(camera.position);
     rays.push({length:point.length(),direction:point.normalize()});
    }
   }
  }
 }
 for(const panel of sightPanels){
  const {root,surfaces,bounds}=panel;
  let blocked=false;
  if(rays.length&&root.parent?.visible){
   bounds.makeEmpty();
   for(const surface of surfaces){
    surface.updateWorldMatrix(true,false);
    if(!surface.geometry.boundingBox||surface.geometry.attributes.position.usage===T.DynamicDrawUsage)surface.geometry.computeBoundingBox();
    bounds.union(sightBox.copy(surface.geometry.boundingBox).applyMatrix4(surface.matrixWorld));
   }
   bounds.expandByScalar(.16);
   blocked=rays.some(({length,direction})=>{
    sightRay.set(camera.position,direction);
    return sightRay.intersectBox(bounds,sightHit)&&sightHit.distanceToSquared(camera.position)<length*length;
   });
  }
  const target=blocked?.12:1;
  panel.opacity=T.MathUtils.damp(panel.opacity,target,blocked?23:9,dt);
  if(Math.abs(panel.opacity-target)<.012)panel.opacity=target;
  for(const surface of surfaces){
   const m=surface.material,blended=panel.opacity<1;
   if(m.transparent!==blended){m.transparent=blended;m.depthWrite=!blended;m.needsUpdate=true;}
   m.opacity=panel.opacity;surface.visible=!renderer.isSoftwareRenderer||panel.opacity>.45;
  }
 }
}
function riotOfficer(index){
 return createOfficer(imported.agent,index);
}
function createPoliceWaves(root){
 officerPool=[];nextAllyShot=0;
 policeGroups=CRS_WAVES.map(wave=>{
  const group=new T.Group();group.visible=false;group.position.z=wave.anchor;root.add(group);
  return {id:wave.id,group,actors:[],anchor:wave.anchor};
 });
}
function assembleCordon(display,wave){
 // Reuse the same rigged officers as each successive cordon grows.
 for(let i=0;i<wave.officers.length;i++){
  if(!officerPool[i]){
   const officer=riotOfficer(i);
   officer.actor.scale.setScalar(1.30);
   officer.hit=mesh(gBox,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),
    0,1.45,0,1.25,2.9,1.10);
   pickableMeshes.push(officer.hit);officerPool.push(officer);
  }
  const officer=officerPool[i],slot=cordonPosition(i,wave.officers.length);
  officer.baseX=slot.x;officer.baseZ=slot.z;officer.hit.userData.pickTarget={type:'crs',wave:wave.id,id:i};
  display.group.add(officer.actor,officer.hit);display.actors.push(officer);
 }
}
function activePoliceWave(id){return policeGroups.find(w=>w.id===id);}
function officerWorldPoint(waveId,officerId){
 const display=activePoliceWave(waveId),officer=display?.actors[officerId];
 if(!officer)return null;
 display.group.updateMatrixWorld(true);
 return officer.actor.localToWorld(new T.Vector3(0,1.45,-.30));
}
function updatePoliceWaves(time){
 if(run.phase!==3)return;
 for(const display of policeGroups){
  const wave=run.crsWaves.find(w=>w.id===display.id);
  if(!wave){display.group.visible=false;continue;}
  display.group.visible=wave.status==='active';
  if(!display.group.visible)continue;
  if(!display.actors.length)assembleCordon(display,wave);
  const approaches=Math.max(0,run.clock-wave.startedAt);
  display.group.position.set(Math.sin(time*.6+wave.id)*.15,0,
   Math.max(run.z+6.3,display.anchor-approaches*4));
  for(let i=0;i<display.actors.length;i++){
   const officer=display.actors[i],state=wave.officers[i];
   officer.actor.visible=state.status==='standing';
   officer.hit.visible=state.status==='standing';
   if(!officer.actor.visible)continue;
   officer.update(time,display.anchor-approaches*4>run.z+6.3);
   officer.actor.position.x=officer.baseX+Math.sin(time*.84+i*1.6)*.18;
   officer.actor.position.z=officer.baseZ+Math.cos(time*1.2+i)*.12;
   officer.actor.position.y=0;
   officer.hit.position.x=officer.actor.position.x;
   officer.hit.position.z=officer.actor.position.z;
  }
 }
}
const heartShape=new T.Shape();
heartShape.moveTo(0,-.23);heartShape.bezierCurveTo(-.24,-.04,-.46,.21,-.27,.4);
heartShape.bezierCurveTo(-.1,.56,0,.37,0,.31);
heartShape.bezierCurveTo(.05,.47,.19,.53,.3,.36);
heartShape.bezierCurveTo(.47,.16,.24,-.04,0,-.23);
const kissShape=new T.Shape();
kissShape.moveTo(-.46,0);
kissShape.bezierCurveTo(-.33,.16,-.20,.20,-.07,.08);
kissShape.bezierCurveTo(.02,.18,.12,.20,.22,.08);
kissShape.bezierCurveTo(.34,.15,.44,.10,.49,0);
kissShape.bezierCurveTo(.28,-.31,-.2,-.32,-.46,0);
const projectileGeos={
 heart:new T.ExtrudeGeometry(heartShape,{depth:.1,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:1,steps:1}),
 kiss:new T.ExtrudeGeometry(kissShape,{depth:.1,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:1,steps:1}),
 flower:new T.SphereGeometry(1,12,9)
};
function makeSymbol(kind,size=1){
 if(kind==='flower'){
  const flower=new T.Group();
  for(let i=0;i<6;i++){
   const angle=i*Math.PI/3;
   const petal=mesh(gSphere,new T.MeshBasicMaterial({color:i%2?0xf59ed5:0xff67bd,transparent:true,opacity:1,depthWrite:false}),
    Math.cos(angle)*.31,Math.sin(angle)*.31,0,.29,.37,.11);
   petal.rotation.z=angle-Math.PI/2;flower.add(petal);
  }
  flower.add(mesh(gSphere,new T.MeshBasicMaterial({color:0xffde56}),0,0,.14,.24,.24,.13));
  flower.scale.setScalar(size);return flower;
 }
 const meshObj=new T.Mesh(projectileGeos[kind],new T.MeshBasicMaterial({
  color:kind==='kiss'?0xff3474:0xff3263,transparent:true,opacity:1,depthWrite:false,side:T.DoubleSide
 }));
 meshObj.scale.setScalar(size);
 return meshObj;
}
function disposeSymbol(obj){
 obj.traverse(child=>{if(child.isMesh&&child.material)child.material.dispose();});
 obj.parent?.remove(obj);
}
function symbolOpacity(obj,opacity){obj.traverse(node=>{if(node.isMesh&&node.material&&node.material.transparent)node.material.opacity=opacity;});}
function sendProjectile(waveId,officerId,kind,duration=.78){
 const target=officerWorldPoint(waveId,officerId);
 if(!target||!sceneGroup)return;
 const from=new T.Vector3(run.x,run.height+1.55,run.z+.48);
 const symbol=makeSymbol(kind,kind==='flower'?1.14:1.48);
 symbol.position.copy(from);sceneGroup.add(symbol);
 heartBursts.push({symbol,wave:waveId,officer:officerId,kind,from,elapsed:0,duration});
}
function transformOfficer(waveId,officerId,kind){
 const display=activePoliceWave(waveId),officer=display?.actors[officerId];
 if(!officer||!sceneGroup)return;
 const at=officerWorldPoint(waveId,officerId);if(!at)return;
 officer.actor.visible=false;officer.hit.visible=false;
 const symbol=makeSymbol(kind,.4);symbol.position.copy(at);sceneGroup.add(symbol);
 heartAscents.push({symbol,kind,at,elapsed:0,duration:3.2,
  twist:waveId*.52+officerId*.71});
 const shot=heartBursts.find(a=>a.wave===waveId&&a.officer===officerId);
 if(shot)shot.elapsed=shot.duration;
}
function animateProjectiles(dt){
 for(let i=heartBursts.length-1;i>=0;i--){
  const fx=heartBursts[i];fx.elapsed+=dt;
  const p=Math.min(1,fx.elapsed/fx.duration);
  const goal=officerWorldPoint(fx.wave,fx.officer);
  if(goal)fx.symbol.position.lerpVectors(fx.from,goal,p);
  fx.symbol.position.y+=Math.sin(p*Math.PI)*.28;
  fx.symbol.quaternion.copy(camera.quaternion);
  fx.symbol.scale.setScalar((fx.kind==='flower'?1.13:1.5)+Math.sin(p*Math.PI)*.35);
  symbolOpacity(fx.symbol,p>.90?Math.max(.05,(1-p)/.1):1);
  if(p>=1){disposeSymbol(fx.symbol);heartBursts.splice(i,1);}
 }
 for(let i=heartAscents.length-1;i>=0;i--){
  const fx=heartAscents[i];fx.elapsed+=dt;
  const p=Math.min(1,fx.elapsed/fx.duration);
  fx.symbol.position.set(fx.at.x+Math.sin(fx.elapsed*2.3+fx.twist)*.55,
   fx.at.y+fx.elapsed*3.1,fx.at.z+.1*fx.elapsed);
  fx.symbol.quaternion.copy(camera.quaternion);
  fx.symbol.scale.setScalar(.38+2.0*Math.min(1,fx.elapsed/.4));
  symbolOpacity(fx.symbol,p>.7?Math.max(0,(1-p)/.3):1);
  if(p>=1){disposeSymbol(fx.symbol);heartAscents.splice(i,1);}
 }
 // Illusion multijoueur : les alliés lancent des symboles autonomes,
 // qui s'estompent AVANT les CRS et ne comptent jamais d'impact.
 for(let i=allyEffects.length-1;i>=0;i--){
  const fx=allyEffects[i];fx.elapsed+=dt;
  const p=Math.min(1,fx.elapsed/fx.duration);
  fx.symbol.position.lerpVectors(fx.from,fx.to,p);
  fx.symbol.position.y+=Math.sin(p*Math.PI)*.9;
  fx.symbol.quaternion.copy(camera.quaternion);
  fx.symbol.scale.setScalar(fx.baseSize*(1+.25*Math.sin(p*Math.PI)));
  symbolOpacity(fx.symbol,p>.72?Math.max(0,(1-p)/.28):1);
  if(p>=1){disposeSymbol(fx.symbol);allyEffects.splice(i,1);}
 }
}
function animateAllyAttacks(time){
 if(run.phase!==3||!activeWave(run)||!sceneGroup||!crowdActors.length)return;
 if(time<nextAllyShot)return;
 nextAllyShot=time+.56;
 const w=activeWave(run),display=activePoliceWave(w.id);
 const follower=crowdActors[Math.floor(time*7)%crowdActors.length];
 if(!follower||!display)return;
 const from=new T.Vector3(follower.guy.position.x,2.2,follower.guy.position.z+.3);
 // L'attaque alliée ne rejoint volontairement pas le barrage.
 const to=new T.Vector3(run.x+(rnd(time*3)-.5)*4,2.3,run.z+4.0);
 // Les cœurs alliés sont sensiblement plus gros et restent lisibles en vol.
 // Leurs tirs ne comptent toujours aucun impact sur les CRS.
 const symbol=makeSymbol(w.kind,w.kind==='heart'?1.25:.85);
 symbol.position.copy(from);sceneGroup.add(symbol);
 allyEffects.push({symbol,from,to,elapsed:0,duration:.9,baseSize:w.kind==='heart'?1.25:.85});
}
function weaponPickup(root,pick){
 const group=new T.Group();group.position.set(pick.x,0,pick.z);root.add(group);
 addBox(group,0,.44,0,1.22,.11,1.22,0xd7c89d);
 // Gros symbole visible sur le parcours et cible tactile facile à sélectionner.
 const symbol=makeSymbol(pick.kind,pick.kind==='heart'?1.7:1.25);
 symbol.position.y=2.05;group.add(symbol);
 const marker=roundedText('RAMASSER '+pick.icon,3.4,'#fff0d4','#604533');
 marker.position.set(0,3.2,0);group.add(marker);
 const hit=mesh(gBox,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),
  0,1.7,0,3.6,4,3.6);
 hit.userData.pickTarget={type:'pickup',id:pick.id};group.add(hit);pickableMeshes.push(hit);
 pickupActors.push({id:pick.id,group,symbol});
}
function addSelectable(root,obj,x,y,z,size,target){
 const hit=mesh(gBox,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),
  x,y,z,size,size,size);
 hit.userData.pickTarget=target;root.add(hit);pickableMeshes.push(hit);
 return hit;
}
function markSelection(time){
 if(!selectionMarker)return;
 const sel=run.selected;selectionMarker.visible=!!sel;
 if(!sel)return;
 let point=null,arrowY=3.65;
 if(sel.type==='flag'){point=new T.Vector3(FLAG.x,0,FLAG.z);arrowY=4.8;}
 if(sel.type==='statue'){point=new T.Vector3(STATUE.x,0,STATUE.z);arrowY=8.7;}
 if(sel.type==='pickup'){
  const p=run.pickups.find(w=>w.id===sel.id);
  if(p)point=new T.Vector3(p.x,0,p.z);
  arrowY=4.1;
 }
 if(sel.type==='crs'){
  const actorPoint=officerWorldPoint(sel.wave,sel.id);
  if(actorPoint)point=new T.Vector3(actorPoint.x,0,actorPoint.z);
  arrowY=3.65;
 }
 if(point){
  selectionMarker.position.set(point.x,.12,point.z);
  selectionMarker.scale.setScalar(1+Math.sin(time*5)*.10);
  const highlight=sel.type==='crs'?0xff744f:sel.type==='pickup'?0x51f2dc:0xffe16a;
  selectionMarker.userData.rings.forEach(ring=>ring.material.color.setHex(highlight));
  selectionMarker.userData.arrow.material.color.setHex(highlight);
  selectionMarker.userData.arrow.position.y=arrowY+.25*Math.sin(time*5);
  selectionMarker.userData.arrow.rotation.y=time*1.5;
 }else selectionMarker.visible=false;
}

function populateMarch(root){
 // Ajouter la suite de la manifestation sans recréer le héros ni la caméra 3D.
 for(const pick of WEAPONS)weaponPickup(root,pick);
 createPoliceWaves(root);
}
function populateBastille(root){
 if(bastilleReady)return;
 bastilleReady=true;
 bastilleCrowd=new T.Group();bastilleCrowd.visible=false;root.add(bastilleCrowd);
 bastilleActors=makeCrowd(bastilleCrowd,16,102,{spread:4.8});
 carriedBanner(bastilleCrowd,bastilleActors[0].guy,bastilleActors[4].guy,'RÉSISTER, C’EST CRÉER');
 heldSign(bastilleActors[7].guy,'NON À LA HAINE','#f6b1ab');
 heldSign(bastilleActors[12].guy,'LIBERTÉ','#cfebbe');
 for(const [i,style]of [[9,'france'],[6,'red'],[10,'france'],[15,'red']])heldFlag(bastilleActors[i].guy,style);

}
function extendMarchScenery(){
 if(run.phase!==3||!sceneGroup)return;
 if(!avenueExtended&&run.z>=18){
  avenueExtended=true; // Full connected Paris streets are already present.
 }
 if(!bastilleReady&&run.z>=75)populateBastille(sceneGroup);
}
function disposeStage(root){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry&&!o.geometry.userData.cortege)geometries.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.userData.cortege)continue;materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
function sceneFor(phase){
 if(phase===3&&stageInWorld===2&&sceneGroup){
  // Correction mobile : garder intacte toute la scène de République.
  // L'ancien remplacement complet pouvait figer le rendu et les commandes tactiles.
  stageInWorld=3;
  populateMarch(sceneGroup);
  world.background.setHex(0xc3d4d9);world.fog.color.setHex(0xc3d4d9);
  return;
 }
 if(sceneGroup){world.remove(sceneGroup);disposeStage(sceneGroup);}
 sceneGroup=new T.Group();world.add(sceneGroup);
 stageFlags=[];sightPanels=[];officerPool=[];carriedProps=[];carriedBanners=[];pedestrians=[];crowdActors=[];bastilleCrowd=null;bastilleActors=[];
 policeGroups=[];heartBursts=[];heartAscents=[];escortInstances=null;
 pickableMeshes=[];pickupActors=[];allyEffects=[];selectionMarker=null;
 redGuide=null;guideStop=0;
 avenueExtended=false;bastilleReady=false;
 const root=sceneGroup,sky=phase===1?0xbed5db:phase===2?0xb8cdd5:0xc3d4d9;
 world.background.setHex(sky);world.fog.color.setHex(sky);
 if(phase===1){
  // Rue adjacente : un seul manifestant-guide conduit le joueur vers le drapeau.
  buildings(root,-40,62,true);parisBackdrop(root,-20,38);parisStreetDetails(root,-20,38);
  addBox(root,0,-.07,22,27,.1,7,0x787a77); // carrefour vers l'avenue
  addBox(root,11.63,3.8,11,.1,7,6,0xd5c5a7);
  const school=roundedText('ÉCOLE',2.6);
  school.position.set(11.54,4.7,11);school.rotation.y=-Math.PI/2;root.add(school);
  flag(root,'france',FLAG.x,0,FLAG.z,4.1);
  addSelectable(root,null,FLAG.x,2.1,FLAG.z,3.0,{type:'flag'});
  redGuide=person(5,{role:'firmin'});redGuide.position.set(-3.1,0,-4.3);root.add(redGuide);
  heldFlag(redGuide,'red');
  // Le personnage guide par son déplacement, sans inscription permanente.
 }else if(phase===2){
  root.add(createParisCity(imported.quartier.scene));statue(root);
  crowdActors=makeCrowd(root,NEAR_CROWD,-7.5,{spread:6.2});
  distantCrowd(root,-8,FAR_CROWD,true);crowdSymbols(root,true);
  addSelectable(root,null,STATUE.x,3.6,STATUE.z,5.8,{type:'statue'});
 }else{
  root.add(createParisCity(imported.quartier.scene));statue(root);
  crowdActors=makeCrowd(root,NEAR_CROWD,-7.5,{spread:6.2});
  distantCrowd(root,-8,FAR_CROWD,true);crowdSymbols(root,true);
  populateMarch(root);
 }
 hero=person(2,{hero:true});root.add(hero);
 // Le drapeau est vraiment tenu par le personnage après sa récupération.
 if(phase>=2)heldFlag(hero,'france',2.6);
 if(phase>=2)populatePedestrians(root);
 // Sélection explicite : doubles anneaux au sol et grande flèche pulsante.
 selectionMarker=new T.Group();
 const rings=[];
 for(const radius of [1.05,1.45]){
  const ring=new T.Mesh(new T.TorusGeometry(radius,.13,8,36),
   new T.MeshBasicMaterial({color:0xffe16a,depthTest:false,transparent:true,opacity:radius>1.2?.8:1}));
  ring.rotation.x=Math.PI/2;ring.renderOrder=35;selectionMarker.add(ring);rings.push(ring);
 }
 const arrow=mesh(gCone,new T.MeshBasicMaterial({color:0xffe16a,depthTest:false}),
  0,4,0,.46,.75,.46);
 arrow.rotation.z=Math.PI;arrow.renderOrder=36;selectionMarker.add(arrow);
 selectionMarker.userData={rings,arrow};
 selectionMarker.visible=false;root.add(selectionMarker);
 stageInWorld=phase;squareReveal=phase===2&&!walk?2.4:0;
}

function messageFeedback(text,duration=1.05){
 speech.textContent=text;speech.hidden=false;speech.style.opacity='1';
 showSpeechUntil=performance.now()/1000+Math.min(4,Math.max(.65,duration));
}
function syncInstruction(){
 if(!playing||paused||walk)return;
 const instruction=gameInstruction(run);
 if(!instruction||instruction.key===lastInstructionKey)return;
 lastInstructionKey=instruction.key;
 const selectionHelp=instruction.key.startsWith('pickup')?'Touche le symbole, puis JAUNE pour le récupérer.':instruction.key.startsWith('attack')?'Touche un CRS, puis ROUGE pour lui envoyer le symbole.':null;
 messageFeedback(selectionHelp||instruction.text,selectionHelp?3.2:1.5);
}
function refreshHUD(){
 const p=run.phase,n=run.steps.length;
 $('chapter-sky').classList.toggle('chapter-side',p>=2);
 title.textContent=walk?'PAR LÀ…':p===1?'① Drapeau':p===2?'② République':'③ Les cortèges';
 label.textContent='';score.textContent=String(serverSteps.length*10);
 steps.forEach((el,i)=>{el.classList.toggle('done',i<n);el.textContent=i<n?'✓':String(i+1);});
 const pct=p===3?run.cohesion:100;
 meter.style.width=Math.round(pct)+'%';meterValue.textContent=Math.round(pct)+'%';
 $('meterLabel').textContent=p===3?'CORTÈGE':'';
 hint.hidden=true;hint.textContent='';
 const active=p===3?activeWave(run):null;
 const waiting=run.crsWaves.find(w=>w.status==='waiting');
 const needed=run.pickups.find(w=>w.id===waiting?.id&&!w.collected);
 const pickupTip=$('weaponPrompt');
 pickupTip.hidden=true;pickupTip.textContent=''; // Consigne uniquement temporaire.
 const alert=$('crsAlert');
 alert.hidden=true;
 const chip=$('weaponChip'),sel=$('targetChip'),picker=$('chooseTarget');
 chip.hidden=p!==3;chip.textContent=p===3?(WEAPONS.find(w=>w.kind===run.weapon)?.icon||'—'):'';
 const names={flag:'🇫🇷 Drapeau',statue:'Statue',pickup:'Objet',crs:'CRS'};
 sel.textContent=run.selected?.type==='crs'?('✓ SÉLECTIONNÉ : CRS '+(run.selected.id+1)):
  run.selected?.type==='pickup'?('✓ SÉLECTIONNÉ : '+run.pickups.find(w=>w.id===run.selected.id)?.icon):
  run.selected?('✓ SÉLECTIONNÉ : '+names[run.selected.type]):'◎ —';
 sel.classList.toggle('is-selected',!!run.selected);
 $('chooseTarget').classList.toggle('has-target',!!run.selected);
 picker.hidden=!(playing&&!paused&&(availableTargets(run).length>0));
 const panel=$('statueControls');panel.hidden=!(playing&&p===2&&run.climbed&&!run.statueShouted&&!run.climb);
 $('red').textContent=p===3?(WEAPONS.find(w=>w.kind===run.weapon)?.icon||'●'):'●';
 $('yellowLabel').textContent=p===1?'PRENDRE':p===2?(run.climbed||run.climb?.direction==='down'?'DESCENDRE':'MONTER'):'RAMASSER';
 const caption=$('redLabel');caption.textContent=p===2?'CAMARADES !':p===3?'LANCER':'APPEL';
 $('red').setAttribute('aria-label',p===3?'Lancer vers le CRS sélectionné / regrouper':'Crier Camarades !');
 $('yellow').setAttribute('aria-label',p===2?(run.climbed?'Jaune : redescendre de la statue':'Jaune : monter sur la statue'):'Jaune : prendre ou agir');
 if(p===3){
  const status=$('crsMini');
  const repelled=run.crsWaves.filter(w=>w.status==='repelled').length;
  status.textContent=active?'CRS · '+active.officers.filter(o=>o.status==='transformed').length+'/'+active.officers.length:'✦ '+repelled+'/3 · '+run.joined+'/16';
  status.hidden=!!walk;
 }else $('crsMini').hidden=true;
}

const send=(type,extra={})=>{if(embedded)parent.postMessage({type,id:sessionId,...extra},location.origin);};
function drain(){
 for(const e of run.events.splice(0)){
  if(e.type==='progress'&&!serverSteps.includes(e.step)){
   if(!embedded)serverSteps.push(e.step);
   send('manifestation:progress',{step:e.step});
  }
  if(e.type==='corner')cornerTurn=1.55;
  if(e.type==='shout'){voiceCamarades();rallyUntil=ambientTime+4.5;}
  if(e.type==='projectile:fire'){sendProjectile(e.wave,e.officer,e.kind,e.duration);sound(710,.1);}
  if(e.type==='projectile:hit'){transformOfficer(e.wave,e.officer,e.kind);sound(920,.1);}
  if(e.type==='won'){
   send('manifestation:won');
   beginPromenade(null,true);
   if(!embedded)window.TDATrace?.finish({game:'manifestation'});
  }
 }
}

function card(titleText,bodyText){overlay.hidden=false;$('overlayTitle').textContent=titleText;$('overlayText').textContent=bodyText;}
function beginDemo(after=null){
 if(demoSession)return;
 demoReturn=after;demoWasPaused=paused;if(playing&&!paused)pause();
 keys.clear();joy={x:0,y:0};redHeld=false;window.speechSynthesis?.cancel();
 demoSession=newDemo();overlay.hidden=true;$('demoPanel').hidden=false;
 $('routePanel').hidden=true;$('districtMap').hidden=true;
 renderDemo();$('demoFlower').focus({preventScroll:true});
}
function renderDemo(){
 const d=demoSession;if(!d)return;
 const panel=$('demoPanel');panel.dataset.step=d.step;
 $('demoPrompt').textContent=DEMO_STEPS[d.step];
 $('demoFlower').classList.toggle('selected',d.selected==='flower');
 $('demoFlower').hidden=d.collected;$('demoCrs').classList.toggle('selected',d.selected==='crs');
 $('demoFlower').setAttribute('aria-pressed',String(d.selected==='flower'));
 $('demoCrs').setAttribute('aria-pressed',String(d.selected==='crs'));
 $('demoFinish').hidden=d.step!==4;
 $('yellow').classList.toggle('demo-pulse',d.step===1);$('red').classList.toggle('demo-pulse',d.step===3);
 $('yellowLabel').textContent='RÉCUPÉRER';$('redLabel').textContent='ENVOYER';
 $('yellow').setAttribute('aria-label','Jaune : récupérer la fleur sélectionnée');$('red').setAttribute('aria-label','Rouge : envoyer la fleur au CRS sélectionné');
 $('demoState').textContent=d.step===4?'✿ Fleur envoyée !':d.collected?'✿ Fleur récupérée':d.selected?'✓ Fleur sélectionnée':'À toi d’essayer';
 if(d.step===2||d.step===3)$('demoState').textContent=d.selected==='crs'?'✓ CRS sélectionné':'✿ Fleur récupérée';
}
function actInDemo(action){
 if(!demoSession)return false;
 if(demoAction(demoSession,action)){renderDemo();sound(550,.09);}
 else{$('demoPrompt').textContent=DEMO_STEPS[demoSession.step];$('demoPrompt').animate?.([{opacity:.45},{opacity:1}],{duration:300});}
 return true;
}
function endDemo(){
 if(!demoSession)return;
 const learned=demoSession.step===4,after=demoReturn;demoSession=null;demoReturn=null;
 if(learned)try{localStorage.setItem('camarades-demo-v1','done');}catch{}
 $('demoPanel').hidden=true;$('yellow').classList.remove('demo-pulse');$('red').classList.remove('demo-pulse');
 keys.clear();joy={x:0,y:0};redHeld=false;
 if(after){after();return;}
 if(playing){if(!demoWasPaused&&paused)pause();else if(paused)overlay.hidden=false;}
 else overlay.hidden=false;
 refreshHUD();refreshParisHUD();
}
function startWithDemo(){
 let learned=false;try{learned=localStorage.getItem('camarades-demo-v1')==='done';}catch{}
 if(learned)start();else beginDemo(start);
}
function start(){
 if(!gameReady)return;
 $('renderError').hidden=true;renderFailureReported=false;lastControlDisplay=0;lastInstructionKey=null;
 $('controlsStatus').hidden=true;
 walk=null;trail=[];$('chapter-sky').hidden=false;$('routePanel').hidden=true;$('walkActions').hidden=true;$('districtMap').hidden=true;
 $('start').textContent='Commencer le récit';$('freeWalk').hidden=false;$('pause').textContent='Pause';$('next').textContent='Suivant · Sans points →';$('targetChip').hidden=false;run=newRun();sceneFor(run.phase);playing=true;paused=false;actionTransition=0;lastHud=0;resetView();
 overlay.hidden=true;refreshHUD();lastSound=0;
 syncInstruction();
}
function pause(){
 if(demoSession||!playing)return;paused=!paused;
 $('pause').textContent=paused?'Reprendre':'Pause';
 if(paused){window.speechSynthesis?.cancel();$('routePanel').hidden=true;$('districtMap').hidden=true;card('Pause','La foule attend. Reprends quand tu veux.');$('start').textContent='Reprendre';$('freeWalk').hidden=true;$('resumeWalk').hidden=true;refreshHUD();}
 else {overlay.hidden=true;if(walk?.waiting)showJunction();refreshHUD();refreshParisHUD();}
}
let audioCtx=null,lastSound=0;
function sound(freq,length){
 if(!soundOn)return;
 try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();
 audioCtx.resume?.();
 const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();
 o.type='triangle';o.frequency.value=freq;
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.055,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+length);
 o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+length+.02);}catch{}
}
function voiceCamarades(){
 if(soundOn&&'speechSynthesis'in window){
  try{
   const q=new SpeechSynthesisUtterance('Camarades !');q.lang='fr-FR';q.rate=1.03;q.volume=.9;
   speechSynthesis.speak(q);
  }catch{}
 }
 sound(520,.18);
 lastSound=performance.now()/1000;
}
function callCrowd(){
 if(actInDemo('red'))return;
 if(!playing||paused)return;
 if(walk){rally();return;}
 const fired=red(run);
 if(fired){drain();syncInstruction();refreshHUD();}
 // Without a selected CRS, holding red while stationary still gathers allies.
}
function yellowPress(){
 if(actInDemo('yellow'))return;
 if(!playing||paused||actionTransition>0)return;
 if(walk){if(walk.waiting)showJunction();else speakToCompanion();return;}
 const result=yellow(run);
 if(result){drain();syncInstruction();refreshHUD();}
}
function chooseTarget(){
 if(demoSession){actInDemo(demoSession.collected?'crs':'flower');return;}
 if(!playing||paused)return;
 if(selectNext(run)){refreshHUD();sound(510,.08);}
}
function changeDir(){
 const right=Number(keys.has('arrowright')||keys.has('d'));
 const left=Number(keys.has('arrowleft')||keys.has('q')||keys.has('a'));
 const fwd=Number(keys.has('arrowup')||keys.has('z')||keys.has('w'));
 const back=Number(keys.has('arrowdown')||keys.has('s'));
 const manualY=clamp(joy.y+fwd-back,-1,1);
 return {x:-clamp(joy.x+right-left,-1,1),
  y:manualY,
  red:redHeld||keys.has('r')};
}

function rotateView(yaw,lift){
 // Keep the heading already reached when a drag interrupts the automatic tour.
 viewYaw=(viewYaw+cameraOrbit+yaw)%(Math.PI*2);cameraOrbit=0;cameraOrbitLeft=0;
 viewLift=clamp(viewLift+lift,-1.1,5.6);squareReveal=0;cornerTurn=0;
}
function resetView(){
 viewYaw=0;viewLift=0;cameraOrbit=0;cameraOrbitLeft=0;cornerTurn=0;squareReveal=0;
}
function bindControls(){
 const zone=$('stick'),knob=$('knob');
 function point(e){
  const r=zone.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.33),
   y=-(e.clientY-r.top-r.height/2)/(r.height*.33),mag=Math.max(1,Math.hypot(x,y));
  joy={x:clamp(x/mag,-1,1),y:clamp(y/mag,-1,1)};
  knob.style.transform='translate('+(joy.x*zone.clientWidth*.25)+'px,'+(-joy.y*zone.clientHeight*.25)+'px)';
 }
 zone.addEventListener('pointerdown',e=>{e.preventDefault();pointerId=e.pointerId;zone.setPointerCapture(e.pointerId);point(e);});
 zone.addEventListener('pointermove',e=>{if(e.pointerId===pointerId)point(e);});
 function release(e){if(e&&pointerId!==e.pointerId)return;pointerId=null;joy={x:0,y:0};knob.style.transform='translate(0,0)';}
 for(const name of ['pointerup','pointercancel'])zone.addEventListener(name,release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();redHeld=false;release();saveWalk();if(playing&&!paused)pause();}});
 zone.addEventListener('lostpointercapture',()=>release());
 const yellowBtn=$('yellow');
 yellowBtn.addEventListener('pointerdown',e=>{e.preventDefault();yellowBtn.classList.add('held');yellowPress();});
 for(const event of ['pointerup','pointercancel'])yellowBtn.addEventListener(event,()=>yellowBtn.classList.remove('held'));
 yellowBtn.addEventListener('click',e=>{if(e.detail===0)yellowPress();});
 const redBtn=$('red');
 const down=e=>{e.preventDefault();if(!redHeld){redHeld=true;redBtn.classList.add('held');callCrowd();}};
 const up=()=>{redHeld=false;redBtn.classList.remove('held');};
 redBtn.addEventListener('pointerdown',e=>{redBtn.setPointerCapture(e.pointerId);down(e);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])redBtn.addEventListener(event,up);
 redBtn.addEventListener('click',e=>{if(e.detail===0){redHeld=true;callCrowd();setTimeout(up,180);}});
 $('chooseTarget').onclick=chooseTarget;
 // Touch the 3D flag, item or a specific CRS to select BEFORE acting.
 let drag=null;
 canvas.addEventListener('pointerdown',e=>{
  if(!playing||paused||demoSession||drag||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,turned:false};
  canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.turned&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<6)return;
  drag.turned=true;
  rotateView((e.clientX-drag.x)*Math.PI*1.5/canvas.clientWidth,
   (e.clientY-drag.y)*10/canvas.clientHeight);
  drag.x=e.clientX;drag.y=e.clientY;
 });
 for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
  if(drag?.id===e.pointerId)drag=null;
 });
 canvas.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const tap=!drag.turned&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<6;
  drag=null;
  if(!tap||!playing||paused||walk||!pickableMeshes.length)return;
  const rect=canvas.getBoundingClientRect();
  const mouse=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,
   1-(e.clientY-rect.top)/rect.height*2);
  targetRaycaster.setFromCamera(mouse,camera);
  const hits=targetRaycaster.intersectObjects(pickableMeshes,false);
  for(const hit of hits){
   if(selectTarget(run,hit.object.userData.pickTarget)){refreshHUD();return;}
  }
 });
 window.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();
  if(demoSession&&e.target?.tagName!=='BUTTON'){
   if([' ','enter','r','tab'].includes(key))e.preventDefault();
   if(!e.repeat){if([' ','enter'].includes(key))actInDemo('yellow');if(key==='r')actInDemo('red');if(key==='tab')chooseTarget();}
   return;
  }
  if(!playing||paused||!$('routePanel').hidden||!$('districtMap').hidden)return;
  if(e.target?.tagName==='BUTTON'&&[' ','enter','tab'].includes(key))return;
  if(['arrowup','arrowdown','arrowleft','arrowright',' ','enter','r','v','w','a','s','d','z','q','tab'].includes(key))e.preventDefault();
  const has=keys.has(key);keys.add(key);
  if(!has&&(key===' '||key==='enter'))yellowPress();
  if(!has&&key==='r')callCrowd();
  if(!has&&key==='tab')chooseTarget();
  if(key==='j'||key==='l')rotateView(key==='j'?-.15:.15,0);
  if(key==='i'||key==='k')rotateView(0,key==='i'?.42:-.42);
  if(!has&&key==='c')resetView();
  if(!has&&key==='v'&&playing){cameraOrbit=0;cameraOrbitLeft=Math.PI*2;}
 });
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 window.addEventListener('blur',()=>{keys.clear();redHeld=false;up();release();});
 $('start').onclick=()=>{if(paused){pause();return;}startWithDemo();};
 $('replay').onclick=startWithDemo;
 $('quit').onclick=leaveGame;
 $('back').onclick=leaveGame;
 $('next').onclick=()=>{saveWalk();if(embedded)send('manifestation:next');else location.href='jeu.html';};
 $('pause').onclick=pause;
 $('centerView').onclick=resetView;
 $('turn360').onclick=()=>{if(!playing)return;cameraOrbit=0;cameraOrbitLeft=Math.PI*2;};
 $('statueCall').onclick=callCrowd;
 $('statueDescend').onclick=yellowPress;
 $('sound').onclick=()=>{soundOn=!soundOn;$('sound').textContent=soundOn?'Son ON':'Son OFF';$('sound').setAttribute('aria-pressed',String(soundOn));if(soundOn){sound(450,.13);nextChant=0;}else window.speechSynthesis?.cancel();};
 window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin||!e.data)return;
  if(e.data.type==='manifestation:init'){sessionId=e.data.id||'standalone';serverSteps=Array.isArray(e.data.passed)?e.data.passed.filter(n=>n>=1&&n<=3):[];refreshHUD();}
  if(e.data.type==='manifestation:credited'&&e.data.id===sessionId){serverSteps=Array.isArray(e.data.passed)?e.data.passed:serverSteps;refreshHUD();}
 });
}

function saveWalk(){if(!walk)return;try{walk.breadcrumbs=trail.slice(-180);localStorage.setItem(WALK_KEY,JSON.stringify(walk));}catch{}}
function leaveGame(){window.speechSynthesis?.cancel();saveWalk();if(embedded)send('manifestation:close');else location.href='jeu.html';}
function beginPromenade(saved=null,earned=false){
 if(!gameReady)return;
 if(run.phase!==3){run=newRun();run.phase=3;run.finished=true;run.hasFlag=true;sceneFor(3);}
 walk=saved||newWalk();run.finished=true;run.x=walk.x;run.z=walk.z;run.height=0;run.facing=walk.heading;
 keys.clear();joy={x:0,y:0};redHeld=false;resetView();
 $('knob').style.transform='translate(0,0)';$('chapter-sky').hidden=true;
 for(const a of pickupActors)a.group.visible=false;
 for(const g of policeGroups)g.group.visible=false;
 selectionMarker.visible=false;
 populateBastille(sceneGroup);bastilleCrowd.visible=true;
 trail=[];trailDistance=0;
 for(let i=0;i<=160;i++){const back=(160-i)*.35;trail.push({x:walk.x-Math.sin(walk.heading)*back,z:walk.z-Math.cos(walk.heading)*back,d:i*.35,heading:walk.heading});}
 trailDistance=56;if(saved?.breadcrumbs?.length>1){trail=saved.breadcrumbs.map(p=>({...p}));trailDistance=trail.at(-1).d;}
 playing=true;paused=false;overlay.hidden=true;$('pause').textContent='Pause';
 $('walkActions').hidden=false;$('freeWalk').hidden=true;$('resumeWalk').hidden=true;
 $('walkNotice').textContent=earned?'Les trois épreuves sont réussies. Les points sont acquis.':'Promenade libre · sans points';
 $('next').textContent='Terminer la promenade →';
 saveWalk();refreshHUD();refreshParisHUD();if(walk.waiting)showJunction(true);
}
function showJunction(first=false){
 if(!walk||!walk.waiting)return;
 const panel=$('routePanel');panel.hidden=false;keys.clear();joy={x:0,y:0};$('knob').style.transform='translate(0,0)';
 $('routeTitle').textContent=first?'— On va où maintenant ?':'— Par où on continue ?';
 $('routePlace').textContent=PARIS_NODES[walk.node].name;
 const choices=$('routeChoices');choices.replaceChildren();
 for(const e of streetChoices(walk.node)){
  const button=document.createElement('button');button.type='button';
  const label=walk.node==='meeting'?e.to==='tpont'?'Entrer dans le Marais':e.to==='calvaire'?'Revenir vers République':'Continuer vers Bastille':e.name;
  const strong=document.createElement('strong');strong.textContent=label;
  const detail=document.createElement('span');detail.textContent=walk.node==='meeting'?e.name:'Vers '+e.destination;
  button.append(strong,detail);button.onclick=()=>{if(!chooseStreet(walk,e.id))return;panel.hidden=true;run.facing=walk.heading;messageFeedback('— Par là.',3);rallyUntil=ambientTime+2;saveWalk();refreshParisHUD();};
  choices.append(button);
 }
 $('routeMap').innerHTML=mapMarkup(walk);
}
function refreshParisHUD(){
 const place=walk?(walk.waiting?PARIS_NODES[walk.node].name:PARIS_STREETS.find(e=>e.id===walk.edge)?.name):run.phase===1?'À quelques pas de République':run.phase===2?'Place de la République':run.z<70?'Boulevard du Temple':run.z<110?'Boulevard des Filles-du-Calvaire':'Les deux cortèges';
 $('streetName').textContent=place||'Paris';
 if(!$('districtMap').hidden)$('liveMap').innerHTML=mapMarkup(walk||{x:run.x,z:run.z});
 if(!walk||paused)return;
 $('yellowLabel').textContent=walk.waiting?'CHOISIR':'PARLER';$('redLabel').textContent='RASSEMBLER';
 $('yellow').setAttribute('aria-label',walk.waiting?'Jaune : choisir la direction':'Jaune : parler à un compagnon');
 $('red').setAttribute('aria-label','Rouge : lever le drapeau et rassembler');$('red').textContent='●';
 for(const id of ['weaponChip','chooseTarget','targetChip','crsMini','statueControls'])$(id).hidden=true;
 $('walkDirection').textContent=walk.waiting?'Choisir une rue':'Prochaine intersection';
 $('walkCount').textContent=walk.visited.length+(walk.visited.length===1?' lieu':' lieux')+' · la marche continue';
}
function recordTrail(){
 if(!walk)return;const prev=trail.at(-1),d=prev?Math.hypot(walk.x-prev.x,walk.z-prev.z):0;
 if(!prev||d>.3){trailDistance+=d;trail.push({x:walk.x,z:walk.z,d:trailDistance,heading:walk.heading});if(trail.length>400)trail.shift();}
}
function alongTrail(back){
 const d=trailDistance-back;for(let i=trail.length-1;i>0;i--){if(trail[i-1].d<=d){const a=trail[i-1],b=trail[i],t=clamp((d-a.d)/Math.max(.001,b.d-a.d),0,1);return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,heading:b.heading};}}
 const first=trail[0]||{x:run.x,z:run.z,d:trailDistance,heading:walk.heading};
 const gap=Math.max(0,first.d-d);
 return {x:first.x-Math.sin(first.heading)*gap,z:first.z-Math.cos(first.heading)*gap,heading:first.heading};
}
function rally(){
 if(!playing||paused)return;
 rallyUntil=ambientTime+4;if(walk)walk.rally=4;run.cohesion=Math.min(100,run.cohesion+15);
 const text=CHANTS[chantIndex++%CHANTS.length];messageFeedback('— '+text,2.4);sayChant(text);nextChant=performance.now()/1000+12;
}
function speakToCompanion(){
 if(!walk||paused)return;
 const lines=['La femme au foulard : « Toi aussi, tu es venu. »','Le garçon à la pancarte : « On reste ensemble ? »','Une voix derrière : « Attends, ils arrivent. »','Le voisin au drapeau : « On peut continuer à marcher. »','Une camarade : « Je ne connais pas bien Paris non plus. »'];
 messageFeedback(lines[talkIndex++%lines.length],3.6);walk.conversation++;saveWalk();
}
const CHANTS=['Résister, c’est créer !','Tous ensemble ! Tous ensemble !','Liberté ! Égalité ! Fraternité !','Pas de haine dans nos rues !'];
function crowdSignal(index,time){return time<rallyUntil-index*.025||(time<chantUntil&&index%3!==chantIndex%3&&Math.sin(time*3.6+index*.39)>-.55);}
function crowdGesture(a,m,time){
 if(a.guy.userData.holding)return 0;
 return Math.max(m.lift,crowdSignal(a.seed,time)?1:0);
}
function sayChant(text){
 if(!soundOn||!('speechSynthesis'in window))return;
 try{speechSynthesis.cancel();const q=new SpeechSynthesisUtterance(text);q.lang='fr-FR';q.rate=.94;q.pitch=chantIndex%2?1.05:.85;q.volume=.72;speechSynthesis.speak(q);}catch{}
}
function animateChants(time){
 if(run.phase<2||time<nextChant||!$('routePanel').hidden||!overlay.hidden)return;
 nextChant=time+12+(chantIndex%3)*2;chantUntil=ambientTime+4.5;
 const text=CHANTS[chantIndex++%CHANTS.length];
 $('chant').textContent='« '+text+' »';$('chant').hidden=false;sayChant(text);
}
function populatePedestrians(root){
 for(let i=0;i<18;i++){const guy=person(410+i);root.add(guy);guy.visible=false;pedestrians.push({guy,street:null,seed:i});}
 previousPedestrianRefresh=-10;
}
function animatePedestrians(dt,time){
 if(!pedestrians.length)return;
 if(time-previousPedestrianRefresh>1.2){
  previousPedestrianRefresh=time;
  const nearest=PARIS_STREETS.filter(e=>Math.hypot(PARIS_NODES[e.a].x-PARIS_NODES[e.b].x,PARIS_NODES[e.a].z-PARIS_NODES[e.b].z)>30).map(e=>{const a=PARIS_NODES[e.a],b=PARIS_NODES[e.b],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((run.x-a.x)*dx+(run.z-a.z)*dz)/(dx*dx+dz*dz),0,1);return {e,d:Math.hypot(run.x-a.x-dx*t,run.z-a.z-dz*t)};}).filter(v=>v.d<75).sort((a,b)=>a.d-b.d).slice(0,6);
  for(const p of pedestrians){p.street=nearest[Math.floor(p.seed/3)%Math.max(1,nearest.length)]?.e||null;p.guy.visible=!!p.street;}
 }
 for(const p of pedestrians){if(!p.street)continue;
  const a=PARIS_NODES[p.street.a],b=PARIS_NODES[p.street.b],len=Math.hypot(b.x-a.x,b.z-a.z),ux=(b.x-a.x)/len,uz=(b.z-a.z)/len,side=p.seed%2?1:-1;
  const period=(len-18)*2,progress=(time*(.56+p.seed%3*.11)+p.seed*8.73)%period,t=9+(progress<len-18?progress:period-progress),direction=progress<len-18?1:-1;
  const off=side*(p.street.width/2+3.55);
  p.guy.position.set(a.x+ux*t+uz*off,.12,a.z+uz*t-ux*off);p.guy.rotation.y=Math.atan2(ux*direction,uz*direction);
  walking(p.guy,time,.64,false);
 }
}
function animatePromenade(dt,time){
 if(!hero)return;
 const input=changeDir(),moving=!walk.waiting&&!paused&&Math.hypot(input.x,input.y)>.15;
 hero.position.set(run.x,0,run.z);hero.rotation.y=walk.heading;walking(hero,time,moving?1:.03,time<rallyUntil);
 const all=[...bastilleActors,...crowdActors];
 for(let i=0;i<all.length;i++){
  const a=all[i],s=a.slot,m=crowdMotion(s,time);
  const back=3.8+s.back+(i<bastilleActors.length?0:8.2)-m.forward;
  const p=alongTrail(back),side=s.x*.77+m.side;
  const x=p.x+Math.cos(p.heading)*side,z=p.z-Math.sin(p.heading)*side;
  const d=Math.hypot(x-a.guy.position.x,z-a.guy.position.z),f=Math.min(1,dt*(time<rallyUntil?4:2.4));
  a.guy.position.x+=(x-a.guy.position.x)*f;a.guy.position.z+=(z-a.guy.position.z)*f;
  a.guy.rotation.set(0,p.heading+m.yaw,m.sway);a.guy.position.y=m.bob;
  walking(a.guy,time*s.pace,d>.25?.8:.06,crowdGesture(a,m,time));
 }
 if(escortInstances){
  for(let i=0;i<escortInstances.count;i++){
   const s=escortInstances.layout[i],m=crowdMotion(s,time),p=alongTrail(26+s.back-m.forward),side=s.x*.73+m.side;
   escortInstances.set(i,p.x+Math.cos(p.heading)*side,m.bob,p.z-Math.sin(p.heading)*side,p.heading+m.yaw,m.lift,m.stride);
  }
  escortInstances.finish();
 }
 for(const f of stageFlags)for(const piece of f.fabric){const pos=piece.gm.attributes.position;for(let i=0;i<pos.count;i++)pos.setZ(i,Math.sin(time*2.7+piece.base[i*3]*5+piece.phase)*.12);pos.needsUpdate=true;}
}
function updateRedGuide(dt,time){
 if(!redGuide||run.phase!==1)return;
 let moving=false;
 const stop=GUIDE_STOPS[guideStop];
 if(stop&&playing&&!paused&&distance(run,redGuide.position)<6.5){
  const dx=stop.x-redGuide.position.x,dz=stop.z-redGuide.position.z;
  const length=Math.hypot(dx,dz);
  if(length<.35){guideStop++;}
  else{
   const step=Math.min(length,Math.min(dt,.08)*2.85);
   redGuide.position.x+=dx/length*step;
   redGuide.position.z+=dz/length*step;
   redGuide.rotation.y=Math.atan2(dx,dz);
   moving=true;
  }
 }
 walking(redGuide,time,moving?1:.02);

}
function animateActors(dt,time){
 if(walk){animatePromenade(dt,time);return;}
 updateRedGuide(dt,time);
 if(hero){
  hero.position.set(run.x,run.height||0,run.z);
  const input=changeDir(),moving=Math.abs(input.x)+Math.abs(input.y)>.2&&!paused;
  walking(hero,time,moving?1:.03,run.phase===2&&run.statueShouted&&!run.climb);
  hero.rotation.y=run.facing;
 }
 if(run.phase>=2){
  const input=changeDir(),moving=Math.abs(input.x)+Math.abs(input.y)>.18&&!paused;
  const lead=run.phase===3?run.leaderZ:run.z-6.8;
  for(const follower of crowdActors){
   const {guy,slot,seed}=follower,m=crowdMotion(slot,time);
   guy.position.set(clamp(run.x*.22+slot.x+m.side,-7.6,7.6),m.bob,
    behindNarrator(run.z,lead-slot.back+m.forward,4.8));
   guy.rotation.set(0,m.yaw,m.sway);
   walking(guy,time*slot.pace,moving?.85:.07,crowdGesture(follower,m,time));
  }
  moveEscortInstances(time);

 }
 for(const a of pickupActors){
  const picked=run.pickups.find(p=>p.id===a.id)?.collected;
  a.group.visible=!picked;
  a.symbol.rotation.y=time*1.2;
  a.symbol.position.y=2.05+Math.sin(time*2.2+a.id)*.22;
 }
 if(bastilleCrowd){
  bastilleCrowd.visible=run.z>=92;
  const joining=run.joining;
  for(let i=0;i<bastilleActors.length;i++){
   const a=bastilleActors[i],bannerCarrier=i===0||i===4;
   const joined=joining&&i<run.joined&&(!bannerCarrier||run.joined>4),m=crowdMotion(a.slot,time);
   if(joined){
    a.guy.position.x=T.MathUtils.damp(a.guy.position.x,run.x*.22+a.x+m.side,2,dt);
    const destination=behindNarrator(run.z,run.leaderZ-15-a.slot.back+m.forward,6.2);
    a.guy.position.z=T.MathUtils.damp(a.guy.position.z,destination,2,dt);
    a.guy.rotation.y=m.yaw;
   }else{
    a.guy.position.x=a.x+m.side;
    a.guy.position.z=102+a.slot.back-Math.max(0,run.z-92)*.24+m.forward;
    a.guy.rotation.y=Math.PI+m.yaw;
   }
   a.guy.rotation.z=m.sway;a.guy.position.y=m.bob;
   walking(a.guy,time*a.slot.pace,joined?.75:.15,crowdGesture(a,m,time));
  }

 }
 updatePoliceWaves(time);
 animateProjectiles(dt);
 animateAllyAttacks(time);
 markSelection(time);
 for(const f of stageFlags)for(const piece of f.fabric){
  const pos=piece.gm.attributes.position;
  for(let i=0;i<pos.count;i++){
   const x=piece.base[i*3],y=piece.base[i*3+1];
   pos.setZ(i,Math.sin(time*2.7+x*5+piece.phase)*.12*(.65+x*.5));
   pos.setX(i,x);pos.setY(i,y);
  }
  pos.needsUpdate=true;piece.gm.computeVertexNormals();
 }
}
function render(ms){
 if(!renderer)return;
 // Programmer l'image suivante avant les calculs : une exception isolée ne tue
 // plus définitivement la boucle de rendu et toutes les commandes mobiles.
 requestAnimationFrame(render);
 try{
 const dt=Math.min(.5,(ms-previous)/1000||0);previous=ms;
 if(playing&&!paused){
  if(stageInWorld!==run.phase)sceneFor(run.phase);
  const phase=run.phase;
  // Fixed small steps keep walking speed stable when rendering a large crowd
  // takes more than a frame on a phone or on the compatible renderer.
  for(let remaining=dt;remaining>0;remaining-=.06){
   const step=Math.min(.06,remaining);
   if(walk){const arrived=advanceWalk(walk,step,changeDir());run.x=walk.x;run.z=walk.z;run.facing=walk.heading;run.height=0;recordTrail();if(arrived){saveWalk();showJunction();}}
   else advance(run,step,changeDir());
  }
  extendMarchScenery();
  drain();
  if(phase!==run.phase){
   if(run.phase===3){redHeld=false;} // Garder le joystick et les touches pendant la transition.
   sceneFor(run.phase);
   refreshHUD();
  }
 }
 syncInstruction();
 const time=ms/1000;
 if(ambientTime>=chantUntil)$('chant').hidden=true;
 if(!speech.hidden){
  const remaining=showSpeechUntil-time;
  if(remaining<=0)speech.hidden=true;
  else speech.style.opacity=String(Math.min(1,remaining/.22));
 }
 if(!paused&&!demoSession){ambientTime+=dt;}
 animateActors(paused||demoSession?0:dt,ambientTime);
 if(playing&&!paused&&!demoSession){animateChants(time);animatePedestrians(dt,ambientTime);}
 updateCarriedProps();
 if(cameraOrbitLeft>0&&playing){
  const step=Math.min(cameraOrbitLeft,Math.max(.012,dt)*2.6);
  cameraOrbit+=step;cameraOrbitLeft-=step;
  if(cameraOrbitLeft<.004){cameraOrbitLeft=0;cameraOrbit=0;}
 }
 if(hero){
  if(cornerTurn>0)cornerTurn=Math.max(0,cornerTurn-dt);
  const theta=viewYaw+cameraOrbit+(walk?walk.heading:run.phase===1?0:cornerTurn/1.55*(-Math.PI/2));
  const intro=!playing&&!walk&&run.phase===1;
  const radius=walk?7.8:run.phase===1?4.65:run.phase===2?10.8:8.2;
  const height=run.height||0;
  const target=new T.Vector3(run.x+Math.sin(walk?.heading||0)*2,Math.max(1.8,height+1.8),run.z+Math.cos(walk?.heading||0)*2);
  const desired=new T.Vector3(run.x-Math.sin(theta)*radius,
   (run.phase===2&&!walk?5.4:run.phase===3&&!walk?4.45:3.3)+height*.85+viewLift,run.z-Math.cos(theta)*radius);
  if(intro){desired.set(run.x+1.28,1.45,run.z+2.72);target.set(run.x,1.02,run.z);}
  if(squareReveal>0&&run.phase===2&&!walk){
   squareReveal=Math.max(0,squareReveal-dt);
   const t=T.MathUtils.smoothstep(squareReveal,0,1.3);
   desired.lerp(new T.Vector3(-12.5,5.8,-16),t);
   target.lerp(new T.Vector3(6.8,7.1,6),t);
  }
  camera.position.lerp(desired,Math.min(1,Math.max(.012,dt)*3.4));
  camera.lookAt(target);
 }
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(w>0&&h>0&&(!renderer.domElement.width||Math.abs(camera.aspect-w/h)>.02)){
  const renderWidth=renderer.isSoftwareRenderer?Math.min(w,250):w;
  renderer.setSize(renderWidth,h*renderWidth/w,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 }
 clearCordonSight(dt);
 renderer.render(world,camera);
 if(playing&&!demoSession&&ms-lastHud>180){lastHud=ms;refreshHUD();refreshParisHUD();}
 if(walk&&ms-lastWalkSave>4000){lastWalkSave=ms;saveWalk();}
 if(playing&&run.phase===3&&ms-lastControlDisplay>300){
  lastControlDisplay=ms;
  const input=changeDir(),status=$('controlsStatus');
  status.hidden=false;
  const moving=Math.abs(input.x)+Math.abs(input.y)>.15;
  status.textContent=moving?'Le cortège avance':'Le cortège se rassemble';
 }
 }catch(error){
  console.error('Camarades — erreur dans la boucle de jeu :',error);
  if(!renderFailureReported){
   renderFailureReported=true;
   const warning=$('renderError');warning.hidden=false;
   warning.textContent='⚠️ Erreur 3D : '+String(error?.message||error).slice(0,130)+'. Les commandes restent actives.';
  }
 }
}

async function loadCharacters(){
 if(!renderer||crowdLoading)return;
 crowdLoading=true;
 $('overlayTitle').textContent='Préparation de la manifestation…';
 $('overlayText').textContent='La place, les rues et les manifestants prennent leur place…';
 $('start').disabled=true;
 try{
  await Promise.all([
   loadCortege(renderer.isSoftwareRenderer?camera:null),
   loadParisAssets(renderer.isSoftwareRenderer,(done,total)=>{$('overlayText').textContent='Chargement du quartier de Paris · '+done+' / '+total;})
  ]);
  sceneFor(1);refreshHUD();gameReady=true;
  $('overlayTitle').textContent='Camarades !';
  $('overlayText').textContent='Un court essai te montre les commandes. Puis prends le drapeau, rassemble les cortèges et poursuis ta marche dans Paris.';
  $('start').disabled=false;$('showDemo').disabled=false;$('freeWalk').disabled=false;
  try{$('resumeWalk').hidden=!restoreWalk(JSON.parse(localStorage.getItem(WALK_KEY)||'null'));}catch{}
  send('manifestation:ready');
 }catch(e){
  $('overlayTitle').textContent='Impossible de charger la manifestation';
  $('overlayText').textContent='Le quartier ou les personnages n’ont pas fini de charger. Réessaie avec une connexion stable ; les personnages ne sont pas remplacés par des silhouettes rudimentaires.';
  $('start').hidden=true;$('replay').hidden=false;$('replay').textContent='↻ Recharger';
  $('replay').onclick=()=>location.reload();
  console.error('Chargement des personnages du cortège',e);
 }
}
bindControls();
$('showDemo').onclick=()=>beginDemo();
$('demoFlower').onclick=()=>actInDemo('flower');$('demoCrs').onclick=()=>actInDemo('crs');
$('demoFinish').onclick=endDemo;$('demoSkip').onclick=endDemo;

$('freeWalk').onclick=()=>beginPromenade();
$('resumeWalk').onclick=()=>{try{const saved=restoreWalk(JSON.parse(localStorage.getItem(WALK_KEY)||'null'));if(saved)beginPromenade(saved);}catch{}};
$('walkRally').onclick=rally;$('walkTalk').onclick=speakToCompanion;
$('walkDirection').onclick=()=>{if(walk?.waiting)showJunction();else messageFeedback('Rejoins le prochain carrefour, ou recule pour revenir au précédent.',3.4);};
$('closeRoute').onclick=()=>{$('routePanel').hidden=true;};
$('openMap').onclick=()=>{$('districtMap').hidden=!$('districtMap').hidden;refreshParisHUD();};
$('closeMap').onclick=()=>{$('districtMap').hidden=true;};
if(renderer){requestAnimationFrame(render);loadCharacters();}
