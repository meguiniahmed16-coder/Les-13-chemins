import test from 'node:test';
import assert from 'node:assert/strict';
import {filmSlug,getFilmSource,isShortTikTok} from './assets/films/platforms.mjs';
import {filmDayLabel,parisScheduleInput,fromParisScheduleInput,canonicalPublishAt} from './assets/films/film-dates.mjs';
import {catalogue,watch,videoSitemap,filmsAssets} from './films-build.mjs';
import {films} from './films-data.mjs';

test('normalise les liens de réseaux utilisés dans la vidéothèque',()=>{
 const yt=getFilmSource('https://youtu.be/yELjP3Mt8ew?is=4AHKkbp0SG8VhTe8');
 assert.equal(yt.url,'https://www.youtube.com/watch?v=yELjP3Mt8ew');
 assert.equal(yt.embed,'https://www.youtube-nocookie.com/embed/yELjP3Mt8ew?rel=0');
 assert.equal(yt.vertical,false);
 assert.equal(getFilmSource('https://www.youtube.com/shorts/yELjP3Mt8ew').vertical,true);
 const ig=getFilmSource('https://www.instagram.com/reel/DgrsYOuI7lX/?dmpr=MTZodWdkbHIzdmw3cA==');
 assert.equal(ig.embed,'https://www.instagram.com/reel/DgrsYOuI7lX/embed/');
 assert.equal(getFilmSource('https://www.tiktok.com/@ahmed.marie26/video/7716168296189676833?lang=fr').embed,
              'https://www.tiktok.com/player/v1/7716168296189676833?autoplay=0&loop=0');
 assert.ok(isShortTikTok('https://vm.tiktok.com/ZGd4a5SfD/'));
});
test('refuse les liens hors plateformes et les URL ambiguës',()=>{
 for(const bad of ['https://youtube.com.example.org/watch?v=yELjP3Mt8ew','https://youtube.com@evil.example/watch?v=yELjP3Mt8ew','http://youtu.be/yELjP3Mt8ew','javascript:alert(1)','https://www.youtube.com/@chaine','https://www.tiktok.com:8001/@pro/video/7716168296189676833','https://www.instagram.com/explore/','https://www.instagram.com/reel/%3Cscript%3E','https://youtu.be/yELjP3Mt8ew/p'])assert.equal(getFilmSource(bad),null,bad);
 assert.equal(isShortTikTok('https://vt.tiktok.com.example.org/ZGd4a5SfD/'),false);
 assert.equal(filmSlug('../test'),false);
 assert.equal(filmSlug('du-film-au-jeu-puis-au-recit'),true);
});
test('la démo ordinateur est indexée séparément de la cinématique',()=>{
 const f=films.find(f=>f.yt==='yELjP3Mt8ew');
 assert.ok(f);
 assert.match(catalogue(),/data-film-slug="du-film-au-jeu-puis-au-recit"/);
 assert.match(watch(f),/youtube-nocookie.com\/embed\/yELjP3Mt8ew/);
 assert.match(watch(f),/data-film-game data-game-src="\/jeux\/demenagement\/index\.html"/);
 assert.match(watch(f),/<span>Jouer<\/span>/);
 assert.match(videoSitemap(),/films\/du-film-au-jeu-puis-au-recit\//);
 assert.ok(films.some(f=>f.slug==='le-demenagement'));
});

test('rend la date des cartes SSR et de la fiche en français',()=>{
 const film=films.find(f=>f.yt==='yELjP3Mt8ew');
 assert.match(catalogue(),/<time datetime="2026-12-08">8 décembre 2026<\/time>/);
 assert.match(watch(film),/<time datetime="2026-12-08">8 décembre 2026<\/time>/);
 assert.equal(filmDayLabel('2025-02-29'),'');
 assert.equal(filmDayLabel('2024-02-29'),'29 février 2024');
});
test('convertit l’heure de Paris été et hiver; protège les créneaux de changement d’heure',()=>{
 assert.equal(fromParisScheduleInput('2026-12-08T13:00').publishAt,'2026-12-08T12:00:00.000Z');
 assert.equal(fromParisScheduleInput('2027-06-08T13:00').publishAt,'2027-06-08T11:00:00.000Z');
 assert.equal(parisScheduleInput('2026-12-08T12:00:00.000Z'),'2026-12-08T13:00');
 assert.ok(fromParisScheduleInput('2027-03-28T02:30').error);
 assert.ok(fromParisScheduleInput('2027-10-31T02:30').error);
 assert.equal(canonicalPublishAt('2026-02-30T12:00:00.000Z'),'');
});

test('les deux cinématiques ont chacune un lecteur, une transcription et une carte de partage',()=>{
 const listing=catalogue(), xml=videoSitemap();
 for(const slug of ['ahmed-numerique','ouverture-du-salon']){
  const film=films.find(item=>item.slug===slug);
  const html=watch(film), url='https://tectonique-des-ames.com/films/'+slug+'/';
  const video=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.ok(listing.includes('data-film-slug="'+slug+'"'));
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
  assert.ok(html.includes('<video src="/assets/films/'+film.localVideo+'"'));
  assert.ok(html.includes('data-film-share'));
  assert.doesNotMatch(html,/undefined|instagram\.com\/reel\//);
  assert.equal(video['@type'],'VideoObject');
  assert.equal(video.url,url);
  assert.equal(video.contentUrl,'https://tectonique-des-ames.com/assets/films/'+film.localVideo);
  assert.ok(video.transcript.includes(film.transcript[0]));
  assert.equal(video.image.caption,film.alt);
  assert.deepEqual([video.image.width,video.image.height],[1200,630]);
  assert.equal(video.image.contentUrl,'https://tectonique-des-ames.com/assets/films/'+slug+'-partage.jpg');
  assert.ok(html.includes('property="og:image" content="'+video.image.contentUrl+'"'));
  assert.ok(html.includes('name="twitter:image" content="'+video.image.contentUrl+'"'));
  assert.ok(xml.includes('<loc>'+url+'</loc>'));
  assert.ok(xml.includes('<video:content_loc>'+video.contentUrl+'</video:content_loc>'));
 }
});

test('la présentation mène directement au double et le film du Salon à l’entrée invité',()=>{
 const ahmed=films.find(f=>f.slug==='ahmed-numerique'), salon=films.find(f=>f.slug==='ouverture-du-salon');
 assert.equal(ahmed.localVideo,'ahmed-numerique-cartesia.mp4');
 assert.match(watch(ahmed),/entree=guide&amp;intro=terminee#conversationSection/);
 assert.match(watch(salon),/href="\/salon-invite.html"/);
});

test('le lecteur est réservé aux fichiers locaux et conserve les commandes sans JavaScript',async()=>{
 const {readFile}=await import('node:fs/promises');
 const intro=await readFile(new URL('./ahmed-marie.html',import.meta.url),'utf8');
 const assets=['assets/films/lecteur.css','assets/films/lecteur.js'];
 for(const path of assets){
  assert.ok(filmsAssets.includes(path));
  assert.ok(intro.includes('/'+path+'?'));
  assert.ok(!catalogue().includes('/'+path));
 }
 for(const film of films){
  const html=watch(film);
  for(const path of assets) assert.equal(html.includes('/'+path+'?'),!!film.localVideo,film.slug);
  assert.equal(html.includes('data-lecteur-film'),!!film.localVideo,film.slug);
  if(!film.localVideo) continue;
  assert.ok(html.includes('data-duration="'+film.seconds+'"'));
  assert.equal((html.match(/<video /g)||[]).length,1);
  assert.ok(html.includes('src="/assets/films/'+film.localVideo+'" controls playsinline preload="none"'));
  assert.doesNotMatch(html,/<video [^>]+autoplay/);
 }
 const dialog=intro.match(/<dialog id="ahmed-film"[\s\S]+?<\/dialog>/)[0];
 assert.match(dialog,/data-skip/);
 assert.match(dialog,/data-lecteur-film/);
 assert.match(dialog,/<video controls playsinline preload="none" data-src=/);
 assert.doesNotMatch(dialog,/<video [^>]*\ssrc="/);
});


test('film du deuxième épisode : lecteur portrait, fiche vidéo et accès éditoriaux',()=>{
 const f=films.find(f=>f.slug==='un-double-numerique'), html=watch(f), xml=videoSitemap();
 assert.match(html,/<div class="films-player films-player--vertical films-player--native" data-lecteur-film/);
 assert.match(html,/poster="\/assets\/films\/un-double-numerique-poster\.webp"/);
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
 assert.equal(data['@type'],'VideoObject');
 assert.equal(data.contentUrl,'https://tectonique-des-ames.com/assets/films/un-double-numerique.mp4');
 assert.equal(data.duration,'PT3M52S');
 assert.match(xml,/<loc>https:\/\/tectonique-des-ames\.com\/films\/un-double-numerique\/<\/loc>/);
 assert.match(html,/créé avec Flow Music/);
 const intro=watch(films.find(f=>f.slug==='ahmed-numerique'));
 assert.match(intro,/data-episode-film-cta[^>]*><a href="\/films\/un-double-numerique\//);
});
