import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerLouise} from '../assets/louise-guide/espace.js';
import {createMemberPreview} from './free-preview.js';

test('Louise sépare l’aide éditoriale de l’administration privée',()=>{
 assert.match(answerLouise('member','Comment envoyer mon billet à validation ?')[2],/Seul Ahmed/);
 const lab=answerLouise('member','Où est le laboratoire de personnages ?');
 assert.match(lab[2],/espace d’auteur/);
 assert.equal(lab[3],undefined);
 assert.match(answerLouise('author','Où est mon laboratoire ?')[3],/membre-atelier/);
 assert.match(answerLouise('author','Comment voir un brouillon ?')[2],/Aperçu/);
 assert.equal(answerLouise('author','Cocorico'),null);
});
test('un aperçu abonné essaie l’envoi sans partager ses billets avec un autre aperçu',()=>{
 const preview=createMemberPreview('homme',true), other=createMemberPreview('homme',true);
 const id=crypto.randomUUID(),draft={id,title:'Essai',body:'Billet fictif'};
 assert.equal(preview('me').author,null);
 assert.equal(preview('carnet/post',draft).post.status,'draft');
 assert.equal(preview('carnet/post',{...draft,submit:true}).post.status,'pending');
 assert.equal(preview('carnet/posts').posts[0].status,'pending');
 assert.deepEqual(other('carnet/posts').posts,[]);
 assert.throws(()=>preview('carnet/post/delete',{id}));
 assert.throws(()=>preview('admin/carnet'));
});
