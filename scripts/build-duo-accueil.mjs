import {createHash} from 'node:crypto';
import {readFile,readdir,mkdir,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

export async function buildAccueilDuo(root,output){
 const source=join(root,'assets-source','duo-accueil'),dest=join(output,'assets','duo-accueil');
 await mkdir(dest,{recursive:true});
 const hashes={
  ahmed:'3d8ca455f9f4338d56228469e52e7bad2980ab73662592ab4a81b26fab276db1',
  rose:'f0bec2e84bd39734f76a04d03f92c18043a043e6472939e4769436c85d6ba44d'
 };
 for(const [name,hash] of Object.entries(hashes)){
  const dir=join(source,name),parts=(await readdir(dir)).filter(p=>/^\d{3}\.gzpart$/.test(p)).sort();
  const packed=Buffer.concat(await Promise.all(parts.map(p=>readFile(join(dir,p)))));
  if(createHash('sha256').update(gunzipSync(packed)).digest('hex')!==hash)throw Error('Modèle de cinématique incomplet : '+name);
  await writeFile(join(dest,name+'-'+hash.slice(0,8)+'.bin'),packed);
 }
 await cp(join(source,'voix'),join(dest,'voix'),{recursive:true});
}
