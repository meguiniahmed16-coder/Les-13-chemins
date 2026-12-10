import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {carnetMember,carnetOwner} from './carnet.mjs';

function testDb(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 sqlite.exec(readFileSync(new URL('./carnet-schema.sql',import.meta.url),'utf8'));
 for(const id of ['one','two'])sqlite.prepare('INSERT INTO members(id,provider,subject,email,pseudo,birth,name,avatar,created) VALUES(?,?,?,?,?,?,?,?,?)').run(id,'email',id,id+'@example.invalid',id,'2000-01-01','','{}',0);
 return {prepare(statement){let p=sqlite.prepare(statement);return {bind(...args){return {run:async()=>({meta:{changes:Number(p.run(...args).changes)}}),first:async()=>p.get(...args),all:async()=>({results:p.all(...args)})};}};}};
}
test('stable avatar, exact account isolation, and no anonymous or free access',async()=>{
 const db=testDb(),a={id:'one',pseudo:'Premier'},b={id:'two',pseudo:'Deuxième'};
 const get=m=>carnetMember(db,m,true,'GET','carnet');
 const state1=await get(a),state2=await get(a);
 assert.equal(state1.profil.avatar,state2.profil.avatar);
 const desired={avatar:(state1.profil.avatar+1)%6,display_name:'Nom choisi',theme:'mer',bio:'Quelques mots'};
 await carnetMember(db,a,true,'POST','carnet/profile',{...desired,member_id:b.id});
 assert.deepEqual({...((await get(a)).profil)},desired);
 assert.equal((await get(b)).profil.display_name,'');
 await assert.rejects(carnetMember(db,a,false,'GET','carnet'),{status:403});
 await assert.rejects(carnetMember(db,null,true,'GET','carnet'),{status:401});
 await assert.rejects(carnetOwner(db,false,'GET','admin/carnet'),{status:401});
});
test('private per-game and general feedback, idempotency, and owner acknowledgement',async()=>{
 const db=testDb(),a={id:'one',pseudo:'Premier'},b={id:'two',pseudo:'Deuxième'};
 const feedback={id:crypto.randomUUID(),game:'sarajevo',kind:'bug',body:'Retour privé'};
 await carnetMember(db,a,true,'POST','carnet/feedback',feedback);
 await carnetMember(db,a,true,'POST','carnet/feedback',feedback);
 await carnetMember(db,a,true,'POST','carnet/feedback',{...feedback,id:crypto.randomUUID(),game:'',kind:'idee'});
 await assert.rejects(carnetMember(db,b,true,'POST','carnet/feedback',feedback),{status:409});
 await assert.rejects(carnetMember(db,a,true,'POST','carnet/feedback',{...feedback,game:'not-a-game'}),{status:400});
 assert.equal((await carnetMember(db,b,true,'GET','carnet')).feedback.length,0);
 const admin=await carnetOwner(db,true,'GET','admin/carnet');
 assert.equal(admin.feedback.length,2);
 assert.equal(admin.feedback.find(f=>f.id===feedback.id).display_name,'one');
 assert.equal(admin.feedback.find(f=>f.id===feedback.id).seen,0);
 await carnetOwner(db,true,'POST','admin/carnet/feedback',{id:feedback.id,seen:true});
 assert.equal((await carnetMember(db,a,true,'GET','carnet')).feedback.find(f=>f.id===feedback.id).seen,1);
});
test('drafts stay invisible even to author admin until submission; review requires author session',async()=>{
 const db=testDb(),a={id:'one',pseudo:'Premier'},b={id:'two',pseudo:'Deuxième'};
 const post={id:crypto.randomUUID(),title:'Carnet',body:'Mon texte'};
 await carnetMember(db,a,true,'POST','carnet/profile',{avatar:4,theme:'foret',display_name:'Mon nom choisi',bio:''});
 await carnetMember(db,a,true,'POST','carnet/post',post);
 assert.equal((await carnetOwner(db,true,'GET','admin/carnet')).posts.length,0);
 assert.equal((await carnetMember(db,b,true,'GET','carnet')).posts.length,0);
 await assert.rejects(carnetMember(db,b,true,'POST','carnet/post',post),{status:409});
 await assert.rejects(carnetMember(db,b,true,'POST','carnet/post/delete',post),{status:404});
 await carnetMember(db,a,true,'POST','carnet/post',{...post,submit:true});
 const admin=await carnetOwner(db,true,'GET','admin/carnet');
 assert.equal(admin.posts[0].author_name,'Mon nom choisi');
 assert.equal(admin.posts[0].status,'pending');
 await assert.rejects(carnetOwner(db,false,'POST','admin/carnet/review',{id:post.id,action:'accept'}),{status:401});
 await assert.rejects(carnetMember(db,a,true,'POST','carnet/post',post),{status:409});
 await carnetOwner(db,true,'POST','admin/carnet/review',{id:post.id,action:'return',note:'Peux-tu compléter ?'});
 assert.equal((await carnetMember(db,a,true,'GET','carnet')).posts[0].status,'returned');
 await carnetMember(db,a,true,'POST','carnet/post',{...post,submit:true});
 await carnetOwner(db,true,'POST','admin/carnet/review',{id:post.id,action:'accept'});
 assert.equal((await carnetMember(db,a,true,'GET','carnet')).posts[0].status,'accepted');
});

test('Un membre ordinaire peut soumettre un billet mais ne lit ni le carnet privé ni les billets des autres',async()=>{
 const db=testDb(),a={id:'one',pseudo:'Premier'},b={id:'two',pseudo:'Deuxième'};
 const post={id:crypto.randomUUID(),title:'Un premier billet',body:'Le chemin commence ici.',submit:true};
 await assert.rejects(carnetMember(db,a,false,'GET','carnet'),{status:403});
 await assert.rejects(carnetMember(db,a,false,'POST','carnet/feedback',{}),{status:403});
 const result=await carnetMember(db,a,false,'POST','carnet/post',post);
 assert.equal(result.post.status,'pending');
 assert.equal((await carnetMember(db,a,false,'GET','carnet/posts')).posts[0].id,post.id);
 assert.deepEqual((await carnetMember(db,b,false,'GET','carnet/posts')).posts,[]);
 await assert.rejects(carnetOwner(db,false,'POST','admin/carnet/review',{id:post.id,action:'accept'}),{status:401});
 assert.equal((await carnetOwner(db,true,'GET','admin/carnet')).posts[0].id,post.id);
});
