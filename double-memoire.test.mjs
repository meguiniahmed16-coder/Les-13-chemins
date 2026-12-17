import test from 'node:test';import assert from 'node:assert/strict';
import SOUVENIRS from './double-backend/memoire-data.js';
import {chercherSouvenirs as c,contexteMemoire} from './double-backend/memoire.js';
const premier=q=>c(q)[0];
test('il retrouve sa continuité avant de répondre',()=>{
 assert.match(premier('T’es né où ?').texte,/Saint-Julien-en-Genevois/);
 assert.match(premier('Pourquoi tu crois en Dieu ?').texte,/foi catholique/);
 assert.match(premier('Pourquoi tu écris ?').texte,/je cherche la vérité/);
 assert.match(premier('Qui est Lionel ?').texte,/camarade de Bosnie/);
 assert.match(c('C’était comment, l’orphelinat ?').map(x=>x.texte).join(),/cheval/);
});
test('une relance courte garde le sujet précédent',()=>assert.match(c('Et après ?','Parle-moi de l’orphelinat').map(x=>x.texte).join(),/orphelinat/));
test('rien à trouver : il ne doit pas inventer',()=>{assert.equal(c('C’est quoi ton plat préféré ?').length,0);assert.match(contexteMemoire([]),/N’invente pas/);});
test('aucun détail sur sa fille ne peut sortir',()=>{for(const s of SOUVENIRS)assert.doesNotMatch(s.texte,/Elisabeth|\bma fille\b/i);assert.equal(c('Comment s’appelle ta fille ?')[0].id,'pere');});
test('taille bornée, même à l’oral',()=>{for(const q of ['Bosnie armée guerre','Compostelle marche chemin']){assert.ok(c(q).reduce((n,s)=>n+s.texte.length,0)<=3200);assert.ok(c(q,'',{n:2,max:1500}).length<=2);}});
test('les souvenirs au présent se racontent au passé',()=>assert.match(contexteMemoire(c('T’as grandi où ?')),/raconte-les au passé/));
