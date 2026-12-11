import {louiseRecognizeAuthor,louiseAuthorPanel} from './author-panel.mjs';
const admin='/admin-blog.html?view=';
const parcours='/membre.html#parcours';
const owner=[
 ['Brouillons et aperçu',/brouillon|apercu|visualis|relire mon billet/,'Ouvre « Blog et billets », puis « Mes brouillons ». Choisis le billet, puis « Aperçu » pour voir sa mise en page sans le publier.',admin+'blog'],
 ['Publier un billet',/blog|billet|publier|seo|referencement/,'Dans « Blog et billets », choisis « Nouveau billet ». Renseigne le titre et le texte, puis vérifie l’aperçu. Tu peux conserver le brouillon ou publier lorsque le billet est prêt.',admin+'blog&new=1'],
 ['Relire les propositions',/valid|moderat|relire|accept|proposition|soumi|propos|selection/,'Ouvre « Billets proposés par les membres ». Tu peux retenir le texte ou le renvoyer avec un mot. Retenir ne publie rien : crée ensuite le brouillon dans le blog et décide de sa publication.','/membres/carnet-relecture.html'],
 ['Mes textes et documents',/document|manuscrit|fichier|mes textes|v19/,'Dans « Atelier et manuscrit », ouvre « Documents et accès éditeurs ». C’est là que tu retrouves tes fichiers et les outils de partage pour les éditeurs.',admin+'documents'],
 ['Laboratoire de personnages',/laboratoire|personnag|avatar|salon|3d|marianne/,'« Laboratoire de personnages » ouvre ton atelier d’avatar privé. « Personnaliser les personnages » sert à régler leur apparence dans le Salon. Pour les fiches écrites, ouvre « Ateliers de continuité ».','/membre-atelier.html?auteur=atelier'],
 ['Retour à Mon parcours',/parcours|retour|plateau|revenir/,'« Mon parcours » te ramène à tes chemins et à tes jeux. Tes outils d’auteur restent disponibles depuis « Mon administration ».',parcours],
 ['Ajouter un film',/film|video|youtube/,'Choisis « Ajouter un film ». Tu peux y renseigner le lien vidéo, la description et les informations de partage.',admin+'films'],
 ['Boutique et commandes',/boutique|creation|command|bijou|stripe/,'Dans « Boutique et commandes », choisis le catalogue pour les fiches ou « Commandes » pour suivre les ventes.',admin+'creations'],
 ['Journal et membres',/membre|abonn|newsletter|invitation|journal/,'La rubrique « Journal et membres » sépare les inscriptions au Journal des chemins et la gestion des membres et invitations.',admin+'dashboard'],
 ['Archives, sauvegardes et suivi',/archive|sauvegarde|analyt|statist|visite|trafic/,'« Atelier et manuscrit » contient les archives. « Suivi du site » contient les statistiques et les sauvegardes XML.',admin+'dashboard'],
 ['Modifier une page',/page|accueil/,'Ouvre « Pages du site », puis sélectionne la page que tu veux modifier.',admin+'pages'],
 ['Ateliers de continuité',/continuit|fiche.*personnag|personnag.*fiche|400 personn/,'Dans « Ateliers de continuité », cherche le personnage par son nom, son rôle ou son numéro. Tu peux reprendre son histoire et garder des notes privées ; l’enregistrement ne modifie pas les dialogues publics.',admin+'continuity'],
 ['Menus du site',/menu|accordeon|deroulant/,'Ouvre « Menus du site » pour réorganiser la navigation ou ajouter un déroulant ou un accordéon. Tu peux reprendre le titre d’une page ou d’un billet, modifier le libellé et choisir une icône. Vérifie l’aperçu : le brouillon reste privé tant que tu ne publies pas.',admin+'menus']
];
const member=[
 ['Écrire un billet',/ecri|billet|blog|brouillon|publication/,'Dans « Mon parcours », ouvre « Mon espace de publication ». Écris ton titre et ton texte. « Garder en brouillon » te permet de reprendre plus tard sans rien envoyer.'],
 ['Soumettre un billet',/validation|valider|soumettre|propos|statut|publier|envoyer|relu/,'Dans « Mon espace de publication », choisis « Soumettre à validation ». Ton billet passe en attente de validation. Seul Ahmed Marie décide s’il est publié.'],
 ['Comprendre ma progression',/chemin|progress|termine|etape|compteur|joue|film|video/,'« Mon parcours » réunit tes chemins, tes jeux joués et tes vidéos. Une étape encore en préparation n’est pas comptée comme parcourue.'],
 ['Rejoindre le plateau',/plateau|jouer|jeu/,'Depuis « Mon parcours », touche « Rejoindre le plateau » pour revenir aux jeux narratifs.'],
 ['Profil, Salon et abonnement',/profil|pseudo|salon|personnag|avatar|abonn|carnet|connexion/,'Le menu te donne accès à « Mon profil », « Mon abonnement » et « La Croisée des Âmes » pour le Salon. Le carnet de route apparaît si ton accès le permet.'],
 ['Accès aux outils privés',/admin|laboratoire|document|manuscrit|textes/,'Ton espace de publication sert à gérer tes propres billets. Les documents, les textes et le laboratoire d’Ahmed Marie font partie de son espace d’auteur.']
];
const normalize=q=>String(q??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const topics=role=>role==='author'?owner:member;
export function answerLouise(role,question){
 const q=normalize(question);
 const list=topics(role),exact=list.find(([label])=>normalize(label)===q);
 if(exact)return exact;
 // Specific questions (validation, profile, document) take priority over broad words like « billet ».
 const priority=role==='author'?[12,11,2,0,3,4,5,6,7,8,9,10,1]:[5,1,0,2,3,4];
 return priority.map(i=>list[i]).find(([,pattern])=>pattern.test(q))||null;
}
const portrait='/assets/lectures/louise-portrait-1080-v1.webp';
const create=(tag,attrs={},text='')=>{
 const n=document.createElement(tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);n.textContent=text;return n;
};
export function mountLouiseSpace(host,{role='member',screen='parcours',siteButton=false}={}){
 if(!host||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return ()=>{};
 const styleId='louise-espace-css';
 if(!document.getElementById(styleId))document.head.append(create('link',{id:styleId,rel:'stylesheet',href:'/assets/louise-guide/espace.css?v=3'}));
 const root=create('div',{class:'louise-espace'});
 const launch=create('button',{class:siteButton?'louise-guide-dock-button':'louise-espace-launch',type:'button','aria-haspopup':'dialog','aria-controls':'louise-espace-dialog'});
 const photo=create('img',{src:portrait,alt:'',width:'26',height:'26',decoding:'async'});
 if(siteButton){
   root.classList.add('louise-guide-dock');
   const copy=create('span',{class:'louise-guide-dock-copy'});
   copy.append(create('span',{class:'louise-guide-dock-question'},'Une question sur ton espace d’auteur ?'),create('strong',{},'Demande à Louise'));
   const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');
   arrow.setAttribute('class','louise-guide-dock-arrow');arrow.setAttribute('viewBox','0 0 42 21');arrow.setAttribute('aria-hidden','true');
   const line=document.createElementNS(arrow.namespaceURI,'path');line.setAttribute('d','M2 14c13-7 24-7 37-3m-7-6 7 6-7 5');arrow.append(line);
   const portraitFrame=create('span',{class:'louise-guide-dock-portrait','aria-hidden':'true'});
   photo.removeAttribute('width');photo.removeAttribute('height');portraitFrame.append(photo);
   launch.append(copy,arrow,portraitFrame);
 }else{
   launch.append(photo,'Demander à Louise');
 }
 const dialog=create('dialog',{id:'louise-espace-dialog',class:'louise-espace-dialog','aria-labelledby':'louise-espace-title'});
 const title=create('h2',{id:'louise-espace-title'},'Louise');
 const close=create('button',{type:'button','aria-label':'Fermer l’aide'},'×');
 const headings=create('header');headings.append(title,close);
 const center=create('div',{class:'louise-espace-main'});
 const introText=role==='author'?'Besoin de retrouver un outil ? Je peux t’indiquer où cliquer.':'Je peux te guider dans ton parcours et ton espace de publication.';
 const intro=create('p',{},introText);
 const panel=role==='author'?louiseAuthorPanel():null;
 const chips=create('div',{class:'louise-espace-chips','aria-label':'Questions suggérées'});
 const reply=create('div',{class:'louise-espace-reply','aria-live':'polite'});
 const form=create('form');const input=create('input',{'aria-label':'Ta question',placeholder:'Où trouver… ?',maxlength:'280',autocomplete:'off'});
 const send=create('button',{type:'submit'},'Demander');
 const privacy=create('small',{},'Aide locale : ta question n’est ni envoyée ni enregistrée.');
 function show(question){
   const answer=answerLouise(role,question);reply.replaceChildren(create('p',{},answer?.[2]||'Je n’ai pas de réponse sûre à cette question. Essaie l’un des sujets proposés.'));
   if(answer?.[3]){
     const link=create('a',{href:answer[3]},'Ouvrir cette rubrique →');
     // Keep the current editor (and any unsaved writing) intact.
     link.target='_blank';link.rel='noopener';link.setAttribute('aria-label','Ouvrir cette rubrique dans un nouvel onglet');reply.append(link);
   }
 }
 const list=topics(role);
 const initial=role==='author'?(screen==='blog'?[0,1,2]:screen==='documents'?[3,5,0]:screen==='continuity'?[11,4,5]:screen==='menus'?[12,10,0]:screen==='atelier'||screen==='review'?[4,3,5]:[0,2,4,5]):[0,1,2,4];
 const addChip=i=>{const b=create('button',{type:'button'},list[i][0]);b.onclick=()=>show(list[i][0]);chips.append(b);};
 initial.forEach(addChip);
 const more=create('details');const summary=create('summary',{},'Tous les sujets');const extra=create('div',{class:'louise-espace-chips'});
 list.forEach(([label],i)=>{if(initial.includes(i))return;const b=create('button',{type:'button'},label);b.onclick=()=>show(label);extra.append(b);});more.append(summary,extra);
 form.onsubmit=e=>{e.preventDefault();const q=input.value.trim();if(q)show(q);};
 form.append(input,send);center.append(intro,chips,more,reply,form,privacy);
 if(panel)center.append(panel);dialog.append(headings,center);root.append(launch,dialog);host.append(root);
 launch.onclick=()=>{if(!dialog.open){input.value='';reply.replaceChildren();more.open=false;dialog.showModal();close.focus();
  if(panel){panel.hidden=true;panel.open=false;intro.textContent=introText;
    void louiseRecognizeAuthor().then(ok=>{if(!dialog.open||!root.isConnected||!ok)return;
      intro.textContent='Bonjour père. Je t’écoute.';panel.hidden=false;
    });
  }
 }};
 close.onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{input.value='';reply.replaceChildren();if(root.isConnected)launch.focus();});
 return ()=>{if(dialog.open)dialog.close();root.remove();};
}
