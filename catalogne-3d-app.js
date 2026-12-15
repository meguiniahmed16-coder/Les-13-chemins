/* Barcelone — Plaza Catalunya, jardins réinterprétés.
 * Personnages Quaternius réutilisés depuis Les Marmousets ; logique dans catalogne-3d-core.js.
 * Aucun élément du décor ne bloque les allées ou les clients.
 */
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {drawParkMap} from './catalogne-3d-map.js';
import {voiceProfile,assignGameVoices} from './catalogne-3d-voices.js';
import {PARK,CLIENTS,PATROLS,newRun,nearestClient,sell,dodge,advance,instruction,distance,clamp,saleDialogue,POLICE_SHOUTS} from './catalogne-3d-core.js';
import {makeCitizen,animateCitizen,seatCitizen,freezeCitizen} from './catalogne-characters.js';
import {materials,block,detailedBench,detailedLamp,addPlaceDetails,decorateTile,PICNICS,contact,canopyGeometry,trunkGeometry} from './catalogne-art.js';
import {makeParkLife,flowerGardens} from './catalogne-life.js';
import {PARK_LIFE,GATHERINGS} from './catalogne-life-layout.js';
import {ParkSoftwareRenderer} from './catalogne-software.js';
import {createSecretControls,bindSecretButton} from './catalogne-secret-controls.js';
import {createSecretGestures,SECRET_DURATION} from './catalogne-secret-gestures.js';
const $=id=>document.getElementById(id),canvas=$('world');
const embedded=new URLSearchParams(location.search).get('embedded')==='1'&&window.parent!==window;
const MODEL_PATHS=['assets/marmousets/adult.glb'];
let run=newRun(),sessionId=null,ready=false,replayMode=false,score=0,pendingSale=null,pendingSince=0;
let paused=false,soundOn=true,lastFrame=0,toastUntil=0,lastInstruction=null,orbital=0,orbitLeft=0,lastPoliceMessage=0,controlsLocked=false,winPending=false;
const joy={x:0,z:0},keys=new Set();
let parkLife=null;
let secretGesture=null,secretVisual=null;
let joyPointer=null,clientActors=[],policeActors=[],people=[],birds=[],hero=null,saleConversation=null;
let parkGround=null,parkPaths=[],forestGrid=null,parkGridX=NaN,parkGridZ=NaN,parkPathIndex=NaN;
let mapOpen=false,lastMapDraw=0;
const actorTemplates=[],walkMeshes=[],fountainWater=[];
const rnd=n=>{const v=Math.sin(n*14.29+3.16)*98724.35;return v-Math.floor(v)};
const world=new T.Scene();world.background=new T.Color(0xd4dfd2);world.fog=new T.FogExp2(0xd4dfd2,.009);
const camera=new T.PerspectiveCamera(49,16/9,.08,140);
let renderer=null;
try{
 renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.26;
}catch(err){renderer=new ParkSoftwareRenderer({canvas});canvas.dataset.renderer='software';console.info('Rendu de secours du parc activé.');}
if(!renderer.isSoftwareRenderer){canvas.dataset.renderer='webgl';renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;}
world.add(new T.HemisphereLight(0xe5f7ff,0x9c976e,2.8));
const sunlight=new T.DirectionalLight(0xffecc7,2.25);sunlight.position.set(-18,35,14);sunlight.castShadow=true;sunlight.shadow.mapSize.set(1536,1536);Object.assign(sunlight.shadow.camera,{left:-32,right:32,top:40,bottom:-30,near:.1,far:100});sunlight.shadow.normalBias=.05;world.add(sunlight,sunlight.target);
const boxGeo=new T.BoxGeometry(1,1,1),sphereGeo=new T.SphereGeometry(1,11,8),cylGeo=new T.CylinderGeometry(1,1,1,10);
const createMaterial=color=>new T.MeshStandardMaterial({color,roughness:.83,metalness:.04});
function obj(geometry,material,x,y,z,sx=1,sy=1,sz=1){
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);return m;
}
function cube(root,x,y,z,w,h,d,color){
 const map={0xd8c4a0:materials.paving,0xd6bd92:materials.sand,0xe1cda7:materials.paving,0x77a36b:materials.grass,0x84ad72:materials.grass,0x90b77c:materials.grass,0x77a56c:materials.grass,0xd9c8ab:materials.stone};
 return block(root,x,y,z,w,h,d,map[color]||color);
}
function sphere(root,x,y,z,w,h,d,color){
 const mesh=obj(sphereGeo,createMaterial(color),x,y,z,w,h,d);root.add(mesh);return mesh;
}
function cyl(root,x,y,z,r,h,color){
 const mesh=obj(cylGeo,createMaterial(color),x,y,z,r,h,r);root.add(mesh);return mesh;
}
function sign(text,w=2.2,bg='#f6d79e',fg='#253d37'){
 const c=document.createElement('canvas');c.width=512;c.height=128;
 const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,128);
 g.fillStyle=fg;g.font='bold 50px system-ui';g.textAlign='center';g.textBaseline='middle';
 g.fillText(text,256,65,480);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
 return new T.Mesh(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
}
function drawTree(root,x,z,seed){
 const trunk=cyl(root,x,1.45,z,.20,2.9,0x756245);
 const crown=obj(sphereGeo,createMaterial([0x527f61,0x68976c,0x739a64,0x88a66e][seed%4]),x,4.1,z,1.35+rnd(seed)*.45,1.9,1.35);
 root.add(crown);
 return {trunk,crown};
}
function bench(root,x,z,side){return detailedBench(root,x,z,side);}
function lamp(root,x,z){return detailedLamp(root,x,z);}
const PARK_TILE=64;
const TREE_GRID=10.5;
function pathways(root){
 // Un morceau de chemins qui se recycle au-delà de la caméra : pas d'extrémité.
 cube(root,0,.014,0,5.0,.035,PARK_TILE+.7,0xd8c4a0);
 cube(root,-6.2,.019,0,3.3,.037,PARK_TILE+.7,0xd6bd92);
 cube(root,6.2,.019,0,3.3,.037,PARK_TILE+.7,0xd6bd92);
 for(const z of [-18,14])cube(root,0,.022,z,21,.038,2.3,0xe1cda7);
 // Un peu de texture au bord des promenades, sans barrière.
 for(const side of [-1,1])for(const z of [-22,-4,19]){
  cube(root,side*9.6,.018,z,1.2,.023,5.8,[0x84ad72,0x90b77c,0x77a56c][(z+22)%3]);
 }
}
function decorateParkTile(tile,index){
 // Bancs, réverbères et massifs suivent les allées au lieu de finir à z=125.
 for(const localZ of [-24,-10,7,23]){
  for(const side of [-1,1]){
   const x=side*(11.1+(index%2)*.4);
   if((Math.abs(localZ)+index)%3===0)lamp(tile,x,localZ+3);
   else bench(tile,x,localZ,side);
  }
 }
}
function createParkGround(root){
 // Sol suffisamment large et mobile : son bord ne peut pas être vu à la caméra.
 parkGround=cube(root,0,-.25,0,650,.48,650,0x77a36b);
 parkPaths=[];
 for(let i=0;i<9;i++){
  const tile=new T.Group();
  pathways(tile);decorateParkTile(tile,i);decorateTile(tile);
  root.add(tile);parkPaths.push(tile);
 }
}
function updateParkPaths(){
 const cell=Math.floor(run.z/PARK_TILE);
 if(cell===parkPathIndex)return;
 parkPathIndex=cell;
 for(let i=0;i<parkPaths.length;i++){
  parkPaths[i].position.z=(cell+i-4)*PARK_TILE;
 }
}
function lakeAndMonuments(root){
 // Lac à gauche, cascade sculptée et fontaine légère sur le côté droit.
 const lake=obj(new T.CylinderGeometry(1,1,.05,44),materials.water,
  -20,.04,68,10,.6,18);root.add(lake);
 for(let i=0;i<9;i++)sphere(root,-20+Math.cos(i*.72)*9.9,.17,68+Math.sin(i*.72)*17.8,1.8,.26,1.4,0xc6b69c);
 for(let i=0;i<7;i++){
  const x=-27+i*1.5;
  cube(root,x,1.1+(i%3)*.35,83,1.35,2.5+(i%3)*.70,2.2,0xd9c8ab);
 }
 for(let i=0;i<4;i++){
  const sheet=cube(root,-24+i*1.65,1.25,81.65,1.0,2.4,.07,0x8dd2e2);
  sheet.material.transparent=true;sheet.material.opacity=.79;fountainWater.push(sheet);
 }
 cyl(root,19,.64,36,4.9,1.1,0xe0d2b2);
 const pool=obj(new T.CylinderGeometry(1,1,.06,36),materials.water,
  19,1.23,36,4.15,1,4.15);root.add(pool);
 cyl(root,19,1.65,36,.53,1.7,0xb7a88e);
 sphere(root,19,2.58,36,.82,.24,.82,0xd6ccae);
 // Pas de banderole à l'entrée : perspective libre sur les allées du parc.
}
function woodedPark(root){
 // Arbres, buissons et sous-bois instanciés. Les positions sont recyclées
 // autour du personnage : le décor continue aussi loin qu'il marche.
 const capacity=1300;
 const trunks=new T.InstancedMesh(trunkGeometry(),materials.bark,capacity);
 const leaves=new T.InstancedMesh(canopyGeometry(),createMaterial(0xffffff),capacity);
 const bushes=new T.InstancedMesh(canopyGeometry(),createMaterial(0xffffff),capacity);
 trunks.frustumCulled=false;leaves.frustumCulled=false;bushes.frustumCulled=false;trunks.castShadow=true;leaves.castShadow=true;
 forestGrid={trunks,leaves,bushes};
 root.add(trunks,leaves,bushes);
 updateForestGrid(true);
}
function updateForestGrid(force=false){
 if(!forestGrid)return;
 const cx=Math.floor(run.x/TREE_GRID),cz=Math.floor(run.z/TREE_GRID);
 if(!force&&cx===parkGridX&&cz===parkGridZ)return;
 parkGridX=cx;parkGridZ=cz;
 const {trunks,leaves,bushes}=forestGrid;
 const dummy=new T.Object3D();
 const greens=[0x456b4d,0x588557,0x6f975b,0x7da260,0x426f53,0x8ca968];
 let count=0,bushCount=0;
 for(let gx=cx-14;gx<=cx+14;gx++)for(let gz=cz-21;gz<=cz+21;gz++){
  const n=gx*179+gz*83,noise=rnd(n+17);
  if(noise<.24)continue;
  const x=gx*TREE_GRID+(rnd(n+21)-.5)*2.4;
  const z=gz*TREE_GRID+(rnd(n+41)-.5)*2.8;
  // Laisser les chemins, les clients, le joueur et les monuments sans arbres.
  if(Math.abs(x)<11.5)continue;
  if(x>29.5&&x<40.5)continue;
  if(PICNICS.some(p=>Math.hypot(x-p.x,z-p.z)<4.6))continue;
  if(PARK_LIFE.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+1.5)||GATHERINGS.some(p=>Math.hypot(x-p.x,z-p.z)<3.5))continue;
  // Ne jamais masquer un client par un tronc : chaque emplacement
  // en sous-bois conserve une clairière de cinq mètres autour de lui.
  if(CLIENTS.some(c=>Math.hypot(x-c.x,z-c.z)<5.8))continue;
  if(Math.hypot(x-run.x,z-run.z)<4.5)continue;
  if(((x+20)/12)**2+((z-68)/21)**2<1.18)continue; // lac
  if(Math.hypot(x-19,z-36)<6.1)continue; // fontaine
  if(Math.hypot(x+23,z-83)<7)continue; // cascade
  if(count>=trunks.instanceMatrix.count)break;
  const h=2.8+rnd(n+57)*1.5;
  dummy.rotation.set(0,0,0);
  dummy.position.set(x,h/2,z);
  dummy.scale.set(.18+rnd(n+99)*.11,h,.20);
  dummy.updateMatrix();trunks.setMatrixAt(count,dummy.matrix);
  dummy.rotation.y=rnd(n+83)*Math.PI*2;dummy.position.set(x,h+1.3,z);
  dummy.scale.set(1.15+rnd(n+31)*.8,1.65+rnd(n+33)*.60,1.25+rnd(n+35)*.6);
  dummy.updateMatrix();leaves.setMatrixAt(count,dummy.matrix);
  leaves.setColorAt(count,new T.Color(greens[Math.abs((gx+gz)%greens.length)]));
  count++;
  if((gx+2*gz)%3===0&&bushCount<bushes.instanceMatrix.count&&
     !CLIENTS.some(c=>Math.hypot(x+1.2-c.x,z+.65-c.z)<5.7)){
   dummy.position.set(x+1.2,.58,z+.65);
   dummy.scale.set(1.05, .54,.95);dummy.updateMatrix();
   bushes.setMatrixAt(bushCount,dummy.matrix);
   bushes.setColorAt(bushCount,new T.Color(greens[Math.abs((gx*2+gz)%greens.length)]));
   bushCount++;
  }
 }
 trunks.count=count;leaves.count=count;bushes.count=bushCount;
 for(const mesh of [trunks,leaves,bushes]){
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }
}
function updateParkEnvironment(){
 if(!parkGround)return;
 parkGround.position.set(run.x,-.25,run.z);
 updateParkPaths();
 updateForestGrid();
}
function makeBirds(root){
 // Perruches et perroquets multicolores : plumages variés, longues queues et becs recourbés.
 const flock=[];
 for(let i=0;i<12;i++){
  const group=new T.Group();
  const plumage=[[0x4e9b61,0x317fac,0xd7b951],[0xc9694c,0x427f9b,0xe6b951],[0x73a454,0x5896a6,0xe0c871],[0x5797ac,0x466b9a,0xe0b852]][i%4];
  const body=obj(sphereGeo,createMaterial(plumage[0]),0,0,0,.22,.16,.38);
  const head=obj(sphereGeo,createMaterial(plumage[2]),0,.10,.25,.13,.14,.13);
  const beak=obj(new T.ConeGeometry(.08,.20,5),createMaterial(0x554436),0,.06,.40,.75,1,.75);
  beak.rotation.x=Math.PI/2;
  const wingL=obj(sphereGeo,createMaterial(plumage[1]),-.27,.06,-.04,.35,.055,.15);
  const wingR=obj(sphereGeo,createMaterial(plumage[1]),.27,.06,-.04,.35,.055,.15);
  group.add(body,head,beak,wingL,wingR);group.scale.setScalar(.65);
  for(const side of[-1,1])sphere(group,side*.10,.135,.31,.018,.021,.017,0x252d25);
  for(const side of[-1,0,1]){const tail=obj(sphereGeo,createMaterial(side===0?plumage[1]:plumage[0]),side*.055,-.045,-.51,.045,.035,.39);tail.rotation.x=.14;group.add(tail);}
  root.add(group);
  flock.push({group,wingL,wingR,seed:i});
 }
 return flock;
}
function makePark(){
 const root=new T.Group();world.add(root);
 createParkGround(root);
 woodedPark(root);
 birds=makeBirds(root);
 updateParkEnvironment();
 // Pas de panneau SORTIE ni d'extrémité du décor : les bancs et lampadaires
 // sont désormais rattachés aux tronçons de parc recyclés.
 lakeAndMonuments(root);addPlaceDetails(root);flowerGardens(root);
 // Petites clairières praticables à côté des chemins : accès libre.
 for(const c of CLIENTS.filter(item=>Math.abs(item.x)>11)){
  const patch=new T.Mesh(new T.CircleGeometry(3.45,28),
   new T.MeshStandardMaterial({color:0xb9bd8c,roughness:1,side:T.DoubleSide}));
  patch.rotation.x=-Math.PI/2;patch.position.set(c.x,.052,c.z);
  root.add(patch);
  const side=c.x>0?1:-1;
  bench(root,c.x+side*3.8,c.z+2.8,side);
 }
 return root;
}
function policeOfficer(index){
 // Personnage policier autonome. Plus de mannequin civil Kenney visible
 // à travers la veste : silhouettes, membres et équipements construits en 3D.
 const group=new T.Group();
 const navy=0x17344f,blue=0x23577c,dark=0x162536,reflect=0xe4d06b,skin=0xcaa07e;
 const legs=[],arms=[];
 // Torse galbé à épaules carrées, veste bleu nuit complète.
 const torso=obj(new T.CylinderGeometry(.34,.41,.75,10),createMaterial(navy),0,1.22,0,1,.98,.78);
 group.add(torso);
 cube(group,0,1.49,-.03,.68,.14,.44,blue);
 cube(group,0,.83,-.02,.74,.14,.46,dark); // ceinturon
 cube(group,0,1.47,-.325,.65,.067,.045,reflect);
 cube(group,0,1.47,.325,.65,.067,.045,reflect);
 // Badge et veste de police à fort contraste.
 const front=sign('POLICÍA',1.15,'#174369','#f7f6eb');
 front.position.set(0,1.23,-.34);front.rotation.y=Math.PI;group.add(front);
 const back=sign('POLICÍA',1.48,'#174369','#f7f6eb');
 back.position.set(0,1.20,.34);group.add(back);
 // Casquette à visière, face, nez et oreilles sous la casquette.
 sphere(group,0,1.79,-.03,.22,.25,.19,skin);
 sphere(group,0,1.74,-.224,.075,.075,.085,skin);
 for(const side of [-1,1]){
  sphere(group,side*.19,1.79,-.02,.065,.09,.06,skin);
  sphere(group,side*.073,1.805,-.205,.021,.022,.012,0x2e3134);
 }
 cyl(group,0,2.07,-.03,.30,.18,navy);
 cube(group,0,2.15,-.03,.55,.060,.51,blue);
 cube(group,0,1.99,-.305,.55,.068,.34,dark); // large visière noire
 sphere(group,0,2.08,-.320,.075,.082,.025,reflect); // insigne
 // Deux jambes distinctes articulées pour une vraie marche.
 for(const side of [-1,1]){
  const leg=new T.Group();leg.position.set(side*.19,.81,0);
  cube(leg,0,-.31,0,.285,.65,.32,navy);
  cube(leg,0,-.65,-.095,.32,.21,.45,dark);
  group.add(leg);legs.push(leg);
  const arm=new T.Group();arm.position.set(side*.44,1.49,0);
  sphere(arm,0,-.03,0,.19,.18,.21,blue);
  cyl(arm,side*.02,-.28,-.02,.155,.52,navy);
  cube(arm,0,-.29,-.19,.21,.12,.065,reflect); // brassard
  cube(arm,0,-.57,-.035,.22,.15,.18,dark); // gant
  group.add(arm);arms.push(arm);
 }
 // Equipement visible sur la hanche, radio et étui à matraque.
 cube(group,.45,.83,-.045,.18,.33,.22,dark);
 cube(group,-.44,.83,-.02,.17,.28,.20,dark);
 cyl(group,.45,1.08,-.045,.026,.25,0x829499); // antenne radio
 const baton=cyl(group,-.51,.68,-.14,.044,.66,dark);baton.rotation.z=-.28;
 // Cartouche toujours face à la caméra : la police reste identifiable sur téléphone.
 const billboard=new T.Sprite(new T.SpriteMaterial({
  map:front.material.map,transparent:true,depthTest:false,depthWrite:false
 }));
 billboard.position.set(0,2.78,0);billboard.scale.set(2.10,.56,1);
 group.add(billboard);
 group.scale.setScalar(1.12);
 return {group,animation:null,policeRig:{legs,arms,elapsed:index*.8}};
}
function makeActor(index,role='walker',color=0x87a988){
 if(actorTemplates[0])return makeCitizen(actorTemplates[0],index,role,color);
 if(role==='police')return policeOfficer(index);
 const group=new T.Group();
 const clipset=actorTemplates[index%Math.max(1,actorTemplates.length)];
 let animation=null;
 if(clipset){
  const character=cloneSkinned(clipset.scene);character.scale.setScalar(2.45+rnd(index)*.15);group.add(character);
  const mixer=new T.AnimationMixer(character),walk=clipset.animations.find(c=>c.name==='walk')||clipset.animations[0];
  const idle=clipset.animations.find(c=>c.name==='idle')||walk;
  const active={walk:mixer.clipAction(walk),idle:mixer.clipAction(idle)};
  active.idle.play();animation={mixer,active,state:'idle'};
 }else{
  // Secours si un asset 3D manque sur un réseau mobile.
  cyl(group,0,.94,0,.26,1.0,color);sphere(group,0,1.62,0,.19,.25,.19,0xd5a47c);
  for(const sign of [-1,1])cyl(group,sign*.13,.35,0,.105,.70,0x3b5152);
 }
 if(role==='hero'){
  sphere(group,0,1.82,0,.23,.10,.22,0x303e44);
  cube(group,0,1.82,.18,.23,.026,.18,0x303e44);
 }
 if(role==='client'){
  const scarf=cube(group,0,1.40,-.18,.38,.13,.12,color);scarf.rotation.z=.03;
 }
 return {group,animation,oldPos:new T.Vector3(),moving:false};
}
function animateActor(actor,dt,moving=false){
 if(actor?.rig){animateCitizen(actor,dt,moving,actor===hero&&run.dodgeTime>0);return;}
 if(actor?.policeRig){
  const rig=actor.policeRig;
  rig.elapsed+=Math.max(0,Math.min(.08,dt))*(moving?7.4:1.5);
  const swing=moving?.38:.025;
  rig.legs[0].rotation.x=Math.sin(rig.elapsed)*swing;
  rig.legs[1].rotation.x=-Math.sin(rig.elapsed)*swing;
  rig.arms[0].rotation.x=-Math.sin(rig.elapsed)*swing*.65;
  rig.arms[1].rotation.x=Math.sin(rig.elapsed)*swing*.65;
  return;
 }
 if(!actor?.animation)return;
 const a=actor.animation,next=moving?'walk':'idle';
 if(a.state!==next){
  a.active[next].reset().play();a.active[next].crossFadeFrom(a.active[a.state],.18,true);a.state=next;
 }
 a.mixer.update(Math.max(0,Math.min(.05,dt)));
}
function createCharacters(root){
 hero=makeActor(2,'hero');root.add(hero.group);
 if(actorTemplates[0])PICNICS.forEach((spot,i)=>{for(const side of[-1,1]){const seated=makeCitizen(actorTemplates[0],70+i*2+(side>0?1:0),'walker');const xx=side>0?.42:-.43,zz=side*.84;seated.group.position.set(spot.x+Math.cos(spot.a)*xx+Math.sin(spot.a)*zz,0,spot.z-Math.sin(spot.a)*xx+Math.cos(spot.a)*zz);seated.group.rotation.y=spot.a+(side>0?0:Math.PI);seatCitizen(seated,.46,i-1);root.add(freezeCitizen(seated));}});
 clientActors=CLIENTS.map((c,i)=>{
  const actor=makeActor(i+3,'client',c.color);actor.group.position.set(c.x,0,c.z);root.add(actor.group);
  const ring=new T.Mesh(new T.RingGeometry(.65,.86,30),new T.MeshBasicMaterial({color:c.color,side:T.DoubleSide,depthTest:false}));
  ring.rotation.x=-Math.PI/2;ring.position.set(c.x,.065,c.z);ring.renderOrder=15;root.add(ring);
  const diamond=obj(new T.OctahedronGeometry(.44),new T.MeshBasicMaterial({color:c.color,depthTest:false}),c.x,3,c.z,.82,1.15,.82);
  diamond.renderOrder=16;root.add(diamond);
  return {actor,ring,diamond,client:c};
 });
 policeActors=PATROLS.map((p,i)=>{
  const actor=makeActor(i+1,'police');actor.group.position.set(p.homeX,0,p.homeZ);root.add(actor.group);
  return {actor,oldX:p.homeX,oldZ:p.homeZ};
 });
 // Trafic piéton à double sens, 14 visiteurs vers le joueur et 14 qui repartent.
 // Les quatre petits groupes marchent réellement, même lorsqu'ils discutent.
 people=[];
 const gatherings=[
  {x:-8.7,z:23,number:3,heading:-1},
  {x:8.8,z:49,number:3,heading:1},
  {x:-8.7,z:77,number:3,heading:1},
  {x:8.8,z:103,number:3,heading:-1}
 ];
 let personIndex=0;
 for(let g=0;g<gatherings.length;g++){
  const group=gatherings[g];
  for(let j=0;j<group.number;j++){
   const actor=makeActor(14+personIndex,'walker');
   const angle=j*2*Math.PI/group.number;
   const x=group.x+Math.cos(angle)*.8,z=group.z+Math.sin(angle)*.86;
   actor.group.position.set(x,0,z);root.add(actor.group);
   people.push({actor,x,z,baseX:x,baseZ:z,member:true,group:g,index:j,
    heading:group.heading,seed:personIndex,speed:1.15+rnd(personIndex+5)*.35});
   personIndex++;
  }
 }
 for(let i=0;i<16;i++){
  const actor=makeActor(i+40,'walker');
  const x=(i%2===0?-1:1)*(8.05+rnd(i+12)*1.3);
  const z=6+i*7.05,heading=i%2===0?-1:1;
  actor.group.position.set(x,0,z);root.add(actor.group);
  people.push({actor,x,z,baseX:x,baseZ:z,member:false,
   heading,seed:personIndex++,speed:1.1+rnd(i+51)*.5});
 }
}
function resetClientVisuals(){
 for(const v of clientActors){
  const sold=run.sold.includes(v.client.id);
  v.ring.visible=!sold;v.diamond.visible=!sold;
 }
}
function updateActors(dt,time){
 if(!hero)return;
 hero.group.position.set(run.x,0,run.z);hero.group.rotation.y=run.facing;
 const active=run.phase==='running'&&!paused&&!mapOpen;
 if(secretGesture){
  if(secretGesture.kind==='dance')hero.group.rotation.y+=Math.sin(secretGesture.time*Math.PI*.85)*.28;
  secretVisual?.update(secretGesture.kind,secretGesture.time);
 }else animateActor(hero,active?dt:0,active&&(Math.hypot(joy.x,joy.z)>.12||keys.size>0||run.dodgeTime>0));
 clientActors.forEach((v,i)=>{
  // Les clients ne tournent pas tous le dos : orientations variées, puis
  // regard vers le narrateur lorsqu'il s'approche pour une vente.
  const near=distance(run,v.client)<7.5;
  v.actor.group.rotation.y=near?
   Math.atan2(run.x-v.client.x,run.z-v.client.z)+Math.PI:
   i%2===0?0:Math.PI;
  if(distance(run,v.client)<45)animateActor(v.actor,active?dt:0,false);
  v.diamond.position.y=3.0+Math.sin(time*3+i)*.22;
  v.diamond.rotation.y=time*1.6;
  v.ring.scale.setScalar(1+Math.sin(time*5+i)*.12);
 });
 run.police.forEach((p,i)=>{
  const v=policeActors[i];if(!v)return;
  const dx=p.x-v.oldX,dz=p.z-v.oldZ;
  v.actor.group.position.set(p.x,0,p.z);
  if(Math.hypot(dx,dz)>.0005){v.actor.group.rotation.y=Math.atan2(dx,dz)+Math.PI;}
  animateActor(v.actor,active?dt:0,active&&Math.hypot(dx,dz)>.001);
  v.oldX=p.x;v.oldZ=p.z;
 });
 people.forEach(v=>{
  const walkingNow=run.phase==='running'&&!paused&&!mapOpen;
  if(walkingNow)v.baseZ+=v.heading*v.speed*dt;
  // Repositionner discrètement ceux qui ont quitté le champ.
  // Le cortège piéton continue après le dernier client, sans scène vide.
  if(v.baseZ<run.z-33)v.baseZ+=144;
  else if(v.baseZ>run.z+111)v.baseZ-=144;
  v.x=v.baseX+(v.member?Math.sin(time*.38+v.seed)*.18:0);
  v.z=v.baseZ+(v.member?Math.cos(time*.34+v.seed)*.15:0);
  // La moitié des promeneurs sont de face, l'autre marche dans l'autre sens.
  v.actor.group.rotation.y=v.heading<0?0:Math.PI;
  v.actor.group.position.set(v.x,0,v.z);
  if(Math.hypot(v.x-run.x,v.z-run.z)<45)animateActor(v.actor,walkingNow?dt:0,walkingNow);
 });
 birds.forEach(v=>{
  const phase=time*.37+v.seed*.78;
  v.group.position.set(
   run.x+Math.sin(phase)*9+Math.sin(v.seed*2.19)*7,
   5.9+v.seed%4+Math.sin(time*1.2+v.seed)*.55,
   run.z+6+(time*(2.3+v.seed%3)+v.seed*17)%94);
  v.group.rotation.y=Math.sin(phase)*.43;
  const flap=Math.sin(time*10+v.seed*1.8)*.60;
  v.wingL.rotation.z=flap;
  v.wingR.rotation.z=-flap;
 });
 fountainWater.forEach((v,i)=>{v.position.y=1.25+Math.sin(time*2+i)*.08;});
}
// Chaque rôle conserve sa voix, même lors de rencontres successives.
let assignedSpeechVoices={};
function refreshSpeechVoices(){
 const synth=window.speechSynthesis;
 if(!synth?.getVoices)return;
 try{assignedSpeechVoices=assignGameVoices(synth.getVoices());}
 catch(error){console.warn('Voix disponibles :',error);}
}
function sayLine(text,role='vendeur'){
 const synth=window.speechSynthesis;
 if(!soundOn||!synth||typeof SpeechSynthesisUtterance==='undefined')return;
 try{
  const profile=voiceProfile(role);
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.lang=profile.lang;
  utterance.rate=profile.rate;
  utterance.pitch=profile.pitch;
  utterance.volume=.9;
  if(!assignedSpeechVoices[role])refreshSpeechVoices();
  if(assignedSpeechVoices[role])utterance.voice=assignedSpeechVoices[role];
  synth.cancel();synth.speak(utterance);
 }catch(error){console.warn('Voix du personnage indisponible :',error);}
}
function startSaleConversation(id){
 const lines=saleDialogue(id);
 if(!lines)return;
 saleConversation={lines,started:performance.now()/1000,index:-1,clientId:id};
 $('saleDialogue').hidden=false;
 updateSaleConversation(performance.now()/1000);
}
function updateSaleConversation(time){
 if(!saleConversation){$('saleDialogue').hidden=true;return;}
 const elapsed=time-saleConversation.started;
 const index=Math.floor(elapsed/1.8);
 if(index>=saleConversation.lines.length){
  saleConversation=null;$('saleDialogue').hidden=true;
  if(winPending){winPending=false;presentWin();}
  return;
 }
 if(index!==saleConversation.index){
  saleConversation.index=index;
  const line=saleConversation.lines[index];
  const who=line.speaker==='client'?'CLIENT':'VENDEUR';
  $('saleDialogue').textContent=who+' — '+line.text;
  $('saleDialogue').dataset.speaker=line.speaker;
  sayLine(line.text,line.speaker==='vendeur'?'vendeur':saleConversation.clientId);
 }
 $('saleDialogue').hidden=false;
 $('saleDialogue').style.opacity=String(Math.min(1,(3.6-elapsed)/.25));
}
function showToast(text,duration=1.05){
 const el=$('toast');el.textContent=text;el.hidden=false;el.style.opacity='1';
 toastUntil=performance.now()/1000+Math.min(1.3,Math.max(.55,duration));
}
function syncInstruction(){
 if(run.phase!=='running'||paused)return;
 const hint=instruction(run);
 if(hint.key!==lastInstruction){lastInstruction=hint.key;showToast(hint.text,1.05);}
}
function publish(type,payload={}){
 if(embedded&&sessionId)window.parent.postMessage({type,id:sessionId,...payload},location.origin);
}
function renderHUD(){
 $('clients').textContent=String(run.sold.length);
 $('points').textContent=replayMode?'PARTIE LIBRE':'+'+run.sold.length*2+' / 10 points';
 document.querySelectorAll('#dots span').forEach((el,i)=>{el.classList.toggle('done',i<run.sold.length);el.textContent=i<run.sold.length?'✓':String(i+1)});
 const near=nearestClient(run);
 $('sellHint').hidden=run.phase!=='running'||!near||paused;
 if(near)$('sellHint').textContent='◆ '+near.client.name+' proche · ROUGE : VENDRE';
 $('sell').classList.toggle('ready',!!near&&run.phase==='running'&&!paused);
 $('policeStatus').textContent=run.police.some(p=>p.chasing)?'⚠️ La police approche':'Évite les policiers';
 $('moveStatus').textContent=run.phase==='caught'?'Interpellé':run.phase==='won'?'✓ Mission réussie':run.phase==='running'?'Explore les allées':'5 clients · 2 points chacun';
 $('pause').disabled=run.phase!=='running'&&!paused;
 $('pause').textContent=paused?'Reprendre':'Pause';
}
function toggleParkMap(open=!mapOpen){
 if(open)resetSecretControls();
 mapOpen=Boolean(open);
 $('parkMap').hidden=!mapOpen;
 $('mapToggle').setAttribute('aria-expanded',String(mapOpen));
 if(mapOpen){
  lastMapDraw=0;
  drawParkMap($('mapCanvas'),run,CLIENTS,rnd,parkLife?[...parkLife.mapDots(),...people.map(p=>({x:p.x,z:p.z}))]:[]);
  $('mapClose').focus({preventScroll:true});
 }else $('mapToggle').focus({preventScroll:true});
}
function showOverlay(title,text,label='Commencer',showStart=true){
 $('overlayTitle').textContent=title;$('overlayText').textContent=text;
 $('overlay').hidden=false;$('start').hidden=!showStart;$('start').textContent=label;
}
function closeOverlay(){$('overlay').hidden=true;}
function start(){
 if(!ready||embedded&&!sessionId)return;
 resetSecretControls();
 run=newRun(run.sold);run.phase='running';paused=false;pendingSale=null;saleConversation=null;winPending=false;
 mapOpen=false;$('parkMap').hidden=true;$('mapToggle').setAttribute('aria-expanded','false');
 lastInstruction=null;lastPoliceMessage=0;lastFrame=0;orbital=0;orbitLeft=0;resetClientVisuals();
 closeOverlay();renderHUD();syncInstruction();
}
function caught(){
 resetSecretControls();
 paused=false;pendingSale=null;saleConversation=null;$('saleDialogue').hidden=true;showOverlay('Interpellé.','Les clients déjà servis restent validés. Tu peux recommencer dans le parc.','Réessayer');
 showToast('Évite les policiers !');renderHUD();
}
function presentWin(){
 showOverlay('Mission accomplie !','Les cinq clients sont servis. Dix points au maximum, sans doublon.','',false);
 showToast('✓ Cinq clients !');renderHUD();
 if(embedded)publish('catalogne:ending');else window.TDATrace?.finish({game:'catalogne'});
}
function won(){
 resetSecretControls();
 run.phase='won';pendingSale=null;paused=false;
 // Laisser entendre et lire les deux répliques du cinquième client
 // avant d'afficher l'écran final, qui masquerait sinon la conversation.
 if(saleConversation){winPending=true;renderHUD();return;}
 presentWin();
}
function makeSale(){
 if(!ready||paused||run.phase!=='running')return;
 if(pendingSale){showToast('Vente en validation…',.75);return;}
 const result=sell(run);
 if(!result.client){showToast('Approche d’un client ◆',.95);return;}
 pendingSale=result.client.id;pendingSince=performance.now()/1000;
 startSaleConversation(result.client.id);
 resetClientVisuals();renderHUD();
 if(embedded){
  publish('catalogne:sale',{clientId:result.client.id});
  showToast('✓ Vente en validation',.9);
 }else{
  pendingSale=null;score+=2;showToast('✓ +2 points !',.9);
  if(result.finished)won();
 }
}
function performDodge(){
 if(paused||run.phase!=='running')return;
 if(dodge(run)){showToast('Esquive !',.75);beep(570,.08);}
 else showToast('Esquive indisponible',.65);
}
function stopSecret(){
 secretGesture=null;secretVisual?.hide();delete canvas.dataset.secretGesture;delete canvas.dataset.secretTime;
 if(hero){hero.group.rotation.y=run.facing;animateActor(hero,0,false);}
}
function resetSecretControls(){secretControls.clear();stopSecret();}
const canAct=()=>ready&&run.phase==='running'&&!paused&&!mapOpen;
const secretControls=createSecretControls({
 single(button){if(!canAct())return;stopSecret();if(button==='red')makeSale();else performDodge();},
 double(button){
  if(!canAct()||pendingSale||saleConversation)return;
  stopSecret();secretGesture={kind:button==='red'?'dance':'joint',time:0};
  orbital=0;orbitLeft=0;canvas.dataset.secretGesture=secretGesture.kind;
 }
});
function pressAction(button,stamp){if(canAct())secretControls.press(button,stamp);}
function updateSecret(elapsed){
 if(!secretGesture||!canAct())return;
 const movement=input();if(Math.hypot(movement.x,movement.z)>.12){resetSecretControls();return;}
 secretGesture.time+=elapsed;canvas.dataset.secretTime=secretGesture.time.toFixed(2);
 if(secretGesture.time>=SECRET_DURATION[secretGesture.kind])stopSecret();
}
let audioCtx=null;
function beep(freq,duration){
 if(!soundOn)return;
 try{
  audioCtx??=new(window.AudioContext||window.webkitAudioContext)();
  audioCtx.resume?.();const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.type='triangle';o.frequency.value=freq;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.012);
  g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+duration+.02);
 }catch{}
}
function policeCry(){
 if(run.clock-lastPoliceMessage<4.5)return;
 const chase=run.police.find(p=>p.chasing);
 if(!chase)return;
 lastPoliceMessage=run.clock;
 const policeIndex=run.police.indexOf(chase);
 const line=POLICE_SHOUTS[Math.floor(run.clock/4.5)%POLICE_SHOUTS.length];
 if(!saleConversation){showToast(line,.95);sayLine(line,policeIndex===0?'police1':'police2');}
 beep(290,.1);
}
function pause(){
 if(run.phase!=='running'&&!paused)return;
 resetSecretControls();
 paused=!paused;
 if(paused)showOverlay('Pause','Le parc t’attend. Les cinq clients restent en place.','Reprendre');
 else closeOverlay();
 renderHUD();
}
function endPauseOrStart(){
 if(paused){pause();return;}
 start();
}
function returnToBoard(){
 resetSecretControls();
 if(embedded)publish('catalogne:close');
 else window.location.href='jeu.html?niveau=3';
}
function input(){
 const left=Number(keys.has('arrowleft')||keys.has('a')||keys.has('q'));
 const right=Number(keys.has('arrowright')||keys.has('d'));
 const ahead=Number(keys.has('arrowup')||keys.has('w')||keys.has('z'));
 const behind=Number(keys.has('arrowdown')||keys.has('s'));
 // La caméra regarde vers +z : son axe écran droite correspond à -x.
 // Inverser ici le seul axe horizontal, pas le mouvement visible du bouton.
 return {x:-clamp(joy.x+right-left,-1,1),z:clamp(joy.z+ahead-behind,-1,1)};
}
function bind(){
 refreshSpeechVoices();
 window.speechSynthesis?.addEventListener?.('voiceschanged',refreshSpeechVoices);
 $('start').addEventListener('click',endPauseOrStart);
 $('return').addEventListener('click',returnToBoard);
 $('back').addEventListener('click',returnToBoard);
 $('pause').addEventListener('click',pause);
 $('rotate').addEventListener('click',()=>{orbital=0;orbitLeft=Math.PI*2});
 $('mapToggle').addEventListener('click',()=>toggleParkMap());
 $('mapClose').addEventListener('click',()=>toggleParkMap(false));
 $('sound').addEventListener('click',()=>{
  soundOn=!soundOn;$('sound').textContent=soundOn?'Son ON':'Son OFF';
  $('sound').setAttribute('aria-pressed',String(soundOn));
  if(soundOn)refreshSpeechVoices();
  else window.speechSynthesis?.cancel?.();
  beep(600,.09);
 });
 const stick=$('stick'),knob=$('knob');
 function updatePointer(e){
  const r=stick.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width*.31);
  const dz=-(e.clientY-r.top-r.height/2)/(r.height*.31);
  const length=Math.max(1,Math.hypot(dx,dz));
  joy.x=clamp(dx/length,-1,1);joy.z=clamp(dz/length,-1,1);
  knob.style.transform='translate('+joy.x*r.width*.25+'px,'+(-joy.z*r.height*.25)+'px)';
 }
 function release(e){
  if(e&&e.pointerId!==joyPointer)return;
  joyPointer=null;joy.x=0;joy.z=0;knob.style.transform='translate(0px,0px)';
 }
 stick.addEventListener('pointerdown',e=>{
  if(run.phase!=='running'||paused)return;e.preventDefault();joyPointer=e.pointerId;
  try{stick.setPointerCapture(e.pointerId)}catch{}
  updatePointer(e);
 });
 stick.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)updatePointer(e)});
 for(const name of ['pointerup','pointercancel'])stick.addEventListener(name,release);
 stick.addEventListener('lostpointercapture',()=>release());
 bindSecretButton($('sell'),stamp=>pressAction('red',stamp));
 bindSecretButton($('dodge'),stamp=>pressAction('yellow',stamp));
 window.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();
  if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d','z','q',' ','enter','r','escape'].includes(key))e.preventDefault();
  if(mapOpen){if(key==='escape'){e.preventDefault();toggleParkMap(false);}return;}
  const already=keys.has(key);keys.add(key);
  if(!already&&(key==='r'||key==='enter'))pressAction('red');
  if(!already&&key===' ')pressAction('yellow');
  if(!already&&key==='escape')pause();
 });
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 window.addEventListener('blur',()=>{resetSecretControls();keys.clear();release();window.speechSynthesis?.cancel?.();});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&run.phase==='running'&&!paused)pause();
 });
 window.addEventListener('message',e=>{
  if(!embedded||e.source!==window.parent||e.origin!==location.origin||!e.data)return;
  const m=e.data;
  if(m.type==='catalogne:init'&&typeof m.id==='string'){
   const newSession=m.id!==sessionId;
   sessionId=m.id;replayMode=!!m.replay;score=Number.isFinite(m.score)?m.score:score;
   const sold=Array.isArray(m.sold)?m.sold:[];
   if(newSession||run.phase==='ready'||pendingSale){
    resetSecretControls();
    run=newRun(sold);run.phase='ready';pendingSale=null;paused=false;lastInstruction=null;winPending=false;saleConversation=null;
    resetClientVisuals();showOverlay('Cinq clients. Garde ton calme.','Michel t’a confié son matériel. Explore le parc, retrouve cinq clients et échappe aux policiers. Deux points par vente.','Entrer dans le parc');
   }else if(sold.length>run.sold.length){run.sold=[...sold];resetClientVisuals();}
   $('start').disabled=!ready;renderHUD();
  }
  if(m.type==='catalogne:credited'&&m.id===sessionId){
   pendingSale=null;score=Number.isFinite(m.score)?m.score:score;
   if(Array.isArray(m.sold))run.sold=m.sold.filter(id=>CLIENTS.some(c=>c.id===id));
   resetClientVisuals();beep(790,.12);
   if(m.finished||run.sold.length===5){won();}else{
    if(run.phase==='won')run.phase='running';
    showToast('✓ +2 points · '+run.sold.length+'/5',1.05);
   }
   renderHUD();
  }
 });
}
function resize(){
 const width=canvas.clientWidth,height=canvas.clientHeight;
 if(!width||!height||!renderer)return;
 const aspect=width/height;
 const ratio=renderer.getPixelRatio();
 // Corrige aussi les écrans dont le ratio est 16/9 : la résolution doit suivre
 // la vraie taille CSS du canvas, et non rester à 300 × 150 pixels.
 if(Math.abs(camera.aspect-aspect)>.005||
    canvas.width!==Math.floor(width*ratio)||
    canvas.height!==Math.floor(height*ratio)){
  renderer.setSize(width,height,false);camera.aspect=aspect;camera.updateProjectionMatrix();
 }
}
function frame(ms){
 if(!renderer)return;
 requestAnimationFrame(frame);
 const elapsed=lastFrame?Math.min(.5,Math.max(0,(ms-lastFrame)/1000)):0;
 const dt=Math.min(.1,elapsed);lastFrame=ms;
 try{
  if(ready&&run.phase==='running'&&!paused&&!mapOpen){
   updateSecret(elapsed);
   // Fixed physics steps keep walking speed independent of a slow rendered frame.
   for(let remaining=elapsed;remaining>0&&run.phase==='running';remaining-=.05)advance(run,Math.min(.05,remaining),input());
   if(run.phase==='caught')caught();
   else{
    policeCry();syncInstruction();
    if(pendingSale&&ms/1000-pendingSince>2.6){
     pendingSale=null;
     // L'absence de réponse ne bloque jamais définitivement le bouton Vendre.
     if(embedded)publish('catalogne:ready');
     showToast('Vérification du score…',.9);
    }
   }
  }
  const t=ms/1000;
  updateParkEnvironment();
  if(mapOpen&&ms-lastMapDraw>180){lastMapDraw=ms;drawParkMap($('mapCanvas'),run,CLIENTS,rnd,parkLife?[...parkLife.mapDots(),...people.map(p=>({x:p.x,z:p.z}))]:[]);}
  updateSaleConversation(t);
  if(!$('toast').hidden){
   const remain=toastUntil-t;
   if(remain<=0)$('toast').hidden=true;
   else $('toast').style.opacity=String(Math.min(1,remain/.22));
  }
  if(ready){
   updateActors(dt,t);parkLife?.update(dt,run,run.phase==='running'&&!paused&&!mapOpen);
   if(orbitLeft>0){
    const step=Math.min(orbitLeft,Math.max(.012,dt)*2.4);
    orbital+=step;orbitLeft-=step;
    if(orbitLeft<.005){orbital=0;orbitLeft=0;}
   }
   const radius=13.3;
   const target=new T.Vector3(run.x,1.65,run.z+4.5);
   const desired=new T.Vector3(run.x+Math.sin(orbital)*radius,6.4,
    run.z-Math.cos(orbital)*radius);
   if(secretGesture){
    const angle=run.facing+.42,distance=secretGesture.kind==='joint'?3.5:4.6;
    target.set(run.x,secretGesture.kind==='joint'?1.15:.95,run.z);
    desired.set(run.x+Math.sin(angle)*distance,secretGesture.kind==='joint'?2.0:2.4,run.z+Math.cos(angle)*distance);
   }
   camera.position.lerp(desired,Math.min(1,dt*4.2+.01));
   camera.lookAt(target);
   if(run.phase==='running'&&!paused){
    renderHUD();
   }
  }
  sunlight.position.set(run.x-18,35,run.z+14);sunlight.target.position.set(run.x,0,run.z+12);sunlight.target.updateMatrixWorld();
  resize();if(!renderer.isSoftwareRenderer||ms-(renderer.lastFrame||0)>100){renderer.render(world,camera);renderer.lastFrame=ms;}
 }catch(err){console.error('Barcelone 3D:',err);if(!controlsLocked){controlsLocked=true;showToast('Erreur 3D : '+String(err.message||err).slice(0,75),1.2);}}
}
async function initialize(){
 if(!renderer)return;
 makePark();
 try{
  const loader=new GLTFLoader();
  const models=await Promise.all(MODEL_PATHS.map(path=>loader.loadAsync(path)));
  for(const m of models){if(!m.scene?.getObjectByName('Thigh_L'))throw Error('Squelette de personnage incomplet');actorTemplates.push(m);}
 }catch(err){console.warn('Modèles 3D indisponibles, personnages de secours activés',err);}
 createCharacters(world);secretVisual=createSecretGestures(hero);if(actorTemplates[0])parkLife=makeParkLife(actorTemplates[0],world);ready=true;
 $('start').disabled=embedded&&!sessionId;
 $('start').textContent='Entrer dans le parc';
 $('overlayText').textContent='Michel t’a confié son matériel. Cherche les cinq clients dans les allées et les zones boisées. Utilise la carte pour les repérer, puis ROUGE pour vendre.';
 renderHUD();
 if(embedded)window.parent.postMessage({type:'catalogne:ready'},location.origin);
}
bind();
if(renderer){requestAnimationFrame(frame);initialize().catch(err=>{console.error(err);$('overlayTitle').textContent='Échec du lancement';$('overlayText').textContent=String(err.message||err);});}
