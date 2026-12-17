import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const pages=[
 ['index.html','/','Accueil'],
 ['jeu.html','/jeu','Les Treize Chemins'],
 ['carte.html','/carte.html','L’Atlas des rencontres'],
 ['lecture.html','/lecture.html','Le livre des passages'],
 ['ahmed-marie.html','/ahmed-marie.html#blog','Le blog d’Ahmed Marie'],
 ['ahmed-marie.html','/ahmed-marie.html','Le Carnet'], 
 ['dialogues.html','/dialogues.html','Les dialogues publiés'],
 ['le-livre.html','/le-livre.html','La Tectonique des âmes'],
 ['auteur.html','/auteur.html','Ahmed Marie'],
 ['presentation.html','/presentation.html','Comprendre le projet'],
 ['parcours-editeurs.html','/parcours-editeurs.html','Parcours pour les éditeurs'],
 ['salon-3d/index.html','/salon-3d/','Le Salon en 3D'],
 ['podcast/index.html','/podcast/','La Voix des chemins'],
 ['films/index.html','/films/','Les films'],
 ['l-odeur-du-bois.html','/l-odeur-du-bois.html','L’odeur du bois'],
 ['atelier-fabrication.html','/atelier-fabrication.html','Comment c’est fait'],
 ['soutien.html','/soutien.html','Soutenir le projet'],
 ['contact.html','/contact.html','Contacter l’auteur'],
 ['extraits-a-emporter.html','/extraits-a-emporter.html','Lectures hors connexion'],
 ['extrait-chemin-de-compostelle.html','/extrait-chemin-de-compostelle.html','La prière à deux voix'],
 ['extrait-sarajevo.html','/extrait-sarajevo.html','Le ciel s’est refermé'],
 ['arcade-marmousets.html','/arcade-marmousets.html','Les Marmousets : le jeu'],
 ['arcade-a410.html','/arcade-a410.html','Le départ du lycée : le jeu'],
 ['journal/index.html','/journal/','Le Journal des chemins'],
 ['blog/preparer-chemin-de-compostelle/index.html','/blog/preparer-chemin-de-compostelle/','Préparer le chemin de Compostelle pour un pèlerin vagabond','category'],
 ['blog/salon-3d/index.html','/blog/salon-3d/','Les notes d’atelier du Salon en 3D','category']
];

export async function publishMenuApi(root,output){
 const catalog=[];
 for(const [file,href,title,kind='page'] of pages){
   // A narrow list of known public pages. No back-office, documents,
   // authentication, lab or private member area can enter this catalogue.
   const html=await readFile(join(output,file),'utf8').catch(()=>null);
   if(html&&/<html(?:\s|>)/i.test(html)&&!/http-equiv\s*=\s*["']?refresh\b/i.test(html))catalog.push({href,title,kind});
 }
 const folder=join(root,'.netlify','functions');await mkdir(folder,{recursive:true});
 await writeFile(join(folder,'menus.mjs'),
  "import {createMenuHandler} from '../../menu-admin-api.mjs';\n"
  +"export const config={path:['/api/admin/menus','/api/menus']};\n"
  +'export default createMenuHandler({catalog:'+JSON.stringify(catalog)+'});\n');
}
