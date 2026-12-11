import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readDialogueCorpus,exampleForDialogue} from './dialogue-library.mjs';

test('500 questions distinctes et exactement cinq variantes chacune',async()=>{
 const rows=await readDialogueCorpus();
 const norm=value=>value.normalize('NFC').trim().toLowerCase().replace(/\s+/gu,' ');
 assert.equal(rows.length,500);
 assert.equal(new Set(rows.map(r=>norm(r.question))).size,500);
 for(const r of rows){
   assert(r.theme&&r.id&&r.question);
   assert.equal(new Set(r.answers.map(norm)).size,5,r.question);
   assert(r.answers.every(a=>a.length<450&&a.trim()));
 }
 for(const i of [0,211,499]){
  const item=rows[i],first=JSON.parse(await exampleForDialogue(item.question,''));
  assert(item.answers.includes(first.exemple),i);
  const next=JSON.parse(await exampleForDialogue(item.question,first.exemple));
  assert.notEqual(first.exemple,next.exemple,i);
 }
});

test('une question proche injecte un exemple, jamais les 2 500 formulations',async()=>{
 const rows=await readDialogueCorpus();
 const {default:worker}=await import('./worker.mjs');
 const item=rows.find(r=>!/(?:Ahmed Marie|baptême|secret|carte bancaire)/i.test(r.question)&&r.question.length>36);
 let used='';
 const env={AI:{run:async(_,x)=>{used=x.messages[0].content;return {response:'Je peux te montrer par où commencer.'};}},
  QUOTA:{idFromName:v=>v,get:()=>({fetch:async(url)=>new Response(null,{status:url.endsWith('/reserve')?204:404})})}};
 const req=new Request('https://tectonique-des-ames.com/api/louise-guide',{method:'POST',
  headers:{origin:'https://tectonique-des-ames.com','content-type':'application/json'},
  body:JSON.stringify({question:item.question,page:'/'})});
 await worker.fetch(req,env);
 assert.match(used,/EXEMPLE DE CONVERSATION PROCHE/);
 assert.equal(used.match(/"exemple"/g)?.length,1);
});
