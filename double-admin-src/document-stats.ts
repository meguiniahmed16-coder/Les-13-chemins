// Counts are computed from local bytes; neither the document nor its text leaves this module.
// Word's stored page count is metadata, not a new pagination. See ECMA-376 Part 1 §22.2.2.19.
export type DocumentStats = {
  words: number | null;
  pages: number | null;
  charactersWithSpaces: number | null;
  pageSource: 'word-properties' | 'pdf' | null;
};
const unavailable=():DocumentStats=>({words:null,pages:null,charactersWithSpaces:null,pageSource:null});
const MB=1024*1024;
const MAX_ARCHIVE=64*MB, MAX_DIRECTORY=4*MB, MAX_WORD_XML=16*MB, MAX_PROPS=128*1024, MAX_TEXT=4*MB;
const WORD=new Set(['http://schemas.openxmlformats.org/wordprocessingml/2006/main','http://purl.oclc.org/ooxml/wordprocessingml/main']);
const PROPS=new Set(['http://schemas.openxmlformats.org/officeDocument/2006/extended-properties','http://purl.oclc.org/ooxml/officeDocument/extendedProperties']);
const COMPAT='http://schemas.openxmlformats.org/markup-compatibility/2006';
const bodyPath='word/document.xml', propertiesPath='docProps/app.xml';
const ignoredWordElements=new Set(['del','moveFrom','delText','instrText']);
const zipNameDecoder=new TextDecoder('utf-8',{fatal:true});
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  let state=i;for(let j=0;j<8;j++)state=(state>>>1)^((state&1)?0xedb88320:0);return state>>>0;
});
function crc32(data:Uint8Array){
  let crc=-1;for(let i=0;i<data.length;i++)crc=(crc>>>8)^crcTable[(crc^data[i])&255];return (crc^-1)>>>0;
}
const bytes=async(blob:Blob,start:number,end:number)=>new Uint8Array(await blob.slice(start,end).arrayBuffer());
const view=(data:Uint8Array)=>new DataView(data.buffer,data.byteOffset,data.byteLength);
const u16=(v:DataView,n:number)=>v.getUint16(n,true);
const u32=(v:DataView,n:number)=>v.getUint32(n,true);
const startsWith=(data:Uint8Array,part:number[])=>part.every((n,i)=>data[i]===n);
function decodeText(data:Uint8Array){
  if(startsWith(data,[0xff,0xfe]))return new TextDecoder('utf-16le',{fatal:true}).decode(data);
  if(startsWith(data,[0xfe,0xff]))return new TextDecoder('utf-16be',{fatal:true}).decode(data);
  return new TextDecoder('utf-8',{fatal:true}).decode(data);
}

