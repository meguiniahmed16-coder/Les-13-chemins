import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCaptionCues,cinemaCaptionAssets} from './captions-build.mjs';
test('parses timed film captions and notes, including an overlapping on-screen title',()=>{
 const sample='WEBVTT\n\nNOTE\nTranslation\n\n00:00:00.500 --> 00:00:02.000\nHello\n\n00:00:01.000 --> 00:00:02.700 line:16%\n[Sign]\n';
 assert.deepEqual(parseCaptionCues(sample),[{start:.5,end:2,words:'Hello'},{start:1,end:2.7,words:'[Sign]'}]);
 assert.throws(()=>parseCaptionCues(sample.replace('02.000','00.100')),/Invalid subtitle/);
});
test('keeps captions on the original cinematic pages only',()=>{
 assert.match(cinemaCaptionAssets('sarajevo-v31/index.html'),/cinema-captions\.js/);
 assert.equal(cinemaCaptionAssets('jeu-frontiere.html'),'');
 assert.equal(cinemaCaptionAssets('membres/intro-prive.html'),'');
 assert.equal(cinemaCaptionAssets('jeu.html'),'');
});
