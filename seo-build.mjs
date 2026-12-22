import {readFile,writeFile,mkdir,access,unlink,readdir,copyFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {editorialMeta,enrich} from './editorial-seo.mjs';
import translations from './locales/routes.json' with {type:'json'};
const origin='https://tectonique-des-ames.com';
const metadata={
 '/':["La Tectonique des Âmes | Essai autobiographique & voyage – Ahmed Marie","Récit de voyage à pied, carnets de route et essai autobiographique d'Ahmed Marie. Explorez le livre, les cartes interactives et les films."],
 '/le-livre/':["Le Livre : La Tectonique des Âmes | Récit & essai – Ahmed Marie","Découvrez la genèse et les extraits de La Tectonique des Âmes : une traversée humaine entre marche au long cours, mémoire et écriture."],
 '/carte/':["Carte interactive du voyage & des rencontres | Les Treize Chemins","Parcourez les étapes, les notes de terrain et les voix croisées sur la route à travers notre carte narrative interactive."],
 '/films/':["Films documentaires, écriture & atelier | La Tectonique des Âmes","Regards sur le processus de réécriture, portraits d'atelier et récits filmés autour du livre et du travail du bois."],
 '/l-odeur-du-bois/':["L'Odeur du Bois | Bijoux en bois faits main – Santal & olivier","Bagues et bijoux artisanaux sculptés à la main en bois de santal rose, olivier et laiton. Des créations uniques pour financer l'écriture et la route."]
};
const clean=p=>p.replace(/\/(?:index\.html)?$/,'/').replace(/\.html$/,'/').replace(/^\/(jeu|le-projet)$/,'/$1/');
const standalone=['jeu-bosnie','parcours-editeurs','conditions-de-vente','mentions-legales','confidentialite','retractation','contact','le-depart-a-deux'];
const rows=[...translations,...standalone.map(name=>({fr:'/'+name+'.html',alts:{}}))];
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
 if(!paths.has(u.pathname)&&!u.pathname.endsWith('/index.html'))return raw;
 if(['original','fr'].includes(u.searchParams.get('lang')))u.searchParams.delete('lang');
 return (raw.startsWith(origin)?origin:'')+(paths.get(u.pathname)||clean(u.pathname))+u.search+u.hash;
}
export async function publishSeo(dir){
 const rules=new Set(['/index.html / 301!','/en/index.html /en/ 301!','/es/index.html /es/ 301!']);
 const sitemap=join(dir,'sitemap.xml');
 let xml=await readFile(sitemap,'utf8');
 for(const row of rows){
  const editions={fr:row.fr,...row.alts,'x-default':row.fr};
  const tags=Object.entries(editions).map(([lang,p])=>'<link rel="alternate" hreflang="'+lang+'" href="'+origin+clean(p)+'">').join('\n');
  for(const old of [row.fr,...Object.values(row.alts)]){
   if(old.startsWith('/boutique/'))continue; // live Netlify functions
   const url=clean(old);
   const target=join(dir,url,'index.html');
   const file=old.endsWith('/')?target:join(dir,old.endsWith('.html')?old:old+'.html');
   const src=await access(file).then(()=>file,()=>target);
   let html=await readFile(src,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e});
   if(!html||/<meta\b[^>]*http-equiv=["']?refresh/i.test(html))continue;
   html=html.replace(/(<a\b[^>]*?\shref=)(["'])(.*?)\2/gi,(m,k,q,v)=>k+q+link(v,old)+q);
   if(src!==target){
    // Retain original resolution of relative media, scripts, CSS and module imports.
    if(url==='/contact/')html=html.replace(/(\s(?:src|href|action)=["'])(?![a-z]+:|[/#?])/gi,'$1/');
    else if(!/<base\b/i.test(html))html=html.replace(/<head\b[^>]*>/i,m=>m+'<base href="'+dirname(old).replace(/\/?$/,'/')+'">');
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
   if(url==='/')html=html.replace(/(<h1 id="home-title">[\s\S]*?)<\/h1>/,'$1<span style="display:block;font:normal 1rem/1.45 Georgia,serif;letter-spacing:normal;margin-top:.7rem">Récit de voyage et expérience interactive</span></h1>');
   await mkdir(dirname(target),{recursive:true});
   await writeFile(target,enrich(html,url));
   // Netlify otherwise resolves /name/ to the stale sibling name.html.
   if(src!==target)await unlink(src);
   if(old.endsWith('.html')||src!==target)rules.add((old.endsWith('.html')?old:old+'.html')+' '+url+' 301!');
   if(row.index&&!xml.includes('<loc>'+origin+old+'</loc>')&&!xml.includes('<loc>'+origin+url+'</loc>'))xml=xml.replace('</urlset>','  <url><loc>'+origin+url+'</loc></url>\n</urlset>');
  }
 }
 await writeFile(sitemap,xml.replace('</urlset>','  <url><loc>'+origin+'/l-odeur-du-bois/bague-santal-rose-laiton/</loc></url>\n</urlset>').replace(/<loc>(.*?)<\/loc>/g,(_,v)=>'<loc>'+link(v,'/')+'</loc>'));
 await copyFile(new URL('./liens-atelier.css',import.meta.url),join(dir,'liens-atelier.css'));
 for(const path of await readdir(dir,{recursive:true})){
  if(!path.endsWith('.html')||/^(admin|membres\/|google|editeurs)/.test(path))continue;
  const file=join(dir,path), html=await readFile(file,'utf8');
  if(!/<body\b/i.test(html)||/http-equiv=["']?refresh/i.test(html))continue;
  const next=html.replace(/<\/head>/i,'<link rel="stylesheet" href="/liens-atelier.css?v=1"></head>')
   .replaceAll('translations-choice.js?v=rail2','translations-choice.js?v=fr3')
   .replace(/(<a\b[^>]*?\shref=)(["'])(.*?)\2/gi,(m,k,q,v)=>k+q+link(v,'/'+path)+q);
  await writeFile(file,next);
 }
 const redirects=join(dir,'_redirects');
 const previous=await readFile(redirects,'utf8').catch(()=>'');
 await writeFile(redirects,[...new Set([...rules,'/l-odeur-du-bois/:slug /l-odeur-du-bois/index.html 200',...previous.split('\n')])].join('\n'));
}
