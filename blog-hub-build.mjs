import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {hubPage,hubPaths} from './blog-hub.mjs';
import {injectSharedNavigation} from './site-nav-build.mjs';
import {injectLegal} from './legal-build.mjs';
import {injectAnalytics} from './site-analytics-build.mjs';
export const oldBlogEntry=l=>`<nav class="contact-feature" aria-label="${l==='fr'?'Les billets':l==='en'?'All posts':'Todas las entradas'}"><a href="${hubPaths[l]}?vue=billets"><svg class="contact-feature-mark" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5c3-1 5 0 8 2v12c-3-2-5-3-8-2zm16 0c-3-1-5 0-8 2v12c3-2 5-3 8-2z"/></svg><span>${l==='fr'?'Retrouver tous les billets du blog':l==='en'?'Browse all blog posts':'Ver todas las entradas del blog'}</span><svg class="contact-feature-arrow" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13m-4-4 4 4-4 4"/></svg></a></nav>`;
export async function publishBlogHub(root,output){
 for(const l of ['fr','en','es']){
  const file=hubPaths[l].slice(1)+'index.html',dest=join(output,file);await mkdir(dirname(dest),{recursive:true});let page=hubPage(l);
  if(l==='fr')page=injectLegal(injectSharedNavigation(injectAnalytics(page,file),file),file);
  else{
   const snapshot=JSON.parse(gunzipSync(await readFile(join(root,'locales',l+'.json.gz'))).toString('utf8'))[l+'/ahmed-marie.html'];
   const nav=snapshot.match(/<nav\b[^>]*class="[^"]*\bsite-nav\b[^"]*"[^>]*>[\s\S]*?<\/nav>/)?.[0];if(!nav)throw Error('Missing localized blog navigation '+l);
   page=page.replace('<nav class="site-nav"></nav>',()=>nav).replace('</head>','<link rel="stylesheet" href="/site-nav.css?v=20261223-compact"><script type="module" src="/site-nav.js?v=20261212-menu-compact"></script></head>');
  }
  await writeFile(dest,page);
 }
 for(const name of ['assets/blog/hub.css','assets/blog/hub.js',...['fr','en','es'].map(l=>'assets/blog/partage/carte-blog-ahmed-marie-'+l+'.jpg')]){const dest=join(output,name);await mkdir(dirname(dest),{recursive:true});await copyFile(join(root,name),dest);}
 const old=join(output,'ahmed-marie.html');const html=await readFile(old,'utf8');const heading=/<h1 id="blog-heading">[\s\S]*?<\/h1>/;if(!heading.test(html))throw Error('Old blog heading missing');await writeFile(old,html.replace(heading,m=>m+oldBlogEntry('fr')));
}
