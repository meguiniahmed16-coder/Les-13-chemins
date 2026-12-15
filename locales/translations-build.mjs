import {readFile, writeFile, copyFile, mkdir} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {gunzipSync} from 'node:zlib';
const origin='https://tectonique-des-ames.com';
const languages=['fr','en','es'];
const labels={fr:'Français',en:'English',es:'Español'};
const barLabel={fr:'Langue',en:'Language',es:'Idioma'};
const fileFor=route=>route==='/'?'index.html':route.endsWith('/')?route.slice(1)+'index.html':route.slice(1);
const abs=route=>origin+route;
const guide=(lang)=>({
  fr:['Guide du site multilingue','Les pages se lisent désormais en français, en anglais et en espagnol. Pour le moment, les jeux, Louise et les achats dans la boutique restent en français. Leur adaptation est prévue pour plus tard.','Jouer en français','La boutique en français','Louise est accessible depuis l’accueil français. Les vidéos et les lectures gardent leurs voix d’origine.'],
  en:['Guide to the multilingual site','You can now read the site in French, English or Spanish. For now, the games, Louise and the shop checkout are in French. Their translations are planned for later.','Play in French','Shop in French','Louise is available on the French homepage. Videos and readings keep their original voices.'],
  es:['Guía del sitio multilingüe','Ya puedes leer el sitio en francés, inglés o español. Por ahora, los juegos, Louise y las compras de la tienda siguen en francés. Está previsto adaptarlos más adelante.','Jugar en francés','Tienda en francés','Louise está disponible en la página de inicio en francés. Los vídeos y las lecturas conservan sus voces originales.']
}[lang]);
export function decorate(html,row,lang){
 const routes={fr:row.fr,...row.alts};
 // Chrome must not overwrite an edition the reader picked on this site.
 if(lang!=='fr'){
   html=html.replace(/<html\b([^>]*)>/i,(tag,attrs)=>'<html'+attrs.replace(/\s+translate\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,'')+' translate="no">');
   html=html.replace(/<\/head>/i,'<meta name="google" content="notranslate">\n</head>');
 }
 // Add query only to the FR option to make an explicit French choice work
 // even on the first visit with an English or Spanish browser.
 const bar='<span class="tda-language-rail notranslate" translate="no" role="group" aria-label="'+barLabel[lang]+'">'+languages.map(l=>'<a href="'+routes[l]+(l==='fr'?'?lang=fr':'')+'" lang="'+l+'" hreflang="'+l+'" data-language="'+l+'" aria-label="'+labels[l]+'"'+(l===lang?' aria-current="page"':'')+'>'+l.toUpperCase()+'</a>').join('')+'</span>';
 html=html.replace(/<link\b(?=[^>]*\brel=["']alternate["'])(?=[^>]*\bhreflang=)[^>]*>/gi,'');
 const alt=languages.concat('x-default').map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+abs(routes[l]||routes.fr)+'">').join('\n');
 html=html.replace(/<\/head>/i,alt+'\n<link rel="stylesheet" href="/translations.css"><script async src="/translations-choice.js"></script>\n</head>');
 const brand=/<a\b(?=[^>]*\bclass=["'][^"']*\bsite-brand\b)[^>]*>[\s\S]*?<\/a>/i;
 if(brand.test(html))html=html.replace(brand,m=>'<div class="tda-language-brand">'+m+bar+'</div>');
 else html=html.replace(/<body\b[^>]*>/i,m=>m+'<div class="tda-language-top">'+bar+'</div>');
 if(row.fr==='/'){
  const [title,intro,play,shop,end]=guide(lang);
  const short={fr:'Jeux, Louise et achats en français',en:'Games, Louise and checkout in French',es:'Juegos, Louise y compras en francés'}[lang];
  const louise={fr:'Retrouver Louise',en:'Find Louise on the French site',es:'Encontrar a Louise en el sitio en francés'}[lang];
  const g='<details class="tda-edition-guide"><summary>'+title+' <small>· '+short+'</small></summary><p>'+intro+'</p><ul><li><a href="/jeu">'+play+'</a></li><li><a href="/l-odeur-du-bois.html">'+shop+'</a></li><li><a href="/?lang=original">'+louise+'</a></li></ul><p>'+end+'</p></details>';
  html=html.replace(/<main\b[^>]*>/i,m=>m+g);
 }
 return html;
}
export async function publishTranslations(root,output){
 const source=join(root,'locales');
 const rows=JSON.parse(await readFile(join(source,'routes.json'),'utf8'));
 const files={};
 for(const l of ['en','es']){
   files[l]=JSON.parse(gunzipSync(await readFile(join(source,l+'.json.gz'))).toString('utf8'));
 }
 for(const row of rows){
   for(const l of ['en','es']){
     const f=fileFor(row.alts[l]);
     if(!Object.hasOwn(files[l],f))throw new Error('Missing translation: '+f);
     const target=join(output,f);
     await mkdir(dirname(target),{recursive:true});
     await writeFile(target,decorate(files[l][f],row,l));
   }
   const candidates=[fileFor(row.fr),row.source+'.html',row.source+'/index.html'].filter(s=>!s.startsWith('/')&& !s.startsWith('.'));
   for(const f of new Set(candidates)){
    const target=join(output,f);
    const html=await readFile(target,'utf8').catch(err=>{if(err.code==='ENOENT'||err.code==='EISDIR'||err.code==='ENOTDIR') return '';throw err;});
    if(html)await writeFile(target,decorate(html,row,'fr'));
   }
 }
 for(const f of ['translations.css','translations-choice.js','translations-nav.js'])await copyFile(join(source,f),join(output,f));
 const sitemap=join(output,'sitemap.xml');
 let xml=await readFile(sitemap,'utf8');
 const lines=rows.filter(row=>row.index).flatMap(row=>[row.alts.en,row.alts.es]).map(route=>'  <url><loc>'+abs(route)+'</loc></url>');
 xml=xml.replace('</urlset>',lines.join('\n')+'\n</urlset>');
 await writeFile(sitemap,xml);
}
