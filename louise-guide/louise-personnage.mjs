import {biographieLouise} from './louise-biographie.mjs';

const normal = value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tokens = value=>new Set(normal(value).split(' ').filter(x=>x.length>3));
const topics = /\b(?:enfance|enfant|origines?|grandi|nee?|naissance|parents?|famille|ecole|etudes|formation|appris|metier|travail|parcours|souvenirs?|biographie|passe|vie|jeunesse|habites?|aimes?|loisirs?|amis?|defauts?|caractere|age|debut|amour|copain|celibataire|amoureux|espi[eè]gle|couple|garcons?)\b/;
const self = /\b(?:tu|toi|ton|ta|tes|vous|votre|vos|louise)\b/;
const real = /(?:\b(?:tu es|es tu|etes vous|vous etes|est ce que tu es) (?:une )?(?:vraie|reelle|humaine|ia|robot|intelligence artificielle)\b|\b(?:personne reelle|tu existes|est ce que tu existes)\b)/;
const direct = /\b(?:qui es tu|t es qui|qui est louise|c est qui louise|presente toi|parle moi de toi|raconte moi ta vie|qui etes vous)\b/;
const topical = /\b(?:billet|newsletter|boutique|plateau|podcast|abonner|compte|mini jeu|joystick|manuscrit|salle|films?)\b/;
const bioQuestion=q=>direct.test(q)||(topics.test(q)&&self.test(q)&&!topical.test(q));
const aboutAuthor=/\b(?:ahmed|auteur)\b/;

export function louiseQuestion({question,history=[]}) {
 const q=normal(question);
 if(real.test(q))return {answer:"Je suis un personnage fictif et la voix qui te guide sur ce site, pas une personne réelle. J’ai une histoire à moi dans cet univers, si tu as envie de l’entendre.",fiches:[],literal:true};
 if(aboutAuthor.test(q))return null;
 const previous=normal(history.at(-1)?.content);
 const related=topics.test(q)&&bioQuestion(previous)&&/^(?:et|puis|apres|raconte)\b/.test(q)&&!topical.test(q);
 if(!bioQuestion(q)&&!related)return null;
 const words=tokens(q);
 const priority=/\b(?:ou .*grandi|ou .*nee?|de .* viens|origines?)\b/.test(q)?'origines':
  /\b(?:etudes|diplome|formation|etudie)\b/.test(q)?'etudes':
  /\b(?:metier|profession|travailles|devenue guide)\b/.test(q)?'metier':
  /\b(?:amour|copain|celibataire|amoureux|espiegle|couple|garcons?)\b/.test(q)?'contact':null;
 const weighted=biographieLouise.map((f,i)=>{
   const keys=new Set([...tokens(f.titre),...f.mots.flatMap(m=>[...tokens(m)])]);
   const body=tokens(f.aide);
   return {f,i,score:(f.id===priority?40:0)+[...words].reduce((n,w)=>n+(keys.has(w)?12:body.has(w)?1:0),0)};
 }).sort((a,b)=>b.score-a.score||a.i-b.i);
 const picked=direct.test(q)&&!topics.test(q)?[biographieLouise[0]]:weighted.slice(0,2).map(x=>x.f);
 const first=picked[0]??biographieLouise[0];
 return {answer:'Dans mon histoire de personnage, '+first.resume[0].toLowerCase()+first.resume.slice(1),fiches:picked};
}
