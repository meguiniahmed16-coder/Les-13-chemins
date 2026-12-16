import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const html=readFileSync(new URL('./sarajevo-v31/index.html',import.meta.url),'utf8');
function section(start,stop){
 const a=html.indexOf(start),b=html.indexOf(stop,a+1);
 assert.ok(a>=0&&b>a,start);
 return html.slice(a,b);
}
function exercise(){
 const ctx={};
 vm.runInNewContext(`
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),state={place:'ville'};
 ${section('const configs={entrepot:', 'let coverMove=')}
 ${section('const smooth=(a,b,x)=>', 'function prepareLowerBody(')}
 ${section('function blocked(x,z,place)', 'function showMarker(')}
 ${section('function freePoint(x,z)', 'function requestCoverGesture(')}
 ${section('function coverPair(lead,mate)', 'function toggleCover(')}
 ${section('function postureAt(t)', 'function updateFeet(a,dt)')}
 ${section('function coverStep(actor,path,dt,', 'const VOICE_LINES=')}
 ${section('function moveActor(a,dx,dz,dt,speed)', 'function tick(now)')}
 const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
 let coverMove;
 function agent(x,z){
  const pos={x,z,clone(){return {...this}}};
  return {root:{position:pos,rotation:{}},kneelBlend:0,velocity:v(),heading:Math.PI};
 }
 function v(x=0,y=0,z=0){
  return {x,y,z,set(x,y,z){Object.assign(this,{x,y,z})},length(){return Math.hypot(this.x,this.y,this.z)}};
 }
 ${section('const GAIT={cruise:', 'function createGait(').split(';')[0]};
 globalThis.game={state,planCover,coverPair,freePoint,clearSegment,postureAt,agent,moveActor,approachCover,setJob:job=>coverMove=job};`,ctx);
 return ctx.game;
}
test('Le jeu publié correspond à la page contrôlée',()=>{
 const script=readFileSync(new URL('./publish-sarajevo-v31.mjs',import.meta.url),'utf8');
 assert.ok(script.includes("bytes:"+Buffer.byteLength(html)+",sha256:'"+createHash('sha256').update(html).digest('hex')+"'"));
 new vm.Script(section("(()=>{'use strict';\nconst T=window.Sarajevo3D",'</script></body>'));
});
test('Les deux places sont accessibles, séparées et du même côté du décor',()=>{
 const g=exercise();
 for(const [x,z] of [[4.8,4],[4.9,-6.2],[5.5,-3.3],[8.2,-14]]){
  const pair=g.coverPair({x,z},{x:x+.93,z});
  assert.ok(pair,'Aucun appui à '+x+', '+z);
  const [a,b]=pair.targets;
  assert.ok(g.freePoint(...a)&&g.freePoint(...b));
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>=.8);
  assert.ok(g.clearSegment([x,z],a));
  assert.ok(Math.abs((a[0]-b[0])*Math.sin(pair.yaw)+(a[1]-b[1])*Math.cos(pair.yaw))<.001);
 }
 assert.equal(g.coverPair({x:6,z:-23},{x:7,z:-24}).index,6);
 assert.equal(g.coverPair({x:6,z:-30},{x:7,z:-30}),null);
 g.state.place='entrepot';
 assert.equal(g.coverPair({x:-9,z:-5.9},{x:-9,z:-4.9}),null);
});
test('La pose reste continue et réversible, avec le pied avant posé avant le genou',()=>{
 const {postureAt}=exercise();
 const first=postureAt(0),last=postureAt(1);
 assert.equal(first.fold,0);assert.equal(last.fold,1);
 assert.equal(postureAt(.5).front,1);assert.equal(postureAt(.5).settle,0);
 let prev=first;
 for(let i=1;i<=240;i++){
  const p=postureAt(i/240);
  assert.ok(p.front===1||p.back===0,'Les deux pieds bougent en même temps');
  for(const key of Object.keys(p)){
   assert.ok(p[key]>=0&&p[key]<=1&&Math.abs(p[key]-prev[key])<.025,key);
   if(key!=='transfer')assert.ok(p[key]>=prev[key]);
  }
  prev=p;
 }
});

