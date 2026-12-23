import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { injectSharedNavigation } from './site-nav-build.mjs';
import { injectLegal } from './legal-build.mjs';
import { withReturnNavigation } from './site-return-build.mjs';
import { withLouiseGuide } from './louise-guide-build.mjs';
import {withContentMeasure} from './engagement-build.mjs';
import {decorate} from './locales/translations-build.mjs';
import {frPath as confiancePath} from './confiance-render.mjs';
import {paths as marchePaths} from './marche-content.mjs';
import {hubPaths} from './blog-hub.mjs';
import {preparePage} from './public-page-seo.mjs';

function articleTemplate(){
 const page='blog/billets/article.html';
 const shell=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203b33"><title>Le carnet</title><link rel="icon" href="/favicon-tectonique.png"><link rel="stylesheet" href="/blog-content.css?v=carnet20261210-compact"><link rel="stylesheet" href="/assets/navigation-editoriale.css">
 <style>
 body{margin:0;background:#f6f2e9;color:#24362d}
 .public-billet{box-sizing:border-box;max-width:880px;margin:0 auto;padding:clamp(24px,6vw,65px) clamp(18px,4vw,36px)}
 .billet-header{max-width:690px;margin:0 auto;text-align:center}
 .public-billet h1{font:400 clamp(34px,6vw,60px)/1.08 Georgia,serif;margin:.28em 0;overflow-wrap:anywhere;letter-spacing:-.02em}
 .billet-kicker,.billet-date{font:500 13px/1.5 system-ui;color:#625841}
 .billet-kicker{display:flex;align-items:center;justify-content:center;gap:.65rem;letter-spacing:.11em;text-transform:uppercase;margin:2.1rem 0 .4rem}
 .billet-kicker:before,.billet-kicker:after{content:'';width:1.55rem;height:1px;background:#a08755}
 .billet-date{margin:.75rem 0 1.65rem}
 .public-billet .blog-banner{margin:1.6rem 0 2.4rem}
 .public-billet .blog-banner img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border:1px solid #ccb48a;border-radius:4px;box-sizing:border-box}
 .public-billet figcaption{text-align:center;color:#625841;font:500 .84rem/1.5 system-ui;margin:.6rem 0}
 .public-billet .blog-body,.billet-links,.billet-autres{max-width:680px;margin-right:auto;margin-left:auto}
 .public-billet .blog-body{font:clamp(17px,2.1vw,20px)/1.75 Georgia,serif;overflow-wrap:anywhere}
 .public-billet .blog-body>p:first-child{font-size:1.12em;color:#334f3e}
 .public-billet a{color:#254638;text-underline-offset:.2em}
 .public-billet a:focus-visible{outline:2px solid #9a6d2d;outline-offset:3px}
 .billet-autres{margin-top:2rem}
 .billet-autres h2{margin-bottom:0;font:normal 30px Georgia,serif}
 .billet-autres nav a{text-decoration:none;overflow-wrap:anywhere}
 .billet-back{display:inline-flex;align-items:center;min-height:44px;font:650 15px/1.35 system-ui}
 .billet-links{margin-top:2rem}
 .billet-links a{overflow-wrap:anywhere}
 </style></head>
 <body><nav class="site-nav"></nav><!-- billet-public --></body></html>`;
 const shared=injectSharedNavigation(shell,page).replace('href="site-nav.css','href="/site-nav.css').replace('src="site-nav.js','src="/site-nav.js');
 return withContentMeasure(withReturnNavigation(withLouiseGuide(injectLegal(shared,page),page),page),page);
}

export async function publishPublicEditorial(root,output) {
  const site = join(root,'.netlify');
  await mkdir(join(site,'functions'),{recursive:true});
  const templates = {blog:await readFile(join(output,'ahmed-marie.html'),'utf8'),
    dialogues:await readFile(join(output,'dialogues.html'),'utf8'),feature:await readFile(join(output,'blog/ou-demarre-le-voyage/index.html'),'utf8'),article:articleTemplate()};
  templates.staticBillets={'/blog/billets/au-milieu-du-gue/':await readFile(join(output,'blog/billets/au-milieu-du-gue/index.html'),'utf8'),[confiancePath]:await readFile(join(output,confiancePath.slice(1)+'index.html'),'utf8'),[marchePaths.fr.article]:await readFile(join(output,marchePaths.fr.article.slice(1)+'index.html'),'utf8')};
  templates.languageRows=JSON.parse(await readFile(join(root,'locales','routes.json'),'utf8'))
    .filter(({fr})=>fr==='/ahmed-marie.html'||fr==='/dialogues.html'||fr.startsWith('/blog/'));
  for(const [path,page] of Object.entries(templates.staticBillets)){
    const row=templates.languageRows.find(r=>r.fr===path);
    if(row)templates.staticBillets[path]=decorate(page,row,'fr');
  }
  const hubRow=templates.languageRows.find(r=>r.fr===hubPaths.fr);
  templates.blogHub={};
  for(const [lang,path] of Object.entries(hubPaths)){const page=await readFile(join(output,path.slice(1)+'index.html'),'utf8');templates.blogHub[lang]=preparePage(decorate(page,hubRow,lang),hubRow,path,path,false);}
  // Bundled by Netlify; the export is a template only. No editorial API call at build.
  await writeFile(join(site,'public-editorial-templates.mjs'),'export default '+JSON.stringify(templates)+';\n');
  await writeFile(join(site,'functions','public-editorial.mjs'),`import {liveEditorial} from '../../public-page-seo.mjs';
import {editorialHandler} from '../../public-editorial.mjs';
import templates from '../public-editorial-templates.mjs';
import {readPublishedCard} from '../../blog-share-api.mjs';
export const config={path:['/ahmed-marie','/ahmed-marie.html','/dialogues','/dialogues.html','/blog','/en/blog','/es/blog','/api/blog/dernier-billet','/api/journal/numeros','/journal/archives','/journal/numeros/:number','/blog/billets/:id','/blog/ou-demarre-le-voyage','/sitemap-billets.xml'],preferStatic:false};
export default liveEditorial(editorialHandler(templates,fetch,readPublishedCard));
`);
  await writeFile(join(site,'functions','blog-share.mjs'),`export {default} from '../../blog-share-api.mjs';
export const config={path:['/api/admin/blog/partage','/api/blog/carte']};
`);
  const robots=join(output,'robots.txt'), current=await readFile(robots,'utf8');
  if(!current.includes('/sitemap-billets.xml'))await writeFile(robots,current.trimEnd()+'\nSitemap: https://tectonique-des-ames.com/sitemap-billets.xml\n');
}
