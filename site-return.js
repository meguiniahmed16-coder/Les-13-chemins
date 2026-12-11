const HOME='/admin-blog.html?view=dashboard';
const ADMIN=Object.freeze({
  blog:['Blog et billets','.amb-toolbar'],
  films:['Les films','#am-films-index'],
  pages:['Pages du site','.am-pages-nav'],
  menus:['Menus du site',null],
  creations:['Mes créations','.bc-nav'],
  members:['Membres','.am-members h1'],
  journal:['Journal des chemins','.am-journal-admin h1'],
  documents:['Documents et éditeurs','.amd-tabs'],
  backups:['Sauvegardes','.am-backups h1'],
  statistics:['Statistiques','.am-unified-home h1'],
  atelier:['Atelier','nav[aria-label="Espaces de l’atelier"]'],
});
const portal=Object.freeze({
  '/editeurs':['Espace éditeur','/parcours-editeurs.html'],
  '/parcours-editeurs':['Le livre','/le-livre.html'],
  '/journal/inscription':['Journal des chemins','/journal/'],
  '/dialogues':['Blog','/ahmed-marie.html#blog'],
  '/extrait-chemin-de-compostelle':['Les extraits','/extraits-a-emporter.html'],
  '/extrait-sarajevo':['Les extraits','/extraits-a-emporter.html'],
  '/extraits-a-emporter':['Le livre','/le-livre.html'],
  '/lecture':['Le voyage','/jeu.html'],
  '/carte':['Le voyage','/jeu.html'],
  '/presentation':['Le voyage','/jeu.html'],
  '/le-depart-a-deux':['Le voyage','/jeu.html'],
  '/le-livre':['Le voyage','/jeu.html'],
  '/auteur':['Accueil','/'],
  '/mode_emploi':['Le voyage','/jeu.html'],
  '/mode_emploi_treize_chemins':['Le voyage','/jeu.html'],
  '/atelier-fabrication':['L’odeur du bois','/l-odeur-du-bois.html'],
  '/atelier':['L’odeur du bois','/l-odeur-du-bois.html'],
  '/conditions-2026-11-20':['Conditions de vente','/conditions-de-vente.html'],
  '/retractation':['L’odeur du bois','/l-odeur-du-bois.html'],
  '/membre-atelier':['Mon espace','/membre.html'],
  '/salon-invite':['Mon espace','/membre.html'],
});
const key=(path)=>path.replace(/(?:\/index\.html|\.html|\/)$/,'')||'/';
const site=(item)=>({label:item[0],href:item[1]});
export function returnPlan(url, {signedAuthor=false}={}){
  const u=new URL(url),p=key(u.pathname);
  const immersive=/^\/(?:arcade-|jeu-|jeux\/|prison-3d-|sarajevo-v31(?:\/|$)|membres\/(?:intro-prive|v27\/salon))/.test(p);
  const home=site(['Accueil','/']);
  if(p==='/admin-blog'){
    if(!signedAuthor)return {parent:home,immersive};
    let view=u.searchParams.get('view');
    if(view==='review'||view==='archives')return {admin:HOME,parent:site(['Atelier','/admin-blog.html?view=atelier']),immersive};
    if(view==='membres')view='members';
    const entry=Object.hasOwn(ADMIN,view)?ADMIN[view]:null;
    if(!entry)return {parent:home,immersive};
    const deeper=(view==='pages'&&u.searchParams.has('page'))||(view==='blog'&&u.searchParams.has('post'))||(view==='creations'&&u.searchParams.has('piece'));
    return {admin:HOME,parent:{label:entry[0],href:'/admin-blog.html?view='+view,target:deeper?null:entry[1],action:view==='documents'},immersive};
  }
  if(p==='/admin')return {parent:site(['Espace éditeur','/contact#espace-editeur']),immersive};
  if(/^\/membres\/(?:atelier|carnet-relecture|voix)/.test(p)&&u.searchParams.get('auteur')==='atelier')
    return {admin:HOME,parent:site(['Atelier','/admin-blog.html?view=atelier']),immersive};
  if(immersive){
    return {parent:site(p.startsWith('/membres/')?['Mon espace','/membre.html']:['Le voyage','/jeu.html']),immersive};
  }
  if(/^\/(?:videos|films)\//.test(p)||(p==='/videos'||p==='/films')&&u.searchParams.has('film'))return {parent:site(['Les films','/films/']),immersive};
  if(/^\/blog\//.test(p))return {parent:site(portal['/dialogues']),immersive};
  if(/^\/boutique\//.test(p)||p==='/l-odeur-du-bois'&&u.searchParams.has('piece'))return {parent:site(['L’odeur du bois','/l-odeur-du-bois.html']),immersive};
  if(p.startsWith('/membres/'))return {parent:site(['Mon espace','/membre.html']),immersive};
  if(p==='/')return {parent:null,immersive};
  return {parent:Object.hasOwn(portal,p)?site(portal[p]):home,immersive};
}

export function sameSitePrevious(current,previous){
  if(!previous)return '';
  try{const here=new URL(current),before=new URL(previous);return before.origin===here.origin&&before.href!==here.href&&/^https?:$/.test(before.protocol)?before.href:'';}
  catch{return '';}
}

if(typeof document!=='undefined'&&window.top===window){
  const path=key(location.pathname);
  const isAuthorPage=path==='/admin-blog';
  const isCarnet=path==='/ahmed-marie'||path.startsWith('/blog/');
  const svg=(path)=>`<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  const arrows=svg('M10 5 3 12l7 7M3 12h17');
  const corner=svg('M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v3');
  const house=svg('m3 10 9-7 9 7M5 9v12h14V9M10 21v-6h4v6');
  const plainClick=(event)=>event.button===0&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey;
  function previous(){
    const n=window.navigation;
    if(n?.currentEntry&&typeof n.entries==='function'){
      const entry=n.entries()[n.currentEntry.index-1];
      if(entry)return sameSitePrevious(location.href,entry.url);
      if(!n.canGoBack)return '';
    }
    return history.length>1?sameSitePrevious(location.href,document.referrer):'';
  }
  function next(){
    const n=window.navigation;
    if(!n?.currentEntry||typeof n.entries!=='function')return '';
    return sameSitePrevious(location.href,n.entries()[n.currentEntry.index+1]?.url);
  }
  function focusMenu(target){
    if(!target)return false;
    const element=document.querySelector(target);
    if(!(element instanceof HTMLElement))return false;
    if(!element.hasAttribute('tabindex'))element.tabIndex=-1;
    element.focus({preventScroll:true});
    const nav=document.querySelector('.site-nav');
    const sticky=nav&&['sticky','fixed'].includes(getComputedStyle(nav).position)?nav.getBoundingClientRect().height:0;
    window.scrollTo({top:Math.max(0,window.scrollY+element.getBoundingClientRect().top-sticky-18),behavior:'instant'});
    return true;
  }
  function link(label,href,icon,primary=false){
    const a=document.createElement('a');a.href=href;a.className='tda-return-link'+(primary?' tda-return-main':'');a.innerHTML=icon;
    const span=document.createElement('span');span.textContent=label;a.append(span);return a;
  }
  function render(){
    const signed=Boolean(document.querySelector('.author-header,.account-control'));
    const plan=returnPlan(location.href,{signedAuthor:signed});
    const prev=previous();
    if(isAuthorPage&&!signed&&!document.querySelector('.am-login form')){
      document.getElementById('tda-return')?.remove();return;
    }
    let bar=document.getElementById('tda-return');
    if(path==='/'){bar?.remove();return;}
    const overlay=plan.immersive&&!document.querySelector('nav.site-nav');
    if(!bar){
      bar=document.createElement('nav');bar.id='tda-return';bar.className='tda-return';
      bar.setAttribute('aria-label','Revenir dans le site');
    }
    const footer=overlay?null:(document.querySelector('[data-site-return-footer]')
      ||document.querySelector('footer#suivre-le-chemin, #journal-des-chemins, .tda-legal-footer, body > footer'));
    if(footer){
      if(bar.nextElementSibling!==footer||bar.parentElement!==footer.parentElement)footer.before(bar);
    }else if(!bar.isConnected)document.body.append(bar);
    bar.classList.toggle('tda-return-overlay',overlay);
    bar.classList.toggle('tda-return-carnet',isCarnet);
    const controls=[];
    const special=isAuthorPage||Boolean(plan.admin)||plan.immersive||path==='/admin';
    if(prev){
      const back=link('Page précédente',prev,arrows);
      back.dataset.sitePrevious='true';
      back.addEventListener('click',event=>{if(plainClick(event)&&previous()){event.preventDefault();history.back();}});
      controls.push(back);
    }
    const forward=!overlay&&next();
    if(forward){
      const then=link('Page suivante',forward,svg('m14 5 7 7-7 7M21 12H4'));
      then.addEventListener('click',event=>{if(plainClick(event)&&next()){event.preventDefault();history.forward();}});
      controls.push(then);
    }
    if(document.querySelector('main.films-watch')){
      controls.push(link('Tous les films','/films/#films-explore',arrows));
      controls.push(link('Retour à l’accueil','/',house));
    }else if(special&&plan.parent&&plan.parent.href!=='/'){
      const route=plan.parent;
      const up=link('Retour : '+route.label,route.href,corner);
      up.addEventListener('click',event=>{
        if(!plainClick(event))return;
        if(route.action){
          const action=document.querySelector('[data-site-return-action]:enabled');
          if(action instanceof HTMLButtonElement){event.preventDefault();action.click();focusMenu(route.target);return;}
        }
        if(focusMenu(route.target))event.preventDefault();
      });
      controls.push(up);
    }else{
      controls.push(link('Retour à l’accueil','/',house));
    }
    if(plan.admin&&!document.querySelector('.author-admin-return'))controls.push(link('Accueil admin',plan.admin,house,true));
    const edit=isCarnet?bar.querySelector('[data-carnet-editor]'):null;
    bar.replaceChildren(...controls,...(edit?[edit]:[]));
  }
  render();
  window.addEventListener('pageshow',render);
  window.addEventListener('popstate',render);
  if(isAuthorPage){
    let signed=Boolean(document.querySelector('.author-header,.account-control')),login=Boolean(document.querySelector('.am-login form'));
    const root=document.getElementById('admin-root');
    if(root)new MutationObserver(()=>{
      const now=Boolean(document.querySelector('.author-header,.account-control')),form=Boolean(document.querySelector('.am-login form'));
      if(signed!==now||login!==form){signed=now;login=form;render();}
    }).observe(root,{childList:true,subtree:true});
  }
}
