import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDialogueExamples} from './dialogue-examples.mjs';
test('un exemple bref et pertinent, pas de réutilisation de la réponse déjà dite',()=>{
 const select=createDialogueExamples([{question:'Pourquoi la pluie te rappelle Saint-Nazaire ?',answers:['La gouttière faisait du bruit.','J’aimais écouter la gouttière à Saint-Nazaire.']}]);
 const first=JSON.parse(select('Pourquoi la pluie te rappelle Saint-Nazaire ?'));
 const next=JSON.parse(select('Pourquoi la pluie te rappelle Saint-Nazaire ?',first.exemple));
 assert.notEqual(first.exemple,next.exemple);
 assert.equal(select('Comment écouter un billet du blog ?'),'');
 assert.equal(select('pluie'),'');
});
