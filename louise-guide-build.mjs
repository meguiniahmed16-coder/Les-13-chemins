import {louisePhoneRelease,louiseGuideAssets} from './louise-telephone-release.mjs';
import {mkdir,readFile,readdir,writeFile,copyFile} from 'node:fs/promises';
import {join} from 'node:path';

const pages=new Set(`index presentation contact parcours-editeurs jeu carte lecture dialogues l-odeur-du-bois atelier-fabrication atelier auteur le-livre extrait-chemin-de-compostelle extrait-sarajevo extraits-a-emporter ahmed-marie soutien le-depart-a-deux mode_emploi mode_emploi_treize_chemins mentions-legales confidentialite conditions-de-vente retractation arcade-a410 arcade-catalogne-3d arcade-catalogne arcade-marmousets jeu-bosnie jeu-chemin-peguy jeu-cyrano-bd jeu-cyrano jeu-danse jeu-demenagement jeu-faire-rire jeu-frontiere jeu-le-traitre jeu-manifestation jeu-rencontre jeu-stoppub jeu-yoyo prison-3d-prototype`.split(' '));
const sections=['videos','films','blog','jeux','boutique','journal','podcast','salon-3d','sarajevo-v31'];
export function isLouiseGuidePage(file){
  if(/(?:^|\/)(?:admin(?:[-.][^/]*)?|membres?|editeurs|connexion|inscription|desinscription|prive|checkout|paiement|drafts?|brouillons?|invites?|preview|api|assets)(?:\/|\.|$)/i.test(file))return false;
  if(/^[a-z0-9_-]+\.html$/i.test(file))return pages.has(file.slice(0,-5));
  return /^(?:videos|films|blog|jeux|boutique|journal|podcast|salon-3d|sarajevo-v31)\/(?:[a-z0-9][a-z0-9_-]*\/)*[a-z0-9][a-z0-9_-]*\.html$/i.test(file);
}
export function withLouiseGuide(html,file){
 const phone=louisePhoneRelease||process.env.LOUISE_BUILD_TELEPHONE==='1';
 if(!isLouiseGuidePage(file)||html.includes('/assets/louise-guide/guide.js')||!/<\/head\s*>/i.test(html)||/http-equiv\s*=\s*['"]?refresh\b/i.test(html)||/<meta[^>]*name=['"]robots['"][^>]*content=['"][^'"]*noindex/i.test(html)&&!/^(?:arcade-|jeu-|jeux\/|sarajevo-v31\/|prison-3d-)/.test(file))return html;
 if(phone&&file==='confidentialite.html')html=html.replace(/(<h2 id="demander-louise">)[\s\S]*?<\/p>/,
    '$1Appeler Louise</h2><p>Le micro peut être activé après votre demande d’appel et avec l’autorisation du navigateur. Selon le navigateur, le son peut être transmis à son service de transcription. Si le micro s’interrompt, vous pouvez utiliser le clavier ou choisir la dictée sur l’appareil. Dans ce dernier cas, seul le modèle est téléchargé ; l’enregistrement reste sur l’appareil, et seul le texte que vous choisissez d’envoyer quitte la page. Cloudflare reçoit le texte de la question, le contexte de la page publique et, si nécessaire, les deux dernières questions posées à Louise dans cet onglet (elles y restent jusqu’à sa fermeture et ne sont plus réutilisées après 24 heures sans échange). Le navigateur garde aussi l’heure du dernier bonjour pour éviter de répéter l’accueil. Cartesia ne reçoit pas le son du micro ; le texte de la réponse à prononcer lui est transmis pour produire l’audio. Si vous ouvrez un appel avec la session d’auteur du site, le serveur vérifie cette session pour adapter l’accueil ; son identifiant n’est transmis ni à Cartesia ni au modèle de conversation. Le site n’archive pas les conversations et ne publie pas les réponses à l’écrit. Vous pouvez couper le micro ou raccrocher à tout moment. <a href="https://cartesia.ai/legal/privacy.html">Confidentialité de Cartesia</a>.</p>');
 return html.replace(/<\/head\s*>/i,louiseGuideAssets(phone)+'$&');
}
export async function publishLouiseGuide(root,output){
 const dir=join(output,'assets/louise-guide');await mkdir(dir,{recursive:true});
 for(const name of ['guide.css','guide-call.css','guide.js','guide-voice.js','guide-drag.js','bonjour-louise.mp3','bonjour-louise-v3.mp3','bonjour-bref.mp3','bonjour-pere.mp3'])await copyFile(join(root,'assets/louise-guide',name),join(dir,name));
 if(louisePhoneRelease||process.env.LOUISE_BUILD_TELEPHONE==='1'){
   const {build}=await import('esbuild');
   await build({entryPoints:[join(root,'experiments/louise-appel/telephone.mjs')],bundle:true,format:'iife',outfile:join(dir,'telephone.js')});
 }
 async function visit(path=''){
  for(const entry of await readdir(join(output,path),{withFileTypes:true})){
   const file=path?path+'/'+entry.name:entry.name;
   if(entry.isDirectory()&&(path?!/^(?:admin|assets|prive|checkout|brouillons?|membres?|_)/i.test(entry.name):sections.includes(entry.name)))await visit(file);
   else if(entry.isFile()&&isLouiseGuidePage(file)){const target=join(output,file),before=await readFile(target,'utf8'),after=withLouiseGuide(before,file);if(after!==before)await writeFile(target,after);}
  }
 }
 await visit();
}
