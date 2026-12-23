import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {asset,paths,labels,published} from './marche-content.mjs';
import {images} from './marche-assets.mjs';
import {media} from './marche-media.mjs';
import {marchePage,movieFor,addMarcheCategory} from './marche-render.mjs';
const origin='https://tectonique-des-ames.com';
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
export async function publishMarche(root,output){
 const write=async(p,data)=>{const target=join(output,p.slice(1));await mkdir(dirname(target),{recursive:true});await writeFile(target,data)};
 for(const [lang,master] of Object.entries(media)){
  const parts=await Promise.all(master.parts.map((_,i)=>readFile(join(root,'media-source',master.directory,String(i).padStart(2,'0')+'.bin'))));
  if(parts.some((b,i)=>b.length!==master.parts[i]))throw Error('Partie vidéo Écrire en marchant invalide : '+lang);
  const bytes=Buffer.concat(parts);
  if(bytes.length!==master.size||createHash('sha256').update(bytes).digest('hex')!==master.sha256)throw Error('Master Écrire en marchant invalide : '+lang);
  await write(movieFor(lang),bytes);
 }
 for(const [name,b64] of Object.entries(images))await write(asset+name,Buffer.from(b64,'base64'));
 for(const kind of ['article','film'])await write(paths.fr[kind]+'index.html',marchePage(kind,'fr'));
 const category=paths.fr.category+'index.html';
 await write(category,addMarcheCategory(await readFile(join(output,category.slice(1)),'utf8'),'fr'));
 for(const xml of ['sitemap.xml','sitemap-videos.xml']){
  const file=join(output,xml),previous=await readFile(file,'utf8');
  if(!previous.includes('</urlset>'))throw Error('Sitemap insertion missing');
  const addition=xml==='sitemap.xml'?['article','film'].map(k=>'<url><loc>'+origin+paths.fr[k]+'</loc></url>').join('\n'):
    Object.entries(paths).map(([lang,p])=>`<url><loc>${origin+p.film}</loc><video:video><video:thumbnail_loc>${origin+asset}miniature.webp</video:thumbnail_loc><video:title>${esc(labels[lang].title)}</video:title><video:description>${esc(labels[lang].filmDesc)}</video:description><video:content_loc>${origin+movieFor(lang)}</video:content_loc><video:duration>77</video:duration><video:publication_date>${published}</video:publication_date></video:video></url>`).join('\n');
  await writeFile(file,previous.replace('</urlset>',addition+'\n</urlset>'));
 }
}
