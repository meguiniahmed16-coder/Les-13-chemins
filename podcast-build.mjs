import {withAlternateLinks} from './locales/alternate-links.mjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function publishPodcast(root,output){
 const site=join(root,'.netlify');
 const rows=JSON.parse(await readFile(join(root,'locales','routes.json'),'utf8'));
 const page=withAlternateLinks(await readFile(join(output,'podcast/index.html'),'utf8'),rows.find(({fr})=>fr==='/podcast/'));
 const templates={page,rss:await readFile(join(output,'podcast/rss.xml'),'utf8')};
 if(!templates.page.includes('<!-- podcast-managed-episodes -->')||!templates.rss.includes('les-voix-du-chemin-001-les-marmousets'))throw Error('Le gabarit du podcast a perdu son emplacement ou l’identifiant du premier épisode.');
 await mkdir(join(site,'functions'),{recursive:true});
 await writeFile(join(site,'podcast-templates.mjs'),'export default '+JSON.stringify(templates)+';\n');
 await writeFile(join(site,'functions','podcast.mjs'),`import {podcastHandler} from '../../podcast-api.mjs';
import templates from '../podcast-templates.mjs';
export const config={path:['/podcast','/podcast/','/podcast/rss.xml','/assets/podcast/episodes/:file','/api/admin/podcast','/api/admin/podcast/preview/:id','/api/admin/podcast/upload/:id/:part'],preferStatic:false};
export default podcastHandler(templates);
`);
}
