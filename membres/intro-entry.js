import {introLanguage,installIntroLanguageRail,localizeIntroControls} from './intro-locales.js';
installIntroLanguageRail();localizeIntroControls();
const nav=document.querySelector('#cinema-nav nav');
if(nav&&introLanguage!=='fr'){
 const en=introLanguage==='en',base='/'+introLanguage+'/';
 const brand=nav.querySelector('.site-brand');
 brand.href=base;
 brand.lastChild.textContent=en?' The Tectonics of Souls':' La tectónica de las almas';
 nav.setAttribute('aria-label',en?'Main navigation':'Navegación principal');
 nav.querySelector('.site-carnet-open').lastChild.textContent=en?'Menu':'Menú';
 nav.querySelector('.site-carnet-close').lastChild.textContent=en?'Close':'Cerrar';
 const account=nav.querySelector('.site-account');
 account.dataset.companionLabel=en?'Travel Companion':'Compañero de camino';
 account.dataset.adminLabel=en?'Administration':'Administración';
 account.querySelector('span').textContent=account.hash?account.dataset.adminLabel:account.dataset.companionLabel;
 const sections={voyage:['jeu/','The Journey','El viaje'],blog:['blog/?vue=billets','Blog','Blog'],support:['soutien/','Support','Apoyar'],atelier:['l-odeur-du-bois/','The Scent of Wood','El aroma de la madera'],films:['films/','Films','Películas'],auteur:['auteur/','The Author','El autor']};
 for(const a of nav.querySelectorAll('[data-nav-section]')){
  const link=sections[a.dataset.navSection];if(!link)continue;
  a.href=base+link[0];a.textContent=link[en?1:2];
 }
}
import {startIntro} from './intro-startup.js';

import {isGuestCinema,completeGuestCinema} from './intro-public.js';
void startIntro(()=>import('./intro-cinema.js')).then(ok=>{
 if(!ok&&isGuestCinema(location.search)){const skip=document.getElementById('skip');skip.disabled=false;skip.onclick=()=>completeGuestCinema(window,true);}
});
