/* GA4 : aucun contact avec Google avant un accord explicite. */
(() => {
  'use strict';
  const config=document.currentScript?.dataset;
  const id=config?.ga4;
  if (!/^G-[A-Z0-9]{6,20}$/.test(id)||location.protocol!=='https:'||
      !['tectonique-des-ames.com','www.tectonique-des-ames.com'].includes(location.hostname)||
      window.top!==window.self) return;
  const page=config.ga4Path;
  if(!/^\/(?:[a-z\d-]+(?:\/[a-z\d-]+)*\/?)?(?:\.html)?$/.test(page)) return;
  // L'URL de mesure vient du build, jamais des paramètres, du fragment ou du contenu d'un formulaire.
  const page_location='https://tectonique-des-ames.com'+page;
  const disable='ga-disable-'+id;
  let loaded=false;
  window[disable]=true;
  function enable() {
    if (loaded||window.tdaGoogleAnalyticsAllowed?.()!==true) return;
    loaded=true;window[disable]=false;
    window.dataLayer=window.dataLayer||[];
    function gtag(){window.dataLayer.push(arguments);}
    gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js',new Date());
    const referrer = (()=>{try {const u=new URL(document.referrer);return ['https:','http:'].includes(u.protocol)?u.origin+'/':'';}catch{return '';}})();
    const settings = {page_location,page_referrer:referrer,page_title:'La Tectonique des âmes'};
    gtag('set',settings);
    gtag('config',id,{...settings,send_page_view:false,allow_google_signals:false,
      allow_ad_personalization_signals:false,allow_enhanced_conversions:false,
      cookie_domain:'none',cookie_expires:15552000,cookie_update:false});
    gtag('event','page_view',{...settings,send_to:id});
    const script=document.createElement('script');
    script.async=true;script.referrerPolicy='no-referrer';
    script.src='https://www.googletagmanager.com/gtag/js?id='+id;script.dataset.tdaGa4Loaded='';
    document.head.appendChild(script);
  }
  window.addEventListener('tda-consent',()=>{
    if(window.tdaGoogleAnalyticsAllowed?.()===true)enable();
    else window[disable]=true;
  });
  enable();
})();