type Entry={name:string;flags:number;method:number;checksum:number;compressed:number;expanded:number;offset:number};
async function zipDirectory(blob:Blob){
  if(blob.size<22||blob.size>MAX_ARCHIVE)return null;
  const tailStart=Math.max(0,blob.size-65557);
  const tail=view(await bytes(blob,tailStart,blob.size));
  let end=-1;
  for(let i=tail.byteLength-22;i>=0;i--){
    if(u32(tail,i)===0x06054b50&&i+22+u16(tail,i+20)===tail.byteLength){end=i;break;}
  }
  if(end===-1||u16(tail,end+4)!==0||u16(tail,end+6)!==0)return null;
  const n=u16(tail,end+10), length=u32(tail,end+12), offset=u32(tail,end+16);
  if(n!==u16(tail,end+8)||n===0||n>25000||length>MAX_DIRECTORY||offset+length>tailStart+end)return null;
  const data=await bytes(blob,offset,offset+length),dir=view(data),entries=new Map<string,Entry>();
  let pos=0;
  for(let i=0;i<n;i++){
    if(pos+46>length||u32(dir,pos)!==0x02014b50)return null;
    const nameSize=u16(dir,pos+28),next=pos+46+nameSize+u16(dir,pos+30)+u16(dir,pos+32);
    if(next>length||!nameSize)return null;
    // The two relevant filenames are pure ASCII; recovering other members is out of scope.
    if(nameSize===bodyPath.length||nameSize===propertiesPath.length){
      let name='';try{name=zipNameDecoder.decode(data.subarray(pos+46,pos+46+nameSize));}catch{/* Filename not relevant. */}
      if(name===bodyPath||name===propertiesPath){
        if(entries.has(name)||u16(dir,pos+34)!==0)return null;
        entries.set(name,{name,flags:u16(dir,pos+8),method:u16(dir,pos+10),checksum:u32(dir,pos+16),compressed:u32(dir,pos+20),expanded:u32(dir,pos+24),offset:u32(dir,pos+42)});
      }
    }
    pos=next;
  }
  return {entries,offset};
}
async function zipMember(blob:Blob,entry:Entry,centralOffset:number,limit:number){
  const {offset,compressed,expanded,flags,method,checksum,name}=entry;
  // No encrypted, multi-volume or Zip64 parts, external requests or unbounded inflate.
  if((flags&0x2041)!==0||![0,8].includes(method)||compressed>limit||expanded>limit||offset+30>centralOffset)return null;
  const local=view(await bytes(blob,offset,offset+30));
  if(u32(local,0)!==0x04034b50||u16(local,8)!==method||u16(local,6)!==flags)return null;
  const nameLength=u16(local,26),start=offset+30+nameLength+u16(local,28),end=start+compressed;
  if(nameLength!==name.length||end>centralOffset)return null;
  if(zipNameDecoder.decode(await bytes(blob,offset+30,offset+30+nameLength))!==name)return null;
  let result:Uint8Array;
  if(method===0){
    if(compressed!==expanded)return null;
    result=await bytes(blob,start,end);
  }else{
    // WHATWG Compression Standard: ZIP method 8 uses the raw DEFLATE stream.
    if(typeof DecompressionStream==='undefined')return null;
    const reader=blob.slice(start,end).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    result=new Uint8Array(expanded);let written=0;
    try{
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        if(value.length>expanded-written){await reader.cancel();return null;}
        result.set(value,written);written+=value.length;
      }
    }finally{reader.releaseLock();}
    if(written!==expanded)return null;
  }
  return crc32(result)===checksum?result:null;
}

function xmlRoot(data:Uint8Array){
  if(typeof DOMParser==='undefined')return null;
  const source=decodeText(data);
  if(/<!\s*(?:DOCTYPE|ENTITY)\b|<\?xml-stylesheet\b/i.test(source))return null;
  const root=new DOMParser().parseFromString(source,'application/xml').documentElement;
  return root&&root.localName!=='parsererror'&&!root.getElementsByTagNameNS('*','parsererror').length?root:null;
}
function wordBody(root:Element){
  if(root.localName!=='document'||!WORD.has(root.namespaceURI||''))return null;
  const body=Array.from(root.children).find(e=>e.localName==='body'&&WORD.has(e.namespaceURI||''));
  if(!body)return null;
  const pieces:string[]=[];
  // Visit runs in document order; a format change in the middle of a word is not a space.
  const stack:{element:Element;close?:boolean}[]=[{element:body}];
  let total=0;
  while(stack.length){
    const {element,close}=stack.pop()!;
    const elementName=element.localName,namespace=element.namespaceURI||'';
    const word=WORD.has(namespace);
    if(close){pieces.push('\n');continue;}
    if(word&&ignoredWordElements.has(elementName))continue;
    if(word&&elementName==='t'){
      const portion=element.textContent||'';
      total+=portion.length;if(total>MAX_TEXT)return null;
      pieces.push(portion);continue;
    }
    if(word&&['tab','ptab','br','cr','noBreakHyphen'].includes(elementName)){
      pieces.push(elementName==='noBreakHyphen'?'\u2011':elementName==='tab'||elementName==='ptab'?'\t':'\n');
      continue;
    }
    if(word&&elementName==='p')stack.push({element,close:true});
    if(namespace===COMPAT&&elementName==='AlternateContent'){
      const candidate=Array.from(element.children).find(e=>e.namespaceURI===COMPAT&&e.localName==='Choice')||
                      Array.from(element.children).find(e=>e.namespaceURI===COMPAT&&e.localName==='Fallback');
      if(candidate)stack.push({element:candidate});continue;
    }
    if(stack.length>250000||pieces.length>1000000)return null;
    for(let i=element.children.length-1;i>=0;i--)stack.push({element:element.children[i]});
  }
  return pieces.join('');
}
function wordPages(root:Element){
  const ns=root.namespaceURI||'';
  if(root.localName!=='Properties'||!PROPS.has(ns))return null;
  const p=Array.from(root.children).find(e=>e.namespaceURI===ns&&e.localName==='Pages')?.textContent?.trim()||'';
  return /^\d{1,6}$/.test(p)&&Number(p)>0?Number(p):null;
}
function countText(text:string){
  const cleaned=text.normalize('NFC').replace(/\t/g,' ').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u200b\u2060\uFEFF]/gu,'');
  const brackets=/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  let words=0,charactersWithSpaces=0;
  // Lines provide word boundaries, but paragraph/control markers aren't counted as signs.
  const wordSegmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('fr',{granularity:'word'}):null;
  const graphemes=wordSegmenter?new Intl.Segmenter('fr',{granularity:'grapheme'}):null;
  for(const line of cleaned.split(/[\n\r\u0085\u2028\u2029]/u)){
    if(!line)continue;
    // Older engines may segment very long strings slowly. Break only at existing spaces.
    const fragments=line.length<16000?[line]:line.match(/\S+|\s+/gu)||[];
    for(const segment of fragments){
      if(graphemes&&segment.length<16000){for(const _ of graphemes.segment(segment))charactersWithSpaces++;}
      else {for(const _ of segment)charactersWithSpaces++;}
      if(wordSegmenter&&segment.length<16000){for(const w of wordSegmenter.segment(segment))if(w.isWordLike)words++;}
      else{for(const _ of segment.matchAll(brackets))words++;}
    }
  }
  return {words,charactersWithSpaces};
}

