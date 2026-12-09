(() => {
 'use strict';
 if(window.self!==window.top||!window.PointerEvent)return;
 const launcher=document.querySelector('.louise-guide-launch');
 if(!launcher)return;
 const positions=new Map();
 let gesture=null,suppressAt=0,slot=null,layoutFrame=0;
 const scene=()=>launcher.closest('#upcomingReader[open],#standaloneReader[open]');
 // L'accueil place la pastille juste entre Noël et le livre. Les autres pages
 // utilisent le même repère avant leur contenu, sans recouvrir leurs contrôles.
 const dock=document.createElement('aside');
 dock.className='louise-guide-dock';
 dock.setAttribute('aria-label','Aide du site et des jeux');
 const proxy=document.createElement('button');
 proxy.className='louise-guide-dock-button';proxy.type='button';
 proxy.setAttribute('aria-haspopup','dialog');proxy.setAttribute('aria-controls',launcher.getAttribute('aria-controls'));
 const copy=document.createElement('span');copy.className='louise-guide-dock-copy';
 const question=document.createElement('span');question.className='louise-guide-dock-question';question.textContent='Une question sur le site ou les jeux ?';
 const prompt=document.createElement('strong');prompt.textContent='Demande à Louise';
 copy.append(question,prompt);
 const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');
 arrow.setAttribute('class','louise-guide-dock-arrow');arrow.setAttribute('viewBox','0 0 42 21');arrow.setAttribute('aria-hidden','true');
 const line=document.createElementNS(arrow.namespaceURI,'path');line.setAttribute('d','M2 14c13-7 24-7 37-3m-7-6 7 6-7 5');arrow.append(line);
 const portrait=document.createElement('span');portrait.className='louise-guide-dock-portrait';portrait.setAttribute('aria-hidden','true');
 const photo=launcher.querySelector('img')?.cloneNode();if(photo){photo.removeAttribute('class');portrait.append(photo);}
 proxy.append(copy,arrow,portrait);dock.append(proxy);
 const main=document.querySelector('main,[role="main"]');
 const christmas=main?.querySelector(':scope > .noel-band');
 const mast=document.querySelector('nav.site-nav,header.mast,header.site-header');
 const carnet=document.querySelector('[data-carnet-louise]');
 if(carnet)carnet.append(dock);else if(christmas)christmas.after(dock);else if(main)main.before(dock);else if(mast)mast.after(dock);else document.body.prepend(dock);
 let dockFrame=0,fromDock=false;
 if(carnet)launcher.classList.add('louise-guide-carnet-inline');
 const dialog=document.getElementById(launcher.getAttribute('aria-controls'));
 function syncDock(){
   cancelAnimationFrame(dockFrame);
   dockFrame=requestAnimationFrame(()=>{
    const r=proxy.getBoundingClientRect();
    const sticky=getComputedStyle(mast||document.body).position;
    const top=sticky==='fixed'||sticky==='sticky'?Math.max(0,mast.getBoundingClientRect().bottom):0;
    const inView=r.width>0&&r.top>=top-2&&r.bottom<=window.innerHeight+2;
    launcher.classList.toggle('louise-guide-dock-visible',inView&&!scene());
   });
 }
 proxy.addEventListener('click',()=>{fromDock=true;if(carnet)launcher.classList.remove('louise-guide-carnet-inline');launcher.click();if(!dialog?.open){fromDock=false;if(carnet)launcher.classList.add('louise-guide-carnet-inline');}});
 dialog?.addEventListener('close',()=>{if(carnet)launcher.classList.add('louise-guide-carnet-inline');if(fromDock){fromDock=false;proxy.focus({preventScroll:true});}});
 window.addEventListener('scroll',syncDock,{passive:true});
 window.addEventListener('resize',syncDock,{passive:true});
 if(window.ResizeObserver){const layout=new ResizeObserver(syncDock);layout.observe(dock);if(mast)layout.observe(mast);}

 function viewport(){
  const v=window.visualViewport;
  return {x:v?.offsetLeft||0,y:v?.offsetTop||0,w:v?.width||document.documentElement.clientWidth,h:v?.height||document.documentElement.clientHeight};
 }
 function bounds(){
   const v=viewport(), style=getComputedStyle(launcher), own=launcher.getBoundingClientRect();
   const safe=side=>Math.max(7,7+(parseFloat(style.getPropertyValue('--louise-guide-safe-'+side))||0));
   let left=v.x+safe('left'),top=v.y+safe('top'),right=v.x+v.w-safe('right'),bottom=v.y+v.h-safe('bottom');
   const reader=scene();
   if(reader){
     const boundary=reader.getBoundingClientRect();
     const bar=reader.querySelector('.upcoming-bar,.rendezvous-top')?.getBoundingClientRect();
     left=Math.max(left,boundary.left+5);right=Math.min(right,boundary.right-5);
     top=Math.max(top,(bar?.bottom||boundary.top)+5);
     bottom=Math.min(bottom,boundary.bottom-5);
   }
   if(bottom-top<own.height)top=Math.max(v.y+safe('top'),bottom-own.height);
   return {xmin:left,xmax:Math.max(left,right-own.width),ymin:top,ymax:Math.max(top,bottom-own.height)};
 }
 function coordinates(x,y){
   const b=bounds();
   return {x:Math.min(b.xmax,Math.max(b.xmin,x)),y:Math.min(b.ymax,Math.max(b.ymin,y))};
 }
 function key(){return scene()?.id||'page';}
 function render(x,y){
   const p=coordinates(x,y);
   positions.set(key(),p);
   const reader=scene();
   if(reader){
     if(!slot){slot=document.createElement('span');slot.className='louise-guide-drag-slot';slot.setAttribute('aria-hidden','true');}
     if(slot.parentNode!==launcher.parentNode)launcher.before(slot);
   }else{slot?.remove();}
   launcher.style.setProperty('--louise-guide-x',p.x+'px');
   launcher.style.setProperty('--louise-guide-y',p.y+'px');
   launcher.classList.add('louise-guide-positioned');
 }
 function place(){
   cancelAnimationFrame(layoutFrame);
   layoutFrame=requestAnimationFrame(()=>{
    if(gesture)return;
    const saved=positions.get(key());
    if(saved)render(saved.x,saved.y);
    else{slot?.remove();launcher.classList.remove('louise-guide-positioned');}
   });
   syncDock();
 }
 function end(ev){
   if(!gesture||gesture.id!==ev.pointerId)return;
   const moved=gesture.moved;
   gesture=null;
   if(moved){
     suppressAt=performance.now();launcher.classList.remove('louise-guide-dragging');
     return;
   }
   if(ev.type==='pointerup'&&ev.pointerType==='touch'&&launcher.contains(document.elementFromPoint(ev.clientX,ev.clientY))){
     // A fixed control moved by the previous drag may not receive a synthesized click
     // from every mobile browser. Activate once, and discard a delayed duplicate.
     launcher.click();
     suppressAt=performance.now();
   }
 }
 launcher.addEventListener('pointerdown',ev=>{
   if(!ev.isPrimary||ev.button!==0)return;
   suppressAt=0;
   const box=launcher.getBoundingClientRect();
   gesture={id:ev.pointerId,sx:ev.clientX,sy:ev.clientY,x:box.x,y:box.y,moved:false};
 });
 window.addEventListener('pointermove',ev=>{
   const g=gesture;
   if(!g||ev.pointerId!==g.id)return;
   const dx=ev.clientX-g.sx,dy=ev.clientY-g.sy;
   if(!g.moved){
     if(Math.hypot(dx,dy)<8)return;
     g.moved=true;
     launcher.classList.add('louise-guide-dragging');
     try{launcher.setPointerCapture(ev.pointerId);}catch{}
   }
   ev.preventDefault();render(g.x+dx,g.y+dy);
 },{passive:false});
 window.addEventListener('pointerup',end,{capture:true,passive:false});
 window.addEventListener('pointercancel',end,{capture:true});
 launcher.addEventListener('dragstart',ev=>ev.preventDefault());
 launcher.addEventListener('click',ev=>{
   if(suppressAt&&ev.isTrusted&&ev.detail!==0&&performance.now()-suppressAt<850){ev.preventDefault();ev.stopImmediatePropagation();}
   suppressAt=0;
 },true);
 const observer=new MutationObserver(records=>{
   if(records.some(r=>r.type==='attributes'&&r.target.matches('#upcomingReader,#standaloneReader')
      ||r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n===launcher||n.nodeType===1&&n.matches('#upcomingReader,#standaloneReader'))))place();
 });
 observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open'],childList:true});
 window.addEventListener('resize',place,{passive:true});
 window.visualViewport?.addEventListener('resize',place,{passive:true});
 window.visualViewport?.addEventListener('scroll',place,{passive:true});
 place();
})();
