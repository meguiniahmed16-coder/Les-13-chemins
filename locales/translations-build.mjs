import {marchePage,addMarcheCategory,localMarcheFilmCard} from '../marche-render.mjs';
import {localizedGuePage,localGueCatalogueCard,localGueBlogLinks} from './gue.mjs';
import {article as confianceArticle,addGuideCard,nextFromPrior,blogLink,harmonizePrior} from '../confiance-render.mjs';
import {oldBlogEntry} from '../blog-hub-build.mjs';
import {augmentDoubleFilmLinks} from './episode-film.mjs';
import {localizedDoubleFilmPage,localizedEpisodeFilmCard} from '../films-build.mjs';
import {injectSharedNavigation} from '../site-nav-build.mjs';
import {readFile, writeFile, copyFile, mkdir, readdir} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {withAlternateLinks} from './alternate-links.mjs';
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
const styles='<link rel="stylesheet" href="/translations.css?v=rail2">';
const choice='<script async src="/translations-choice.js?v=fr3"></script>';
const brand=/<a\b(?=[^>]*\bclass=["'][^"']*\bsite-brand\b)[^>]*>[\s\S]*?<\/a>/i;
function wrapRail(html,bar,standalone=''){
 if(brand.test(html))return html.replace(brand,m=>'<div class="tda-language-brand">'+m+bar+'</div>');
 return html.replace(/<body\b[^>]*>/i,m=>m+'<div class="tda-language-top'+standalone+'">'+bar+'</div>');
}
function rail(routes,lang,fallback=false){
 return '<span class="tda-language-rail notranslate" translate="no" role="group" aria-label="'+
   (fallback?'Langue du site · page disponible uniquement en français':barLabel[lang])+'">'+languages.map(l=>{
   if(fallback && l==='fr')return '<span aria-current="page" aria-label="Français">'+l.toUpperCase()+'</span>';
   const hint=fallback?' · Ouvrir cette édition du site (cette page reste en français)':'';
   return '<a href="'+routes[l]+'" lang="'+l+'" hreflang="'+l+'" data-language="'+l+'" aria-label="'+labels[l]+hint+'"'+
     (fallback?' title="'+labels[l]+hint+'"':'')+(l===lang?' aria-current="page"':'')+'>'+l.toUpperCase()+'</a>';
 }).join('')+'</span>';
}
export function decorateFrenchOnly(html,filename){
 // Redirect and verification documents are not rendered pages. Leave them byte-for-byte unchanged.
 if(!/<body\b[^>]*>/i.test(html)||!/<\/head>/i.test(html)||
   /<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b/i.test(html)||
   /class=["'][^"']*\btda-language-rail\b/i.test(html))return html;
 const section=/^(?:(?:jeux?|games?|chemins?|passages?)\/|(?:jeu|arcade)-)/i.test(filename)?'jeu'
   :/^(?:boutique|atelier)\//i.test(filename)?'l-odeur-du-bois.html'
   :/^blog\//i.test(filename)?'ahmed-marie.html#blog'
   :/^films\//i.test(filename)?'films/':'';
 const routes={en:'/en/'+section,es:'/es/'+section};
 const floating=/^(?:membres\/|jeu-|arcade-)/i.test(filename)?' tda-language-fallback':'';
 return wrapRail(html.replace(/<\/head>/i,styles+choice+'\n</head>'),rail(routes,'fr',true),floating);
}
async function decorateRemaining(dir,relative=''){
 for(const entry of await readdir(dir,{withFileTypes:true})){
   const path=join(dir,entry.name), filename=relative+entry.name;
   if(entry.isDirectory()){
     if(!relative&&['en','es','.well-known'].includes(entry.name))continue;
     await decorateRemaining(path,filename+'/');
   }else if(entry.isFile()&&/\.html?$/i.test(entry.name)){
     const html=await readFile(path,'utf8');
     const next=decorateFrenchOnly(html,filename);
     if(next!==html)await writeFile(path,next);
   }
 }
}
export function decorate(html,row,lang){
 const routes={fr:row.fr,...row.alts};
 // Chrome must not overwrite an edition the reader picked on this site.
 if(lang!=='fr'){
   html=html.replace(/<html\b([^>]*)>/i,(tag,attrs)=>'<html'+attrs.replace(/\s+translate\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,'')+' translate="no">');
   html=html.replace(/<\/head>/i,'<meta name="google" content="notranslate">\n</head>');
 }
 // Add query only to the FR option to make an explicit French choice work
 // even on the first visit with an English or Spanish browser.
 const bar=rail(routes,lang);
 html=withAlternateLinks(html,row).replace(/<\/head>/i,styles+choice+'\n</head>');
 html=wrapRail(html,bar);
 if(row.fr==='/'){
  const [title,intro,play,shop,end]=guide(lang);
  const short={fr:'Jeux, Louise et achats en français',en:'Games, Louise and checkout in French',es:'Juegos, Louise y compras en francés'}[lang];
  const louise={fr:'Retrouver Louise',en:'Find Louise on the French site',es:'Encontrar a Louise en el sitio en francés'}[lang];
  const g='<details class="tda-edition-guide"><summary>'+title+' <small>· '+short+'</small></summary><p>'+intro+'</p><ul><li><a href="/jeu">'+play+'</a></li><li><a href="/l-odeur-du-bois.html">'+shop+'</a></li><li><a href="/">'+louise+'</a></li></ul><p>'+end+'</p></details>';
  html=html.replace(/<main\b[^>]*>/i,m=>m+g);
 }
 return html;
}
export function decorateShopPage(html,path,rows){
 const row=rows.find(candidate=>candidate.fr===path);
 return protectMachineTranslation(row?decorate(html,row,'fr'):decorateFrenchOnly(html,path.slice(1)+'/index.html'),path);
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
     const localDouble=row.fr.match(/^\/films\/(ahmed-numerique|un-double-numerique)\/$/);
     const snapshot=files[l][f];
     if(!snapshot&&!localDouble&&!row.gue&&!row.confiance&&!row.blogHub&&!row.marche)throw new Error('Missing translation: '+f);
     const target=join(output,f);
     await mkdir(dirname(target),{recursive:true});
     let html;
     if(row.blogHub){html=await readFile(target,'utf8');}else if(row.confiance){
       const section=files[l][l+'/ahmed-marie.html'];
       const nav=section.match(/<nav\b[^>]*class="[^"]*\bsite-nav\b[^"]*"[^>]*>[\s\S]*?<\/nav>/)?.[0];
       if(!nav)throw Error('Missing localized Carnet navigation: '+l);
       html=confianceArticle(l).replace('<nav class="site-nav"></nav>',()=>nav).replace('</head>','<link rel="stylesheet" href="/site-nav.css?v=20261212-menu-compact"><script type="module" src="/site-nav.js?v=20261212-menu-compact"></script></head>');
     }else if(row.marche){
       const section=row.marche==='film'?l+'/films/index.html':l+'/ahmed-marie.html';
       const nav=files[l][section].match(/<nav\b[^>]*class="[^"]*\bsite-nav\b[^"]*"[^>]*>[\s\S]*?<\/nav>/)?.[0];
       if(!nav)throw Error('Missing writing navigation: '+l);
       html=marchePage(row.marche,l,nav);
     }else if(row.gue){
       const section=row.gue==='film'?l+'/films/index.html':l+'/ahmed-marie.html';
       const nav=files[l][section].match(/<nav\b[^>]*class="[^"]*\bsite-nav\b[^"]*"[^>]*>[\s\S]*?<\/nav>/)?.[0];
       if(!nav)throw Error('Missing writing notebook navigation: '+l);
       html=localizedGuePage(row.gue,l,nav);
     }else if(localDouble){
       const nav=files[l][l+'/films/index.html'].match(/<nav\b[^>]*class="[^"]*\bsite-nav\b[^"]*"[^>]*>[\s\S]*?<\/nav>/)?.[0];
       if(!nav)throw new Error('Film locale navigation unavailable: '+l);
       html=injectSharedNavigation(localizedDoubleFilmPage(localDouble[1],l),f).replace('<body>','<body>'+nav);
     }else html=augmentDoubleFilmLinks(snapshot,row.fr,l,localizedEpisodeFilmCard);
     if(row.fr==='/films/')html=html.replace(/<div\b[^>]*\bdata-film-grid(?:="")?[^>]*>/,m=>m+localMarcheFilmCard(l)+localGueCatalogueCard(l));
     if(row.fr==='/ahmed-marie.html')html=html.replace(/<h1 id="blog-heading">[\s\S]*?<\/h1>/,m=>m+oldBlogEntry(l)+localGueBlogLinks(l)+blogLink(l));
     if(row.fr==='/blog/carnet-d-ecriture/')html=addMarcheCategory(html,l);
     if(row.fr==='/blog/preparer-chemin-de-compostelle/')html=addGuideCard(html,l);
     if(row.fr==='/blog/billets/lenteur-chemin-de-compostelle/')html=harmonizePrior(nextFromPrior(html,l),l);
     await writeFile(target,decorate(html.replace(/journal-inscription\.js\?v=1/g,'journal-inscription.js?v=2'),row,l));
   }
   const candidates=[fileFor(row.fr),row.source,row.source+'.html',row.source+'/index.html'].filter(s=>!s.startsWith('/')&& !s.startsWith('.'));
   for(const f of new Set(candidates)){
    const target=join(output,f);
    const html=await readFile(target,'utf8').catch(err=>{if(err.code==='ENOENT'||err.code==='EISDIR'||err.code==='ENOTDIR') return '';throw err;});
    if(html && /<body\b/i.test(html) && !/<meta\b[^>]*http-equiv\s*=\s*['"]?refresh\b/i.test(html)) await writeFile(target,decorate(['/dialogues.html','/presentation.html','/auteur.html'].includes(row.fr)?augmentDoubleFilmLinks(html,row.fr,'fr'):html,row,'fr'));
   }
 }
 await decorateRemaining(output);
 for(const f of ['translations.css','translations-choice.js','translations-nav.js'])await copyFile(join(source,f),join(output,f));
 const sitemap=join(output,'sitemap.xml');
 let xml=await readFile(sitemap,'utf8');
 const lines=rows.filter(row=>row.index).flatMap(row=>[row.alts.en,row.alts.es]).map(route=>'  <url><loc>'+abs(route)+'</loc></url>');
 xml=xml.replace('</urlset>',lines.join('\n')+'\n</urlset>');
 await writeFile(sitemap,xml);
}



// Let the site's authored FR/EN/ES editions take precedence over Chrome's
// automatic machine translation. Preserve the existing language navigation,
// canonical/hreflang and all non-HTML resources.
export function protectMachineTranslation(html,filename=''){
 if(!/<html\b[^>]*>/i.test(html)||!/<head\b[^>]*>/i.test(html)||!/<body\b[^>]*>/i.test(html)||/<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b/i.test(html)||/(^|\/)google[a-f0-9]+\.html$/i.test(filename))return html;
 const edition=String(filename).replace(/^\/+/, '').match(/^(en|es)\//)?.[1];
 const value=part=>part[1]??part[2]??part[3]??'';
 const classAttr=/\s+class\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
 const langAttr=/\s+lang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
 html=html.replace(/<html\b([^>]*)>/i,(_,attrs)=>{
  attrs=attrs.replace(/\s+translate(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?(?=\s|$)/gi,'');
  if(edition)attrs=attrs.replace(langAttr,'')+' lang="'+edition+'"';
  else if(!langAttr.test(attrs))attrs+=' lang="fr"';
  const cls=attrs.match(classAttr);
  if(cls){if(!value(cls).split(/\s+/).includes('notranslate'))attrs=attrs.replace(classAttr,(_,a,b,c)=>' class="'+value([null,a,b,c]).replace(/"/g,'&quot;')+' notranslate"');}
  else attrs+=' class="notranslate"';
  return '<html'+attrs+' translate="no">';
 });
 const hasDirective=[...html.matchAll(/<meta\b[^>]*>/gi)].some(([meta])=>/\sname\s*=\s*(?:"google"|'google'|google(?=\s|\/?>))/i.test(meta)&&/\scontent\s*=\s*(?:"notranslate"|'notranslate'|notranslate(?=\s|\/?>))/i.test(meta));
 if(!hasDirective)html=html.replace(/<head\b[^>]*>/i,tag=>tag+'<meta name="google" content="notranslate">');
 return html;
}
export async function publishNoMachineTranslation(dir,relative=''){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const path=join(dir,entry.name),filename=relative+entry.name;
  if(entry.isDirectory())await publishNoMachineTranslation(path,filename+'/');
  else if(entry.isFile()&&/\.html?$/i.test(entry.name)){
   const html=await readFile(path,'utf8'),next=protectMachineTranslation(html,filename);
   if(next!==html)await writeFile(path,next);
  }
 }
}
