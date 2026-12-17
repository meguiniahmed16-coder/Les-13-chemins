import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {films} from './films-data.mjs';

const book='/le-livre.html';
const sarajevoText='/extrait-sarajevo.html';
const video=slug=>'/films/'+slug+'/';
const bySlug=new Map(films.map(f=>[f.slug,f]));
const play='<svg class="contact-feature-mark" aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/></svg>';
const bookMark='<svg class="contact-feature-mark" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5c3-1 5 0 8 2v12c-3-2-5-3-8-2zm16 0c-3-1-5 0-8 2v12c3-2 5-3 8-2z"/></svg>';
const gameMark='<svg class="contact-feature-mark" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 8h12l3 6-2 3-4-3H9l-4 3-2-3 3-6zm3 2v3m-1.5-1.5h3m5.5-.5h.02m1.98 1h.02"/></svg>';
const arrow='<svg class="contact-feature-arrow" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h13m-4-4 4 4-4 4"/></svg>';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const row=(href,label,icon=play,newTab=false)=>`<a href="${esc(href)}"${newTab?' target="_blank" rel="noopener noreferrer"':''}>${icon}<span>${esc(label)}</span>${arrow}</a>`;
const filmRow=(slug,label)=>{const f=bySlug.get(slug); if(!f)throw Error('Film inconnu : '+slug); return row(video(slug),label||f.title);};
const list=(label,rows)=>`<nav class="contact-feature contact-feature--stacked film-returns-list" aria-label="${esc(label)}">${rows.join('')}</nav>`;
const section=(id,title,rows)=>`<section class="film-returns" id="${id}" aria-labelledby="${id}-titre"><h2 id="${id}-titre">${esc(title)}</h2>${list(title,rows)}</section>`;
const before=(html,marker,newHtml)=>{if(!html.includes(marker))throw Error('Point d’insertion hors du document : '+marker);return html.replace(marker,()=>newHtml+marker);};
const addCss=html=>before(html,'</head>','<link rel="stylesheet" href="/assets/films/film-returns.css?v=1">');
export const returnPages={
 'blog/podcast/un-double-numerique/index.html':['un-double-numerique'],
 'blog/ou-demarre-le-voyage/index.html':['the-guy-with-a-trolley','ahmed-numerique'],
 'l-odeur-du-bois.html':['the-guy-with-a-trolley','made-in-trottoir','portrait-d-atelier','bagues-en-bois','du-bois-au-fil','procrastination-a-l-atelier','bagues-couture-et-manuscrit'],
 'presentation.html':['ouverture-du-salon','visages-du-chemin'],
 'le-livre.html':['je-suis-fatigue','la-tectonique-des-ames'],
 'jeu-rencontre.html':['je-suis-fatigue','la-mansarde'],
 'jeu-demenagement.html':['le-demenagement','du-film-au-jeu-puis-au-recit'],
 'extrait-sarajevo.html':['sarajevo'],
 'sarajevo-v31/index.html':['sarajevo'],
 'arcade-a410.html':[],
};

export function withFilmReturns(html,file){
 if(!Object.hasOwn(returnPages,file)||html.includes('film-returns.css'))return html;
 if(file==='blog/podcast/un-double-numerique/index.html'){
   if(html.includes('data-episode-film-cta'))return html;
   return addCss(before(html,'</article>',section('film-du-podcast','L’épisode en vidéo',[filmRow('un-double-numerique')])));
 }
 if(file==='arcade-a410.html'){
   const article=row('/blog/billets/pourquoi-recit-de-vie-fiction-interactive/','Lire le billet : pourquoi j’ai transformé un récit de vie en fiction interactive',bookMark,true);
   return addCss(before(html,'</main>',list('Du jeu au carnet',[article])));
 }
 const rows=returnPages[file].map(slug=>filmRow(slug));
 if(file==='sarajevo-v31/index.html'){
   const nav=list('Sarajevo : le film et le récit',[filmRow('sarajevo','Revoir le film'),row(sarajevoText,'Lire le passage',bookMark)]);
   return addCss(before(html,'<button id="credits">','<div class="film-returns-game-menu">'+nav+'</div>'));
 }
 if(file==='jeu-demenagement.html'){
   // Keep the existing « Revoir le film » link and place the desktop demo next to it.
   return addCss(before(html,'</nav></div><details id="extrait">',filmRow('du-film-au-jeu-puis-au-recit','Voir la démonstration du parcours')));
 }
 if(file==='jeu-rencontre.html'){
   const nav=list('Revoir la scène',[filmRow('je-suis-fatigue','Revoir « Je suis fatigué. »'),filmRow('la-mansarde','Revoir La Mansarde')]);
   const readerEnd='</div>\n</dialog>\n<main>';
   return addCss(before(before(html,readerEnd,nav),'</main>',section('film-de-la-rencontre','La scène en film',rows)));
 }
 if(file==='extrait-sarajevo.html'){
   rows.push(row('/sarajevo-v31/','Jouer la scène de Sarajevo',gameMark));
   return addCss(before(html,'</main>',section('film-de-sarajevo','Relire, regarder, jouer',rows)));
 }
 if(file==='blog/ou-demarre-le-voyage/index.html'){
   return addCss(before(html,'</article>',section('film-du-voyage','Le voyage en films',rows)));
 }
 const heading=file==='l-odeur-du-bois.html'?'Les films de l’atelier':'À regarder';
 return addCss(before(html,'</main>',section('films-associes',heading,rows)));
}

export async function publishFilmReturns(output){
 for(const path of Object.keys(returnPages)){
   const file=join(output,path);
   const html=await readFile(file,'utf8');
   await writeFile(file,withFilmReturns(html,path));
 }
 await mkdir(join(output,'assets/films'),{recursive:true});
 await writeFile(join(output,'assets/films/film-returns.css'),await readFile(new URL('./assets/films/film-returns.css',import.meta.url)));
}
