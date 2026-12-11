const maxBytes=2500000;
const headerLimit=32768;
const id=(b,i)=>String.fromCharCode(...b.subarray(i,i+4));
const join=(left,right)=>{if(!left.length)return right;if(!right.length)return left;
 const bytes=new Uint8Array(left.length+right.length);bytes.set(left);bytes.set(right,left.length);return bytes;};
// null = need more header, false = let the native audio player decode it.
export function pcmHeader(bytes){
 if(bytes.length<12)return null;
 if(id(bytes,0)!=='RIFF'||id(bytes,8)!=='WAVE')return false;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let rate=0;
 for(let p=12;p+8<=bytes.length;){
  const block=id(bytes,p),n=view.getUint32(p+4,true),data=p+8;
  if(block==='data')return rate?{offset:data,rate,limit:n>=0x7fffffff?Infinity:n}:false;
  if(n>headerLimit||data+n>headerLimit)return false;
  if(data+n>bytes.length)return null;
  if(block==='fmt '){
   if(n<16||view.getUint16(data,true)!==1||view.getUint16(data+2,true)!==1||
      view.getUint16(data+12,true)!==2||view.getUint16(data+14,true)!==16)return false;
   rate=view.getUint32(data+4,true);
   if(rate<8000||rate>48000)return false;
  }
  p=data+n+(n%2);
 }
 return null;
}
export async function playWavStream(response,context,signal){
 if(!response.body||context?.state!=='running')return response.blob();
 const reader=response.body.getReader();
 let total=0,header=null,queued=new Uint8Array(0),remaining=Infinity,at=0,last=null,native=false;
 const fallback=[];
 const nodes=new Set();
 let failPlayback;
 let cancelled=false;
 const abort=()=>{
  cancelled=true;
  for(const node of nodes)try{node.stop();}catch{}
  reader.cancel().catch(()=>{});
  failPlayback?.(new DOMException('Appel interrompu','AbortError'));
 };
 const schedule=()=>{
  const length=queued.length>>1;
  if(!length)return;
  const buffer=context.createBuffer(1,length,header.rate);
  const channel=buffer.getChannelData(0),samples=new DataView(queued.buffer,queued.byteOffset,length*2);
  for(let i=0;i<length;i++)channel[i]=samples.getInt16(i*2,true)/32768;
  queued=queued.subarray(length*2);
  const node=context.createBufferSource();
  node.buffer=buffer;node.connect(context.destination);
  if(!at||at<context.currentTime+.015)at=context.currentTime+.045;
  node.start(at);at+=buffer.duration;nodes.add(node);
  last=new Promise(resolve=>{node.onended=()=>{nodes.delete(node);node.disconnect();resolve();};});
 };
 signal.addEventListener('abort',abort,{once:true});
 try {
  if(signal.aborted)throw new DOMException('Appel interrompu','AbortError');
  while(true){
   const {done,value}=await reader.read();
   if(cancelled)throw new DOMException('Appel interrompu','AbortError');
   if(done)break;
   total+=value.byteLength;
   if(total>maxBytes)throw Error('audio size');
   if(native){fallback.push(value);continue;}
   if(!header){
    queued=join(queued,value);
    const parsed=pcmHeader(queued);
    if(parsed===false||!parsed&&queued.length>headerLimit){native=true;fallback.push(queued);queued=new Uint8Array(0);continue;}
    if(!parsed)continue;
    header=parsed;remaining=header.limit;
    queued=queued.subarray(header.offset,header.offset+remaining);remaining-=queued.length;
   } else if(remaining>0){
    const audio=value.subarray(0,remaining);remaining-=audio.length;queued=join(queued,audio);
   }
   if(queued.length>=Math.round(header.rate*.22)*2)schedule();
  }
  if(native||!header)return new Blob(native?fallback:[queued],{type:'audio/wav'});
  schedule();
  if(!last)throw Error('audio empty');
  await Promise.race([last,new Promise((_,reject)=>{failPlayback=reject;})]);
  return null;
 } catch(error){
  if(!cancelled)abort();
  throw error;
 } finally {
  signal.removeEventListener('abort',abort);
  try{reader.releaseLock();}catch{}
 }
}
