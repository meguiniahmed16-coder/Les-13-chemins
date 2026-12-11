import test from 'node:test';
import assert from 'node:assert/strict';
import {createEditionHandler,defaults,buildJournalSources,cleanEdition} from './journal-edition-api.mjs';
import {editionHtml} from './double-admin-src/journal-mail.mjs';
const origin='https://tectonique-des-ames.com',end=origin+'/api/admin/journal-edition',when=Date.parse('2026-12-11T04:30:00Z');
const published={id:'premier',title:'Billet publié',body:'Le texte est public.',published_at:'2026-12-10',status:'published'};
const selection=(id)=>({id:'piece-'+id,title:'Bijou',state:'published',variants:[{stock:1}]});
function fixture(){
 let writes=0,record=null;
 const calls=[];
 const handler=createEditionHandler({now:()=>when,requestFetch:async(url,o)=>{
 calls.push([url,o.method||'GET']);
 if(url.includes('auth/session'))return Response.json({ok:o.headers.cookie==='__Host-am_site_admin=real.session'});
 if(url.endsWith('/blog'))return Response.json({posts:[published,{...published,id:'brouillon',status:'draft'},{...published,id:'futur',published_at:'2027-01-01'}]});
 if(url.endsWith('/films'))return Response.json({films:[]});
 if(url.endsWith('/catalog'))return Response.json({pieces:[selection(1),{...selection(2),variants:[{stock:0}]}]});
 throw Error('unexpected network');
 },store:()=>({
 getWithMetadata:async()=>record?{data:record,etag:'saved'}:null,
 setJSON:async(k,v,condition)=>{assert.deepEqual(condition,record?{onlyIfMatch:'saved'}:{onlyIfNew:true});record=v;writes++;return {modified:true};}
 })});
 const call=(value,opts={})=>handler(new Request(end,{method:value?'POST':'GET',headers:{cookie:'__Host-am_site_admin=real.session',origin,'content-type':'application/json',...opts},...(value?{body:JSON.stringify(value)}:{})}));
 return {call,handler,calls,writes:()=>writes};
}
test('Anonymous and cross-origin requests do not read sources or write',async()=>{
 const {handler,call,calls,writes}=fixture();
 assert.equal((await handler(new Request(end))).status,401);
 assert.equal((await call({draft:defaults},{origin:'https://example.com'})).status,403);
 assert.deepEqual(calls,[]);assert.equal(writes(),0);
});
test('Uses only public, available sources and never schedules a delivery',async()=>{
 const {call,calls,writes}=fixture();
 const first=await (await call()).json();
 assert.deepEqual(first.candidates.filter(x=>x.kind==='Billet').map(x=>x.id),['post:premier']);
 assert.deepEqual(first.candidates.filter(x=>x.kind==='Création').map(x=>x.id),['piece:piece-1']);
 assert.equal(writes(),0);
 const save=await (await call({draft:{...defaults,ids:['post:premier','piece:piece-1'],interval:'14',date:'2026-12-22',time:'10:15'},revision:null})).json();
 assert.equal(save.draft.interval,'14');assert.equal(save.draft.time,'10:15');assert.equal(writes(),1);
 assert.equal((await call({draft:defaults,revision:null})).status,409);
 assert.equal((await (await call()).json()).revision,save.revision);
 assert.equal(writes(),1);
 assert.ok(calls.every(([url])=>!url.includes('emailoctopus')));
});
test('Rejects malformed layout and calendar settings and defuses markup in export',()=>{
 assert.equal(cleanEdition({...defaults,date:'2026-02-31'}),null);
 assert.equal(cleanEdition({...defaults,ids:['post:premier','post:premier']}),null);
 assert.equal(cleanEdition({...defaults,interval:'every-minute'}),null);
 const html=editionHtml('<script>', 'Une ligne\nDeuxième ligne {{Malicious}}', [{kind:'Film',title:'Mon film',link:'javascript:alert(1)',image:'https://other.invalid/img.png'}]);
 assert.doesNotMatch(html,/<script>|javascript:alert|other\.invalid|\{\{Malicious\}\}/);
 assert.match(html,/Une ligne<br>Deuxième ligne/);
 assert.match(html,/href="\{\{UnsubscribeURL\}\}"/);assert.match(html,/\{\{SenderInfo\}\}/);assert.match(html,/href="\{\{RewardsURL\}\}"/);
 assert.ok(buildJournalSources([],[],[],when).every(row=>row.kind==='Film'||row.kind==='Image'));
});
test('Every exported editorial call to action uses the same bordered link row',()=>{
 const kinds=['Billet','Film','Création','Image'];
 const links=['Lire le billet','Voir le film','Voir la pièce','Retrouver cette image'];
 const result=editionHtml('Journal','',kinds.map((kind,i)=>({kind,title:kind,link:origin+'/journal/?rubrique='+i})));
 assert.equal((result.match(/border-top:1px solid #d5c6a9;border-bottom:1px solid #d5c6a9/g)||[]).length,12);
 links.forEach((label,i)=>assert.match(result,new RegExp('href="'+origin+'/journal/\\?rubrique='+i+'"[^>]*text-decoration:none">'+label+'</a>')));
});
test('Visual edits round-trip only for selected rubrics and only reference existing photo IDs',async()=>{
 const {call}=fixture();
 const draft={...defaults,ids:['post:premier'],edits:{'post:premier':{title:'Titre du Journal',text:'Un nouveau texte.',photo:'photo:post-premier'}}};
 const saved=await (await call({draft,revision:null})).json();
 assert.deepEqual(saved.draft.edits,draft.edits);
 assert.deepEqual((await (await call()).json()).draft.edits,draft.edits);
 assert.equal(cleanEdition({...draft,edits:{'post:absent':{title:'Autre'}}}),null);
 assert.equal(cleanEdition({...draft,edits:{'post:premier':{photo:'https://example.com/image.jpg'}}}),null);
 assert.deepEqual(cleanEdition({...draft,edits:{'post:premier':{text:'',photo:null}}}).edits['post:premier'],{text:'',photo:null});
});
test('Previously selected rubrics remain available beyond the latest-publication window',()=>{
 const rows=Array.from({length:12},(_,i)=>({...published,id:'billet-'+i,cover_json:JSON.stringify({src:'/media/8c574e16-942b-45d7-b282-1bcc8c4f9fa0.webp',alt:'Paysage'})}));
 const sources=buildJournalSources(rows,[],[],when,['post:billet-9','photo:post-billet-10']);
 assert.ok(sources.some(r=>r.id==='post:billet-9'));
 assert.ok(sources.some(r=>r.id==='photo:post-billet-10'));
});
test('The automatic newsletter includes every publication in the last seven days',async()=>{
 const {journalSelection}=await import('./double-admin-src/journal-selection.mjs');
 const recent=Array.from({length:14},(_,i)=>({...published,id:'recent-'+i,published_at:new Date(when-(i+1)*3600000).toISOString()}));
 const older={...published,id:'older',published_at:new Date(when-8*86400000).toISOString()};
 const future={...published,id:'future',published_at:new Date(when+3600000).toISOString()};
 const source=buildJournalSources([...recent,older,future],[],[],when);
 assert.equal(source.filter(e=>e.weekly).length,14);
 assert.equal(journalSelection(source).filter(id=>id.startsWith('post:')).length,14);
 assert.ok(!journalSelection(source).includes('post:older'));
 assert.ok(!source.find(e=>e.id==='post:future'));
 const selection=journalSelection(source,['post:recent-3','film:la-tectonique-des-ames'],['post:recent-1']);
 assert.equal(selection[0],'post:recent-3');
 assert.equal(selection.at(-1),'film:la-tectonique-des-ames');
 assert.ok(!selection.includes('post:recent-1'));
 assert.equal(new Set(selection).size,selection.length);
 assert.deepEqual(cleanEdition({...defaults,ids:selection,excludedWeeklyIds:['post:recent-1']}).excludedWeeklyIds,['post:recent-1']);
 assert.equal(cleanEdition({...defaults,excludedWeeklyIds:['film:not-an-article']}),null);
});
test('Two articles get excerpts and images; all later articles keep their titled links in exported mail',()=>{
 const make=(i)=>({kind:'Billet',title:'Billet '+i,text:'Résumé '+i,image:origin+'/couv-'+i+'.jpg',link:origin+'/blog/billets/billet-'+i+'/'});
 const markup=editionHtml('Journal','',[make(1),{kind:'Film',title:'Film',text:'Notice du film',link:origin+'/films/'},make(2),make(3),make(4)]);
 assert.match(markup,/Résumé 1/);
 assert.match(markup,/Résumé 2/);
 assert.match(markup,/Notice du film/);
 assert.doesNotMatch(markup,/Résumé 3|Résumé 4|couv-3|couv-4/);
 assert.match(markup,/billet-3\/"[^>]*>Billet 3<\/a>/);
 assert.match(markup,/billet-4\/"[^>]*>Billet 4<\/a>/);
});
