(() => {
  const mounted=new WeakSet();
  let activeLouise=null;
  const setIcon=(host,kind)=>{
    host.dataset.louiseIcon=kind;
    const d=kind==='pause'?'M9 5v14m6-14v14':kind==='close'?'m6 6 12 12M18 6 6 18':'m9 5 11 7-11 7z';
    host.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
  };
  function compact(root,button,panel,audio,status,source,listenLabel){
    const dialog=root.closest('dialog'),disclosure=root.closest('details');
    const label=button.querySelector('.lecture-louise-label > span');
    const portrait=button.querySelector('.lecture-louise-portrait');
    const badge=document.createElement('span');badge.className='lecture-louise-play-mark';badge.setAttribute('aria-hidden','true');
    setIcon(badge,'play');portrait.append(badge);
    const stopButton=document.createElement('button');stopButton.type='button';stopButton.className='lecture-louise-stop';
    stopButton.hidden=true;stopButton.setAttribute('aria-label','Arrêter l’écoute');stopButton.title='Arrêter l’écoute';setIcon(stopButton,'close');
    button.classList.add('lecture-louise-control');button.removeAttribute('aria-expanded');button.removeAttribute('aria-controls');
    root.append(stopButton,status);
    audio.controls=false;audio.tabIndex=-1;audio.setAttribute('aria-hidden','true');panel.hidden=true;
    let armed=false,starting=false,raf=0,space=0,watching=false,epoch=0;
    const scrollTarget=dialog||window;
    const header=dialog?.querySelector('.upcoming-bar')||document.querySelector('.site-navigation,.site-nav,.livre-nav');
    const visible=()=>root.isConnected&&(!dialog||dialog.open)&&(!disclosure||disclosure.open)&&!root.closest('[hidden]');
    function visual(){
      const playing=armed&&(starting||(!audio.paused&&!audio.ended));
      setIcon(badge,playing?'pause':'play');
      const action=playing?'Mettre en pause':armed?'Reprendre l’écoute':listenLabel;
      label.textContent=action;button.setAttribute('aria-label',action);
      root.classList.toggle('lecture-louise-active',armed);
      root.classList.toggle('lecture-louise-playing',playing);
    }
    function float(on){
      if(on){
        if(!root.classList.contains('lecture-louise-floating')){
          space=Math.ceil(button.getBoundingClientRect().height);
          root.style.setProperty('--louise-slot',space+'px');
        }
        const rect=dialog?.getBoundingClientRect();
        const edge=Math.max(14,rect?window.innerWidth-rect.right+16:18);
        const bottom=Math.max(14,rect?window.innerHeight-rect.bottom+14:18);
        root.style.setProperty('--louise-edge',edge+'px');
        root.style.setProperty('--louise-bottom',bottom+'px');
        const mobile=matchMedia('(max-width: 699px)').matches;
        const span=mobile?Math.max(0,window.innerWidth-edge-74-26):Math.min(96,Math.max(0,(rect?.width??window.innerWidth)-165));
        root.style.setProperty('--louise-drift',span+'px');
        root.style.setProperty('--louise-trip',mobile?'36s':'27s');

      }
      root.classList.toggle('lecture-louise-floating',on);
      stopButton.hidden=!on;
      if(!on)root.style.removeProperty('--louise-slot');
    }
    function update(){
      raf=0;
      if(!armed||!visible()){if(armed)end();else float(false);return;}
      const rect=root.getBoundingClientRect();
      const dlg=dialog?.getBoundingClientRect();
      const headerRect=header?.getBoundingClientRect();
      const inset=Math.max(dlg?.top??0,headerRect&&headerRect.top<120?headerRect.bottom:0);
      float(rect.top+(space||rect.height)<=inset+6);
    }
    function queue(){if(!raf)raf=requestAnimationFrame(update);}
    function watch(on){
      if(watching===on)return;
      watching=on;
      for(const [target,event] of [[scrollTarget,'scroll'],[window,'resize'],[window.visualViewport,'resize']]){
        if(!target)continue;
        if(on)target.addEventListener(event,queue,{passive:true});else target.removeEventListener(event,queue);
      }
    }
    function end(){
      epoch++;starting=false;armed=false;watch(false);
      if(raf)cancelAnimationFrame(raf);raf=0;space=0;
      float(false);audio.pause();visual();
      if(activeLouise===end)activeLouise=null;
    }
    function requestPlay(){
      if(activeLouise&&activeLouise!==end)activeLouise();
      activeLouise=end;
      const ticket=++epoch;
      armed=true;starting=true;status.textContent='';visual();watch(true);queue();
      if(!audio.hasAttribute('src'))audio.src=source.href;
      else if(audio.error)audio.load();
      void audio.play().then(()=>{if(ticket!==epoch)return;starting=false;visual();queue();}).catch(error=>{
        if(ticket!==epoch)return;
        end();if(error?.name!=='AbortError')status.textContent='La piste ne se lance pas. Réessaie.';
      });
    }
    button.addEventListener('click',()=>{
      if(starting||(!audio.paused&&!audio.ended)){epoch++;starting=false;audio.pause();visual();return;}
      requestPlay();
    });
    stopButton.addEventListener('click',()=>{
      const hadFocus=document.activeElement===stopButton;
      end();
      if(hadFocus&&dialog?.open){
        dialog.querySelector('.upcoming-bar button')?.focus({preventScroll:true});
      }
    });
    audio.addEventListener('play',visual);
    audio.addEventListener('pause',visual);
    audio.addEventListener('ended',end);
    audio.addEventListener('error',end);
    audio.addEventListener('tda-lecture-hide',end);
    dialog?.addEventListener('close',end);
    disclosure?.addEventListener('toggle',()=>{if(!disclosure.open)end();});
    button.hidden=false;
    visual();
  }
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
    if(root.classList.contains('lecture-louise')&&button.querySelector('.lecture-louise-portrait'))compact(root,button,panel,audio,status,source,listenLabel);
    else{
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
    }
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
    audio.addEventListener('error',()=>{status.textContent='La piste ne se charge pas. Relance l’écoute.';});
  }
  }
  mount(document);
  document.addEventListener('tda-lecture-ready',event=>mount(event.target));
})();
