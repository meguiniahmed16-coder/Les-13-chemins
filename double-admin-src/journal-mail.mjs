import {journalPresentation} from './journal-selection.mjs';
const escape=value=>String(value??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'})[c]);
const plain=value=>escape(value).replace(/\r?\n/g,'<br>');
const permitted=new Set(['https://tectonique-des-ames.com','https://ahmed-marie-double.meguiniahmed16.workers.dev']);
function url(value){
 try{const target=new URL(value);return permitted.has(target.origin)&&!target.username&&!target.password?escape(target.href):'';}catch{return '';}
}
export const journalLinks={
 'Billet':{label:'Lire le billet',symbol:'▤'},
 'Film':{label:'Voir le film',symbol:'▷'},
 'Création':{label:'Voir la pièce',symbol:'◇'},
 'Image':{label:'Retrouver cette image',symbol:'▧'},
};
function editorialRow(href,{label,symbol}){
 // Table and inline styling survive email clients that strip layout CSS and SVG.
 const edge='border-top:1px solid #d5c6a9;border-bottom:1px solid #d5c6a9';
 return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:13px"><tr>'
  +'<td width="24" style="'+edge+';color:#75582a;font:18px Arial" aria-hidden="true">'+escape(symbol)+'</td>'
  +'<td style="'+edge+'"><a href="'+href+'" style="display:block;padding:12px 0;color:#294539;font:600 16px/1.35 Arial;text-decoration:none">'+escape(label)+'</a></td>'
  +'<td width="20" align="right" style="'+edge+';color:#42634f;font:18px Arial" aria-hidden="true">→</td></tr></table>';
}
export function editionHtml(subject,intro,entries){
 const body=journalPresentation(entries).map(({entry:e,brief})=>{
   const image=url(e.image),link=url(e.link);
   if(brief)return link?'<tr><td style="padding:0 24px 9px">'+editorialRow(link,{label:e.title,symbol:journalLinks.Billet.symbol})+'</td></tr>':'';
   return '<tr><td style="padding:21px 24px;border-top:1px solid #d5c6a9"><p style="font:600 12px Arial;color:#75582a;margin:0 0 10px">'+escape(e.kind)+'</p>'
    +(image?'<img src="'+image+'" alt="'+escape(e.alt||e.title)+'" width="552" style="display:block;width:100%;max-width:552px;height:auto">':'')
    +'<h2 style="margin:12px 0 8px;font:normal 25px Georgia;color:#203b33">'+escape(e.title)+'</h2>'
    +(e.text?'<p style="margin:0 0 12px;font:16px/1.5 Arial;color:#243b31">'+plain(e.text)+'</p>':'')
    +(link?editorialRow(link,journalLinks[e.kind]||{label:'Découvrir',symbol:'◇'}):'')+'</td></tr>';
 }).join('');
 return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(subject)+'</title></head>'
  +'<body style="margin:0;background:#eee9dd"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:12px 6px">'
  +'<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fcf7e9;color:#203b33;text-align:left">'
  +'<tr><td style="padding:24px"><p style="font:600 13px Arial;color:#75582a">✦ La Tectonique des âmes</p><h1 style="font:normal 34px Georgia;margin:12px 0">'+escape(subject)+'</h1>'
  +(intro?'<p style="font:17px/1.6 Georgia;margin:0">'+plain(intro)+'</p>':'')+'</td></tr>'+body
  +'<tr><td style="padding:24px;border-top:1px solid #d5c6a9;font:13px/1.5 Arial"><p>Ahmed Marie · <a href="https://tectonique-des-ames.com/journal/" style="color:#203b33">Le Journal des chemins</a></p><p>{{SenderInfo}}</p><p><a href="{{UnsubscribeURL}}">Se désabonner</a> · <a href="{{RewardsURL}}">EmailOctopus</a></p></td></tr>'
  +'</table></td></tr></table></body></html>';
}
