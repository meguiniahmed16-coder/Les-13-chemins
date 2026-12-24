import {searchMetadata} from './search-entities.mjs';
import {readFile,writeFile,mkdir,access,unlink,readdir,copyFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {preparePage,rows,link,clean,origin} from './public-page-seo.mjs';
// Only describe this credited cover, including nested copies in the JSON-LD.
function coverRights(html){
 return html.replace(/(<script\b[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/gi,(all,start,json,end)=>{
  if(!json.includes('/assets/blog/ecrire-en-marchant/'))return all;
  const data=JSON.parse(json,(_,v)=>{
   if(v?.['@type']==='ImageObject' && v.creditText==='Ahmed Marie' &&
      v.contentUrl===origin+'/assets/blog/ecrire-en-marchant/partage-es.jpg'){
    v.copyrightNotice??='© Ahmed Marie';
    v.license??=origin+'/mentions-legales/#ecrire-en-marchant';
    v.acquireLicensePage??=origin+'/contact/';
   }
   return v;
  });
  return start+JSON.stringify(data).replaceAll('<','\\u003c')+end;
 });
}
export async function publishSeo(dir){
 await mkdir(join(dir,'assets'),{recursive:true});
 await copyFile(new URL('./assets/ahmed-marie-manuscrit.webp',import.meta.url),join(dir,'assets/ahmed-marie-manuscrit.webp'));
 for(const file of ['oiseau.js','oiseau.css','assets/accueil/dernier-billet.css','assets/accueil/dernier-billet.js']){await mkdir(dirname(join(dir,file)),{recursive:true});await copyFile(new URL('./'+file,import.meta.url),join(dir,file));}
 const rules=new Set(['/index.html / 301!','/en/index.html /en/ 301!','/es/index.html /es/ 301!']);
 for(const path of ['blog/podcast/un-double-numerique','es/extrait-chemin-de-compostelle','es/l-odeur-du-bois','en/presentation','en/atelier-fabrication','es/auteur','en/carte','es/ahmed-marie','es/extrait-sarajevo','jeu','le-projet','en/dialogues','en/lecture','en/auteur','es/lecture','es/carte','en/le-livre']){
  rules.add('/'+path+'/index.html /'+path+'/ 301!');
 }
 const sitemap=join(dir,'sitemap.xml');
 let xml=await readFile(sitemap,'utf8');
 for(const row of rows){
  for(const old of [row.fr,...Object.values(row.alts)]){
   if(old.startsWith('/boutique/'))continue; // live Netlify functions
   const url=clean(old);
   const target=join(dir,url,'index.html');
   const file=old.endsWith('/')?target:join(dir,old.endsWith('.html')?old:old+'.html');
   const src=await access(file).then(()=>file,()=>target);
   let html=await readFile(src,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e});
   if(!html||/<meta\b[^>]*http-equiv=["']?refresh/i.test(html))continue;
   await mkdir(dirname(target),{recursive:true});
   await writeFile(target,preparePage(html,row,old,url,src!==target));
   // Netlify otherwise resolves /name/ to the stale sibling name.html.
   if(src!==target)await unlink(src);
   if(old.endsWith('.html')||src!==target)rules.add((old.endsWith('.html')?old:old+'.html')+' '+url+' 301!');
   if(row.index&&!xml.includes('<loc>'+origin+old+'</loc>')&&!xml.includes('<loc>'+origin+url+'</loc>'))xml=xml.replace('</urlset>','  <url><loc>'+origin+url+'</loc></url>\n</urlset>');
  }
 }
 await writeFile(sitemap,xml.replace('</urlset>','  <url><loc>'+origin+'/l-odeur-du-bois/pochette-bijoux-cousue-main/</loc></url>\n  <url><loc>'+origin+'/l-odeur-du-bois/bague-santal-rose-laiton/</loc></url>\n</urlset>').replace(/<loc>(.*?)<\/loc>/g,(_,v)=>'<loc>'+link(v,'/')+'</loc>'));
 await copyFile(new URL('./liens-atelier.css',import.meta.url),join(dir,'liens-atelier.css'));
 const feed=await readFile(join(dir,"podcast/rss.xml"),"utf8");
 for(const path of await readdir(dir,{recursive:true})){
  if(!path.endsWith('.html')||/^(admin|membres\/|google|editeurs)/.test(path))continue;
  const file=join(dir,path), html=await readFile(file,'utf8');
  if(!/<body\b/i.test(html)||/http-equiv=["']?refresh/i.test(html))continue;
  const next=searchMetadata(html,path,feed).replace(/<\/head>/i,'<link rel="stylesheet" href="/liens-atelier.css?v=4"></head>')
   .replaceAll('translations-choice.js?v=rail2','translations-choice.js?v=fr3')
   .replace(/site-nav\.css\?v=[^"']+/g,'site-nav.css?v=20261223-compact')
   .replace(/(<a\b[^>]*?\shref=)(["'])(.*?)\2/gi,(m,k,q,v)=>k+q+link(v,'/'+path)+q);
  await writeFile(file,path==='es/blog/billets/ecrire-en-marchant/index.html'?coverRights(next):next);
 }
 const redirects=join(dir,'_redirects');
 const previous=await readFile(redirects,'utf8').catch(()=>'');
 await writeFile(redirects,[...new Set([...rules,'/l-odeur-du-bois/:slug /l-odeur-du-bois/index.html 200',...previous.split('\n')])].join('\n'));
}
