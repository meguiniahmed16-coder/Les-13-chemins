(() => {
  const selector='[data-podcast-player]';
  const key=Symbol.for('tda.podcast.player');
  if(window[key]){window[key].sync();return;}
  const bound=new Map();
  const copyBound=new WeakSet();
  const label=t=>{const s=Math.floor(Math.max(0,Number(t)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
  function showMode(player){
    const {root,audio,controls,mode,originalDisplay,originalPriority}=player;
    if(root.dataset.podcastMode!==mode)root.dataset.podcastMode=mode;
    if(mode==='custom'){
      if(audio.controls)audio.controls=false;
      if(!audio.hidden)audio.hidden=true;
      if(audio.style.getPropertyValue('display')!=='none'||audio.style.getPropertyPriority('display')!=='important')audio.style.setProperty('display','none','important');
      if(controls.hidden)controls.hidden=false;
    }else{
      if(!controls.hidden)controls.hidden=true;
      if(audio.hidden)audio.hidden=false;
      if(!audio.controls)audio.controls=true;
      if(audio.style.getPropertyValue('display')==='none'&&audio.style.getPropertyPriority('display')==='important'){
        if(originalDisplay)audio.style.setProperty('display',originalDisplay,originalPriority);
        else audio.style.removeProperty('display');
      }
    }
  }
  function bind(root){
    const audio=root.querySelector('audio'), controls=root.querySelector('.podcast-controls'), play=controls?.querySelector('.podcast-play'), slider=controls?.querySelector('input[type="range"]'), current=controls?.querySelector('[data-current]'), total=controls?.querySelector('[data-duration]'), status=root.querySelector('.podcast-error'), speed=controls?.querySelector('[data-podcast-speed]');
    const playText=play?.querySelector('span'), icon=play?.querySelector('.podcast-transport-icon path')??play?.querySelector('path');
    const slots=[audio,controls,play,slider,current,total,status,speed,playText,icon,...(controls?.querySelectorAll('[data-podcast-skip]')??[])];
    const old=bound.get(root);
    if(old&&slots.length===old.slots.length&&slots.every((item,i)=>item===old.slots[i])){showMode(old);return;}
    if(old){
      old.abort.abort();
      old.mode='native';showMode(old);
      if(old.audio!==audio&&!old.audio.paused)old.audio.pause();
      bound.delete(root);
    }
    if(!audio||!controls||!play||!slider||!current||!total||!status||!playText||!icon){
      delete root.dataset.podcastMode;
      if(audio){audio.hidden=false;audio.controls=true;}
      if(controls)controls.hidden=true;
      return;
    }
    const title=root.querySelector('h2,h3')?.textContent?.trim()||'cet épisode';
    const fallback=Number(root.dataset.duration)||0;
    const player={root,audio,controls,slots,mode:'custom',abort:new AbortController(),originalDisplay:audio.style.getPropertyValue('display'),originalPriority:audio.style.getPropertyPriority('display')};
    const listen=(target,name,fn)=>target.addEventListener(name,fn,{signal:player.abort.signal});
    const duration=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:fallback;
    const update=()=>{const d=duration();slider.max=Math.max(1,d);slider.disabled=!d;slider.value=audio.currentTime;current.textContent=label(audio.currentTime);total.textContent=d?label(d):'--:--';slider.setAttribute('aria-valuetext',d?current.textContent+' sur '+total.textContent:current.textContent)};
    const state=()=>{const paused=audio.paused||audio.ended;play.setAttribute('aria-label',(paused?'Écouter':'Mettre en pause')+' '+title);playText.textContent=paused?'Écouter':'Pause';icon.setAttribute('d',paused?'M8 4.6v14.8L20 12z':'M7 5h4v14H7zM14 5h4v14h-4z');root.classList.toggle('is-playing',!paused)};
    const failed=error=>{
      if(player.abort.signal.aborted||player.mode!=='custom'||error?.name==='AbortError')return;
      player.mode='native';
      root.classList.remove('is-playing','is-spinning');
      status.textContent='Le tourne-disque n’a pas pu démarrer. Vous pouvez réessayer avec le lecteur standard.';
      status.hidden=false;showMode(player);
    };
    listen(play,'click',()=>{
      status.hidden=true;
      if(!audio.paused){audio.pause();return;}
      try{audio.play()?.catch(failed)}catch(error){failed(error);}
    });
    const seek=n=>{const d=duration();if(d){audio.currentTime=Math.max(0,Math.min(d,n));update()}};
    listen(slider,'input',()=>seek(Number(slider.value)));
    for(const button of controls.querySelectorAll('[data-podcast-skip]'))listen(button,'click',()=>seek(audio.currentTime+Number(button.dataset.podcastSkip)));
    if(speed){
      const rates=[1,1.25,1.5,2,.75];
      listen(speed,'click',()=>{audio.playbackRate=rates[(rates.indexOf(audio.playbackRate)+1)%rates.length]});
      listen(audio,'ratechange',()=>{const val=String(audio.playbackRate).replace('.',',');speed.textContent=val+'×';speed.setAttribute('aria-label','Vitesse de lecture : '+val+' fois')});
    }
    for(const name of ['loadedmetadata','durationchange','timeupdate','seeked'])listen(audio,name,update);
    for(const name of ['play','pause','ended'])listen(audio,name,()=>{if(player.mode==='custom')state();});
    listen(audio,'play',()=>{showMode(player);for(const other of bound.values())if(other!==player&&!other.audio.paused)other.audio.pause()});
    listen(audio,'playing',()=>{if(player.mode==='custom')root.classList.add('is-spinning')});
    for(const name of ['pause','waiting','ended','error','emptied'])listen(audio,name,()=>root.classList.remove('is-spinning'));
    listen(audio,'error',failed);
    bound.set(root,player);
    try{update();state();showMode(player)}catch(error){failed(error);}
  }
  function bindCopy(){
    const button=document.querySelector('[data-copy-podcast-rss]');
    if(!button||copyBound.has(button)||!navigator.clipboard?.writeText)return;
    const field=button.previousElementSibling, status=document.querySelector('[data-podcast-rss-status]');
    if(!field||!status)return;
    copyBound.add(button);button.hidden=false;
    button.addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(field.value);status.textContent='Flux RSS copié.'}
      catch{field.focus();field.select();status.textContent='L’adresse est sélectionnée. Copiez-la pour l’ajouter dans votre application.'}
      status.hidden=false;
    });
  }
  function sync(){
    for(const [root,player] of bound)if(!root.isConnected){
      player.abort.abort();if(!player.audio.paused)player.audio.pause();bound.delete(root);
    }
    document.querySelectorAll(selector).forEach(bind);
    bindCopy();
  }
  let pending=false;
  function schedule(){
    if(pending)return;
    pending=true;
    queueMicrotask(()=>{pending=false;sync()});
  }
  window[key]={sync:schedule};
  if(typeof MutationObserver!=='undefined')new MutationObserver(records=>{
    for(const record of records){
      const el=record.target.nodeType===1?record.target:null;
      if(record.type==='attributes'){
        if((el.matches('audio,.podcast-controls')&&el.closest(selector))||(el.matches(selector)&&record.attributeName==='data-podcast-mode')){schedule();return;}
      }else if([...record.addedNodes,...record.removedNodes].some(n=>n.nodeType===1&&(el?.closest(selector)||n.matches(selector)||n.querySelector(selector)))){
        schedule();return;
      }
    }
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['controls','style','hidden','data-podcast-mode']});
  addEventListener('pageshow',sync);
  sync();
})();
