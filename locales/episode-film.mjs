export const episodeFilmPath='/films/un-double-numerique/';
export const episodeFilmLabel={fr:'Voir le film du podcast',en:'Watch the podcast film',es:'Ver el episodio en vídeo'};
const arrow='<svg class="contact-feature-arrow" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M5 12h13m-4-4 4 4-4 4"/></svg>';
const film='<svg class="contact-feature-mark" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/></svg>';
export function episodeFilmCTA(lang='fr') {
  const prefix=lang==='fr'?'':'/'+lang;
  const label=episodeFilmLabel[lang];
  return '<nav class="contact-feature contact-feature--one" data-episode-film-cta aria-label="'+label+'"><a href="'+prefix+episodeFilmPath+'">'+film+'<span>'+label+'</span>'+arrow+'</a></nav>';
}
export const existingDoubleFilmPath='/films/ahmed-numerique/';
export const doubleArticlePath='/blog/billets/creer-son-double-numerique-ia-ecriture/';
export const filmLocales={
 en:{
  category:'Story and writing', native:'On the site', watch:'Watch the film', more:'More links about this film',
  about:'About the film', share:'Share the film', copy:'Film link to copy', transcript:'Read the French transcript',
  mp4:'Open the MP4 video', project:'How the film fits into the project', back:'All films', home:'Back to the website',
  follow:'Follow the films', subscribe:'Subscribe', socials:'Social media', original:'Original French audio and subtitles.', series:'La Voix des chemins · Episode 2',
  episode:['I tried to make a digital double of myself','I tried to make a digital double of myself | La Voix des chemins','Ahmed Numérique behind a wooden turntable, with gold subtitles over the record.','La Voix des chemins, episode 2 on film. I gave an AI my manuscript and memories to see whether it could become my double.','I gave an AI hundreds of pages of my manuscript and memories to try to make a digital double. The result made me laugh, then brought me back to a writer’s question: what can we hand over and what do we still want to do ourselves? In this filmed episode of La Voix des chemins, Ahmed Numérique sits behind a wooden turntable.','La Voix des chemins · Episode 2 on film. Voice: Ahmed Marie. Music: “Soft Horizons”, made with Flow Music.', ['Listen to the episode in French','Meet Ahmed Numérique','Read about making a digital double','Music: Soft Horizons · Flow Music']],
  ahmed:['Ahmed Numérique','Ahmed Numérique, Ahmed Marie’s digital double','Ahmed Numérique, with curly hair and a brown sweater, looks into the camera.','What if you could interrupt the author? Ahmed Numérique, Ahmed Marie’s double, invites you to discuss the writing behind The Tectonics of Souls.','The day I left everything behind, I slammed the door. Then I opened it again for a handful of printer paper and a few pens. I lived this story. My double only read it. I gave him my writing so you could ask him questions, disagree with him, and maybe help me see a passage differently.','Ahmed Numérique is artificial intelligence. With your permission, I can read your exchanges and correct his answers. Synthetic voice “Gérard” by Cartesia. Music: “Effervescence” by Scott Buckley, used under CC BY 4.0.', ['Talk to Ahmed Numérique','Read “Where does the journey begin?”','Discover the book','Music by Scott Buckley','Music licence · CC BY 4.0']]
 },
 es:{
  category:'Relato y escritura',native:'En el sitio',watch:'Ver el vídeo',more:'Más enlaces sobre el vídeo',
  about:'Sobre el vídeo',share:'Compartir el vídeo',copy:'Enlace del vídeo para copiar',transcript:'Leer la transcripción en francés',
  mp4:'Abrir el vídeo en formato MP4',project:'Cómo se relaciona el vídeo con el proyecto',back:'Todos los vídeos',home:'Volver al sitio',
  follow:'Sigue los vídeos',subscribe:'Suscribirse',socials:'Redes sociales',original:'Audio original y subtítulos en francés.',series:'La Voix des chemins · Episodio 2',
  episode:['Intenté crear mi doble digital','Intenté crear mi doble digital | La Voix des chemins','Ahmed Numérique detrás de un tocadiscos de madera, con subtítulos dorados sobre el vinilo.','La Voix des chemins, episodio 2 en vídeo. Le di a una IA mi manuscrito y mis recuerdos para ver si podía convertirse en mi doble.','Le di a una inteligencia artificial cientos de páginas de mi manuscrito y de mis recuerdos para intentar crear mi doble. El resultado me hizo reír y me devolvió a una pregunta de autor: ¿qué podemos delegar y qué queremos seguir haciendo nosotros mismos? En esta versión filmada de La Voix des chemins, Ahmed Numérique se sienta detrás de un tocadiscos de madera.','La Voix des chemins · Episodio 2 en vídeo. Voz: Ahmed Marie. Música: «Soft Horizons», creada con Flow Music.', ['Escuchar el episodio en francés','Conocer a Ahmed Numérique','Leer sobre la creación del doble digital','Música: Soft Horizons · Flow Music']],
  ahmed:['Ahmed Numérique','Ahmed Numérique, el doble digital de Ahmed Marie','Ahmed Numérique, con pelo rizado y jersey marrón, mira a la cámara.','¿Y si pudieras interrumpir al autor? Ahmed Numérique, el doble de Ahmed Marie, te invita a conversar sobre los textos de La tectónica de las almas.','El día que lo dejé todo, cerré la puerta de golpe. Luego volví a abrirla para llevarme un puñado de hojas de la impresora y unos bolígrafos. Esta historia la viví yo. Mi doble solo la leyó. Le confié mis textos para que puedas preguntarle, contradecirlo y, quizá, ayudarme a mirar un pasaje de otra forma.','Ahmed Numérique es una inteligencia artificial. Con tu permiso, puedo leer vuestras conversaciones y corregir sus respuestas. Voz sintética «Gérard» de Cartesia. Música: «Effervescence», de Scott Buckley, bajo licencia CC BY 4.0.', ['Hablar con Ahmed Numérique','Leer «¿Dónde comienza el viaje?»','Descubrir el libro','Música de Scott Buckley','Licencia de la música · CC BY 4.0']]
 }
};

