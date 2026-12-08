(() => {
 'use strict';
 const canSpeak=Boolean(window.speechSynthesis&&window.SpeechSynthesisUtterance);
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 function init({button,sound,state,onQuestion,isOpen,isBusy}){
   let recognition=null,activeSpeech=null,activeGreeting=null,soundOn=true;
   sound.hidden=false;
   sound.setAttribute('aria-pressed',String(soundOn));
   button.hidden=!Recognition;
   function write(message){state.textContent=message;}
   function speak(message){
     if(!soundOn||!canSpeak||!isOpen()||!message)return false;
     stopListening();stopSpeech();
     try{
       const spoken=message.replace(/(?:https?:\/\/|www\.)\S*/gi,'').replace(/[*#_]/g,'').trim();
       if(!spoken)return false;
       const item=new SpeechSynthesisUtterance(spoken);
       activeSpeech=item;item.lang='fr-FR';item.rate=.95;
       const french=speechSynthesis.getVoices().filter(v=>/^fr(?:-|_)/i.test(v.lang));
       item.voice=french.find(v=>v.localService&&/amelie|amélie|audrey|hortense|denise|julie|charlotte|virginie/i.test(v.name))||
         french.find(v=>v.localService&&v.lang==='fr-FR')||french.find(v=>v.localService)||null;
       item.onstart=()=>{if(activeSpeech===item)write('Louise parle…');};
       item.onend=()=>{if(activeSpeech===item){activeSpeech=null;write(Recognition?'À toi. Touche le micro pour parler.':'Tu peux écrire ta question.');}};
       item.onerror=()=>{if(activeSpeech===item){activeSpeech=null;write('La voix n’est pas disponible pour l’instant. La réponse reste écrite.');}};
       speechSynthesis.speak(item);return true;
     }catch{write('La voix n’est pas disponible. La réponse reste écrite.');return false;}
   }
   function greet(){
     if(!soundOn||!isOpen())return;
     stopListening();stopSpeech();
     const audio=new Audio('/assets/louise-guide/bonjour-louise.mp3?v=1');
     activeGreeting=audio;
     const finish=()=>{if(activeGreeting!==audio)return;activeGreeting=null;
       write(Recognition?'À toi. Touche le micro pour parler.':'Tu peux écrire ta question.');};
     const fail=()=>{if(activeGreeting!==audio)return;activeGreeting=null;
       write('Le bonjour audio n’a pas pu être lu. Tu peux poser ta question.');};
     audio.addEventListener('playing',()=>{if(activeGreeting===audio)write('Louise parle…');},{once:true});
     audio.addEventListener('ended',finish,{once:true});
     audio.addEventListener('error',fail,{once:true});
     try{audio.play().catch(fail);}catch{fail();}
   }
   function stopSpeech(){
     if(activeGreeting){const audio=activeGreeting;activeGreeting=null;audio.pause();audio.removeAttribute('src');audio.load();}
     if(!activeSpeech)return;
     activeSpeech=null;
     try{speechSynthesis.cancel();}catch{}
   }
   function stopListening(){
     const listening=recognition;
     recognition=null;button.setAttribute('aria-pressed','false');
     button.querySelector('span').textContent='Parler';
     if(listening)try{listening.abort();}catch{}
   }
   function startListening(){
     if(!isOpen()||isBusy())return;
     if(recognition){stopListening();write('Micro coupé.');return;}
     if(!Recognition)return;
     stopSpeech();
     try{
       const input=new Recognition();recognition=input;
       input.lang='fr-FR';input.continuous=false;input.interimResults=false;input.maxAlternatives=1;
       input.onstart=()=>{
         if(recognition!==input)return;
         button.setAttribute('aria-pressed','true');button.querySelector('span').textContent='Couper le micro';write('Louise t’écoute…');
       };
       input.onresult=event=>{
         if(recognition!==input||!isOpen())return;
         const message=event.results[event.resultIndex]?.[0]?.transcript?.trim().slice(0,520);
         stopListening();
         if(message){write('Question reçue. Louise réfléchit…');onQuestion(message);}
         else write('Je n’ai rien entendu. Tu peux réessayer ou écrire.');
       };
       input.onerror=event=>{
         if(recognition!==input)return;
         stopListening();
         write(['not-allowed','service-not-allowed','audio-capture'].includes(event.error)?
           'Le micro n’est pas accessible. Tu peux autoriser le micro ou écrire ta question.':
           'La dictée n’a pas fonctionné. Tu peux réessayer ou écrire.');
       };
       input.onend=()=>{if(recognition===input){stopListening();write('Micro coupé. Tu peux reprendre ou écrire.');}};
       input.start();write('Ouverture du micro…');
     }catch{stopListening();write('Le micro n’est pas disponible. Tu peux écrire.');}
   }
   button.addEventListener('click',startListening);
   sound.addEventListener('click',()=>{
     soundOn=!soundOn;
     sound.setAttribute('aria-pressed',String(soundOn));sound.querySelector('span').textContent=soundOn?'Voix activée':'Voix coupée';
     if(!soundOn){stopSpeech();write('Voix coupée. Les réponses restent écrites.');}
     else{write('Voix activée.');greet();}
   });
   return {greet,speak,stop(){stopListening();stopSpeech();},available:true};
 }
 Object.defineProperty(window,'LouiseGuideVoice',{value:{init},configurable:false});
})();
