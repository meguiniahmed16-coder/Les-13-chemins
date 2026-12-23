import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const returnAssets='<link rel="stylesheet" href="/site-return.css?v=navigation-integree2"><script type="module" src="/site-return.js?v=navigation-integree2"></script>';
const menuAssets='<link rel="stylesheet" href="/site-custom-menus.css?v=1"><script type="module" src="/site-custom-menus.js?v=1"></script>';
const dropdownAssets='<link rel="stylesheet" href="/site-dropdown.css?v=nuage1"><script type="module" src="/site-dropdown.js?v=nuage1"></script>';


export function withReturnNavigation(html,name=''){
  if(/(?:^|\/)google[a-f0-9]+\.html$/i.test(name)||/http-equiv\s*=\s*["']?refresh\b/i.test(html))return html;
  let extra=(html.includes('/site-dropdown.js')?'':dropdownAssets)+(html.includes('/site-custom-menus.js')?'':menuAssets);
  if(html.includes('/site-return.js'))html=html.replace(/(\/site-return\.(?:css|js))(?:\?[^"']*)?(?=["'])/g,'$1?v=navigation-integree2');
  else extra=returnAssets+extra;
  if(!extra)return html;
  if(/<\/head>/i.test(html))return html.replace(/<\/head>/i,extra+'</head>');
  // Some standalone games use HTML’s optional head tags.
  return html.replace(/<html\b[^>]*>/i,tag=>tag+extra);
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
