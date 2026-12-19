import {injectLegal} from '../legal-build.mjs';
import {SITE_ORIGIN} from '../site-origin-build.mjs';
export const guePaths={article:'/blog/billets/au-milieu-du-gue/',film:'/films/ecrire-puis-corriger/',category:'/blog/carnet-d-ecriture/'};
const asset='/assets/blog/au-milieu-du-gue/';
const movie=asset+'ecrire-puis-corriger.mp4', thumb=asset+'ecrire-puis-corriger-miniature.webp', portrait=asset+'ahmed-marie-ecrire-puis-corriger-portrait.webp';
const langPath=(lang,path)=>'/'+lang+path;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const abs=p=>SITE_ORIGIN+p;
const time=[0,20,31,69,88];
const labels={
 en:{
  series:'The Tectonics of Souls', category:'Writing Notebook', blog:'Ahmed Marie’s blog', films:'All films', filmCategory:'Story and writing', native:'On the site',
  film:'Write, then revise', post:'Midstream: rewriting The Tectonics of Souls between memory and fatigue', shortPost:'Read “Midstream”',
  deck:'Ahmed Marie talks about moving from writing to revising his manuscript: pizza, a bed that needs making, and doubt halfway across.',
  postDesc:'Ahmed Marie on rewriting The Tectonics of Souls: going back into his memories, working through fatigue, and carrying on midstream.',
  categoryDesc:'Ahmed Marie’s notes on writing and rewriting The Tectonics of Souls.',
  chapters:['Write drunk, revise sober','Write wherever you like','When it’s time to revise','Midstream: keep crossing'],
  chapterHeading:'In the film', music:'Music', watch:'Watch the film', play:'Play the video on this page', videoLink:'Open the film page',
  audio:'Original French audio', subtitles:'English subtitles', back:'Back to the blog', more:'Keep exploring', date:'19 December 2026', dateLocale:'en_GB',
  photo:'The manuscript open on Ahmed Marie’s workbench beside wooden rings and a pot of green shoots.',
  frames:'Ahmed Marie, the manuscript on his workbench and a cup of coffee: three frames from the film.',
  p:[
   '“Write drunk and revise sober.” A writer and publisher told me that once. I can see now just how right he was.',
   'When I write, I can do it upside down or while eating a pizza. When I revise, I have to make my bed in the morning. And even with the bed made, I reread some pages and think, “How the hell did I write shit like this?”',
   'I thought I’d done the hard part by getting most of it down. Now comes revision, which is much more than revision: it’s rewriting.',
   'I turn to my memory, to recollections that are extraordinary material, the kind any writer might envy. But this time I can’t just skim the surface. I have to build scenes, live those moments again.',
   'So I put some distance between myself and what happened. It’s almost a reflex: I’ve invented a character, the narrator. As the images go by, they look a little like a cartoon or an old video game with big, blocky pixels. I can fool my brain.',
   'My body is another matter. Every five or ten lines, it gets up, walks, paces. My back starts to throb. My spine hurts. Nothing distracts me: carving doesn’t help, and neither does sewing. So I walk, wondering whether that’s enough for today or whether I ought to put myself through a little more.',
   'Sometimes I despair. Why put myself through this? Why did I want to write? Is it really so important that I have to suffer this much?',
   'I have only one answer: I started, so I have to finish. I tell myself I’m halfway through, but I’ve thought I was halfway through for three months now.',
   'Desire doesn’t help me anymore. Only faith keeps me going.',
   'That’s where I am with The Tectonics of Souls, halfway across. Let’s keep crossing.'
  ]
 },
 es:{
  series:'La tectónica de las almas', category:'Cuaderno de escritura', blog:'El blog de Ahmed Marie', films:'Todos los vídeos', filmCategory:'Relato y escritura',native:'En el sitio',
  film:'Escribir y luego corregir', post:'A mitad del vado: reescribir La tectónica de las almas entre la memoria y el cansancio',shortPost:'Leer «A mitad del vado»',
  deck:'Ahmed Marie cuenta cómo pasó de escribir a corregir su manuscrito: una pizza, una cama por hacer y la duda a mitad del vado.',
  postDesc:'Ahmed Marie cuenta cómo reescribe La tectónica de las almas: volver a los recuerdos, resistir el cansancio y seguir a mitad del vado.',
  categoryDesc:'Las notas de Ahmed Marie sobre la escritura y la reescritura de La tectónica de las almas.',
  chapters:['Escribir borracho, corregir sobrio','Escribir donde apetezca','Cuando toca corregir','A mitad del vado: seguir cruzando'],
  chapterHeading:'En el vídeo', music:'Música', watch:'Ver el vídeo', play:'Reproducir el vídeo en esta página',videoLink:'Abrir la página del vídeo',
  audio:'Audio original en francés',subtitles:'Subtítulos en español', back:'Volver al blog',more:'Seguir explorando',date:'19 de diciembre de 2026',dateLocale:'es_ES',
  photo:'El manuscrito abierto en el banco de trabajo de Ahmed Marie, junto a unas sortijas de madera y una maceta con brotes verdes.',
  frames:'Ahmed Marie, el manuscrito sobre el banco de trabajo y una taza de café: tres fotogramas del vídeo.',
  p:[
   '«Se escribe borracho y se corrige sobrio». Me lo dijo un día un escritor y editor. Hoy me doy cuenta de hasta qué punto tenía razón.',
   'Cuando escribo, puedo hacerlo cabeza abajo o comiéndome una pizza. Cuando corrijo, tengo que hacer la cama por la mañana. Y aun con la cama hecha, releo algunas páginas y me pregunto: «¿Cómo pude escribir semejantes mierdas?».',
   'Pensaba que ya había hecho lo más difícil al poner por escrito el grueso del texto. Ahora toca corregir, que es mucho más que corregir: es reescribir.',
   'Recurro a mi memoria, a unos recuerdos que son un material extraordinario, de los que cualquier escritor me envidiaría. Pero esta vez no basta con rozar la superficie. Hay que construir escenas, volver a vivir ciertos momentos.',
   'Así que tomo distancia. Es casi un reflejo: me he inventado un personaje, el narrador. Cuando desfilan las imágenes, parecen de dibujos animados o de un videojuego antiguo, de píxeles enormes. A mi cerebro consigo engañarlo.',
   'Mi cuerpo es otra historia. Cada cinco o diez líneas se levanta, camina, da vueltas. Me pega un latigazo la espalda, me duele la columna. Nada me distrae: ni la escultura ni la costura me sirven de nada. Así que camino, preguntándome si ya basta por hoy o si tengo que infligirme un poco más.',
   'A veces me desespero. ¿Por qué infligirme esto? ¿Por qué quise escribir? ¿Tan importante es como para sufrir así?',
   'Solo tengo un argumento: ya que he empezado, tengo que acabar. Me digo que estoy a la mitad, pero llevo tres meses creyendo que estoy a la mitad.',
   'El deseo ya no me sirve de nada. Solo la fe me permite continuar.',
   'Aquí estoy, a mitad del vado, con La tectónica de las almas. Sigamos cruzando.'
  ]
 }
};
const icon=(kind,d)=>`<svg class="contact-feature-${kind}" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const arrow=icon('arrow','M5 12h13m-4-4 4 4-4 4');
const book=icon('mark','M4 5c3-1 5 0 8 2v12c-3-2-5-3-8-2zm16 0c-3-1-5 0-8 2v12c3-2 5-3 8-2z');
const filmIcon=icon('mark','M3 5h18v14H3zm7 4 5 3-5 3z');
function editorial(label,items){
 return `<nav class="gue-footer contact-feature contact-feature--stacked" aria-label="${esc(label)}">${items.map(([href,title,i])=>`<a href="${esc(href)}">${i}<span>${esc(title)}</span>${arrow}</a>`).join('')}</nav>`;
}
const date='2026-12-19';
const uploadDate='2026-12-19T12:25:09+01:00';
const canonicalAuthor={'@type':'Person',name:'Ahmed Marie',url:abs('/auteur.html')};
const footerWords={
 en:[
  'THE TECTONICS OF SOULS','The Journey Journal','Stay in touch: recent posts, films, games to try and news from my workshop.',
  'Subscribe to the Journal','Browse the first issue','A confirmation link will be sent to you.','Unsubscribe','Privacy','Close the window','Get the Journey Journal',
  'Enter your email address and follow the link we send to confirm your subscription.',
  'Journey Journal sign-up form','Form provided by EmailOctopus and protected by Google reCAPTCHA.',
  'Legal information','Legal notice','Credits and licences','Manage cookies','Terms of sale','Exercise your right of withdrawal',
  'Visit measurement','With your consent, this site counts visits using a browser identifier and measures performance with Cloudflare. The site also counts content opens, plays and first game actions without linking them to an identifier. You can read, play and shop whatever you choose.',
  'Google Analytics also measures traffic on public pages using cookies, without personalised advertising.',
  'About tracking','Reject all','Accept all'
 ],
 es:[
  'LA TECTÓNICA DE LAS ALMAS','El Diario de los Caminos','Para seguir en contacto: las últimas entradas, vídeos, juegos y noticias de mi taller.',
  'Suscribirse al Diario','Hojear el primer número','Te enviaremos un enlace de confirmación.','Cancelar la suscripción','Privacidad','Cerrar la ventana','Recibir el Diario de los Caminos',
  'Indica tu correo y pulsa el enlace que te enviaremos para confirmar tu suscripción.',
  'Formulario de suscripción al Diario de los Caminos','Formulario gestionado por EmailOctopus y protegido por Google reCAPTCHA.',
  'Información legal','Aviso legal','Créditos y licencias','Gestionar las cookies','Condiciones de venta','Ejercer el derecho de desistimiento',
  'Medición de visitas','Con tu consentimiento, este sitio cuenta las visitas mediante un identificador del navegador y mide el rendimiento con Cloudflare. También cuenta las aperturas de contenido, las reproducciones y las primeras acciones en los juegos sin asociarlas a un identificador. Puedes leer, jugar y comprar elijas lo que elijas.',
  'Google Analytics también mide el tráfico de las páginas públicas mediante cookies, sin publicidad personalizada.',
  'Información sobre el seguimiento','Rechazar todo','Aceptar todo'
 ]
};
const footerOriginal=[
 'LA TECTONIQUE DES ÂMES','Le Journal des chemins','Pour garder le lien : les derniers billets, des films, des jeux à essayer et des nouvelles de mon atelier.',
 'S’inscrire au Journal','Feuilleter le premier numéro','Un lien de confirmation vous est envoyé.','Se désabonner','Confidentialité','Fermer la fenêtre','Recevoir le Journal des chemins',
 'Indiquez votre adresse, puis cliquez sur le lien reçu par e-mail pour confirmer votre inscription.',
 'Formulaire d’inscription au Journal des chemins','Formulaire géré par EmailOctopus et protégé par Google reCAPTCHA.',
 'Informations légales','Mentions légales','Crédits et licences','Gérer les cookies','Conditions de vente','Renoncer au contrat ici',
 'Mesure des visites','Avec votre accord, ce site compte les visites à l’aide d’un identifiant de navigateur et mesure les performances des pages avec Cloudflare.',
 'Google Analytics mesure aussi la fréquentation des pages publiques avec des cookies, sans publicité personnalisée.',
 'Détails sur les traceurs','Tout refuser','Tout accepter'
];
function localizedFooter(html,lang){
 const start=html.indexOf('<section class="tda-journal"');
 if(start<0)return html;
 let footer=html.slice(start).replace(' Le site compte aussi les ouvertures de contenus, les lectures et les premiers gestes de jeu, sans associer ces actions à un identifiant. Vous pouvez lire, jouer et acheter quel que soit votre choix.','');
 for(const [i,fr] of footerOriginal.entries())footer=footer.replaceAll(fr,footerWords[lang][i]);
 return html.slice(0,start)+footer;
}
export function localizedGuePage(kind,lang,nav){
 const l=labels[lang], p=x=>langPath(lang,x), enc=s=>JSON.stringify(s).replace(/</g,'\\u003c');
 const article=kind==='article', category=kind==='category', canonical=abs(p(guePaths[kind]));
 const cover=`${asset}au-milieu-du-gue-${article||category?'atelier-partage':'partage'}.jpg`;
 const coverAlt=article||category?l.photo:l.frames;
 const title=article?l.post:category?l.category:l.film;
 const description=article?l.postDesc:category?l.categoryDesc:l.deck;
 const ogType=article?'article':category?'website':'video.other';
 const clipUrl=x=>p(guePaths.film)+'?t='+x+'#video';
 const img={'@type':'ImageObject',contentUrl:abs(cover),width:1200,height:630,caption:coverAlt,creator:canonicalAuthor,creditText:'Ahmed Marie'};
 const video={'@type':'VideoObject','@id':abs(p(guePaths.film))+'#film',name:l.film,description:l.deck+' '+l.music+': Whispers of Truth (Flow Music).',
   url:abs(p(guePaths.film)),thumbnailUrl:[abs(thumb)],contentUrl:abs(movie),embedUrl:abs('/espace-film/au-milieu-du-gue/'),uploadDate,duration:'PT1M28S',
   inLanguage:'fr',caption:l.subtitles,author:canonicalAuthor,width:1080,height:1920,encodingFormat:'video/mp4',isAccessibleForFree:true};
 const schema=article?[{'@type':'BlogPosting','@id':canonical+'#article',url:canonical,mainEntityOfPage:canonical,headline:title,
   description,datePublished:date,inLanguage:lang,author:canonicalAuthor,isPartOf:{'@type':'CreativeWorkSeries',name:l.series,url:abs(p('/'))},image:img,video:{'@id':video['@id']}},video]
  :category?[{'@type':'CollectionPage',url:canonical,name:title,description,inLanguage:lang,author:canonicalAuthor}]
  :[{...video,mainEntityOfPage:canonical,image:img,hasPart:l.chapters.map((name,i)=>({'@type':'Clip',name,startOffset:time[i],endOffset:time[i+1],url:abs(clipUrl(time[i]))}))}];
 const pics=`<picture><source media="(max-width: 600px)" srcset="${asset}photo-mobile.webp"><img width="960" height="540" src="${thumb}" alt="" ${article?'fetchpriority="high"':''} decoding="async"></picture>`;
 const player=`<div class="gue-viewer am-film-preview" data-gue-viewer><div class="films-player films-player--vertical films-player--native" data-lecteur-film data-duration="88"><video controls playsinline preload="none" src="${movie}" poster="${portrait}" width="1080" height="1920" aria-label="${esc(l.film)}"><track kind="subtitles" srclang="${lang}" label="${esc(l.subtitles)}" src="${asset}chapters-${lang}.vtt" default></video></div></div>`;
 const preview=`<button class="gue-preview gue-local-preview" data-gue-preview hidden type="button" aria-label="${esc(l.play)}">${pics}<span class="gue-preview-overlay" aria-hidden="true"><span class="gue-preview-disc">▶</span><span>${esc(l.watch)}</span><small>1:28</small></span></button>`;
 const body=category?`<p class="gue-deck">${esc(l.categoryDesc)}</p><article class="gue-copy gue-category"><a href="${p(guePaths.article)}" aria-label="${esc(l.post)}">${pics}</a><h2><a href="${p(guePaths.article)}">${esc(l.post)}</a></h2><p>${esc(l.postDesc)}</p></article>`
  :`<figure class="gue-media" id="video" aria-label="${esc(l.film)}">${article?preview:''}${player}<figcaption class="gue-credit">${esc(l.audio)} · ${esc(l.subtitles)}<br>${esc(l.music)}: <a href="https://www.flowmusic.app/song/5432d79d-8da1-4e58-98cb-e1870808082d">Whispers of Truth</a> · Flow Music</figcaption></figure>
  ${article?`<div class="gue-copy">${l.p.map(x=>'<p>'+esc(x)+'</p>').join('')}</div>`:`<p class="gue-deck">${esc(l.deck)}</p><nav class="gue-chapters" aria-label="${esc(l.chapterHeading)}"><h2>${esc(l.chapterHeading)}</h2><ul>${l.chapters.map((x,i)=>`<li><a href="${clipUrl(time[i])}" data-gue-chapter="${time[i]}"><span class="gue-time">${Math.floor(time[i]/60)}:${String(time[i]%60).padStart(2,'0')}</span><span>${esc(x)}</span>${arrow}</a></li>`).join('')}</ul></nav>`}`;
 const blog=p('/ahmed-marie.html#blog'), film=p(guePaths.film), billet=p(guePaths.article);
 const foot=category?[[blog,l.back,book]]:article?[[film,l.videoLink,filmIcon],[blog,l.back,book]]:[[billet,l.shortPost,book],[p('/films/#films-explore'),l.films,filmIcon]];
 const file=p(guePaths[kind]).slice(1)+'index.html';
 const html=`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203b33"><title>${esc(title)}</title><link rel="canonical" href="${canonical}"><meta name="description" content="${esc(description)}"><meta name="author" content="Ahmed Marie"><meta name="robots" content="max-image-preview:large, max-video-preview:-1"><link rel="icon" href="/favicon-tectonique.png">
 <meta property="og:url" content="${canonical}"><meta property="og:type" content="${ogType}"><meta property="og:locale" content="${l.dateLocale}"><meta property="og:site_name" content="${esc(l.series)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${abs(cover)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(coverAlt)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${abs(cover)}"><meta name="twitter:image:alt" content="${esc(coverAlt)}">
 <script type="application/ld+json">${enc({'@context':'https://schema.org','@graph':schema})}</script>
 <link rel="stylesheet" href="/site-nav.css?v=20261212-menu-compact"><script type="module" src="/site-nav.js?v=20261212-menu-compact"></script><link rel="stylesheet" href="/assets/navigation-editoriale.css?v=3"><link rel="stylesheet" href="${asset}gue.css?v=locales"><link rel="stylesheet" href="/assets/films/lecteur.css?v=3"><script type="module" src="/assets/films/lecteur.js?v=episode-film1"></script>${category?'':`<script type="module" src="${asset}${article?'preview':'chapters'}.js"></script>`}</head>
 <body>${nav}<main class="gue${kind==='film'?' gue-watch':''}"><header class="gue-header"><p class="gue-eyebrow"><a href="${category?blog:p(guePaths.category)}">${esc(category?l.blog:l.category)}</a></p><h1>${esc(title)}</h1>${article?`<p class="gue-date">Ahmed Marie · <time datetime="${date}">${l.date}</time></p>`:''}</header>${body}${editorial(l.more,foot)}</main></body></html>`;
 return localizedFooter(injectLegal(html,file),lang);
}
export function localGueCatalogueCard(lang){
 const l=labels[lang], path=langPath(lang,guePaths.film), blog=langPath(lang,guePaths.article);
 return `<article class="films-card" data-film-category="write" data-film-slug="ecrire-puis-corriger"><a href="${path}" class="films-card-art" aria-label="${esc(l.watch)}"><img src="${thumb}" alt="${esc(l.frames)}" width="960" height="540" loading="lazy" decoding="async"><span class="films-duration">${esc(l.native)} · 1:28</span></a><div class="films-card-copy"><p class="films-kicker">${esc(l.filmCategory)}</p><h3><a href="${path}">${esc(l.film)}</a></h3><p class="films-card-summary">${esc(l.deck)}</p><nav class="contact-feature contact-feature--stacked films-card-link" aria-label="${esc(l.more)}"><a href="${path}">${filmIcon}<span>${esc(l.watch)}</span>${arrow}</a><a href="${blog}" data-film-billet>${book}<span>${esc(l.shortPost)}</span>${arrow}</a></nav></div></article>`;
}
export function localGueBlogLinks(lang){
 const l=labels[lang];
 return editorial(l.category,[[langPath(lang,guePaths.article),l.post,book],[langPath(lang,guePaths.category),l.category,book]]);
}
