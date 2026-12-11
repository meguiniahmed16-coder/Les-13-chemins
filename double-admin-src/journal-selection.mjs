export const WEEKLY_WINDOW=7*24*60*60*1000;
export const MAX_EDITORIAL_ITEMS=240;
export function isWeeklyPublication(value,now){
 const publication=Date.parse(value);
 return Number.isFinite(publication)&&publication<=now&&publication>=now-WEEKLY_WINDOW;
}
export function journalSelection(candidates,manual=null,excluded=[]){
 const omit=new Set(excluded);
 const weekly=candidates.filter(entry=>entry.kind==='Billet'&&entry.weekly===true&&!omit.has(entry.id));
 if(manual!==null){
  const selection=manual.slice(), chosen=new Set(selection);
  const added=weekly.filter(entry=>!chosen.has(entry.id)).map(entry=>entry.id);
  if(!added.length)return selection;
  // Respect manual order and put the missing weekly billets beside the chosen ones.
  const posts=new Set(candidates.filter(entry=>entry.kind==='Billet').map(entry=>entry.id));
  const last=selection.reduce((at,id,i)=>posts.has(id)?i:at,-1);
  selection.splice(last+1,0,...added);
  return selection;
 }
 const picks=[...weekly,...['Film','Création'].flatMap(kind=>candidates.find(e=>e.kind===kind)||[])];
 const photo=candidates.find(e=>e.kind==='Image'&&!picks.some(p=>p.image===e.image));
 return [...picks,...(photo?[photo]:[])].map(e=>e.id);
}
export function journalPresentation(entries){
 let posts=0;
 return entries.map(entry=>({entry,brief:entry.kind==='Billet'&&posts++>=2}));
}
