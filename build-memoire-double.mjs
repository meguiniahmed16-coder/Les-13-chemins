// Construit la mémoire consultable d’Ahmed numérique à partir de textes DÉJÀ publics du site.
// À relancer quand la fiche d’Ahmed, les passages ou le répertoire changent : node build-memoire-double.mjs
import {readFile,writeFile} from 'node:fs/promises';
const lire=async f=>JSON.parse(await readFile(new URL(f,import.meta.url),'utf8'));
const [fiches,passages,atlas]=await Promise.all([lire('./atlas-continuites.json'),lire('./passages.json'),lire('./atlas-repertoire.json')]);
const morceaux=[];
// La vie privée de sa fille ne doit jamais sortir (règle déjà posée dans worker.js).
const prive=/Elisabeth|\bma fille\b|la protéger/i;
fiches['7'].forEach((p,i)=>{const texte=p.split(/(?<=[.!?])\s+/).filter(s=>!prive.test(s)).join(' ');if(texte)morceaux.push({id:'fiche-'+i,source:'Ta fiche de continuité',texte});});
for(const p of passages){
 if(prive.test(p.quote))continue;
 const paras=p.quote.split(/\n\n+/);let bloc='',n=0;
 const poser=()=>{if(bloc)morceaux.push({id:'passage-'+p.level+'-'+(++n),source:'Ton livre, « '+p.scene+' »',texte:bloc});bloc='';};
 for(const x of paras){if(bloc&&(bloc+' '+x).length>650)poser();bloc+=(bloc?' ':'')+x;}
 poser();
}
for(const p of atlas.people)if(p.role&&String(p.id)!=='7'&&!prive.test(p.name+' '+p.role))morceaux.push({id:'personne-'+p.id,source:'Une personne de ton récit',texte:p.name+' : '+p.role});
await writeFile(new URL('./double-backend/memoire-data.js',import.meta.url),'// Fichier généré par build-memoire-double.mjs. Ne pas modifier à la main.\nexport default '+JSON.stringify(morceaux,null,0).replace(/\},\{/g,'},\n{')+';\n');
console.log(morceaux.length+' souvenirs');
