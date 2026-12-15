import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const copy={
 fr:{
  file:'le-projet.html',url:'/le-projet',title:'La Tectonique des âmes | Le livre et les jeux narratifs',
  description:'Le livre d’Ahmed Marie se prolonge dans Les Treize Chemins : des jeux narratifs en trois langues, des pauses sur image et un carnet de fin de jeu.',
  transition:'Le passage du livre au jeu change la place du lecteur, pas les faits du récit. On peut rejouer une scène et y laisser une trace à soi.',
  pause:'À quelques moments du récit, l’image se figera et l’auteur s’adressera directement au lecteur, avant que l’histoire reprenne. Quatre ou cinq pauses sur image sont prévues dans l’ensemble de l’œuvre.',
  trace:'À la fin de chacun des onze jeux, « La trace » propose déjà une image figée, un extrait du livre et une question. Le lecteur peut écrire quelques mots dans son carnet, retrouver la scène dans l’Atlas, puis poursuivre. Les notes restent dans son navigateur et il peut aussi continuer sans écrire.',
  language:'On peut jouer en {fr}, en {en} ou en {es}. Les commandes, les consignes et « La trace » sont traduites. Les cinématiques gardent leur son d’origine ; certaines sont sous-titrées en anglais et en espagnol.',
  labels:['français','anglais','espagnol'],
 },
 en:{
  file:'en/le-projet/index.html',url:'/en/le-projet/',title:'The Tectonics of Souls | The Book and Its Narrative Games',
  description:'Explore Ahmed Marie’s book through The Thirteen Paths: narrative games in three languages, freeze-frame pauses and a notebook at the end of each game.',
  transition:'Moving from book to game changes the reader’s role, not the events of the story. Readers can play out a scene and leave a trace of their own.',
  pause:'At a few points in the story, the image will freeze and the author will speak directly to the reader before the story resumes. Only four or five of these pauses are planned across the whole work.',
  trace:'All eleven games already end with The Trace: a still image, a passage from the book and a question. Readers can jot down a few words, find the scene in the Atlas and move on. Notes stay in their browser, and they can continue without writing.',
  language:'The games can be played in {fr}, {en} or {es}. The controls, instructions and The Trace are translated. Cutscenes keep their original audio, and some have English and Spanish subtitles.',
  labels:['French','English','Spanish'],
 },
 es:{
  file:'es/le-projet/index.html',url:'/es/le-projet/',title:'La tectónica de las almas | El libro y sus juegos narrativos',
  description:'Descubre el libro de Ahmed Marie a través de Los Trece Caminos: juegos narrativos en tres idiomas, pausas con imagen fija y un cuaderno al final de cada juego.',
  transition:'Pasar del libro al juego cambia el papel del lector, no los hechos del relato. Quien lee puede jugar una escena y dejar su propia huella.',
  pause:'En algunos momentos del relato, la imagen se quedará fija y el autor se dirigirá al lector antes de que la historia continúe. Solo se prevén cuatro o cinco pausas de este tipo en toda la obra.',
  trace:'Los once juegos ya terminan con «La huella»: una imagen fija, un fragmento del libro y una pregunta. El lector puede escribir unas palabras en su cuaderno, buscar la escena en el Atlas y seguir. Las notas se quedan en su navegador y también puede continuar sin escribir.',
  language:'Se puede jugar en {fr}, {en} o {es}. Los controles, las instrucciones y «La huella» están traducidos. Las escenas conservan el sonido original y algunas tienen subtítulos en inglés y español.',
  labels:['francés','inglés','español'],
 },
};
const origin='https://tectonique-des-ames.com';
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

export function refreshProjectGames(html,lang){
 const t=copy[lang];if(!t)throw new Error('Unsupported project language: '+lang);
 if(html.includes('id="pauses-et-langues"'))return html;
 const n=html;

 html=html.replace(/<title>[^<]*<\/title>/i,'<title>'+esc(t.title)+'</title>');
 html=html.replace(/<meta\b[^>]*>/gi,tag=>{
  const name=tag.match(/\b(?:name|property)=["']([^"']+)["']/i)?.[1];
  if(['description','og:description','twitter:description'].includes(name))return tag.replace(/\bcontent=(["'])[^"']*\1/i,()=>`content="${esc(t.description)}"`);
  if(['og:title','twitter:title'].includes(name))return tag.replace(/\bcontent=(["'])[^"']*\1/i,()=>`content="${esc(t.title)}"`);
  return tag;
 });
 html=html.replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,(original,raw)=>{
  const data=JSON.parse(raw);
  const page=data['@graph']?.find(n=>n['@type']==='WebPage');
  if(!page)return original;
  page.name=t.title;page.description=t.description;page.inLanguage=lang;
  page.dateModified='2026-12-15';
  return '<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>';
 });
 html=html.replace(/\/assets\/projet\.css\?v=1/g,'/assets/projet.css?v=3');
 const section=/<section\b[^>]*\bid="treize-chemins"[^>]*>[\s\S]*?<\/section>/i;
 const match=html.match(section)?.[0];
 const opening=/(<\/h2>\s*<p>[\s\S]*?<\/p>\s*)<p>[\s\S]*?<\/p>/i;
 const afterCast=/<\/ul>\s*<p>[\s\S]*?<\/p>/i;
 if(!match||!opening.test(match)||!afterCast.test(match)||!/<figure class="projet-photo-wide">/i.test(match))throw new Error('Missing interactive section: '+lang);
 const langs=['fr','en','es'];
 const language=esc(t.language).replace(/\{(fr|en|es)\}/g,(_,code)=>`<a class="projet-langue" href="/jeu?playlang=${code}" hreflang="${code}">${esc(t.labels[langs.indexOf(code)])}</a>`);
 html=html.replace(section,m=>m
   .replace(opening,(_,keep)=>keep+'<p>'+esc(t.transition)+'</p>')
   .replace(afterCast,tag=>tag+`\n<p id="pauses-et-langues">${esc(t.pause)}</p>\n<p>${esc(t.trace)}</p>\n<p>${language}</p>`));
 if(html===n||!html.includes(esc(t.description)))throw new Error('Project SEO update failed: '+lang);
 return html;
}

export async function publishProjectGames(output){
 const languages=Object.entries(copy);
 for(const [lang,t] of languages){
  const target=join(output,t.file);
  const html=refreshProjectGames(await readFile(target,'utf8'),lang);
  const canonical=/<link\b(?=[^>]*\brel="canonical")(?=[^>]*\bhref="([^"]+)")[^>]*>/i.exec(html)?.[1];
  if(canonical!==origin+t.url||languages.some(([l,v])=>!html.includes(`hreflang="${l}" href="${origin+v.url}"`)))throw new Error('Incomplete project locales: '+lang);
  await writeFile(target,html);
 }
 const sitemapPath=join(output,'sitemap.xml');
 let sitemap=await readFile(sitemapPath,'utf8');
 for(const [,t] of languages){
  const location=`<loc>${origin+t.url}</loc>`;
  if(sitemap.split(location).length!==2)throw new Error('Expected exactly one sitemap URL: '+t.url);
  sitemap=sitemap.replace(location+'</url>',location+'<lastmod>2026-12-15</lastmod></url>');
 }
 await writeFile(sitemapPath,sitemap);
}
