import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const work='The Tectonics of Souls';
const essay='an autobiographical essay on human encounters';
const editorial={
 'index.html':[`${work} | An Autobiographical Essay`,
  `${work} is ${essay} by Ahmed Marie. Discover the book and the games, films and recordings it inspired.`],
 'le-livre.html':['The Book | '+work,
  `Read two excerpts from Ahmed Marie’s ${essay.replace(/^an /,'')}, about the people he met and how they changed his life.`],
 'le-projet/index.html':['The Project | '+work,
  `How Ahmed Marie’s ${essay.replace(/^an /,'')} extends into narrative games, films and audio, with room for readers to leave a trace of their own.`],
 'auteur.html':['Ahmed Marie, Author of '+work,
  `Meet Ahmed Marie, author of ${work}, ${essay}. His path led from television to pilgrimage and writing.`],
 'ahmed-marie.html':['Ahmed Marie’s Blog | '+work,
  `Ahmed Marie’s notebook on writing, making and the people he meets, alongside his autobiographical essay ${work}.`],
 'presentation.html':['The Thirteen Paths | From Book to Game',
  `Discover how ${work}, ${essay}, continues in The Thirteen Paths through games, readings and maps.`],
 'jeu/index.html':['Play The Thirteen Paths | '+work,
  `Play scenes from Ahmed Marie’s autobiographical essay in English, French or Spanish. The games keep the events of his life unchanged.`],
 'lecture.html':['Readings from '+work,
  `Read and listen to passages from Ahmed Marie’s autobiographical essay, from Sarajevo to the Camino de Santiago.`],
 'carte.html':['Maps of the Story | '+work,
  `Follow the places, journeys and encounters that shaped Ahmed Marie’s autobiographical essay ${work}.`],
 'dialogues.html':['Ahmed Marie and Ahmed Numérique | Published Conversations',
  `Read the conversations Ahmed Marie selected with his digital double while working on ${work}, his autobiographical essay.`],
 'films/index.html':['Films and Cutscenes | '+work,
  `Watch short films by Ahmed Marie, from encounters on the road to scenes adapted from his autobiographical essay and visits to his workshop.`],
 'films/la-tectonique-des-ames/index.html':['Introducing '+work+' | Film',
  `In this short film, Ahmed Marie introduces ${work}, ${essay}, and shows how it continues beyond the page.`],
 'podcast/index.html':['Voices from the Trail | '+work,
  `Listen to Ahmed Marie revisit the memories and encounters behind his autobiographical essay. Start with the first episode, Les Marmousets.`],
};
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function harmonizeEnglish(html,file){
 if(!file.startsWith('en/'))return html;
 const metadata=editorial[file.slice(3)];
 if(metadata){
  const [title,description]=metadata;
  const tags=[['name','description',description],['property','og:title',title],
   ['property','og:description',description],['name','twitter:title',title],['name','twitter:description',description]];
  html=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i,()=>'<title>'+esc(title)+'</title>');
  for(const [attr,key] of tags)html=html.replace(new RegExp(`<meta\\b(?=[^>]*\\b${attr}=["']${key}["'])[^>]*>`,'gi'),'');
  html=html.replace(/<\/head>/i,tag=>tags.map(([attr,key,value])=>`<meta ${attr}="${key}" content="${esc(value)}">`).join('\n')+'\n'+tag);
  // Align page-level structured metadata when present; don't touch film titles,
  // author entities, publication dates, or the body of the work.
  html=html.replace(/(<script\b[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/gi,(all,open,raw,close)=>{
   let data;
   try{data=JSON.parse(raw);}catch{return all;}
   const entities=[data,...(Array.isArray(data?.['@graph'])?data['@graph']:[])];
   let changed=false;
   for(const node of entities){
    if(!['WebPage','AboutPage','CollectionPage','ProfilePage'].includes(node?.['@type']))continue;
    node.name=title;node.description=description;changed=true;
   }
   return changed?open+JSON.stringify(data).replace(/</g,'\\u003c')+close:all;
  });
 }
 // Static remnants (runtime widgets carry their own locale strings).
 return html.replaceAll('Jouer aux Treize Chemins','Play The Thirteen Paths')
  .replaceAll('Découvrir L’odeur du bois','Explore The Scent of Wood')
  .replaceAll('Arrêter la neige','Stop the snow')
  .replaceAll('Relancer la neige','Restart the snow')
  .replace(/Ouvrir sur (Instagram|YouTube|TikTok|Facebook)/g,'Open on $1')
  .replace(/noel-site\.js\?v=site\d+/g,'noel-site.js?v=site6')
  .replace(/accueil-film\.js\?v=\d+/g,'accueil-film.js?v=2')
  .replace(/\/assets\/films\/films\.js\?v=\d+/g,'/assets/films/films.js?v=15');
}

export async function publishEnglishEditorial(root,output){
 const rows=JSON.parse(await readFile(join(root,'locales','routes.json'),'utf8'));
 for(const {alts:{en}} of rows){
  const file=en.slice(1)+(en.endsWith('/')?'index.html':'');
  const path=join(output,file);
  const html=await readFile(path,'utf8');
  const next=harmonizeEnglish(html,file);
  if(next!==html)await writeFile(path,next);
 }
}
