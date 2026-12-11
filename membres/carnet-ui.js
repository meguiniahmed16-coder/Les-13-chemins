const svgNS='http://www.w3.org/2000/svg';
const portraits=[
 ['L’Alouette','#f5d399','#583c41','#b57650','#774362',8],
 ['Le Tilleul','#e2e4bb','#463733','#956047','#355c4c',-6],
 ['L’Écume','#d4e4ea','#483a31','#c99172','#336078',4],
 ['Le Renard','#f4c7a6','#a4492b','#ebb88e','#82433d',-5],
 ['La Luciole','#e5d7ee','#342644','#885640','#685683',8],
 ['Le Silex','#dbdfd6','#545459','#c98e6c','#405359',-8]
];
const options=[['papier','Papier doré'],['foret','Forêt'],['mer','Mer'],['crepuscule','Crépuscule']];
const kinds=[['idee','Une idée'],['bug','Un problème'],['impression','Une impression']];
const statusLabel={draft:'Brouillon privé',pending:'En attente de validation',returned:'À reprendre',accepted:'Retenu après relecture'};
const dateText=t=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium'}).format(new Date(t*1000));
function node(tag,text='',attrs={}){
 const x=document.createElement(tag);if(text)x.textContent=text;
 for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);
 return x;
}
function makeButton(text,className='carnet-button',type='button'){return node('button',text,{class:className,type});}
function portrait(index){
 const [title,bg,hair,skin,shirt,lean]=portraits[index]||portraits[0];
 const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 96 96');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const shape=(tag,attrs,parent=svg)=>{const a=document.createElementNS(svgNS,tag);Object.entries(attrs).forEach(([k,v])=>a.setAttribute(k,v));parent.append(a);return a;};
 shape('rect',{width:96,height:96,rx:23,fill:bg});
 shape('path',{d:'M0 66Q20 54 43 70Q63 80 96 55V96H0Z',fill:shirt,opacity:'.16'});
 shape('circle',{cx:73,cy:23,r:8,fill:'#fff8e4',opacity:'.68'});
 const g=shape('g',{transform:'rotate('+lean+' 48 53)'});
 shape('path',{d:'M12 96Q18 75 37 72H59Q78 75 84 96Z',fill:shirt},g);
 shape('rect',{x:40,y:61,width:16,height:15,rx:5,fill:skin},g);
 shape('path',{d:'M29 52Q23 19 48 19Q72 20 69 51L63 66H34Z',fill:hair},g);
 shape('ellipse',{cx:48,cy:47,rx:16,ry:22,fill:skin},g);
 shape('path',{d:index%2?'M30 43Q29 19 48 21Q66 20 67 40Q54 41 47 29Q39 38 30 43Z':'M30 43Q29 19 47 20Q69 21 66 44Q56 28 40 33Z',fill:hair},g);
 shape('path',{d:'M38 47h3m12 0h3m-12 9q4 3 8 0',fill:'none',stroke:'#342729','stroke-width':'1.4','stroke-linecap':'round'},g);
 return {svg,title};
}
function field(label,control){const x=node('label','',{class:'carnet-field'});x.append(node('span',label),control);return x;}
function select(name,values,label){
 const x=node('select','',{name,'aria-label':label});
 for(const [val,text] of values)x.append(node('option',text,{value:val}));
 return x;
}
function formAction(form,status,callback){
 form.addEventListener('submit',async e=>{
  e.preventDefault();const buttons=[...form.querySelectorAll('button[type=submit]')];
  if(buttons.some(b=>b.disabled))return;
  buttons.forEach(b=>b.disabled=true);status.textContent='';
  try{await callback(e);}catch(e){status.textContent=e.message||'La connexion a été interrompue.';}
  finally{buttons.forEach(b=>b.disabled=false);}
 });
}
export async function mountCarnet(target,api,games){
 const request=(path,data)=>api({path,data});
 target.replaceChildren(node('p','Ouverture de ton carnet…',{role:'status'}));
 const data=await request('carnet');
 let profile=data.profil,avatar=profile.avatar;
 const shell=node('div','',{class:'carnet-shell','data-carnet-theme':profile.theme});
 const header=node('header','',{class:'carnet-hero'}), heroPortrait=node('div','',{class:'carnet-portrait'});
 const heroCopy=node('div'),welcome=node('h3'),bio=node('p','',{class:'carnet-bio'});
 heroCopy.append(node('p','Les Treize Chemins · Compagnon de route',{class:'carnet-kicker'}),welcome,bio);
 const links=node('div','',{class:'carnet-links'});
 links.append(node('a','À mes jeux',{class:'carnet-button',href:'#carnet-jeux'}),node('a','Proposer un billet',{class:'carnet-button carnet-outline',href:'#carnet-billets'}));
 for(const a of links.children)a.addEventListener('click',e=>{e.preventDefault();const destination=shell.querySelector(a.getAttribute('href'));destination?.scrollIntoView();destination?.focus({preventScroll:true});});
 heroCopy.append(links);header.append(heroPortrait,heroCopy);shell.append(header);
 const personalize=node('details','',{class:'carnet-card carnet-personal'});
 personalize.append(node('summary','Personnaliser mon carnet'));
 const profileForm=node('form','',{class:'carnet-form'});
 const display=node('input','',{name:'display_name',maxlength:'48',placeholder:data.defaultName});
 const about=node('textarea','',{name:'bio',rows:'2',maxlength:'180',placeholder:'Quelques mots sur toi, si tu veux.'});
 const theme=select('theme',options,'Couleur du carnet');
 const gallery=node('fieldset','',{class:'carnet-gallery'});
 const galleryBody=node('div','',{class:'carnet-avatar-grid'});
 const random=makeButton('Un autre portrait au hasard','carnet-button carnet-outline');
 const profileStatus=node('p','',{class:'carnet-status',role:'status'});
 gallery.append(node('legend','Portrait du carnet'),galleryBody,random);
 profileForm.append(field('Nom affiché (facultatif)',display),field('Quelques mots (facultatif)',about),field('Couleur du carnet',theme),gallery,makeButton('Enregistrer mon carnet',undefined,'submit'),profileStatus);
 personalize.append(profileForm);shell.append(personalize);
 function renderAvatarPicker(){
  const nodes=portraits.map((_,i)=>{
   const {svg,title}=portrait(i),b=makeButton(title,'carnet-avatar');
   b.prepend(svg);b.setAttribute('aria-pressed',String(i===avatar));
   b.onclick=()=>{avatar=i;[...galleryBody.children].forEach((child,j)=>child.setAttribute('aria-pressed',String(j===avatar)));};
   return b;
  });galleryBody.replaceChildren(...nodes);
 }
 random.onclick=()=>{avatar=(avatar+1+Math.floor(Math.random()*(portraits.length-1)))%portraits.length;[...galleryBody.children].forEach((child,j)=>child.setAttribute('aria-pressed',String(j===avatar)));};
 function renderProfile(){
  heroPortrait.replaceChildren(portrait(profile.avatar).svg);
  welcome.textContent='Bienvenue, '+(profile.display_name||data.defaultName);
  bio.textContent=profile.bio||'Un coin tranquille pour jouer, écrire ou me laisser un mot.';
  shell.dataset.carnetTheme=profile.theme;
  display.value=profile.display_name;about.value=profile.bio;theme.value=profile.theme;avatar=profile.avatar;renderAvatarPicker();
 }
 formAction(profileForm,profileStatus,async()=>{
  const result=await request('carnet/profile',{avatar,display_name:display.value,theme:theme.value,bio:about.value});
  profile=result.profil;renderProfile();profileStatus.textContent='Tes choix sont enregistrés.';
 });
 renderProfile();
 const plays=node('section','',{id:'carnet-jeux',class:'carnet-card',tabindex:'-1'});
 plays.append(node('h3','Mes jeux'),node('p','Un passage t’a marqué ? Une commande ne répond pas ? Laisse un mot à Ahmed sous le jeu. Lui et toi seuls pouvez le lire.'));
 const fills=new Map();
 function feedbackForm(game=''){
  const wrap=node('details','',{class:'carnet-feedback'});
  wrap.append(node('summary',game?'Laisser un mot à Ahmed':'Une idée pour le site'));
  const f=node('form','',{class:'carnet-form'});
  const type=select('kind',kinds,'Type de retour');
  const message=node('textarea','',{name:'body',maxlength:'3000',rows:'3',required:''});
  const messageStatus=node('p','',{class:'carnet-status',role:'status'});
  const list=node('ul','',{class:'carnet-log'});
  let nonce=crypto.randomUUID();
  formAction(f,messageStatus,async()=>{
   const saved=await request('carnet/feedback',{id:nonce,game,kind:type.value,body:message.value});
   data.feedback=[saved.feedback,...data.feedback.filter(x=>x.id!==saved.feedback.id)];
   nonce=crypto.randomUUID();message.value='';messageStatus.textContent='Ton mot a été envoyé à Ahmed.';updateFeedback();
  });
  f.append(field('Type de retour',type),field('Ton mot privé',message),makeButton('Envoyer à Ahmed',undefined,'submit'),messageStatus);
  wrap.append(f,list);fills.set(game,list);return wrap;
 }
 const list=node('ul','',{class:'carnet-game-grid'});
 for(const item of games){
  const li=node('li','',{class:'carnet-game'});
  li.append(node('p','Chemin '+item.path,{class:'carnet-kicker'}),node('h4',item.title),node('a','Jouer',{class:'carnet-button',href:item.url,'aria-label':'Jouer à '+item.title}),feedbackForm(item.id));list.append(li);
 }
 plays.append(list,feedbackForm());shell.append(plays);
 function updateFeedback(){
  for(const [id,list] of fills){
   const rows=data.feedback.filter(x=>x.game===id);
   list.replaceChildren(...rows.map(n=>{
    const li=node('li');
    li.append(node('p',n.body),node('small',dateText(n.created)+(n.seen?' · Lu par Ahmed':'')));
    return li;
   }));
   list.hidden=!rows.length;
  }
 }
 updateFeedback();
 shell.append(carnetPosts(data,request,'carnet-billets'));
 target.replaceChildren(shell);
}
export async function mountMemberPosts(target,api,{preview=false}={}){
 const request=(path,data)=>api({path,data});
 const data=await request('carnet/posts');
 target.replaceChildren(carnetPosts(data,request,'parcours-billets-form',preview));
}
function carnetPosts(data,request,id,preview=false){
 let editing=null;
 const letters=node('section','',{id,class:'carnet-card',tabindex:'-1'});
 const draftList=node('ul','',{class:'carnet-posts'});
 const postForm=node('form','',{class:'carnet-form'});
 const title=node('input','',{name:'title',maxlength:'150'}),body=node('textarea','',{name:'body',maxlength:'5000',rows:'7'});
 const postStatus=node('p','',{class:'carnet-status',role:'status'});
 const postTitle=node('h4','Un nouveau billet'),newBtn=makeButton('Nouveau billet','carnet-button carnet-outline'),remove=makeButton('Supprimer ce brouillon','carnet-button carnet-outline');
 const save=makeButton('Garder en brouillon','carnet-button carnet-outline','submit'),submit=makeButton('Soumettre à validation',undefined,'submit');
 let postId=crypto.randomUUID();remove.hidden=true;
 function switchPost(post=null){
  editing=post;
  postId=post?.id||crypto.randomUUID();title.value=post?.title||'';body.value=post?.body||'';
  postTitle.textContent=post?'Reprendre mon billet':'Un nouveau billet';remove.hidden=!post;
  postStatus.textContent=post?.review_note||'';
  title.focus();
 }
 newBtn.onclick=()=>switchPost();
 remove.onclick=async()=>{
  if(!editing||!confirm('Supprimer ce brouillon ?'))return;
  remove.disabled=true;
  const id=editing.id;
  try{await request('carnet/post/delete',{id});data.posts=data.posts.filter(p=>p.id!==id);switchPost();updatePosts();postStatus.textContent='Brouillon supprimé.';}
  catch(e){postStatus.textContent=e.message;}finally{remove.disabled=false;}
 };
 function updatePosts(){
  draftList.replaceChildren(...data.posts.map(p=>{
   const li=node('li');
   li.append(node('strong',p.title||'Sans titre'),node('p',statusLabel[p.status]||''),node('small',dateText(p.updated)));
   if(p.status==='draft'||p.status==='returned'){
    const b=makeButton('Reprendre','carnet-button carnet-outline'); b.onclick=()=>switchPost(p);li.append(b);
   }else{
    const preview=node('details');preview.append(node('summary','Relire mon billet'),node('p',p.body));li.append(preview);
   }
   if(p.review_note)li.append(node('p','Mot d’Ahmed : '+p.review_note));
   return li;
  }));
  draftList.hidden=!data.posts.length;
 }
 formAction(postForm,postStatus,async e=>{
  const send=e.submitter===submit;
  const saved=await request('carnet/post',{id:postId,title:title.value,body:body.value,submit:send});
  data.posts=[saved.post,...data.posts.filter(p=>p.id!==saved.post.id)];
  switchPost(send?null:saved.post);updatePosts();
  postStatus.textContent=send?(preview?'Envoi simulé : aucun billet n’a été transmis.':'Ton billet attend la validation d’Ahmed. Il n’est pas publié.'):'Ton brouillon a été gardé.';
 });
 const postButtons=node('div','',{class:'carnet-links'});postButtons.append(save,submit,remove);
 postForm.append(postTitle,field('Titre',title),field('Ton billet',body),postButtons,postStatus);
 letters.append(node('h3','Écrire et suivre mes billets'),node('p','Écris pour toi ou propose ton texte à Ahmed. Un billet ne devient public qu’après relecture et publication par Ahmed.'),draftList,newBtn,postForm);
 updatePosts();
 return letters;
}
