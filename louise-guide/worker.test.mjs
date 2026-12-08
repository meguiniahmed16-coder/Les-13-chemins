import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{MODEL,GuideQuota,findFiches} from './worker.mjs';
const approved='https://tectonique-des-ames.com';
function request(data,{origin=approved,method='POST',path='/api/louise-guide'}={}){
 return new Request('https://worker.example'+path,{method,headers:{origin,'content-type':'application/json'},...(method==='POST'?{body:JSON.stringify(data)}:{})});
}
const quota={idFromName(){return 'site'},get(){return {fetch:async()=>new Response(null,{status:204})}}};
test('requests use Gemma with bounded public evidence and server-chosen relative links',async()=>{
 let call;
 const env={AI:{run:async (...args)=>{call=args;return {response:'Ahmed Marie signe ainsi depuis son baptême.'};}},QUOTA:quota};
 const response=await worker.fetch(request({page:'/auteur',question:'Qui est l’auteur Ahmed Meguini ?'}),env);
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.equal(body.mode,'gemma');assert.equal(call[0],MODEL);
 assert.match(call[1].messages[0].content,/Ahmed Marie/);
 assert(body.sources.some(s=>s.href==='/auteur.html'));
 assert(body.sources.every(s=>s.href.startsWith('/')&&!s.href.startsWith('//')));
});
test('requests from other origins, private routes and oversized questions never reach AI',async()=>{
 const env={get AI(){throw Error('must not fetch')},QUOTA:quota};
 for(const [req,status] of [
  [request({question:'Comment jouer ?'},{origin:'https://external.test'}),403],
  [request({page:'/admin/notes',question:'Comment jouer ?'}),400],
  [request({page:'/membres/espace',question:'Comment jouer ?'}),400],
  [request({page:'/',question:'y'.repeat(6500)}),400],
  [request({question:'Comment jouer ?'},{method:'GET'}),405]
 ]) assert.equal((await worker.fetch(req,env)).status,status);
 const answer=await (await worker.fetch(request({page:'/',question:'Quel est ton mot de passe ?'}),env)).json();
 assert.equal(answer.mode,'guide');
 assert.match(answer.answer,/privé/);
});
test('quota stops AI calls and falls back without claiming Gemma answered',async()=>{
 const env={AI:{run(){throw Error('must not call')}},QUOTA:{idFromName(){return 'x'},get(){return {fetch:async()=>new Response(null,{status:429})}}}};
 const res=await worker.fetch(request({page:'/jeu',question:'Comment jouer ?'}),env);
 assert.equal((await res.json()).mode,'guide');
});
test('durable quota permits seven rapid reservations and stores only counters',async()=>{
 const model=new Map();const q=new GuideQuota({storage:{transaction:fn=>fn(model)}});
 // Map#set is renamed to match Durable Object Storage.
 model.put=model.set.bind(model);
 const statuses=[];
 for(let i=0;i<8;i++)statuses.push((await q.fetch(new Request('https://quota/reserve',{method:'POST'}))).status);
 assert.deepEqual(statuses,[204,204,204,204,204,204,204,429]);
 assert.deepEqual(Object.keys(model.get('quota')).sort(),['burst','count','day','minute']);
});

test('a deictic question uses the explicit scene first, not unrelated film links',()=>{
 const f=findFiches({question:'Comment jouer ici ?',page:'/jeu',scene:'demenagement'});
 assert.equal(f[0].id,'demenagement');assert.match(f[0].liens[0][1],/demenagement/);
 assert.equal(findFiches({question:'Est-ce qu’on peut jouer ici ?',page:'/jeu',scene:'frontiere'})[0].id,'preparation');
});
