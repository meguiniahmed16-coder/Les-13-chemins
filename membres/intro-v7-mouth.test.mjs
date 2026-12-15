import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {refinedMouthShape,refinedSpeechPose,visibleMouthSeam} from './intro-v7-mouth.js';
import {prepareMouthTrack,sampleMouth} from './duo-articulation.js';

const audio=process.env.MOUTH_AUDIO_DIR||new URL('../assets-source/duo-accueil/voix/',import.meta.url);
const clip=async(name)=>new Blob([await readFile(new URL(name,new URL(audio,'file:///')))]);
const shape=(id,x,d)=>refinedMouthShape(id,{dx:x,dy:visibleMouthSeam(id,x)+d,mouth:1});

test('V7 lips converge onto each actor’s measured slit, above and below',()=>{
 assert.ok(visibleMouthSeam('m',0)<visibleMouthSeam('f',0)-.002);
 for(const id of ['m','f']){
  for(const x of [-.008,0,.006]){
   const upper=shape(id,x,.003),lower=shape(id,x,-.003);
   assert.ok(upper.seal[1]<0&&upper.seal[1]>-.003);
   assert.ok(lower.seal[1]>0&&lower.seal[1]<.003);
   assert.ok(shape(id,x,0).seal[1]===0);
   assert.ok(lower.contact[1]>.001&&upper.contact[1]<=0);
  }
  assert.ok(Math.abs(shape(id,0,-.003).seal[1])>Math.abs(shape(id,.016,-.003).seal[1]));
  assert.ok(shape(id,0,.02).seal.every(x=>x===0));
 }
});

test('Rounded and spread vowels have distinct geometry without reaching the cheeks',()=>{
 for(const id of ['m','f']){
  const corner=shape(id,.011,.002);
  assert.ok(corner.round[0]<0&&corner.round[1]>0&&corner.round[2]>.001);
  assert.ok(corner.spread[0]>0&&corner.spread[1]<0);
  assert.ok(shape(id,.03,0).round.every(x=>x===0));
 }
});

test('R4 moves through measured closure, opening, rounding and contact, then settles quietly',async()=>{
 const track=await prepareMouthTrack(await clip('invitation.mp3'),'Prends place.');
 assert.ok(track.cues);
 const at=(t,id='m')=>refinedSpeechPose(0,0,0,sampleMouth(track,{seconds:t,energy:.1}),id);
 for(const time of [.10,.27]){
  assert.ok(at(time).seal>.9);
  assert.equal(at(time).jaw,0);
  assert.ok(at(time).jawAngle<-.029);
 }
 assert.ok(at(.18).jawAngle>.025);
 assert.equal(at(.95).jaw,0);
 assert.equal(at(.95).seal,.50);
 const real=await prepareMouthTrack(await clip('question-initiale.mp3'),'Qu’est-ce qu’une rencontre ? Qu’est-ce que véritablement l’autre ?');
 const closeAt=(t)=>refinedSpeechPose(0,0,0,sampleMouth(real,{seconds:t,energy:.1}),'m');
 assert.ok(closeAt(.413).round>.60);
 assert.ok(closeAt(1.963).contact>.70);
 assert.ok(closeAt(2.12).spread>.65);
});
