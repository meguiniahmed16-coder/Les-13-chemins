export function localizeSiteMenu(nav,introLanguage){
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
}

export function installGuestMenu(lang){
 const nav=document.querySelector('nav.site-nav');
 if(!nav)return;
 localizeSiteMenu(nav,lang);
 const rail=nav.querySelector('.tda-language-rail');
 if(!rail)return;
 rail.setAttribute('aria-label',{fr:'Langue',en:'Language',es:'Idioma'}[lang]);
 rail.replaceChildren(...['fr','en','es'].map(code=>{
   const link=document.createElement('a'),url=new URL(location.href);
   url.searchParams.delete('lang');url.searchParams.delete('playlang');url.searchParams.set('cinemalang',code);
   link.href=url.href;link.lang=link.hreflang=link.dataset.language=code;
   link.textContent=code.toUpperCase();
   link.setAttribute('aria-label',{fr:'Français',en:'English',es:'Español'}[code]);
   if(code===lang)link.setAttribute('aria-current','page');
   return link;
 }));
}
