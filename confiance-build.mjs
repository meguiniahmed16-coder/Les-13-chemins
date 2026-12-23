import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {injectSharedNavigation} from './site-nav-build.mjs';
import {injectLegal} from './legal-build.mjs';
import {injectAnalytics} from './site-analytics-build.mjs';
import {data,visual,article,addGuideCard,blogLink} from './confiance-render.mjs';
export const articlePath=data.fr.url;
export async function publishConfiance(root,output){
 const filename=articlePath.slice(1)+'index.html';
 const path=join(output,filename);await mkdir(dirname(path),{recursive:true});
 await writeFile(path,injectLegal(injectSharedNavigation(injectAnalytics(article('fr'),filename),filename),filename));
 for(const a of [visual.cover,...Object.values(visual.share)]){
  const file=join(output,a.path.slice(1));await mkdir(dirname(file),{recursive:true});await copyFile(join(root,a.path.slice(1)),file);
 }
 const guidePath=join(output,'blog/preparer-chemin-de-compostelle/index.html');
 await writeFile(guidePath,addGuideCard(await readFile(guidePath,'utf8'),'fr'));
 const blogPath=join(output,'ahmed-marie.html');
 const blog=await readFile(blogPath,'utf8'), marker='<div id="postPager">';
 if(!blog.includes(marker))throw Error('Missing Carnet insertion point');
 await writeFile(blogPath,blog.replace(marker,()=>blogLink('fr')+marker));
 // The final locale and SEO build inserts canonical URLs in the main sitemap.
}
