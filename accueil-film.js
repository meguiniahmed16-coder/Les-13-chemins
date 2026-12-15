const film=document.querySelector('[data-home-film]');
if(film){
  const english=document.documentElement.lang.toLowerCase().startsWith('en');
  const media=matchMedia('(max-width: 700px), (pointer: coarse) and (max-width: 950px) and (max-height: 500px)');
  const stage=film.querySelector('.home-film-stage');
  const cover=film.querySelector('.home-film-cover');
  const external=film.querySelector('.home-film-external');
  const platform=film.querySelector('[data-film-platform]');
  let player=null;
  const formats={
    portrait:{name:'Instagram',url:'https://www.instagram.com/reel/DgxZ482IeZG/',embed:'https://www.instagram.com/reel/DgxZ482IeZG/embed/'},
    landscape:{name:'YouTube',url:'https://youtu.be/mEdkhHgRnvg',embed:'https://www.youtube-nocookie.com/embed/mEdkhHgRnvg?autoplay=1&rel=0&playsinline=1'}
  };
  const current=()=>formats[media.matches?'portrait':'landscape'];
  function sync(){
    if(player){player.remove();player=null;stage.classList.remove('is-playing');cover.hidden=false;}
    external.href=current().url;external.textContent=(english?'Open on ':'Ouvrir sur ')+current().name+' ↗';
    platform.textContent=current().name;
    cover.setAttribute('aria-label',(english?'Watch on ':'Lire le film avec ')+current().name);
  }
  media.addEventListener('change',sync);sync();
  cover.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const source=current();
    player=document.createElement('iframe');
    player.title=(english?'Introducing The Tectonics of Souls on ':'Un essai sur la rencontre : film de présentation sur ')+source.name;
    player.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen=true;
    player.referrerPolicy='strict-origin-when-cross-origin';
    player.src=source.embed;
    stage.append(player);stage.classList.add('is-playing');cover.hidden=true;player.focus();
  });
}
