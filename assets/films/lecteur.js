// Progressive enhancement for self-hosted films. Keep the original media
// element so the intro, listening mode and playback statistics share its events.
const paths = {
  play: '<path fill="currentColor" stroke="none" d="M6 4.7a1.2 1.2 0 0 1 1.8-1.04l12.35 7.3a1.2 1.2 0 0 1 0 2.08l-12.35 7.3A1.2 1.2 0 0 1 6 19.3Z"/>',
  pause: '<path stroke-width="3.6" d="M8 5.5v13m8-13v13"/>',
  replay: '<path d="M4.6 8a8.6 8.6 0 1 1-.9 6.2M4.6 3.2V8h4.8"/>',
  back: '<path d="M5.2 6.1a9 9 0 1 1-2 8.8M5.2 2v4.1h4.1"/><path stroke-width="1.5" d="m7.7 11 1.7-1v6M13 12a1.9 1.9 0 1 1 3.8 0v2a1.9 1.9 0 1 1-3.8 0Z"/>',
  audio: '<path d="M3 9h4l5-4v14l-5-4H3Z M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3Z m13 .5 5 5m0-5-5 5"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  shrink: '<path d="M9 4v5H4m11-5v5h5M4 15h5v5m11-5h-5v5"/>'
};
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths[key]}</svg>`;
const stamp = seconds => Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
const label = (button, value) => {
  button.setAttribute('aria-label', value);
  button.title=value;
};

const filmLocale=(globalThis.document?.documentElement.lang||'fr').split('-')[0];
const filmUI={
 en:['Film controls','The Tectonics of Souls','Position in the film','Back 10 seconds','Volume',' of ','Replay the film','Play the film','Resume','Pause','Unmute','Mute','Exit fullscreen','Fullscreen'],
 es:['Controles del vídeo','La tectónica de las almas','Posición en el vídeo','Retroceder 10 segundos','Volumen',' de ','Volver a ver el vídeo','Reproducir el vídeo','Reanudar','Pausar','Activar el sonido','Silenciar','Salir de pantalla completa','Pantalla completa'],
 fr:['Commandes du film','La tectonique des âmes','Position dans le film','Reculer de 10 secondes','Volume',' sur ','Revoir le film','Lire le film','Reprendre la lecture','Mettre en pause','Activer le son','Couper le son','Quitter le plein écran','Plein écran'],
}[filmLocale]||null;

export function mountFilmPlayer(root){
  const video=root.querySelector('video');
  const ui=filmUI??['Commandes du film','La tectonique des âmes','Position dans le film','Reculer de 10 secondes','Volume',' sur ','Revoir le film','Lire le film','Reprendre la lecture','Mettre en pause','Activer le son','Couper le son','Quitter le plein écran','Plein écran'];
  if (!video?.controls || !getComputedStyle(root).getPropertyValue('--tda-cinema').trim()) return;
  const frame=root.closest('.intro-projection') || root;
  const intro=frame!==root;
  const group=document.createElement('div');
  group.className='fp-controls';
  group.setAttribute('role','group');
  group.setAttribute('aria-label',ui[0]);
  group.innerHTML=`
    <div class="fp-signature" aria-hidden="true">
      <span class="fp-emblem"><svg viewBox="0 0 32 32"><path d="M16 0c1.9 12.1 3.9 14.1 16 16-12.1 1.9-14.1 3.9-16 16C14.1 19.9 12.1 17.9 0 16 12.1 14.1 14.1 12.1 16 0Z"/></svg></span>
      ${ui[1]}
    </div>
    <button class="fp-play" type="button"><span class="fp-disc"></span><span class="fp-caption"></span></button>
    <input class="fp-seek" aria-label="${ui[2]}" type="range" min="0" step="0.1" value="0">
    <span class="fp-time" aria-hidden="true"><span class="fp-elapsed"></span><span class="fp-length"></span></span>
    <button class="fp-back" type="button" aria-label="${ui[3]}" title="${ui[3]}">${icon('back')}</button>
    <div class="fp-sound">
      <button type="button"></button>
      <div class="fp-volume"><input aria-label="${ui[4]}" type="range" min="0" max="1" step="0.05" value="1"></div>
    </div>
    <button class="fp-full" type="button"></button>`;

  const get=selector=>group.querySelector(selector);
  const play=get('.fp-play'), seek=get('.fp-seek'), back=get('.fp-back');
  const elapsed=get('.fp-elapsed'), length=get('.fp-length');
  const sound=get('.fp-sound button'), volume=get('.fp-volume input'), full=get('.fp-full');
  const duration=()=>Number.isFinite(video.duration) ? video.duration : Number(root.dataset.duration)||0;
  const fullscreen=()=>document.fullscreenElement===frame;
  const cover=()=>root.classList.contains('fp-cover');
  const canExpand=Boolean(document.fullscreenEnabled && frame.requestFullscreen);
  if (!canExpand && typeof video.webkitEnterFullscreen!=='function') full.hidden=true;
  let timer, over=false, scrubbing=false, started=false;
  function reveal(){
    clearTimeout(timer);
    root.classList.remove('fp-hidden');
    if (!video.paused && !video.ended) {
      timer=setTimeout(()=>{
        if (!over && !scrubbing && !group.querySelector(':focus-visible') && !video.paused) {
          root.classList.add('fp-hidden');
        }
      },2500);
    }
  }
  function clock(){
    const total=duration(), current=video.ended?total:video.currentTime;
    const end=stamp(Math.round(total));
    const now=stamp(video.ended ? Math.round(total) : Math.floor(current));
    length.textContent=end;
    elapsed.textContent=now;
    seek.max=String(total);
    seek.disabled=!total;
    seek.value=String(current);
    seek.setAttribute('aria-valuetext',now+ui[5]+end);
    seek.style.setProperty('--played',(total ? current/total*100 : 0)+'%');
  }
  function update(){
    if (!video.paused || video.currentTime>0) started=true;
    const idle=video.ended || (!started && video.paused);
    const name=video.ended?ui[6]:video.paused?(idle?ui[7]:ui[8]):ui[9];
    label(play,name);
    get('.fp-caption').textContent=name;
    get('.fp-disc').innerHTML=icon(video.ended?'replay':video.paused?'play':'pause');
    root.classList.toggle('fp-cover',idle);
    clock();
    reveal();
  }
  function audio(){
    const muted=video.muted || !video.volume;
    sound.innerHTML=icon(muted?'mute':'audio');
    label(sound,muted?ui[10]:ui[11]);
    volume.value=muted?'0':String(video.volume);
    volume.style.setProperty('--played',(Number(volume.value)*100)+'%');
    volume.setAttribute('aria-valuetext',Math.round(Number(volume.value)*100)+' %');
  }
  function screen(){
    label(full,fullscreen()?ui[12]:ui[13]);
    full.innerHTML=icon(fullscreen()?'shrink':'expand');
    reveal();
  }
  async function expand(){
    try {
      if (fullscreen()) await document.exitFullscreen();
      else if (canExpand) await frame.requestFullscreen();
      else if (video.webkitEnterFullscreen) {
        if (video.readyState===0) await video.play();
        video.webkitEnterFullscreen();
      }
    } catch {
      // Some embedded browsers deny fullscreen, even after a user gesture.
      if (!fullscreen()) full.hidden=true;
    }
  }
  function toggle(){
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime=0;
      video.play().catch(error=>{
        if (error.name!=='AbortError' && video.hasAttribute('src')) fallback();
      });
      if (!intro && !fullscreen()){
        const bounds=root.getBoundingClientRect();
        const nav=document.querySelector('nav.site-nav');
        const top=nav?.getBoundingClientRect().bottom || 0;
        if (bounds.bottom>window.innerHeight || bounds.top<top) {
          root.style.scrollMarginTop=Math.max(0,top)+'px';
          root.scrollIntoView({block:bounds.height+top>window.innerHeight?'end':'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        }
      }
    } else video.pause();
  }
  function jump(t){
    if (!duration()) return;
    video.currentTime=Math.max(0,Math.min(t,duration()));
    clock();
    reveal();
  }
  function mute(){
    const silent=video.muted || !video.volume;
    if (!video.volume) video.volume=1;
    video.muted=!silent;
  }

  const life=new AbortController();
  const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:life.signal});
  function fallback(){
    life.abort();
    clearTimeout(timer);
    group.remove();
    root.classList.remove('fp-ready','fp-hidden','fp-cover');
    video.controls=true;
  }
  on(play,'click',toggle);
  // Tapping the image blurs the previous button before click. Save the
  // initial visibility so the first tap only wakes the transport bar.
  let wakeOnly=false;
  on(video,'pointerdown',event=>{
    wakeOnly=event.pointerType!=='mouse' && root.classList.contains('fp-hidden');
  });
  on(video,'pointercancel',()=>{wakeOnly=false;});
  on(video,'click',event=>{
    if (wakeOnly || (root.classList.contains('fp-hidden') && event.pointerType!=='mouse')) reveal();
    else toggle();
    wakeOnly=false;
  });
  on(back,'click',()=>jump(video.currentTime-10));
  on(seek,'input',()=>jump(Number(seek.value)));
  on(seek,'pointerdown',()=>{scrubbing=true;});
  for (const name of ['pointerup','pointercancel','lostpointercapture','blur']) {
    on(seek,name,()=>{scrubbing=false;reveal();});
  }
  on(sound,'click',mute);
  on(volume,'input',()=>{video.volume=Number(volume.value);video.muted=!video.volume;});
  on(full,'click',expand);
  on(document,'fullscreenchange',screen);
  on(group,'pointerenter',e=>{if(e.pointerType==='mouse' && !cover()){over=true;reveal();}});
  on(group,'pointerleave',()=>{over=false;reveal();});
  on(root,'pointermove',e=>{if(e.pointerType==='mouse')reveal();});
  on(root,'focusin',reveal);
  on(root,'focusout',reveal);
  on(root,'keydown',e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input')) return;
    switch(e.key.toLowerCase()){
      case ' ': if (e.target.closest('button')) return; toggle(); break;
      case 'k': toggle(); break;
      case 'm': mute(); break;
      case 'f': if(!full.hidden) void expand(); break;
      case 'arrowleft': jump(video.currentTime-5); break;
      case 'arrowright': jump(video.currentTime+5); break;
      default: return;
    }
    e.preventDefault();
    reveal();
  });
  on(video,'emptied',()=>{started=false;update();});
  for(const name of ['pause','play','ended']) on(video,name,update);
  for(const name of ['durationchange','timeupdate','loadedmetadata']) on(video,name,clock);
  on(video,'volumechange',audio);
  // Browser-reported dimensions include the rotation of smartphone videos.
  function fit(){
    if(intro||!video.videoWidth||!video.videoHeight)return;
    const ratio=video.videoWidth/video.videoHeight;
    root.style.setProperty('--film-ratio',String(ratio));
    root.classList.toggle('films-player--vertical',ratio<1);
    root.classList.toggle('films-player--wide',ratio>=1);
  }
  on(video,'loadedmetadata',fit);
  on(video,'resize',fit);
  fit();
  on(video,'error',()=>{if(video.hasAttribute('src')) fallback();});
  on(video,'seeked',()=>{if(video.paused)update();});
  on(video,'playing',reveal);
  on(window,'pagehide',()=>video.pause());
  // Keep the floating help bubble off the transport controls on small screens.
  if (!intro && !root.closest('.am-films-manager') && 'IntersectionObserver' in window) {
    let observer;
    const watchCorner=()=>{
      observer?.disconnect();
      observer=new IntersectionObserver(([entry])=>{
        root.classList.toggle('fp-onscreen',entry.isIntersecting);
      },{rootMargin:Math.min(0,102-window.innerHeight)+'px 0px 0px'});
      observer.observe(root);
    };
    watchCorner();
    on(window,'resize',watchCorner);
    life.signal.addEventListener('abort',()=>{observer.disconnect();root.classList.remove('fp-onscreen');});
  }
  audio();screen();update();
  root.append(group);
  root.classList.add('fp-ready');
  video.controls=false;
  const dispose=()=>{video.pause();fallback();};
  on(root,'unmount-film',dispose);
  return dispose;
}
for(const root of document.querySelectorAll('[data-lecteur-film]:not([data-managed])')) mountFilmPlayer(root);


