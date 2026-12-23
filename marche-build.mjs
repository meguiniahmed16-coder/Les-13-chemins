import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {asset,paths,labels,published} from './marche-content.mjs';
import {images} from './marche-assets.mjs';
import {tracks} from './marche-tracks.mjs';
import {marchePage,movie,addMarcheCategory} from './marche-render.mjs';
const origin='https://tectonique-des-ames.com';
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
export async function publishMarche(root,output){
 const parts=await Promise.all(Array.from({length:4},(_,i)=>readFile(join(root,'media-source/ecrire-en-marchant',String(i).padStart(2,'0')+'.bin'))));
 if(parts.some((b,i)=>b.length!==(i===3?3962638:4000000)))throw Error('Partie vidéo Écrire en marchant invalide');
 const bytes=Buffer.concat(parts);
 if(bytes.length!==15962638||createHash('sha256').update(bytes).digest('hex')!=='7697ce7bfdb0becb51ae6668a154adc47c6c7f210b3a807a3a76aebf79ec28f4')throw Error('Master Écrire en marchant invalide');
 const write=async(p,data)=>{const target=join(output,p.slice(1));await mkdir(dirname(target),{recursive:true});await writeFile(target,data)};
 await write(movie,bytes);
 for(const [name,b64] of Object.entries(images))await write(asset+name,Buffer.from(b64,'base64'));
 for(const [lang,vtt] of Object.entries(tracks))await write(asset+'captions-'+lang+'.vtt',vtt);
 for(const kind of ['article','film'])await write(paths.fr[kind]+'index.html',marchePage(kind,'fr'));
 const category=paths.fr.category+'index.html';
 await write(category,addMarcheCategory(await readFile(join(output,category.slice(1)),'utf8'),'fr'));
 for(const xml of ['sitemap.xml','sitemap-videos.xml']){
  const file=join(output,xml),previous=await readFile(file,'utf8');
  if(!previous.includes('</urlset>'))throw Error('Sitemap insertion missing');
  const addition=xml==='sitemap.xml'?['article','film'].map(k=>'<url><loc>'+origin+paths.fr[k]+'</loc></url>').join('\n'):
    Object.entries(paths).map(([lang,p])=>`<url><loc>${origin+p.film}</loc><video:video><video:thumbnail_loc>${origin+asset}miniature.webp</video:thumbnail_loc><video:title>${esc(labels[lang].title)}</video:title><video:description>${esc(labels[lang].filmDesc)}</video:description><video:content_loc>${origin+movie}</video:content_loc><video:duration>77</video:duration><video:publication_date>${published}</video:publication_date></video:video></url>`).join('\n');
  await writeFile(file,previous.replace('</urlset>',addition+'\n</urlset>'));
 }
}
