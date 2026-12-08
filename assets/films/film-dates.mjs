export const FILM_DATE_UNCONFIRMED='Date de publication non renseignée';
const parisZone='Europe/Paris';
const parisClock=new Intl.DateTimeFormat('sv-SE',{timeZone:parisZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dayText=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'});
const parisText=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:parisZone});
export function filmDay(input){
 const day=typeof input==='string'?input.slice(0,10):'';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return '';
 const d=new Date(day+'T12:00:00Z');
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===day?day:'';
}
export const filmDayLabel=input=>{const day=filmDay(input);return day?dayText.format(new Date(day+'T12:00:00Z')):'';};
export const parisScheduleLabel=input=>{const t=Date.parse(input);return Number.isFinite(t)?parisText.format(t):'';};
export function parisScheduleInput(input){
 const t=Date.parse(input);if(!Number.isFinite(t))return '';
 const p=Object.fromEntries(parisClock.formatToParts(t).map(part=>[part.type,part.value]));
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
}
export function fromParisScheduleInput(input){
 if(typeof input!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input))return {error:'Choisis une date et une heure de mise en ligne.'};
 const utcGuess=Date.parse(input+':00Z');
 if(!Number.isFinite(utcGuess))return {error:'Date ou heure invalide.'};
 const matches=[60,120].map(offset=>new Date(utcGuess-offset*60000).toISOString()).filter(iso=>parisScheduleInput(iso)===input);
 if(matches.length!==1)return {error:'Cette heure est inexistante ou se présente deux fois à Paris lors du changement d’heure. Choisis une autre heure.'};
 return {publishAt:matches[0]};
}
export function canonicalPublishAt(input){
 if(typeof input!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(input))return '';
 const t=Date.parse(input);
 return Number.isFinite(t)&&new Date(t).toISOString()===input?input:'';
}
