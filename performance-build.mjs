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
  await writeFile(path,html);
  }
}
