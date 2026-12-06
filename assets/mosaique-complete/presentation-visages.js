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


(()=>{const a=document.querySelector('#musique-chemin-audio'),b=document.querySelector('.musique-bouton'),link=document.querySelector('.musique-secours');
b.hidden=false;function sync(){const playing=!a.paused&&!a.ended;b.classList.toggle('is-playing',playing);b.setAttribute('aria-label',(playing?'Mettre en pause ':'Écouter ')+'Instants Suspendus');b.title=b.getAttribute('aria-label')}
for(const e of ['play','pause','ended'])a.addEventListener(e,sync);
function fallback(){link.hidden=false;sync()}
a.addEventListener('error',fallback);
b.onclick=()=>{if(!a.paused){a.pause();return;}link.hidden=true;a.play().catch(fallback)};sync();
})();
