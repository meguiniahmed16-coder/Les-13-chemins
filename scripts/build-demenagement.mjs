import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {retoucheGesteDemenagement} from './demenagement-hand.mjs';
import {fixDemenagementControls} from './demenagement-controls.mjs';
import {fixDemenagementGait} from './demenagement-gait.mjs';
import {reframeDemenagementCarton} from './demenagement-face.mjs';
import {renderDemenagementHD} from './demenagement-resolution.mjs';
import {fixDemenagementCartonFace} from './demenagement-silent-face.mjs';
import {addDemenagementArmSwing} from './demenagement-swing.mjs';
import {fixDemenagementBookSpines} from './demenagement-spines.mjs';

export async function publishDemenagement(root,output) {
  const pack=join(root,'packs/demenagement');
  const {parts,size,sha256}=JSON.parse(await readFile(join(pack,'manifest.json'),'utf8'));
  const limit=20*1024*1024;
  if (!Array.isArray(parts)||parts.length<1||parts.length>32||
      parts.some((file,i)=>file!==String(i).padStart(2,'0')+'.part')||
      !Number.isSafeInteger(size)||size<=0||size>limit||!/^[a-f0-9]{64}$/.test(sha256)) {
    throw new Error('Paquet du Déménagement invalide.');
  }
  const compressed=Buffer.concat(await Promise.all(parts.map(file=>readFile(join(pack,file)))));
  const html=gunzipSync(compressed,{maxOutputLength:limit});
  if (html.length!==size||createHash('sha256').update(html).digest('hex')!==sha256) {
    throw new Error('Le Déménagement : fichier incomplet.');
  }
  const dir=join(output,'jeux/demenagement');
  await mkdir(dir,{recursive:true});
  const game=[retoucheGesteDemenagement,fixDemenagementControls,fixDemenagementGait,reframeDemenagementCarton,renderDemenagementHD,fixDemenagementCartonFace,addDemenagementArmSwing,fixDemenagementBookSpines]
  .reduce((content, apply)=>apply(content),html.toString('utf8'));
  await writeFile(join(dir,'index.html'),game);
}
