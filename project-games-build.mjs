import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const copy={
 fr:{
  file:'le-projet.html',url:'/le-projet',title:'La Tectonique des âmes | Le livre et les jeux narratifs',
  description:'Le livre d’Ahmed Marie se prolonge dans Les Treize Chemins : des jeux narratifs en trois langues, des pauses sur image et un carnet de fin de jeu.',
  quick:'Comment jouer : les pauses, La trace et les langues',
  heading:'Comment se joue le récit ?',
  principle:'Tu joues des scènes tirées du livre et tu peux y laisser ta propre trace. Les faits de la vie racontée, eux, ne changent pas.',
  pauseTitle:'Les pauses sur image',
  pause:'À quelques moments choisis, l’action se fige et l’auteur s’adresse directement à toi. Ces respirations sont encore en préparation. Il n’y en aura que quatre ou cinq dans toute l’œuvre.',
  traceTitle:'La trace, à la fin du jeu',
  trace:'Dans les onze jeux jouables, la fin ouvre « La trace » : une image figée, un extrait du livre et une question. Tu peux noter ce que la scène réveille chez toi, ouvrir le repère dans l’Atlas, puis passer au jeu suivant. Tu peux aussi continuer sans écrire. Tes notes restent dans le navigateur où tu les as prises.',
  langTitle:'Jouer en français, en anglais ou en espagnol',
  languages:'Les commandes, les consignes et « La trace » sont disponibles dans les trois langues. Les cinématiques gardent leur son d’origine ; des sous-titres anglais et espagnols traduisent les dialogues ou les cartons des scènes concernées. Les longs extraits du livre et certaines inscriptions dans les images restent en français.',
 },
 en:{
  file:'en/le-projet/index.html',url:'/en/le-projet/',title:'The Tectonics of Souls | The Book and Its Narrative Games',
  description:'Explore Ahmed Marie’s book through The Thirteen Paths: narrative games in three languages, freeze-frame pauses and a notebook at the end of each game.',
  quick:'How to play: freeze frames, The Trace and languages',
  heading:'How do you play the story?',
  principle:'You play scenes from the book and can leave a trace of your own. The events of the life it recounts do not change.',
  pauseTitle:'Freeze-frame pauses',
  pause:'At a few chosen moments, the action freezes and the author speaks directly to you. These pauses are still in development. There will be just four or five across the whole work.',
  traceTitle:'The Trace, at the end of each game',
  trace:'All eleven playable games end with The Trace: a still image, a passage from the book and a question. You can jot down what the scene brought up for you, look it up in the Atlas, then move on to the next game. You can also continue without writing. Your notes stay in the browser where you wrote them.',
  langTitle:'Play in French, English or Spanish',
  languages:'The controls, instructions and The Trace are available in all three languages. Cutscenes keep their original audio, with English and Spanish subtitles for the dialogue or title cards where available. Longer passages from the book and some text within images remain in French.',
 },
 es:{
  file:'es/le-projet/index.html',url:'/es/le-projet/',title:'La tectónica de las almas | El libro y sus juegos narrativos',
  description:'Descubre el libro de Ahmed Marie a través de Los Trece Caminos: juegos narrativos en tres idiomas, pausas con imagen fija y un cuaderno al final de cada juego.',
  quick:'Cómo jugar: las pausas, La huella y los idiomas',
  heading:'¿Cómo se juega el relato?',
  principle:'Puedes jugar escenas del libro y dejar tu propia huella. Los hechos de la vida que se cuenta no cambian.',
  pauseTitle:'Las pausas con imagen fija',
  pause:'En unos pocos momentos elegidos, la acción se detiene y el autor se dirige a ti. Estas pausas aún están en preparación. Solo habrá cuatro o cinco en toda la obra.',
  traceTitle:'La huella, al final de cada juego',
  trace:'Al final de los once juegos disponibles se abre «La huella»: una imagen fija, un fragmento del libro y una pregunta. Puedes anotar lo que te ha despertado la escena, consultar su referencia en el Atlas y pasar al siguiente juego. También puedes seguir sin escribir. Tus notas se quedan en el navegador donde las escribiste.',
  langTitle:'Juega en francés, inglés o español',
  languages:'Los controles, las instrucciones y La huella están disponibles en los tres idiomas. Las escenas conservan el sonido original, con subtítulos en inglés y español para los diálogos o rótulos que los tienen. Los fragmentos largos del libro y algunos textos dentro de las imágenes siguen en francés.',
 },
};
const origin='https://tectonique-des-ames.com';
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const star='<svg aria-hidden="true" focusable="false" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 5h14v14H5zM10 9v6m4-6v6"/></svg>';
const linkedIllustration='<svg aria-hidden="true" focusable="false" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m6 17 2.5 1L18 8.5 15.5 6 6 15.5Zm8-9 2.5 2.5M5 20h14"/></svg>';
const playLinks=[['fr','Français'],['en','English'],['es','Español']].map(([lang,label])=>`<a href="/jeu?playlang=${lang}" lang="${lang}" hreflang="${lang}" translate="no"><span>${label}</span><span class="projet-game-arrow" aria-hidden="true">→</span></a>`).join('');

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
 html=html.replace(/\/assets\/projet\.css\?v=1/g,'/assets/projet.css?v=2');
 const coverEnd=/<\/header>\s*<div class="projet-layout">/i;
 const quick=`<a class="projet-game-quick" href="#pauses-et-langues">${star}<span>${esc(t.quick)}</span><span class="projet-game-arrow" aria-hidden="true">↘</span></a>`;
 if(!coverEnd.test(html))throw new Error('Missing cover end: '+lang);
 html=html.replace(coverEnd,m=>m.replace(/<div class="projet-layout">/i,quick+'<div class="projet-layout">'));
 const section=/<section\b[^>]*\bid="treize-chemins"[^>]*>[\s\S]*?<\/section>/i;
 const panel=`<div class="projet-game-guide" id="pauses-et-langues" aria-labelledby="titre-pauses-et-langues">
<h3 id="titre-pauses-et-langues">${esc(t.heading)}</h3><p>${esc(t.principle)}</p>
<div class="projet-game-cards">
<div class="projet-game-card"><h4>${star}<span>${esc(t.pauseTitle)}</span></h4><p>${esc(t.pause)}</p></div>
<div class="projet-game-card"><h4>${linkedIllustration}<span>${esc(t.traceTitle)}</span></h4><p>${esc(t.trace)}</p></div>
</div>
<h4 class="projet-game-play-title" id="titre-jeu-langues">${esc(t.langTitle)}</h4><p>${esc(t.languages)}</p>
<nav class="projet-game-links" aria-labelledby="titre-jeu-langues">${playLinks}</nav></div>`;
 if(!section.test(html)||!/<figure class="projet-photo-wide">/i.test(html.match(section)[0]))throw new Error('Missing interactive section: '+lang);
 html=html.replace(section,m=>m.replace(/<figure class="projet-photo-wide">/i,tag=>panel+'\n'+tag));
 if(html===n||!html.includes(esc(t.description)))throw new Error('Project SEO update failed: '+lang);
 return html;
}

export async function publishProjectGames(output){
 const languages=Object.entries(copy);
 for(const [lang,t] of languages){
  const target=join(output,t.file);
  const html=refreshProjectGames(await readFile(target,'utf8'),lang);
  // Do not deploy a translated project page with a missing alternate or a canonical pointing elsewhere.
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
