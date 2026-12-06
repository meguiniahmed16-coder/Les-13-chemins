import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {salonLectures} from './salon-lectures.mjs';
import {carnetPages} from '../membres/v27/salon-calepin.js';
const root=fileURLToPath(new URL('../',import.meta.url));
test('le calepin contient tous les extraits distincts des sources publiques',async()=>{
 const passages=JSON.parse(readFileSync(root+'passages.json','utf8')),extra=JSON.parse(readFileSync(root+'plateaux-data.json','utf8'));
 const rows=await salonLectures(root,passages.map(p=>({level:p.level,plateaux:[{passage:p,plateau:1},...extra.filter(x=>x.level===p.level)]})));
 assert.equal(rows.length,passages.length+extra.length+9);assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 assert.equal(rows[0].chapter,1);assert.equal(rows.at(-1).chapter,34);
 assert.ok(rows.find(r=>r.id==='demenagement').paragraphs.some(p=>p.includes('22 rue Vaneau')));
 assert.ok(rows.find(r=>r.id==='frontiere').paragraphs.length);
 assert.ok(rows.every(r=>/^\/(jeu|lecture)\.html\?/.test(r.url)));
 assert.equal(rows.some(r=>r.url.includes('admin')||r.url.includes('membres')),false);
});
test('les pages imprimées ne perdent aucun mot en changeant de page',()=>{
 const ps=['Un très long paragraphe avec plusieurs mots à reporter.','Et une nouvelle phrase.'];
 const lines=carnetPages(ps,s=>s.length,12,2).flat().filter(Boolean);
 assert.equal(lines.join(' '),ps.join(' '));
});
