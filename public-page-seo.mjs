import {searchMetadata} from './search-entities.mjs';
import {editorialMeta,enrich} from './editorial-seo.mjs';
import translations from './locales/routes.json' with {type:'json'};
const origin='https://tectonique-des-ames.com';
const metadata={
 '/':["La Tectonique des Âmes | Essai autobiographique & voyage – Ahmed Marie","Récit de voyage à pied, carnets de route et essai autobiographique d'Ahmed Marie. Explorez le livre, les cartes interactives et les films."],
 '/le-livre/':["Le Livre : La Tectonique des Âmes | Récit & essai – Ahmed Marie","Découvrez la genèse et les extraits de La Tectonique des Âmes : une traversée humaine entre marche au long cours, mémoire et écriture."],
 '/carte/':["Carte interactive du voyage & des rencontres | Les Treize Chemins","Suivez le voyage d’Ahmed Marie sur la carte de La Tectonique des âmes. Explorez 63 lieux et découvrez les portraits et les récits de 400 personnages."],
 '/films/':["Films documentaires, écriture & atelier | La Tectonique des Âmes","Regards sur le processus de réécriture, portraits d'atelier et récits filmés autour du livre et du travail du bois."],
 '/l-odeur-du-bois/':["L'Odeur du Bois | Bijoux en bois faits main – Santal & olivier","Bagues et bijoux artisanaux sculptés à la main en bois de santal rose, olivier et laiton. Des créations uniques pour financer l'écriture et la route."]
};
const clean=p=>p.replace(/\/(?:index\.html)?$/,'/').replace(/\.html$/,'/').replace(/^\/(jeu|le-projet)$/,'/$1/');
const standalone=['jeu-bosnie','parcours-editeurs','conditions-de-vente','mentions-legales','confidentialite','retractation','contact','le-depart-a-deux'];
export const rows=[...translations,...standalone.map(name=>({fr:'/'+name+'.html',alts:{}}))];
const paths=new Map([['/jeu.html','/jeu/'],['/le-projet.html','/le-projet/'],['/index.html','/']]);
for(const row of rows)for(const p of [row.fr,...Object.values(row.alts)]){
 paths.set(p,clean(p));
 if(p.endsWith('.html'))paths.set(p.slice(0,-5),clean(p));
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;');
function link(raw,old){
 if(!raw||/^(?:#|\/\/|[a-z]+:)/i.test(raw)&&!raw.startsWith(origin+'/'))return raw;
 let u;
 try{u=new URL(raw,origin+old)}catch{return raw}
 if(!u.search&&u.hash==='#blog'&&/^\/(?:en\/|es\/)?ahmed-marie(?:\.html)?\/?$/.test(u.pathname)){const locale=u.pathname.match(/^\/(en|es)\//)?.[1];return (raw.startsWith(origin)?origin:'')+(locale?'/'+locale:'')+'/blog/?vue=billets';}
 if(!paths.has(u.pathname)&&!u.pathname.endsWith('/index.html'))return raw;
 if(['original','fr'].includes(u.searchParams.get('lang')))u.searchParams.delete('lang');
 return (raw.startsWith(origin)?origin:'')+(paths.get(u.pathname)||clean(u.pathname))+u.search+u.hash;
}

export function preparePage(html,row,old,url,moved){
  const editions={fr:row.fr,...row.alts,'x-default':row.fr};
  const tags=Object.entries(editions).map(([lang,p])=>'<link rel="alternate" hreflang="'+lang+'" href="'+origin+clean(p)+'">').join('\n');
   html=html.replace(/(<a\b[^>]*?\shref=)(["'])(.*?)\2/gi,(m,k,q,v)=>k+q+link(v,old)+q);
   if(moved){
    // Retain original resolution of relative media, scripts, CSS and module imports.
    if(url==='/contact/')html=html.replace(/(\s(?:src|href|action)=["'])(?![a-z]+:|[/#?])/gi,'$1/');
    else if(!/<base\b/i.test(html))html=html.replace(/<head\b[^>]*>/i,m=>m+'<base href="'+old.slice(0,old.lastIndexOf('/')+1)+'">');
    html=html.replace(/(<a\b[^>]*?\shref=["'])([#?])/gi,'$1'+url+'$2');
   }
   html=html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i,head=>{
    head=head.replace(/<link\b(?=[^>]*(?:\bhreflang=|\brel=["']canonical["']))[^>]*>|<meta\b[^>]*property=["']og:url["'][^>]*>/gi,'');
    const meta=metadata[url]||editorialMeta(url);
    if(meta){
     const [t,d]=meta.map(escape);
     head=head.replace(/<title\b[^>]*>[\s\S]*?<\/title>|<meta\b[^>]*(?:name|property)=["'](?:description|(?:og|twitter):(?:title|description))["'][^>]*>/gi,'');
     head=head.replace('</head>','<title>'+t+'</title><meta name="description" content="'+d+'"><meta property="og:title" content="'+t+'"><meta property="og:description" content="'+d+'"><meta name="twitter:title" content="'+t+'"><meta name="twitter:description" content="'+d+'"></head>');
    }
    return head.replace('</head>','<link rel="canonical" href="'+origin+url+'"><meta property="og:url" content="'+origin+url+'">\n'+tags+'\n</head>');
   });
   if(url==='/')html=html.replace(/(<h1 id="home-title">[\s\S]*?)<\/h1>/,'$1<span data-nosnippet style="display:block;font:normal 1rem/1.45 Georgia,serif;letter-spacing:normal;margin-top:.7rem">Récit de voyage et expérience interactive</span></h1>');

 // Exclude repeated navigation and promotional headings from search excerpts.
 if(/^\/(?:en\/|es\/)?(?:carte\/)?$/.test(url)){
  html=html.replace(/<div class="site-nav-inner">/g,'<div class="site-nav-inner" data-nosnippet>')
   .replace(/<section class="home-first-encounter" /g,'<section class="home-first-encounter" data-nosnippet ')
   .replace(/<span class="salon-invitation-copy">/g,'<span class="salon-invitation-copy" data-nosnippet>');
 }
 return enrich(html,url).replace(/site-nav\.css\?v=[^"']+/g,'site-nav.css?v=20261223-compact').replace(/(<a\b[^>]*?\shref=)(["'])(.*?)\2/gi,(m,k,q,v)=>k+q+link(v,url)+q);
}
export function liveEditorial(handler){
 return async request=>{
  const u=new URL(request.url);
  if(/^\/(?:en\/|es\/)?blog\/?$/.test(u.pathname))return handler(request);
  if(['/ahmed-marie.html','/dialogues.html'].includes(u.pathname)){
   u.pathname=clean(u.pathname);
   return Response.redirect(u,301);
  }
  const response=await handler(request);
  if(request.method!=='GET'||response.status!==200||!response.headers.get('content-type')?.includes('text/html'))return response;
  let html=await response.text();
  const address=html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1];
  const path=address?.startsWith(origin+'/')?address.slice(origin.length).split('?')[0]:u.pathname;
  const row=rows.find(r=>clean(r.fr)===clean(path)||r.fr===path+'/');
  const old=row?.fr||path;
  const url=clean(old);
  const moved=/^\/(ahmed-marie|dialogues)(\.html)?\/?$/.test(u.pathname);
  html=preparePage(html,row||{fr:old,alts:{}},old,url,moved);
  html=html.replace('</head>','<link rel="stylesheet" href="/liens-atelier.css?v=4"></head>');
  if(url.startsWith('/blog/billets/'))html=searchMetadata(html,url.slice(1)+'index.html');
  return new Response(html,{headers:response.headers});
 };
}
export {link,clean,origin};
