export const DISQUES=Object.freeze([
 {title:'Instants Suspendus',explain:'Musique du carnet de route · Flow Music',src:'https://storage.googleapis.com/producer-app-public/clips/ddf8dea2-92fc-43b5-a4d0-15c9a4f38bad.m4a',page:'https://www.flowmusic.app/song/ddf8dea2-92fc-43b5-a4d0-15c9a4f38bad'},
 {title:'Tectonique des Âmes (Opéra)',explain:'Musique du film de présentation · Flow Music',src:'https://storage.googleapis.com/producer-app-public/clips/0ed4d905-5730-4d14-8860-a9affcc4018f.m4a',page:'https://www.flowmusic.app/song/0ed4d905-5730-4d14-8860-a9affcc4018f'},
 {title:'L’Écho des Rayons',explain:'Musique du film Le pas suivant · Flow Music',src:'https://storage.googleapis.com/producer-app-public/clips/4ea34bd9-03d4-4260-888f-002ccb036a85.m4a',page:'https://www.flowmusic.app/song/4ea34bd9-03d4-4260-888f-002ccb036a85'},
 {title:'Effervescence',explain:'Scott Buckley · extrait de la cinématique, volume ajusté',src:'/assets/intro-sound/effervescence-intro.mp3',page:'https://www.scottbuckley.com.au/library/effervescence/',licence:'https://creativecommons.org/licenses/by/4.0/'},
 {title:'Funky Chunk',explain:'Kevin MacLeod · extrait en boucle, avec fondus · Le Danseur',src:'/assets/danse/funky-chunk-loop.mp3',page:'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500054',licence:'https://creativecommons.org/licenses/by/4.0/'},
 {title:'Funkorama',explain:'Kevin MacLeod · extrait adapté en boucle, volume ajusté · À vos marqueurs !',src:'/assets/stoppub/funk-v16.mp3',page:'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100474',licence:'https://creativecommons.org/licenses/by/4.0/'},
 {title:'Prélude pour violoncelle, BWV 1007',explain:'Jean-Sébastien Bach · joué par Chris (Fopseh) · extrait de 16 s, volume ajusté et fondu · Le Café',src:'/assets/prison/bach-cello-prelude-16s.mp3',page:'https://commons.wikimedia.org/wiki/File:Bach_Cello_Suite_1_Prelude_(BWV_1007)_Played_by_Chris.ogg',licence:'https://creativecommons.org/publicdomain/zero/1.0/',licenceLabel:'CC0 1.0'}
].map(Object.freeze));

const premierPodcast=Object.freeze({
 title:'Les Marmousets',explain:'La Voix des chemins · Les Marmousets',
 src:'/assets/podcast/les-marmousets.m4a',page:'/podcast/#les-marmousets',number:1
});

export function lirePodcasts(xml,origin,Parser){
 const feed=new Parser().parseFromString(xml,'application/xml');
 if(feed.querySelector('parsererror'))return [];
 const episodes=new Map([[premierPodcast.src,premierPodcast]]),base=new URL(origin);
 const media=/^\/assets\/podcast\/episodes\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:m4a|mp3)$/;
 const anchor=/^#episode-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
 for(const item of feed.querySelectorAll('rss > channel > item')){
  const title=item.querySelector('title')?.textContent.trim().slice(0,200);
  const enclosure=item.querySelector('enclosure');
  if(!title||!enclosure?.getAttribute('type')?.startsWith('audio/'))continue;
  try{
   const src=new URL(enclosure.getAttribute('url'),base),page=new URL(item.querySelector('link')?.textContent,base);
   if(src.origin!==base.origin||src.username||src.password||src.search||src.hash||!media.test(src.pathname)||
    page.origin!==base.origin||page.username||page.password||page.pathname!=='/podcast/'||!anchor.test(page.hash))continue;
   const number=Number(item.getElementsByTagNameNS('http://www.itunes.com/dtds/podcast-1.0.dtd','episode')[0]?.textContent);
   episodes.set(src.pathname,{title,explain:'La Voix des chemins · '+title,src:src.pathname,page:'/podcast/'+page.hash,number:Number.isInteger(number)&&number>1?number:Infinity});
  }catch{}
 }
 return [...episodes.values()].sort((a,b)=>a.number-b.number);
}

