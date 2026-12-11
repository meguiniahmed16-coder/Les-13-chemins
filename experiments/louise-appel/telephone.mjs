import {createCall} from './call-client.mjs';
import {confirmedGreetingOwner,ownerGreetingClip} from './owner-greeting.mjs';
import {createDictee} from '../../membres/salon-dictee.js';
import {playWavStream} from './wav-stream.mjs';
import {louiseAuthorPanel} from '../../assets/louise-guide/author-panel.mjs';
import {createGreeting, createCallContext, createJournalCue} from './continuation.mjs';
function mount({launch,make,portrait,path,currentScene}) {
 const dial=make('dialog',{class:'louise-guide-dialog louise-telephone',id:'louise-guide-dialog','aria-labelledby':'louise-guide-title'});
 const head=make('div',{class:'louise-telephone-info'});
 const state=make('p',{class:'louise-guide-call-state',role:'status'},'Connexion…');
 const name=make('strong',{id:'louise-guide-title'},'Louise');
 head.append(name,state);
 const buttons=make('div',{class:'louise-telephone-actions','aria-label':'Commandes de l’appel'});
 const hang=make('button',{class:'louise-guide-hang',type:'button','aria-label':'Raccrocher',title:'Raccrocher'});
 const mute=make('button',{type:'button','aria-label':'Couper le micro','aria-pressed':'false',title:'Couper le micro',disabled:''});
 function icon(button,shape){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',shape);svg.append(p);button.replaceChildren(svg);
 }
 const mic='M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3m-6-4v1a6 6 0 0 0 12 0v-1m-6 7v3m-3 0h6';
 const end='M2 14c0-3 4-6 10-6s10 3 10 6v2h-5v-3a16 16 0 0 0-10 0v3H2z';
 icon(mute,mic);icon(hang,end);
 buttons.append(mute,hang);
 const panel=louiseAuthorPanel();
 const fallback=make('div',{class:'louise-phone-fallback',hidden:''});
 const write=make('button',{type:'button'},'Écrire ou dicter');
 const form=make('form',{hidden:''});
 const label=make('label',{},'Ta question à Louise');
 const input=make('textarea',{rows:'2',maxlength:'520',autocomplete:'off'});
 const send=make('button',{type:'submit'},'Envoyer');
 const dictation=make('button',{type:'button'},'Dicter sur cet appareil');
 const help=make('small',{},'Tu peux aussi utiliser le micro de ton clavier.');
 const feedback=make('p',{role:'status'});
 const textReply=make('p',{role:'log','aria-live':'polite'});
 const readOnly=make('small',{},'');
 label.append(input);form.append(label,help,dictation,send,feedback);fallback.append(readOnly,textReply,write,form);
 dial.append(head,buttons,fallback,panel);
 const offline=createDictee({forceLocal:true,workerURL:'/membres/salon-dictee-worker.js',
   onText(value){input.value=value;input.focus();},
   onStatus(value){feedback.textContent=value;position();},
   onState(value){dictation.textContent=value==='listening'?'Terminer la dictée':value==='idle'?'Dicter sur cet appareil':'Annuler la dictée';send.disabled=value!=='idle';},
   onKeyboard(){input.focus();}
 });
 dictation.addEventListener('click',()=>offline.toggle());
 write.addEventListener('click',()=>{
   if(!call.useKeyboard())return;
   form.hidden=false;write.hidden=true;input.focus();position();
 });
 form.addEventListener('submit',async e=>{
   e.preventDefault();const question=input.value.trim();if(!question||send.disabled)return;
   send.disabled=true;textReply.textContent='';input.value='';
   try{if(!await call.askWithKeyboard(question))input.value=question;}
   finally{send.disabled=false;}
 });
 let first=true,openCount=0;
 panel.addEventListener('toggle',()=>{if(panel.open&&dial.open)finishAudioForEditor();position();});
 let frame=0,probe=null;
 function position(){
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
    if(!dial.open)return;
    const rect=launch.getBoundingClientRect(),width=dial.offsetWidth,height=dial.offsetHeight;
    const v=window.visualViewport,left=v?.offsetLeft||0,top=v?.offsetTop||0;
    const right=left+(v?.width||document.documentElement.clientWidth),bottom=top+(v?.height||window.innerHeight);
    const gap=9,lim=9;
    let x,y;
    if(rect.right+gap+width<=right-lim){x=rect.right+gap;y=rect.top+(rect.height-height)/2;}
    else if(rect.left-gap-width>=left+lim){x=rect.left-gap-width;y=rect.top+(rect.height-height)/2;}
    else{x=rect.left+(rect.width-width)/2;y=rect.top-height-gap>=top+lim?rect.top-height-gap:rect.bottom+gap;}
    dial.style.setProperty('--louise-phone-x',Math.max(left+lim,Math.min(x,right-width-lim))+'px');
    dial.style.setProperty('--louise-phone-y',Math.max(top+lim,Math.min(y,bottom-height-lim))+'px');
   });
 }
 new MutationObserver(position).observe(launch,{attributes:true,attributeFilter:['style','class']});
 window.addEventListener('resize',position,{passive:true});
 window.visualViewport?.addEventListener('resize',position,{passive:true});
 window.visualViewport?.addEventListener('scroll',position,{passive:true});
 document.body.append(launch,dial);
 launch.setAttribute('aria-label','Appeler Louise');
 launch.querySelector('.louise-guide-tooltip').textContent='Appeler Louise';
 launch.querySelector('path').setAttribute('d','M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2c-3-1.6-5.4-4-7-7l2-2-2-5Z');
 if(/^\/(?:jeu|jeu-rencontre)(?:\.html)?\/?$/.test(path)){
   const place=()=>{
     const bar=document.querySelector('#upcomingReader[open] .upcoming-bar,#standaloneReader[open] .rendezvous-top');
     const reader=bar?.closest('dialog');
     const host=bar||document.body;
     if(dial.open&&dial.parentNode!==(reader||document.body))finish();
     if(dial.parentNode!==(reader||document.body))(reader||document.body).append(dial);
     if(launch.parentNode!==host)host.append(launch);
     launch.classList.toggle('louise-guide-in-reader',Boolean(bar));
   };
   new MutationObserver(place).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
   place();
 }
 // Android shares audio focus between playback and the browser recognizer.
 // Use the native audio element there, as in the December 10 call path.
 const nativeAudioOnly=/android/i.test(`${navigator.userAgentData?.platform??''} ${navigator.userAgent??''}`);
 const player = new Audio();
 const greeting = createGreeting(() => window.localStorage);
 const journal = createJournalCue(() => window.sessionStorage);
 let lastReply='',audioContext=null;
 const call=createCall({
   context: createCallContext(() => window.sessionStorage),
   getRecognition:()=>window.SpeechRecognition||window.webkitSpeechRecognition,
   status(label,{canRetry=false}={}){
     state.textContent=label;dial.dataset.phase=label;
     if(canRetry)fallback.hidden=false;
     const typing=label==='Écris ou dicte ta question.';
     mute.disabled=!canRetry&&!typing&&!['Louise écoute','Louise réfléchit','Micro coupé'].includes(label);
     const action=canRetry||typing?'Reprendre le micro':label==='Micro coupé'?'Réactiver le micro':'Couper le micro';
     mute.setAttribute('aria-label',action);mute.title=action;
     mute.classList.toggle('louise-mic-retry',canRetry);position();
   },
   setMuted(value){const label=value?'Réactiver le micro':'Couper le micro';mute.setAttribute('aria-pressed',String(value));mute.setAttribute('aria-label',label);mute.title=label;icon(mute,value?mic+'M3 3l18 18':mic);},
   async respond(question,history,signal,{keyboard=false,turn=1}={}){
     const payload={call:true,acceptText:true,question,history,page:path};
     if(turn>=3&&journal.shouldOffer()){payload.journalInvite=true;payload.callTurn=turn;}
     if(first)payload.authorFirst=true;
     if(lastReply)payload.lastReply=lastReply;
     const scene=currentScene();if(scene)payload.scene=scene;
     const sendRequest=(body,timeout)=>fetch('/api/louise-guide',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(timeout)])});
     let r;
     try { r=await sendRequest(payload,keyboard?10000:20000); }
     catch(e){if(!keyboard||signal.aborted)throw e;}
     if(r?.ok&&r.headers.get('content-type')?.includes('application/json')){
       const data=await r.json();
       if(typeof data.answer==='string')return {text:data.answer,heard:data.answer,author:r.headers.get('x-louise-author')==='1',voiceStatus:data.voiceStatus};
     }
     if(!r?.ok||!r.headers.get('content-type')?.startsWith('audio/wav')){
       if(!keyboard)throw Object.assign(Error('no audio'),{code:r?.status===429?'limit':'call'});
       const reply=await sendRequest({...payload,call:false,journalInvite:false},14000);
       const data=await reply.json();
       if(!reply.ok||typeof data.answer!=='string')throw Error('no reply');
       return {text:data.answer,heard:data.answer,author:data.author===true};
     }
     let heard='';
     try { heard=new TextDecoder().decode(Uint8Array.from(atob(r.headers.get('x-louise-last-reply')??''),c=>c.charCodeAt(0))); } catch {}
     return {response:r,heard,author:r.headers.get('x-louise-author')==='1',journal:r.headers.get('x-louise-journal')==='1'};
   },
   async play(data,signal){
    const heard=()=>{if(data?.author)first=false;if(data?.journal)journal.markOffered();if(data?.heard)lastReply=data.heard;};
    if(data?.text){
      fallback.hidden=false;
      readOnly.textContent=data.voiceStatus==='pilot-cap'?'Plafond vocal atteint. Tu peux continuer à parler ; Louise répond par écrit.':
       'La voix de Louise est indisponible. Tu peux continuer à parler.';
      textReply.textContent=data.text;heard();position();return;
    }
    const blob=typeof data==='string'?null:await playWavStream(data.response,audioContext,signal);
    if(typeof data!=='string'&&!blob){heard();return;}
    if(blob&&(!blob.size||blob.size>2500000))throw Error('audio size');
    return new Promise((resolve,reject)=>{

     let src;const clean=()=>{
       player.removeEventListener('ended',end);player.removeEventListener('error',fail);signal.removeEventListener('abort',cancel);
       player.pause();player.removeAttribute('src');player.load();if(src&&typeof data!=='string')URL.revokeObjectURL(src);
     };
     const end=()=>{if(data===ownerGreetingClip)first=false;heard();clean();resolve();},fail=()=>{clean();reject(Error('audio indisponible'));};
     const cancel=()=>{clean();reject(new DOMException('Appel interrompu','AbortError'));};
     if(signal.aborted){cancel();return;}
     src=typeof data==='string'?data:URL.createObjectURL(blob);
     player.addEventListener('ended',end,{once:true});player.addEventListener('error',fail,{once:true});signal.addEventListener('abort',cancel,{once:true});
     player.src=src;player.play().catch(fail);
   });}
 });
 function finishAudioForEditor(){call.stop();state.textContent='Appel coupé pour la saisie';}
 function finish(focus=false){
   offline.cancel();fallback.hidden=true;readOnly.textContent='';write.hidden=false;form.hidden=true;input.value='';textReply.textContent='';feedback.textContent='';
   probe?.abort();probe=null;
   call.stop();
   if(dial.open)dial.close();
   document.body.classList.remove('louise-guide-calling');
   launch.setAttribute('aria-expanded','false');
   if(focus){
     const dock=document.querySelector('.louise-guide-dock-button');
     if(launch.classList.contains('louise-guide-dock-visible')&&dock)dock.focus({preventScroll:true});
     else launch.focus({preventScroll:true});
   }
 }
 launch.setAttribute('aria-expanded','false');
 launch.addEventListener('click',()=>{
   if(dial.open){hang.focus();return;}
   try {
     const AudioCtx=window.AudioContext||window.webkitAudioContext;
     if(!nativeAudioOnly&&AudioCtx&&!audioContext)audioContext=new AudioCtx();
     if(audioContext?.state==='suspended')audioContext.resume().catch(()=>{});
   }catch{}
   for(const audio of document.querySelectorAll('.lecture-audio audio'))if(!audio.paused)audio.pause();
   document.body.classList.add('louise-guide-calling');
   launch.setAttribute('aria-expanded','true');
   dial.show();position();hang.focus({preventScroll:true});
   const generation=++openCount;first=true;name.textContent='Louise';panel.hidden=true;panel.open=false;
   const check=new AbortController();probe=check;
   // This check never submits a question or requests a Cartesia generation.
   void fetch('/api/louise-guide',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'same-origin',
     body:JSON.stringify({call:true,availability:true}),signal:AbortSignal.any([check.signal,AbortSignal.timeout(6000)])})
     .then(r=>{
      if(r.status===204&&dial.open&&generation===openCount&&r.headers.get('x-louise-author')==='1'){
        panel.hidden=false;position();
      }
      return r.status===204;
     }).catch(()=>false);
   const normalGreeting=()=>{
     const next=greeting.next();
     return next==='intro'?'/assets/louise-guide/bonjour-louise-v3.mp3?v=1':
       next==='bonjour'?'/assets/louise-guide/bonjour-bref.mp3':null;
   };
   // This URL is set on that anchor by site-nav.js only after its own successful
   // same-origin author check. It influences a public recording, never permissions.
   const navVerified=document.querySelector('.site-account[data-author-account][href="/membre.html#parcours"]');
   if(navVerified){
     void call.start(ownerGreetingClip);
   }else{
     const checkSignal=AbortSignal.any([check.signal,AbortSignal.timeout(2400)]);
     void confirmedGreetingOwner(fetch,checkSignal).then(isOwner=>{
       if(!dial.open||generation!==openCount||check.signal.aborted)return;
       void call.start(isOwner?ownerGreetingClip:normalGreeting);
     });
   }
 });
 mute.addEventListener('click',()=>{
  if(!form.hidden&&state.textContent==='Écris ou dicte ta question.'){
    offline.cancel();form.hidden=true;write.hidden=false;
  }
  call.toggleMute();
 });
 hang.addEventListener('click',()=>finish(true));
 document.addEventListener('keydown',e=>{if(dial.open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(true);}},{capture:true});
 dial.addEventListener('cancel',e=>{e.preventDefault();finish(true);});
 addEventListener('pagehide',()=>{finish();audioContext?.close().catch(()=>{});audioContext=null;});
 return true;
}
window.LouiseTelephone=Object.freeze({mount});
