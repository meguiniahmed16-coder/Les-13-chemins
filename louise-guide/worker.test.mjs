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
 const env={AI:{run:async (...args)=>{call=args;return {response:'Bonjour ! C’est Louise. Les Treize Chemins prolongent un manuscrit par des jeux et des cartes.'};}},QUOTA:quota};
 const response=await worker.fetch(request({page:'/presentation',question:'Pourquoi existe le site des Treize Chemins ?'}),env);
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');
 assert.equal(body.mode,'gemma');assert.equal(call[0],MODEL);
 assert.match(call[1].messages[0].content,/Ahmed Marie/);
 assert.equal(body.answer,'Les Treize Chemins prolongent un manuscrit par des jeux et des cartes.');
 assert(body.sources.some(s=>s.href==='/presentation.html'));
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

test('portrait public direct, pas de réintroduction ni de déni d’identité',async()=>{
 const env={AI:{run:async()=>{throw new Error('portrait must not depend on Gemma');}},QUOTA:quota};
 const response=await worker.fetch(request({page:'/auteur',question:'Qui est Ahmed Meguini ?'}),env);
 const body=await response.json();
 assert.equal(body.mode,'guide');
 assert.match(body.answer,/Ahmed Marie est l’auteur/);
 assert.match(body.answer,/La Tectonique des âmes/);
 assert.doesNotMatch(body.answer,/bonjour|je ne suis pas|meguini/i);
 assert(body.sources.some(x=>x.href==='/auteur.html'));
});
test('le portrait sait poursuivre, ou distingue Louise du double numérique',async()=>{
 const history=[{role:'user',content:'Qui est Ahmed Meguini ?'}];
 for(const [question,expected] of [
  ['Et son enfance ?',/placement en famille d’accueil/],
  ['Et son parcours à la télévision ?',/Grand Journal sur Canal/],
  ['Pourquoi ce nom de baptême ?',/signature qu’il a choisie/],
 ]){
  const body=await (await worker.fetch(request({page:'/',question,history}),{})).json();
  assert.match(body.answer,expected,question);
 }
 const body=await (await worker.fetch(request({page:'/',question:'Qui est Ahmed Numérique ?'}),{})).json();
 assert.match(body.answer,/double numérique/);
 assert.doesNotMatch(body.answer,/baptême/);
});
test('le tour suivant réutilise le jeu nommé, sans le confondre avec un nouveau jeu',()=>{
 const history=[{role:'user',content:'Comment entrer dans le jeu Sarajevo ?'}];
 assert.equal(findFiches({question:'Et ensuite ?',page:'/',history})[0].id,'sarajevo');
 assert.equal(findFiches({question:'Comment jouer à Cyrano ?',page:'/',history})[0].id,'cyrano');
});
test('les formulations orales et la route d’appel donnent la même réponse publique',async()=>{
 const received=[];
 const env={AI:{run:async()=>{throw new Error('portrait must not depend on Gemma');}},LOUISE_PILOT_OPEN:'true',QUOTA:quota,
   LOUISE_VOICE:{synthesize(spoken){received.push(spoken);return new Response('faux WAV',{headers:{'content-type':'audio/wav'}});}}};
 for(const question of ['C’est qui, Ahmed Meguini ?', 'Parle-moi d’Ahmed Meguini.']){
  const response=await worker.fetch(request({page:'/auteur',question,call:true}),env);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'audio/wav');
 }
 assert(received.every(s=>/Ahmed Marie est l’auteur/.test(s)&&!/bonjour|meguini/i.test(s)));
 assert(received.every(s=>new TextEncoder().encode(s).length<=320));
});

test('Louise ne répète pas les variantes du nom produites par le modèle',async()=>{
 const env={AI:{run:async()=>({response:'Ahmed a écrit le récit. Ahmed Mari a créé le site. Meguini a conçu les jeux. Ahmed Numérique est le double.'})},QUOTA:quota};
 const response=await worker.fetch(request({page:'/',question:'Quel est le lien entre le récit et les mini-jeux ?'}),env);
 const body=await response.json();
 assert.equal(body.mode,'gemma');
 assert.equal(body.answer,'Ahmed Marie a écrit le récit. Ahmed Marie a créé le site. Ahmed Marie a conçu les jeux. Ahmed Numérique est le double.');
});

test('les nouvelles fiches remontent sur les demandes ciblées',()=>{
 for(const [question,id] of [
  ['Je veux entendre le podcast','podcast-ecoute'],
  ['Je veux commencer','porte-marmousets'],
  ['Où trouver la platine dans le Salon ?', 'salon-objets'],
  ['Où puis-je m’abonner à la newsletter ?', 'journal-abonnement']
 ])assert.equal(findFiches({question,page:'/'})[0]?.id,id,question);
});

test('un ancien portrait ne prend pas le dessus sur une nouvelle demande',async()=>{
 const history=[{role:'user',content:'Qui est Ahmed Marie ?'}];
 for(const [question,expected] of [
  ['Quel est le nom du podcast d’Ahmed Marie ?',/La Voix des chemins/i],
  ['Et maintenant, comment écouter le podcast ?',/podcast|Marmousets|platine/i],
  ['Où as-tu grandi dans ton histoire ?',/Saint-Nazaire/],
  ['Louise, comment ça va ?',/Ça va|pas bien saisi/i],
  ['C’est pas ce que j’ai demandé',/Pardon/]
 ]){
  const res=await worker.fetch(request({page:'/',history,question}),{});
  const body=await res.json();
  assert.match(body.answer,expected,question);
  assert.doesNotMatch(body.answer,/Ahmed Marie est l’auteur/);
 }
});

test('la légèreté ne se récite pas et une même réponse ne tourne pas en boucle',async()=>{
 const {avoidLoops}=await import('./worker.mjs');
 assert.equal(avoidLoops('Je me sens d’humeur légère. Essaie Les Marmousets.'),'Essaie Les Marmousets.');
 const prior='Ouvre la page Podcast, puis appuie sur lecture.';
 assert.equal(avoidLoops(prior,{lastReply:prior,question:'Et le Salon ?'}),'J’ai peut-être mal compris. Tu peux me le dire autrement ?');
 assert.equal(avoidLoops(prior,{lastReply:prior,question:'Tu peux répéter ?'}),prior);
});

test('« où l’écouter ? » reprend le podcast, pas le portrait précédent',()=>{
 const history=[{role:'user',content:'Qui est Ahmed Marie ?'},{role:'user',content:'Quel est le nom de son podcast ?'}];
 assert.equal(findFiches({question:'Et où est-ce que je peux l’écouter ?',page:'/',history})[0].id,'podcast-ecoute');
 assert.equal(findFiches({question:'Comment je démarre le jeu de Sarajevo ?',page:'/',history})[0].id,'sarajevo');
});
