import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { injectSharedNavigation } from './site-nav-build.mjs';
import { injectLegal } from './legal-build.mjs';
import { withLouiseGuide } from './louise-guide-build.mjs';

function articleTemplate(){
 const page='blog/billets/article.html';
 const shell=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203b33"><title>Le carnet</title><link rel="icon" href="/favicon-tectonique.png"><link rel="stylesheet" href="/blog-content.css?v=billets1">
 <style>body{margin:0;background:#f6f2e9;color:#24362d}.public-billet{box-sizing:border-box;max-width:790px;margin:0 auto;padding:clamp(24px,6vw,65px) clamp(18px,4vw,36px)}.public-billet h1{font:400 clamp(34px,6vw,56px)/1.08 Georgia,serif;margin:.18em 0;overflow-wrap:anywhere}.billet-kicker,.billet-date{font:500 13px/1.5 system-ui;color:#625841}.billet-kicker{margin:2rem 0 .4rem}.billet-date{margin:.65rem 0 1.65rem}.public-billet .blog-body{font:clamp(17px,2.1vw,20px)/1.75 Georgia,serif;overflow-wrap:anywhere}.public-billet a{color:#254638;text-underline-offset:.2em}.public-billet a:focus-visible{outline:2px solid #9a6d2d;outline-offset:3px}.billet-back,.billet-links a{display:inline-flex;align-items:center;min-height:44px;font:650 15px/1.35 system-ui}.billet-links{display:flex;flex-wrap:wrap;gap:.45rem 1rem;margin-top:2rem;padding-top:1rem;border-top:1px solid #ccb48a}</style></head>
 <body><nav class="site-nav"></nav><!-- billet-public --></body></html>`;
 const shared=injectSharedNavigation(shell,page).replace('href="site-nav.css','href="/site-nav.css').replace('src="site-nav.js','src="/site-nav.js');
 return withLouiseGuide(injectLegal(shared,page),page);
}

export async function publishPublicEditorial(root,output) {
  const site = join(root,'.netlify');
  await mkdir(join(site,'functions'),{recursive:true});
  const templates = {blog:await readFile(join(output,'ahmed-marie.html'),'utf8'),
    dialogues:await readFile(join(output,'dialogues.html'),'utf8'),article:articleTemplate()};
  // Bundled by Netlify; the export is a template only. No editorial API call at build.
  await writeFile(join(site,'public-editorial-templates.mjs'),'export default '+JSON.stringify(templates)+';\n');
  await writeFile(join(site,'functions','public-editorial.mjs'),`import {editorialHandler} from '../../public-editorial.mjs';
import templates from '../public-editorial-templates.mjs';
export const config={path:['/ahmed-marie','/ahmed-marie.html','/dialogues','/dialogues.html','/blog/billets/:id','/sitemap-billets.xml'],preferStatic:false};
export default editorialHandler(templates);
`);
  const robots=join(output,'robots.txt'), current=await readFile(robots,'utf8');
  if(!current.includes('/sitemap-billets.xml'))await writeFile(robots,current.trimEnd()+'\nSitemap: https://tectonique-des-ames.com/sitemap-billets.xml\n');
}
