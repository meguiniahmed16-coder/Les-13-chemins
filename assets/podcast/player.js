const players=[...document.querySelectorAll('[data-podcast-player]')];
const label=t=>{const s=Math.floor(Math.max(0,Number(t)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
for(const root of players){
  const audio=root.querySelector('audio'), controls=root.querySelector('.podcast-controls'), play=root.querySelector('.podcast-play'), slider=root.querySelector('input[type="range"]'), current=root.querySelector('[data-current]'), total=root.querySelector('[data-duration]'), status=root.querySelector('.podcast-error'), speed=root.querySelector('[data-podcast-speed]');
  if(!audio||!controls||!play||!slider||!current||!total||!status)continue;
  const title=root.querySelector('h2,h3')?.textContent?.trim()||'cet épisode';
  const fallback=Number(root.dataset.duration)||0;
  const duration=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:fallback;
  const update=()=>{const d=duration();slider.max=Math.max(1,d);slider.disabled=!d;slider.value=audio.currentTime;current.textContent=label(audio.currentTime);total.textContent=d?label(d):'--:--';slider.setAttribute('aria-valuetext',d?current.textContent+' sur '+total.textContent:current.textContent)};
  const state=()=>{const paused=audio.paused||audio.ended;play.setAttribute('aria-label',(paused?'Écouter':'Mettre en pause')+' '+title);play.querySelector('span').textContent=paused?'Écouter':'Pause';(play.querySelector('.podcast-transport-icon path')??play.querySelector('path')).setAttribute('d',paused?'M8 4.6v14.8L20 12z':'M7 5h4v14H7zM14 5h4v14h-4z');root.classList.toggle('is-playing',!paused)};
  const failed=()=>{status.textContent='La lecture n’a pas démarré. Réessayez ou utilisez le lecteur standard.';status.hidden=false;audio.hidden=false;audio.controls=true;};
  play.addEventListener('click',()=>{status.hidden=true;if(!audio.paused){audio.pause();return;}audio.play().catch(failed)});
  const seek=n=>{const d=duration();if(d){audio.currentTime=Math.max(0,Math.min(d,n));update()}};
  slider.addEventListener('input',()=>seek(Number(slider.value)));
  for(const key of root.querySelectorAll('[data-podcast-skip]'))key.addEventListener('click',()=>seek(audio.currentTime+Number(key.dataset.podcastSkip)));
  if(speed){const rates=[1,1.25,1.5,2,.75];speed.addEventListener('click',()=>{audio.playbackRate=rates[(rates.indexOf(audio.playbackRate)+1)%rates.length]});audio.addEventListener('ratechange',()=>{const val=String(audio.playbackRate).replace('.',',');speed.textContent=val+'×';speed.setAttribute('aria-label','Vitesse de lecture : '+val+' fois')});}
  for(const name of ['loadedmetadata','durationchange','timeupdate','seeked'])audio.addEventListener(name,update);
  for(const name of ['play','pause','ended'])audio.addEventListener(name,state);
  audio.addEventListener('play',()=>{for(const other of players){const previous=other.querySelector('audio');if(other!==root&&previous&&!previous.paused)previous.pause();}});
  audio.addEventListener('playing',()=>root.classList.add('is-spinning'));
  for(const name of ['pause','waiting','ended','error','emptied'])audio.addEventListener(name,()=>root.classList.remove('is-spinning'));
  audio.addEventListener('error',failed);
  audio.hidden=true;controls.hidden=false;update();state();
}
const rssCopy=document.querySelector('[data-copy-podcast-rss]');
if(rssCopy&&navigator.clipboard?.writeText){
  const field=rssCopy.previousElementSibling, status=document.querySelector('[data-podcast-rss-status]');
  rssCopy.hidden=false;
  rssCopy.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(field.value);status.textContent='Flux RSS copié.'}
    catch{field.focus();field.select();status.textContent='L’adresse est sélectionnée. Copiez-la pour l’ajouter dans votre application.'}
    status.hidden=false;
  });
}
