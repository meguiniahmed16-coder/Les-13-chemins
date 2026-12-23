import locales from './intro-locales-data.json' with {type:'json'};

// Localised recordings are complete, approved voice tracks. French is the
// original version, and a language is selectable only when all 33 cues exist.
export const availableLanguages=Object.freeze(['fr',...Object.keys(locales)]);
export function chooseIntroLanguage(search='',stored='',referrer=''){
 const query=new URLSearchParams(search);
 const explicit=query.get('cinemalang')||query.get('playlang')||query.get('lang');
 if(explicit&&availableLanguages.includes(explicit))return explicit;
 if(explicit)return 'fr';
 const ref=(()=>{try{return new URL(referrer).pathname.match(/^\/(en|es)(?:\/|$)/)?.[1];}catch{return '';}})();
 return availableLanguages.includes(ref)?ref:availableLanguages.includes(stored)?stored:'fr';
}
let stored='';try{stored=globalThis.localStorage?.getItem('tda-site-language')||'';}catch{}
export const introLanguage=chooseIntroLanguage(globalThis.location?.search,stored,globalThis.document?.referrer);
export const recordedLanguage=introLanguage!=='fr';
export function cueText(id,original,language=introLanguage){return locales[language]?.[id]?.text??original;}
export function cueRecord(speaker,text,language=introLanguage){
 const entry=Object.entries(locales[language]||{}).find(([,v])=>v.speaker===speaker&&v.text===text);
 return entry?{id:entry[0],...entry[1],url:'/assets/duo-accueil/voix-'+language+'/'+entry[0]+'.mp3'}:null;
}
export function localizeLines(lines,language=introLanguage){
 if(language==='fr')return lines;
 return lines.map(line=>({...line,text:cueText(line.id,line.text,language),...(line.secondary?{secondary:{...line.secondary,text:cueText(line.id+'-secondary',line.secondary.text,language)}}:{})}));
}
export const ui=(fr,en,es=fr)=>introLanguage==='en'?en:introLanguage==='es'?es:fr;
export function installIntroLanguageRail(doc=globalThis.document,loc=globalThis.location){
 if(!doc||!loc)return;
 doc.documentElement.lang=introLanguage;
 doc.documentElement.setAttribute('translate','no');
 doc.documentElement.classList.add('notranslate');
 const rail=doc.querySelector('.tda-language-rail');if(!rail)return;
 rail.setAttribute('aria-label',ui('Langue de la cinématique','Cinematic language','Idioma de la cinemática'));
 for(const node of [...rail.children]){
   const language=String(node.textContent).trim().toLowerCase();
   if(!availableLanguages.includes(language))continue;
   const a=doc.createElement('a'),target=new URL(loc.href);
   target.searchParams.delete('lang');target.searchParams.delete('playlang');target.searchParams.set('cinemalang',language);
   a.href=target.href;a.lang=language;a.hreflang=language;a.dataset.language=language;a.textContent=language.toUpperCase();
   a.setAttribute('aria-label',({fr:'Français',en:'English',es:'Español'})[language]);
   if(introLanguage===language)a.setAttribute('aria-current','page');
   node.replaceWith(a);
 }
}
export function localizeIntroControls(doc=globalThis.document){
 if(!doc||introLanguage==='fr')return;
 // The welcome label contains an input; replace only its own text node.
 const textAt=(selector,fr,en,es)=>{const node=doc.querySelector(selector);if(node)node.textContent=ui(fr,en,es);};
 const attrAt=(selector,attr,fr,en,es)=>{const node=doc.querySelector(selector);if(node)node.setAttribute(attr,ui(fr,en,es));};
 textAt('#welcome h1','Qu’est-ce qu’une rencontre ?','What is an encounter?','¿Qué es un encuentro?');
 const nameLabel=doc.querySelector('#welcome label');
 if(nameLabel){const textNode=[...nameLabel.childNodes].find(n=>n.nodeType===3);if(textNode)textNode.nodeValue=ui('Ton prénom ou pseudonyme','Your first name or nickname','Tu nombre o seudónimo');}
 attrAt('#pseudo','placeholder','Ton pseudonyme','Your nickname','Tu seudónimo');
 const nameInput=doc.getElementById('pseudo');
 if(nameInput&&(!nameInput.value||nameInput.value==='Voyageur'))nameInput.value=ui('Voyageur','Traveller','Viajero');
 textAt('#load-title','Un instant…','One moment…','Un momento…');
 textAt('#load-description','La rencontre se prépare.','Preparing the encounter.','Preparando el encuentro.');
 attrAt('#load-progress','aria-label','Chargement de la rencontre','Loading the encounter','Cargando el encuentro');
 textAt('#access-denied h2','Accès réservé à l’auteur','Author access only','Acceso reservado al autor');
 textAt('#access-denied p','Connecte-toi à ton administration pour accéder à ce monde.','Sign in to your administration area to enter this world.','Identifícate en tu panel de administración para acceder a este mundo.');
 textAt('#access-denied a','Administration','Administration','Administración');
 textAt('#salon-no-3d-title','Découvrir le Salon sans 3D','Discover the Salon without 3D','Descubrir el Salón sin 3D');
 for(const [index,en,es] of [[1,'Browse a passage from the notebook','Leer un fragmento del cuaderno'],[2,'Listen to La Voix des chemins','Escuchar La Voix des chemins'],[3,'Discover the Salon characters','Descubrir los personajes del Salón']]){
  textAt('#salon-no-3d nav a:nth-child('+index+') span','',en,es);
 }
 textAt('#report-dialog h2','Rapport de test','Test report','Informe de prueba');
 attrAt('#report-note','placeholder','Décris le problème ou la modification souhaitée.','Describe the problem or suggested change.','Describe el problema o el cambio que propones.');
 const labels={
  'report-add':ui('Ajouter','Add','Añadir'),
  'report-export':ui('Télécharger le rapport JSON','Download JSON report','Descargar informe JSON'),
  'report-close':ui('Fermer','Close','Cerrar'),
  enter:ui('Commencer','Begin','Comenzar'),
  skip:ui('Passer l’introduction','Skip the introduction','Saltar la introducción'),
  'report-open':ui('Signaler une erreur','Report a problem','Informar de un error'),
  'retry-load':ui('Réessayer','Retry','Reintentar')
 };
 for(const [id,text] of Object.entries(labels)){const node=doc.getElementById(id);if(node)node.textContent=text;}
 const bubbles=doc.querySelector('#intro-bubbles-toggle span');if(bubbles)bubbles.textContent=ui('Bulles','Speech bubbles','Bocadillos');
 for(const [id,label] of Object.entries({'intro-prev':ui('Revenir au plan précédent','Previous shot','Plano anterior'),'intro-play':ui('Mettre en pause','Pause','Pausar'),'intro-next':ui('Passer au plan suivant','Next shot','Plano siguiente')})){
  const node=doc.getElementById(id);if(node){node.setAttribute('aria-label',label);node.title=label;}
 }
}
