(function(){
 'use strict';
 const data=window.TreizeUpcomingData,core=window.TreizeUpcomingCore;
 if(!data||!core)return;
 const h=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
 const button=(text,fn)=>{const el=h('button','upcoming-button',text);el.type='button';el.onclick=fn;return el;};
 const link=(text,url)=>{const el=h('a','upcoming-button',text);el.href=url;return el;};
 // Only pair each recording with its own published text.
 const recordings=Object.freeze({
  'jouable-1-1':['marmousets-marianne-v1.mp3','Les Marmousets','1 min 38'],
  'jouable-2-1':['lycee-marianne-v1.mp3','Le départ du lycée','2 min 18'],
  'jouable-3-1':['barcelone-marianne-v1.mp3','Barcelone','1 min 47'],
  'jouable-4-1':['le-ciel-marianne-v1.mp3','Le ciel s’est refermé','1 min 28'],
  'jouable-5-1':['amitie-marianne-v1.mp3','L’amitié retrouvée','2 min 52'],
  'jouable-manifestation':['camarades-marianne-v1.mp3','Camarades !','3 min 28'],
  'jouable-5-2':['prison-marianne-v1.mp3','Un fil entre les barreaux','2 min 51'],
  'jouable-6-1':['alchimiste-marianne-v1.mp3','L’alchimiste','1 min 27'],
  'jouable-7-1':['papillons-marianne-v1.mp3','Les fruits des papillons','1 min 51'],
  'jouable-11-1':['san-salvador-louise-v1.mp3','La prière à deux voix','1 min 22'],
  'jouable-cyrano':['cyrano-marianne-v1.mp3','Des lettres à travers le mur','1 min 49'],
  'jouable-rencontre':['rencontre-marianne-v1.mp3','Tu veux bien t’occuper de moi ?','2 min 25'],
  'demenagement':['rue-vaneau-louise-v1.mp3','Le déménagement','1 min 35'],
  'stoppub':['stoppub-marianne-v1.mp3','À vos marqueurs !','3 min 16'],
  'frontiere':['frontiere-marianne-v1.mp3','La frontière','3 min 24'],
  'traitre':['traitre-marianne-v1.mp3','Naissance d’un traître','1 min 52'],
  'rire':['alchimiste-marianne-v1.mp3','L’alchimiste','1 min 27'],
  'peguy':['papillons-marianne-v1.mp3','Les fruits des papillons','1 min 51'],
 });
 function audioFor(scene){
  if(!Object.hasOwn(recordings,scene.id))return null;
  const [file,title,time]=recordings[scene.id];
  const reading=h('section','lecture-audio');
  reading.dataset.source='/assets/lectures/'+file;
  reading.setAttribute('aria-label','Lecture audio : '+title);
  const control=button('',null);control.className='lecture-toggle';control.hidden=true;
  const id='lecture-'+scene.id+'-lecteur';control.setAttribute('aria-controls',id);control.setAttribute('aria-expanded','false');
  control.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2M4 13h3v6H6a2 2 0 0 1-2-2zm16 0h-3v6h1a2 2 0 0 0 2-2z"/></svg><span>Écouter le texte</span>';
  const player=h('div','lecture-player');player.id=id;player.hidden=true;
  const audio=h('audio');audio.controls=true;audio.preload='none';audio.setAttribute('aria-label',title+' · Voix de Louise');
  const status=h('p');status.setAttribute('role','status');
  player.append(audio,status);reading.append(control,h('small','', 'Voix de Louise · '+time),player);
  return reading;
 }
 let dialog=null,current=null,opener=null,previousOverflow='',dismiss=null,pendingAction=null;
 function stopHiddenReading(pane){
  const audio=pane?.querySelector('.lecture-player audio');
  if(audio){audio.dispatchEvent(new Event('tda-lecture-hide'));audio.pause();}
 }

 const panes=new Map();
 function registerRoutes(){if(!window.TreizeMiniAtlas)return;for(const [id,r] of Object.entries(data.routes)){const points=r.points.map(p=>p.slice());if(r.destination)points.destination=r.destination;window.TreizeMiniAtlas.routes['upcoming-'+id]=points;}}
 registerRoutes();
 function mapPanel(scene,individual=true){
  const route=scene.routeData||data.routes[scene.route],section=h('section','upcoming-map-panel');
  const itinerary=individual?h('div'):section;
  const people=h('div','upcoming-character-map');
  const scopedUrl=new URL(scene.atlasUrl||'carte.html',location.href);
  scopedUrl.searchParams.set('scene',scene.id);
  scopedUrl.searchParams.set('vue','personnages');
  const full=link('Agrandir la carte des personnages',scopedUrl.href);
  if(individual){
    const tabs=h('div','ap-tabs');
    tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Cartes du récit');
    for(const [key,label,panel] of [['chemins','Les chemins',itinerary],['personnages','Personnages',people]]){
      const tab=h('button','',label);tab.type='button';tab.setAttribute('role','tab');
      panel.id='carte-'+scene.id+'-'+key;tab.id=panel.id+'-onglet';
      tab.setAttribute('aria-controls',panel.id);panel.setAttribute('aria-labelledby',tab.id);
      panel.setAttribute('role','tabpanel');tabs.append(tab);
    }
    section.append(tabs,itinerary,people);
    const select=window.TreizeCartesPersonnages.bindTabs(tabs,itinerary,people,active=>{
      if(active&&!people.firstChild){
        window.TreizeCartesPersonnages.mount(people,scene);
        people.append(full);
      }
    });
    section.showRoute=()=>select(0);
    section.showRoute();
  }
  if(!route){
    itinerary.append(link('Ouvrir la carte des chemins',scene.atlasUrl||'carte.html'));
    return section;
  }
  const routeKey='upcoming-'+scene.route;
  if(window.TreizeMiniAtlas){const points=route.points.map(p=>p.slice());if(route.destination)points.destination=route.destination;window.TreizeMiniAtlas.routes[routeKey]=points;}
  itinerary.append(h('h3','',route.title));
  const map=h('div','mini-atlas-map');map.dataset.route=routeKey;map.dataset.maxZoom=route.zoom;
  map.setAttribute('role','img');map.setAttribute('aria-label',route.title+' : '+route.points.map(p=>p[0]).join(' → '));
  const list=h('ol','upcoming-stops');route.points.forEach(p=>list.append(h('li','',p[0])));
  if(route.destination)list.append(h('li','',route.destination[0]));
  itinerary.append(map,list,h('p','upcoming-caption',route.caption),h('p','upcoming-caption','Repères du récit reliés schématiquement, sans trace GPS.'));
  if(!individual)section.append(full);
  return section;
 }
 function prepareDialog(){
  if(dialog)return;
  dialog=h('dialog','upcoming-reader');dialog.id='upcomingReader';dialog.setAttribute('aria-labelledby','upcomingReaderTitle');
  const bar=h('header','upcoming-bar'),heading=h('div');heading.append(h('p','upcoming-eyebrow','Les Treize Chemins'),h('h2','', ''));
  heading.querySelector('h2').id='upcomingReaderTitle';
  bar.append(heading,button('Fermer ✕',()=>dialog.close()));
  dialog.append(bar,h('div','upcoming-panes'));document.body.append(dialog);
  dialog.addEventListener('close',()=>{document.body.style.overflow=previousOverflow;opener?.focus?.({preventScroll:true});const action=pendingAction||dismiss;pendingAction=null;dismiss=null;action?.();});
 }
 function leaveScene(id,action){if(!dialog?.open||current!==id)return false;pendingAction=action;dialog.close();return true;}
 function makePane(scene){
  const pane=h('article','upcoming-pane');pane.dataset.upcomingScene=scene.id;
  const intro=h('div','upcoming-intro'),art=h('div','upcoming-art');if(scene.art){Object.assign(art.style,core.artStyle(scene));art.setAttribute('role','img');art.setAttribute('aria-label','Vignette de '+scene.title);}
  const summary=h('div','upcoming-summary');summary.append(h('span','upcoming-status',scene.readingOnly?'Extrait accessible à tous':(scene.playable||core.isAvailable(scene))?'Jeu disponible':'Travail en cours'),h('p','upcoming-place',scene.place),h('p','upcoming-lead',scene.textTitle?'Lire et écouter « '+scene.textTitle+' »':scene.lead),h('p','upcoming-caption',scene.readingOnly?'Lisez l’extrait sans avoir à jouer. Les étapes du jeu gardent leur ordre.':(scene.playable||core.isAvailable(scene))?'Explorez le texte, les personnages et les lieux, puis ouvrez l’onglet Le jeu.':'Le texte et les personnages sont à découvrir dès maintenant. Le jeu se prépare.'));
  if(scene.art)intro.append(art);else intro.classList.add('upcoming-intro--text-only');
  intro.append(summary);pane.append(intro);
  const tabs=h('div','upcoming-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Découvrir '+scene.title);
  const panels=h('div','upcoming-panels');
  const labels=[['text','Le texte'],['people','Les personnages'],['map','La carte']];
  if(!scene.noGame)labels.push(['game','Le jeu']);
  function select(key,focus=false){
   for(const t of tabs.children){const selected=t.dataset.tab===key;t.setAttribute('aria-selected',String(selected));t.tabIndex=selected?0:-1;if(selected&&focus)t.focus();}
   for(const p of panels.children){p.hidden=p.dataset.panel!==key;if(p.hidden)stopHiddenReading(p);}
   if(key==='people'||key==='game'){
    const panel=panels.querySelector('[data-panel="'+key+'"]');
    window.TreizeAtlasPersonnages.mountRoster(panel,scene.id,scene.chapter,key==='game');
   }
   if(key==='map'){const panel=panels.querySelector('[data-panel="map"]');if(!panel.firstChild)panel.append(mapPanel(scene));else panel.firstChild.showRoute();window.TreizeMiniAtlas?.mount();}
  }
  labels.forEach(([key,label],i)=>{
   const tab=button(label,()=>select(key));tab.dataset.tab=key;tab.id='upcoming-'+scene.id+'-tab-'+key;tab.setAttribute('role','tab');tab.setAttribute('aria-controls','upcoming-'+scene.id+'-'+key);
   tab.onkeydown=e=>{let n=null;if(e.key==='ArrowRight')n=(i+1)%labels.length;if(e.key==='ArrowLeft')n=(i+labels.length-1)%labels.length;if(e.key==='Home')n=0;if(e.key==='End')n=labels.length-1;if(n!==null){e.preventDefault();select(labels[n][0],true);}};
   tabs.append(tab);
   const panel=h('section','upcoming-panel');panel.dataset.panel=key;panel.id='upcoming-'+scene.id+'-'+key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);panel.tabIndex=0;
   if(key==='text'){
    if(scene.textTitle)panel.append(h('h3','upcoming-reading-title',scene.textTitle));
    panel.append(h('p','upcoming-source',scene.reference||'Extrait du manuscrit · Chapitre '+scene.chapter+' — '+scene.chapterTitle));
    const reading=audioFor(scene);if(reading)panel.append(reading);
    const prose=h('div','upcoming-prose');scene.paragraphs.forEach(p=>prose.append(h('p','',p)));panel.append(prose);window.TreizeAtlasPersonnages?.linkPeople(prose,scene.id,scene.textChapter||scene.chapter);
    if(scene.id==='demenagement')panel.append(link('Jouer le déménagement',scene.game.url));
    else if(scene.storyGame)panel.append(link('Jouer cette scène',scene.storyGame));
    else if(scene.renderGame){if(!scene.readingOnly)panel.append(button('Jouer cette scène',()=>select('game',true)));}
    else if(core.isAvailable(scene))panel.append(link('Jouer cette scène',scene.game.url));
   }
   if(key==='game'&&scene.renderGame)scene.renderGame(panel,{leave:action=>leaveScene(scene.id,action),showTab:key=>select(key)});
   else if(key==='game'&&core.isAvailable(scene)){
    panel.append(h('span','upcoming-status','Jeu disponible'),h('h3','',scene.game.goal));
    const rules=h('ol','upcoming-rules');scene.game.rules.forEach(r=>rules.append(h('li','',r)));
    panel.append(rules,h('p','upcoming-caption',scene.id==='demenagement'?'Joystick ou flèches dans la rue · Tactile ou souris pour les livres.':'Exploration libre · Tactile, souris et clavier. La cinématique peut être passée.'),link(scene.id==='stoppub'?'Jouer à À vos marqueurs ! →':'Jouer à cette scène →',scene.game.url));
   }
   else if(key==='game'){
    panel.append(h('span','upcoming-status','Travail en cours'),h('h3','',scene.game.goal));
    const rules=h('ol','upcoming-rules');scene.game.rules.forEach(r=>rules.append(h('li','',r)));
    panel.append(rules,h('p','upcoming-caption','Durée envisagée : '+scene.game.duration+'. Commandes prévues pour le tactile, la souris et le clavier.'),link('Découvrir le futur jeu',scene.game.url));
   }
   panels.append(panel);
  });
  pane.append(tabs,panels);
  const nav=h('nav','upcoming-scene-nav');nav.setAttribute('aria-label','Parcourir les scènes');
  const adjacent=scene.playable?{previous:null,next:null}:core.neighbours(data,scene.id);
  if(adjacent.previous)nav.append(button('← '+adjacent.previous.title,()=>open(adjacent.previous.id)));
  if(adjacent.next)nav.append(button(adjacent.next.title+' →',()=>open(adjacent.next.id)));else nav.append(button('Revenir aux chemins',()=>dialog.close()));
  pane.append(nav);pane.select=select;select('text');return pane;
 }
 function open(id,tab='text'){
  const scene=core.scene(data,id);if(!scene)return false;
  dismiss=null;pendingAction=null;
  prepareDialog();current=id;
  if(!panes.has(id)){const pane=makePane(scene);panes.set(id,pane);dialog.querySelector('.upcoming-panes').append(pane);pane.dispatchEvent(new Event('tda-lecture-ready',{bubbles:true}));}
  for(const [key,pane] of panes){pane.hidden=key!==id;if(pane.hidden)stopHiddenReading(pane);}
  document.getElementById('upcomingReaderTitle').textContent=(scene.noGame?'Extrait':'Chemin '+scene.path)+' · '+scene.title;
  if(!dialog.open){opener=document.activeElement;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.showModal();}
  panes.get(id).select(['text','people','map','game'].includes(tab)?tab:'text');dialog.scrollTop=0;
  dialog.querySelector('.upcoming-bar button').focus({preventScroll:true});return true;
 }
 function openScene(scene,{onDismiss=null,tab='text'}={}){
  prepareDialog();
  if(dialog.open&&current===scene.id)return dialog;
  stopHiddenReading(panes.get('playable'));panes.get('playable')?.remove();
  const pane=makePane(scene);panes.set('playable',pane);dialog.querySelector('.upcoming-panes').append(pane);
  pane.dispatchEvent(new Event('tda-lecture-ready',{bubbles:true}));
  current=scene.id;dismiss=onDismiss;pendingAction=null;
  for(const p of panes.values()){p.hidden=p!==pane;if(p.hidden)stopHiddenReading(p);}
  document.getElementById('upcomingReaderTitle').textContent=(scene.noGame?'Extrait':'Chemin '+scene.path)+' · '+scene.title;
  if(!dialog.open){opener=document.activeElement;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.showModal();}
  pane.select(['text','people','map','game'].includes(tab)?tab:'text');dialog.scrollTop=0;
  dialog.querySelector('.upcoming-bar button').focus({preventScroll:true});return dialog;
 }
 function mount(host=document.getElementById('boardTargets')){
  if(!host||host.querySelector('[data-upcoming-path]'))return;
  for(const path of data.paths){
   const group=h('div','board-target chapter-featured step-chapters upcoming-path');group.dataset.upcomingPath=path.id;group.dataset.chemin=String(path.number);group.id='chemin-'+path.id.toLowerCase();group.setAttribute('role','group');group.setAttribute('aria-label','Chemin '+path.id+(path.scenes.some(id=>core.isAvailable(core.scene(data,id)))?' · Jeu disponible':' · Jeux en préparation'));
   const ready=path.scenes.map(id=>core.scene(data,id)).filter(core.isAvailable);
   const main=button('',()=>open(path.scenes[0]));main.className='chapter-card-main';
   main.append(h('span','chapter-card-kicker','CHEMIN '+path.id),h('span','chapter-availability',ready.length?ready.length+' jeu'+(ready.length>1?'x disponibles':' disponible'):'Travail en cours'));
   const row=h('div','chapter-card-route');
   for(const id of path.scenes){const scene=core.scene(data,id),tile=button('',()=>open(id));tile.className='chapter-part-label chapter-literary-part upcoming-tile';tile.dataset.sceneArt=id;tile.dataset.gameAvailable=String(core.isAvailable(scene));tile.dataset.upcomingOpen=id;tile.setAttribute('aria-label',scene.title+(core.isAvailable(scene)?' · Jeu disponible · Lire et jouer':' · Travail en cours · Lire et découvrir'));Object.assign(tile.style,core.artStyle(scene));tile.append(h('span','chapter-part-title',scene.title));if(Object.hasOwn(recordings,id))tile.append(h('span','chapter-part-audio','Lecture audio'));row.append(tile);}
   group.append(main,row,h('p','chapter-card-status',ready.length?ready.map(s=>s.title).join(' · ')+' · Autres jeux en préparation':'Jeux en préparation · Textes, personnages et cartes disponibles'));
   host.append(group);
   const interlude=h('div','upcoming-board-map');interlude.append(h('h3','',path.id==='IV'?'Les lieux du chemin IV · Rue Vaneau':'Les lieux du chemin V · De Plaisance à Vaneau'));
   const scene=core.scene(data,path.id==='IV'?'demenagement':'traitre');interlude.append(mapPanel(scene,false));host.append(interlude);
  }
  window.TreizeMiniAtlas?.mount();
 }
 window.TreizeCheminsEnCours={mount,open,openScene,mapPanel};
 mount();
 const params=new URLSearchParams(location.search);if(params.has('scene'))open(params.get('scene'),params.get('vue')||'text');
})();
