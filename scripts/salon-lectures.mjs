import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

function publicArray(source,name){
 const expression=source.split('\n').find(line=>line.trimStart().startsWith('const '+name+'='));
 if(!expression)throw Error('Extrait public introuvable : '+name);
 const list=JSON.parse(expression.slice(expression.indexOf('=')+1).trim().replace(/;$/,''));
 if(!Array.isArray(list)||!list.every(s=>typeof s==='string'))throw Error('Extrait public invalide : '+name);
 return list;
}
export async function salonLectures(root,stages){
 const read=name=>readFile(join(root,name),'utf8');
 const [upcoming,chapter1,rendezvous]=await Promise.all(['chemins-en-cours-data.js','chapitre1-plateau.js','rendezvous-plateau.js'].map(read));
 const scenes=JSON.parse(upcoming.slice(upcoming.indexOf('=')+1).trim().replace(/;$/,''));
 const passages=stages.flatMap(s=>s.plateaux.map(({passage:p,plateau})=>({
  id:'niveau-'+s.level+'-'+plateau,chapter:Number(p.chapter),title:p.title,scene:p.scene,
  paragraphs:p.quote.split(/\n\s*\n/),url:'/lecture.html?niveau='+s.level+'&plateau='+plateau
 })));
 for(const [id,chapter,title,scene,source,kind] of [
  ['manifestation',4,'Le drapeau rouge','Camarades !',chapter1,'thirdExtract'],
  ['cyrano',5,'Passe-muraille','Cyrano',rendezvous,'cyranoExtract'],
  ['rencontre',6,'Tu veux bien t’occuper de moi ?','Une rencontre dans la cuisine',rendezvous,'rencontreExtract']
 ])passages.push({id,chapter,title,scene,paragraphs:publicArray(source,kind),url:'/jeu.html?extrait='+id});
 // These are the six excerpts that can already be opened by readers from Le voyage.
 for(const s of scenes.scenes.filter(s=>['stoppub','demenagement','frontiere','rire','traitre','peguy'].includes(s.id))){
  passages.push({id:s.id,chapter:s.chapter,title:s.chapterTitle,scene:s.title,paragraphs:s.paragraphs,url:'/jeu.html?scene='+s.id+'&vue=text'});
 }
 for(const p of passages)if(!Number.isInteger(p.chapter)||p.chapter<1||!p.title||!p.scene||!p.paragraphs?.length||!p.paragraphs.every(t=>typeof t==='string'&&t.trim()))throw Error('Calepin : passage incomplet '+p.id);
 return passages.sort((a,b)=>a.chapter-b.chapter||a.id.localeCompare(b.id,'fr',{numeric:true}));
}