test('Les deux personnages terminent leur approche sans traverser le décor',()=>{
 const g=exercise();
 for(const dt of [1/60,1/30,.05]){
  for(const [x,z] of [[4.8,4],[4.9,-6.2],[5.5,-3.3],[8.2,-14]]){
   const duo=[g.agent(x,z),g.agent(x+.93,z)];
   const job=g.coverPair(...duo.map(a=>a.root.position));g.setJob(job);
   while(!job.arrived.every(Boolean)&&job.time<10){
    job.time+=dt;
    duo.forEach((a,i)=>{
     g.approachCover(a,i,dt);
     assert.ok(g.freePoint(a.root.position.x,a.root.position.z));
    });
   }
   assert.ok(job.time<10);
   duo.forEach((a,i)=>{
    const p=a.root.position,goal=job.targets[i];
    assert.ok(Math.hypot(p.x-goal[0],p.z-goal[1])<.061);
    a.kneelBlend=1;
    assert.equal(g.moveActor(a,1,0,dt,.72),false);
   });
  }
 }
});

function attention(){
 const ctx={};
 vm.runInNewContext(`
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),state={view:'back',selected:0};
 const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
 let coverMove=null;
 ${section('const smooth=(a,b,x)=>', 'function prepareLowerBody(')}
 ${section('const mix=(from,to,t)=>', 'function postureAt(t)')}
 ${section('const WATCH_A=', 'function animateDuo(')}
 const actors=[0,1].map(i=>({isAhmed:!i,root:{position:{x:i-.5,y:0,z:0}},pose:'idle',heading:0,kneelBlend:0}));
 globalThis.g={actors,state,advanceAttention};`,ctx);
 return ctx.g;
}
test('Les deux regards restent mobiles, décalés et orientés vers le partenaire pendant un échange',()=>{
 for(const dt of [1/60,1/30,.05]){
  const {actors,advanceAttention}=attention();
  const lo=[0,0],hi=[0,0],replies=[];
  let shared=0,previous=false;
  for(let t=0;t<23;t+=dt){
   const before=actors.map(a=>a.lookYaw||0);
   advanceAttention(dt,false);
   actors.forEach((a,i)=>{
    const yaw=a.lookYaw;
    assert.ok(Math.abs(yaw-before[i])<=3.651*dt);
    assert.ok(Math.abs(yaw)<=1.47&&a.heading===0);
    if(t<5){lo[i]=Math.min(lo[i],yaw);hi[i]=Math.max(hi[i],yaw);}
   });
   const now=actors.some(a=>a.attention.exchange);
   if(now&&!previous)replies.push(actors.findIndex(a=>a.attention.exchange));
   previous=now;
   if(actors[0].lookYaw>1.3&&actors[1].lookYaw< -1.3)shared+=dt;
  }
  assert.ok(lo.every(n=>n<-.30)&&hi.every(n=>n>.30));
  assert.deepEqual(replies,[0,1]);
  assert.ok(shared>.65&&shared<3);
 }
});
test('Les regards continuent à genoux et la vue subjective garde la main',()=>{
 const {actors,advanceAttention,state}=attention();
 for(const a of actors){a.pose='crouch';a.kneelBlend=1;}
 for(let i=0;i<195;i++)advanceAttention(1/30,false);
 assert.ok(actors.every(a=>a.attention.exchange&&Math.abs(a.lookYaw)>1.3));
 state.view='immersive';
 for(let i=0;i<45;i++)advanceAttention(1/30,false);
 assert.ok(Math.abs(actors[0].lookYaw)<.001);
 assert.ok(actors.every(a=>!a.attention.exchange));
 state.view='back';actors[1].root.position.x=5;
 for(let i=0;i<450;i++){
  advanceAttention(1/30,false);
  assert.ok(actors.every(a=>!a.attention.exchange));
 }
});

