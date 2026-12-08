import test from 'node:test';
import assert from 'node:assert/strict';
import {linkDemenagementReading} from './build-demenagement.mjs';
test('the replay icon keeps its accessible name; only victory exposes the clean next-reading link',()=>{
 const source='<head></head><div id="banner"><div><button id="start">Prendre le premier livre</button></div></div><script>window.gameIcon(document.querySelector("#start"),"rejouer","Rejouer les livres");s("#banner").hidden=F!=="won"&&F!=="lost",s("#start").textContent=F==="won"||F==="lost"?"Rejouer":"Prendre le premier livre",bt.hidden=F!=="aim";</script>';
 const html=linkDemenagementReading(source);
 assert.match(html,/gameIcon\(document.querySelector\("#start"\),"rejouer","Rejouer les livres"\)/);
 assert.doesNotMatch(html,/#start"\)\.textContent/);
 assert.match(html,/#read-next"\)\.hidden=F!=="won"/);
 assert.match(html,/<a id="read-next" href="\/jeu.html\?scene=frontiere&amp;vue=text" target="_top"/);
 assert.match(html,/#read-next:not\(\[hidden\]\)\{[^}]*text-decoration:none/);
});
