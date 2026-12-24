(() => {
  // December 6 to midnight, January 7 in metropolitan France (UTC+1 in January).
  const start = Date.UTC(2026, 11, 6, 0), end = Date.UTC(2027, 0, 6, 23);
  const preference = 'tda-noel-neige';
  if (window.self !== window.top) return;
  const english = document.documentElement.lang.toLowerCase().startsWith('en');
  const copy = document.documentElement.lang==='es'
    ? {label:'Navidad en los caminos',greeting:'¡Feliz Navidad!',wish:'Que la alegría del nacimiento de Jesús te acompañe.',stop:'Detener la nieve',start:'Reanudar la nieve'}
    : english
    ? {label:'Christmas on the trails',greeting:'Merry Christmas!',wish:'May the joy of Christ’s birth be with you.',stop:'Stop the snow',start:'Restart the snow'}
    : {label:'Noël sur les chemins',greeting:'Joyeux Noël !',wish:'Que la joie de la naissance de Jésus vous accompagne.',stop:'Arrêter la neige',start:'Relancer la neige'};
  const body = document.body;
  if (!body) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const home = document.querySelector('.noel-band');
  const stage = /^\/(?:arcade-[^/]+|jeu-[^/]+|prison-3d-prototype)(?:\.html)?\/?$/.test(location.pathname)
      || /^\/membres\/v27\/salon(?:\.html)?\/?$/.test(location.pathname)
      || /^\/sarajevo-v\d+\//.test(location.pathname);
  let banner, flakes, choice, deadline, decorations = [];
  const prebuilt=body.querySelector('[data-noel-prebuilt]');
  const flakeSvg='<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"/></svg>';

  function readChoice(){
    try { return localStorage.getItem(preference) || null; } catch { return choice; }
  }
  choice = readChoice();

  function cappedSections(){
    const candidates = document.querySelectorAll('main .paper, main article.presentation, main .blog-note, main .author-orientation, main .atelier-heading, main article.piece, main .home-space, main .support-card, .page>.author-orientation, .blog-note, .guest-shortcuts');
    for (const candidate of [...candidates].slice(0, 7)){
      if (candidate.closest('.noel-band') || candidate.querySelector(':scope > .neige-bord')) continue;
      candidate.classList.add('noel-givre');
      if (getComputedStyle(candidate).position === 'static') candidate.classList.add('noel-givre-relative');
      const rim = document.createElement('span');
      rim.className='noel-rebord';
      rim.setAttribute('aria-hidden','true');
      candidate.prepend(rim);
      decorations.push([candidate,rim]);
    }
  }

  function buildBanner(){
    banner=prebuilt?.isConnected?prebuilt:document.createElement('aside');
    banner.className='noel-mini'+(stage?' noel-mini-stage':'');
    banner.setAttribute('aria-label',copy.label);
    banner.innerHTML='<span class="noel-mini-houx" aria-hidden="true"></span><p class="noel-message"><span class="noel-etoile" aria-hidden="true">✦</span><span data-nosnippet><strong>'+copy.greeting+'</strong> '+copy.wish+'</span></p><button class="noel-neige-bouton" data-neige-bouton type="button">'+flakeSvg+'<span data-nosnippet>'+copy.stop+'</span></button>';
    const nav = body.querySelector(':scope > nav.site-nav, :scope > header.mast');
    if(!banner.isConnected){
      if (!stage && nav) nav.after(banner);
      else body.prepend(banner);
    }
    if (!stage) cappedSections();
    banner.querySelector('button').addEventListener('click',toggle);
  }

  function populate(){
    flakes=document.createElement('div');
    flakes.className='noel-neige';flakes.setAttribute('data-nosnippet','');
    flakes.setAttribute('aria-hidden','true');
    const fragment=document.createDocumentFragment();
    for(let i=0;i<24;i++){
      const n=document.createElement('i');
      const duration=12+(i*19%14);
      n.style.setProperty('--x',((i*37+5)%100)+'%');
      n.style.setProperty('--s',(2+(i*3%5)*0.46)+'px');
      n.style.setProperty('--o',(.33+(i*3%8)*.047).toFixed(2));
      n.style.setProperty('--t',duration+'s');
      n.style.setProperty('--lag',-(.5+(i*17%23))+ 's');
      n.style.setProperty('--sw',((i*23%33)-16)+'px');
      fragment.append(n);
    }
    flakes.append(fragment);
    body.append(flakes);
  }

  function running(){return choice==='marche'||(choice!=='arrêt'&&!reduced.matches);}
  function toggle(){
    choice=running()?'arrêt':'marche';
    try { localStorage.setItem(preference,choice); } catch{}
    sync();
  }
  const homeButton=home?.querySelector('[data-neige-bouton]');
  homeButton?.addEventListener('click',toggle);
  function sync(){
    clearTimeout(deadline);
    const now=Date.now(), active=now>=start && now<end;
    body.classList.toggle('noel-mode',active);
    document.documentElement.classList.remove('noel-avant-peinture');
    body.classList.toggle('noel-stage',active&&stage);
    body.classList.toggle('noel-onglet-masque',active&&document.hidden);
    body.classList.toggle('noel-motion-opt-in',active&&choice==='marche');
    if(home)home.hidden=!active;
    if(homeButton)homeButton.hidden=!active;
    if(active){
      if(!home&&!banner)buildBanner();
      const on=running(), btn=homeButton||banner?.querySelector('button');
      if(on&&!flakes)populate();
      if(!on&&flakes){flakes.remove();flakes=null;}
      body.classList.toggle('noel-neige-active',on);
      if(btn){
        const label=on?copy.stop:copy.start;
        btn.querySelector('span').textContent=label;
        btn.setAttribute('aria-label',label);
        btn.title=label;
      }
    }else{
      body.classList.remove('noel-neige-active');
      flakes?.remove();flakes=null;
      banner?.remove();banner=null;
      for(const [section,rim] of decorations){
        section.classList.remove('noel-givre','noel-givre-relative');rim.remove();
      }
      decorations=[];
    }
    const next=now<start?start:active?end:0;
    if(next)deadline=setTimeout(sync,Math.min(next-now, 2147483647));
  }
  window.addEventListener('storage',e=>{if(e.key===preference||e.key===null){choice=readChoice();sync();}});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pageshow',sync);
  reduced.addEventListener?.('change',sync);
  sync();
})();
