import {copyFile, mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const assets=['loading.css','loading.js'];
const publicDirectories=['blog','videos','films','jeux'];
const marker='data-tda-media-loading';
const stylesheet='<link rel="stylesheet" href="/assets/media/loading.css?v=1" '+marker+'>';
const script='<script defer src="/assets/media/loading.js?v=1" '+marker+'></script>';
const rootPages=/^(?:index|jeu|lecture|extrait-[a-z0-9-]+|extraits-a-emporter|jeu-[a-z0-9-]+|arcade-[a-z0-9-]+|prison-3d-prototype|ahmed-marie|presentation|dialogues|le-livre|auteur|l-odeur-du-bois|atelier-fabrication)\.html$/;

export function mediaLoadingPage(file,html){
  const publicMediaPage=rootPages.test(file)||/^(?:blog|videos|films|jeux)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.html$/.test(file);
  if(!publicMediaPage||html.includes(marker)||!/<\/head\s*>/i.test(html)||!/<\/body\s*>/i.test(html))return html;
  // Some pages insert the native element after navigation (films, game excerpts and cinématiques).
  const hasMedia=/<(?:audio|video)\b|\bcreateElement\s*\(\s*['"](?:audio|video)['"]|assets\/lectures\/lecture\.js/i.test(html);
  if(!hasMedia&&!/^(?:(?:videos|films)\/|jeux\/|jeu(?:-bosnie)?\.html$)/.test(file))return html;
  return html.replace(/<\/head\s*>/i,stylesheet+'$&').replace(/<\/body\s*>/i,script+'$&');
}

export async function publishMediaLoading(root,output){
  await mkdir(join(output,'assets/media'),{recursive:true});
  for(const name of assets)await copyFile(join(root,'assets/media',name),join(output,'assets/media',name));
  const top=(await readdir(output,{withFileTypes:true})).filter(entry=>entry.isFile()&&rootPages.test(entry.name)).map(entry=>entry.name);
  async function walk(prefix){
    const files=[];
    const entries=await readdir(join(output,prefix),{withFileTypes:true}).catch(error=>{if(error.code==='ENOENT')return [];throw error;});
    for(const entry of entries){
      const path=prefix+'/'+entry.name;
      if(entry.isDirectory())files.push(...await walk(path));
      else if(entry.isFile()&&path.endsWith('.html'))files.push(path);
    }
    return files;
  }
  const paths=[...top,...(await Promise.all(publicDirectories.map(walk))).flat()];
  for(const path of paths){
    const file=join(output,path);
    const html=await readFile(file,'utf8');
    const changed=mediaLoadingPage(path,html);
    if(changed!==html)await writeFile(file,changed);
  }
}
