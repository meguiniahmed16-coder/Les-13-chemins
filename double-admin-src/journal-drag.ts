import {useEffect,useRef,useState,type PointerEvent, type RefObject} from 'react';

type Move={id:string;before:string|null};
type Gesture={id:string;pointer:number;y:number;x:number;startY:number;startX:number;node:HTMLElement;active:boolean;timer:number;frame:number;slot:Move|null};
export function useJournalDrag(list:RefObject<HTMLOListElement|null>,onDrop:(from:string,before:string|null)=>void){
 const current=useRef<Gesture|null>(null);
 const [indicator,setIndicator]=useState<Move|null>(null);
 const drop=useRef(onDrop);drop.current=onDrop;
 function clear(show=true){
   const g=current.current;if(!g)return;
   current.current=null;window.clearTimeout(g.timer);window.cancelAnimationFrame(g.frame);
   if(g.node.hasPointerCapture?.(g.pointer))g.node.releasePointerCapture(g.pointer);
   if(show)setIndicator(null);
 }
 useEffect(()=>()=>clear(false),[]);
 useEffect(()=>{
   function key(e:KeyboardEvent){if(e.key==='Escape'&&current.current){e.preventDefault();clear();}}
   window.addEventListener('keydown',key);window.addEventListener('blur',cancel);
   function cancel(){clear();}
   return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('blur',cancel);};
 },[]);
 function refresh(g:Gesture){
   const cards=Array.from(list.current?.children||[]) as HTMLElement[];
   const before=cards.find(card=>g.y<card.getBoundingClientRect().top+card.offsetHeight/2)?.dataset.journalId??null;
   if(g.slot?.before!==before||g.slot?.id!==g.id){g.slot={id:g.id,before};setIndicator(g.slot);}
 }
 function tick(g:Gesture){
   if(current.current!==g||!g.active)return;
   const nav=document.querySelector<HTMLElement>('nav.site-nav.site-member-nav');
   const top=Math.max(0,nav?.getBoundingClientRect().bottom||0);
   const bottom=window.innerHeight;
   const distance=44;
   const speed=g.y<top+distance?-Math.min(16,(top+distance-g.y)/3):g.y>bottom-distance?Math.min(16,(g.y-(bottom-distance))/3):0;
   if(speed)window.scrollBy(0,speed);
   refresh(g);
   g.frame=window.requestAnimationFrame(()=>tick(g));
 }
 function activate(g:Gesture){
   if(current.current!==g||g.active)return;
   g.active=true;window.clearTimeout(g.timer);tick(g);
 }
 function start(id:string,e:PointerEvent<HTMLButtonElement>){
   if(current.current||!e.isPrimary||e.button!==0)return;
   const node=e.currentTarget;
   const g:Gesture={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,node,active:false,timer:0,frame:0,slot:null};
   current.current=g;
   node.setPointerCapture?.(e.pointerId);
   if(e.pointerType!=='mouse')g.timer=window.setTimeout(()=>activate(g),360);
 }
 function move(e:PointerEvent<HTMLButtonElement>){
   const g=current.current;if(!g||e.pointerId!==g.pointer)return;
   g.x=e.clientX;g.y=e.clientY;
   if(!g.active&&Math.hypot(g.x-g.startX,g.y-g.startY)>8){
     if(e.pointerType==='mouse')activate(g);else clear();
   }
   if(g.active&&e.cancelable)e.preventDefault();
 }
 function finish(e:PointerEvent<HTMLButtonElement>){
   const g=current.current;if(!g||e.pointerId!==g.pointer)return;
   if(g.active){
     g.y=e.clientY;refresh(g);
     const bounds=list.current?.getBoundingClientRect();
     const before=g.slot?.before??null;
     if(bounds&&e.clientX>=bounds.left-28&&e.clientX<=bounds.right+28&&before!==g.id)drop.current(g.id,before);
   }
   clear();
 }
 return {indicator,start,move,finish,cancel:(e:PointerEvent<HTMLButtonElement>)=>{if(current.current?.pointer===e.pointerId)clear();}};
}
