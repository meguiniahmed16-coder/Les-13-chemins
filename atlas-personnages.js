/* Atlas de lecture commun à la carte, aux chemins et aux jeux. */
(() => {
 'use strict';
 const element = (tag, cls, text) => {
   const node = document.createElement(tag);
   if (cls) node.className = cls;
   if (text != null) node.textContent = text;
   return node;
 };
 const button = (label, action, cls='ap-button') => {
   const b=element('button',cls,label); b.type='button'; b.addEventListener('click',action); return b;
 };
 const normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').toLocaleLowerCase('fr');
 const number = n => String(n).padStart(3,'0');
 function resource(file, transform) {
   let pending;
   return () => pending ||= fetch(file).then(r=>{
     if(!r.ok) throw Error('Atlas indisponible');
     return r.json();
   }).then(transform).catch(e=>{pending=null;throw e;});
 }
 const directory=resource('/atlas-repertoire.json', data=>({
   ...data, byId:new Map(data.people.map(p=>[p.id,p])),
   byCity:new Map(data.cities.map(c=>[c.id,data.people.filter(p=>p.places.some(s=>s.city===c.id))]))
 }));
 const portraits=resource('/atlas-continuites.json', x=>x);
 const cast={
   'jouable-1-1':[7,289,106],'jouable-2-1':[7,44,59],'jouable-3-1':[7,278],
   'jouable-4-1':[7,229],'jouable-5-1':[7,229],'jouable-5-2':[7,295],
   'jouable-manifestation':[7],'jouable-cyrano':[7,74],'jouable-rencontre':[7,258],
   stoppub:[7,203,267],demenagement:[7,258],frontiere:[7,346,129],rire:[7,110,258],
   traitre:[7],peguy:[7,302,283],
   'jouable-6-1':[7,258,110],'jouable-7-1':[7],'jouable-8-1':[7,24],
   'jouable-9-1':[7,350],'jouable-10-1':[7,123,94],'jouable-11-1':[7],
   'jouable-12-1':[7,275],'jouable-13-1':[7,327]
 };
 const games={
   'arcade-marmousets':['jouable-1-1',1],'arcade-a410':['jouable-2-1',1],
   'arcade-catalogne':['jouable-3-1',1],'arcade-catalogne-3d':['jouable-3-1',1],
   'jeu-bosnie':['jouable-4-1',2],'sarajevo-v31':['jouable-4-1',2],'jeu-danse':['jouable-5-1',3],'jeu-yoyo':['jouable-5-2',4],
   'jeu-manifestation':['jouable-manifestation',4],'jeu-cyrano':['jouable-cyrano',5],
   'jeu-cyrano-bd':['jouable-cyrano',5],'jeu-rencontre':['jouable-rencontre',6],
   'jeu-stoppub':['stoppub',7],'jeu-demenagement':['demenagement',8],'jeu-frontiere':['frontiere',10],
   'jeu-faire-rire':['rire',11],'jeu-le-traitre':['traitre',12],'jeu-chemin-peguy':['peguy',13]
 };
 // Ordre éditorial ; les variantes 2D et 3D mènent au même extrait.
 const stories=[
   ['jouable-1-1','Les Marmousets','arcade-marmousets',1,1],
   ['jouable-2-1','Le départ du lycée','arcade-a410',2,1],
   ['jouable-3-1','Barcelone','arcade-catalogne-3d',3,1],
   ['jouable-4-1','Sarajevo','jeu-bosnie',4,1],
   ['jouable-5-1','Le danseur','jeu-danse',5,1],
   ['jouable-manifestation','Camarades !','jeu-manifestation'],
   ['jouable-5-2','La prison','jeu-yoyo',5,2],
   ['jouable-cyrano','Cyrano','jeu-cyrano-bd'],
   ['jouable-rencontre','Tu veux bien t’occuper de moi ?','jeu-rencontre'],
   ['stoppub','À vos marqueurs !','jeu-stoppub'],
   ['demenagement','D’un trottoir à l’autre','jeu-demenagement'],
   ['frontiere','La frontière'],
 ].map(([id,title,game,niveau,plateau])=>({id,title,game:game?'/'+game+'.html':null,
    read:niveau?'/lecture.html?niveau='+niveau+'&plateau='+plateau:id.startsWith('jouable-')?'/jeu.html?extrait='+id.slice(8):'/jeu.html?scene='+id+'&vue=text'}));
 const storyById=new Map(stories.map(s=>[s.id,s]));
 const storyForGame=key=>storyById.get((games[key]||[])[0]);
 function passageLink(text,url,cls='ap-passage-link'){
   const a=element('a',cls,text);a.href=url;return a;
 }
 function storyNav(scene,{compact=false}={}){
   const story=storyById.get(scene);if(!story)return null;
   const nav=element('nav',compact?'ap-passage-links ap-passage-compact':'ap-passage-links');
   nav.dataset.apStory=scene;nav.setAttribute('aria-label','Du jeu au récit : '+story.title);
   const read=passageLink('Lire l’extrait',story.read);read.title=story.title;nav.append(read);
   const next=stories[stories.indexOf(story)+1];
   if(next){
     const a=passageLink('Lire la suite',next.read);
     a.title=next.title;a.setAttribute('aria-label','Lire la suite : '+next.title);nav.append(a);
   }
   return nav;
 }
 function excerptLink(scene){
   const story=storyById.get(scene);
   return story?.game?passageLink('Jouer cette scène',story.game,'upcoming-button ap-play-excerpt'):null;
 }

 let dialog,content,opener,revision=0;
 function prepare() {
   if(dialog) return;
   dialog=element('dialog','ap-dialog');dialog.setAttribute('aria-labelledby','ap-person-name');
   const bar=element('div','ap-dialogbar');
   bar.append(element('span','', 'Atlas des personnages'),button('Fermer ×',()=>dialog.close(),'ap-dismiss'));
   content=element('div','ap-dialogbody');dialog.append(bar,content);document.body.append(dialog);
   dialog.addEventListener('close',()=>{revision++;if(opener?.isConnected)opener.focus({preventScroll:true});});
   dialog.addEventListener('click',e=>{if(e.target===dialog){
     const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
   }});
 }
 function heading(p,full) {
   content.replaceChildren();
   content.append(element('p','ap-meta',p.id?'Nº '+number(p.id)+(full?' · Continuité':' · Dans le récit'):'Personnage du jeu'));
   const title=element('h2','',p.name);title.id='ap-person-name';title.tabIndex=-1;content.append(title);
   dialog.scrollTop=0;title.focus({preventScroll:true});
 }
 function discussButton(p,data,city=null){
   return button('Écrire à '+p.name,async ()=>{
     prepare();
     if(!dialog.open){opener=document.activeElement;dialog.showModal();}
     const ticket=++revision;
     heading(p,false);
     content.querySelector('.ap-meta').textContent='Discussion';
     content.append(button('← Sa continuité',()=>read(p,data,city),'ap-return'));
     const host=element('section','ap-chat','Ouverture de la discussion…');content.append(host);
     try{
       const {mountDiscussion}=await import('./atlas-discussion.js');
       if(ticket!==revision||!dialog.open)return;
       host.replaceChildren();mountDiscussion(host,p,String(p.id||p.chatId));
     }catch{
       if(ticket===revision&&dialog.open)host.replaceChildren(element('p','','La discussion n’a pas pu s’ouvrir.'),discussButton(p,data,city));
     }
   },'ap-primary ap-write');
 }
 function inviteLink(p){
   if(!Number.isInteger(p.id)||p.id<1||p.id>400)return null;
   const a=element('a','ap-primary ap-invite','Inviter '+p.name+' dans le salon');
   a.href='/salon-invite.html?ouvrir=inviter&personnage='+p.id;
   return a;
 }
 function show(p,data,city=null) {
   prepare();
   if(!dialog.open){opener=document.activeElement;dialog.showModal();}
   revision++;heading(p,false);
   content.append(element('p','ap-role',p.role));
   const places=p.places||[];
   const selected=city?places.filter(s=>s.city===city):places;
   if(selected.length){
     const list=element('ul','ap-places');
     selected.forEach(s=>list.append(element('li','',s.place+(s.mode?' · '+s.mode:'')+(s.pages?' · p. '+s.pages:''))));
     content.append(list);
   }
   const expand=button('En savoir plus sur '+p.name,()=>read(p,data,city),'ap-primary');content.append(expand,discussButton(p,data,city));const invite=inviteLink(p);if(invite)content.append(invite);
 }
 async function read(p,data,city) {
   const ticket=++revision;heading(p,true);
   content.append(button('← Son interaction dans le récit',()=>show(p,data,city),'ap-return'),discussButton(p,data,city));
   const invite=inviteLink(p);if(invite)content.append(invite);
   const area=element('div','ap-prose','Chargement du portrait…');content.append(area);
   try{
     const paragraphs=p.id?(await portraits())[p.id]:p.paragraphs;
     if(ticket!==revision||!dialog.open)return;
     if(!paragraphs?.length)throw Error();
     area.replaceChildren(...paragraphs.map(t=>element('p','',t)));
     if(p.links?.length){
       const links=element('div','ap-relations');links.append(element('h3','','Au fil des rencontres'));
       p.links.forEach(r=>{
         const other=data.byId.get(r.id);if(!other)return;
         const line=element('div','');line.append(button(other.name,()=>show(other,data),'ap-link'),element('p','',r.text+' · p. '+r.pages));links.append(line);
       });content.append(links);
     }
   }catch{if(ticket===revision){area.replaceChildren(element('p','','Le portrait n’a pas pu être chargé.'),button('Réessayer',()=>read(p,data,city)));}}
 }
 function chip(p,fn,detail=false){
   const b=button('',fn,'ap-chip');b.append(element('span','ap-chipnum',p.id?number(p.id):'✦'),element('span','ap-chipname',p.name));
   if(detail)b.append(element('small','',p.role));
   b.title=p.name+' · '+p.role;
   b.setAttribute('aria-label',p.name+' · '+p.role);
   return b;
 }
 function roster(data,scene,chapter) {
   const ids=cast[scene]||[7];
   const present=ids.map(id=>data.byId.get(id)).filter(Boolean);
   if(scene==='traitre'){
     const extras=window.TreizeUpcomingData;
     for(const key of extras?.scenes.find(s=>s.id===scene)?.people||[]){
       if(key!=='ahmed'&&extras.profiles[key])present.push({...extras.profiles[key],chatId:'salon-'+key});
     }
   }
   const remaining=(data.chapters[Number(chapter)]||[]).filter(id=>!ids.includes(id)).map(id=>data.byId.get(id));
   return {present,remaining};
 }
 function mountRoster(host,scene,chapter,collapsed=false) {
   if(!host||host.querySelector(':scope > .ap-roster'))return;
   const wrap=element(collapsed?'details':'div','ap-roster');
   if(collapsed)wrap.append(element('summary','','Les personnages du chapitre '+Number(chapter)));
   const area=element('div','ap-rosterbody');wrap.append(area);host.append(wrap);
   let started=false;
   async function fill(){
     if(started)return;started=true;area.textContent='Chargement des personnages…';
     try{
       const data=await directory();const {present,remaining}=roster(data,scene,chapter);
       area.replaceChildren();
       for(const [label,group] of [['Dans cette scène',present],['Les personnages que vous ne connaissez pas encore',remaining]]){
         if(!group.length)continue;
         area.append(element('h3','',label));const grid=element('div','ap-rostergrid');
         group.forEach(p=>grid.append(chip(p,()=>show(p,data),true)));area.append(grid);
       }
     }catch{started=false;area.replaceChildren(element('p','','Les personnages n’ont pas pu être chargés.'),button('Réessayer',fill));}
   }
   if(collapsed)wrap.addEventListener('toggle',()=>{if(wrap.open)fill();});else fill();
 }
 const sceneAliases={
   'jouable-2-1':[[44,'le directeur'],[59,'le responsable de cycle','responsable de cycle'],[131,'ma mère']],
   'jouable-5-2':[[295,'La voix']],
   frontiere:[[346,'un gaillard détendu'],[129,'Le plus inquiet']],
   rire:[[110,'ma fille']],
 };
 function mentionIndex(data,scene,chapter){
   const {present,remaining}=roster(data,scene,chapter);
   const scoped=[...new Map([...present,...remaining].filter(Boolean).map(p=>[p.id||p.chatId,p])).values()];
   const labels=new Map();
   const add=(name,p)=>{
     const key=normal(name);
     if(!key)return;
     const existing=labels.get(key);
     if(existing===undefined)labels.set(key,{name,p});
     else if(existing&&existing.p!==p)labels.set(key,null);
   };
   for(const p of scoped){
     add(p.name,p);
     // A short name is allowed only if unambiguous in this chapter.
     const first=p.name.split(/\s+/)[0];
     if(first!==p.name&&!/^(?:Le|La|Les|Un|Une)$/i.test(first))add(first,p);
   }
   // Full names outside the chapter are safe only if they identify one person.
   for(const p of data.people)if(/^[\p{Lu}][\p{L}’'\-]+\s+[\p{Lu}][\p{L}’'\-]+/u.test(p.name)&&!scoped.includes(p))add(p.name,p);
   for(const [id,...aliases] of sceneAliases[scene]||[]){
     const p=data.byId.get(id);
     if(p)for(const alias of aliases)add(alias,p);
   }
   return [...labels.values()].filter(Boolean).sort((a,b)=>b.name.length-a.name.length);
 }
 async function linkPeople(host,scene,chapter){
   if(!host||host.dataset.apInline)return;
   host.dataset.apInline='pending';
   try{
     const data=await directory();
     if(!host.isConnected){delete host.dataset.apInline;return;}
     const labels=mentionIndex(data,scene,chapter);
     const byName=new Map(labels.map(({name,p})=>[name.toLocaleLowerCase('fr'),p]));
     const esc=name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
     const pattern=labels.map(({name})=>esc(name)).join('|');
     if(!pattern)return;
     const find=new RegExp('(?<![\\p{L}\\p{M}\\p{N}-])(?:'+pattern+')(?![\\p{L}\\p{M}\\p{N}-])','giu');
     if(scene==='jouable-4-1'&&!host.previousElementSibling?.classList.contains('ap-narrator')){
       const narrator=data.byId.get(7);
       if(narrator){
         const stamp=element('p','ap-narrator','Récit d’');
         stamp.append(inlineCharacter(narrator.name,narrator,data,scene));host.before(stamp);
       }
     }
     const seen=new Set();
     const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT), nodes=[];
     while(walker.nextNode()){const node=walker.currentNode;if(!node.parentElement.closest('a,button,script,style'))nodes.push(node);}
     for(const node of nodes){
       const text=node.data,frag=document.createDocumentFragment();let end=0;
       for(const match of text.matchAll(find)){
         const p=byName.get(match[0].toLocaleLowerCase('fr')),key=p?.id||p?.chatId;
         if(!key||seen.has(key))continue;
         seen.add(key);
         frag.append(text.slice(end,match.index),inlineCharacter(match[0],p,data,scene));end=match.index+match[0].length;
       }
       if(end){frag.append(text.slice(end));node.replaceWith(frag);}
     }
     host.dataset.apInline='ready';
   }catch{delete host.dataset.apInline;}
 }
 let activeInline=null,inlineCounter=0;
 function inlineCharacter(label,p,data,scene){
   const wrap=element('span','ap-inline-shell');
   const a=element('a','ap-inline-person',label);
   a.href=p.id?'/jeu.html?personnage='+p.id:'#ap-person-name';
   a.setAttribute('aria-expanded','false');
   const bubble=element('span','ap-inline-bubble');
   bubble.id='ap-inline-options-'+(++inlineCounter);a.setAttribute('aria-controls',bubble.id);
   bubble.hidden=true;bubble.setAttribute('role','group');bubble.setAttribute('aria-label','Découvrir '+p.name);
   const bio=button('Biographie',()=>{close();a.focus({preventScroll:true});prepare();opener=a;show(p,data);void read(p,data);},'ap-inline-option');
   bio.setAttribute('aria-label','Biographie : '+p.name);
   const salon=inviteLink(p);
   if(salon){salon.className='ap-inline-option';salon.textContent='Salon';salon.setAttribute('aria-label','Inviter '+p.name+' dans le salon');}
   const map=element('a','ap-inline-option','Carte');
   map.href=p.id?'/carte.html?vue=personnages&personnage='+p.id+'&repere=1':'/carte.html?vue=personnages&scene='+encodeURIComponent(scene);
   map.setAttribute('aria-label','Voir '+p.name+' sur la carte');
   const ribbon=element('span','ap-inline-ribbon');
   const initials=p.name.match(/\p{Lu}/gu)?.slice(0,2).join('')||'✦';
   const seal=element('span','ap-inline-seal',initials);seal.setAttribute('aria-hidden','true');
   const heading=element('span','ap-inline-heading');
   heading.append(element('small','','Carnet des rencontres'),element('strong','',p.name));
   ribbon.append(seal,heading);
   const actions=element('span','ap-inline-actions');
   const sketches={
     bio:'M12 6c-3-3-6-3-9-2v14c3-1 6-1 9 2 3-3 6-3 9-2V4c-3-1-6-1-9 2v14M6 8l3 .5M6 12l3 .5m6-4 3-.5m-3 4 3-.5',
     salon:'M7 12V8a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v4M5 10a2 2 0 0 1 2 2v2h10v-2a2 2 0 0 1 4 0v5H3v-5a2 2 0 0 1 2-2Zm0 7v3m14-3v3',
     map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15M6 10l.01.01M12 13l.01.01M18 10l.01.01'
   };
   for(const [control,key,text] of [[bio,'bio','Biographie'],[salon,'salon','Le salon'],[map,'map','La carte']]){
     if(!control)continue;
     const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
     svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
     const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',sketches[key]);svg.append(path);
     control.replaceChildren(svg,element('span','',text));actions.append(control);
   }
   bubble.append(ribbon,actions);
   let timer=null;
   function position(){
     if(bubble.hidden)return;
     const r=a.getBoundingClientRect(),width=bubble.offsetWidth,height=bubble.offsetHeight;
     bubble.style.left=Math.max(8,Math.min(innerWidth-width-8,r.left))+'px';
     bubble.style.top=(r.bottom+height+6<innerHeight-8?r.bottom+6:Math.max(8,r.top-height-6))+'px';
   }
   function close(){
     clearTimeout(timer);bubble.hidden=true;a.setAttribute('aria-expanded','false');
     if(activeInline?.close===close)activeInline=null;
     window.removeEventListener('scroll',position,true);window.removeEventListener('resize',position);
   }
   function open(){
     clearTimeout(timer);
     if(!bubble.hidden)return;
     activeInline?.close();activeInline={close,wrap};bubble.hidden=false;
     a.setAttribute('aria-expanded','true');position();
     window.addEventListener('scroll',position,true);window.addEventListener('resize',position);
   }
   wrap.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')open();});
   wrap.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!bubble.contains(document.activeElement))timer=setTimeout(close,180);});
   bubble.addEventListener('pointerenter',()=>clearTimeout(timer));
   wrap.addEventListener('focusout',e=>{if(e.relatedTarget&&!wrap.contains(e.relatedTarget))close();});
   wrap.addEventListener('keydown',e=>{if(e.key==='Escape'&&!bubble.hidden){e.preventDefault();e.stopPropagation();close();a.focus();}});
   a.addEventListener('click',e=>{
     if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
     e.preventDefault();if(bubble.hidden)open();else if(e.detail!==0&&matchMedia('(hover: none)').matches)close();
   });
   wrap.append(a,bubble);
   return wrap;
 }

 function openProfileFromUrl(){
   const id=new URLSearchParams(location.search).get('personnage');
   if(!/^[1-9]\d{0,2}$/.test(id||''))return;
   void directory().then(data=>{const p=data.byId.get(Number(id));if(p)show(p,data);}).catch(()=>{});
 }

 function frameRosters(){
   function bind(frame){
     const src=frame.getAttribute('src');if(!src)return;
     let url;try{url=new URL(src,location.href);}catch{return;}
     if(url.origin!==location.origin)return;
     const path=url.pathname.split('/');const key=(path.at(-1)==='index.html'&&path.at(-2)==='sarajevo-v31')?'sarajevo-v31':path.at(-1).replace(/\.html$/,'');
     const game=games[key], host=frame.closest('dialog');
     if(!host||!game||host.querySelector('.ap-framebutton'))return;
     const trigger=button('Personnages du chapitre '+game[1],()=>{
       const reader=element('dialog','ap-dialog');reader.setAttribute('aria-label','Les personnages du chapitre '+game[1]);
       const bar=element('div','ap-dialogbar');bar.append(element('span','','Chapitre '+game[1]),button('Revenir au jeu ×',()=>reader.close(),'ap-dismiss'));
       const body=element('div','ap-dialogbody');reader.append(bar,body);document.body.append(reader);
       mountRoster(body,...game);reader.addEventListener('close',()=>{reader.remove();trigger.focus({preventScroll:true});},{once:true});reader.showModal();
     },'ap-framebutton');
     const actions=host.querySelector('.arcade-under-actions');
     const nav=storyNav(game[0],{compact:true});
     if(actions){actions.append(trigger);if(nav)actions.append(nav);}
     else{frame.after(trigger);if(nav)trigger.after(nav);}
   }
   document.querySelectorAll('dialog iframe[src]').forEach(bind);
   new MutationObserver(events=>{for(const e of events){
     if(e.type==='attributes'&&e.target.tagName==='IFRAME')bind(e.target);
     else for(const n of e.addedNodes)if(n.nodeType===1){if(n.matches('iframe[src]'))bind(n);else n.querySelectorAll('iframe[src]').forEach(bind);}
   }}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});
 }
 function inGamePassage(key,scene){
   // Use the games' own finish panels; this is a reading link, never a score event.
   const byKey={
     'arcade-marmousets':['#finished',n=>!n.hidden],
     'jeu-bosnie':['#game',()=>window.SarajevoCinema?.stage==='done'],
     'jeu-manifestation':['#walkActions',n=>!n.hidden&&document.querySelector('#walkNotice')?.textContent.startsWith('Les trois épreuves sont réussies.')],
     'arcade-a410':['#content',n=>!!n.querySelector('.result-number')],
     'arcade-catalogne':['#overlay',n=>n.classList.contains('won')],
     'arcade-catalogne-3d':['#overlay .overlay-card',n=>n.querySelector('#overlayTitle')?.textContent==='Mission accomplie !'],
     'jeu-danse':['#victory .modal-card',n=>!n.closest('#victory').hidden],
     'jeu-yoyo':['#overlay .overlay-card',n=>document.body.dataset.mode==='won'&&!n.closest('#overlay').hidden],
     'jeu-cyrano-bd':['#ending',n=>!n.hidden],
     'jeu-rencontre':['#choices',()=>/fin de la séquence|Un autre chemin/.test(document.querySelector('#stepTitle')?.textContent||'')],
     'jeu-stoppub':['#complete',n=>!n.hidden],
   };
   const end=byKey[key];if(!end)return;
   const [selector,visible]=end,target=document.querySelector(selector);
   const story=storyById.get(scene),next=stories[stories.indexOf(story)+1];
   if(!target||!story||!next)return;
   const nav=element('nav','ap-passage-links ap-passage-compact ap-result-passage');
   nav.setAttribute('aria-label','Reprendre le récit');
   const a=passageLink('Lire la suite',next.read);
   a.setAttribute('aria-label','Lire la suite : '+next.title);a.target='_top';nav.append(a);
   const refresh=()=>{
     if(visible(target)){if(!nav.isConnected)target.append(nav);}
     else if(nav.isConnected)nav.remove();
   };
   new MutationObserver(refresh).observe(target.parentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class'],characterData:true});
   refresh();
 }

 function standalone(){
   document.addEventListener('pointerdown',e=>{if(activeInline&&!activeInline.wrap.contains(e.target))activeInline.close();},true);
   const path=location.pathname.split('/').filter(Boolean);const key=path.at(-1)==='index.html'&&path.at(-2)==='sarajevo-v31'?'sarajevo-v31':path.at(-1).replace(/\.html$/,'');const game=games[key];
   if(key==='jeu'){frameRosters();openProfileFromUrl();}
   if(!game)return;
   if(key==='jeu-rencontre')linkPeople(document.querySelector('#standaloneReader .rendezvous-excerpt'),game[0],game[1]);
   inGamePassage(key,game[0]);
   if(window.self!==window.top)return;
   const footer=element('footer','ap-gamefooter');document.body.append(footer);
   const nav=key==='jeu-demenagement'?null:storyNav(game[0]);if(nav){footer.append(nav);document.documentElement.classList.add('ap-story-game');}
   if(key==='jeu-bosnie')document.documentElement.classList.add('ap-sarajevo-wrapper');
   document.documentElement.classList.add('ap-standalone');
   const fixed=Array.from(document.body.children).find(n=>n!==footer&&getComputedStyle(n).position==='fixed'&&n.getBoundingClientRect().height>=innerHeight*.8);
   if(fixed){fixed.classList.add('ap-game-screen');footer.classList.add('ap-after-screen');}
   mountRoster(footer,...game,true);
 }
 window.TreizeAtlasPersonnages={element,button,normal,number,directory,portraits,chip,show,discussButton,roster,mountRoster,linkPeople,mentionIndex,games,cast,stories,storyById,storyForGame,storyNav,excerptLink};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',standalone);else standalone();
})();
