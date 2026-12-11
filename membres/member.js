import {mountLouiseSpace} from '../assets/louise-guide/espace.js?v=2';
import {authorDashboardURL,confirmedAuthor,hasAuthorSession,logoutAuthor} from './author-access.js?v=20261210-account';
import {createMemberPreview} from './free-preview.js?v=louise-billets';
import {normaliseStudio} from './studio-look.js?v=incarnations33';
import {games,videos,journeyArtwork,pathJourney,mergeJourney,importDeviceJourney,enableJourneyTracking,disableJourneyTracking} from './journey.js?v=20261210-statut-jeux';

const $=id=>document.getElementById(id);
const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
const note=text=>{$('status').textContent=text;};
const params=new URLSearchParams(location.search);
const giftKey='chemins-invitation-carnet-v1';
const giftFromLink=/^#compagnon=([a-f0-9]{64})$/.exec(location.hash)?.[1];
let giftToken=giftFromLink||'';
try{
  if(giftFromLink)sessionStorage.setItem(giftKey,giftFromLink);
  else giftToken=sessionStorage.getItem(giftKey)||'';
  if(giftFromLink)history.replaceState(null,'','/membre.html?invitation=1');
}catch{}
const pendingGift=()=>Boolean(giftToken&&member&&!wantsPreview&&!member.author);
let invitation=params.get('invitation')==='compagnon';
try{
  if(invitation)sessionStorage.setItem('compagnon-apres-visite','1');
  else if((!location.search&&!location.hash)||params.has('connexion'))invitation=sessionStorage.getItem('compagnon-apres-visite')==='1';
}catch{}
const previewPlan=params.get('apercu');
const wantsPreview=['abonne','non-abonne'].includes(previewPlan);
const previewGender=params.get('genre')==='femme'?'femme':'homme';
const authorEntry=params.get('auteur')||(wantsPreview?'atelier':'');
let preview;
const adminURL=kind=>kind==='edition'?'/admin.html':authorDashboardURL;
let member,signup=false,appearance,playing='',recorded=false;
const originalIntroKey='croisee-salon-introduction-originale-v34';
const base='/api/membres/';
async function api(path,data){
  if(wantsPreview){
    if(path==='me'){
      if(!await hasAuthorSession(authorEntry)){
        preview=null;
        throw Object.assign(Error('Ta session auteur a expiré.'),{status:401});
      }
      preview??=createMemberPreview(previewGender,previewPlan==='abonne');
    }
    if(!preview)throw Error('Rouvre l’aperçu depuis ton espace auteur.');
    return preview(path,data);
  }
  const response=await fetch(base+path+(authorEntry?'?auteur=1':''),{method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:data?{'content-type':'application/json'}:undefined,body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(20000)});
  const result=await response.json();
  if(response.status===401 && member && path!=='me'&&path!=='carnet/claim'){
    await refresh();
    throw new Error('Ta session a expiré.');
  }
  if(!response.ok)throw Object.assign(new Error(result.error||'Connexion indisponible.'),{status:response.status});
  return result;
}
function action(fn){return async event=>{
  event.preventDefault();const button=event.submitter||event.currentTarget;
  if(button.disabled)return;button.disabled=true;
  try{await fn(event);}catch(e){note(e.message||'La connexion a été interrompue.');}finally{button.disabled=false;}
};}
const menu=$('member-menu'),menuToggle=menu.querySelector('summary');
function closeMenu(returnFocus=false){
  if(!menu.open)return;
  menu.open=false;
  if(returnFocus)menuToggle.focus({preventScroll:true});
}
menu.addEventListener('click',event=>{
  if(event.target.closest('a,button'))closeMenu(true);
});
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))closeMenu();});
document.addEventListener('focusin',e=>{if(!menu.contains(e.target))closeMenu();});
document.addEventListener('keydown',e=>{if(menu.open&&e.key==='Escape'){e.preventDefault();closeMenu(true);}});
function mode(value){
  signup=value;$('invitation-switch').textContent=value?'J’ai déjà un compte':'Créer mon compte';$('choose-login').setAttribute('aria-pressed',String(!value));$('choose-signup').setAttribute('aria-pressed',String(value));
  $('gift-signup').textContent=value?'J’ai déjà un compte':'Créer mon compte';
  $('auth-title').textContent=value?'Créer mon compte':'Se connecter';
  $('signup-fields').disabled=!value;$('signup-fields').hidden=!value;
  $('password').autocomplete=value?'new-password':'current-password';$('password').minLength=value?10:1;
  $('auth-submit').textContent=value?'Créer mon compte':'Se connecter';
  note(value?'Choisis un mot de passe de dix caractères ou plus.':'');
}
const pages=['salon','avatar','parcours','abonnement','profil','carnet'];
const carnetModules=new WeakMap();
function clearCarnet(){
  const target=$('carnet-content');
  if(target){carnetModules.delete(target);target.replaceChildren();}
}
function openCarnet(){
  const target=$('carnet-content'),currentMember=member;
  if(carnetModules.get(target)===member.id)return;
  carnetModules.set(target,member.id);
  const instance=el('div');target.replaceChildren(instance);
  void import('./carnet-ui.js?v=louise-billets').then(module=>{
    if(member?.id!==currentMember.id||!target.contains(instance))return;
    return module.mountCarnet(instance,pathRequest=>{
      if(member?.id!==currentMember.id||!target.contains(instance))throw Error('Le compte a changé.');
      return api(pathRequest.path,pathRequest.data);
    },games);
  }).catch(error=>{
    if(member?.id!==currentMember.id||!target.contains(instance))return;
    carnetModules.delete(target);
    target.replaceChildren(el('p',error.message||'Le carnet est momentanément indisponible.'));
    const retry=el('button','Réessayer');retry.type='button';retry.onclick=openCarnet;target.append(retry);
  });
}
let louiseRole='', unmountLouise=()=>{};
function updateLouise(role){
  if(louiseRole===role)return;
  unmountLouise();louiseRole=role;
  const host=$('louise-space-member');host.hidden=!role;
  unmountLouise=role?mountLouiseSpace(host,{role}):()=>{};
}
function setPage(refreshRoom=false){
  if(!member||pendingGift())return;
  const selected=(['#outils-auteur','#parcours-billets'].includes(location.hash)?'parcours':location.hash.slice(1))||(params.get('abonnement')==='retour'?'abonnement':'');
  const carnetAccess=!wantsPreview&&!member.author&&member.companion;
  $('carnet-link').hidden=!carnetAccess;
  // A member account opens its ordinary pages, never the 3D room by default.
  const key=selected==='carnet'&&carnetAccess?'carnet':member.pseudo?(pages.includes(selected)&&selected!=='carnet'?selected:'parcours'):'profil';
  if(key==='carnet')openCarnet();else if(!carnetAccess)clearCarnet();
  // The actual voiced white-room + dojo film comes before the interactive Salon.
  // Keep only one 3D renderer active on mobile by opening the original scene first.
  if(member.author&&!wantsPreview&&!invitation&&(key==='salon'||key==='avatar')){
    let completed=false;
    try{completed=sessionStorage.getItem(originalIntroKey)==='done';}catch{}
    if(!completed&&params.get('intro')!=='terminee'){location.replace('/membres/intro-prive.html?salon=1');return;}
  }
  for(const name of pages){
    if(name!=='salon'&&name!=='avatar')$(name).hidden=name!==key;
    const link=$('tabs').querySelector('[href="#'+name+'"]');
    if(name===key)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
  const showAuthorTools=!wantsPreview&&key==='parcours'&&Boolean(member.author);
  $('author-entry').hidden=true;
  $('journey-admin').hidden=!showAuthorTools;
  $('outils-auteur').hidden=!showAuthorTools;
  const showBillets=!member.author&&key==='parcours';
  $('editeur-apercu').hidden=!wantsPreview;
  $('parcours-billets').hidden=!showBillets;
  $('journey-billets').hidden=!showBillets;
  if(showBillets&&location.hash==='#parcours-billets'){
    $('parcours-billets').open=true;
    requestAnimationFrame(()=>$('parcours-billets').scrollIntoView({block:'start'}));
  }
  $('admin-return').hidden=showAuthorTools||wantsPreview||!member.author;
  $('admin-sign-in').hidden=wantsPreview||Boolean(member.author);
  if(showAuthorTools&&location.hash==='#outils-auteur')requestAnimationFrame(()=>$('outils-auteur').scrollIntoView({block:'start'}));
  const roomOnly=key==='salon'||key==='avatar';
  $('salon-panels').hidden=roomOnly;
  updateLouise(roomOnly?'':member.author&&!wantsPreview?'author':'member');
  const showRoom=roomOnly&&Boolean(member.pseudo)&&!invitation&&!giftToken;
  $('salon').hidden=!showRoom;
  $('salon-layout').classList.toggle('has-panel',showRoom&&!roomOnly);
  const view=$('room').querySelector('chemins-salon');
  if(showRoom){
    if(!view||refreshRoom)void mountRoom().catch(()=>{
      if(!$('salon').hidden)note('Le salon n’a pas pu se charger. Recharge la page pour réessayer.');
    });
    if(view)view.openOptions(key==='avatar');
  }
  if(key!=='parcours')closeFilm();
  return key;
}
function openPanel(event){
  const link=event.target.closest('a[href^="#"]');
  if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(location.hash!==link.hash)history.pushState(null,'',link.hash);
  const key=setPage();
  if(key){
    const section=$(key==='avatar'?'salon':key),heading=section.querySelector('h2');
    heading.tabIndex=-1;heading.focus({preventScroll:true});section.scrollIntoView({block:'start'});
  }
}
$('tabs').addEventListener('click',openPanel);
$('photo-link').addEventListener('click',openPanel);
async function mountRoom(){
  await import('./salon-v27.js?v=eleven70&rev=rencontres1&ange=1');
  if(!member||$('salon').hidden)return;
  let view=$('room').querySelector('chemins-salon');
  if(!view){
    view=el('chemins-salon');view.toggleAttribute('salon-auteur',Boolean(member.author));view.setAttribute('scene','salon');
    view.addEventListener('avatar-ready',()=>updatePhoto(view));
    $('room').append(view);
  }
  const who=member.id;
  await view.configure(appearance,{memberKey:member.id,authenticated:!wantsPreview,author:member.author,salonLooks:member.salonLooks||{},saveCharacter:async(gender,studio)=>{
    if(member?.id!==who)throw Error('Ta session a changé.');
    const result=await api('salon-appearance',{gender,studio});
    if(result.gender!==gender||!result.studio)throw Error('L’enregistrement du personnage reste à confirmer.');
    if(member?.id===who){(member.salonLooks??={})[gender]=result.studio;if(gender===(member.gender||'homme'))member.studio=result.studio;}
  },savedStudio:member.studio||appearance,gender:member.gender||'homme',plus:true,privateURL:member.author?'/membre-atelier.html?auteur='+encodeURIComponent(member.author):'',change:draft=>{if(member?.id===who)appearance=draft;},save:async studio=>{
    if(member?.id!==who)throw Error('Ta session a changé.');
    const result=await api('avatar',{avatar:member.avatar,studio});
    if(!result.studio)throw Error('Le serveur n’a pas confirmé cet enregistrement.');
    if(member?.id===who){member.avatar=result.avatar;member.studio=result.studio;updatePhoto(view);}
  }});
  if(member?.id!==who||$('salon').hidden)return;
  updatePhoto(view);
  if(location.hash==='#avatar')view.openOptions();
}
function updatePhoto(view){
  if(!member||!view)return;
  const image=view.snapshot();
  if(image)$('photo').src=image;
}
function closeFilm(){playing='';const player=$('film-player');if(player.getAttribute('src')){player.pause();player.removeAttribute('src');player.load();}$('player-panel').hidden=true;}
function openFilm(film){
  closeFilm();playing=film.id;recorded=false;
  $('film-name').textContent=film.title;$('player-panel').hidden=false;
  const player=$('film-player');player.src=film.alternate||film.url;player.play().catch(()=>{});
  $('player-panel').scrollIntoView({behavior:'smooth',block:'center'});
}
function displayList(id,items,mode,empty){
  const parent=$(id);parent.replaceChildren();
  if(!items.length){parent.append(el('p',empty));return;}
  const list=el('ul');list.className='journey-links';list.setAttribute('role','list');
  for(const item of items){
    const li=el('li'),isFilm=mode==='video';
    const control=el(isFilm?'button':'a');
    if(isFilm){control.type='button';control.onclick=()=>openFilm(item);}
    else control.href=item.url;
    const mark=el('span',isFilm?'▷':'◇'),arrow=el('span','→');
    mark.className=arrow.className='journey-mark';
    mark.setAttribute('aria-hidden','true');arrow.setAttribute('aria-hidden','true');
    control.append(mark,el('span',item.title),arrow);
    li.append(control);list.append(li);
  }parent.append(list);
}
function sceneTile(scene){
  const link=el('a'),art=journeyArtwork(scene.id),image=el('span');
  link.href=scene.playURL||scene.url.replace(/^\/jeu\.html/,'/jeu');
  image.className='journey-tile-art';image.setAttribute('aria-hidden','true');
  if(art){
    image.style.backgroundImage='url("'+art.src+'")';
    if(art.crop){
      const [x,y,w,h]=art.crop;
      image.style.backgroundSize=(art.width/w*100)+'% '+(art.height/h*100)+'%';
      image.style.backgroundPosition=(x/(art.width-w)*100)+'% '+(y/(art.height-h)*100)+'%';
    }
  }
  const status=el('span',scene.playURL?(scene.tried?'Jeu essayé':'Jouable'):'Jeu en préparation');
  status.className='journey-stage-status';
  if(!scene.playURL)status.dataset.preparation='';
  link.append(image,el('span',scene.title),status);
  if(!scene.playURL)link.append(Object.assign(el('span',scene.excerptOpened?'Revoir l’extrait →':'Découvrir l’extrait →'),{className:'journey-excerpt-link'}));
  return link;
}
function renderJourney(){
  const j=member.journey;$('paths').replaceChildren();
  for(const path of ['I','II','III','IV','V']){
    const {stages,playable,tried}=pathJourney(path,j);
    const box=el('div');box.className='path';
    box.append(el('h3','Chemin '+path));
    const availability=el('p',playable===stages.length?'Tous les jeux sont jouables':
      playable?playable+' jeux jouables sur '+stages.length:'Chemin en préparation');
    availability.className='journey-availability';box.append(availability);
    if(playable){
      const count=el('p',tried?'Essais enregistrés : '+tried+' sur '+playable:'Aucun essai enregistré');
      count.className='journey-play-history';box.append(count);
    }else{
      const info=el('p','Les extraits sont déjà disponibles.');
      info.className='journey-play-history';box.append(info);
    }
    const tiles=el('div');tiles.className='journey-tiles';tiles.append(...stages.map(sceneTile));
    box.append(tiles);$('paths').append(box);
  }
  displayList('played',games.filter(x=>j.games.includes(x.id)),'game','Ton premier jeu apparaîtra ici dès que tu y auras joué.');
  displayList('watched',videos.filter(x=>j.videos.includes(x.id)),'video','Retrouve ici les vidéos découvertes pendant ton voyage.');
  displayList('films',videos,'video','');
}
function providerControls(providers){
  const panel=$('admin-providers');panel.replaceChildren();
  for(const [key,title,consoleURL] of [
    ['google','Google','https://console.cloud.google.com/auth/clients'],
    ['facebook','Facebook','https://developers.facebook.com/apps/']
  ]){
    const form=el('form');form.className='provider-form';
    form.append(el('h3',title));
    const state=el('p',providers[key]?'Application configurée.':'Application à connecter.');state.className='note';
    const link=el('a','Ouvrir la console '+title);link.href=consoleURL;link.target='_blank';link.rel='noopener noreferrer';
    const callback=el('p','Adresse de retour à autoriser dans la console ');callback.append(el('code',location.origin+base+'oauth/'+key+'/callback'));
    form.append(state,link,callback);
    for(const [name,label,type] of [['id','Identifiant de l’application','text'],['secret','Secret de l’application','password']]){
      const wrapper=el('label',label),input=el('input');input.name=name;input.type=type;input.required=true;
      input.autocomplete='off';input.spellcheck=false;input.maxLength=512;wrapper.append(input);form.append(wrapper);
    }
    const submit=el('button','Enregistrer '+title);submit.className='primary';form.append(submit);
    form.onsubmit=action(async()=>{
      const {providers}=await api('admin/providers',{provider:key,...Object.fromEntries(new FormData(form))});
      form.reset();providerControls(providers);note('Identifiants '+title+' enregistrés.');
    });panel.append(form);
  }
}
async function loadProviderOptions(){
  const response=await fetch(base+'options',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error('Les connexions externes sont momentanément indisponibles.');
  return (await response.json()).providers;
}
function previewControls(host,kind,plan,gender,fromProfile){
  const form=$('preview-controls').content.firstElementChild.cloneNode(true);
  form.elements.auteur.value=kind;form.elements.apercu.value=plan;
  form.elements.genre.value=gender;form.elements.retour.value=fromProfile?'profil':'admin';
  if(wantsPreview)form.action='/membre.html'+location.hash;
  host.replaceChildren(form);
}
async function refresh(){
  const previous=member, previousDraft=appearance;
  updateLouise('');
  // A plain account link is not an explicit visit to the Salon.
  const neutralEntry=!location.search&&!location.hash&&!giftToken&&!invitation;
  const signedInAuthor=!wantsPreview&&await confirmedAuthor();
  try{member=await api('me');}catch(e){if(e.status!==401)throw e;member=null;}
  const authorOnly=Boolean(authorEntry&&!preview);
  $('preview-notice').hidden=!preview;
  const fromProfile=params.get('retour')==='profil';
  $('leave-preview').href=fromProfile?'/membre.html?auteur='+encodeURIComponent(authorEntry)+'#profil':adminURL(authorEntry);
  if(preview){
    const paid=previewPlan==='abonne';
    $('preview-title').textContent='Aperçu · '+(previewGender==='femme'?(paid?'Femme abonnée':'Femme non abonnée'):(paid?'Homme abonné':'Homme non abonné'));
    previewControls($('preview-switch'),authorEntry,previewPlan,previewGender,fromProfile);
  }
$('author-previews').hidden=$('preview-subscriber').hidden=!member?.author;
  if(member?.author){
    $('preview-subscriber').href='/membre.html?auteur='+encodeURIComponent(member.author)+'&apercu=abonne&retour=profil';
    previewControls($('profile-preview-switch'),member.author,'abonne','homme',true);
  }
  $('preview-entry').hidden=!member?.author;
  if(member?.author)$('preview-entry').href='/membre.html?auteur='+encodeURIComponent(member.author)+'&apercu=non-abonne';
  const mustConfirm=pendingGift();
  $('gift-confirmation').hidden=!mustConfirm;
  $('photo-link').hidden=mustConfirm||!member?.pseudo;
  $('access-options').hidden=Boolean(member||authorOnly);$('tabs').hidden=!member||mustConfirm;
  $('auth').hidden=Boolean(member);$('member').hidden=!member||mustConfirm;$('logout').hidden=!member;
  $('admin-return').hidden=wantsPreview||(!member?.author&&!authorOnly&&!signedInAuthor);
  $('admin-return').href=adminURL(member?.author||authorEntry);
  const showAuthorEntry=neutralEntry&&!signedInAuthor&&!member?.author;
  $('author-entry').hidden=!showAuthorEntry;
  $('admin-sign-in').hidden=showAuthorEntry||wantsPreview||!$('admin-return').hidden;
  if(!member){
    clearJourneyPosts();
    $('room').replaceChildren();$('admin-providers').replaceChildren();
    $('photo').removeAttribute('src');appearance=null;
    if(!wantsPreview)disableJourneyTracking();
    if(authorOnly){
      $('auth').hidden=true;
      note('Ta session auteur a expiré. Rouvre ton administration pour accéder au salon.');
      return;
    }
    clearCarnet();
    $('invitation-auth').hidden=!invitation;
    $('gift-auth').hidden=!giftToken;
    mode(invitation&&!giftToken);
    const providers=await loadProviderOptions().catch(()=>({}));
    for(const key of ['google','facebook']){
      $(key).hidden=$(key).disabled=!providers[key];
      $(key).onclick=()=>preview?note('Quitte l’aperçu pour te connecter à un autre compte.'):location.assign(base+'oauth/'+key);
    }
    $('google').parentElement.hidden=!Object.values(providers).some(Boolean);
    if(new URLSearchParams(location.search).has('connexion'))note('Connexion interrompue. Tu peux réessayer.');
    return;
  }
  if(pendingGift()){
    clearCarnet();
    disableJourneyTracking();
    $('room').replaceChildren();
    $('gift-confirm-email').textContent=member.email;
    $('gift-confirm').focus();
    note('');
    return;
  }
  if(invitation&&member.pseudo&&!wantsPreview&&!giftToken&&location.hash!=='#carnet'){
    try{sessionStorage.removeItem('compagnon-apres-visite');}catch{}
    history.replaceState(null,'','/membre.html#abonnement');
    invitation=false;
  }
  if(!wantsPreview)enableJourneyTracking(member.id);
  $('provider-settings').hidden=!member.author;
  $('carnet-review-link').hidden=!member.author||wantsPreview;
  if(member.gender==='femme')$('photo').removeAttribute('src');else $('photo').src='/assets/membres/summer-man.webp';
  $('profile-form').elements.birth.required=!member.author;
  $('profile-form').elements.gender.required=!member.author&&(!member.pseudo||Boolean(member.gender));
  for(const k of ['name','pseudo','birth','gender'])$('profile-form').elements[k].value=member[k]||'';
  $('account-email').textContent=member.email;$('salon-name').textContent=[member.pseudo,member.age].filter(Boolean).join(' · ');
  $('plan-status').textContent=member.companion?(member.paidUntil?'Ton accès est ouvert jusqu’au '+new Date(member.paidUntil*1000).toLocaleDateString('fr-FR')+'.':'Ton accès Compagnon de route est offert.'):'Tu disposes des options gratuites.';
  $('portal').hidden=!member.portal;if(member.portal)$('portal').href=member.portal;
  $('subscribe').hidden=member.companion||Boolean(member.author);
  if(member.author)$('plan-status').textContent='Ton accès auteur comprend toutes les options de personnalisation.';
  $('offer-price').hidden=$('renewal').hidden=Boolean(member.author);
  const keepDraft=previous?.id===member.id && previous.gender===member.gender && JSON.stringify(previous.studio||previous.avatar)===JSON.stringify(member.studio||member.avatar);
  appearance=keepDraft&&previousDraft?previousDraft:normaliseStudio(member.studio,Boolean(member.author||member.companion),member.avatar,member.gender,{owner:Boolean(member.author)});renderJourney();if(previous?.id&&previous.id!==member.id){clearCarnet();clearJourneyPosts();}setPage(true);
  if(member.author){
    const expected=member;
    void loadProviderOptions().then(providers=>{
      if(member===expected)providerControls(providers);
    }).catch(()=>{
      if(member===expected)$('admin-providers').textContent='Les réglages de connexion sont momentanément indisponibles.';
    });
  }
  note(member.pseudo||location.hash==='#carnet'?'':'Choisis ton pseudo, ton genre et ta date de naissance pour créer ton avatar.');
}
$('invitation-switch').onclick=()=>chooseAccess(!signup);
function chooseAccess(value){mode(value);closeMenu();$('email').focus();}
$('gift-confirm').onclick=action(async()=>{
  if(!pendingGift())return;
  await api('carnet/claim',{token:giftToken,confirmed:true});
  try{sessionStorage.removeItem(giftKey);}catch{}
  giftToken='';
  history.replaceState(null,'','/membre.html#carnet');
  await refresh();
  note('Inscription confirmée. Bienvenue dans ton carnet de route.');
});
$('gift-signup').onclick=()=>chooseAccess(!signup);
$('choose-login').onclick=()=>chooseAccess(false);$('choose-signup').onclick=()=>chooseAccess(true);
$('auth-form').onsubmit=action(async e=>{if(preview){note('Quitte l’aperçu pour te connecter à un autre compte.');return;}const form=e.target;await api(signup?'signup':'login',Object.fromEntries(new FormData(form)));form.reset();await refresh();});
$('logout').onclick=action(async()=>{
  if(wantsPreview){await api('logout',{});closeFilm();await refresh();note('Le membre de démonstration est déconnecté.');return;}
  if(member?.author){
    const kind=member.author;
    await logoutAuthor(kind);disableJourneyTracking();location.replace(adminURL(kind));return;
  }
  await api('logout',{});disableJourneyTracking();closeFilm();await refresh();
});
$('profile-form').onsubmit=action(async e=>{await api('profile',Object.fromEntries(new FormData(e.target)));await refresh();note('Ton profil est enregistré.');});
$('import').onclick=action(async()=>{if(wantsPreview){note('Dans cet aperçu, le parcours de démonstration démarre à zéro.');return;}const found=importDeviceJourney();await api('journey',{memberId:member.id,...found});member.journey=mergeJourney(member.journey,found);renderJourney();note(Object.values(found).some(x=>x.length)?'Le parcours de cet appareil a été ajouté à ton parcours.':'Aucune ancienne étape enregistrée sur cet appareil.');});
$('portal').addEventListener('click',e=>{if(preview){e.preventDefault();note('Sur un compte réel, ce lien ouvre la gestion de l’abonnement.');}});
$('subscribe').onclick=action(async()=>{const result=await api('checkout',{});location.assign(result.url);});
$('close-player').onclick=closeFilm;
$('film-player').addEventListener('error',()=>{const f=videos.find(x=>x.id===playing);if(!f)return;const player=$('film-player');if(f.alternate&&player.src===f.alternate){player.src=f.url;player.play().catch(()=>{});}else note('Cette vidéo est momentanément indisponible.');});
$('film-player').addEventListener('timeupdate',async()=>{const p=$('film-player');if(!member||recorded||!playing||p.paused||p.currentTime<.5||document.hidden)return;recorded=true;const id=playing,uid=member.id;try{await api('journey',{memberId:uid,videos:[id]});if(member?.id===uid){member.journey=mergeJourney(member.journey,{videos:[id]});renderJourney();}}catch{if(playing===id)recorded=false;}});
window.addEventListener('hashchange',()=>setPage());
window.addEventListener('pagehide',()=>{updateLouise('');clearCarnet();clearJourneyPosts();});
window.addEventListener('pageshow',e=>{if(e.persisted)void openSpace();});
async function start(){
  await refresh();
  if(member&&!wantsPreview&&new URLSearchParams(location.search).get('abonnement')==='retour'){
    history.replaceState(null,'','/membre.html#abonnement');setPage();
    for(let attempt=0;attempt<5&&!member?.companion;attempt++){
      note('Stripe confirme ton abonnement…');await new Promise(r=>setTimeout(r,2200));if(!member)return;await refresh();
    }
    note(member?.companion?'Bienvenue, Compagnon de route.':'Confirmation en attente. Retrouve ton statut dans Mon abonnement.');
  }
}
let opening=false;
async function openSpace(){
  if(opening)return;
  opening=true;
  const retry=$('retry-opening');
  retry.hidden=true;
  note('Ouverture de ton espace…');
  try{
    await start();
  }catch(error){
    note(error.status===503?error.message:'La connexion au salon a été interrompue.');
    if(authorEntry){
      $('admin-return').href=adminURL(authorEntry);
      $('admin-return').hidden=false;
    }
    retry.hidden=false;
  }finally{
    opening=false;
  }
}
let journeyPostsMember='';
function clearJourneyPosts(){
  journeyPostsMember='';
  $('parcours-billets').open=false;
  $('parcours-billets-content').replaceChildren();
}
$('parcours-billets').addEventListener('toggle',async()=>{
  const details=$('parcours-billets'),target=$('parcours-billets-content');
  if(!details.open||details.hidden||!member||member.author||journeyPostsMember===member.id)return;
  const id=member.id,instance=el('div','Ouverture de tes billets…');
  journeyPostsMember=id;target.replaceChildren(instance);
  try{
    const {mountMemberPosts}=await import('./carnet-ui.js?v=louise-billets');
    await mountMemberPosts(instance,({path,data})=>{
      if(member?.id!==id||!target.contains(instance))throw Error('Le compte a changé.');
      return api(path,data);
    },{preview:wantsPreview});
  }catch(error){
    if(!target.contains(instance))return;
    journeyPostsMember='';instance.textContent=error.message||'Rouvre cette rubrique pour réessayer.';
  }
});
$('retry-opening').addEventListener('click',openSpace);
void openSpace();
