import {cueRecord} from './intro-locales.js';
import {bindMouthTrack} from './duo-articulation.js';
const prises = {
  "m|Qu’est-ce qu’une rencontre ? Qu’est-ce que véritablement l’autre ?": "question-initiale.mp3",
  "m|Est-ce simplement quelqu’un qui me ressemble ?": "question.mp3",
  "f|Une rencontre n’est pas un miroir… C’est un espace où l’on se dépose, sans masque, ou presque.": "miroir.mp3",
  "m|Prends place.": "invitation.mp3",
  "f|Ici, on laisse dehors le bruit, les rôles, les étiquettes…": "bruit.mp3",
  "m|Un monde de masques. Un monde d’illusions.": "masques.mp3",
  "f|Et pourtant… c’est aussi un lieu de vérité, de jeux, de désir, de création…": "verite.mp3",
  "f|Plus de cinq cents pages, et le récit continue de s’écrire. Comme ce site, le manuscrit est une œuvre qui se construit jour après jour.": "origine-manuscrit.mp3",
  "m|Ici, nous te proposons de vivre une expérience immersive et de rencontrer, aussi fidèlement que possible, les personnes qu’Ahmed a croisées sur son chemin.": "origine-rencontres.mp3",
  "f|Plus de quatre cents personnages habitent déjà cet univers. Leurs histoires, leurs liens et leur continuité s’affinent et s’enrichissent au fil du travail sur le texte.": "origine-continuite.mp3",
  "m|Alors…": "ensemble.mp3",
  "f|La Croisée des Âmes, c’est un espace en construction… Un lieu pour lire, jouer, créer, dialoguer, apprendre, et peut-être se transformer.": "lieu.mp3",
  "m|Bienvenue.": "bienvenue.mp3",
  "m|Voici l’interface du Salon. Appuie sur Menu : les icônes apparaissent. Appuie encore : elles se replient.": "dojo-arrivee.mp3",
  "f|L’icône Caméra te permet de tourner autour de nous, de zoomer et de changer de point de vue.": "dojo-camera.mp3",
  "m|Avec le joystick, tu peux avancer, reculer et marcher dans la pièce. Regarde, Marianne te montre.": "dojo-deplacement.mp3"
};

export async function dialogueEnregistre(id,text,language='fr') {
 if(language!=='fr'){
  const cue=cueRecord(id,text,language);if(!cue)return null;
  const response=await fetch(cue.url);if(!response.ok)throw Error('The recorded line is unavailable.');
  return bindMouthTrack(await response.blob(),cue.sha256,language);
 }
 const name=prises[id+'|'+text];
 if(!name)return null;
 const response=await fetch('/assets/duo-accueil/voix/'+name);
 if(!response.ok)throw Error('La prise enregistrée est indisponible.');
 return response.blob();
}
