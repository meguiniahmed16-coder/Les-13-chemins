const root=document.querySelector('[data-podcast-player]');
if(root){
  const audio=root.querySelector('audio'), controls=root.querySelector('.podcast-controls'), play=root.querySelector('button'), slider=root.querySelector('input'), current=root.querySelector('[data-current]'), total=root.querySelector('[data-duration]'), status=root.querySelector('.podcast-error');
  const label=t=>{const s=Math.floor(Math.max(0,Number(t)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
  const duration=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:235.31;
  const update=()=>{slider.max=duration();slider.value=audio.currentTime;current.textContent=label(audio.currentTime);total.textContent=label(duration());slider.setAttribute('aria-valuetext',current.textContent+' sur '+total.textContent)};
  const state=()=>{const paused=audio.paused||audio.ended;play.setAttribute('aria-label',(paused?'Écouter':'Mettre en pause')+' Les Marmousets');play.querySelector('span').textContent=paused?'Écouter':'Pause';play.querySelector('path').setAttribute('d',paused?'M8 4.6v14.8L20 12z':'M7 5h4v14H7zM14 5h4v14h-4z')};
  const failed=()=>{status.textContent='La lecture n’a pas démarré. Réessayez ou utilisez le lecteur standard.';status.hidden=false;audio.hidden=false;audio.controls=true;};
  play.addEventListener('click',()=>{status.hidden=true;if(!audio.paused){audio.pause();return;}audio.play().catch(failed)});
  slider.addEventListener('input',()=>{audio.currentTime=Number(slider.value);update()});
  for(const name of ['loadedmetadata','durationchange','timeupdate','seeked'])audio.addEventListener(name,update);
  for(const name of ['play','pause','ended'])audio.addEventListener(name,state);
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
