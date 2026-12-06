(()=>{const d=document.querySelector('.visages-dialog');if(!d.showModal)return;const big=d.querySelector('img');let trigger;document.querySelector('.visages-grille').addEventListener('click',e=>{const a=e.target.closest('a.visage');if(!a||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.button!==0)return;e.preventDefault();trigger=a;big.alt=a.querySelector('img').alt;big.src=a.href;d.showModal()});d.addEventListener('click',e=>{if(e.target===d)d.close()});d.addEventListener('close',()=>{big.removeAttribute('src');trigger?.focus({preventScroll:true})})})();

(()=>{
 const rail=document.querySelector('#bandeau-visages'),cont=document.querySelector('.visages-commandes');
 const btn=cont.querySelector('.photo-play'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const play='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l7 5-7 5z"/></svg>',pause='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3v10M10 3v10"/></svg>';
 let stopped=reduced.matches,shown=false,hover=false,last=0,settle=0,x=0,dir=1,request=0,ready=performance.now()+900;
 cont.hidden=false;
 function reflect(){btn.setAttribute('aria-label',stopped?'Relancer le défilement':'Mettre le bandeau en pause');btn.title=btn.getAttribute('aria-label');btn.innerHTML=stopped?play:pause}
 function stop(){stopped=true;reflect();schedule()}
 function eligible(){return !stopped&&!hover&&shown&&!document.hidden&&!document.querySelector('.visages-dialog').open}
 function schedule(){if(request&&!eligible()){cancelAnimationFrame(request);request=0;last=0}else if(!request&&eligible()){x=rail.scrollLeft;request=requestAnimationFrame(tick)}}
 function tick(t){
  request=0;
  if(!eligible()){last=0;return;}
  if(last&&t>=Math.max(settle,ready)){
   const max=rail.scrollWidth-rail.clientWidth;
   if(max>0){x+=dir*Math.min(45,t-last)*.025;if(x>=max||x<=0){x=Math.max(0,Math.min(max,x));dir=x===0?1:-1;settle=t+1000}rail.scrollLeft=x}
  }
  last=t;request=requestAnimationFrame(tick);
 }
 btn.onclick=()=>{stopped=!stopped;ready=performance.now()+350;reflect();schedule()};
 function nudge(sign){stop();rail.scrollBy({left:sign*Math.max(120,rail.clientWidth*.68),behavior:reduced.matches?'auto':'smooth'})}
 cont.querySelector('.photo-next').onclick=()=>nudge(1);
 cont.querySelector('.photo-prev').onclick=()=>nudge(-1);
 rail.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();nudge(e.key==='ArrowLeft'?-1:1)}});
 rail.addEventListener('pointerdown',stop,{passive:true});rail.addEventListener('focusin',stop);rail.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>0)stop()},{passive:true});
 rail.addEventListener('mouseenter',()=>{hover=true;schedule()});rail.addEventListener('mouseleave',()=>{hover=false;schedule()});
 reduced.addEventListener('change',()=>{if(reduced.matches)stop()});document.addEventListener('visibilitychange',schedule);
 new IntersectionObserver(([e])=>{shown=e.isIntersecting;schedule()},{threshold:.6}).observe(rail);
 reflect();
})();



(()=>{
 const audio=document.querySelector('#musique-chemin-audio');
 const button=document.querySelector('.musique-bouton');
 const fallback=document.querySelector('.musique-secours');
 const preference='tda-instants-suspendus-pause-v1';
 let optedOut=false, waitingForGesture=false;
 try{optedOut=sessionStorage.getItem(preference)==='1'}catch{}
 function remember(value){
  optedOut=value;
  try{if(value)sessionStorage.setItem(preference,'1');else sessionStorage.removeItem(preference)}catch{}
 }
 function sync(){
  const playing=!audio.paused&&!audio.ended;
  button.classList.toggle('is-playing',playing);
  button.setAttribute('aria-label',(playing?'Mettre en pause ':'Écouter ')+'Instants Suspendus');
  button.title=button.getAttribute('aria-label');
 }
 function showFallback(){fallback.hidden=false;sync()}
 function start(allowGestureRetry){
  fallback.hidden=true;
  audio.play().then(()=>{waitingForGesture=false;sync()}).catch(error=>{
   if(error.name==='NotAllowedError'){waitingForGesture=allowGestureRetry&&!optedOut;sync()}
   else if(error.name!=='AbortError')showFallback();
  });
 }
 function firstGesture(event){
  if(!event.isTrusted||!waitingForGesture||optedOut||event.defaultPrevented)return;
  if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
  if(event.target instanceof Element && event.target.closest('.musique-chemin,#choix-traceurs,a:not(.visage),input,textarea,select'))return;
  waitingForGesture=false;
  start(false);
 }
 button.hidden=false;
 for(const type of ['play','pause','ended'])audio.addEventListener(type,sync);
 audio.addEventListener('error',showFallback);
 document.addEventListener('click',firstGesture);
 document.addEventListener('keydown',firstGesture);
 button.onclick=()=>{
  waitingForGesture=false;
  if(!audio.paused){remember(true);audio.pause();return}
  remember(false);start(false);
 };
 sync();
 if(!optedOut)start(true);
})();
