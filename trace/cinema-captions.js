/* Sidecar subtitles. Never replace, proxy, mute, pause, or reload a film. */
(() => {
 'use strict';
 const language=window.TDAGameI18n?.lang;
 if(language!=='en'&&language!=='es')return;

 function start(sources){
  const assigned=new WeakMap();
  function update(video){
   const value=video.getAttribute('src')||video.dataset.src||'';
   let key='';
   if(value){
    const src=new URL(value,location.href);
    const media=src.pathname.split('/').pop();
    key=Object.hasOwn(sources.files,media)?sources.files[media]:'';
    if(src.protocol==='blob:'&&video.id==='cinema'&&location.pathname.startsWith('/jeux/demenagement/'))key='demenagement';
   }
   if(!video.isConnected||video.id==='stageFrame')key='';
   const old=assigned.get(video);
   if(old?.key===key)return;
   if(old){old.track.track.mode='disabled';old.track.remove();assigned.delete(video);}
   if(!key)return;
   const track=document.createElement('track');
   track.kind='subtitles';track.srclang=language;track.label=language==='en'?'English':'Español';track.default=true;
   track.src='/trace/captions/'+key+'.'+language+'.vtt?v=1';
   video.append(track);
   track.track.mode='showing';
   assigned.set(video,{key,track});
  }
  document.querySelectorAll('video').forEach(update);
  const observer=new MutationObserver(records=>{
   const videos=new Set();
   for(const record of records){
    if(record.target instanceof HTMLVideoElement)videos.add(record.target);
    for(const node of record.addedNodes){
     if(node instanceof HTMLVideoElement)videos.add(node);
     else if(node instanceof Element)node.querySelectorAll('video').forEach(v=>videos.add(v));
    }
   }
   videos.forEach(update);
  });
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src','data-src']});
 }
 // Loaded only on pages that show an existing film. Locale is resolved before this deferred script.
 fetch('/trace/captions/sources.json?v=1').then(r=>r.ok?r.json():null).then(s=>{if(s?.files)start(s);}).catch(()=>{});
})();
