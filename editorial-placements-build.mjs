import {mkdir,readdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {join} from 'node:path';

const knownRoots=new Set('index presentation parcours-editeurs jeu carte lecture ahmed-marie dialogues l-odeur-du-bois atelier-fabrication le-livre auteur extrait-chemin-de-compostelle extrait-sarajevo soutien contact'.split(' '));
const sections=new Set(['salon-3d','blog','films','boutique','journal']);
const pageLabels={'/':'Accueil','/salon-3d/':'Le Salon en 3D','/jeu':'Le voyage et les jeux','/carte.html':'Les cartes','/ahmed-marie.html':'Le Carnet','/films/':'Les films','/l-odeur-du-bois.html':'La boutique','/atelier-fabrication.html':'L’atelier','/le-livre.html':'Le livre','/auteur.html':'L’auteur','/journal/':'Le Journal des chemins','/blog/salon-3d/':'Les billets du Salon en 3D'};
const slotLabels={intro:'Après l’introduction',fin:'En bas du contenu','salon-3d':'Dans la section « À lire aussi »'};
const safeSlot=/^[a-z][a-z0-9-]{0,40}$/;
const safeId=/^[A-Za-z0-9_-]{1,100}$/;
function pageOf(filename){
 if(filename==='index.html')return '/';
 if(filename==='jeu.html')return '/jeu';
 const [top]=filename.split('/');
 if(!filename.includes('/'))return knownRoots.has(filename.slice(0,-5))?'/'+filename:null;
 if(!sections.has(top)||!/^([a-z0-9-]+\/){1,3}index\.html$/.test(filename))return null;
 return '/'+filename.slice(0,-'index.html'.length);
}
function displayTitle(html,page){
 const title=/<title[^>]*>([^<]{1,220})<\/title>/i.exec(html)?.[1];
 return pageLabels[page]||title?.replace(/&amp;/g,'&').replace(/&apos;|&#39;/g,'’').replace(/&quot;/g,'«').split(/\s+\|\s+/)[0].trim()||page;
}
export function placementDocument(html,filename){
 const page=pageOf(filename);
 if(!page||!/<main(?:\s|>)/i.test(html)||!/<\/head>/i.test(html)||
  /<meta\b[^>]*\bname\s*=\s*["']robots["'][^>]*\bnoindex\b/i.test(html)||/<meta\b[^>]*\bhttp-equiv\s*=\s*["']refresh/i.test(html))return null;
 const marks=[...html.matchAll(/\bdata-editorial-slot=["']([^"']+)["']/gi)].map(m=>m[1]).filter(x=>safeSlot.test(x)&&!['intro','fin'].includes(x));
 const names=[...new Set([...marks,'intro','fin'])];
 const targets=names.map(slot=>{
  // The initial static Salon link survives an outage. A saved empty order is
  // different from an untouched slot, and lets the editor remove that link.
  const defaults=slot==='salon-3d'?[...new Set([...html.matchAll(/\bdata-editorial-post-id=["']([^"']+)["']/g)].map(m=>m[1]).filter(x=>safeId.test(x)))].slice(0,8):[];
  return {key:page+'#'+slot,page,label:displayTitle(html,page),slot,slotLabel:slotLabels[slot]||slot,defaults};
 });
 const assets='<meta name="editorial-placement-page" content="'+page+'"><link rel="stylesheet" href="/assets/editorial-placements.css?v=1"><script type="module" src="/assets/editorial-placements.js?v=2"></script>';
 return {targets,html:html.replace('</head>',assets+'</head>')};
}
export async function publishEditorialPlacements(root,output){
 const catalog=[],byPage=new Set();
 async function visit(dir=''){
  for(const entry of await readdir(join(output,dir),{withFileTypes:true})){
   const path=dir?dir+'/'+entry.name:entry.name;
   if(entry.isDirectory()&&(dir?dir.split('/').length<3:sections.has(path)))await visit(path);
   if(!entry.isFile()||!pageOf(path)||!path.endsWith('.html'))continue;
   const content=await readFile(join(output,path),'utf8'),result=placementDocument(content,path);
   if(!result||byPage.has(result.targets[0].page))continue;
   byPage.add(result.targets[0].page);catalog.push(...result.targets);await writeFile(join(output,path),result.html);
  }
 }
 await visit();
 const assets=join(output,'assets');await mkdir(assets,{recursive:true});
 for(const name of ['editorial-placements.js','editorial-placements.css'])await copyFile(join(root,'assets',name),join(assets,name));
 const folder=join(root,'.netlify','functions');await mkdir(folder,{recursive:true});
 await writeFile(join(folder,'editorial-placements.mjs'),`import {createPlacementHandler} from '../../editorial-placements-api.mjs';
export const config={path:['/api/billets-en-vitrine','/api/admin/billets-en-vitrine']};
export default createPlacementHandler({catalog:${JSON.stringify(catalog)}});
`);
}