test('Le chargement suit les octets reçus et ignore les modèles déjà en mémoire',async()=>{
 const nodes={},node=id=>nodes[id]??={};
 node('sarajevo-sizes').textContent=JSON.stringify({Ahmed:4,Lionel:5,entrepot:6,ville:9});
 const ctx={$:node,cache:new Map([['Lionel',{}]])};
 vm.runInNewContext(`
   ${section('const modelSizes=', 'async function getBuffer(')}
   globalThis.test={beginLoading,receiveModel};
 `,ctx);
 const {beginLoading,receiveModel}=ctx.test,bar=node('sarajevo-track');
 beginLoading('entrepot');
 assert.equal(bar.max,10);assert.equal(bar.value,0);
 let parts=0,released=false;
 const response={ok:true,body:{getReader:()=>({
  async read(){
   if(parts===1)assert.equal(bar.value,2);
   return parts++<2?{value:new Uint8Array([0,1]),done:false}:{done:true};
  },
  releaseLock(){released=true;}
 })}};
 await receiveModel(response,'Ahmed');
 assert.equal(bar.value,4);assert.equal(released,true);
 await receiveModel({ok:true,arrayBuffer:async()=>new ArrayBuffer(6)},'entrepot');
 assert.equal(node('sarajevo-percent').textContent,'100 %');
 ctx.cache.set('Ahmed',{});
 beginLoading('ville');assert.equal(bar.max,9);assert.equal(bar.value,0);
 await assert.rejects(receiveModel({ok:true,arrayBuffer:async()=>new ArrayBuffer(5)},'ville'),/incomplet/);
 assert.equal(bar.value,0);
 ctx.cache.set('ville',{});beginLoading('ville');assert.equal(node('sarajevo-start-progress').hidden,true);
});

test('Le bouton à genoux arrête la course sans déplacer le duo vers un obstacle',()=>{
 const nodes={},$=id=>nodes[id]??={style:{},setAttribute(name,value){this[name]=value;}};
 const actors=[0,1].map(x=>({root:{position:{x,z:4}},velocity:{set(){}},walkSpeed:.72,turnVelocity:0,shelter:0}));
 const ctx={actors,$,state:{ready:true},keys:new Set(['up'])};
 vm.runInNewContext(`
 let openingAnim,transitioning,complete,energyEmpty,coverMove,followPath,followRefresh;
 ${section('function canMoveNow()', 'function freePoint(')}
 globalThis.test={toggleRun,toggleKneel,running};
 `,ctx);
 const {toggleRun,toggleKneel,running}=ctx.test;
 toggleRun();assert.ok(running());assert.equal($('sprintName').textContent,'Marcher');
 toggleKneel();assert.equal(ctx.keys.size,0);assert.equal(ctx.state.crouch,true);
 assert.ok(!running());assert.equal($('kneelName').textContent,'Debout');
 assert.ok(actors.every((a,i)=>a.walkSpeed===0&&a.root.position.x===i&&a.root.position.z===4));
 toggleKneel();assert.equal(ctx.state.crouch,false);assert.equal($('kneelName').textContent,'À genoux');
 toggleRun();toggleRun();assert.ok(!running());
});

test('La course maintient le pied en appui et laisse un temps de suspension',()=>{
 const ctx={};
 vm.runInNewContext(`
 const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 ${section('const smooth=(a,b,x)=>', 'function prepareLowerBody(')}
 ${section('function runningFoot(', 'function positionBoot(')}
 globalThis.foot=runningFoot;
 `,ctx);
 for(const length of [1.32,1.39]){
  let max=0,flight=0;
  for(let i=0;i<1000;i++){
   const p=i/1000,f=ctx.foot(p,length);
   if(p<=.38)assert.ok(Math.abs(f.z+p*length-.19*length)<1e-6&&f.y===0);
   if(f.y>.003&&ctx.foot((p+.5)%1,length).y>.003)flight++;
   max=Math.max(max,f.y);
  }
  assert.ok(flight>100&&flight<260);assert.ok(max>.12&&max<.20);
  assert.ok(Math.abs(ctx.foot(1,length).z-ctx.foot(0,length).z)<1e-6);
 }
});

