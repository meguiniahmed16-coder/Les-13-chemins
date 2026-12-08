(() => {
  'use strict';
  // Capture real playback events, including players added after navigation. Do not fetch, autoplay,
  // or listen to generic network stalls on media that are still playing from their buffers.
  const pending=new WeakMap();
  const waiting=new Set();
  const delay=450;
  const isMedia=el=>el instanceof HTMLMediaElement;
  function active(media){return media.isConnected&&!media.paused&&!media.ended&&!media.error;}
  function visible(el){return !!el?.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';}
  function anchorFor(media){
    const louise=media.closest('.lecture-audio')?.querySelector('.lecture-louise-control');
    if(visible(louise))return {anchor:louise,inside:true};
    // Ignore hidden soundtrack/effects with no player controls of their own.
    if(!visible(media))return null;
    return {anchor:media,inside:false};
  }
  function stop(media){
    const item=pending.get(media);
    if(!item)return;
    clearTimeout(item.timer);
    item.bar?.remove();
    item.notice?.remove();
    pending.delete(media);
    waiting.delete(media);
  }
  function show(media,item){
    if(pending.get(media)!==item)return;
    const target=active(media)&&!document.hidden&&anchorFor(media);
    if(!target){stop(media);return;}
    const {anchor,inside}=target;
    const bar=document.createElement('span');
    bar.className='tda-media-wait'+(inside||media.localName==='video'?' tda-media-wait--over':'');
    const notice=document.createElement('span');
    notice.className='tda-media-wait__notice';
    notice.setAttribute('role','status');
    bar.setAttribute('aria-hidden','true');
    if(inside)anchor.append(bar);else anchor.after(bar);
    (media.closest('dialog')||document.body).append(notice);
    item.bar=bar;
    item.notice=notice;
    // Keep this separate from the button's name. Louise's controls already have an explicit label.
    requestAnimationFrame(()=>{if(bar.isConnected)notice.textContent=media.localName==='audio'?'Chargement de l’audio…':'Chargement de la vidéo…';});
  }
  function start(event){
    const media=event.target;
    if(!isMedia(media)||pending.has(media)||!active(media)||document.hidden)return;
    if(event.type==='play'&&media.readyState>=HTMLMediaElement.HAVE_FUTURE_DATA)return;
    const item={timer:0,bar:null};
    pending.set(media,item);
    waiting.add(media);
    item.timer=setTimeout(()=>show(media,item),delay);
  }
  function clear(event){if(isMedia(event.target))stop(event.target);}
  for(const name of ['play','waiting','seeking'])document.addEventListener(name,start,true);
  for(const name of ['playing','pause','ended','error','emptied','abort','tda-lecture-hide'])document.addEventListener(name,clear,true);
  document.addEventListener('seeked',event=>{
    if(isMedia(event.target)&&event.target.readyState>=HTMLMediaElement.HAVE_FUTURE_DATA)stop(event.target);
  },true);
  document.addEventListener('timeupdate',event=>{
    // A mobile browser may omit “playing” after resuming from buffering.
    if(isMedia(event.target)&&event.target.readyState>=HTMLMediaElement.HAVE_FUTURE_DATA&&!event.target.seeking)stop(event.target);
  },true);
  function clean(){for(const media of waiting)stop(media);}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clean();});
  addEventListener('pagehide',clean);
  // Dialogue dismissal can occur during buffering; the player normally also emits "pause".
  document.addEventListener('close',event=>{
    if(event.target instanceof HTMLDialogElement)for(const media of waiting)if(event.target.contains(media))stop(media);
  },true);
})();
