/* Published menus enhance the public site; built-in navigation is the fallback. */
const MAX_MENUS=24,MAX_ITEMS=60,MAIN='navigation-principale';
const NS='http://www.w3.org/2000/svg';
const icons=Object.freeze({
  book:'M4 5.5c2.8-.9 5.4 0 8 1.8v12c-2.6-1.8-5.2-2.7-8-1.8zm16 0c-2.8-.9-5.4 0-8 1.8v12c2.6-1.8 5.2-2.7 8-1.8z',
  audio:'M4 11v2m4-5v8m4-12v16m4-12v8m4-5v2',
  game:'M6 8h12l3 7-2 2-4-3H9l-4 3-2-2 3-7zm2 2v3m-1.5-1.5h3m6.5 0h.01m2 1.5h.01',
  film:'M3 5h18v14H3zm7 4 5 3-5 3z',
  map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16',
  home:'m3 10 9-7 9 7M5 9v12h14V9M10 21v-6h4v6',
  star:'m12 3 2.6 5.8 6.4.7-4.8 4.2 1.2 6.3-5.4-3.2-5.4 3.2 1.2-6.3L3 9.5l6.4-.7z',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 20v-1a7 7 0 0 1 14 0v1',
  bag:'M4 8h16l1 12H3L4 8zm5 1V6a3 3 0 0 1 6 0v3',
  link:'m9 15 6-6m-2 7 2 2a4 4 0 0 0 6-6l-2-2M11 8 9 6a4 4 0 1 0-6 6l2 2',
  menu:'M4 6h16M4 12h16M4 18h16',
  mail:'M3 5h18v14H3zm0 1 9 7 9-7'
});
const arrow='M4.5 12h14M13.5 7l5 5-5 5';
const chevron='m6 9 6 6 6-6';
const cross='m6 6 12 12M18 6 6 18';
const ids=new WeakMap(),states=new WeakMap();
const pageKey=p=>p.replace(/\/index\.html$/i,'/').replace(/\.html$/i,'').replace(/\/+$/,'')||'/';
const blocked=/^\/(?:admin(?:[-./]|$)|(?:membre(?:[-./]|$)|membres(?:\/|$)|api(?:\/|$)|\.netlify(?:\/|$)|checkout(?:[-./]|$)|paiement(?:[-./]|$)|brouillons?(?:[-./]|$)|prive(?:[-./]|$)|editeurs(?:[-./]|$)|salon-invite(?:[-./]|$)))/i;
const protectedParam=/^(?:token|invite[_-]?token|access[_-]?token|key|secret|password|signature|session|code|auth|auteur)$/i;
const opts=(x,max=100)=>typeof x==='string'?x.trim().slice(0,max):'';
const ownIcon=x=>typeof x==='string'&&Object.hasOwn(icons,x)?x:'link';
export function publicMenuHref(input,origin){
  if(typeof input!=='string'||input!==input.trim()||input.length>800||/[\\\u0000-\u0020\u007f]/.test(input)||!(/^(?:https?:\/\/|\/(?!\/))/i.test(input)))return '';
  try{
    const target=new URL(input,origin);
    if(target.origin!==origin||!['http:','https:'].includes(target.protocol)||target.username||target.password)return '';
    let decoded=target.pathname;
    for(let i=0;i<3;i++){const next=decodeURIComponent(decoded);if(next===decoded)break;decoded=next;}
    if(blocked.test(decoded)||/%[0-9a-f]{2}/i.test(decoded)||/[\\\u0000-\u0020\u007f]/.test(decoded)||decoded.startsWith('//')||decoded.split('/').some(s=>s==='.'||s==='..'))return '';
    if([...target.searchParams.keys()].some(p=>protectedParam.test(p)))return '';
    return target.pathname+target.search+target.hash;
  }catch{return '';}
}
export function normalizeMenu(value,where){
  if(!value||typeof value!=='object'||!where?.origin)return null;
  const title=opts(value.title,100),id=opts(value.id,90);
  if(!title||!id||!['dropdown','accordion','links'].includes(value.format)||!['navigation','page'].includes(value.placement)||!Array.isArray(value.items))return null;
  const page=value.placement==='page'?publicMenuHref(value.page,where.origin):'';
  if(value.placement==='page'&&!page)return null;
  const items=[];
  for(const item of value.items.slice(0,MAX_ITEMS)){
    const href=publicMenuHref(item?.href,where.origin),label=opts(item?.title,110);
    if(href&&label)items.push({title:label,href,icon:ownIcon(item.icon)});
  }
  return items.length?{id,title,icon:ownIcon(value.icon),format:value.format,placement:value.placement,page,items}:null;
}
function make(doc,tag,cls,name){
  const node=doc.createElement(tag);if(cls)node.className=cls;if(name)node.textContent=name;return node;
}
function svg(doc,d,cls){
  const node=doc.createElementNS(NS,'svg'),path=doc.createElementNS(NS,'path');
  node.setAttribute('viewBox','0 0 24 24');node.setAttribute('width','18');node.setAttribute('height','18');node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');
  if(cls)node.setAttribute('class',cls);
  path.setAttribute('d',d);node.append(path);return node;
}
function contextKey(doc){
  const next=(ids.get(doc)||0)+1;ids.set(doc,next);return 'tda-custom-menu-'+next;
}
function closest(e,selector){return e?.closest?.(selector)||null;}
function dropdownState(doc){
  let state=states.get(doc);
  if(state)return state;
  state={active:null};
  states.set(doc,state);
  doc.addEventListener('pointerdown',e=>{const a=state.active;if(a&&!a.panel.contains(e.target)&&!a.trigger.contains(e.target))a.close(false);},{capture:true});
  doc.addEventListener('focusin',e=>{const a=state.active;if(a&&!a.panel.contains(e.target)&&!a.trigger.contains(e.target))a.close(false);});
  doc.addEventListener('keydown',e=>{const a=state.active;if(a&&e.key==='Escape'){e.preventDefault();e.stopPropagation();a.close(true);}},true);
  const win=doc.defaultView;
  win?.addEventListener('resize',()=>state.active?.position(),{passive:true});
  win?.visualViewport?.addEventListener('resize',()=>state.active?.position(),{passive:true});
  win?.visualViewport?.addEventListener('scroll',()=>state.active?.position(),{passive:true});
  win?.addEventListener('scroll',e=>{const a=state.active;if(a&&!a.panel.contains(e.target))a.position();},{passive:true,capture:true});
  doc.addEventListener('toggle',e=>{const a=state.active;if(a&&e.target.tagName==='DETAILS'&&!e.target.open&&e.target.contains(a.trigger))a.close(false);},true);
  return state;
}
function currentLink(href,loc){
  try{
    const target=new URL(href,loc.origin);
    return pageKey(loc.pathname)===pageKey(target.pathname)&&(!target.search||target.search===loc.search)&&(!target.hash||target.hash===loc.hash);
  }catch{return false;}
}
function itemLink(item,{doc,loc,preview=false},rows=true){
  const link=make(doc,'a',rows?'tda-custom-menu-link':'tda-custom-main-link');
  link.href=item.href;
  link.append(svg(doc,icons[item.icon],'tda-custom-menu-icon'),make(doc,'span','tda-custom-menu-label',item.title));
  if(rows)link.append(svg(doc,arrow,'tda-custom-menu-arrow'));
  if(!preview&&currentLink(item.href,loc))link.setAttribute('aria-current','page');
  if(preview)link.addEventListener('click',e=>e.preventDefault());
  return link;
}
function list(menu,opts){
  const list=make(opts.doc,'ul','tda-custom-menu-list');
  for(const item of menu.items){const li=make(opts.doc,'li');li.append(itemLink(item,opts));list.append(li);}
  return list;
}
function makeDropdown(menu,opts,key,container){
  const {doc}=opts;
  const trigger=make(doc,'button','tda-custom-menu-trigger');trigger.type='button';
  trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls',key+'-panel');
  trigger.append(svg(doc,icons[menu.icon],'tda-custom-menu-icon'),make(doc,'span','tda-custom-menu-label',menu.title),svg(doc,chevron,'tda-custom-menu-arrow'));
  const panel=make(doc,'div','tda-custom-menu-panel');panel.id=key+'-panel';panel.hidden=true;
  panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby',key+'-title');
  const head=make(doc,'div','tda-custom-menu-head'), heading=make(doc,'h2','',menu.title);heading.id=key+'-title';
  const closeButton=make(doc,'button','tda-custom-menu-close');closeButton.type='button';closeButton.setAttribute('aria-label','Fermer le menu '+menu.title);
  closeButton.append(svg(doc,cross,'tda-custom-menu-icon'));head.append(heading,closeButton);
  const scroll=list(menu,opts);panel.append(head,scroll);
  // Keep the controlled element connected at rest, and use the top layer when available.
  container.append(trigger,panel);
  const state=dropdownState(doc),win=doc.defaultView;
  let popover=false;
  function position(){
    const a=trigger.getBoundingClientRect(),vv=win?.visualViewport;
    const minX=vv?.offsetLeft||0,minY=vv?.offsetTop||0;
    const pageW=vv?.width||doc.documentElement.clientWidth,pageH=vv?.height||win?.innerHeight||700;
    const edge=12;
    if(!trigger.isConnected||!trigger.getClientRects().length||a.bottom<minY+edge||a.top>minY+pageH-edge){close(false);return;}
    const width=Math.max(124,Math.min(300,pageW-40));
    const below=minY+pageH-a.bottom-2*edge,above=a.top-minY-2*edge,forward=below>=Math.min(300,Math.max(108,above))||below>=above;
    const room=forward?below:above;
    const height=Math.max(90,Math.min(room,380,Math.floor(pageH*.52)));
    panel.style.setProperty('--tda-custom-menu-width',width+'px');
    panel.style.setProperty('--tda-custom-menu-height',height+'px');
    panel.style.setProperty('--tda-custom-menu-left',Math.max(minX+edge,Math.min(minX+pageW-width-edge,a.left+(a.width-width)/2))+'px');
    panel.style.setProperty('--tda-custom-menu-top',(forward?a.bottom+7:Math.max(minY+edge,a.top-panel.offsetHeight-7))+'px');
  }
  function close(focus){
    if(state.active?.panel===panel)state.active=null;
    if(popover){try{panel.hidePopover();}catch{}popover=false;}
    panel.removeAttribute('popover');panel.hidden=true;
    if(container.isConnected)container.append(panel);else panel.remove();
    trigger.setAttribute('aria-expanded','false');
    if(focus&&trigger.isConnected)trigger.focus({preventScroll:true});
  }
  function open(first=false){
    state.active?.close(false);
    const dialog=closest(trigger,'dialog[open]');
    (dialog||doc.body).append(panel);panel.hidden=false;
    if(typeof panel.showPopover==='function'){
      panel.setAttribute('popover','manual');
      try{panel.showPopover();popover=true;}catch{panel.removeAttribute('popover');}
    }
    state.active={trigger,panel,position,close};
    trigger.setAttribute('aria-expanded','true');position();
    if(!panel.hidden)(first?scroll.querySelector('a')||closeButton:closeButton).focus({preventScroll:true});
  }
  trigger.addEventListener('click',()=>panel.hidden?open():close(true));
  trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();if(panel.hidden)open(true);else scroll.querySelector('a')?.focus();}});
  closeButton.addEventListener('click',()=>close(true));
  scroll.addEventListener('click',e=>{
    if(!closest(e.target,'a'))return;
    close(false);
    if(!opts.preview){const parent=closest(trigger,'.site-carnet-menu');if(parent&&!parent.hasAttribute('data-wide'))parent.open=false;}
  });
  // Account/global navigation dismisses clicks outside its nested disclosure; a
  // portalled menu remains open for its own controls until selection or Esc.
  panel.addEventListener('click',e=>e.stopPropagation());
}
export function renderMenu(value,{document:doc=globalThis.document,location:loc=globalThis.location,preview=false}={}){
  const menu=normalizeMenu(value,loc);
  if(!menu||!doc)return null;
  const opts={doc,loc,preview},key=contextKey(doc);
  const section=make(doc,'section','tda-custom-menu tda-custom-menu--'+menu.format);
  section.dataset.customMenu=menu.id;
  if(menu.format==='dropdown')makeDropdown(menu,opts,key,section);
  else if(menu.format==='accordion'){
    const details=make(doc,'details','tda-custom-menu-accordion'),summary=make(doc,'summary','tda-custom-menu-trigger');
    summary.append(svg(doc,icons[menu.icon],'tda-custom-menu-icon'),make(doc,'span','tda-custom-menu-label',menu.title),svg(doc,chevron,'tda-custom-menu-arrow'));
    details.append(summary,list(menu,opts));section.append(details);
  }else{
    const heading=make(doc,'h2','tda-custom-menu-heading',menu.title);heading.id=key+'-title';
    const nav=make(doc,'nav');nav.setAttribute('aria-labelledby',heading.id);
    nav.append(list(menu,opts));section.append(heading,nav);
  }
  return section;
}
const sections=Object.freeze({'/jeu':'voyage','/ahmed-marie':'blog','/soutien':'support','/l-odeur-du-bois':'atelier','/films':'films','/auteur':'auteur'});
function namedDefault(link,origin){
  try{return sections[pageKey(new URL(link,origin).pathname)]||'';}catch{return '';}
}
function replaceMain(menu,wrapper,opts){
  const original=[...wrapper.children].filter(n=>n.tagName==='A'&&!n.classList.contains('site-account')&&!n.hasAttribute('data-author-account')&&n.hasAttribute('data-nav-section'));
  if(!original.length)return;
  const box=opts.doc.createDocumentFragment(),params={...opts,preview:false};
  for(const item of menu.items){
    const link=itemLink(item,params,false),type=namedDefault(item.href,opts.loc.origin);
    if(type){link.classList.add('site-'+type+'-link');link.dataset.navSection=type;}
    box.append(link);
  }
  original[0].before(box);original.forEach(a=>a.remove());
}
function movePageMenu(doc,section){
  const footer=doc.querySelector('footer[data-site-return-footer],footer#suivre-le-chemin,#journal-des-chemins,.tda-legal-footer,body>footer');
  if(footer)footer.before(section);
  else {
    const content=doc.querySelector('main,[role=main]');
    if(content)content.append(section);else doc.body.append(section);
  }
}
function pageMatches(page,loc){
  const scope=new URL(page,loc.origin);
  return pageKey(scope.pathname)===pageKey(loc.pathname)&&(!scope.search||scope.search===loc.search);
}
export function applyPublishedMenus(raw,{document:doc=globalThis.document,location:loc=globalThis.location}={}){
  if(!doc||!loc||!Array.isArray(raw)||!publicMenuHref(loc.pathname,loc.origin))return 0;
  const nav=doc.querySelector('nav.site-nav:not(.site-member-nav) .site-links');
  const menus=[],used=new Set();
  for(const value of raw.slice(0,MAX_MENUS)){
    const menu=normalizeMenu(value,loc);
    if(!menu||used.has(menu.id))continue;
    used.add(menu.id);menus.push(menu);
  }
  let applied=0,extra=null,pages=null;
  for(const menu of menus){
    if(menu.placement==='navigation'&&nav){
      if(menu.id===MAIN){if(menu.format==='links'){replaceMain(menu,nav,{doc,loc});applied++;}continue;}
      if(!extra){extra=make(doc,'div','tda-custom-nav-supplement');const account=nav.querySelector(':scope > .site-account');nav.insertBefore(extra,account);}
      const block=renderMenu(menu,{document:doc,location:loc});
      if(block){extra.append(block);applied++;}
    }else if(menu.placement==='page'&&pageMatches(menu.page,loc)){
      if(!pages){
        pages=make(doc,'div','tda-custom-page-menus');
        movePageMenu(doc,pages);
      }
      const block=renderMenu(menu,{document:doc,location:loc});
      if(block){pages.append(block);applied++;}
    }
  }
  return applied;
}
if(typeof window!=='undefined'&&typeof document!=='undefined'&&window.top===window&&publicMenuHref(location.pathname,location.origin)){
  fetch('/api/menus',{credentials:'omit',headers:{Accept:'application/json'}})
    .then(r=>r.ok?r.json():null).then(data=>{if(data)applyPublishedMenus(data.menus);}).catch(()=>{});
}
