const ICONS={
 book:'M4 5.5c2.8-.9 5.4 0 8 1.8v12c-2.6-1.8-5.2-2.7-8-1.8zm16 0c-2.8-.9-5.4 0-8 1.8v12c2.6-1.8 5.2-2.7 8-1.8z',
 list:'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
 arrow:'M4.5 12h14M13.5 7l5 5-5 5',
 check:'m5 12 4 4 10-10',
 chevron:'m6 9 6 6 6-6',
 close:'m6 6 12 12M18 6 6 18'
};
function icon(key){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','17');svg.setAttribute('height','17');
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');path.setAttribute('d',ICONS[key]);svg.append(path);return svg;
}
function make(tag,cls='',str=''){const e=document.createElement(tag);e.className=cls;if(str)e.textContent=str;return e;}
function btn(cls=''){const b=make('button',cls);b.type='button';return b;}
export function eligibleDropdown(el){
 return el?.tagName==='SELECT'&&!el.multiple&&el.size<=1&&!el.hasAttribute('data-native-select')
   &&!el.closest('[contenteditable="true"],[data-native-selects]');
}
function labelOf(select){
 if(select.dataset.dropdownTitle)return select.dataset.dropdownTitle;
 if(select.getAttribute('aria-label'))return select.getAttribute('aria-label');
 const refs=(select.getAttribute('aria-labelledby')||'').trim().split(/\s+/).map(id=>document.getElementById(id)?.textContent.trim()).filter(Boolean);
 if(refs.length)return refs.join(' ');
 for(const label of select.labels||[]){const c=label.cloneNode(true);c.querySelectorAll('select,button,svg,.tda-dropdown-trigger').forEach(x=>x.remove());const t=c.textContent.trim();if(t)return t;}
 return 'Choisir une option';
}
export const dropdownOptionLabel=(text)=>{const a=text.indexOf(' — ');return a>0&&/^Niveau\s+\d+/.test(text)?[text.slice(0,a),text.slice(a+3)]:['',text];};
let serial=0,active=null;
const controls=new WeakMap();
function mount(select){
 if(!eligibleDropdown(select)||controls.has(select))return;
 const reading=select.dataset.dropdownIcon==='book'||(select.id==='stage'&&select.closest('.reader'));
 const mark=reading?'book':'list',number=++serial;
 const wrapped=Boolean(select.closest('label'));
 const trigger=wrapped?make('span','tda-dropdown-trigger'):btn('tda-dropdown-trigger'),triggerText=make('span');
 if(wrapped){trigger.setAttribute('role','button');trigger.tabIndex=0;}
 trigger.id='tda-select-trigger-'+number;trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
 if(reading)trigger.dataset.reading='';
 trigger.append(icon(mark),triggerText,icon('chevron'));
 const panel=make('div','tda-dropdown-panel');panel.id='tda-select-panel-'+number;panel.hidden=true;panel.setAttribute('role','dialog');
 const head=make('div','tda-dropdown-head'),title=make('h2','',reading?'Les extraits':labelOf(select));
 title.id=panel.id+'-title';panel.setAttribute('aria-labelledby',title.id);trigger.setAttribute('aria-controls',panel.id);
 const x=btn('tda-dropdown-close');x.setAttribute('aria-label','Fermer le menu');x.append(icon('close'));head.append(title,x);
 const list=make('ul','tda-dropdown-list');list.setAttribute('role','listbox');list.setAttribute('aria-labelledby',title.id);
 const hint=make('p','tda-dropdown-hint','Défiler pour voir la suite ↓');panel.append(head,list,hint);
 const supportsPopover=typeof panel.showPopover==='function';
 if(supportsPopover)panel.setAttribute('popover','manual');
 // Do not move or wrap controls owned by React or native form groups.
 function placeTrigger(){
   const after=select;
   if(trigger.previousElementSibling!==after)after.after(trigger);
 }
 placeTrigger();
 select.classList.add('tda-dropdown-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
 const sync=()=>{
   if(!select.isConnected){trigger.remove();if(active?.select===select)close(false);return;}
   if(!trigger.isConnected)placeTrigger();
   trigger.hidden=select.hidden||!select.options.length||select.style.display==='none';
   trigger.disabled=select.matches(':disabled');
   if(wrapped){trigger.setAttribute('aria-disabled',String(trigger.disabled));trigger.tabIndex=trigger.disabled?-1:0;}
   const name=labelOf(select);
   title.textContent=reading?'Les extraits':name;
   const val=select.selectedOptions[0]?.label||'';
   triggerText.textContent=reading?'Choisir un passage':val||name;
   trigger.setAttribute('aria-label',reading?(val?'Choisir un passage. Passage actuel : '+val:'Choisir un passage'):(name===val?name:[name,val].filter(Boolean).join(' : ')));
 };
 let rows=[],buffer='',lastTyped=0;
 function choose(i){
   const o=select.options[i];
   if(!o||o.disabled||o.hidden||o.parentElement?.disabled)return;
   if(select.selectedIndex!==i){
     select.selectedIndex=i;
     select.dispatchEvent(new Event('input',{bubbles:true}));
     select.dispatchEvent(new Event('change',{bubbles:true}));
   }
   close(true);sync();requestAnimationFrame(sync);
 }
 function draw(){
   rows=[];list.replaceChildren();
   [...select.options].forEach((opt,i)=>{
     if(opt.hidden||opt.parentElement?.hidden)return;
     const row=btn('tda-dropdown-row');row.setAttribute('role','option');row.setAttribute('aria-selected',String(opt.selected));row.tabIndex=-1;
     row.disabled=Boolean(opt.disabled||opt.parentElement?.disabled);
     const [level,txt]=dropdownOptionLabel(opt.label),copy=make('span');
     const grp=opt.parentElement?.tagName==='OPTGROUP'?opt.parentElement.label:'';
     if(level||grp)copy.append(make('small','tda-dropdown-meta',level||grp));
     copy.append(document.createTextNode(txt));row.append(icon(mark),copy,icon(opt.selected?'check':'arrow'));
     row.dataset.label=txt;row.addEventListener('click',()=>choose(i));
     const li=make('li');li.setAttribute('role','presentation');li.append(row);list.append(li);rows.push(row);
   });
   const first=rows.find(v=>v.getAttribute('aria-selected')==='true'&&!v.disabled)||rows.find(v=>!v.disabled);
   if(first)first.tabIndex=0;
 }
 function position(){
   if(panel.hidden)return;
   const r=trigger.getBoundingClientRect(),vw=document.documentElement.clientWidth,vh=window.visualViewport?.height||innerHeight;
   const width=Math.min(300,vw-40),margin=12;
   if(r.bottom<margin||r.top>vh-margin){close(false);return;}
   const below=vh-r.bottom-22,above=r.top-22;
   const bottom=below>=Math.min(300,panel.scrollHeight||300)||below>=above;
   const room=Math.max(104,bottom?below:above);
   panel.style.setProperty('--dropdown-width',width+'px');
   panel.style.setProperty('--dropdown-height',Math.min(room,380,Math.floor(vh*.55))+'px');
   panel.style.setProperty('--dropdown-left',Math.max(16,Math.min(vw-width-16,r.left+(r.width-width)/2))+'px');
   panel.style.setProperty('--dropdown-top',(bottom?r.bottom+9:Math.max(margin,r.top-panel.offsetHeight-9))+'px');
   hint.hidden=list.scrollHeight<=list.clientHeight+1;
 }
 function open(){
   sync();if(trigger.disabled||trigger.hidden)return;
   if(active?.select!==select)active?.close(false);
   const dialog=select.closest('dialog[open]');
   (dialog||document.body).append(panel);
   draw();active={select,trigger,panel,close,position};panel.hidden=false;
   if(supportsPopover)panel.showPopover();
   trigger.setAttribute('aria-expanded','true');position();
   if(panel.hidden)return;
   const first=rows.find(v=>v.tabIndex===0);
   if(first?.getAttribute('aria-selected')==='true') list.scrollTop=Math.max(0,first.offsetTop-list.offsetTop-list.clientHeight+first.offsetHeight);
   x.focus({preventScroll:true});
 }
 function close(focus){
   if(active?.select===select)active=null;
   if(supportsPopover&&panel.matches(':popover-open'))panel.hidePopover();
   panel.hidden=true;panel.remove();trigger.setAttribute('aria-expanded','false');
   if(focus&&trigger.isConnected)trigger.focus({preventScroll:true});
 }
 function focusRow(row){if(!row)return;rows.forEach(a=>a.tabIndex=a===row?0:-1);row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});}
 trigger.addEventListener('click',e=>{if(wrapped)e.preventDefault();if(!trigger.disabled)panel.hidden?open():close(true);});
 trigger.addEventListener('keydown',e=>{if(wrapped&&['Enter',' '].includes(e.key)){e.preventDefault();trigger.click();return;}if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open();const row=rows.filter(v=>!v.disabled);focusRow(e.key==='ArrowDown'?row[0]:row.at(-1));}});
 x.addEventListener('click',()=>close(true));
 panel.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
   const available=rows.filter(v=>!v.disabled),n=available.indexOf(document.activeElement);
   if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
     e.preventDefault();
     const i=e.key==='Home'?0:e.key==='End'?available.length-1:e.key==='ArrowDown'?Math.min(n+1,available.length-1):n<0?available.length-1:Math.max(n-1,0);
     focusRow(available[i]);
   }else if(e.key.length===1&&e.key!==' '&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
     const now=Date.now();buffer=(now-lastTyped>700?'':buffer)+e.key.toLocaleLowerCase('fr');lastTyped=now;
     const find=[...available.slice(n+1),...available.slice(0,n+1)].find(a=>a.dataset.label.toLocaleLowerCase('fr').startsWith(buffer));
     if(find)focusRow(find);
   }
 });
 select.addEventListener('change',()=>{sync();requestAnimationFrame(sync);});
 select.addEventListener('focus',()=>trigger.focus());
 select.addEventListener('invalid',()=>requestAnimationFrame(()=>{if(!trigger.hidden&&!trigger.disabled)trigger.focus();}));
 for(const label of select.labels||[])label.addEventListener('click',e=>{if(e.target.closest('a,button,input,[role=button],[contenteditable]'))return;e.preventDefault();if(!trigger.disabled)trigger.focus();});
 select.form?.addEventListener('reset',()=>requestAnimationFrame(sync));
 controls.set(select,{sync,trigger});sync();
}
export function installDropdowns(scope=document){
 scope.querySelectorAll('select').forEach(mount);
}
if(typeof document!=='undefined'){
 installDropdowns();
 // Keep the existing link disclosure; give it a persistent close control.
 for(const archive of document.querySelectorAll('details.carnet-archives')){
   const box=archive.querySelector('.carnet-archives-panel'),summary=archive.querySelector('summary');
   if(!box||!summary)continue;
   const head=make('div','tda-dropdown-head'),title=make('h2','','Les billets'),x=btn('tda-dropdown-close');
   x.setAttribute('aria-label','Fermer les billets');x.append(icon('close'));head.append(title,x);box.prepend(head);
   const shut=(focus=false)=>{archive.open=false;if(focus)summary.focus({preventScroll:true});};
   x.addEventListener('click',()=>shut(true));
   archive.addEventListener('keydown',e=>{if(archive.open&&e.key==='Escape'){e.preventDefault();shut(true);}});
   document.addEventListener('pointerdown',e=>{if(archive.open&&!archive.contains(e.target))shut();});
   box.addEventListener('click',e=>{if(e.target.closest('a'))shut();});
 }
 document.addEventListener('pointerdown',e=>{if(active&&!active.panel.contains(e.target)&&!active.trigger.contains(e.target))active.close(false);},{capture:true});
 document.addEventListener('focusin',e=>{if(active&&!active.panel.contains(e.target)&&!active.trigger.contains(e.target))active.close(false);});
 window.addEventListener('resize',()=>active?.position(),{passive:true});
 window.addEventListener('scroll',e=>{if(active&&!active.panel.contains(e.target))active.position();},{passive:true,capture:true});
 window.visualViewport?.addEventListener('resize',()=>active?.position(),{passive:true});
 window.addEventListener('pageshow',()=>document.querySelectorAll('select').forEach(el=>controls.get(el)?.sync()));
 const observer=new MutationObserver(records=>{
   const pending=new Set();
   function add(node){if(node.nodeType!==1)return;if(node.matches('select'))pending.add(node);node.querySelectorAll('select').forEach(v=>pending.add(v));}
   for(const r of records){
     if(r.target.nodeType===1){
       const own=r.target.closest('select');if(own)pending.add(own);
       if(r.type==='attributes'&&r.target.matches('fieldset'))r.target.querySelectorAll('select').forEach(v=>pending.add(v));
     }
     if(r.type==='childList') for(const node of [...r.addedNodes,...r.removedNodes])add(node);
   }
   for(const el of pending){const state=controls.get(el);if(state)state.sync();else if(el.isConnected)mount(el);}
 });
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','selected','hidden','style','aria-label','data-dropdown-title']});
}
