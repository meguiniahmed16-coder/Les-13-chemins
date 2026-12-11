const escape=value=>String(value??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'})[c]);
const plain=value=>escape(value).replace(/\r?\n/g,'<br>');
const permitted=new Set(['https://tectonique-des-ames.com','https://ahmed-marie-double.meguiniahmed16.workers.dev']);
function url(value){
 try{const target=new URL(value);return permitted.has(target.origin)&&!target.username&&!target.password?escape(target.href):'';}catch{return '';}
}
const links={'Billet':'Lire le billet','Film':'Voir le film','Création':'Voir la pièce','Image':'Retrouver cette image'};
export function editionHtml(subject,intro,entries){
 const body=entries.map(e=>{
   const image=url(e.image),link=url(e.link);
   return '<tr><td style="padding:21px 24px;border-top:1px solid #d5c6a9"><p style="font:600 12px Arial;color:#75582a;margin:0 0 10px">'+escape(e.kind)+'</p>'
    +(image?'<img src="'+image+'" alt="'+escape(e.alt||e.title)+'" width="552" style="display:block;width:100%;max-width:552px;height:auto">':'')
    +'<h2 style="margin:12px 0 8px;font:normal 25px Georgia;color:#203b33">'+escape(e.title)+'</h2>'
    +(e.text?'<p style="margin:0 0 12px;font:16px/1.5 Arial;color:#243b31">'+plain(e.text)+'</p>':'')
    +(link?'<a href="'+link+'" style="color:#203b33;font:600 16px Arial">'+escape(links[e.kind]||'Découvrir')+' →</a>':'')+'</td></tr>';
 }).join('');
 return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(subject)+'</title></head>'
  +'<body style="margin:0;background:#eee9dd"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:12px 6px">'
  +'<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fcf7e9;color:#203b33;text-align:left">'
  +'<tr><td style="padding:24px"><p style="font:600 13px Arial;color:#75582a">✦ La Tectonique des âmes</p><h1 style="font:normal 34px Georgia;margin:12px 0">'+escape(subject)+'</h1>'
  +(intro?'<p style="font:17px/1.6 Georgia;margin:0">'+plain(intro)+'</p>':'')+'</td></tr>'+body
  +'<tr><td style="padding:24px;border-top:1px solid #d5c6a9;font:13px/1.5 Arial"><p>Ahmed Marie · <a href="https://tectonique-des-ames.com/journal/" style="color:#203b33">Le Journal des chemins</a></p><p>{{SenderInfo}}</p><p><a href="{{UnsubscribeURL}}">Se désabonner</a> · <a href="{{RewardsURL}}">EmailOctopus</a></p></td></tr>'
  +'</table></td></tr></table></body></html>';
}
