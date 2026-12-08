(() => {
 const panel=document.querySelector('#sarajevo-start');
 document.querySelector('#sarajevo-skip-opening')?.addEventListener('click',()=>document.querySelector('[data-camera="back"]')?.click());
 const original=document.querySelector('#status');
 if(!panel||!original)return;
 const status=panel.querySelector('#sarajevo-start-status');
 const options=panel.querySelector('#sarajevo-start-options');
 panel.querySelector('#sarajevo-start-retry').addEventListener('click',()=>location.reload());
 const slow=setTimeout(()=>{
   if(panel.hidden||panel.hasAttribute('data-failed'))return;
   status.textContent='La scène 3D prend un peu de temps à charger.';
   options.hidden=false;
 },14000);
 const update=()=>{
   if(window.__sceneReady===true||document.body.classList.contains('scene-visible')){
     panel.hidden=true;clearTimeout(slow);observer.disconnect();return;
   }
   const state=original.textContent;
   if(/webgl/i.test(state)){
     panel.setAttribute('data-failed','');options.hidden=false;
     status.textContent='Ce navigateur ne peut pas afficher la scène en 3D. Essaie dans Chrome ou ouvre le film ou le texte.';
   }else if(/impossible/i.test(state)){
     panel.setAttribute('data-failed','');options.hidden=false;
     status.textContent='La scène n’a pas pu se charger. Tu peux réessayer ou découvrir le passage autrement.';
   }
 };
 const observer=new MutationObserver(update);
 observer.observe(document.body,{attributes:true,attributeFilter:['class']});
 observer.observe(original,{childList:true,subtree:true,characterData:true});
 update();
})();
