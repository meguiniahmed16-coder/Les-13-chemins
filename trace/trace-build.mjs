import {readFile, writeFile, copyFile, mkdir, cp} from 'node:fs/promises';
import {join} from 'node:path';
import {withFreshTraceFlow} from './finish-cache.mjs';
import {localizeCyranoSource} from './cyrano-localize.mjs';
import {cinemaCaptionAssets,publishCinemaCaptions} from './captions-build.mjs';

export const traceGameEntries=Object.freeze([
 'jeu.html','arcade-marmousets.html','arcade-a410.html','arcade-catalogne.html','arcade-catalogne-3d.html','jeu-bosnie.html',
 'sarajevo-v31/index.html','jeu-danse.html','jeu-manifestation.html','jeu-yoyo.html','jeu-cyrano.html','jeu-cyrano-bd.html','jeu-rencontre.html',
 'jeu-stoppub.html','jeu-demenagement.html','jeux/demenagement/index.html',
]);

export function decorateGame(file,html){
 if(!traceGameEntries.includes(file)||html.includes('/trace/trace.js'))return html;
 const tail=/<\/head\s*>/i, implicit=/<html\b[^>]*>/i;
 if(!tail.test(html)&&!implicit.test(html))throw new Error('Missing document shell: '+file);
 if(file==='jeu-cyrano-bd.html')html=localizeCyranoSource(html,file);
 if(file==='jeu-cyrano.html')html=html.replace(/cyrano-runtime\.js(?:\?[^"']*)?/i,'cyrano-runtime.js?v=trace1');
 const assets='<link rel="stylesheet" href="/trace/trace.css?v=1"><script src="/trace/game-i18n.js?v=2"></script><script defer src="/trace/content.js?v=1"></script><script defer src="/trace/trace.js?v=2"></script>'+cinemaCaptionAssets(file);
 html=withFreshTraceFlow(html);
 return tail.test(html)?html.replace(tail,tag=>assets+tag):html.replace(implicit,tag=>tag+assets);

}

export async function publishTraceUi(root,output){
 const folder=join(output,'trace');
 await mkdir(folder,{recursive:true});
 await publishCinemaCaptions(root,output);
 await cp(join(root,'trace','stills'),join(folder,'stills'),{recursive:true});
 for(const name of ['trace.css','trace.js','content.js','game-i18n.js','game-en.json','game-es.json'])await copyFile(join(root,'trace',name),join(folder,name));
 for(const linked of ['plateaux.js','rendezvous-plateau.js','chapitre1-plateau.js']){
   const target=join(output,linked);
   const html=await readFile(target,'utf8');
   await writeFile(target,withFreshTraceFlow(html));
 }
 const cyrano=join(output,'cyrano-runtime.js');
 await writeFile(cyrano,localizeCyranoSource(await readFile(cyrano,'utf8'),'cyrano-runtime.js'));
 for(const file of traceGameEntries){
   const target=join(output,file);
   const html=await readFile(target,'utf8');
   await writeFile(target,decorateGame(file,html));
 }
 const entries=[
  ['en','Play in English','The controls and instructions are available in English. Scenes keep their original audio; English subtitles translate dialogue and title cards where available.','Games: written controls in three languages · Louise and checkout in French','You can read the site in French, English or Spanish. The games offer translated controls, instructions and subtitles for selected scenes. Original voices and artwork are preserved. Louise and the shop checkout remain in French.','Play in French'],
  ['es','Jugar en español','Los controles y las instrucciones están disponibles en español. Las escenas conservan el sonido original y llevan subtítulos en español cuando los hay.','Juegos: controles escritos en tres idiomas · Louise y compras en francés','Puedes leer el sitio en francés, inglés o español. Los juegos ofrecen controles e instrucciones traducidos y subtítulos para algunas escenas. Se conservan las voces y las imágenes originales. Louise y las compras de la tienda siguen en francés.','Jugar en francés'],
 ];
 for(const [lang,title,caption,summary,intro,oldButton] of entries){
   const p=join(output,lang,'jeu/index.html'),html=await readFile(p,'utf8');
   const label='<aside class="localized-feature"><a class="localized-original" href="/jeu?playlang='+lang+'">'+title+'</a><p>'+caption+'</p></aside>';
   const old=/<aside\s+class=["']localized-feature["']>[\s\S]*?<\/aside>/i;
   await writeFile(p,old.test(html)?html.replace(old,label):html.replace(/<main\b[^>]*>/i,m=>m+label));
   const homepage=join(output,lang,'index.html');
   let home=await readFile(homepage,'utf8');
   home=home.replace(/<details class="tda-edition-guide"[\s\S]*?<\/details>/i, block=>block
     .replace(/(<small>)[\s\S]*?(<\/small>)/i,'$1· '+summary+'$2')
     .replace(/<p>[\s\S]*?<\/p>/i,'<p>'+intro+'</p>')
     .replace('<a href="/jeu">'+oldButton+'</a>','<a href="/jeu?playlang='+lang+'">'+title+'</a>'));
   await writeFile(homepage,home);
 }
 const home=join(output,'index.html');
 let fr=await readFile(home,'utf8');
 fr=fr.replace(/<details class="tda-edition-guide"[\s\S]*?<\/details>/i, block=>block
   .replace(/(<small>)[\s\S]*?(<\/small>)/i,'$1· Jeux : commandes écrites en trois langues. Louise et achats en français.$2')
   .replace(/<p>[\s\S]*?<\/p>/i,'<p>Les pages se lisent en français, en anglais et en espagnol. Les jeux proposent des commandes et des consignes traduites, ainsi que des sous-titres pour certaines cinématiques. Les voix et les images d’origine sont conservées. Louise et les achats dans la boutique restent en français.</p>'));
 await writeFile(home,fr);
}
