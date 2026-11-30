import {createHash} from 'node:crypto';
import {readFile,readdir,mkdir,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

export async function buildAccueilDuo(root,output){
 const source=join(root,'assets-source','duo-accueil'),dest=join(output,'assets','duo-accueil');
 await mkdir(dest,{recursive:true});
 const hashes={
  ahmed:'031571f1dc8a98ea9dc439c0bdae15e4046e86a2f7369ca5c5b4bfe32d7dbc8f',
  rose:'423cdfe565304f4a3c781bda3d2a6b7d2a6eb14aa2c556d773c12f44fc819eac'
 };
 for(const [name,hash] of Object.entries(hashes)){
  const dir=join(source,name),parts=(await readdir(dir)).filter(p=>/^\d{3}\.gzpart$/.test(p)).sort();
  const packed=Buffer.concat(await Promise.all(parts.map(p=>readFile(join(dir,p)))));
  if(createHash('sha256').update(gunzipSync(packed)).digest('hex')!==hash)throw Error('Modèle de cinématique incomplet : '+name);
  await writeFile(join(dest,name+'-'+hash.slice(0,8)+'.bin'),packed);
 }
 await cp(join(source,'reflets-e4a91f34.bin'),join(dest,'reflets-e4a91f34.bin'));
 await cp(join(source,'voix'),join(dest,'voix'),{recursive:true});
}
