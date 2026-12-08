(() => {
 'use strict';
 const base='/assets/lectures/', poster=base+'louise-portrait-1080-v1.webp', atlas=base+'louise-gestes-1080-v1.webp';
 const label='Écoutez Louise vous lire ce passage';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const imageCache=new Map(),timelineCache=new Map();
 function image(url){
  if(!imageCache.has(url))imageCache.set(url,new Promise((resolve,reject)=>{
   const el=new Image();el.decoding='async';el.onload=()=>resolve(el);el.onerror=reject;el.src=url;
  }).catch(error=>{imageCache.delete(url);throw error;}));
  return imageCache.get(url);
 }
 function timeline(source){
  const u=new URL(source,location.href);
  if(u.origin!==location.origin||!/^\/assets\/lectures\/[a-z0-9-]+\.mp3$/.test(u.pathname))return Promise.reject();
  const url=base+'louise-cues/'+u.pathname.split('/').pop().replace(/\.mp3$/,'.json');
  if(!timelineCache.has(url))timelineCache.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('Animation indisponible');return r.json();}).then(r=>{
   if(r.v!==1||!Array.isArray(r.c)||!r.c.length||r.c.some((x,i)=>!Array.isArray(x)||x[0]<0||x[1]<=x[0]||x[2]<0||x[2]>10||(i&&x[0]<r.c[i-1][0])))throw Error('Animation indisponible');
   return r;
  }).catch(error=>{timelineCache.delete(url);throw error;}));
  return timelineCache.get(url);
 }
 function figure(root,button,audio,source){
  const icon=button.querySelector('svg'), title=button.querySelector('span');
  if(!icon||!title)return null;
  root.classList.add('lecture-louise');
  root.querySelector('small')?.classList.add('lecture-louise-credit');
  const pic=document.createElement('span');pic.className='lecture-louise-portrait';pic.setAttribute('aria-hidden','true');
  const img=new Image(1080,1080);img.className='lecture-louise-poster';img.alt='';img.loading='lazy';img.decoding='async';img.src=poster;
  const canvas=document.createElement('canvas');canvas.hidden=true;
  const ctx=canvas.getContext('2d',{alpha:false});
  pic.append(img,canvas);
  const caption=document.createElement('span');caption.className='lecture-louise-label';
  title.textContent=label;caption.append(icon,title);button.prepend(pic);button.append(caption);
  if(!ctx)return label;
  let loaded,loading,raf=0,nextBlink=0,last=-1,waiting=false;
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function nearest(t,cues){
   let a=0,b=cues.length;
   while(a<b){const m=(a+b)>>1;if(cues[m][0]<=t)a=m+1;else b=m;}
   return a-1;
  }
  function frame(){
   raf=0;
   if(!loaded||audio.paused||audio.ended||waiting||!root.isConnected||document.hidden)return;
   const stamp=audio.currentTime*1000,[back,patch,meta]=loaded, c=meta.c;
   if(Math.abs(meta.duration-1000*audio.duration)>2200){canvas.hidden=true;return;}
   // 1080px source artwork; display-size backing buffer to preserve mobile performance.
   const size=Math.max(250,Math.min(1080,Math.round(pic.clientWidth*(devicePixelRatio||1))));
   if(canvas.width!==size||canvas.height!==size){canvas.width=size;canvas.height=size;}
   const q=size/1080, t=stamp+22, i=nearest(t,c), cur=c[i], next=c[i+1];
   const state=cur&&cur[1]>t?cur[2]:0, prev=c[i-1];
   const start=cur?.[0]??0, end=cur?.[1]??0;
   const nearPrev=prev&&start-prev[1]<40?prev[2]:0;
   const nearNext=next&&next[0]-end<47?next[2]:0;
   const blendIn=state!==1&&t-start<30?smooth((t-start)/30):1;
   const blendOut=state!==1&&end-t<26?smooth((26-end+t)/26):0;
   ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(back,0,0,size,size);
   function draw(id,opacity,eye=false){
    if(id===0||!(opacity>0))return;
    ctx.globalAlpha=Math.min(1,opacity);
    ctx.drawImage(patch,id%4*370,Math.floor(id/4)*295,370,295,357*q,(eye?260:423)*q,370*q,295*q);
    ctx.globalAlpha=1;
   }
   if(state){
    draw(nearPrev,1-blendIn);
    draw(state,blendIn*(1-blendOut));
    draw(nearNext,blendOut);
   }
   const seconds=stamp/1000;
   if(last<0||Math.abs(seconds-last)>1.05)nextBlink=seconds+1.55;
   if(seconds>nextBlink+.22)nextBlink=seconds+3.1+(Math.sin(seconds*2)*.5);
   last=seconds;
   if(!reduced.matches){
    const blink=Math.exp(-(((seconds-nextBlink)/.066)**2));
    if(blink>.03)draw(11,blink,true);
    const nod=Math.sin(seconds*2.35)*.69+Math.sin(seconds*.89)*.58;
    canvas.style.transform='scale(1.025) translateY('+(nod*.77).toFixed(2)+'px) rotate('+nod.toFixed(2)+'deg)';
   }else canvas.style.transform='';
   canvas.hidden=false;
   raf=requestAnimationFrame(frame);
  }
  function resume(){
   waiting=false;
   if(loaded){if(!raf)raf=requestAnimationFrame(frame);return;}
   if(!loading)loading=Promise.all([image(poster),image(atlas),timeline(source)]).then(value=>{loaded=value;if(!raf)raf=requestAnimationFrame(frame);}).catch(()=>{canvas.hidden=true;}).finally(()=>{loading=null;});
  }
  function freeze(){
   if(raf)cancelAnimationFrame(raf);
   raf=0;last=-1;canvas.hidden=true;canvas.style.transform='';
  }
  audio.addEventListener('playing',resume);
  audio.addEventListener('waiting',()=>{waiting=true;freeze();});
  for(const name of ['pause','ended','error','emptied'])audio.addEventListener(name,freeze);
  // A tab restored mid-play uses the audio clock as its only source of truth.
  audio.addEventListener('timeupdate',()=>{if(!raf&&!audio.paused&&!waiting&&!document.hidden&&loaded)raf=requestAnimationFrame(frame);});
  return label;
 }
 window.TreizeLouisePortrait=Object.freeze({figure});
})();
