import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pcmHeader,playWavStream} from './wav-stream.mjs';
function wav(n=16000){
 const b=new Uint8Array(44+n),v=new DataView(b.buffer),str=(p,s)=>b.set(new TextEncoder().encode(s),p);
 str(0,'RIFF');v.setUint32(4,0xffffffff,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);
 v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,0xffffffff,true);
 return b;
}
test('PCM Cartesia : tolère un en-tête fractionné et une taille de flux inconnue',()=>{
 const b=wav();
 assert.equal(pcmHeader(b.subarray(0,39)),null);
 assert.deepEqual(pcmHeader(b),{offset:44,rate:24000,limit:Infinity});
 b[22]=2;
 assert.equal(pcmHeader(b),false);
});
function driver(){
 const nodes=[];
 return {nodes,context:{state:'running',currentTime:1,
  createBuffer(_,n,rate){return {duration:n/rate,getChannelData:()=>new Float32Array(n)};},
  createBufferSource(){const node={connect(){},disconnect(){},start(at){this.at=at;nodes.push(this);},stop(){this.stopped=true;this.onended?.();}};return node;}
 }};
}
test('démarre avant la fin de la réception puis attend réellement le dernier son',async()=>{
 const b=wav(),{nodes,context}=driver();let feed,done=false;
 const response=new Response(new ReadableStream({start(c){feed=c;}}));
 const task=playWavStream(response,context,new AbortController().signal).then(()=>{done=true;});
 feed.enqueue(b.subarray(0,25));feed.enqueue(b.subarray(25,11805));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes.length,1);assert(!done);
 feed.enqueue(b.subarray(11805));feed.close();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(nodes.length,2);assert(!done);assert(nodes[1].at>nodes[0].at);
 nodes[0].onended();nodes[1].onended();await task;assert(done);
});
test('raccrocher interrompt le son et annule le flux',async()=>{
 const b=wav(),{nodes,context}=driver(),controller=new AbortController();let cancelled=false;
 const response=new Response(new ReadableStream({start(c){c.enqueue(b);},cancel(){cancelled=true;}}));
 const job=playWavStream(response,context,controller.signal);
 await new Promise(resolve=>setImmediate(resolve));
 assert(nodes.length);controller.abort();await assert.rejects(job,{name:'AbortError'});
 assert(cancelled&&nodes.every(n=>n.stopped));
});
test('audio natif disponible si le contexte n’est pas activé',async()=>{
 const b=wav();
 const r=await playWavStream(new Response(b),{state:'suspended'},new AbortController().signal);
 assert.equal(r.size,b.length);
});