test('Sur un écran mobile haute densité le rendu dépasse la taille CSS et reste plafonné',()=>{
 const ctx={};
 vm.runInNewContext(section('function renderDensity(', 'async function initActors('),ctx);
 assert.ok(ctx.renderDensity(360,672,3)>=2);
 assert.ok(ctx.renderDensity(720,1280,3)**2*720*1280<=1800001);
 assert.equal(ctx.renderDensity(1920,1080,1),1);
});

test('Le démarrage publié embarque les tailles contrôlées et une seule barre native',async()=>{
 const {withSarajevoStart}=await import('./sarajevo-start.mjs');
 const manifest=JSON.parse(readFileSync(new URL('./sarajevo-v31/manifest.json',import.meta.url),'utf8'));
 const ready=withSarajevoStart(html,manifest.assets);
 const sizes=JSON.parse(ready.match(/id="sarajevo-sizes">([^<]+)/)[1]);
 for(const [key,bytes] of Object.entries(sizes))assert.equal(manifest.assets[key+'.glb'].bytes,bytes);
 assert.equal(Object.keys(sizes).length,9);
 assert.equal(ready.match(/<progress id="sarajevo-track"/g).length,1);
 for(const id of ['sprint','kneel','gestureHint'])assert.equal(ready.split('id="'+id+'"').length,2);
});

test('Le repère du parcours dégage le dos et reste en place dans les autres vues',()=>{
 const ctx={state:{view:'back'},innerWidth:360,innerHeight:673};
 vm.runInNewContext(section('function markerPlacement(', 'function showMarker('),ctx);
 const actor={isAhmed:true,root:{position:{clone(){return {project:()=>({x:0,y:-.88})};}}},newHead:{getWorldPosition(){return {y:0,project:()=>({x:0,y:.19})}}}};
 ctx.v=()=>({});ctx.camera={};
 const q={x:.09,y:-.18},pos=ctx.markerPlacement(q,actor);
 assert.ok(pos.raised&&pos.y<246);
 ctx.state.view='wide';const actual=ctx.markerPlacement(q,actor);
 assert.ok(actual.y>375&&actual.x===pos.x);
});

test('Une destination choisie prime sur la proximité et le duo contourne les obstacles en courant',()=>{
 const g=exercise();
 for(const dt of [1/60,1/30,.05]){
  const duo=[g.agent(4.8,4),g.agent(5.8,4)];
  for(const [index,x,z] of [[0,5,-8],[4,10.5,-14],[6,4.4,-19.5],[7,10,-25],[1,11,-12],[5,3,-4],[2,11.8,.8],[3,8,2.4]]){
   const job=g.planCover(...duo.map(a=>a.root.position),{index,point:{x,z}});
   assert.equal(job?.index,index);assert.ok(job.fast);
   g.setJob(job);
   let speed=0;
   while(!job.arrived.every(Boolean)&&job.time<job.limit){
    job.time+=dt;
    duo.forEach((a,i)=>{
     g.approachCover(a,i,dt);
     speed=Math.max(speed,a.walkSpeed);
     assert.ok(g.freePoint(a.root.position.x,a.root.position.z),'Obstacle '+index);
    });
   }
   assert.ok(job.arrived.every(Boolean)&&job.time<job.limit,'Temps dépassé pour '+index);
   assert.ok(speed>1.3);
   duo.forEach((a,i)=>{
    const [x,z]=job.targets[i];
    assert.ok(Math.hypot(a.root.position.x-x,a.root.position.z-z)<.06);
   });
  }
 }
});

