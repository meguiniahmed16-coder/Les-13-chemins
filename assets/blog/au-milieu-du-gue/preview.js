const preview=document.querySelector('[data-gue-preview]');
const region=document.querySelector('[data-gue-viewer]');
const video=region?.querySelector('video');
if(preview&&video){
 region.hidden=true;
 preview.hidden=false;
 preview.addEventListener('click',()=>{
   region.hidden=false;
   preview.hidden=true;
   // The direct gesture starts inline playback on Android and iOS, not fullscreen.
   video.play().catch(()=>{});
   const control=region.querySelector('.fp-play')||video;
   if(control===video)video.tabIndex=0;
   control.focus({preventScroll:true});
 });
}
