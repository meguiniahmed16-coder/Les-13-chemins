/* All character locations are illustrative positions around a published town centre. */
(()=>{'use strict';
 const A=window.TreizeAtlasPersonnages;if(!A||!window.L||typeof map==='undefined')return;
 const q=new URLSearchParams(location.search),lang=['en','es'].includes(q.get('playlang'))?q.get('playlang'):(globalThis.document?.documentElement?.lang||'fr');
 const T=(fr,en,es)=>({fr,en,es})[lang];
 const el=(tag,cls,text)=>A.element(tag,cls,text),btn=(label,action,cls='cm-button')=>A.button(label,action,cls);
 const towns={marmousets:'fer',a410:'roche',catalogne:'barcelone',bosnie:'sar',danse:'paris',manifestation:'paris',yoyo:'strasbourg',cyrano:'strasbourg',rencontre:'paris',stoppub:'paris',demenagement:'paris'};
 const norm=s=>A.normal(String(s||'')).replace(/[’'–—·-]/g,' ').replace(/\s+/g,' ').trim();
 const aliases={'villeneuve les maguelone':null,'santiago de compostela':'san','saint sebastien':'seb','vieux boucau':'vie','la rochelle':'rochelle','mimizan plage':'mimizan','chevreuse':'che','leon':'leo','santo domingo de la calzada':'std','geneve':'gen','la capte':'hyeres','paris':'paris'};
 let initialParisArea=q.get('quartier');
 let version=0,state=null,drawer=null,dialog=null,profileVersion=0,stopCall=null,returnFocus=null;
 const mapEl=map.getContainer();
 function cityFor(data,record){
   const names=[norm(record.lieu||record[0]),norm(record.territoire)];
   for(const name of names){if(!name)continue;const a=Object.keys(aliases).sort((a,b)=>b.length-a.length).find(x=>name===x||name.startsWith(x+' '));if(a&&aliases[a])return data.cities.find(c=>c.id===aliases[a]);}
   for(const name of names){if(!name)continue;const c=data.cities.filter(c=>c.coords).sort((a,b)=>norm(b.name).length-norm(a.name).length).find(c=>name===norm(c.name)||name.startsWith(norm(c.name)+' ')||norm(c.name).startsWith(name+' '));if(c)return c;}
   const coord=[Number(record.latitude??record[1]),Number(record.longitude??record[2])];if(coord.every(Number.isFinite)){const near=data.cities.filter(c=>c.coords&&map.distance(coord,c.coords)<850);if(near.length===1)return near[0];}
   return null;
 }
 function hash(s){let n=2166136261;for(const c of String(s)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;}
 // Stable, uneven neighbourhood scatter: no regular rows, rings or grids.
 // Unknown addresses remain explicitly illustrative, with no fabricated street.
 function locs(people,city){
   const n=people.length,center=map.project(city.coords,14),placed=[];
   const ordered=people.slice().sort((a,b)=>hash(city.id+':'+a.id)-hash(city.id+':'+b.id));
   const span=n<=3?104:n<=8?136:n<=18?151:Math.min(186,128+Math.sqrt(n)*9);
   const gap=n<=3?88:n<=8?65:n<=18?41:26;
   const a=(hash(city.id+'-direction')%628)/100,cs=Math.cos(a),sn=Math.sin(a);
   for(const person of ordered){
     let seed=hash(city.id+'-scatter-'+person.id);const roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
     let best=null,score=-1;
     for(let k=0;k<700;k++){
       const ang=roll()*Math.PI*2,r=Math.sqrt(roll()),x=span*r*Math.cos(ang),y=span*.78*r*Math.sin(ang);
       const u=x*cs-y*sn+(n>12&&roll()<.38?23:-9),v=x*sn+y*cs-21;
       const d=Math.min(1000,...placed.map(q=>Math.hypot(u-q[0],v-q[1])));
       const aligned=n<=8&&placed.some(q=>Math.abs(u-q[0])<9||Math.abs(v-q[1])<9);
       const merit=d-(aligned?35:0);
       if(merit>score){best=[u,v];score=merit;}
       if(d>=gap&&!aligned){best=[u,v];break;}
     }
     if(n===1)best=[28+roll()*26,-25-roll()*16];
     placed.push(best);
   }
   return ordered.map((person,i)=>({person,pos:map.unproject(center.add(placed[i]),14),icon:null,marker:null}));
 }
 // Public sites and street/arrondissement reference points, not private addresses.
 // Montmartre and place des Fêtes: existing literary Atlas; theatre and Lucernaire:
 // IbsenStage 20455 / 21783; Invalides: public entrance Musée de l’Armée.
 // Street centroids: public BAN-based Plan des rues; 7e: public mairie.
 const PARIS_SITES=[
   {id:'montmartre',name:'Montmartre · XVIIIe',coords:[48.887,2.340],places:['Montmartre']},
   {id:'fetes',name:'Place des Fêtes',coords:[48.878,2.394],places:['Place des Fêtes']},
   {id:'republique',name:'République',coords:[48.86754,2.3635],places:['Place de la République','Métro République']},
   {id:'theatre',name:'Théâtre de la Ville',coords:[48.857331,2.348151],places:['Théâtre de la Ville']},
   {id:'lucernaire',name:'Le Lucernaire',coords:[48.844200,2.330457],places:['Le Lucernaire']},
   {id:'cherche-midi',name:'Rue du Cherche-Midi',coords:[48.848602,2.324544],places:['Rue du Cherche-Midi'],axis:.65},
   {id:'pierre-leroux',name:'Rue Pierre-Leroux',coords:[48.849108,2.319163],places:['Rue Pierre-Leroux'],axis:1.75},
   {id:'septieme',name:'VIIe arrondissement',coords:[48.85734,2.31991],places:['Paris · VIIe arrondissement']},
   {id:'invalides',name:'Les Invalides',coords:[48.85853,2.31292],places:['Paris · Invalides']},
   {id:'rapp',name:'Avenue Rapp',coords:[48.8594,2.3005],places:['Avenue Rapp'],axis:1.40}
 ];
 function parisGroups(people){
   const sites=PARIS_SITES.map(s=>({...s,people:[]})),unknown=[];
   for(const p of people){const actual=(p.places||[]).filter(x=>x.city==='paris').map(x=>norm(x.place));let matched=false;for(const s of sites){if(s.places.some(x=>actual.includes(norm(x)))){s.people.push(p);matched=true;}}if(!matched)unknown.push(p);}
   return {sites:sites.filter(s=>s.people.length),unknown};
 }
 function parisSpots(site){
   const center=map.project(site.coords,17),placed=[],people=site.people.slice().sort((a,b)=>hash(site.id+'/'+a.id)-hash(site.id+'/'+b.id));
   const n=people.length,rad=n<=2?60:n<=4?82:115;const axis=site.axis??(hash(site.id)%314)/100,cs=Math.cos(axis),sn=Math.sin(axis);
   for(const p of people){let xy=[0,0];if(n>1){let seed=hash(site.id+':'+p.id);function roll(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}let best=null,bestDist=-1;for(let i=0;i<110;i++){const a=roll()*Math.PI*2,r=rad*Math.sqrt(roll());const x=r*Math.cos(a),y=r*Math.sin(a)*(site.axis===undefined?.76:.42);const trial=[x*cs-y*sn,x*sn+y*cs],dist=Math.min(...placed.map(o=>Math.hypot(o[0]-trial[0],o[1]-trial[1])),1000);if(dist>bestDist){best=trial;bestDist=dist;}if(dist>=38){best=trial;break;}}xy=best||xy;}placed.push(xy);}
   return people.map((person,i)=>({person,pos:map.unproject(center.add(placed[i]),17),icon:null,marker:null}));
 }
 function uniquePeople(sites){return new Set(sites.flatMap(s=>s.people.map(p=>p.id))).size;}
 function groupedSites(sites){
   const clusters=[];const sorted=sites.slice().sort((a,b)=>b.people.length-a.people.length||a.id.localeCompare(b.id));
   for(const s of sorted){const p=map.latLngToContainerPoint(s.coords),near=clusters.find(c=>Math.hypot(c.x-p.x,c.y-p.y)<65||(Math.abs(c.x-p.x)<110&&Math.abs(c.y-p.y)<35));if(near){near.sites.push(s);near.x=(near.x*(near.sites.length-1)+p.x)/near.sites.length;near.y=(near.y*(near.sites.length-1)+p.y)/near.sites.length;}else clusters.push({x:p.x,y:p.y,sites:[s]});}return clusters;
 }
 function fillNames(list,people,city,data){list.replaceChildren();for(const p of people.slice().sort((a,b)=>a.name.localeCompare(b.name,lang))){const b=btn(p.name,()=>profile(p,city,data),'cm-name');b.prepend(portrait(p));list.append(b);}}
 function parisSiteList(sites=state?.paris?.sites||[]){if(!state?.sitesList)return;state.sitesList.replaceChildren(...sites.map(s=>btn(s.name+' · '+s.people.length,()=>enterParisSite(s),'cm-site-choice')));}
 function parisOverview(fit=true){
   const st=state;if(!st?.paris)return;st.area=null;st.spots=[];st.overviewSignature=null;st.group.clearLayers();st.heading.textContent=st.city.name;if(st.detail){st.detail.panel.querySelector('h2').textContent=st.city.name;st.detail.panel.querySelector('p').textContent=st.people.length+' '+T('personnages rencontrés','characters encountered','personajes encontrados');}st.count.textContent=st.people.length+' '+T('personnages','characters','personajes');st.back.hidden=true;st.sitesDetails.hidden=false;st.unknownDetails.hidden=!st.paris.unknown.length;st.namesSummary.textContent=T('Retrouver un prénom','Find a name','Buscar un nombre');st.namesDetails.open=false;st.namesList.replaceChildren();st.disclaimer.textContent=T('Lieux cités dans le récit ; certains personnages figurent dans plusieurs lieux.','Places named in the story; some characters appear in several places.','Lugares citados en el relato; algunos personajes aparecen en varios lugares.');parisSiteList();
   const url=new URL(location.href);url.searchParams.delete('quartier');history.replaceState(history.state,'',url);
   if(fit&&st.paris.sites.length){map.stop();map.fitBounds(L.latLngBounds(st.paris.sites.map(s=>s.coords)),{paddingTopLeft:[35,40],paddingBottomRight:[35,155],maxZoom:13,animate:false});}
   paintParisOverview();
 }
 function paintParisOverview(){
   const st=state;if(!st?.paris||st.area||st.entering)return;const clusters=groupedSites(st.paris.sites);const signature=clusters.map(c=>c.sites.map(s=>s.id).join(',')).join('|');if(st.overviewSignature===signature)return;st.overviewSignature=signature;st.group.clearLayers();
   for(const cl of clusters){
     const count=uniquePeople(cl.sites),name=cl.sites.length===1?cl.sites[0].name:(cl.sites.every(s=>['lucernaire','cherche-midi','pierre-leroux','septieme','invalides','rapp'].includes(s.id))?T('Rive gauche · ','Left Bank · ','Orilla izquierda · '):'')+T(cl.sites.length+' lieux',cl.sites.length+' places',cl.sites.length+' lugares');
     const span=el('span','cm-site-marker'),circle=el('span','cm-site-count'+(count===1?' cm-site-single':''),String(count));span.append(circle,el('span','cm-site-label',name));
     const pos=cl.sites.length===1?cl.sites[0].coords:map.containerPointToLatLng(L.point(cl.x,cl.y));
     const m=L.marker(pos,{icon:L.divIcon({className:'cm-marker cm-paris-site',html:span,iconSize:[40,40],iconAnchor:[20,20]}),keyboard:true,autoPanOnFocus:false,title:cl.sites.map(s=>s.name).join(' · ')+' · '+count}).addTo(st.group);
     m.on('click',()=>{if(cl.sites.length===1){enterParisSite(cl.sites[0]);return;}if(map.getZoom()<16){const before=map.getZoom();map.fitBounds(L.latLngBounds(cl.sites.map(s=>s.coords)),{paddingTopLeft:[50,45],paddingBottomRight:[50,150],maxZoom:17,animate:false});if(map.getZoom()>before)return;}parisSiteList(cl.sites);st.sitesDetails.open=true;st.hint.textContent=T('Choisissez le lieu dans le tiroir.','Choose a place in the drawer.','Elige un lugar en el desplegable.');});
     const node=m.getElement();if(node){node.setAttribute('role','button');node.setAttribute('aria-label',cl.sites.map(s=>s.name).join(', ')+' · '+count);}
   }
   st.hint.textContent=st.paris.sites.length?T('Touchez un lieu ou un groupe pour zoomer sur le quartier.','Tap a place or cluster to zoom into the neighbourhood.','Toca un lugar o un grupo para acercarte al barrio.'):T('Le récit ne précise pas ces lieux. Ouvrez le tiroir des personnages.','The story does not specify these locations. Open the character drawer.','El relato no precisa estos lugares. Abre el desplegable de personajes.');
 }
 function enterParisSite(site){
   const st=state;if(!st?.paris||!site?.people.length)return;st.entering=true;map.stop();st.overviewSignature=null;st.group.clearLayers();st.area=site;st.spots=parisSpots(site);st.heading.textContent=site.name;if(st.detail){st.detail.panel.querySelector('h2').textContent='Paris · '+site.name;st.detail.panel.querySelector('p').textContent=site.people.length+' '+T(site.people.length===1?'personnage rencontré':'personnages rencontrés',site.people.length===1?'character encountered':'characters encountered',site.people.length===1?'personaje encontrado':'personajes encontrados');}st.count.textContent=site.people.length+' '+T(site.people.length===1?'personnage':'personnages',site.people.length===1?'character':'characters',site.people.length===1?'personaje':'personajes');st.back.hidden=false;st.sitesDetails.hidden=true;st.unknownDetails.hidden=true;st.namesDetails.open=false;st.namesList.replaceChildren();st.namesSummary.textContent=T('Personnages de ce lieu','Characters at this place','Personajes del lugar');st.disclaimer.textContent=T('Repères symboliques autour du lieu cité, pas des adresses individuelles.','Illustrative points around the named place, not individual addresses.','Puntos simbólicos alrededor del lugar citado, no domicilios individuales.');
   const url=new URL(location.href);url.searchParams.set('quartier',site.id);history.replaceState(history.state,'',url);
   for(const s of st.spots){s.marker=L.marker(s.pos,{icon:makeIcon(s,'point'),keyboard:true,title:s.person.name,alt:s.person.name}).addTo(st.group);s.icon='';s.marker.on('click',()=>profile(s.person,{...st.city,name:'Paris · '+site.name,sitePlaces:site.places},st.data));}map.setView(site.coords,17,{animate:false});st.entering=false;paint();
 }

 function portrait(person,cls='cm-portrait'){
   const p=el('span',cls);const n=Number(person.id)-1;if(n<0||n>=400||!Number.isInteger(n)){p.textContent=person.name?.slice(0,1)||'•';return p;}
   const tile=n%100;p.style.backgroundImage=`url('/assets/atlas/portraits-${Math.floor(n/100)+1}.webp?v=20261224-6')`;p.style.backgroundPosition=`${(tile%10)/9*100}% ${Math.floor(tile/10)/9*100}%`;p.setAttribute('aria-hidden','true');return p;
 }
 function label(person){return person.name.length>21?person.name.split(' ')[0]:person.name;}
 function makeIcon(item,type){
   const span=el('span','cm-marker-content '+type);
   if(type==='face'){span.append(portrait(item.person),el('span','cm-marker-label',label(item.person)));}else span.append(el('span','cm-dot'));
   return L.divIcon({className:'cm-marker cm-'+type,html:span,iconSize:type==='face'?[92,72]:[30,30],iconAnchor:type==='face'?[46,29]:[15,15]});
 }
 function paint(){
   if(!state||state.entering)return;if(state.paris&&!state.area){paintParisOverview();return;}if(state.paris&&state.area&&map.getZoom()<16){parisOverview(false);return;}const {spots,city}=state,sz=map.getSize();
   if(map.getZoom()<14){
     for(const s of spots)if(state.group.hasLayer(s.marker))state.group.removeLayer(s.marker);
     if(!state.cluster){const bubble=el('span','cm-cluster',String(spots.length));state.cluster=L.marker(city.coords,{icon:L.divIcon({className:'cm-marker',html:bubble,iconSize:[40,40],iconAnchor:[20,20]}),keyboard:true,title:city.name+' · '+spots.length}).on('click',()=>map.setView(city.coords,14));}
     if(!state.group.hasLayer(state.cluster))state.group.addLayer(state.cluster);
     state.hint.textContent=T('Zoomez pour retrouver les personnages.','Zoom in to meet the characters.','Acércate para conocer a los personajes.');return;
   }
   if(state.cluster&&state.group.hasLayer(state.cluster))state.group.removeLayer(state.cluster);
   for(const s of spots)if(!state.group.hasLayer(s.marker)){state.group.addLayer(s.marker);s.icon='';}

   const points=spots.map(s=>({s,p:map.latLngToContainerPoint(s.pos)}));
   const visible=points.filter(({p})=>p.x>=0&&p.x<=sz.x&&p.y>=0&&p.y<=sz.y);
   const maxFaces=Math.max(3,Math.floor(sz.x*sz.y/9500));let faceCount=0;
   for(const {s,p} of points){
     const within=visible.some(v=>v.s===s),clear=visible.every(v=>v.s===s||Math.abs(v.p.x-p.x)>=94||Math.abs(v.p.y-p.y)>=70);const safe=p.x>=48&&p.x<=sz.x-48&&p.y>=32&&p.y<=sz.y-48;const type=within&&safe&&visible.length<=maxFaces&&clear?'face':'point';
     if(type==='face')faceCount++;
     if(s.icon!==type){s.icon=type;s.marker.setIcon(makeIcon(s,type));const node=s.marker.getElement();if(node){node.setAttribute('aria-label',s.person.name);node.setAttribute('role','button');node.setAttribute('title',s.person.name);}}
   }
   state.hint.textContent=faceCount===visible.length&&visible.length?T('Touchez un portrait pour faire connaissance.','Tap a portrait to meet the character.','Toca un retrato para conocer al personaje.'):T('Zoomez pour révéler les portraits, ou touchez un point.','Zoom in to reveal portraits, or tap a dot.','Acércate para revelar retratos o toca un punto.');
 }
 function dismissProfile(){if(dialog?.open)dialog.close();else stopVoice();}
 function stopVoice(){if(stopCall){stopCall();stopCall=null;}}
 function close(){version++;dismissProfile();if(state){map.off('zoomend moveend resize',paint);map.removeLayer(state.group);state.strip.remove();if(state.detail&&state.detail.host.firstElementChild===state.detail.panel)state.detail.host.replaceChildren(...state.detail.previous);state=null;mapEl.classList.remove('cm-city-open');map.invalidateSize({pan:false});const url=new URL(location.href);if(url.searchParams.has('rencontres')){url.searchParams.delete('rencontres');url.searchParams.delete('scope');url.searchParams.delete('quartier');history.replaceState(history.state,'',url);}}}
 async function addButton(host,id,options={}){if(!host||host.querySelector('.cm-open-city'))return;const marker=host.firstElementChild;try{const data=await A.directory();const city=typeof id==='string'?data.cities.find(c=>c.id===id):cityFor(data,id);if(!city?.coords||!(data.byCity.get(city.id)||[]).length||!host.isConnected||host.firstElementChild!==marker||host.querySelector('.cm-open-city'))return;host.append(btn(T('Découvrir les personnes rencontrées','Meet the people encountered','Descubrir a las personas encontradas'),()=>open(city.id,{...options,preserveDetail:true}),'cm-button cm-open-city'));}catch{}}
 async function open(id,options={}){
   close();const token=version;let data;try{data=await A.directory();}catch{return;}
   if(token!==version)return;const city=typeof id==='string'?data.cities.find(c=>c.id===id):cityFor(data,id);if(!city?.coords)return;
   const people=(options.people||data.byCity.get(city.id)||[]).filter(p=>p.id);if(!people.length)return;const paris=city.id==='paris'?parisGroups(people):null;const placeHint=typeof id==='object'?norm(id.lieu||id[0]):'';const matchedSite=paris&&placeHint?paris.sites.find(site=>site.places.some(place=>placeHint.includes(norm(place)))):null;const requestedArea=paris?(matchedSite?.id||initialParisArea):null;if(paris)initialParisArea=null;
   const route=document.getElementById('atlas-chemins');if(route.hidden)document.getElementById('ap-tab-route').click();
   map.invalidateSize({pan:false});map.stop();map.setView(city.coords,14,{animate:false});
   const group=L.layerGroup().addTo(map),strip=el('section','cm-city-strip'),top=el('div','cm-city-head'),title=el('div','');
   title.append(el('span','cm-kicker',T('Les rencontres','Encounters','Encuentros')),el('h3','',city.name));
   const n=el('span','cm-count',people.length+' '+T(people.length===1?'personnage':'personnages',people.length===1?'character':'characters',people.length===1?'personaje':'personajes'));
   top.append(title,n,btn('×',close,'cm-close'));top.lastChild.setAttribute('aria-label',T('Fermer les rencontres','Close encounters','Cerrar encuentros'));
   const hint=el('p','cm-hint',''),zoom=el('div','cm-zoom-actions');zoom.append(btn('−',()=>map.zoomOut(),'cm-zoom'),btn('+',()=>map.zoomIn(),'cm-zoom'));zoom.firstChild.setAttribute('aria-label',T('Réduire le zoom','Zoom out','Alejar'));zoom.lastChild.setAttribute('aria-label',T('Agrandir le zoom','Zoom in','Acercar'));const details=el('details','cm-directory');details.append(el('summary','',T('Retrouver un prénom','Find a name','Buscar un nombre')));
   const list=el('div','cm-directory-list');details.append(list);details.addEventListener('toggle',()=>{if(!details.open||list.childElementCount)return;const area=state?.area;fillNames(list,area?area.people:people,area?{...city,name:'Paris · '+area.name,sitePlaces:area.places}:city,data);});
   const disclaimer=el('small','cm-disclaimer',T('Positions symboliques, non des adresses.','Illustrative positions, not addresses.','Posiciones simbólicas, no domicilios.'));
   const back=btn(T('← Vue de Paris','← Paris overview','← Vista de París'),()=>parisOverview(true),'cm-paris-back');back.hidden=true;
   const sitesDetails=el('details','cm-paris-places'),sitesList=el('div','cm-site-list');sitesDetails.append(el('summary','',T('Lieux du récit','Places in the story','Lugares del relato')),sitesList);sitesDetails.hidden=!paris;
   const unknownDetails=el('details','cm-paris-unknown'),unknownList=el('div','cm-directory-list');unknownDetails.append(el('summary','',T('Lieu non précisé','Place not specified','Lugar no especificado')+' · '+(paris?.unknown.length||0)),unknownList);unknownDetails.hidden=!paris?.unknown.length;unknownDetails.addEventListener('toggle',()=>{if(unknownDetails.open&&!unknownList.childElementCount)fillNames(unknownList,paris.unknown,city,data);});
   strip.append(top,back,hint,zoom,sitesDetails,unknownDetails,details,disclaimer);
   if(options.people){strip.append(btn(T('Tous les personnages de la ville','All characters in the city','Todos los personajes de la ciudad'),()=>open(city.id),'cm-button'));}
   mapEl.append(strip);L.DomEvent.disableClickPropagation(strip);L.DomEvent.disableScrollPropagation(strip);
   const spots=paris?[]:locs(people,city);
   state={group,spots,city,data,strip,hint,people,paris,area:null,heading:title.querySelector('h3'),count:n,back,sitesDetails,sitesList,unknownDetails,namesDetails:details,namesList:list,namesSummary:details.querySelector('summary'),disclaimer};
   if(!options.preserveDetail){const host=document.getElementById('detail');if(host){const previous=Array.from(host.childNodes),returnLink=host.querySelector('a.upcoming-button'),panel=el('section','cm-city-detail');panel.append(el('h2','',city.name),el('p','',people.length+' '+T(people.length===1?'personnage rencontré':'personnages rencontrés',people.length===1?'character encountered':'characters encountered',people.length===1?'personaje encontrado':'personajes encontrados')),el('p','notice',T('Les personnages sont placés symboliquement autour de la ville. Cliquez sur un point ou un portrait.','Characters are placed symbolically around the city. Tap a dot or a portrait.','Los personajes se colocan simbólicamente alrededor de la ciudad. Toca un punto o retrato.')));if(returnLink)panel.append(returnLink.cloneNode(true));host.replaceChildren(panel);state.detail={host,previous,panel};}}
   mapEl.classList.add('cm-city-open');map.invalidateSize({pan:false});map.setView(city.coords,14,{animate:false});const url=new URL(location.href);url.searchParams.set('rencontres',city.id);if(options.people)url.searchParams.set('scope','chapitre');else url.searchParams.delete('scope');url.searchParams.delete('quartier');history.replaceState(history.state,'',url);
   for(const s of spots){s.marker=L.marker(s.pos,{icon:makeIcon(s,'point'),keyboard:true,title:s.person.name,alt:s.person.name}).addTo(group);s.icon='';s.marker.on('click',()=>profile(s.person,city,data));}
   if(paris){parisOverview(true);const site=paris.sites.find(s=>s.id===requestedArea);if(site)enterParisSite(site);}
   map.on('zoomend moveend resize',paint);paint();
   const selected=people.find(p=>String(p.id)===q.get('fiche'));
   if(selected){q.delete('fiche');profile(selected,city,data);}
   if(options.scroll||matchMedia('(max-width:980px)').matches){const nav=document.querySelector('.site-responsive-nav');mapEl.style.scrollMarginTop=Math.max(92,(nav?.getBoundingClientRect().height||0)+14)+'px';mapEl.scrollIntoView({block:'start'});}
 }
 const contextual={roche:{7:'La voiture de ma mère, les dérapages dans la cour, la poursuite : je ris en courant.',44:'Un directeur qui traverse sa propre cour en courant perd à chaque foulée quelque chose de sa dignité.',59:'Je suis plus rapide sans mes chaussures de ville, et personne n’avait prévu que je ferais ma séance de course avant huit heures.'}};
 const excerpt=(p,city,paras)=>{const exact=contextual[city.id]?.[p.id];if(exact&&paras.some(s=>s.includes(exact)))return exact;const candidate=paras.find(s=>city.sitePlaces?.some(place=>norm(s).includes(norm(place))))||paras.find(s=>norm(s).includes(norm(city.name)))||paras[0]||'';return candidate.match(/^.*?[.!?](?=\s|$)/)?.[0]||candidate;};
 let salonPromise;
 function salonDirectory(){return salonPromise??=fetch('/salon-personnages.json?v=mode-ange-1').then(r=>{if(!r.ok)throw Error();return r.json();}).then(rows=>new Map(rows.map(p=>[String(p.id),p]))).catch(e=>{salonPromise=null;throw e;});}
 function profile(person,city,data){
   const url=new URL(location.href);url.searchParams.set('fiche',person.id);history.replaceState(history.state,'',url);
   stopVoice();const token=++profileVersion;if(!dialog){dialog=el('dialog','cm-dialog');dialog.setAttribute('aria-labelledby','cm-person-name');document.body.append(dialog);dialog.addEventListener('close',()=>{const current=new URL(location.href);current.searchParams.delete('fiche');history.replaceState(history.state,'',current);profileVersion++;stopVoice();returnFocus?.focus?.({preventScroll:true});});}
   if(!dialog.open){returnFocus=document.activeElement;dialog.showModal();}dialog.replaceChildren();
   const bar=el('div','cm-dialog-bar');bar.append(el('span','cm-kicker',city.name),btn('×',()=>dialog.close(),'cm-close'));bar.lastChild.setAttribute('aria-label',T('Fermer','Close','Cerrar'));
   const hd=el('div','cm-profile-head'),copy=el('div','');const title=el('h2','',person.name);title.id='cm-person-name';copy.append(el('span','cm-kicker',T('Dans le récit','In the story','En el relato')),title,el('p','cm-role',person.role));hd.append(portrait(person),copy);
   const bio=el('section','cm-biography');bio.append(el('h3','',T('Extrait de la fiche de continuité','Continuity profile excerpt','Fragmento de la ficha de continuidad')),el('p','cm-quote',T('Chargement…','Loading…','Cargando…')));
   const actions=el('div','cm-actions');const invite=el('a','cm-action',T('Inviter dans le Salon 3D','Invite to the 3D Salon','Invitar al salón 3D'));invite.href='/salon-invite.html?ouvrir=inviter&personnage='+person.id+'&cinemalang='+lang;invite.prepend(icon('room'));
   const call=btn(T('Appeler ce personnage','Call this character','Llamar a este personaje'),()=>mountCall(person,call,box),'cm-action');call.prepend(icon('phone'));call.disabled=true;
   const full=btn(T('Lire sa fiche complète','Read the full profile','Leer la ficha completa'),async()=>{try{const rows=await A.portraits();if(token!==profileVersion||!dialog.open)return;bio.replaceChildren(el('h3','',T('Fiche de continuité','Continuity profile','Ficha de continuidad')),...(rows[person.id]||[]).map(t=>el('p','cm-full',t)));full.disabled=true;}catch{}},'cm-action');full.prepend(icon('book'));
   const box=el('section','cm-call');box.hidden=true;
   actions.append(invite,call,full);dialog.append(bar,hd,bio,actions,box,el('small','cm-disclaimer',T('Portrait illustratif. Conversation imaginée à partir du livre.','Illustrative portrait. Imagined conversation based on the book.','Retrato ilustrativo. Conversación imaginada a partir del libro.')));
   A.portraits().then(rows=>{if(token!==profileVersion||!dialog.open||full.disabled)return;const line=excerpt(person,city,rows[person.id]||[]);bio.lastChild.textContent=line?T('« '+line+' »','“'+line+'”','«'+line+'»'):T('Fiche momentanément indisponible.','Profile temporarily unavailable.','Ficha temporalmente no disponible.');}).catch(()=>{if(token===profileVersion&&dialog.open)bio.lastChild.textContent=T('Fiche momentanément indisponible.','Profile temporarily unavailable.','Ficha temporalmente no disponible.');});
   salonDirectory().then(people=>{if(token!==profileVersion||!dialog.open)return;const p=people.get(String(person.id));if(!p||p.meeting==='sky'){call.remove();return;}call.disabled=false;}).catch(()=>{if(token===profileVersion&&dialog.open)call.remove();});
 }
 function icon(kind){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',({phone:'M5 4l4 4-2 2c1 3 3 5 6 6l2-2 5 4-2 3C10 22 2 14 3 6z',room:'M3 11l9-8 9 8v9h-6v-6H9v6H3z',book:'M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15'}[kind]));svg.append(path);return svg;}
 function mountCall(person,trigger,host){
   stopVoice();host.hidden=false;host.replaceChildren();let alive=true,recognition=null,abort=null,speech=null,turns=[],pending=false;
   const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
   const status=el('p','cm-call-status',T('Appuyez sur le micro pour parler.','Tap the microphone to speak.','Toca el micrófono para hablar.'));status.setAttribute('role','status');
   const heading=el('h3','',T('Appel avec ','Call with ','Llamada con ')+person.name),log=el('div','cm-call-log');log.setAttribute('role','log');
   const form=el('form','cm-call-form'),input=el('input','');input.type='text';input.maxLength=1600;input.setAttribute('aria-label',T('Votre message','Your message','Tu mensaje'));input.placeholder=T('Ou écrire ici…','Or type here…','O escribe aquí…');const send=el('button','cm-call-send',T('Envoyer','Send','Enviar'));send.type='submit';form.append(input,send);
   const mic=btn(T('Parler','Speak','Hablar'),listen,'cm-button'),hang=btn(T('Raccrocher','Hang up','Colgar'),()=>{stopVoice();host.hidden=true;trigger.focus();},'cm-button');if(!Speech){mic.disabled=true;status.textContent=T('Micro non disponible sur ce navigateur. Vous pouvez écrire.','Microphone unsupported in this browser. You can type.','El micrófono no está disponible en este navegador. Puedes escribir.');}
   host.append(heading,status,log,mic,hang,form,el('small','cm-disclaimer',T('Le micro est activé uniquement sur votre action. Le service de reconnaissance du navigateur et l’IA du site traitent les paroles ; voix de synthèse locale si disponible.','Microphone starts only when you tap. Browser speech recognition and site AI process speech; local synthesized voice if available.','El micrófono se activa solo al tocarlo. El reconocimiento del navegador y la IA del sitio procesan las palabras; voz sintética local si está disponible.')));
   function line(name,text){const row=el('p','');row.append(el('strong','',name+' : '),document.createTextNode(text));log.append(row);log.scrollTop=log.scrollHeight;}
   function buttons(){mic.disabled=!Speech||pending||!!recognition;send.disabled=pending||!!recognition;}
   function listen(){if(!alive||!Speech||pending||recognition)return;if(speech){speech.onend=speech.onerror=null;window.speechSynthesis?.cancel();speech=null;}
     const r=new Speech();r.lang={fr:'fr-FR',en:'en-US',es:'es-ES'}[lang];r.continuous=false;r.interimResults=false;recognition=r;buttons();status.textContent=T('Je vous écoute…','Listening…','Te escucho…');
     r.onresult=e=>{const message=Array.from(e.results).map(x=>x[0]?.transcript||'').join(' ').trim();if(alive&&message)void ask(message);};
     r.onerror=()=>{if(alive)status.textContent=T('Micro indisponible. Réessayez ou écrivez.','Microphone unavailable. Retry or type.','Micrófono no disponible. Inténtalo o escribe.');};
     r.onend=()=>{if(recognition===r)recognition=null;buttons();};try{r.start();}catch{recognition=null;buttons();status.textContent=T('Le micro n’a pas démarré.','Microphone could not start.','No se pudo iniciar el micrófono.');}
   }
   async function ask(message){if(!alive||pending||!message.trim())return;pending=true;buttons();message=message.trim().slice(0,1600);line(T('Vous','You','Tú'),message);input.value='';status.textContent=T('Réponse en cours…','Waiting for a reply…','Esperando respuesta…');const a=new AbortController();abort=a;const timer=setTimeout(()=>a.abort(),60000);
     try{const {characterReply}=await import('/atlas-chat-client.js');if(!alive)return;const answer=await characterReply(String(person.id),message,turns,a.signal);if(!alive||a.signal.aborted)return;turns.push({question:message,answer});if(turns.length>8)turns.shift();line(person.name,answer);status.textContent=T('Appuyez sur le micro pour poursuivre.','Tap the microphone to continue.','Toca el micrófono para continuar.');
       if(window.speechSynthesis&&window.SpeechSynthesisUtterance){speech=new SpeechSynthesisUtterance(answer);speech.lang={fr:'fr-FR',en:'en-US',es:'es-ES'}[lang];speech.onend=speech.onerror=()=>{speech=null;};speechSynthesis.speak(speech);}
     }catch(e){if(alive)status.textContent=T('Réponse indisponible. Vous pouvez réessayer.','Reply unavailable. You can retry.','Respuesta no disponible. Puedes reintentar.');}finally{clearTimeout(timer);if(abort===a)abort=null;pending=false;if(alive)buttons();}
   }
   form.onsubmit=e=>{e.preventDefault();void ask(input.value);};const stop=()=>{if(!alive)return;alive=false;abort?.abort();if(recognition){recognition.onend=recognition.onerror=recognition.onresult=null;try{recognition.abort();}catch{}recognition=null;}if(speech){speech.onend=speech.onerror=null;window.speechSynthesis?.cancel();speech=null;}window.removeEventListener('pagehide',stop);};window.addEventListener('pagehide',stop);stopCall=stop;mic.focus();
 }
 window.TreizeCityMeetings={open,close,addButton,cityFor,towns,locs,portrait,parisGroups,parisSpots};
})();