export function augmentDoubleFilmLinks(html,route,lang,localizedCard){
  const copy=filmLocales[lang];
  if(route==='/ahmed-marie.html'){
    const hero=/<section\b[^>]*\bid="ahmed-numerique"[^>]*>[\s\S]*?<\/section>/;
    return html.replace(hero,section=>section.replace('</section>',episodeFilmCTA(lang)+'</section>'));
  }
  if(route==='/dialogues.html'){
    return html.replace(/(<header\b[^>]*\bclass="dialogue-intro"[^>]*>[\s\S]*?<\/header>)/,m=>m+episodeFilmCTA(lang));
  }
  if(route==='/presentation.html'){
    return html.replace(/(<section\b[^>]*\bid="reperes-projet"[^>]*>[\s\S]*?)(<\/section>)/,(m,section,end)=>section+episodeFilmCTA(lang)+end);
  }
  if(route==='/auteur.html'){
    const mentions=/digital double|doble (?:autor )?digital|double numérique/i;
    let inserted=false;
    return html.replace(/<p\b[^>]*>[\s\S]*?<\/p>/g,paragraph=>{
      if(inserted||!mentions.test(paragraph))return paragraph;
      inserted=true;
      return paragraph+episodeFilmCTA(lang);
    });
  }
  if(route===doubleArticlePath){
    return html.replace('</article>',episodeFilmCTA(lang)+'</article>');
  }
  if(route==='/podcast/'){
    const fragment='<section class="podcast-paper" id="un-double-numerique"><p class="podcast-kicker">'+copy.series+'</p><h2>'+copy.episode[0]+'</h2><p>'+copy.episode[3]+'</p>'+episodeFilmCTA(lang)+'</section>';
    return html.replace(/(<section\b[^>]*\bid="les-marmousets"[^>]*>[^]*?<\/section>)/i,fragment+'$1');
  }
  if(route==='/films/')return html.replace(/<div\b[^>]*\bdata-film-grid(?:="")?[^>]*>/,m=>m+localizedCard(lang));
  return html;
}
