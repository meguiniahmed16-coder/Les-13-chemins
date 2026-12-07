import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const tags='<link rel="stylesheet" href="/assets/noel/noel.css?v=site4"><script defer src="/assets/noel/noel-site.js?v=site4"></script>';
export function injectChristmas(html,filename){
 if(!filename.endsWith('.html')||
    /^(?:admin(?:-[^.]+)?|editeurs|membre-atelier|google[a-f0-9]+|conditions-\d{4}-\d{2}-\d{2})\.html$/i.test(filename)||
    /^(?:editeurs|admin)\//i.test(filename)||
    (/^membres\//i.test(filename)&&filename!=='membres/v27/salon.html')||
    /<meta\b[^>]*http-equiv\s*=\s*['"]refresh/i.test(html)||
    html.includes('/assets/noel/noel-site.js'))return html;
 return /<\/head>/i.test(html)?html.replace(/<\/head>/i,tags+'</head>'):html.replace(/<body\b[^>]*>/i,tags+'$&');
}
export async function publishChristmas(directory, prefix=''){
 for(const entry of await readdir(directory,{withFileTypes:true})){
  const path=join(directory,entry.name), relative=(prefix?prefix+'/':'')+entry.name;
  if(entry.isDirectory())await publishChristmas(path,relative);
  else if(entry.isFile()&&entry.name.endsWith('.html')){
   const html=await readFile(path,'utf8'), seasonal=injectChristmas(html,relative);
   if(html!==seasonal)await writeFile(path,seasonal);
  }
 }
}
