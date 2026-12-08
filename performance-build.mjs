import {cp, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const origin='https://tectonique-des-ames.com';
const sheets=new Set(['accueil.css','accueil-creations.css','accueil-guide.css','legal.css','site-nav.css','site-return.css','assets/navigation-editoriale.css','assets/poche/accueil.css','assets/noel/noel.css']);
const leadingPages=new Map([['index.html',[]],['jeu.html',['vignettes.css','chemins-en-cours.css']],['carte.html',[]],['lecture.html',[]],['l-odeur-du-bois.html',['atelier.css']],['blog/ou-demarre-le-voyage/index.html',['blog-content.css']],['videos/index.html',['assets/films/films.css']]]);
const googleImports=/@import\s+url\(['"]?(https:\/\/fonts\.googleapis\.com\/css2\?[^)'"]+)['"]?\)\s*;/g;
const fontFiles=new Map([['Cormorant Garamond','cormorant-garamond'],['DM Sans','dm-sans']]);
export function localFonts(source,css){
  return source.replace(googleImports,(original,value)=>{
    const families=new URL(value.replaceAll('&amp;','&')).searchParams.getAll('family');
    if(!families.length||families.some(f=>!css.has(f.split(':')[0])||/ital/.test(f)))return original;
    return [...new Set(families.map(f=>f.split(':')[0]))].map(f=>css.get(f)).join('\n');
  });
}
function resolveAsset(path,base){return new URL(path,new URL(base,origin)).pathname.slice(1);}
function rootUrls(css,name){
  return css.replace(/url\(\s*(['"]?)([^"')]+)\1\s*\)/g,(entry,quote,value)=>{
    if(/^([a-z][a-z\d+.-]*:|\/|#)/i.test(value))return entry;
    const url=new URL(value,new URL('/'+name,origin));
    return 'url("'+url.pathname+url.search+url.hash+'")';
  });
}
const icon=path=>'<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
const voyageReturns='<nav id="tda-return" class="tda-return" aria-label="Revenir dans le site"><a class="tda-return-link" href="/">'+icon('M10 5 3 12l7 7M3 12h17')+'<span>Page précédente</span></a><a class="tda-return-link" href="/">'+icon('M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v3')+'<span>Retour : Accueil</span></a></nav>';
const voyageNoel='<aside class="noel-mini" data-noel-prebuilt aria-label="Noël sur les chemins"><span class="noel-mini-houx" aria-hidden="true"></span><p class="noel-message"><span class="noel-etoile" aria-hidden="true">✦</span><strong>Joyeux Noël !</strong> Que la joie de la naissance de Jésus vous accompagne.</p><button class="noel-neige-bouton" data-neige-bouton type="button">'+icon('M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7')+'<span>Arrêter la neige</span></button></aside>';
export function prepareVoyage(html){
  const preload=['dm-sans','cormorant-garamond'].map(f=>'<link rel="preload" href="/assets/perf/fonts/'+f+'-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>').join('');
  const early='<script>(()=>{const r=document.documentElement,t=Date.now();if(window.self!==window.top)r.classList.add("voyage-embed");else if(t>=Date.UTC(2026,11,6,0)&&t<Date.UTC(2027,0,6,23))r.classList.add("noel-avant-peinture");})();</script>';
  const styles='<style>.voyage-embed #tda-return,.voyage-embed [data-noel-prebuilt]{display:none!important}@media(min-width:761px){#boardTargets{min-height:580px}}</style>';
  return html.replace(/<meta charset=["']utf-8["']>/i,tag=>tag+preload+early+styles)
    .replace(/<nav\b[^>]*class=["'][^"']*\bsite-nav\b[^"']*["'][^>]*>[\s\S]*?<\/nav>/i,tag=>tag+voyageReturns+voyageNoel)
    .replace('noel-site.js?v=site4','noel-site.js?v=site5');
}
export async function publishPerformance(root,out){
  await cp(join(root,'assets/perf'),join(out,'assets/perf'),{recursive:true});
  const fontCSS=new Map(await Promise.all([...fontFiles].map(async([name,file])=>[name,await readFile(join(root,'assets/perf/fonts',file+'.css'),'utf8')])));
  const cssFiles=['accueil.css','atelier.css','assets/films/films.css'];
  for(const name of cssFiles){
    const file=join(out,name);
    await writeFile(file,localFonts(await readFile(file,'utf8'),fontCSS));
  }
  for(const name of ['jeu.html','carte.html','presentation.html']){
    const file=join(out,name);
    await writeFile(file,localFonts(await readFile(file,'utf8'),fontCSS));
  }
  // Inline only the small, known styles needed by these public first screens.
  // Keep the exact cascade order and rewrite relative asset URLs before inlining.
  for(const [page,extra] of leadingPages){
  const path=join(out,page);
  let html=await readFile(path,'utf8');
  const links=[...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi)];
  for(const [tag,href] of links){
    if(/^(?:https?:|\/\/)/i.test(href)||/\b(?:media|integrity|disabled)\b/i.test(tag))continue;
    const name=resolveAsset(href,'/'+page);
    if(!sheets.has(name)&&!extra.includes(name))continue;
    const css=await readFile(join(out,name),'utf8');
    if(/@import\b/i.test(css)||/<\/style/i.test(css))continue;
    html=html.replace(tag,()=>'<style data-critical="'+name+'">'+rootUrls(css,name)+'</style>');
  }
  await writeFile(path,page==='jeu.html'?prepareVoyage(html):html);
  }
}
