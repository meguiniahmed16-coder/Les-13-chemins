(() => {
 'use strict';
 if(window.self!==window.top||!window.PointerEvent)return;
 const launcher=document.querySelector('.louise-guide-launch');
 if(!launcher)return;
 const positions=new Map();
 let gesture=null,suppressAt=0,slot=null,layoutFrame=0;
 const scene=()=>launcher.closest('#upcomingReader[open],#standaloneReader[open]');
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
