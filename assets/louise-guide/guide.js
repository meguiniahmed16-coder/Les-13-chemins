(() => {
 'use strict';
 if(window.self!==window.top||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
 const rootPages=new Set(`index presentation contact parcours-editeurs jeu carte lecture dialogues l-odeur-du-bois atelier-fabrication atelier auteur le-livre extrait-chemin-de-compostelle extrait-sarajevo extraits-a-emporter ahmed-marie soutien le-depart-a-deux mode_emploi mode_emploi_treize_chemins mentions-legales confidentialite conditions-de-vente retractation arcade-a410 arcade-catalogne-3d arcade-catalogne arcade-marmousets jeu-bosnie jeu-chemin-peguy jeu-cyrano-bd jeu-cyrano jeu-danse jeu-demenagement jeu-faire-rire jeu-frontiere jeu-le-traitre jeu-manifestation jeu-rencontre jeu-stoppub jeu-yoyo prison-3d-prototype`.split(' '));
 function allowed(path){
   if(path==='/'||/^[a-z0-9_-]+$/i.test(path.slice(1).replace(/\.html\/?$|\/$/,''))
       &&rootPages.has(path.slice(1).replace(/\.html\/?$|\/$/,'')))return true;
   return /^\/(?:videos|blog|jeux|boutique|journal|podcast|salon-3d|sarajevo-v31)(?:\/[a-z0-9][a-z0-9_-]*)*(?:\.html)?\/?$/i.test(path)
    && !/(?:^|\/)(?:admin(?:[-.][^/]*)?|membres?|editeurs|connexion|inscription|desinscription|prive|checkout|paiement|drafts?|brouillons?|invites?|preview|api|assets)(?:\/|\.|$)/i.test(path);
 }
 const path=location.pathname.replace(/^\/films(?=\/|$)/,'/videos');
 const scenes=new Set(`marmousets lycee barcelone sarajevo danse camarades prison cyrano rencontre stoppub demenagement frontiere traitre rire peguy jouable-1-1 jouable-2-1 jouable-3-1 jouable-4-1 jouable-5-1 jouable-5-2 jouable-6-1 jouable-7-1 jouable-11-1 jouable-manifestation jouable-cyrano jouable-rencontre`.split(' '));
 const readingScenes=Object.freeze({
  '1:1':'jouable-1-1','2:1':'jouable-2-1','3:1':'jouable-3-1','4:1':'jouable-4-1',
  '5:1':'jouable-5-1','5:2':'jouable-5-2','6:1':'jouable-6-1','7:1':'jouable-7-1','11:1':'jouable-11-1',
 });
 function currentScene(){
   const params=new URLSearchParams(location.search);
   if(/^\/(?:jeu|lecture|carte)(?:\.html)?\/?$/.test(path)){
     const activeScene=document.querySelector('#upcomingReader[open] [data-upcoming-scene]:not([hidden])')?.dataset.upcomingScene;
     if(scenes.has(activeScene))return activeScene;
     const scene=params.get('scene');if(scenes.has(scene))return scene;
     if(/^\/lecture(?:\.html)?\/?$/.test(path)){
        const n=params.get('niveau'),p=params.get('plateau')||'1';
        return readingScenes[n+':'+p];
     }
   }
 }
 if(!allowed(path)||(!/^\/jeu(?:\.html)?\/?$/.test(path)&&new URLSearchParams(location.search).has('embedded')))return;
 if(/^\/(?:arcade[-/]|jeu[-/]|jeux\/|sarajevo-v31(?:\/|$)|prison-3d-)/.test(path))document.documentElement.classList.add('louise-guide-game');
 const portrait='/assets/lectures/louise-portrait-1080-v1.webp';
 const make=(tag,attrs={},message='')=>{const el=document.createElement(tag);if(["div","span","section"].includes(tag))el.setAttribute("data-nosnippet","");for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);el.textContent=message;return el;};
 const launch=make('button',{class:'louise-guide-launch',type:'button','aria-label':'Demander à Louise','aria-haspopup':'dialog','aria-controls':'louise-guide-dialog'});
 const photo=make('img',{src:portrait,alt:'',class:'louise-guide-photo',width:'40',height:'40',decoding:'async',loading:'lazy'});
 const mark=make('span',{class:'louise-guide-mark','aria-hidden':'true'});
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const shape=document.createElementNS('http://www.w3.org/2000/svg','path');
 svg.setAttribute('viewBox','0 0 24 24');shape.setAttribute('d','M19 11a7 7 0 0 1-7 7H9l-4 3v-6a7 7 0 1 1 14-4ZM9 11h6m-6 3h4');svg.append(shape);mark.append(svg);
 launch.append(photo,mark,make('span',{class:'louise-guide-tooltip','aria-hidden':'true'},'Demander à Louise'));
 if(window.LouiseTelephone?.mount({launch,make,portrait,path,currentScene}))return;

 const dialog=make('dialog',{class:'louise-guide-dialog',id:'louise-guide-dialog','aria-labelledby':'louise-guide-title'});
 const head=make('header',{class:'louise-guide-head'});
 const title=make('h2',{id:'louise-guide-title'},'Appel avec Louise');
 const close=make('button',{class:'louise-guide-close',type:'button','aria-label':'Raccrocher'},'×');
 head.append(make('img',{src:portrait,alt:'',width:'38',height:'38',decoding:'async',loading:'lazy'}),title,close);
 const log=make('div',{class:'louise-guide-log',role:'log','aria-live':'polite','aria-relevant':'additions text'});
 const greeting='Bonjour, c’est Louise. Je peux t’aider à te repérer sur les Treize Chemins, à découvrir le récit ou à lancer un jeu. Par où veux-tu commencer ?';
 const intro=make('p',{class:'louise-guide-intro'},greeting);
 const callControls=make('section',{class:'louise-guide-call-controls','aria-label':'Commandes de l’appel'});
 const callState=make('p',{class:'louise-guide-call-state',role:'status'});
 function control(label,shape){
   const b=make('button',{type:'button','aria-pressed':'false',hidden:''});
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   const p=document.createElementNS('http://www.w3.org/2000/svg','path');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');p.setAttribute('d',shape);svg.append(p);
   b.append(svg,make('span',{},label));return b;
 }
 const microphone=control('Parler','M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3m-6-4v1a6 6 0 0 0 12 0v-1m-6 7v3m-3 0h6');
 const sound=control('Voix activée','M4 10h4l4-4v12l-4-4H4zM15 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10');
 callControls.append(microphone,sound);
 const suggestions=make('div',{class:'louise-guide-suggestions','aria-label':'Exemples de questions'});
 const defaultChips=['Par où commencer ?', 'Pourquoi ce site existe-t-il ?', 'Qui est Ahmed Marie ?'];
 const contextChips=/^\/(?:jeu[^a-z]|jeu$|jeux\/|arcade-|sarajevo-v31|prison-3d-)/.test(path)
 ?['Comment jouer ici ?', 'Où lire ou écouter le passage ?']
 :/^\/videos(?:\/|$)/.test(path)?['Comment passer du film au jeu ?', 'Comment écouter un extrait ?']
 :[];
 const form=make('form',{class:'louise-guide-form'});
 const question=make('textarea',{id:'louise-guide-question',maxlength:'520',rows:'1',required:'',autocomplete:'off',spellcheck:'true',placeholder:'Ta question…'});
 const send=make('button',{type:'submit'},'Envoyer');
 const label=make('label',{class:'louise-guide-visually-hidden',for:'louise-guide-question'},'Ta question');
 const working=make('span',{role:'status'});
 form.append(label,question,send,working);
 const actions=make('div',{class:'louise-guide-action'});
 const clear=make('button',{type:'button'},'Effacer');
 const notice=make('small',{},'Le micro ne s’active que lorsque tu touches Parler. Selon le navigateur, le son peut être transmis à son service de transcription. Cloudflare reçoit le texte de la question. Le bonjour est enregistré ; les réponses sont lues par la voix de ton appareil, si elle est disponible. Tu peux aussi écrire.');
 actions.append(notice,clear);
 function fillLog(){log.replaceChildren(intro,suggestions);}
 log.append(intro,suggestions);
 dialog.append(head,callControls,callState,log,form,actions);
 document.body.append(launch,dialog);
 // A modal reading panel is in the browser's top layer. Put the same launcher in its
 // header while it is open so it remains genuinely clickable, not behind the backdrop.
 if(/^\/(?:jeu|jeu-rencontre)(?:\.html)?\/?$/.test(path)){
   const place=()=>{
     const bar=document.querySelector('#upcomingReader[open] .upcoming-bar, #standaloneReader[open] .rendezvous-top');
     const host=bar||document.body;
     if(launch.parentNode!==host){
       host.append(launch);
     }
     launch.classList.toggle('louise-guide-in-reader',Boolean(bar));
   };
   const observer=new MutationObserver(records=>{if(records.some(r=>r.target.id==='upcomingReader'||r.target.id==='standaloneReader'))place();});
   observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
   place();
 }
 let history=[],current=null;
 const voice=window.LouiseGuideVoice?.init({button:microphone,sound,state:callState,onQuestion:ask,isOpen:()=>dialog.open,isBusy:()=>Boolean(current)});
 if(!voice?.available)callControls.hidden=true;
 function appendMessage(t,visitor=false){
   const msg=make('div',{class:'louise-guide-msg'+(visitor?' louise-guide-visitor':'')});
   msg.append(make('span',{class:'louise-guide-visually-hidden'},visitor?'Toi : ':'Louise : '),document.createTextNode(t));
   log.append(msg);log.scrollTop=log.scrollHeight;return msg;
 }
 function links(msg,sources){
   if(!Array.isArray(sources))return;
   const list=make('ul',{class:'louise-guide-sources','aria-label':'Pages utiles'});
   for(const source of sources.slice(0,5)){
    if(typeof source?.href!=='string'||typeof source.label!=='string'||!source.href.startsWith('/')||source.href.startsWith('//'))continue;
    let u;try{u=new URL(source.href,location.origin);}catch{continue;}
    if(u.origin!==location.origin||!allowed(u.pathname)||!source.label.trim())continue;
    const li=make('li');li.append(make('a',{href:u.pathname.replace(/^\/videos(?=\/|$)/,'/films')+u.search+u.hash},source.label.trim().slice(0,100)));list.append(li);
   }
   if(list.childElementCount)msg.append(list);
 }
 function busy(on){
   send.disabled=on;microphone.disabled=on;for(const chip of suggestions.querySelectorAll('button'))chip.disabled=on;
   working.textContent=on?'Louise prépare sa réponse.':'';
 }
 async function ask(raw){
   if(current)return;const value=raw.trim();
   if(!value||value.length>520)return;
   voice?.stop();callState.textContent='Louise réfléchit…';question.value='';const user=appendMessage(value,true);const controller=new AbortController();current=controller;busy(true);
   const payload={question:value,page:path};
   const scene=currentScene();if(scene)payload.scene=scene;
   if(history.length)payload.history=history.slice(-2);
   const timer=setTimeout(()=>controller.abort(),25000);
   try{
     const result=await fetch('/api/louise-guide',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',signal:controller.signal});
     if(!result.ok)throw Error('guide unavailable');
     const data=await result.json();
     if(current!==controller)return;
     if(typeof data.answer!=='string'||!data.answer.trim())throw Error('guide unavailable');
     const answer=data.answer.trim().slice(0,2200);
     const msg=appendMessage(answer);
     if(data.mode==='guide')msg.append(make('small',{class:'louise-guide-mode'},'Réponse du guide'));
     links(msg,data.sources);callState.textContent='';voice?.speak(answer);
     history=[...history,{role:'user',content:value.slice(0,320)}].slice(-2);
   }catch{
     if(current!==controller)return;
     user.remove();question.value=value;appendMessage('Louise n’a pas pu répondre pour le moment. Tu peux réessayer ou découvrir la présentation du site.');
     callState.textContent='';const fallback=log.lastElementChild;links(fallback,[{label:'Comprendre le projet',href:'/presentation.html'}]);
   }finally{
     clearTimeout(timer);
     if(current===controller){current=null;busy(false);}
   }
 }
 for(const topic of [...contextChips,...defaultChips].slice(0,4)){
   const chip=make('button',{type:'button'},topic);chip.addEventListener('click',()=>ask(topic));suggestions.append(chip);
 }
 launch.addEventListener('click',()=>{
   if(dialog.open)return;
   dialog.showModal();close.focus();callState.textContent='';
   if(sound.getAttribute('aria-pressed')==='true'){
     for(const player of document.querySelectorAll('.lecture-audio audio')){
       if(!player.paused&&!player.ended)player.pause();
     }
   }
   voice?.greet();
 });
 close.addEventListener('click',()=>{voice?.stop();dialog.close();});
 dialog.addEventListener('cancel',()=>voice?.stop());
 dialog.addEventListener('close',()=>{voice?.stop();callState.textContent='';const previous=current;current=null;previous?.abort();busy(false);launch.focus({preventScroll:true});});
 form.addEventListener('submit',e=>{e.preventDefault();ask(question.value);});
 clear.addEventListener('click',()=>{voice?.stop();callState.textContent='';const previous=current;current=null;previous?.abort();history=[];question.value='';busy(false);fillLog();question.focus();});
 addEventListener('pagehide',()=>{voice?.stop();const previous=current;current=null;previous?.abort();history=[];question.value='';busy(false);fillLog();dialog.close();});
})();
