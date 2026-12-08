/* Les chemins jouables partagent le lecteur à quatre onglets des chemins IV et V.
 * Les moteurs, quiz, sessions et sauvegardes restent gérés par leurs contrôleurs. */
(function(root){
 'use strict';
 const titles=['Les Marmousets','Le départ du lycée','Barcelone','Sarajevo','Le danseur','Camarades !','La prison','Cyrano','Tu veux bien t’occuper de moi ?'];
 const crops=[[68,148,343,340],[435,148,334,340],[789,148,343,340],[68,540,343,337],[431,540,337,337],[789,540,343,337],[68,929,341,355],[430,929,337,355],[789,929,343,355]];
 const art=index=>({src:'assets/perf/board/scene-cards-v1.webp',width:1199,height:1312,crop:crops[index]});
 const narrator=()=>root.TreizeUpcomingData?.profiles?.ahmed;
 const character=id=>root.TreizeUpcomingData?.profiles?.[id];
 function profiles(stage,extra=[]){
  const result=narrator()?[narrator()]:[];
  for(const p of stage?.workshops||[])result.push(character(p.id)||p);
  for(const name of stage?.characters||[])if(!result.some(p=>p.name===name)){
   const p=Object.values(root.TreizeUpcomingData?.profiles||{}).find(p=>p.name===name);
   result.push(p||{name,role:'Au lycée de La Roche-sur-Foron',paragraphs:['Il poursuit Ahmed après son arrivée dans la cour du lycée au volant de la voiture de sa mère. La course se termine au bord de l’A410.']});
  }
  for(const p of extra)if(p&&!result.some(existing=>existing.name===p.name))result.push(p);
  return result;
 }
 function route(stage){
  if(!stage?.coordinates)return undefined;
  return {title:stage.city,points:[[stage.city,...stage.coordinates]],zoom:12,caption:stage.history||'Repère du récit ; coordonnées indicatives.'};
 }
 function gamePanel(options={}){
  return (panel,{leave})=>{
   const h=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text!==undefined)el.textContent=text;return el;};
   const quiz=options.inlineQuiz;
   let answered=!quiz,committed=false;
   panel.append(h('h3','',options.gameTitle||'À vous de jouer'));
   panel.append(h('p','upcoming-caption',options.gameText||'Lancez le jeu de cette scène. Votre progression et vos points sont conservés.'));
   const launch=h('button','upcoming-button','Jouer →');launch.type='button';launch.disabled=!answered;
   if(quiz&&Array.isArray(quiz.options)){
    const group=h('section','upcoming-quiz');group.setAttribute('aria-label','Quiz du chapitre');
    group.append(h('h3','',quiz.question));
    quiz.options.forEach((text,index)=>{
     const choice=h('button','upcoming-button',String.fromCharCode(65+index)+' · '+text);choice.type='button';
     choice.onclick=()=>{
      if(answered||committed)return;
      answered=true;quiz.onAnswer?.(index);
      for(const b of group.querySelectorAll('button'))b.disabled=true;
      group.append(h('p','upcoming-caption',index===quiz.correct?'Bonne réponse. Le jeu est prêt.':'Réponse enregistrée. Vous pourrez réessayer après le jeu.'));
      launch.disabled=false;
     };
     group.append(choice);
    });panel.append(group);
   }
   launch.onclick=()=>{if(!answered||committed)return;committed=true;leave(()=>options.onChallenge?.());};
   const actions=h('div','upcoming-game-actions');actions.append(launch);
   if(options.onSkip){
    const skip=h('button','upcoming-button','Passer le défi sans points →');skip.type='button';
    skip.onclick=()=>{if(committed)return;committed=true;leave(options.onSkip);};actions.append(skip);
   }
   panel.append(actions);
  };
 }
 function stageScene(n,plateau=1){
  const stage=root.TreizeEscale?.getStage(n,plateau);
  if(!stage||n<1||n>5&&![6,7,11].includes(n))return null;
  const index=n===5&&plateau===2?6:n-1;
  return {id:'jouable-'+n+'-'+plateau,path:n<=3?'I':index===6?'III':'II',title:n<=5?titles[index]:stage.passage.scene,
   chapter:stage.passage.chapter,chapterTitle:stage.passage.title,
   reference:'Extrait du chapitre '+Number(stage.passage.chapter)+' — « '+stage.passage.title+' »'+(stage.passage.pageLabel?' · '+stage.passage.pageLabel:''),
   place:stage.city+' · '+stage.area,lead:stage.passage.scene,
   paragraphs:stage.passage.quote.split(/\n\s*\n/),profiles:profiles(stage),
   route:'jouable-'+n+'-'+plateau,routeData:route(stage),atlasUrl:'carte.html?niveau='+n+'&plateau='+plateau,
   art:n<=5?art(index):null,playable:true};
 }
 function readingGate(panel){
  const note=document.createElement('p');note.className='upcoming-caption';
  note.textContent='Ce jeu se débloque en suivant les étapes précédentes. Le texte, les personnages et la carte restent accessibles.';
  panel.append(note);
 }
 function openStage(n,options={}){
  const scene=stageScene(n,Number(options.plateau)||1);if(!scene)return null;
  scene.noGame=Boolean(options.noGame)||n>5;
  scene.readingOnly=Boolean(options.readingOnly)||scene.noGame;
  scene.renderGame=scene.readingOnly?readingGate:gamePanel(options);
  return root.TreizeCheminsEnCours.openScene(scene,{onDismiss:options.onDismiss});
 }
 function openRendezvous(info,standalone=false){
  const index=info.id==='manifestation'?5:info.id==='cyrano'?7:8;
  const paris=root.TreizeUpcomingData?.routes?.paris;
  const stage=info.id==='rencontre'?root.TreizeEscale?.getStage(5):null;
  const sceneRoute=info.id==='cyrano'?route(root.TreizeEscale?.getStage(5,2)):paris;
  if(info.id==='cyrano'&&sceneRoute)sceneRoute.caption='Strasbourg · Repère au centre de la ville.';
  const ids=info.id==='cyrano'?['cedric']:
   info.id==='rencontre'?['elodie','thibault','pauline','baptiste','marianne']:['julie'];
  const extra=ids.map(character);
  const scene={id:'jouable-'+info.id,path:index===5?'II':'III',title:titles[index],
   chapter:info.chapter,chapterTitle:info.chapterTitle,place:info.place,lead:info.lead||info.title,
   paragraphs:info.paragraphs,profiles:profiles(stage,extra),route:'jouable-'+info.id,
   routeData:sceneRoute,atlasUrl:'carte.html',art:art(index),playable:true,readingOnly:Boolean(info.readingOnly),noGame:Boolean(info.noGame),
   storyGame:standalone?root.TreizeAtlasPersonnages?.storyById.get('jouable-'+info.id)?.game:null,
   renderGame:info.readingOnly?readingGate:standalone?panel=>{
     const action=root.TreizeAtlasPersonnages?.excerptLink(scene.id);
     if(action)panel.append(action);
   }:gamePanel(info)};
  return root.TreizeCheminsEnCours.openScene(scene);
 }
 root.TreizeUnifiedReader={stageScene,gamePanel,openStage,openRendezvous};
 if(root.document){
  const directory=root.document.querySelector?.('.voyage-audios');
  directory?.addEventListener('click',event=>{
   if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
   const item=event.target.closest('a[data-lecture-voyage]');
   if(!item||!directory.contains(item))return;
   const key=item.dataset.lectureVoyage;
   let result;
   if(/^(?:1|2|3|4|5|6|7|11)$/.test(key))result=openStage(Number(key),{noGame:true});
   else if(key==='prison')result=openStage(5,{plateau:2,noGame:true});
   else if(['manifestation','cyrano','rencontre'].includes(key)){
    const info=root.TreizeRendezVous?.readingInfo(key);
    if(info)result=openRendezvous({...info,readingOnly:true,noGame:true});
   }else if(['stoppub','frontiere','traitre','demenagement','rire','peguy'].includes(key))result=root.TreizeCheminsEnCours?.open(key,'text');
   if(result)event.preventDefault();
  });
 }
 const excerpt=root.location?new URLSearchParams(root.location.search).get('extrait'):null;
 if(excerpt==='2')openStage(2,{noGame:true});
 if(excerpt==='prison')openStage(5,{plateau:2,noGame:true});
 if(['manifestation','cyrano','rencontre'].includes(excerpt)){
  const info=root.TreizeRendezVous?.readingInfo(excerpt);
  if(info)openRendezvous(info,true);
 }
 if(root.TreizeEscale&&root.TreizeCheminsEnCours?.openScene){
  const original=root.TreizeEscale.openReader;
  root.TreizeEscale.openReader=function(n,options={}){return n>=1&&n<=5?openStage(n,options):original(n,options);};
 }
})(globalThis);
