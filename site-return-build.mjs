import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const returnAssets='<link rel="stylesheet" href="/site-return.css?v=bas"><script type="module" src="/site-return.js?v=bas"></script>';

export function withReturnNavigation(html,name=''){
  if(/(?:^|\/)google[a-f0-9]+\.html$/i.test(name)||/http-equiv\s*=\s*["']?refresh\b/i.test(html)||html.includes('/site-return.js'))return html;
  if(/<\/head>/i.test(html))return html.replace(/<\/head>/i,returnAssets+'</head>');
  // Some standalone games use HTML’s optional head tags.
  return html.replace(/<html\b[^>]*>/i,tag=>tag+returnAssets);
}

export async function publishReturnNavigation(output){
  async function visit(root){
    for(const entry of await readdir(root,{withFileTypes:true})){
      const path=join(root,entry.name);
      if(entry.isDirectory())await visit(path);
      else if(entry.isFile()&&entry.name.endsWith('.html')){
        const before=await readFile(path,'utf8'),after=withReturnNavigation(before,entry.name);
        if(before!==after)await writeFile(path,after);
      }
    }
  }
  await visit(output);
}
