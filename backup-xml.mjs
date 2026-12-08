import {createHash} from 'node:crypto';

export const LIMIT_XML=5*1024*1024;
export const LIMIT_CONTENT=700000;
const prefix='<?xml version="1.0" encoding="UTF-8"?>';
const alphabet={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
const entities=Object.fromEntries(Object.entries(alphabet).map(([name,char])=>[char,'&'+name+';']));
const escape=value=>value.replace(/[&<>"']/g,char=>entities[char]);
const deescape=value=>value.replace(/&(amp|lt|gt|quot|apos);/g,(_,name)=>alphabet[name]);

export function backupFingerprint(bytes){return createHash('sha256').update(bytes).digest('hex');}
export function generateXML(snapshot,when=new Date()){
 const json=JSON.stringify(snapshot,null,2);
 if(Buffer.byteLength(JSON.stringify(snapshot))>LIMIT_CONTENT||Buffer.byteLength(json)>LIMIT_XML/2)throw Error('backup-size');
 const xml=prefix+'\n<sauvegarde site="tectonique-des-ames.com" version="1" date="'+when.toISOString()+'">\n<contenus format="json">\n'
  +escape(json)+'\n</contenus>\n</sauvegarde>\n';
 if(Buffer.byteLength(xml)>LIMIT_XML)throw Error('backup-size');
 return xml;
}
export function readXML(xml){
 if(typeof xml!=='string'||Buffer.byteLength(xml)>LIMIT_XML)return null;
 // Only our fixed, versioned envelope. No declarations, entities beyond the
 // five literals, includes, processing instructions, encodings or external resource lookups.
 const text=xml.replace(/^\uFEFF/,'').trim();
 const m=text.match(/^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<sauvegarde site="tectonique-des-ames\.com" version="1" date="(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)">\s*<contenus format="json">([^<]+)<\/contenus>\s*<\/sauvegarde>$/u);
 if(!m||/&(?!amp;|lt;|gt;|quot;|apos;)/.test(m[2]))return null;
 try{
  if(new Date(m[1]).toISOString()!==m[1])return null;
  const snapshot=JSON.parse(deescape(m[2]));
  if(Buffer.byteLength(JSON.stringify(snapshot))>LIMIT_CONTENT)return null;
  return {createdAt:m[1],snapshot};
 }catch{return null;}
}
