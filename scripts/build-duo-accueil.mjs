import {createHash} from 'node:crypto';
import {readFile,readdir,mkdir,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

export async function buildAccueilDuo(root,output){
 const source=join(root,'assets-source','duo-accueil'),dest=join(output,'assets','duo-accueil');
 await mkdir(dest,{recursive:true});
 const hashes={
  ahmed:'c92c099ecf591d3d19d4ecbeb5ed3798d4808fd14db21749e703cc18bbfee1c2',
  rose:'185ca9d08c25e0a6be8a7807f7b18271ec3663c2b3ed21e0aebc510efeff60a4'
 };
 for(const [name,hash] of Object.entries(hashes)){
  const dir=join(source,name),parts=(await readdir(dir)).filter(p=>/^\d{3}\.gzpart$/.test(p)).sort();
  const packed=Buffer.concat(await Promise.all(parts.map(p=>readFile(join(dir,p)))));
  if(createHash('sha256').update(gunzipSync(packed)).digest('hex')!==hash)throw Error('Modèle de cinématique incomplet : '+name);
  await writeFile(join(dest,name+'-'+hash.slice(0,8)+'.bin'),packed);
 }
 await cp(join(source,'reflets-e4a91f34.bin'),join(dest,'reflets-e4a91f34.bin'));
 await cp(join(source,'voix'),join(dest,'voix'),{recursive:true});
 // User-supplied, individually timed locale tracks. Verify the archive before
 // making any of its clips public, and never modify the original French folder.
 for(const file of (await readdir(source)).filter(f=>/^voix-(en|es)\.json\.gz$/.test(f))){
  const language=file.match(/^voix-(en|es)/)[1];
  const pack=JSON.parse(gunzipSync(await readFile(join(source,file))));
  const entries=Object.entries(pack);
  if(entries.length!==33)throw Error('Incomplete cinematic dialogue: '+language);
  const target=join(dest,'voix-'+language);await mkdir(target,{recursive:true});
  for(const [name,entry] of entries){
   if(!/^[a-z0-9-]+\.mp3$/.test(name))throw Error('Invalid cinematic clip name');
   const bytes=Buffer.from(entry.base64,'base64');
   if(createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('Corrupt cinematic clip: '+name);
   await writeFile(join(target,name),bytes);
  }
 }

}
