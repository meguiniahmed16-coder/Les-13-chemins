import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function publishPublicEditorial(root,output) {
  const site = join(root,'.netlify');
  await mkdir(join(site,'functions'),{recursive:true});
  const templates = {blog:await readFile(join(output,'ahmed-marie.html'),'utf8'),
    dialogues:await readFile(join(output,'dialogues.html'),'utf8')};
  // Bundled by Netlify; the export is a template only. No editorial API call at build.
  await writeFile(join(site,'public-editorial-templates.mjs'),'export default '+JSON.stringify(templates)+';\n');
  await writeFile(join(site,'functions','public-editorial.mjs'),`import {editorialHandler} from '../../public-editorial.mjs';
import templates from '../public-editorial-templates.mjs';
export const config={path:['/ahmed-marie','/ahmed-marie.html','/dialogues','/dialogues.html'],preferStatic:false};
export default editorialHandler(templates);
`);
}
