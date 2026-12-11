import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {build} from 'esbuild';
import {gameFor,standalones,pathOf} from './engagement-catalog.mjs';

export function withContentMeasure(html,file){
 if(html.includes('/site-engagement.js')||/<meta\b[^>]*http-equiv\s*=\s*['"]refresh/i.test(html))return html;
 const path=pathOf('/'+file);
 if(!['/','/ahmed-marie','/salon-3d','/salon-invite','/jeu','/carte','/lecture'].includes(path)&&!Object.hasOwn(standalones,path)&&!gameFor(path)&&
    !/^\/(?:blog\/(?:billets\/article|ou-demarre-le-voyage)|(?:films|videos)(?:\/[a-z\d-]+)?)$/.test(path))return html;
 return html.replace(/<\/head\s*>/i,'<script defer src="/site-engagement.js?v=20261211-contenus"></script>$&');
}
export async function publishEngagement(root,output){
 await build({entryPoints:[join(root,'site-engagement.mjs')],outfile:join(output,'site-engagement.js'),bundle:true,minify:true,format:'iife',platform:'browser',target:['es2022']});
 async function walk(dir,base=''){
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const file=base+entry.name,p=join(dir,entry.name);
   if(entry.isDirectory()){
    if(!base&&['blog','salon-3d','films','videos','sarajevo-v31'].includes(entry.name))await walk(p,file+'/');
    else if(base&&/^(?:blog|films|videos)\//.test(base))await walk(p,file+'/');
   }else if(entry.isFile()&&entry.name.endsWith('.html')){
    const html=await readFile(p,'utf8'),after=withContentMeasure(html,file);
    if(html!==after)await writeFile(p,after);
   }
  }
 }
 await walk(output);
}
