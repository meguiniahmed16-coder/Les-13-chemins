/* The shop stays lightweight. The dedicated video page remains crawlable and plays without this control. */
const link=document.querySelector('[data-atelier-video]');
link?.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  event.preventDefault();
  const player=document.createElement('iframe');
  player.title='Made in trottoir : mon chemin de sculpteur sur bois';
  player.src='https://www.youtube-nocookie.com/embed/Ljhm-nOS3-Y?autoplay=1';
  player.width='560';player.height='315';player.referrerPolicy='strict-origin-when-cross-origin';
  player.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';player.allowFullscreen=true;
  link.replaceWith(player);
  player.focus({preventScroll:true});
});
