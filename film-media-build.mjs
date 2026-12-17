import {createHash} from 'node:crypto';
import {lstat,mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';

export const episodeFilmMedia='assets/films/un-double-numerique.mp4';
const partsDirectory='media-source/un-double-numerique';
const fullSize=45086281;
const fullHash='6f7873401770b99613ec4e80399c7730d809ec874d84233e3e76e37a0a85f3e5';

export async function publishEpisodeFilmMedia(root,output) {
  const buffers=await Promise.all(Array.from({length:11},async(_,index)=>{
    const part=join(root,partsDirectory,String(index).padStart(2,'0')+'.bin');
    const info=await lstat(part);
    if(!info.isFile()||info.isSymbolicLink()||info.size!==(index===10?849481:4423680))throw Error('Partie vidéo invalide : '+index);
    return readFile(part);
  }));
  const med=Buffer.concat(buffers);
  if(med.length!==fullSize||createHash('sha256').update(med).digest('hex')!==fullHash)throw Error('La vidéo du double numérique ne correspond pas au master validé.');
  const path=join(output,episodeFilmMedia);
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path,med);
}
