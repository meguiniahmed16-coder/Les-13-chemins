import {createHash} from 'node:crypto';
import {readFile,readdir,mkdir,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

export async function buildAccueilDuo(root,output){
 const source=join(root,'assets-source','duo-accueil'),dest=join(output,'assets','duo-accueil');
 await mkdir(dest,{recursive:true});
 const hashes={
  ahmed:'7af3f0a861f43db6e3576aa4c97e29752865d3c892d78f99ab407e87a02c3bf7',
  rose:'82c9a2f233d886e154b0a38f23f994c8c34447abfe98e26203ff7d9836822ef3'
 };
 for(const [name,hash] of Object.entries(hashes)){
  const dir=join(source,name),parts=(await readdir(dir)).filter(p=>/^\d{3}\.gzpart$/.test(p)).sort();
  const packed=Buffer.concat(await Promise.all(parts.map(p=>readFile(join(dir,p)))));
  if(createHash('sha256').update(gunzipSync(packed)).digest('hex')!==hash)throw Error('Modèle de cinématique incomplet : '+name);
  await writeFile(join(dest,name+'-'+hash.slice(0,8)+'.bin'),packed);
 }
 await cp(join(source,'voix'),join(dest,'voix'),{recursive:true});
}
