import {test} from 'node:test';
import assert from 'node:assert/strict';
import {louiseQuestion} from './louise-personnage.mjs';
import {biographieLouise} from './louise-biographie.mjs';
import {publicGuidePlus} from './guide-complement.mjs';
import {penseePublique} from './pensee-publique.mjs';

test('le canon reste développé et couvre origines, formation, travail et caractère',()=>{
 const words=biographieLouise.map(x=>x.aide).join(' ').match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu);
 assert(words.length>=3000);
 assert.match(louiseQuestion({question:'Où as-tu grandi ?'}).answer,/Saint-Nazaire/);
 assert.match(louiseQuestion({question:'Quelles études as-tu faites ?'}).answer,/Rennes/);
 assert.match(louiseQuestion({question:'Tu cherches un garçon célibataire ?'}).answer,/célibataire/);
 assert.match(louiseQuestion({question:'Tu es une vraie personne ?'}).answer,/pas une personne réelle/);
 assert.match(louiseQuestion({question:'Et tes études ?',history:[{content:'Raconte-moi ton enfance.'}]}).answer,/Rennes/);
 assert.equal(louiseQuestion({question:'Comment je lance le jeu de Sarajevo ?'}),null);
 assert.equal(louiseQuestion({question:'Et son enfance ?',history:[{content:'Qui est Ahmed Marie ?'}]}),null);
 assert.equal(louiseQuestion({question:'Quel âge a Ahmed Marie ?'}),null);
});
test('les fiches de connaissance ne publient que des liens locaux et pas de texte privé',()=>{
 const fiches=[...publicGuidePlus,...penseePublique];
 assert.equal(new Set(fiches.map(x=>x.id)).size,fiches.length);
 for(const f of fiches){ assert(f.titre&&f.aide&&f.mots.length); for(const [,url] of f.liens)assert(/^\/(?!\/)(?!admin|membre|api)/.test(url),url); }
});
