const page=document.querySelector('meta[name=editorial-placement-page]')?.content;
const main=document.querySelector('main');
const authored=new Map();
const mounted=new Map(),projected=new Set();
const slotPattern=/^[a-z][a-z0-9-]{0,40}$/;
const articlePattern=/^\/blog\/(?:billets\/[a-zA-Z0-9_-]{1,100}|ou-demarre-le-voyage)\/$/;
if(page&&main)for(const slot of document.querySelectorAll('[data-editorial-slot]')){
 const key=slot.dataset.editorialSlot;
 if(slotPattern.test(key)&&!authored.has(key))authored.set(key,slot);
}
function mountPoint(key){
 if(authored.has(key))return authored.get(key);
 if(mounted.has(key))return mounted.get(key);
 if(key!=='intro'&&key!=='fin')return null;
 const node=document.createElement('section');
 if(key==='intro'){
  let first=main.querySelector('h1')||main.querySelector(':scope > header');
  while(first?.parentElement&&first.parentElement!==main)first=first.parentElement;
  if(first?.parentElement===main)first.after(node);else main.prepend(node);
 }else{
  const footer=main.querySelector(':scope > footer');
  if(footer)footer.before(node);else main.append(node);
 }
 mounted.set(key,node);return node;
}
function draw(slot){
 if(!slot||typeof slot.slot!=='string'||!slotPattern.test(slot.slot)||!Array.isArray(slot.cards))return;
 const cards=slot.cards.filter(p=>p&&typeof p.title==='string'&&typeof p.href==='string'&&articlePattern.test(p.href)).slice(0,8);
 if(!cards.length&&!authored.has(slot.slot)&&!mounted.has(slot.slot))return;
 const node=mountPoint(slot.slot);if(!node)return;
 node.replaceChildren();node.hidden=!cards.length;projected.add(node);
 if(!cards.length)return;
 const wrap=document.createElement('div');wrap.className='placed-billets';
 const header=document.createElement('p');header.className='placed-billets-kicker';header.textContent='À lire dans le Carnet';
 const list=document.createElement('ul');list.setAttribute('role','list');
 for(const card of cards){
  const item=document.createElement('li'),link=document.createElement('a'),strong=document.createElement('strong');
  link.href=card.href;strong.textContent=card.title;
  const arrow=document.createElement('span');arrow.className='placed-billets-arrow';arrow.textContent='→';arrow.setAttribute('aria-hidden','true');
  link.append(strong,arrow);
  if(typeof card.excerpt==='string'&&card.excerpt.trim()){const summary=document.createElement('small');summary.textContent=card.excerpt;link.append(summary);}
  item.append(link);list.append(item);
 }
 wrap.append(header,list);node.append(wrap);
}
async function refresh(){
 if(!page||!main)return;
 try{
  const response=await fetch('/api/billets-en-vitrine?page='+encodeURIComponent(page),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(7000)});
  if(!response.ok)return;
  const data=await response.json();if(Array.isArray(data.slots))data.slots.forEach(draw);
 }catch{/* Leave the original editorial links in place if unavailable. */}
}
void refresh();
addEventListener('pageshow',event=>{if(event.persisted){for(const node of projected){node.replaceChildren();node.hidden=true;}void refresh();}});
