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
