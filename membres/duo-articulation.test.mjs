import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareMouthTrack,sampleMouth} from './duo-articulation.js';

test('the recorded invitation closes the lips twice and returns to rest on its own audio clock',async()=>{
 const blob=new Blob([await readFile(new URL('../assets-source/duo-accueil/voix/invitation.mp3',import.meta.url))]);
 const track=await prepareMouthTrack(blob,'Prends place.');
 assert.ok(track.cues);
 const at=seconds=>sampleMouth(track,{seconds,energy:.1,fraction:0});
 for(const t of [.10,.27]){assert.equal(at(t).jaw,0);assert.ok(at(t).seal>.5);}
 assert.ok(at(.18).jaw>.1);
 assert.equal(at(.95).jaw,0);
 assert.equal(sampleMouth(track,null),null);
});

test('a different take of the same words follows its own audio duration and silence',async()=>{
 const track=await prepareMouthTrack(new Blob(['different recording']),'Prends place.');
 assert.ok(track.score);
 assert.equal(sampleMouth(track,{fraction:.45,energy:0}).jaw,0);
});

test('French vowels, lip-to-teeth contact and the tongue follow the recorded opening line',async()=>{
 const audio=new URL('../assets-source/duo-accueil/voix/question-initiale.mp3',import.meta.url);
 const track=await prepareMouthTrack(new Blob([await readFile(audio)]),'');
 const at=seconds=>sampleMouth(track,{seconds,energy:.1,fraction:0});
 assert.ok(at(.413).round>.6,'Lips round for « une »');
 assert.ok(at(1.963).contact>.7,'The lower lip meets the upper incisors for V');
 assert.ok(at(2.12).spread>.65&&at(2.12).round<.1,'The lips spread for I');
 assert.ok(at(2.995).tongue>.25,'The tongue moves independently near the end of the line');
 assert.equal(at(3.4).jaw,0);
});
