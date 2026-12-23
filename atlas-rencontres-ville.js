/* All character locations are illustrative positions around a published town centre. */
(()=>{'use strict';
 const A=window.TreizeAtlasPersonnages;if(!A||!window.L||typeof map==='undefined')return;
 const q=new URLSearchParams(location.search),lang=['en','es'].includes(q.get('playlang'))?q.get('playlang'):'fr';
 const T=(fr,en,es)=>({fr,en,es})[lang];
 const el=(tag,cls,text)=>A.element(tag,cls,text),btn=(label,action,cls='cm-button')=>A.button(label,action,cls);
 const towns={marmousets:'fer',a410:'roche',catalogne:'barcelone',bosnie:'sar',danse:'paris',manifestation:'paris',yoyo:'strasbourg',cyrano:'strasbourg',rencontre:'paris',stoppub:'paris',demenagement:'paris'};
 const norm=s=>A.normal(String(s||'')).replace(/[’'–—·-]/g,' ').replace(/\s+/g,' ').trim();
 const aliases={'villeneuve les maguelone':null,'santiago de compostela':'san','saint sebastien':'seb','vieux boucau':'vie','la rochelle':'rochelle','mimizan plage':'mimizan','chevreuse':'che','leon':'leo','santo domingo de la calzada':'std','geneve':'gen','la capte':'hyeres','paris':'paris'};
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
 function locs(people,city){
   const n=people.length,cols=Math.ceil(Math.sqrt(n*1.1)),rows=Math.ceil(n/cols),spacing=n<=3?112:n<=8?81:n<=18?53:32;
   const center=map.project(city.coords,14);const ordered=people.slice().sort((a,b)=>hash(city.id+':'+a.id)-hash(city.id+':'+b.id));
   return ordered.map((person,i)=>{const row=Math.floor(i/cols),col=i%cols,count=Math.min(cols,n-row*cols);let x=(col-(count-1)/2)*spacing,y=(row-(rows-1)/2)*spacing;const h=hash(person.id+'!'+city.id);x+=(h%9-4)*.7;y+=((h>>>9)%9-4)*.7;if(n===1){x=42;y=-30;}return {person,pos:map.unproject(center.add([x,y]),14),icon:null,marker:null};});
 }
 function portrait(person,cls='cm-portrait'){
   const p=el('span',cls);const n=Number(person.id)-1;if(n<0||n>=400||!Number.isInteger(n)){p.textContent=person.name?.slice(0,1)||'•';return p;}
   const tile=n%100;p.style.backgroundImage=`url('/assets/atlas/portraits-${Math.floor(n/100)+1}.webp?v=20261223-2')`;p.style.backgroundPosition=`${(tile%10)/9*100}% ${Math.floor(tile/10)/9*100}%`;p.setAttribute('aria-hidden','true');return p;
 }
 function label(person){return person.name.length>21?person.name.split(' ')[0]:person.name;}
 function makeIcon(item,type){
   const span=el('span','cm-marker-content '+type);
   if(type==='face'){span.append(portrait(item.person),el('span','cm-marker-label',label(item.person)));}else span.append(el('span','cm-dot'));
   return L.divIcon({className:'cm-marker cm-'+type,html:span,iconSize:type==='face'?[92,72]:[30,30],iconAnchor:type==='face'?[46,29]:[15,15]});
 }
 function paint(){
   if(!state)return;const {spots,city}=state,sz=map.getSize();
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
 function close(){version++;dismissProfile();if(state){map.off('zoomend moveend resize',paint);map.removeLayer(state.group);state.strip.remove();if(state.detail&&state.detail.host.firstElementChild===state.detail.panel)state.detail.host.replaceChildren(...state.detail.previous);state=null;mapEl.classList.remove('cm-city-open');map.invalidateSize({pan:false});const url=new URL(location.href);if(url.searchParams.has('rencontres')){url.searchParams.delete('rencontres');url.searchParams.delete('scope');history.replaceState(history.state,'',url);}}}
 async function addButton(host,id,options={}){if(!host||host.querySelector('.cm-open-city'))return;const marker=host.firstElementChild;try{const data=await A.directory();const city=typeof id==='string'?data.cities.find(c=>c.id===id):cityFor(data,id);if(!city?.coords||!(data.byCity.get(city.id)||[]).length||!host.isConnected||host.firstElementChild!==marker||host.querySelector('.cm-open-city'))return;host.append(btn(T('Découvrir les personnes rencontrées','Meet the people encountered','Descubrir a las personas encontradas'),()=>open(city.id,{...options,preserveDetail:true}),'cm-button cm-open-city'));}catch{}}
 async function open(id,options={}){
   close();const token=version;let data;try{data=await A.directory();}catch{return;}
   if(token!==version)return;const city=typeof id==='string'?data.cities.find(c=>c.id===id):cityFor(data,id);if(!city?.coords)return;
   const people=(options.people||data.byCity.get(city.id)||[]).filter(p=>p.id);if(!people.length)return;
   const route=document.getElementById('atlas-chemins');if(route.hidden)document.getElementById('ap-tab-route').click();
   map.invalidateSize({pan:false});map.stop();map.setView(city.coords,14,{animate:false});
   const group=L.layerGroup().addTo(map),strip=el('section','cm-city-strip'),top=el('div','cm-city-head'),title=el('div','');
   title.append(el('span','cm-kicker',T('Les rencontres','Encounters','Encuentros')),el('h3','',city.name));
   const n=el('span','cm-count',people.length+' '+T(people.length===1?'personnage':'personnages',people.length===1?'character':'characters',people.length===1?'personaje':'personajes'));
   top.append(title,n,btn('×',close,'cm-close'));top.lastChild.setAttribute('aria-label',T('Fermer les rencontres','Close encounters','Cerrar encuentros'));
   const hint=el('p','cm-hint',''),zoom=el('div','cm-zoom-actions');zoom.append(btn('−',()=>map.zoomOut(),'cm-zoom'),btn('+',()=>map.zoomIn(),'cm-zoom'));zoom.firstChild.setAttribute('aria-label',T('Réduire le zoom','Zoom out','Alejar'));zoom.lastChild.setAttribute('aria-label',T('Agrandir le zoom','Zoom in','Acercar'));const details=el('details','cm-directory');details.append(el('summary','',T('Retrouver un prénom','Find a name','Buscar un nombre')));
   const list=el('div','cm-directory-list');details.append(list);details.addEventListener('toggle',()=>{if(!details.open||list.childElementCount)return;for(const p of people.slice().sort((a,b)=>a.name.localeCompare(b.name,lang))){const b=btn(p.name,()=>profile(p,city,data),'cm-name');b.prepend(portrait(p));list.append(b);}});
   strip.append(top,hint,zoom,details,el('small','cm-disclaimer',T('Positions symboliques, non des adresses.','Illustrative positions, not addresses.','Posiciones simbólicas, no domicilios.')));
   if(options.people){strip.append(btn(T('Tous les personnages de la ville','All characters in the city','Todos los personajes de la ciudad'),()=>open(city.id),'cm-button'));}
   mapEl.append(strip);L.DomEvent.disableClickPropagation(strip);L.DomEvent.disableScrollPropagation(strip);
   const spots=locs(people,city);
   state={group,spots,city,data,strip,hint};
   if(!options.preserveDetail){const host=document.getElementById('detail');if(host){const previous=Array.from(host.childNodes),returnLink=host.querySelector('a.upcoming-button'),panel=el('section','cm-city-detail');panel.append(el('h2','',city.name),el('p','',people.length+' '+T(people.length===1?'personnage rencontré':'personnages rencontrés',people.length===1?'character encountered':'characters encountered',people.length===1?'personaje encontrado':'personajes encontrados')),el('p','notice',T('Les personnages sont placés symboliquement autour de la ville. Cliquez sur un point ou un portrait.','Characters are placed symbolically around the city. Tap a dot or a portrait.','Los personajes se colocan simbólicamente alrededor de la ciudad. Toca un punto o retrato.')));if(returnLink)panel.append(returnLink.cloneNode(true));host.replaceChildren(panel);state.detail={host,previous,panel};}}
   mapEl.classList.add('cm-city-open');map.invalidateSize({pan:false});map.setView(city.coords,14,{animate:false});const url=new URL(location.href);url.searchParams.set('rencontres',city.id);if(options.people)url.searchParams.set('scope','chapitre');else url.searchParams.delete('scope');history.replaceState(history.state,'',url);
   for(const s of spots){s.marker=L.marker(s.pos,{icon:makeIcon(s,'point'),keyboard:true,title:s.person.name,alt:s.person.name}).addTo(group);s.icon='';s.marker.on('click',()=>profile(s.person,city,data));}
   map.on('zoomend moveend resize',paint);paint();
   if(options.scroll||matchMedia('(max-width:980px)').matches){const nav=document.querySelector('.site-responsive-nav');mapEl.style.scrollMarginTop=Math.max(92,(nav?.getBoundingClientRect().height||0)+14)+'px';mapEl.scrollIntoView({block:'start'});}
 }
 const contextual={roche:{7:'La voiture de ma mère, les dérapages dans la cour, la poursuite : je ris en courant.',44:'Un directeur qui traverse sa propre cour en courant perd à chaque foulée quelque chose de sa dignité.',59:'Je suis plus rapide sans mes chaussures de ville, et personne n’avait prévu que je ferais ma séance de course avant huit heures.'}};
 const excerpt=(p,city,paras)=>{const exact=contextual[city.id]?.[p.id];if(exact&&paras.some(s=>s.includes(exact)))return exact;const candidate=paras.find(s=>norm(s).includes(norm(city.name)))||paras[0]||'';return candidate.match(/^.*?[.!?](?=\s|$)/)?.[0]||candidate;};
 let salonPromise;
 function salonDirectory(){return salonPromise??=fetch('/salon-personnages.json?v=mode-ange-1').then(r=>{if(!r.ok)throw Error();return r.json();}).then(rows=>new Map(rows.map(p=>[String(p.id),p]))).catch(e=>{salonPromise=null;throw e;});}
 function profile(person,city,data){
   stopVoice();const token=++profileVersion;if(!dialog){dialog=el('dialog','cm-dialog');dialog.setAttribute('aria-labelledby','cm-person-name');document.body.append(dialog);dialog.addEventListener('close',()=>{profileVersion++;stopVoice();returnFocus?.focus?.({preventScroll:true});});}
   if(!dialog.open){returnFocus=document.activeElement;dialog.showModal();}dialog.replaceChildren();
   const bar=el('div','cm-dialog-bar');bar.append(el('span','cm-kicker',city.name),btn('×',()=>dialog.close(),'cm-close'));bar.lastChild.setAttribute('aria-label',T('Fermer','Close','Cerrar'));
   const hd=el('div','cm-profile-head'),copy=el('div','');const title=el('h2','',person.name);title.id='cm-person-name';copy.append(el('span','cm-kicker',T('Dans le récit','In the story','En el relato')),title,el('p','cm-role',person.role));hd.append(portrait(person),copy);
   const bio=el('section','cm-biography');bio.append(el('h3','',T('Extrait de la fiche de continuité','Continuity profile excerpt (French)','Fragmento de la ficha de continuidad (francés)')),el('p','cm-quote',T('Chargement…','Loading…','Cargando…')));
   const actions=el('div','cm-actions');const invite=el('a','cm-action',T('Inviter dans le Salon 3D','Invite to the 3D Salon','Invitar al salón 3D'));invite.href='/salon-invite.html?ouvrir=inviter&personnage='+person.id;invite.prepend(icon('room'));
   const call=btn(T('Appeler ce personnage','Call this character','Llamar a este personaje'),()=>mountCall(person,call,box),'cm-action');call.prepend(icon('phone'));call.disabled=true;
   const full=btn(T('Lire sa fiche complète','Read the full profile','Leer la ficha completa'),async()=>{try{const rows=await A.portraits();if(token!==profileVersion||!dialog.open)return;bio.replaceChildren(el('h3','',T('Fiche de continuité','Continuity profile (French)','Ficha de continuidad (francés)')),...(rows[person.id]||[]).map(t=>el('p','cm-full',t)));full.disabled=true;}catch{}},'cm-action');full.prepend(icon('book'));
   const box=el('section','cm-call');box.hidden=true;
   actions.append(invite,call,full);dialog.append(bar,hd,bio,actions,box,el('small','cm-disclaimer',T('Portrait illustratif. Conversation imaginée à partir du livre.','Illustrative portrait. Imagined conversation based on the book.','Retrato ilustrativo. Conversación imaginada a partir del libro.')));
   A.portraits().then(rows=>{if(token!==profileVersion||!dialog.open)return;const line=excerpt(person,city,rows[person.id]||[]);bio.lastChild.textContent=line?'« '+line+' »':T('Fiche momentanément indisponible.','Profile temporarily unavailable.','Ficha temporalmente no disponible.');}).catch(()=>{if(token===profileVersion&&dialog.open)bio.lastChild.textContent=T('Fiche momentanément indisponible.','Profile temporarily unavailable.','Ficha temporalmente no disponible.');});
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
 window.TreizeCityMeetings={open,close,addButton,cityFor,towns,locs,portrait};
})();
