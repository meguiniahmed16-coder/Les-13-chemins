import {mkdir,readFile,readdir,writeFile,copyFile} from 'node:fs/promises';
import {join} from 'node:path';

const pages=new Set(`index presentation parcours-editeurs jeu carte lecture dialogues l-odeur-du-bois atelier-fabrication atelier auteur le-livre extrait-chemin-de-compostelle extrait-sarajevo extraits-a-emporter ahmed-marie soutien le-depart-a-deux mode_emploi mode_emploi_treize_chemins mentions-legales confidentialite conditions-de-vente retractation arcade-a410 arcade-catalogne-3d arcade-catalogne arcade-marmousets jeu-bosnie jeu-chemin-peguy jeu-cyrano-bd jeu-cyrano jeu-danse jeu-demenagement jeu-faire-rire jeu-frontiere jeu-le-traitre jeu-manifestation jeu-rencontre jeu-stoppub jeu-yoyo prison-3d-prototype`.split(' '));
const sections=['videos','blog','jeux','boutique','journal','sarajevo-v31'];
export function isLouiseGuidePage(file){
  if(/(?:^|\/)(?:admin(?:[-.][^/]*)?|membres?|editeurs|connexion|inscription|desinscription|prive|checkout|paiement|drafts?|brouillons?|invites?|preview|api|assets)(?:\/|\.|$)/i.test(file))return false;
  if(/^[a-z0-9_-]+\.html$/i.test(file))return pages.has(file.slice(0,-5));
  return /^(?:videos|blog|jeux|boutique|journal|sarajevo-v31)\/(?:[a-z0-9][a-z0-9_-]*\/)*[a-z0-9][a-z0-9_-]*\.html$/i.test(file);
}
export function withLouiseGuide(html,file){
 if(!isLouiseGuidePage(file)||html.includes('/assets/louise-guide/guide.js')||!/<\/head\s*>/i.test(html)||/http-equiv\s*=\s*['"]?refresh\b/i.test(html)||/<meta[^>]*name=['"]robots['"][^>]*content=['"][^'"]*noindex/i.test(html)&&!/^(?:arcade-|jeu-|jeux\/|sarajevo-v31\/|prison-3d-)/.test(file))return html;
 return html.replace(/<\/head\s*>/i,'<link rel="stylesheet" href="/assets/louise-guide/guide.css?v=3"><link rel="stylesheet" href="/assets/louise-guide/guide-call.css?v=1"><script src="/assets/louise-guide/guide-voice.js?v=2" defer></script><script src="/assets/louise-guide/guide.js?v=5" defer></script><script src="/assets/louise-guide/guide-drag.js?v=1" defer></script>$&');
}
export async function publishLouiseGuide(root,output){
 const dir=join(output,'assets/louise-guide');await mkdir(dir,{recursive:true});
 for(const name of ['guide.css','guide-call.css','guide.js','guide-voice.js','guide-drag.js','bonjour-louise.mp3'])await copyFile(join(root,'assets/louise-guide',name),join(dir,name));
 async function visit(path=''){
  for(const entry of await readdir(join(output,path),{withFileTypes:true})){
   const file=path?path+'/'+entry.name:entry.name;
   if(entry.isDirectory()&&(path?!/^(?:admin|assets|prive|checkout|brouillons?|membres?|_)/i.test(entry.name):sections.includes(entry.name)))await visit(file);
   else if(entry.isFile()&&isLouiseGuidePage(file)){const target=join(output,file),before=await readFile(target,'utf8'),after=withLouiseGuide(before,file);if(after!==before)await writeFile(target,after);}
  }
 }
 await visit();
}