test('Les contacts de jeu donnent chacun des points et la chute ne peut être comptée deux fois',()=>{
 const ctx={},display={};
 vm.runInNewContext(`
  let hitCount=0,score=0,falls=0;
  const $=()=>display,addScore=n=>score+=n;
  let event={time:2,hits:0,next:3};
  function resolveEncounter(){event.done=true;falls++;}
  ${section('function registerContact(e,hit)','function arcadeEncounterShot()')}
  globalThis.g={contact:hit=>registerContact(event,hit),result:()=>[hitCount,score,falls].join(','),next(){event={time:2,hits:0,next:3}}};
 `,Object.assign(ctx,{display}));
 const g=ctx.g,body={zone:'body',x:.04},head={zone:'head',x:-.04};
 assert.equal(g.contact(null),false);assert.equal(g.result(),'0,0,0');
 g.contact(body);assert.equal(g.result(),'1,25,0');assert.match(display.textContent,/\+25/);
 g.contact(body);assert.equal(g.result(),'2,50,0');
 g.contact(body);assert.equal(g.result(),'3,75,1');
 assert.equal(g.contact(head),false);assert.equal(g.result(),'3,75,1');
 g.next();g.contact(head);assert.equal(g.result(),'4,150,2');assert.match(display.textContent,/\+75/);
 assert.equal(g.contact(body),false);
});

test('Le demi-tour dans la rue se termine dans le même axe en portrait et en paysage',()=>{
 const ctx=vm.createContext({window:{},self:{},console,TextDecoder,TextEncoder,URL,Blob,AbortController,performance});
 vm.runInContext(html.split('<script>')[1].split('</script>')[0],ctx);
 vm.runInContext(`
  const T=window.Sarajevo3D,v=(...args)=>new T.Vector3(...args);
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),controls={target:v()};
  ${section('const smooth=(a,b,x)=>', 'function prepareLowerBody(')}
  ${section('function streetPose(q,t)', 'function finishStreetCamera(')}
  const camera=new T.Camera(56,1,.035,350);
  globalThis.frameAt=(aspect,u)=>{
   camera.aspect=aspect;camera.updateProjectionMatrix();
   const mid=v(5.3,-.15,4),at=v(7.8,1.08,-5.2),dir=at.clone().sub(mid);
   dir.y=0;dir.normalize();
   const q={duration:2.35,mid,at,dir};
   streetPose(q,u*q.duration);
   return {angle:q.angle,center:at.project(camera),position:camera.position.clone()};
  };
 `,ctx);
 for(const aspect of [360/673,390/840,800/390,1440/900]){
  let prev=ctx.frameAt(aspect,0);
  assert.ok(prev.position.z<4);
  for(let i=1;i<=100;i++){
   const current=ctx.frameAt(aspect,i/100);
   assert.ok(current.angle>prev.angle);
   assert.ok(prev.position.distanceTo(current.position)<.22);
   prev=current;
  }
  assert.ok(prev.position.z>4&&Math.abs(prev.angle-Math.PI)<1e-8);
  assert.ok(Math.hypot(prev.center.x,prev.center.y)<1e-6&&prev.center.z<1);
 }
});

test('Le binôme se décale au coin de la voiture et libère la deuxième place',()=>{
 const g=exercise();
 for(const [x,z,index,tx,tz] of [[8.4,-17.3,1,11.18,-12.1],[5.08,-4.06,5,3,-4],[6.8,-29.6,1,11.18,-12.1],[8.3,-19.3,5,3,-4]]){
  for(const dt of [1/60,1/30,.05]){
   const duo=[g.agent(x,z),g.agent(x+.9,z)];
   const job=g.planCover(...duo.map(a=>a.root.position),{index,point:{x:tx,z:tz}});
   assert.ok(job);g.setJob(job);
   while(!job.arrived.every(Boolean)&&job.time<job.limit){
    job.time+=dt;
    duo.forEach((a,i)=>g.approachCover(a,i,dt));
    const [p,q]=duo.map(a=>a.root.position);
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.48,'Chevauchement pendant la course');
   }
   assert.ok(job.time<job.limit&&job.arrived.every(Boolean));
  }
 }
});
