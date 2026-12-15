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

export function linkDemenagementReading(content) {
  function replaceOnce(html, marker, replacement) {
    if (html.split(marker).length !== 2) throw new Error('Repère de lecture du Déménagement introuvable ou ambigu : '+marker);
    return html.replace(marker, () => replacement);
  }
  let html=replaceOnce(content,'</head>',`<style>
#banner #message{flex:1 0 100%}
#banner #start{flex:0 0 45px}
#banner #read-next:not([hidden]){display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 12px;border:1px solid #ae9c75;border-radius:8px;background:#28473d;color:#fff4dc;font-weight:700;text-decoration:none}
#banner #read-next:is(:hover,:focus-visible){text-decoration:none}
#read-next:focus-visible{outline:2px solid #fff4dc;outline-offset:3px}
</style></head>`);
  const firstBook='Prendre le premier livre</button></div></div>';
  html=replaceOnce(html,firstBook,'Prendre le premier livre</button><a id="read-next" href="/jeu.html?scene=frontiere&amp;vue=text" target="_top" aria-label="Lire la suite : La frontière" hidden>Lire la suite</a></div></div>');
  const endBanner='s("#banner").hidden=F!=="won"&&F!=="lost",';
  html=replaceOnce(html,endBanner,endBanner+'s("#read-next").hidden=F!=="won",F==="won"?(s("#banner").dataset.tdaTraceWon||(s("#banner").dataset.tdaTraceWon="1",queueMicrotask(()=>window.TDATrace?.finish({game:"demenagement"})))):delete s("#banner").dataset.tdaTraceWon,');
  // The end panel is only visible after a win or a loss. Keep the replay SVG and accessible
  // name installed by gameIcon; textContent here used to remove the icon on every update.
  return replaceOnce(html,'s("#start").textContent=F==="won"||F==="lost"?"Rejouer":"Prendre le premier livre",','');
}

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
  const game=[retoucheGesteDemenagement,fixDemenagementControls,fixDemenagementGait,reframeDemenagementCarton,renderDemenagementHD,fixDemenagementCartonFace,addDemenagementArmSwing,fixDemenagementBookSpines,linkDemenagementReading]
  .reduce((content, apply)=>apply(content),html.toString('utf8'));
  await writeFile(join(dir,'index.html'),game);
}
