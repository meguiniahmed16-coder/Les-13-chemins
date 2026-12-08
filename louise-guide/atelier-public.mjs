import {continuite} from './continuite.mjs';
export {continuite};
const parId=Object.fromEntries(continuite.map(f=>[f.id,f]));

/** Fiches éditoriales et règles de routage de Louise. Sources publiques uniquement. */
export const atelier = Object.freeze({
  accueil: {
    titre: "Accueil",
    aide: "Découvrir le projet ou entrer dans Le voyage. Le récit, les jeux et les films sont des portes différentes vers les mêmes scènes, lorsqu’une adaptation existe.",
    liens: [["Comprendre le projet", "/presentation.html"], ["Explorer Le voyage", "/jeu.html"], ["Voir Les films", "/videos/"]],
  },
  projet: {
    titre: "Le projet",
    aide: "La tectonique des âmes est une expérience au long cours : Ahmed Marie interroge la façon dont les rencontres transforment une vie. Les Treize Chemins en prolongent l’écriture sur le web. Un texte peut inspirer un jeu ou un film ; la scène jouable et le film font à leur tour relire le texte autrement. Le travail du bois appartient aussi à cette histoire : il a financé des étapes de la marche et créé des occasions de rencontre.",
    liens: [["La présentation du projet", "/presentation.html"], ["Où démarre le voyage ?", "/blog/ou-demarre-le-voyage/"], ["L’atelier de fabrication", "/atelier-fabrication.html"]],
  },
  voyage: {
    titre: "Le voyage",
    aide: "On peut ouvrir les vignettes dans l’ordre ou choisir une étape sans avoir joué les précédentes. Quand une scène le permet, ses commandes mènent au texte, à la séquence jouable ou au film associé. Une lecture de Louise ne part qu’au toucher de Play. Pause garde la position sur la page ; recharger recommence au début. La lecture peut rester accessible dans une pastille flottante quand on descend dans le texte.",
    liens: [["Ouvrir Le voyage", "/jeu.html"], ["Voir la carte", "/carte.html"], ["Voir Les films", "/videos/"]],
  },
  films: {
    titre: "Les films",
    aide: "La vidéothèque rassemble les cinématiques, les films du chemin et ceux de l’atelier. Sur une fiche liée au récit, les boutons proposés renvoient à l’extrait, au jeu ou à la lecture de Louise quand ils existent. Les options de lecture et les versions externes varient selon le film.",
    liens: [["La vidéothèque", "/videos/"], ["Explorer Le voyage", "/jeu.html"]],
  },
  blog: {
    titre: "Le blog",
    aide: "Le carnet accueille des billets sur la naissance du projet, la marche, l’écriture et la fabrication. Les lectures de Louise accompagnent des extraits du livre, sans transformer les billets du blog en livre audio.",
    liens: [["Où démarre le voyage ?", "/blog/ou-demarre-le-voyage/"], ["Comprendre le projet", "/presentation.html"], ["Explorer Le voyage", "/jeu.html"]],
  },
  livre: {
    titre: "Le récit et ses extraits",
    aide: "Le livre s’intitule La tectonique des âmes, sous-titré Ébauche d’une théorie de la transformation par la rencontre. Les passages publics sont des ouvertures sur le livre ; ils ne constituent pas le manuscrit entier. Sur une page dotée de la lecture de Louise, Play lance la voix et sa version animée si elle est disponible. L’aide du site est une action distincte.",
    liens: [["Le livre", "/le-livre.html"], ["Ouvrir Le voyage", "/jeu.html"]],
  },
  auteur: {
    titre: "L’auteur",
    aide: "Ahmed Meguini signe Ahmed Marie, son nom de baptême. Sa page retrace son parcours public, des plateaux de télévision et de la scène au chemin de pèlerinage, et explique ce que sa conversion change dans sa lecture du passé.",
    liens: [["La page L’auteur", "/auteur.html"], ["Où démarre le voyage ?", "/blog/ou-demarre-le-voyage/"]],
  },
  bois: {
    titre: "L’odeur du bois",
    aide: "La page présente les pièces et le travail du bois d’Ahmed Marie. L’atelier de fabrication raconte les gestes et le chemin qui ont donné naissance aux objets. Louise peut orienter un visiteur, mais ne valide ni commande ni paiement.",
    liens: [["L’odeur du bois", "/l-odeur-du-bois.html"], ["L’atelier de fabrication", "/atelier-fabrication.html"]],
  },
});
const fichesJeux=Object.freeze({
  'arcade-marmousets':'marmousets', 'arcade-a410':'lycee', 'arcade-catalogne':'barcelone', 'arcade-catalogne-3d':'barcelone',
  'jeu-bosnie':'sarajevo', 'sarajevo-v31':'sarajevo', 'jeu-danse':'danse', 'jeu-manifestation':'camarades',
  'jeu-yoyo':'prison', 'prison-3d-prototype':'prison', 'jeu-cyrano-bd':'cyrano', 'jeu-cyrano':'cyrano',
  'jeu-rencontre':'rencontre', 'jeu-stoppub':'stoppub', 'jeu-demenagement':'demenagement', 'jeux/demenagement':'demenagement',
  'jeu-frontiere':'preparation', 'jeu-faire-rire':'preparation', 'jeu-le-traitre':'preparation', 'jeu-chemin-peguy':'preparation'
});
export function fichePourPage(input) {
  if(typeof input!=="string"||input.length>200||!/^\/[a-z\d./_-]*$/i.test(input)||input.startsWith('//')||input.includes('..'))return null;
  const path=input.replace(/\/$/,"").replace(/\/index\.html$/,"").replace(/\.html$/,"")||"/";
  if(path==="/")return atelier.accueil;
  const jeu=fichesJeux[path.slice(1)];
  if(jeu)return parId[jeu];
  if(/^\/(?:presentation|parcours-editeurs)$/.test(path))return atelier.projet;
  if(path==="/carte")return parId.atlas;
  if(/^\/(?:jeu|lecture|mode_emploi|mode_emploi_treize_chemins)$/.test(path))return atelier.voyage;
  if(/^\/videos(?:\/[a-z0-9][a-z0-9-]*)?$/.test(path))return atelier.films;
  if(/^\/(?:blog(?:\/[a-z0-9][a-z0-9-]*)?|ahmed-marie)$/.test(path))return atelier.blog;
  if(path==="/dialogues")return parId.double;
  if(/^\/journal(?:\/(?:inscription|[a-z0-9-]+))?$/.test(path))return parId.blog;
  if(path==="/extraits-a-emporter"||path==="/hors-connexion")return parId.poche;
  if(/^\/(?:le-livre|extrait-[a-z0-9-]+|le-depart-a-deux)$/.test(path))return atelier.livre;
  if(path==="/auteur")return atelier.auteur;
  if(/^\/(?:l-odeur-du-bois|atelier-fabrication|atelier)$|^\/boutique\/[a-z0-9][a-z0-9-]*$/.test(path))return atelier.bois;
  if(path==="/soutien")return parId.soutenir;
  return null;
}
