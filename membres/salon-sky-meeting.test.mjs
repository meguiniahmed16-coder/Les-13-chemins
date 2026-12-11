import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {salonDirectory} from '../salon-directory.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');

test('only the three explicitly documented characters get a sky meeting',()=>{
 const ids=[1,18,85,113,178,229,258,260,287,381];
 const entries=Object.fromEntries(ids.map(id=>[id,{name:'Personnage '+id,
  role:'Un personnage',story:['Une histoire'],chapters:[1]}]));
 const roster=salonDirectory(entries);
 assert.deepEqual(roster.filter(p=>p.meeting==='sky').map(p=>Number(p.id)),[1,229,381]);
 assert.equal(roster.find(p=>p.id==='18').meeting,undefined);
 assert.equal(roster.find(p=>p.id==='178').meeting,undefined);
});

test('inviting a sky guest puts both actors at positive altitude without the seating path',()=>{
 const source=read('./v27/scene.js');
 const methods=source.slice(source.indexOf(' meet(marianne=false,{sky=false}={})'),source.indexOf(' camera(mode,speaker,inset=0)'));
 const log=[];
 const node=()=>({hidden:false,textContent:''});
 const dom={altitude:node(),return:node(),notice:node(),actors:node()};
 const actor=()=>({root:{rotation:{},position:{set(x,y,z){Object.assign(this,{x,y,z});}},visible:true}});
 const a=actor(),b=actor(); const air={mode:'off'};
 const context={
  where:'salon',skyGuest:false,visiting:false,visitsMarianne:false,sitting:false,encounter:{active:false},air,
  talkOpen:false,chosen:null,companionSeat:null,conversation:null,rising:false,goal:null,visitor:b,
  player:()=>a,partner:()=>b,presence:()=>{},releaseSeatRoute:()=>{},getUp:()=>log.push('get-up'),
  pathX:()=>0,animateBody:()=>{},$:id=>dom[id],hint:()=>{},refreshFlight:()=>{},
  setLocation(out){context.where=out?'jardin':'salon';},
  toggleAngel(){air.mode='ready';log.push('wings');},beat(){air.mode='flying';log.push('fly');},
  airPose(character,_dt,alt){character.root.position.y=alt;},
  updateCam:()=>{},unwear:()=>{},actorHome:()=>{},
  returnHome(){assert.equal(context.skyGuest,false);context.where='salon';air.mode='off';},
  resetView:()=>{},
 };
 const meeting=runInNewContext('({'+methods+'})',context);
 assert.equal(meeting.meet(false,{sky:true}),true);
 assert.equal(context.where,'jardin');
 assert.equal(context.skyGuest,true);
 assert.equal(air.mode,'flying');
 assert.equal(a.root.position.y,5.2);
 assert.equal(b.root.position.y,5.2);
 assert.equal(dom.return.hidden,true);
 assert.deepEqual(log,['wings','fly']);
 meeting.clearMeeting();
 assert.equal(context.skyGuest,false);
 assert.equal(context.where,'salon');
 assert.equal(context.visiting,false);
});

test('phone entry and voice-session target reject sky guests; normal invitations keep phone',()=>{
 const chat=read('./salon-chat.js'),navigation=read('./salon-maison-ui.js');
 assert.match(chat,/character:\(\)=>person&&!requiresSkyMeeting\(person\)/);
 assert.match(chat,/phoneToggle\.onclick=\(\)=>\{\s*if\(requiresSkyMeeting\(person\)\)return/);
 assert.match(chat,/if\(sky\)\{phoneReady=false;phoneToggle\.hidden=true;\}\s*else if\(publicCall\)\{phoneReady=true;phoneToggle\.hidden=false;/);
 assert.match(navigation,/function call\(\)\{\s*if\(skyCompanion\)return/);
});
