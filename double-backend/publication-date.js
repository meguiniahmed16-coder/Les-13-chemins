const PARIS='Europe/Paris';
const DISPLAY_PATTERN=/^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP_PATTERN=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const wallFormat=new Intl.DateTimeFormat('sv-SE',{
  timeZone:PARIS,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',
});
const dateLabel=new Intl.DateTimeFormat('fr-FR',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'});
const timeLabel=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:PARIS});

export function normalizeDisplayDate(value){
  if(typeof value!=='string'||!DISPLAY_PATTERN.test(value)||value<'1900-01-01'||value>'2199-12-31')return '';
  const d=new Date(value+'T12:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value?value:'';
}

export function normalizePublicationTime(value){
  if(typeof value!=='string'||!TIMESTAMP_PATTERN.test(value)||!normalizeDisplayDate(value.slice(0,10)))return '';
  const d=new Date(value);
  if(!Number.isFinite(d.getTime()))return '';
  const iso=d.toISOString();
  return iso.slice(0,19)===value.slice(0,19)?iso:'';
}

export function parisLocalDateTime(value){
  const d=new Date(value??NaN);
  if(!Number.isFinite(d.getTime()))return '';
  const p=Object.fromEntries(wallFormat.formatToParts(d).map(x=>[x.type,x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function parisDateTimeToUTC(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)||!normalizeDisplayDate(value.slice(0,10)))
    throw new Error('Choisis la date et l’heure de publication.');
  const wall=Date.parse(value+':00Z');
  const matches=[60,120].map(delta=>new Date(wall-delta*60000)).filter(d=>parisLocalDateTime(d)===value);
  if(!matches.length)throw new Error('Cette heure n’existe pas à Paris lors du passage à l’heure d’été. Choisis un autre horaire.');
  if(matches.length>1)throw new Error('Cette heure existe deux fois à Paris lors du passage à l’heure d’hiver. Choisis un autre horaire.');
  return matches[0].toISOString();
}

export function visibleDateLabel(visibleDate,publishedAt){
  const day=normalizeDisplayDate(visibleDate)||parisLocalDateTime(publishedAt).slice(0,10);
  return day?{day,label:dateLabel.format(new Date(day+'T12:00:00Z'))}:null;
}

export function parisPublicationLabel(value){
  const d=new Date(value??NaN);
  return Number.isFinite(d.getTime())?timeLabel.format(d):'Date indisponible';
}

export function publicationState(post,now=Date.now()){
  if(post?.status!=='published')return 'draft';
  return Date.parse(post.published_at||post.created_at)>now?'scheduled':'published';
}
