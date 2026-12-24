(function(){
 'use strict';
 const data=window.TreizeUpcomingData;if(!data||typeof map==='undefined'||!window.L)return;
 // These use the existing published Atlas coordinates, not new GPS claims.
 const explicit=new URLSearchParams(location.search).get('playlang');
 const locale=['fr','en','es'].includes(explicit)?explicit:location.pathname.split('/')[1],li=locale==='en'?1:locale==='es'?2:0;
 const T=(fr,en,es)=>[fr,en,es][li];
 const point=(id,label)=>{const p=DATA.find(p=>p.id===id);if(!p)throw new Error('Repère atlas absent : '+id);return [label||p.lieu,Number(p.latitude),Number(p.longitude)];};
 const cityCaption=T('Repère de localité approximatif. L’adresse précise de la scène n’est pas localisée.','Approximate town location. The exact address of the scene is not mapped.','Ubicación aproximada de la localidad. No se sitúa la dirección exacta de la escena.');
 const publicGame=(path,title,points,zoom,url,caption=cityCaption)=>({path,title,gameUrl:url,routeData:{points,zoom,caption},status:'ready',game:{status:'ready'}});
 const rep=data.routes.republique.points[0];
 const paris=data.routes.paris.points[0];
 const games={
  marmousets:publicGame('I','Les Marmousets',[point('L03-003','Ferney-Voltaire')],12,'/arcade-marmousets'),
  a410:publicGame('I',T('Le départ du lycée','Leaving school','La salida del instituto'),[point('L01-000','La Roche-sur-Foron')],12,'/arcade-a410'),
  catalogne:publicGame('I','Plaça de Catalunya',[point('A01',T('Barcelone · place de Catalogne','Barcelona · Plaça de Catalunya','Barcelona · Plaça de Catalunya'))],13,'/arcade-catalogne-3d'),
  bosnie:publicGame('II','Sarajevo',[point('A02','Sarajevo')],12,'/sarajevo-v31/'),
  danse:publicGame('II',T('Le danseur','The Dancer','El bailarín'),[point('P01','Paris · place des Fêtes')],14,'/jeu-danse'),
  manifestation:publicGame('II',T('Camarades !','Comrades!','¡Camaradas!'),[[T('Paris · place de la République','Paris · Place de la République','París · plaza de la República'),rep[1],rep[2]]],14,'/jeu-manifestation',T('Le récit part de République vers Bastille. Repère du départ, sans tracé de manifestation.','The narrative begins at République and heads towards Bastille. Departure point, not a mapped march.','El relato parte de República hacia Bastilla. Punto de partida, sin trazado de la manifestación.')),
  yoyo:publicGame('III',T('Un fil entre les barreaux','A Thread Between the Bars','Un hilo entre los barrotes'),[point('A05','Strasbourg')],12,'/jeu-yoyo'),
  cyrano:publicGame('III','Cyrano',[point('A05','Strasbourg')],12,'/jeu-cyrano-bd'),
  rencontre:publicGame('III',T('Tu veux bien t’occuper de moi ?','Will you look after me?','¿Quieres cuidar de mí?'),[[T('Paris · repère de ville','Paris · city reference','París · referencia de ciudad'),paris[1],paris[2]]],11,'/jeu-rencontre'),
  stoppub:publicGame('IV',T('À vos marqueurs !','Get Your Markers Ready!','¡Preparad los rotuladores!'),data.routes.republique.points,data.routes.republique.zoom,'/jeu-stoppub',data.routes.republique.caption),
  demenagement:publicGame('IV',T('D’un trottoir à l’autre','From One Pavement to the Other','De una acera a otra'),data.routes.vaneau.points,data.routes.vaneau.zoom,'/jeu-demenagement',data.routes.vaneau.caption)
 };

 const sidebar=document.querySelector('main>aside'),container=document.createElement('section');container.className='upcoming-atlas-controls';
 const heading=document.createElement('h2');heading.textContent=T('Scènes du récit','Story scenes','Escenas del relato');
 const label=document.createElement('label');label.htmlFor='upcomingAtlasScene';label.textContent=T('Retrouver un jeu ou une scène','Find a game or scene','Encuentra un juego o una escena');
 const select=document.createElement('select');select.id='upcomingAtlasScene';
 const option=document.createElement('option');option.value='';option.textContent=T('Choisir une scène','Choose a scene','Elegir una escena');select.append(option);
 for(const path of data.paths){const group=document.createElement('optgroup');group.label=T('Chemin ','Path ','Camino ')+path.id;for(const id of path.scenes){const s=data.scenes.find(s=>s.id===id),o=document.createElement('option');o.value=id;o.textContent=s.title;group.append(o);}select.append(group);}
 const released=document.createElement('optgroup');released.label=T('Jeux disponibles · chemins I à III','Available games · paths I to III','Juegos disponibles · caminos I a III');
 for(const [id,g] of Object.entries(games).filter(([,g])=>g.path!=='IV')){const o=document.createElement('option');o.value='jeu:'+id;o.textContent=g.title;released.append(o);}
 select.prepend(released);select.value='';
 container.append(heading,label,select);sidebar.prepend(container);
 let overlay=null,active=null,savedRibbon='';
 const legacy=[document.getElementById('quest-panel'),document.getElementById('list'),document.getElementById('count')];
 const ribbon=document.querySelector('.map-ribbon');
 function clear(){
  window.TreizeCityMeetings?.close();
  if(overlay){map.removeLayer(overlay);overlay=null;}
  if(!map.hasLayer(layer))map.addLayer(layer);
  if(active){legacy.forEach(el=>{if(el)el.hidden=false;});if(ribbon)ribbon.textContent=savedRibbon;document.getElementById('detail').textContent=T('Sélectionnez un repère sur la carte ou dans le répertoire.','Choose a marker on the map or in the directory.','Elige un punto del mapa o del directorio.');}
  active=null;select.value='';
 }
 const oldRender=render;render=function(){clear();return oldRender();};
 // The original search handler captured render before this wrapper existed.
 // Rebind it so a search restores the historical map and its visible results.
 document.getElementById('search').oninput=()=>render();
 function show(id){
  const key=id.startsWith('jeu:')?id.slice(4):null,scene=key?games[key]:data.scenes.find(s=>s.id===id);if(!scene){clear();render();return;}
  clear();map.stop();active=id;select.value=key&&scene.path==='IV'?key:id;
  legacy.forEach(el=>{if(el)el.hidden=true;});
  if(ribbon){savedRibbon=ribbon.textContent;ribbon.textContent=T('Chemin','Path','Camino')+' '+scene.path+' · '+(key&&scene.routeData.points.length===1?scene.routeData.points[0][0]:scene.title);}
  const route=scene.routeData||data.routes[scene.route];map.removeLayer(layer);overlay=L.featureGroup().addTo(map);
  const points=route.points.map(p=>[p[1],p[2]]);
  if(points.length>1)L.polyline(points,{color:'#315b49',weight:3,dashArray:'3 8'}).addTo(overlay);
  const markers=route.points.map((p,i)=>L.circleMarker([p[1],p[2]],{radius:7,color:'#fff5dc',weight:2,fillColor:'#315b49',fillOpacity:1}).bindTooltip((route.points.length>1?(i+1)+' · ':'')+p[0]).addTo(overlay));
  if(route.destination){const p=route.destination;L.circleMarker([p[1],p[2]],{radius:8,color:'#9b733b',weight:2,fill:false,dashArray:'3 3'}).bindTooltip(p[0]).addTo(overlay);}
  map.fitBounds(overlay.getBounds(),{padding:[35,40],maxZoom:route.zoom,animate:false});
  if(key&&markers.length===1)markers[0].openTooltip();
  const panel=document.getElementById('detail');panel.replaceChildren();
  const title=document.createElement('h2');title.textContent=scene.title;
  const status=document.createElement('p');status.className='upcoming-status';status.textContent=T('Chemin','Path','Camino')+' '+scene.path+' · '+(scene.game?.status==='ready'?T('Jeu disponible','Game available','Juego disponible'):T('Travail en cours','Work in progress','En preparación'));
  const caption=document.createElement('p');caption.textContent=route.caption;
  const notice=document.createElement('p');notice.className='notice';notice.textContent=T('Repères littéraires, sans trace GPS.','Literary reference points, not a GPS track.','Referencias literarias, sin trazado GPS.')+(route.destination?T(' Le cercle ouvert indique une destination.',' The open circle marks a destination.',' El círculo abierto indica un destino.'): '');
  const list=document.createElement('ol');route.points.forEach(p=>{const li=document.createElement('li');li.textContent=p[0];list.append(li);});
  if(route.destination){const li=document.createElement('li');li.textContent=route.destination[0];list.append(li);}
  const read=document.createElement('a');read.className='upcoming-button';read.href=key?scene.gameUrl+'?playlang='+['fr','en','es'][li]:'jeu.html?scene='+scene.id+'&vue=map';read.textContent=key?T('Revenir au jeu','Return to the game','Volver al juego'):T('Découvrir cette scène','Discover this scene','Descubrir esta escena');
  panel.append(title,status,list,caption,notice,read);
  const cm=window.TreizeCityMeetings;
  if(cm){const cityKey=key&&cm.towns[key];for(let i=0;i<markers.length;i++)markers[i].on('click',()=>cm.open(cityKey||route.points[i],{preserveDetail:true}));
    if(cityKey){cm.addButton(panel,cityKey);cm.open(cityKey,{preserveDetail:true});}
    else if(route.points.length===1)cm.addButton(panel,route.points[0]);}

 }
 select.addEventListener('change',()=>show(select.value));
 const previousDetail=detail;detail=function(...args){clear();const result=previousDetail(...args);if(args[1]!==false){const cm=window.TreizeCityMeetings;cm?.addButton(document.getElementById('detail'),args[0]);cm?.open(args[0],{preserveDetail:true});}return result;};
 const query=new URLSearchParams(location.search),game=query.get('jeu'),requested=query.get('scene');
 // Older La trace links used only niveau=2; keep those links functional.
 const legacyGame=!requested&&!query.has('vue')&&!query.has('personnage')&&!query.has('ville')&&query.get('voyage')!=='1'&&query.get('niveau')==='2'?'a410':null;
 const chosen=game||legacyGame;
 if(chosen&&Object.hasOwn(games,chosen)){
  show('jeu:'+chosen);
  if(matchMedia('(max-width:980px)').matches&&(!location.hash||location.hash==='#map')){
   const mapEl=document.getElementById('map');mapEl.style.scrollMarginTop='100px';
   const reveal=()=>{map.invalidateSize({pan:false});mapEl.scrollIntoView({block:'start'});};
   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',reveal,{once:true});else reveal();
  }
 }else if(requested)show(requested);
 const encounters=query.get('rencontres');if(encounters&&query.get('scope')!=='chapitre')window.TreizeCityMeetings?.open(encounters,{scroll:true,preserveDetail:Boolean(chosen&&window.TreizeCityMeetings?.towns[chosen]===encounters)});
})();
