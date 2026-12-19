const video=document.querySelector('[data-gue-viewer] video');
const chapterNav=document.querySelector('.gue-chapters');
function seconds(value) {
  return typeof value==='string'&&/^\d{1,2}$/.test(value)&&Number(value)<88?Number(value):null;
}
let pending=null;
function setTime() {
  if(pending===null||video.readyState<1)return;
  video.currentTime=pending;
  pending=null;
}
function seek(time) {
  if(time===null)return;
  pending=time;
  if(video.readyState<1 && video.preload==='none'){video.preload='metadata';video.load();}
  setTime();
}
if(video&&chapterNav){
 video.addEventListener('loadedmetadata',setTime);
 seek(seconds(new URL(location.href).searchParams.get('t')));
 chapterNav.addEventListener('click',event=>{
  const link=event.target.closest('a[data-gue-chapter]');
  if(!link||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const time=seconds(link.dataset.gueChapter);
  if(time===null)return;
  event.preventDefault();
  history.replaceState(null,'',link.href);
  seek(time);
  video.play().catch(()=>{});
  video.closest('.gue-media').scrollIntoView({block:'start'});
 });
}
