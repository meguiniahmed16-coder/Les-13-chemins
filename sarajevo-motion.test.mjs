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
 ${section('function coverStep(actor,path,dt)', 'const VOICE_LINES=')}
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
 globalThis.game={state,coverPair,freePoint,clearSegment,postureAt,agent,moveActor,approachCover,setJob:job=>coverMove=job};`,ctx);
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
 assert.equal(g.coverPair({x:6,z:-23},{x:7,z:-24}),null);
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