export function mountTourneDisque({T,indoor,inside,clearInput,doc=document,win=window}){
 const trigger=doc.getElementById('salonTourneDisqueButton');
 if(!trigger)return null;
 const rig=new T.Group();rig.name='Le tourne-disque';rig.position.set(2.84,0,-1.7);rig.rotation.y=-Math.PI/2;indoor.add(rig);
 const material=(color,roughness=.85)=>new T.MeshStandardMaterial({color,roughness});
 const timber=material(0x5e3d2c),edge=material(0x8e6346),matte=material(0x262625,.68),brass=material(0xb4a061,.45),label=material(0xc7ab77);
 function part(geometry,material,x,y,z,parent=rig){const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
 function block(w,h,d,x,y,z,m){return part(new T.BoxGeometry(w,h,d),m,x,y,z);}
 // A compact wall-side stand beside the arcade keeps the main passage free.
 block(.46,.51,.36,0,.37,0,timber);
 block(.48,.044,.38,0,.647,0,edge);
 for(const x of [-.173,.173])for(const z of [-.125,.125])block(.036,.16,.036,x,.078,z,timber);
 block(.41,.085,.32,0,.71,0,timber);
 block(.39,.012,.30,0,.759,0,matte);
 const vinyl=new T.Group();vinyl.position.set(-.043,.777,.006);rig.add(vinyl);
 part(new T.CylinderGeometry(.131,.131,.009,36),matte,0,0,0,vinyl);
 part(new T.CylinderGeometry(.044,.044,.0018,20),label,0,.005,0,vinyl);
 part(new T.CylinderGeometry(.007,.007,.004,12),brass,.019,.006,0,vinyl);
 part(new T.CylinderGeometry(.008,.008,.013,12),brass,0,.009,0,vinyl);
 part(new T.CylinderGeometry(.028,.028,.022,16),brass,.145,.776,-.09);
 const arm=block(.012,.012,.158,.112,.795,-.038,brass);arm.rotation.y=-.44;
 block(.022,.016,.028,.08,.794,.038,matte);

 const node=(name,text)=>{const el=doc.createElement(name);if(text)el.textContent=text;return el;};
 const button=(text)=>{const el=node('button',text);el.type='button';return el;};
 const panel=node('dialog');panel.className='salon-arcade salon-tourne-disque';panel.setAttribute('aria-labelledby','salon-tourne-disque-title');
 const head=node('header'),title=node('h2','Le tourne-disque'),close=button('×');
 title.id='salon-tourne-disque-title';close.setAttribute('aria-label','Fermer le tourne-disque');head.append(title,close);
 const labelDisque=node('label','Choisir un disque ou un épisode'),select=node('select');
 const musique=node('optgroup'),podcasts=node('optgroup');
 musique.label='Musiques';podcasts.label='Podcasts · La Voix des chemins';
 const option=(parent,track,value)=>{const entry=node('option',track.title);entry.value=value;parent.append(entry);};
 for(let i=0;i<DISQUES.length;i++)option(musique,DISQUES[i],String(i));
 option(podcasts,premierPodcast,premierPodcast.src);
 select.append(musique,podcasts);
 let episodes=new Map([[premierPodcast.src,premierPodcast]]);
 let feedRequest=0;
 async function refreshPodcasts(){
  const ticket=++feedRequest;
  try{
   const response=await win.fetch('/podcast/rss.xml',{credentials:'omit'});
   if(!response.ok||!panel.open||ticket!==feedRequest)return;
   // The canonical feed uses absolute production URLs, including on previews.
   const list=lirePodcasts(await response.text(),'https://tectonique-des-ames.com',win.DOMParser);
   if(!panel.open||ticket!==feedRequest||!list.length)return;
   const chosen=select.value;
   episodes=new Map(list.map(track=>[track.src,episodes.get(track.src)||track]));
   podcasts.replaceChildren();
   for(const track of episodes.values())option(podcasts,track,track.src);
   select.value=episodes.has(chosen)||DISQUES[Number(chosen)]?chosen:'0';
   describe();
  }catch{/* Music and the first episode stay available without the feed. */}
 }
 labelDisque.append(select);
 const buttons=node('div');buttons.className='tourne-disque-controls';const play=button('Écouter'),stopButton=button('Arrêter');buttons.append(play,stopButton);
 const status=node('p','');status.setAttribute('role','status');
 const info=node('p'),credit=node('a'),license=node('a');
 for(const a of [credit,license]){a.target='_blank';a.rel='noopener noreferrer';}
 const allPodcasts=node('a','Voir tous les épisodes →');allPodcasts.className='tourne-disque-library';allPodcasts.href='/podcast/';allPodcasts.target='_blank';allPodcasts.rel='noopener noreferrer';
 info.append(credit,doc.createTextNode(' '),license);
 const audio=node('audio');audio.preload='none';audio.volume=.35;audio.hidden=true;
 let source=null,origin=null,request=0,spinning=false;
 const selected=()=>episodes.get(select.value)||DISQUES[Number(select.value)]||DISQUES[0];
 function describe(){const track=selected();credit.textContent=track.explain;credit.href=track.page;license.hidden=!track.licence;if(track.licence){license.href=track.licence;license.textContent=track.licenceLabel||'CC BY 4.0';}else license.removeAttribute('href');}
 function reset(){
  request++;spinning=false;audio.pause();try{audio.currentTime=0;}catch{}
  play.textContent='Écouter';stopButton.disabled=true;status.textContent='';
 }
 function go(){
  if(!panel.open||!inside())return;
  const track=selected();
  if(source===track&&!audio.paused){request++;audio.pause();status.textContent='En pause : '+track.title;return;}
  if(source!==track){source=track;audio.volume=track.number ? .75 : .35;audio.src=track.src;}
  const token=++request;stopButton.disabled=false;status.textContent='Chargement audio…';
  let started;
  try{started=audio.play();}catch{started=Promise.reject();}
  Promise.resolve(started).catch(()=>{
   if(token!==request||!panel.open)return;
   reset();status.textContent='La lecture n’a pas pu démarrer. Réessaie ou ouvre la source ci-dessous.';
  });
 }
 audio.addEventListener('playing',()=>{if(!panel.open||!inside()){reset();return;}spinning=true;play.textContent='Pause';stopButton.disabled=false;status.textContent='En écoute : '+selected().title;});
 audio.addEventListener('pause',()=>{if(audio.paused){spinning=false;play.textContent='Écouter';}});
 audio.addEventListener('waiting',()=>{spinning=false;});
 audio.addEventListener('ended',reset);
 audio.addEventListener('error',()=>{if(!panel.open||!source)return;reset();status.textContent='Cet audio est indisponible. Tu peux ouvrir la source ci-dessous.';});
 play.onclick=go;stopButton.onclick=reset;
 select.addEventListener('change',()=>{reset();if(source){audio.removeAttribute('src');source=null;audio.load();}describe();});
 panel.append(head,labelDisque,buttons,status,info,audio,allPodcasts);doc.body.append(panel);describe();stopButton.disabled=true;
 function dismiss(){reset();if(panel.open)panel.close();}
 close.onclick=dismiss;panel.addEventListener('cancel',reset);panel.addEventListener('close',()=>{reset();clearInput();origin?.focus?.({preventScroll:true});origin=null;});
 panel.addEventListener('click',event=>{if(event.target===panel)dismiss();});
 win.addEventListener('pagehide',dismiss);
 function open(from){if(!inside()||panel.open)return;origin=from;clearInput();panel.showModal();play.focus();void refreshPodcasts();}
 trigger.onclick=()=>open(trigger);
 const sync=()=>{trigger.hidden=!inside();if(trigger.hidden&&panel.open)dismiss();};
 sync();
 return {
  has(object){if(!inside())return false;for(;object;object=object.parent)if(object===rig)return true;return false;},
  open,close:dismiss,sync,active:()=>panel.open,
  tick(dt){if(spinning&&!audio.paused&&panel.open)vinyl.rotation.y-=dt*Math.PI*2*33.333/60;}
 };
}
