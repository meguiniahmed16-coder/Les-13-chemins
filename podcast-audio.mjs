const B1=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];
const B2=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];
const hz=[44100,48000,32000];

function mp3Frame(b,i){
 if(i<0||i+4>b.length||b[i]!==255||(b[i+1]&0xe0)!==0xe0||(b[i+1]&6)!==2)return null;
 const version=(b[i+1]>>3)&3, rate=(b[i+2]>>2)&3;
 if(version===1||rate===3)return null;
 const kb=(version===3?B1:B2)[b[i+2]>>4];if(!kb)return null;
 const sample=hz[rate]/(version===3?1:version===2?2:4), frames=version===3?1152:576;
 const length=Math.floor((version===3?144000:72000)*kb/sample)+((b[i+2]>>1)&1);
 return (length>=24&&i+length<=b.length)?{length,sample,frames}:null;
}

function readMP3(b){
 let p=0;
 if(b.toString('latin1',0,3)==='ID3'){
  if(b.length<10||b[6]>127||b[7]>127||b[8]>127||b[9]>127)return null;
  p=10+((b[6]<<21)|(b[7]<<14)|(b[8]<<7)|b[9]);
  if(b[3]===4&&(b[5]&16)!==0)p+=10;
 }
 let duration=0,n=0;
 for(;p<b.length;){
  const frame=mp3Frame(b,p);
  if(!frame)break;
  n++;duration+=frame.frames/frame.sample;p+=frame.length;
 }
 if(n<3)return null;
 const tail=b.length-p;
 if(tail>0&&!(tail===128&&b.toString('latin1',p,p+3)==='TAG')&&!(tail<=2048&&b.subarray(p).every(x=>x===0)))return null;
 return Number.isFinite(duration)&&duration>0?duration:null;
}

function boxes(b,start,end){
 const found=[];
 for(let p=start;p<end;){
  if(found.length>15000||p+8>end)return null;
  const type=b.toString('latin1',p+4,p+8);
  let length=b.readUInt32BE(p), h=8;
  if(length===0)length=end-p;
  else if(length===1){
   if(p+16>end)return null;
   const look=b.readBigUInt64BE(p+8);if(look>BigInt(end-p))return null;
   length=Number(look);h=16;
  }
  if(length<h||p+length>end)return null;
  found.push({type,start:p+h,end:p+length});p+=length;
 }
 return found;
}

function readM4A(b){
 const root=boxes(b,0,b.length);
 if(!root?.some(a=>a.type==='ftyp'&&a.end-a.start>=8)||!root.some(a=>a.type==='mdat'&&a.end-a.start>64))return null;
 const moov=root.find(a=>a.type==='moov');if(!moov)return null;
 const movie=boxes(b,moov.start,moov.end), head=movie?.find(a=>a.type==='mvhd');
 if(!head||head.end-head.start<24)return null;
 let audio=0;
 for(const track of movie.filter(a=>a.type==='trak')){
  const entries=boxes(b,track.start,track.end);
  const mdia=entries?.find(a=>a.type==='mdia');
  const media=mdia&&boxes(b,mdia.start,mdia.end);
  const kind=media?.find(a=>a.type==='hdlr');if(!kind||kind.start+12>kind.end)return null;
  const handler=b.toString('latin1',kind.start+8,kind.start+12);
  if(handler==='vide')return null;if(handler==='soun')audio++;
 }
 if(!audio)return null;
 const version=b[head.start], s=head.start;
 let timescale=0,ticks=0;
 if(version===0){timescale=b.readUInt32BE(s+12);ticks=b.readUInt32BE(s+16);}
 else if(version===1&&head.end-s>=32){timescale=b.readUInt32BE(s+20);ticks=Number(b.readBigUInt64BE(s+24));}
 const seconds=ticks/timescale;
 return Number.isFinite(seconds)&&seconds>0?seconds:null;
}

export const formats={mp3:'audio/mpeg',m4a:'audio/mp4'};
export function inspectAudio(bytes,ext){
 const b=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes);
 const seconds=ext==='mp3'?readMP3(b):ext==='m4a'?readM4A(b):null;
 if(!seconds||seconds>4*3600)return null;
 return {seconds:Math.round(seconds*100)/100,mime:formats[ext]};
}
