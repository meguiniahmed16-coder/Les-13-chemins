(() => {
  const mounted=new WeakSet();
  function mount(scope){
  for (const root of scope.querySelectorAll('.lecture-audio[data-source]')) {
    if(mounted.has(root))continue;
    mounted.add(root);
    const button=root.querySelector('button'), panel=root.querySelector('.lecture-player');
    const audio=panel?.querySelector('audio'), status=root.querySelector('[role=status]');
    if (!button||!panel||!audio||!status) continue;
    const source=new URL(root.dataset.source,location.href);
    if(source.origin!==location.origin||!source.pathname.startsWith('/assets/lectures/'))continue;
    const listenLabel=window.TreizeLouisePortrait?.figure(root,button,audio,source.href)||'Écouter le texte';
    const key='tda-lecture:'+source.pathname;
    const read=()=>{try{return Number(localStorage.getItem(key))||0;}catch{return 0;}};
    const save=time=>{try{localStorage.setItem(key,String(Math.floor(time)));}catch{}};
    let lastSaved=-1;
    button.hidden=false;
    root.closest('dialog')?.addEventListener('close',()=>audio.pause());
    const disclosure=root.closest('details');
    disclosure?.addEventListener('toggle',()=>{if(!disclosure.open)audio.pause();});
    button.addEventListener('click',()=>{
      if(!panel.hidden){
        audio.pause();panel.hidden=true;button.setAttribute('aria-expanded','false');
        (button.querySelector('.lecture-louise-label > span')||button.querySelector(':scope > span')).textContent=listenLabel;
        return;
      }
      panel.hidden=false;button.setAttribute('aria-expanded','true');
      (button.querySelector('.lecture-louise-label > span')||button.querySelector(':scope > span')).textContent='Fermer le lecteur';
      if(!audio.hasAttribute('src'))audio.src=source.href;
      else if(audio.error)audio.load();
      void audio.play().catch(()=>{});
    });
    audio.addEventListener('loadedmetadata',()=>{
      const resume=read();
      if(resume>2&&resume<audio.duration-3)audio.currentTime=resume;
    });
    audio.addEventListener('play',()=>{
      status.textContent='';
      for(const other of document.querySelectorAll('audio')) if(other!==audio)other.pause();
    });
    audio.addEventListener('timeupdate',()=>{
      const time=Math.floor(audio.currentTime);
      if(time>0&&time!==lastSaved&&time%5===0){save(time);lastSaved=time;}
    });
    audio.addEventListener('pause',()=>{if(!audio.ended)save(audio.currentTime);});
    audio.addEventListener('ended',()=>save(0));
    audio.addEventListener('error',()=>{status.textContent='La piste ne se charge pas. Ferme le lecteur, puis relance l’écoute.';});
  }
  }
  mount(document);
  document.addEventListener('tda-lecture-ready',event=>mount(event.target));
})();
