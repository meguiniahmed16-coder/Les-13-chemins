(() => {
 const panel=document.querySelector('#sarajevo-start');
 document.querySelector('#sarajevo-skip-opening')?.addEventListener('click',()=>document.querySelector('[data-camera="back"]')?.click());
 const original=document.querySelector('#status');
 if(!panel||!original)return;
 const status=panel.querySelector('#sarajevo-start-status');
 const options=panel.querySelector('#sarajevo-start-options');
 panel.querySelector('#sarajevo-start-retry').addEventListener('click',()=>location.reload());
 let slow;
 const update=()=>{
   clearTimeout(slow);
   panel.hidden=document.body.classList.contains('scene-visible');
   if(panel.hidden){options.hidden=true;return;}
   const state=original.textContent;
   const failed=/webgl|impossible/i.test(state);
   panel.toggleAttribute('data-failed',failed);
   options.hidden=!failed;
   if(/webgl/i.test(state)){
     status.textContent='Ce navigateur ne peut pas afficher la scène en 3D. Essaie dans Chrome ou ouvre le film ou le texte.';
   }else if(failed){
     status.textContent='La scène n’a pas pu se charger. Tu peux réessayer ou découvrir le passage autrement.';
   }else{
     const label=state||'Préparation du décor…';
     if(status.textContent!==label)status.textContent=label;
     slow=setTimeout(()=>{if(!panel.hidden)options.hidden=false;},14000);
   }
 };
 const observer=new MutationObserver(update);
 observer.observe(document.body,{attributes:true,attributeFilter:['class']});
 observer.observe(original,{childList:true,subtree:true,characterData:true});
 observer.observe(panel.querySelector('#sarajevo-track'),{attributes:true,attributeFilter:['value']});
 update();
})();
