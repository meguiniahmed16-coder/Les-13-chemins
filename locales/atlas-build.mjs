import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

// Only visible copy is translated. Keep the original marker ids, filters and chapter links.
const copy=`Atlas des personnages|Character atlas|Atlas de personajes
Les cartes du récit|Story maps|Mapas del relato
Suivez le voyage d’Ahmed Marie et découvrez les 400 personnages de La tectonique des âmes.|Follow Ahmed Marie’s journey and meet the 400 characters of The Tectonics of Souls.|Sigue el viaje de Ahmed Marie y conoce a los 400 personajes de La tectónica de las almas.
La Tectonique des âmes|The Tectonics of Souls|La tectónica de las almas
La tectonique des âmes|The Tectonics of Souls|La tectónica de las almas
Cartes —|Maps —|Mapas —
63 repères|63 landmarks|63 lugares
Revenir au voyage · Les Treize Chemins|Back to the journey · The Thirteen Paths|Volver al viaje · Los Trece Caminos
Suivre le chemin de l’atelier|Follow the workshop trail|Seguir el camino del taller
Cartes du récit|Story maps|Mapas del relato
Les chemins|The paths|Los caminos
Viens, j’ai quelqu’un à te présenter|Come and meet someone|Ven, quiero presentarte a alguien
Rechercher un lieu|Find a place|Buscar un lugar
Nom, ville, code…|Name, town, code…|Nombre, ciudad, código…
Étape du récit|Stage of the story|Etapa del relato
Toutes les étapes du récit|All stages|Todas las etapas
Voir tous les lieux|Show all places|Ver todos los lugares
Carte interactive zoomable|Interactive map with zoom|Mapa interactivo con zoom
Les lieux du récit|Places in the story|Lugares del relato
Chaque lieu ouvre une page du voyage.|Each place opens a page of the journey.|Cada lugar abre una página del viaje.
Sélectionnez un repère sur la carte ou dans le répertoire.|Choose a marker on the map or in the directory.|Elige un punto del mapa o del directorio.
Les points sont parfois des centres de communes. Aucun trait n'est présenté comme une trace GPS réelle.|Some markers show town centres. Lines do not represent GPS tracks.|Algunos puntos indican centros urbanos. Las líneas no representan rutas GPS reales.
Repères documentaires du récit. Fond de carte en ligne requis.|Story locations. The map requires an internet connection.|Lugares del relato. El mapa requiere conexión a internet.
Repère de découverte. Les textes, les noms de personnes et les détails privés ne figurent pas dans cette édition.|Explore this place. Private details are omitted.|Explora este lugar. Se omiten los datos privados.
centre de localité approximatif|approximate town centre|centro aproximado de la localidad
repères affichés sur|markers shown out of|puntos visibles de
niveau |level |nivel\x20
Précision|Location accuracy|Precisión
Repère|Marker|Referencia
Carnet de quête|Quest journal|Diario de búsqueda
MOYENS|RESOURCES|RECURSOS
OBSTACLES|OBSTACLES|OBSTÁCULOS
Mission :|Mission|Misión
trésors découverts · progression commune avec le plateau|treasures found · progress shared with the board|tesoros encontrados · progreso compartido con el tablero
Explorer le niveau|Explore this level|Explorar el nivel
Revoir l’épreuve|Revisit the challenge|Volver a la prueba
Gagner ce trésor|Win this treasure|Conseguir este tesoro
Étape suivante|Next stage|Siguiente etapa
Exploration littéraire, sans géolocalisation de trésor réel. Les découvertes sont des étapes symboliques du récit.|This literary journey follows symbolic milestones in the story. There is no physical treasure to find.|Este recorrido literario sigue los hitos simbólicos del relato. No hay un tesoro físico que buscar.
Piste du niveau|Clue for level|Pista del nivel
Lire le passage associé à ce niveau|Read the passage for this level|Leer el fragmento de este nivel
Treize chemins · treize trésors à découvrir|Thirteen paths · thirteen treasures to find|Trece caminos · trece tesoros por descubrir
Étape |Stage |Etapa\x20
trésors|treasures|tesoros
 points| points| puntos
Tirer un personnage au hasard|Meet a random character|Conocer a un personaje al azar
Touchez le nuage pour rencontrer un personnage.|Tap the cloud to meet a character.|Toca la nube para conocer a un personaje.
Chargement du nuage…|Loading the cloud…|Cargando la nube…
Le nuage n’a pas pu se charger.|Could not load the cloud.|No se pudo cargar la nube.
Réessayer|Try again|Reintentar
Le texte n’a pas pu se charger.|Could not load the text.|No se pudo cargar el texto.
Votre rencontre|Your encounter|Tu encuentro
Relancer le nuage|Shuffle the cloud|Volver a mezclar la nube
Chapitres |Chapters |Capítulos\x20
Chapitre |Chapter |Capítulo\x20
Dans le livre|In the book|En el libro
Chargement du texte…|Loading…|Cargando…
Sa continuité|Continuity profile|Ficha de continuidad
Une ville ou un personnage|Town or character|Ciudad o personaje
Chargement de l’atlas…|Loading the atlas…|Cargando el atlas…
Répertoire de l’atlas|Atlas directory|Directorio del atlas
Carte des rencontres. Les flèches déplacent la carte.|Map of encounters. Use the arrow keys to move.|Mapa de encuentros. Usa las flechas para desplazarte.
Fermer le nuage|Close cloud|Cerrar la nube
Agrandir la carte|Zoom in|Acercar
Réduire la carte|Zoom out|Alejar
Recentrer|Recenter|Centrar
Lieu non précisé dans le chapitre|Place not specified in the chapter|Lugar sin precisar en el capítulo
Salon de l’adaptation|Lounge in the adaptation|Salón de la adaptación
Personnages du chapitre |Characters in chapter |Personajes del capítulo\x20
Nom, ville ou numéro…|Name, town or number…|Nombre, ciudad o número…
Tout le chapitre|Entire chapter|Todo el capítulo
Dans cette scène|In this scene|En esta escena
Les personnages que vous ne connaissez pas encore|Characters you have yet to meet|Personajes que aún no conoces
Choisir une ville|Choose a town|Elige una ciudad
 et environs| and surroundings| y alrededores
Choisir parmi |Choose from |Elige entre\x20
voir les personnages|view characters|ver personajes
Aucun personnage ni lieu trouvé.|No matching characters or places.|No se encontraron personajes ni lugares.
Lieux du récit|Places in the story|Lugares del relato
L’atlas n’a pas pu être chargé.|Could not load the atlas.|No se pudo cargar el atlas.
Carte des personnages|Character map|Mapa de personajes
 personnage| character| personaje
 résultat| result| resultado
Personnages|Characters|Personajes
Fermer ×|Close ×|Cerrar ×
 · Continuité| · Continuity profile| · Ficha de continuidad
 · Dans le récit| · In the story| · En el relato
Personnage du jeu|Game character|Personaje del juego
Écrire à |Write to |Escribir a\x20
'Discussion'|'Conversation'|'Conversación'
Ouverture de la discussion…|Opening conversation…|Abriendo la conversación…
La discussion n’a pas pu s’ouvrir.|Could not open the conversation.|No se pudo abrir la conversación.
Inviter |Invite |Invitar a\x20
 dans le salon| to the lounge| al salón
En savoir plus sur |Read more about |Más información sobre\x20
Son interaction dans le récit|Role in the story|Papel en el relato
Chargement du portrait…|Loading profile…|Cargando ficha…
Au fil des rencontres|Connections|Encuentros relacionados
Le portrait n’a pas pu être chargé.|Could not load the profile.|No se pudo cargar la ficha.
Chargement des personnages…|Loading characters…|Cargando personajes…
Les personnages n’ont pas pu être chargés.|Could not load the characters.|No se pudieron cargar los personajes.
Conversation imaginée à partir de sa continuité. Le fil reste dans cet onglet.|An imagined conversation based on this profile. The conversation stays in this tab.|Conversación imaginada a partir de esta ficha. El hilo se guarda en esta pestaña.
Échange avec |Chat with |Conversación con\x20
Ton message…|Your message…|Tu mensaje…
Ton message à |Your message to |Tu mensaje para\x20
Réponse en cours…|Writing a reply…|Escribiendo una respuesta…
Envoyer|Send|Enviar
La connexion a été interrompue. Ton message est prêt à être renvoyé.|Connection lost. Your message is ready to resend.|Se perdió la conexión. Puedes volver a enviar tu mensaje.
L’odeur du bois · Carte de l’atelier|The Scent of Wood · Workshop map|El aroma de la madera · Mapa del taller
D’un atelier à l’autre|From one workshop to the next|De un taller a otro
J’ai commencé à façonner le bois à Poitiers. L’atelier a ensuite changé de lieu, jusqu’à prendre la mer.|I started working with wood in Poitiers. My workshop moved several times and eventually went to sea.|Empecé a trabajar la madera en Poitiers. El taller fue cambiando de lugar hasta hacerse a la mar.
Les premiers gestes. C’est là que j’apprends à façonner le bois.|My first steps. This is where I learn to work with wood.|Los primeros gestos. Aquí aprendo a trabajar la madera.
Les Pyrénées|The Pyrenees|Los Pirineos
Je repars sur les chemins et poursuis la route jusqu’à La Rochelle.|I set out again and follow the road to La Rochelle.|Retomo el camino y sigo hasta La Rochelle.
Mon bateau devient mon atelier. Le naufrage du Marucca met fin à ce premier atelier.|My boat becomes my workshop. When the Marucca sinks, I lose that first workshop.|Mi barco se convierte en mi taller. El naufragio del Marucca pone fin a ese primer taller.
Aujourd’hui · Hors du manuscrit|Today · Beyond the manuscript|Hoy · Fuera del manuscrito
Ici, je recommence à façonner le bois. Cette reprise n’a pas encore trouvé sa place dans le texte.|Here I start working with wood again. That part of my story has yet to find its way into the book.|Aquí vuelvo a trabajar la madera. Esta vuelta al oficio aún no ha encontrado su lugar en el texto.
Les pièces des premiers chemins ont été offertes ou vendues. Elles appartiennent à cette histoire ; la boutique présente les créations disponibles aujourd’hui.|The early pieces were gifts or have been sold. They are part of this story. The shop shows what is available today.|Las primeras piezas se regalaron o se vendieron. Forman parte de esta historia. La tienda muestra las creaciones disponibles hoy.
Revenir au récit|Return to the story|Volver al relato
Découvrir L’odeur du bois|Discover The Scent of Wood|Descubrir El aroma de la madera
Entrer dans le salon|Enter the lounge|Entrar en el salón
Voir Poitiers sur la carte|See Poitiers on the map|Ver Poitiers en el mapa
Voir La Rochelle sur la carte|See La Rochelle on the map|Ver La Rochelle en el mapa
Voir Hyères sur la carte|See Hyères on the map|Ver Hyères en el mapa`;
const stages={
 en:['Ferney-Voltaire / Prévessin-Moëns','La Roche-sur-Foron','Barcelona','Sarajevo · Arrival','Paris — overview','Paris — Rue Pierre Leroux','From Paris to Poitiers','The Loire crossroads','From the Gironde to the Basque Country','From the Camino del Norte to the Camino Francés','Towards Santiago and Fisterra','Returns and the second walk','La Rochelle, the streets and the sea'],
 es:['Ferney-Voltaire / Prévessin-Moëns','La Roche-sur-Foron','Barcelona','Sarajevo · La llegada','París — vista general','París — calle Pierre Leroux','De París a Poitiers','La encrucijada del Loira','De la Gironda al País Vasco','Del Camino del Norte al Francés','Hacia Santiago y Fisterra','Los regresos y la segunda caminata','La Rochelle, la calle y el mar']
};
const missions={
 en:`Staying together|Find Les Marmousets|Mustapha’s presence|Separation and humiliation
The first departure|Find the starting point|Legs, a Walkman, music and humour|Speed, pursuit and the road
An unfamiliar city|Find Michel in the square|Encounters and resourcefulness|Thieves and loneliness
The sky closed in|Discover Sarajevo on arrival|Brotherhood|Shock, cold and landmines
Friendship renewed|Reach Place des Fêtes|Humour and a shared understanding|Nights of excess
The alchemist|Explore Rue Pierre Leroux|Tenderness|Grief put on hold
The fruits of the butterflies|Reach Chartres|Prayer and hospitality|Hunger and nightfall
An outstretched hand|Find Onzain|Choosing to put down the hatchet|Anger
The pages of Contis|Reach Contis-Plage|Pen and paper|Hunger and heat
The medals|Find Logroño|Prayer and José Luis|Rejection and exhaustion
A prayer in two voices|Reach Santiago|Two tents and a prayer|A storm and desire
The deadwood ring|Find Estella|Tools and woodworking|Slopes and the cart
The keys to the Marucca|Reach La Rochelle|Raphaël and Jean|Discouragement and gales`,
 es:`Seguir juntos|Encontrar Les Marmousets|La presencia de Mustapha|La separación y la humillación
La primera partida|Encontrar el punto de partida|Las piernas, el walkman, la música y el humor|La velocidad, la persecución y la carretera
La ciudad desconocida|Encontrar a Michel en la plaza|Los encuentros y el ingenio|Los ladrones y la soledad
El cielo se cerró|Descubrir Sarajevo al llegar|La fraternidad|El estupor, el frío y las minas
La amistad recuperada|Llegar a la Place des Fêtes|El humor y la complicidad|Las noches de excesos
El alquimista|Explorar la calle Pierre Leroux|La ternura|El duelo aplazado
Los frutos de las mariposas|Llegar a Chartres|La oración y la hospitalidad|El hambre y la noche
La mano tendida|Encontrar Onzain|Decidir soltar el hacha|La ira
Las páginas de Contis|Llegar a Contis-Plage|La pluma y la escritura|El hambre y el calor
Las medallas|Encontrar Logroño|La oración y José Luis|El rechazo y el agotamiento
La oración a dos voces|Llegar a Santiago|Dos tiendas de campaña y una oración|La tormenta y el deseo
El anillo de madera muerta|Encontrar Estella|Las herramientas y la talla de madera|Las cuestas y el carro
Las llaves del Marucca|Llegar a La Rochelle|Raphaël y Jean|El desánimo y las ráfagas de viento`
};
const scenes={
 en:['Get Your Markers Ready!','From One Pavement to the Other','The border','Making her laugh','The traitor','Péguy’s path'],
 es:['¡Preparad los rotuladores!','De una acera a otra','La frontera','Hacerla reír','El traidor','El camino de Péguy']
};
const captions={
 en:['They meet at République metro station. The passage names no other stations.','The furniture lift takes everything down, across the street and back up the opposite building. The line links the two addresses approximately.','A flight to Gaziantep, then a bus to Kilis. The journey continues through fields towards Syria. The precise crossing is not shown.','Father and daughter watch the match on television. They see the Stade de France on screen and never go there.','After the separation the narrator moves to Rue de Plaisance, returning to Rue Vaneau as his income increases. The lounge is a fictional setting with no assigned address.','The walk crosses the Chevreuse Valley. The chapel and houses have no precise locations here. Chartres is the destination. This passage ends before the arrival.'],
 es:['La cita es en el metro République. El pasaje no nombra las demás estaciones.','Las pertenencias bajan en un montamuebles, cruzan la calle y suben al edificio de enfrente. La línea une ambas direcciones de forma aproximada.','Vuelo a Gaziantep y luego autobús hasta Kilis. El viaje sigue por los campos hacia Siria. No se indica el punto exacto del cruce.','El padre y su hija ven el partido en televisión. El Stade de France aparece en pantalla. No se desplazan hasta allí.','Tras la separación, el narrador se instala en la calle de Plaisance y vuelve a la calle Vaneau al aumentar sus ingresos. El salón de la adaptación no tiene una dirección asignada.','La marcha atraviesa el valle de Chevreuse. No se indica la ubicación exacta de la capilla ni de las casas. Chartres es el destino. El fragmento termina antes de la llegada.']
};
export async function publishAtlas(root,output,lang,snapshot){
 const en=lang==='en',base='/'+lang+'/',dir=join(output,lang);
 await mkdir(dir,{recursive:true});
 const source=file=>readFile(join(root,file),'utf8');
 for(const key of ['repertoire','continuites']){
  const json=gunzipSync(await readFile(join(root,'locales','atlas-'+key+'-'+lang+'.json.gz')));
  const records=JSON.parse(json);
  if((records.people?.length??Object.keys(records).length)!==400)throw Error('Incomplete atlas '+lang);
  await writeFile(join(dir,'atlas-'+key+'.json'),json);
 }
 const entries=copy.split('\n').map(s=>s.split('|')).sort((a,b)=>b[0].length-a[0].length);
 function translated(text){
  for(const [fr,english,spanish] of entries)text=text.replaceAll(fr,en?english:spanish);
  return text;
 }
 for(const file of ['atlas-carte.js','atlas-personnages.js','atlas-rencontre.js','atlas-discussion.js']){
  const src=await source(file);
  // Limit substitutions to literals. Keep selectors, function names and URL parameters intact.
  let localized=src.replace(/'[^'\n]*'|`[^\x60]*`/g,s=>translated(s))
   .replaceAll("'/atlas-", "'"+base+"atlas-").replaceAll("'/carte", "'"+base+"carte")
   .replaceAll('src="atlas-territoires.svg"','src="/atlas-territoires.svg"')
   .replaceAll("from './atlas-chat-client.js'","from '/atlas-chat-client.js'")
   .replaceAll('/salon-invite.html?ouvrir=', '/salon-invite.html?cinemalang='+lang+'&ouvrir=');
  await writeFile(join(dir,file),localized);
 }
 const data=JSON.parse((await source('chemins-en-cours-data.js')).replace(/^.*?=\s*/,'').trim().replace(/;$/,''));
 data.scenes.forEach((s,i)=>s.title=scenes[lang][i]);
 Object.values(data.routes).forEach((r,i)=>{
  r.caption=captions[lang][i];
  for(const p of r.points)if(p[0]==='Vallée de Chevreuse')p[0]=en?'Chevreuse Valley':'Valle de Chevreuse';
 });
 await writeFile(join(dir,'chemins-en-cours-data.js'),'globalThis.TreizeUpcomingData='+JSON.stringify(data)+';');
 const nav=snapshot.match(/<nav\b[^>]*class="[^"]*site-nav[^"]*"[^>]*>[\s\S]*?<\/nav>/)[0];
 let html=await source('carte.html');
 html=translated(html.replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/,'<!--atlas-nav-->'))
  .replace('<html lang="fr"','<html lang="'+lang+'"').replace('fr_FR',en?'en_US':'es_ES')
  .replace(/LEVELS=\[.*?\],AUTHOR=/,'LEVELS='+JSON.stringify(stages[lang])+',AUTHOR=')
  .replace(/const MISSIONS=\[.*?\];/,'const MISSIONS='+JSON.stringify(missions[lang].split('\n').map(s=>s.split('|')))+';')
  .replace(/(src|href)="((?:atlas-personnages|atlas-carte|atlas-rencontre|atlas-discussion|chemins-en-cours-data)\.js)/g,'$1="'+base+'$2')
  .replace(/(src|href)="([a-z][a-z-]+\.(?:css|js))/g,'$1="/$2')
  .replaceAll('href="/carte.html?', 'href="'+base+'carte/?')
  .replaceAll('jeu.html?',base+'jeu/?').replaceAll('href="/jeu.html"','href="'+base+'jeu/"').replaceAll('href="jeu.html"','href="'+base+'jeu/"')
  .replaceAll('href="lecture.html?', 'href="'+base+'lecture/?').replaceAll('href="/salon-invite.html"','href="/salon-invite.html?cinemalang='+lang+'"')
  .replaceAll('href="/l-odeur-du-bois.html"','href="'+base+'l-odeur-du-bois/"')
  .replaceAll('Barcelone','Barcelona').replaceAll('Saint-Jacques-de-Compostelle','Santiago de Compostela')
  .replace(/<meta (name="description"|property="og:description"|name="twitter:description") content="[^"]*">/g,'<meta $1 content="'+(en?'Follow Ahmed Marie’s journey through 63 landmarks and meet 400 characters from The Tectonics of Souls.':'Sigue el viaje de Ahmed Marie a través de 63 lugares y conoce a los 400 personajes de La tectónica de las almas.')+'">')
  .replace(/<meta (property="og:image:alt"|name="twitter:image:alt") content="[^"]*">/g,'<meta $1 content="'+(en?'A traveller and illustrated maps':'Un viajero y mapas ilustrados')+'">')
  .replace('<!--atlas-nav-->',()=>nav)
  .replace('</head>','<link rel="stylesheet" href="/site-nav.css?v=salon-2"><script type="module" src="/translations-nav.js"></script><link rel="stylesheet" href="/assets/noel/noel.css?v=site4"><script defer src="/assets/noel/noel-site.js?v=site5"></script></head>');
 return html;
}
