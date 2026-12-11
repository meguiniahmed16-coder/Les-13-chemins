import {encoded} from './dialogue-corpus.mjs';
import {createDialogueExamples} from './dialogue-examples.mjs';

let index;
export async function readDialogueCorpus(){
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 const decoded=new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
 const rows=await decoded.json();
 if(!Array.isArray(rows)||rows.length!==500||rows.some(item=>!Array.isArray(item.answers)||item.answers.length!==5))
  throw Error('Corpus Louise incomplet');
 return rows;
}
export async function exampleForDialogue(question,lastReply){
 try {
  if(!index){
    const rows=await readDialogueCorpus();
    index??=createDialogueExamples(rows);
  }
  return index(question,lastReply);
 }catch{return '';}
}
