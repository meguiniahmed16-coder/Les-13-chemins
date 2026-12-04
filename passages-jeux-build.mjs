import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const linkedGameFiles=Object.freeze([
 'arcade-marmousets.html','arcade-a410.html','arcade-catalogne.html','arcade-catalogne-3d.html','jeu-bosnie.html',
 'sarajevo-v31/index.html','jeu-danse.html','jeu-manifestation.html','jeu-yoyo.html','jeu-cyrano.html',
 'jeu-cyrano-bd.html','jeu-rencontre.html','jeu-stoppub.html',
]);
const scripts = [
 ['atlas-personnages.css','<link rel="stylesheet" href="/atlas-personnages.css?v=20261204-passages">'],
 ['atlas-personnages.js','<script defer src="/atlas-personnages.js?v=20261204-passages"></script>'],
];
export function withStoryNav(html,path) {
 if(!linkedGameFiles.includes(path))return html;
 const absent=[];
 for(const [file,tag] of scripts){
   const expr=new RegExp('((?:href|src)=")\\/?'+file.replace('.','\\.')+'(?:\\?[^"]*)?(")','gi');
   if(expr.test(html))html=html.replace(expr,'$1/'+file+'?v=20261204-passages$2');
   else absent.push(tag);
 }
 if(!absent.length)return html;
 const marker=/<\/head\s*>/i.test(html)?/<\/head\s*>/i:/<(?:body|header|main)\b/i;
 if(!marker.test(html))throw Error('En-tête introuvable pour '+path);
 return html.replace(marker,value=>absent.join('')+value);
}
export async function publishStoryNav(output){
 for(const path of linkedGameFiles){
   const file=join(output,path);
   const html=await readFile(file,'utf8');
   const next=withStoryNav(html,path);
   if(html!==next)await writeFile(file,next);
 }
}
