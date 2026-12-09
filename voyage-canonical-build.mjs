import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export function normalizeVoyageLinks(text) {
  // Retain the editorial storage key and the recorder's filename-based identifier.
  const protectedOrURL = /<meta\b(?=[^>]*\bname=["']site-editor-page["'])[^>]*>|\bname\s*===\s*['"]jeu\.html['"]|https:\/\/tectonique-des-ames\.com\/jeu\.html(?=[?#"'\x60\s<]|$)|(["'\x60])(?:\/|\.\/)?jeu\.html(?=[?#"'\x60])/gi;
  return text.replace(protectedOrURL,(match,quote)=>quote?quote+'/jeu':match.startsWith('https://')?match.slice(0,-5):match);
}

export async function publishCanonicalVoyageLinks(directory) {
  const files=await readdir(directory,{withFileTypes:true});
  for(const entry of files) {
    const file=join(directory,entry.name);
    if(entry.isDirectory())await publishCanonicalVoyageLinks(file);
    else if(entry.isFile() && /\.(?:html|m?js|json|xml)$/i.test(entry.name)) {
      const current=await readFile(file,'utf8');
      if(!current.includes('jeu.html'))continue;
      const updated=normalizeVoyageLinks(current);
      if(updated!==current)await writeFile(file,updated);
    }
  }
}