async function pdfStats(blob:Blob):Promise<DocumentStats>{
  if(blob.size<8||blob.size>100*MB)return unavailable();
  const url='/admin-document-pdf.mjs';
  const pdf=await import(url);
  pdf.GlobalWorkerOptions.workerSrc='/admin-document-pdf-worker.mjs';
  const task=pdf.getDocument({
    data:await bytes(blob,0,blob.size),isEvalSupported:false,useWasm:false,useWorkerFetch:false,stopAtErrors:true,
  });
  const result=unavailable();
  const timer=setTimeout(()=>{void task.destroy().catch(()=>{});},45000);
  try{
    const doc=await task.promise;
    result.pages=doc.numPages;
    result.pageSource='pdf';
    if(doc.numPages>1200)return result;
    let words=0,charactersWithSpaces=0,hasText=false;
    for(let i=1;i<=doc.numPages;i++){
      const page=await doc.getPage(i);
      const content=await page.getTextContent();
      const text=content.items.map((item:{str?:string;hasEOL?:boolean})=>(item.str||'')+(item.hasEOL?'\n':'')).join('');
      if(text.trim()){
        hasText=true;
        const counts=countText(text);
        words+=counts.words;charactersWithSpaces+=counts.charactersWithSpaces;
      }
      page.cleanup();
    }
    if(hasText){result.words=words;result.charactersWithSpaces=charactersWithSpaces;}
  }catch{/* Encrypted and damaged files or timeouts aren't given inferred totals. */}
  finally{clearTimeout(timer);await task.destroy().catch(()=>{});}
  return result;
}

export async function analyseDocument(blob:Blob,filename:string):Promise<DocumentStats>{
  try{
    if(/\.txt$/i.test(filename)&&blob.size<=MAX_TEXT){
      return {...unavailable(),...countText(decodeText(await bytes(blob,0,blob.size)))};
    }
    if(/\.pdf$/i.test(filename))return await pdfStats(blob);
    if(!/\.docx$/i.test(filename))return unavailable();
    const zip=await zipDirectory(blob), doc=zip?.entries.get(bodyPath);
    if(!zip||!doc)return unavailable();
    const documentBytes=await zipMember(blob,doc,zip.offset,MAX_WORD_XML);
    const root=documentBytes&&xmlRoot(documentBytes);
    const body=root?wordBody(root):null;
    if(body===null)return unavailable();
    const result={...unavailable(),...countText(body)};
    const properties=zip.entries.get(propertiesPath);
    if(properties){
      try{
        const data=await zipMember(blob,properties,zip.offset,MAX_PROPS), propsRoot=data&&xmlRoot(data);
        if(propsRoot){result.pages=wordPages(propsRoot);if(result.pages!==null)result.pageSource='word-properties';}
      }catch{/* A broken properties member cannot invalidate independently counted text. */}
    }
    return result;
  }catch{return unavailable();}
}

