import {audioByFile,controls,gameFor,pathOf,scenes,stageTexts,standalones,videos} from './engagement-catalog.mjs';

const origin='https://tectonique-des-ames.com';
export function startContentMeasure(win=window){
 const {document:doc,location}=win;
 if(location.origin!==origin)return;
 const path=pathOf(location.pathname);
 let outer;
 try{
  outer=win.top;
  if(outer.location.origin!==origin||/^\/(?:admin(?:-blog)?|membre(?:-atelier)?|membres)(?:[\/.]|$)/.test(outer.location.pathname))return;
 }catch{return;}
 const query=new URLSearchParams(location.search);
 const seen=new Set(),videoBySrc=new Map(videos.flatMap(item=>[item.url,item.alternate].filter(Boolean).map(url=>[new URL(url,origin).href,item.id])));
 const frame=win.frameElement;
 const shown=()=>!doc.hidden&&(!frame||(!frame.closest('[hidden],dialog:not([open])')&&frame.getClientRects().length>0));
 const allowed=()=>outer.tdaAudienceAllowed?.()===true||win===outer&&win.tdaAudienceAllowed?.()===true;
 function record(kind,id){
   const key=kind+'/'+id;
   if(!id||seen.has(key)||!allowed()||!shown())return;
   seen.add(key);
   win.fetch('/api/audience-content',{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',keepalive:true,referrerPolicy:'no-referrer',body:JSON.stringify({kind,id})}).catch(()=>{});
 }
 const game=gameFor(path);
 const siteFilm=()=>{
   const page=path.match(/^\/(?:films|videos)\/([a-z0-9-]+)$/)?.[1];
   if(page)return page;
   if((path==='/films'||path==='/videos')&&doc.querySelector('.films-managed-watch'))return query.get('film')||'';
   return '';
 };
 const visiblePost=()=>{
   if(path==='/blog/ou-demarre-le-voyage')return 'ou-demarre-le-voyage';
   if(/^\/blog\/billets\//.test(path))return doc.querySelector('meta[name=site-editor-post]')?.content||'';
   if(path!=='/ahmed-marie')return '';
   const article=doc.getElementById('billet'),rect=article?.getBoundingClientRect();
   if(!rect||rect.top>=win.innerHeight||rect.bottom<=0)return '';
   return doc.querySelector('.blog-public-links a[aria-current][data-post-id]')?.dataset.postId||'';
 };
 let guestEntered=false;
 const sceneByReader=new Map(scenes.map(x=>[x.reader,x.id]));
 function scan(){
  if(!allowed()||!shown())return;
  record('post_view',visiblePost());
  record('film_view',siteFilm());
  record('game_view',game);
  const passage=doc.querySelector('#upcomingReader[open] [data-upcoming-scene]:not([hidden]) [data-panel=text]:not([hidden])')?.closest('[data-upcoming-scene]')?.dataset.upcomingScene;
  record('text_view',sceneByReader.get(passage)||standalones[path]?.id||(path==='/lecture'?stageTexts[doc.getElementById('stage')?.value]?.[0]:'')||(game&&doc.querySelector('#standaloneReader[open]')?game:''));
  if(path==='/salon-3d')record('salon_info','presentation');
  if(path==='/salon-invite'&&guestEntered)record('salon_visit','invite');
 }
 let queued=0;
 function queue(){
  if(queued)return;
  queued=win.requestAnimationFrame(()=>{queued=0;scan();});
 }
 win.addEventListener('tda-consent',scan);if(outer!==win)outer.addEventListener('tda-consent',scan);
 win.addEventListener('pageshow',scan);
 doc.addEventListener('visibilitychange',scan);
 doc.addEventListener('site-blog-post-change',queue);
 doc.addEventListener('change',e=>{if(['postSelect','stage'].includes(e.target?.id))queue();});
 if(path==='/ahmed-marie')win.addEventListener('scroll',queue,{passive:true});
 if(path==='/salon-invite')win.addEventListener('salon-guest-ready',()=>{guestEntered=true;scan();});
 const source=doc.querySelector('main[data-films],#standaloneReader');
 const bind=pane=>new MutationObserver(queue).observe(pane,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open','class']});
 if(source)bind(source);
 let reader=doc.getElementById('upcomingReader');
 if(reader)bind(reader);
 else if(path==='/jeu'||path==='/carte'||game){
   const initial=new MutationObserver(()=>{
     reader=doc.getElementById('upcomingReader');
     if(reader){initial.disconnect();bind(reader);queue();}
   });
   initial.observe(doc.body,{childList:true});
 }
 if(frame?.closest('dialog'))new MutationObserver(queue).observe(frame.closest('dialog'),{attributes:true,attributeFilter:['open','hidden']});
 if(game&&Object.hasOwn(controls,game)){
   const control=(event)=>{
    if(!event.isTrusted||event.target.closest?.(':disabled,[hidden],dialog:not([open])')||!event.target.closest?.(controls[game]))return;
    record('game_start',game);
   };
   doc.addEventListener('click',control,{capture:true});
   if(['sarajevo','stoppub'].includes(game))doc.addEventListener('pointerdown',control,{capture:true});
 }
 doc.addEventListener('timeupdate',event=>{
  const player=event.target;
  if((player.tagName!=='AUDIO'&&player.tagName!=='VIDEO')||player.paused||player.currentTime<.5||player.closest('[hidden],dialog:not([open])')&&player.tagName==='VIDEO')return;
  const src=player.currentSrc||player.src;
  if(!src)return;
  if(player.tagName==='AUDIO'){
   const wrapper=player.closest('.lecture-audio[data-source]'),url=new URL(src,origin);
   if(wrapper&&url.origin===origin&&url.pathname.startsWith('/assets/lectures/'))record('audio_play',audioByFile[url.pathname.split('/').pop()]);
  }else if(player.getClientRects().length){
   record('video_play',videoBySrc.get(src)||(player.closest('.films-player')?siteFilm():''));
  }
 },{capture:true});
 doc.addEventListener('click',event=>{
  if(!event.isTrusted)return;
  const film=siteFilm();
  if(film&&event.target.closest?.('.films-source'))record('video_open',film);
  if(path==='/'&&event.target.closest?.('#film-de-presentation .home-film-cover,#film-de-presentation .home-film-external'))record('video_open','la-tectonique-des-ames');
 },{capture:true});
 scan();
}
if(typeof window!=='undefined')startContentMeasure();
