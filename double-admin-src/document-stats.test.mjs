import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {deflateRawSync} from 'node:zlib';
import {transformSync} from 'esbuild';
const source=await readFile(new URL('./document-stats.ts',import.meta.url),'utf8');
const {code}=transformSync(source,{loader:'ts',format:'esm'});
const {analyseDocument}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const local=((data)=>new Blob([data]));
const noStats={words:null,charactersWithSpaces:null,pages:null,pageSource:null};
test('TXT counts actual text and spaces, NFC accents, punctuation and apostrophes',async()=>{
 const actual=await analyseDocument(local('Bonjoure\u0301, l’œuvre !\r\nRue Vaneau.\t'), 'Manuscrit.TXT');
 assert.equal(actual.words,4);assert.equal(actual.charactersWithSpaces,31);
 assert.equal(actual.pages,null);assert.equal(actual.pageSource,null);
});
test('TXT recognises UTF-16 BOM and unsupported documents do not get estimates',async()=>{
 const bin=Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from('À Paris','utf16le')]);
 assert.deepEqual(await analyseDocument(local(bin),'chapitre.txt'),{words:2,charactersWithSpaces:7,pages:null,pageSource:null});
 assert.deepEqual(await analyseDocument(local(''),'vide.txt'),{words:0,charactersWithSpaces:0,pages:null,pageSource:null});
 assert.deepEqual(await analyseDocument(local('%PDF-1.6\n /Count 500'), 'chapitre.pdf'),noStats);
 assert.deepEqual(await analyseDocument(local('ceci est un fichier texte'), 'chapitre.docx'),noStats);
});
const wordNS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const propNS='http://schemas.openxmlformats.org/officeDocument/2006/extended-properties';
const xmlDoc='<w:document xmlns:w="'+wordNS+'"><w:body><w:p><w:r><w:t>Bon</w:t></w:r><w:r><w:t xml:space="preserve">jour </w:t></w:r><w:r><w:t>à tous.</w:t></w:r><w:del><w:r><w:delText> Texte barré</w:delText></w:r></w:del></w:p><w:p><w:r><w:t>Rue Vaneau</w:t></w:r></w:p></w:body></w:document>';
const xmlProps='<Properties xmlns="'+propNS+'"><Pages>12</Pages><Words>9999</Words><CharactersWithSpaces>42</CharactersWithSpaces></Properties>';
function makeElement(ns,name,children=[],textContent=''){
 return {namespaceURI:ns,localName:name,children,textContent,getElementsByTagNameNS:()=>[]};
}
function installParser(t){
 // Node lacks a browser DOMParser. The fixture models the browser XML DOM and asserts
 // that the payload passed to the parser is the exact expanded, verified member.
 if(typeof DOMParser!=='undefined')return;
 const fake={configurable:true,value:class{
  parseFromString(input){
   if(input===xmlDoc){
    const w=(name,children=[],text='')=>makeElement(wordNS,name,children,text);
    return {documentElement:w('document',[w('body',[w('p',[w('r',[w('t',[],'Bon')]),w('r',[w('t',[],'jour ')]),w('r',[w('t',[],'à tous.')]),w('del',[w('r',[w('delText',[],' Texte barré')])])]),w('p',[w('r',[w('t',[],'Rue Vaneau')])])])])};
   }
   if(input===xmlProps){const p=(name,children=[],value='')=>makeElement(propNS,name,children,value);
    return {documentElement:p('Properties',[p('Pages',[],'12'),p('Words',[],'9999'),p('CharactersWithSpaces',[],'42')])};
   }
   return {documentElement:makeElement('','parsererror')};
  }
 }};
 Object.defineProperty(globalThis,'DOMParser',fake);t.after(()=>delete globalThis.DOMParser);
}
function crc(input){
 let value=-1;
 for(const byte of input){
  value^=byte;for(let i=0;i<8;i++)value=(value>>>1)^((value&1)?0xedb88320:0);
 }
 return (value^-1)>>>0;
}
function zip(parts){
 const localParts=[],centralParts=[];let offset=0;
 for(const [name,value,option={}] of parts){
  const filename=Buffer.from(name),raw=Buffer.from(value),packed=option.deflate?deflateRawSync(raw):raw;
  const header=Buffer.alloc(30),central=Buffer.alloc(46),checksum=(crc(raw)+(option.badChecksum?1:0))>>>0;
  header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);header.writeUInt16LE(option.deflate?8:0,8);
  header.writeUInt32LE(checksum,14);header.writeUInt32LE(packed.length,18);header.writeUInt32LE(raw.length,22);header.writeUInt16LE(filename.length,26);
  central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(option.deflate?8:0,10);
  central.writeUInt32LE(checksum,16);central.writeUInt32LE(packed.length,20);central.writeUInt32LE(raw.length,24);central.writeUInt16LE(filename.length,28);central.writeUInt32LE(offset,42);
  localParts.push(header,filename,packed);centralParts.push(central,filename);offset+=header.length+filename.length+packed.length;
 }
 const directory=Buffer.concat(centralParts),tail=Buffer.alloc(22),comment=Buffer.from('Test archive');
 tail.writeUInt32LE(0x06054b50,0);tail.writeUInt16LE(parts.length,8);tail.writeUInt16LE(parts.length,10);
 tail.writeUInt32LE(directory.length,12);tail.writeUInt32LE(offset,16);tail.writeUInt16LE(comment.length,20);
 return new Blob([...localParts,directory,tail,comment]);
}
test('DOCX counts joined runs and ignores deleted text and stale word properties; page count is labelled',async t=>{
 installParser(t);
 const archive=zip([['word/document.xml',xmlDoc,{deflate:true}],['docProps/app.xml',xmlProps],['word/header1.xml','Not the body']]);
 assert.equal(archive.size>0,true);
 assert.deepEqual(await analyseDocument(archive,'récit.docx'),{words:5,charactersWithSpaces:25,pages:12,pageSource:'word-properties'});
});
test('unavailable page metadata does not invalidate independent word/sign counts',async t=>{
 installParser(t);
 const archive=zip([['word/document.xml',xmlDoc],['docProps/app.xml',xmlProps,{badChecksum:true}]]);
 assert.deepEqual(await analyseDocument(archive,'récit.docx'),{words:5,charactersWithSpaces:25,pages:null,pageSource:null});
 const broken=zip([['word/document.xml',xmlDoc,{badChecksum:true}],['docProps/app.xml',xmlProps]]);
 assert.deepEqual(await analyseDocument(broken,'récit.docx'),noStats);
});

