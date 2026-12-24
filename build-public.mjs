import {publishPerformance} from './performance-build.mjs';
import {filmsAssets,publishFilms} from './films-build.mjs';
import {episodeFilmMedia,publishEpisodeFilmMedia} from './film-media-build.mjs';
import {publishFilmReturns} from './film-returns-build.mjs';
import {buildDeparture} from './scripts/build-depart.mjs';
import {salonLectures} from './scripts/salon-lectures.mjs';
import {buildSalonVoices} from './scripts/build-salon-voices.mjs';
import {buildSalonAssets} from './scripts/build-salon-assets.mjs';
import {buildIncarnations} from './scripts/build-incarnations.mjs';
import {buildMakehuman} from './scripts/build-makehuman.mjs';
import {buildAccueilDuo} from './scripts/build-duo-accueil.mjs';
import {buildIntroOriginalAssets} from './scripts/build-intro-original-assets.mjs';
import { copyFile, cp, lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import {termsFile} from './bois/conditions.mjs';
import {injectLegal} from './legal-build.mjs';
import { injectAnalytics } from './site-analytics-build.mjs';
import {publishEngagement} from './engagement-build.mjs';
import {publishReturnNavigation} from './site-return-build.mjs';
import { injectSharedNavigation } from './site-nav-build.mjs';
import {salonDirectory} from './salon-directory.mjs';
import {characterDirectory} from './atlas-dialogues-data.mjs';
import {canonicalizeSource} from './site-origin-build.mjs';
import {publishChristmas} from './noel-build.mjs';
import {checkPublicModules} from './scripts/check-public-modules.mjs';

import {injectPoche,pochePages} from './poche-build.mjs';

const root = fileURLToPath(new URL('./', import.meta.url));
const output = join(root, 'dist');
// Production must not reuse a stale 3D hand mesh or a stale pre-bundled animation.
// Regenerate, verify grip geometry, and bundle the playable scene before copying it to dist/.
const run = promisify(execFile);
for (const args of [
  ['--test','scripts/check-public-modules.test.mjs','editor-access.test.mjs','double-admin-src/document-stats.test.mjs','bois/commerce.test.mjs','bois/don.test.mjs','bois/vente-associee.test.mjs','membres/guest-visit.test.mjs'],
  ['--test','membres/member.test.mjs','membres/espace-publication.test.mjs','membres/carnet.test.mjs','membres/companion-gift.test.mjs','membres/journey.test.mjs','membres/salon.test.mjs','membres/salon-dictee.test.mjs','membres/salon-voice.test.mjs','membres/studio-icon-nav.test.mjs'],
  ['--test','membres/salon-sky-meeting.test.mjs','membres/salon-conversation.test.mjs','membres/salon-conversation-audio.test.mjs','membres/voice-conversation.test.mjs','membres/voice-proxy.test.mjs'],
  ['--test','membres/salon-rail.test.mjs'],
  ['--test','membres/salon-unified-hud.test.mjs','membres/v27/plateau-bois.test.mjs','scripts/salon-lectures.test.mjs'],
  ['--test','membres/salon-ergonomie.test.mjs'],
  ['--test','membres/salon-menu.test.mjs'],
  ['--test','membres/salon-call58.test.mjs'],
  ['--test','membres/salon-entry60.test.mjs'],
  ['--test','membres/incarnations-dialog.test.mjs','membres/v27/reference-groom.test.mjs'],
  ['--test','double-admin.test.mjs','double-voice.test.mjs','double-notifications.test.mjs','rich-blog.test.mjs','blog-share.test.mjs','public-editorial.test.mjs','double-archives.test.mjs','journal-admin-api.test.mjs','journal-edition-api.test.mjs','continuity-admin-api.test.mjs','podcast-api.test.mjs','menu-admin-api.test.mjs','content-admin-api.test.mjs','editorial-placements.test.mjs','films-manager.test.mjs','film-returns.test.mjs','mars-wiki-api.test.mjs'],
  ['build-double-admin.mjs'],
  ['--test', 'site-analytics.test.mjs', 'engagement.test.mjs', 'editorial-style.test.mjs', 'site-nav.test.mjs', 'site-return.test.mjs', 'site-custom-menus.test.mjs', 'site-origin.test.mjs', 'soutien.test.mjs'],
  ['--test', 'netlify/coin-psg/data.test.mjs'],
  ['build-a410-3d.mjs'],
  ['build-yoyo-hands.mjs'],
  ['--test','membres/intro-opening.test.mjs','membres/intro-seat-contact.test.mjs','membres/intro-flow.test.mjs','membres/intro-startup.test.mjs','membres/intro-arrival.test.mjs','membres/studio-assets.test.mjs','membres/studio-inspection.test.mjs','membres/studio-inspection-geometry.test.mjs','membres/salon-inspection.test.mjs','membres/v27/salon-runtime.test.mjs','membres/v27/salon-tourne-disque.test.mjs','membres/v27/intro-finale.test.mjs','membres/intro-bubbles.test.mjs','membres/intro-elevenlabs.test.mjs','membres/intro-dub-resume.test.mjs','membres/intro-dojo-director.test.mjs','membres/intro-dojo-wardrobe.test.mjs','membres/intro-dojo-ui.test.mjs','membres/arrival-personalization.test.mjs','membres/v27/cinema-ahmed.test.mjs','membres/intro-television.test.mjs','membres/intro-dojo-camera.test.mjs','membres/intro-film.test.mjs','membres/intro-sound.test.mjs','membres/intro-invitation-data.test.mjs','membres/v27/intro-invitation-scene.test.mjs'],
  ['--test','membres/intro-public.test.mjs','membres/atelier-face-fit.test.mjs','membres/atelier-armature-v3.test.mjs','membres/atelier-refonte-v4.test.mjs','membres/atelier-163-corrections.test.mjs'],
  ['scripts/build-intro-cinema.mjs'],
  ['--test', 'yoyo.test.mjs'],
  ['build-yoyo.mjs'],
  ['build-prison-3d-prototype.mjs'],
  ['--test', 'prison-3d-prototype.test.mjs', 'prison-3d-loading.test.mjs', 'prison-3d-visibility.test.mjs',
    'prison-3d-camera.test.mjs', 'prison-3d-arms.test.mjs', 'prison-3d-controls.test.mjs',
    'prison-3d-yoyo.test.mjs', 'prison-3d-spatial.test.mjs', 'prison-3d-balance.test.mjs', 'prison-3d-playthrough.test.mjs',
    'prison-3d-session.test.mjs', 'prison-outro.test.mjs', 'plateaux.test.mjs'],
  ['--test', 'bosnie-compagnon.test.mjs', 'bosnie-graphics.test.mjs'],
  ['build-bosnie-addon.mjs'],
  ['--test', 'sarajevo-cinema.test.mjs', 'sarajevo-crossing.test.mjs'],
  ['build-danse.mjs'],
  ['--test','danse-finale.test.mjs','danse-choreography.test.mjs','danse-embedded-assets.test.mjs','danse-preview-build.test.mjs'],
  ['build-manifestation.mjs'],
  ['--test', 'manifestation.test.mjs', 'manifestation-walk.test.mjs'],
  ['build-catalogne-3d.mjs'],
  ['--test', 'catalogne-3d.test.mjs'],
  ['build-cyrano.mjs'],
  ['--test', 'cyrano.test.mjs'],
  ['--test', 'cyrano-bd.test.mjs'],
  ['--check', 'rendezvous-plateau.js'],
  ['--test', 'rencontre-game.test.mjs'],
  ['--test', 'marmousets-art.test.mjs', 'marmousets-3d.test.mjs', 'marmousets-outro.test.mjs'],
  ['--test', 'a410-pixel-v2.test.mjs'],
  ['--test', 'catalogne-park-v2.test.mjs'],
  ['--test', 'ordre-lecture.test.mjs'],
  ['--test', 'chapitre1-flow.test.mjs'],
  ['--test', 'journey.test.mjs','performance.test.mjs'],
  ['--test', 'chemins-en-cours.test.mjs', 'stoppub-publication.test.mjs', 'atlas-personnages.test.mjs', 'atlas-rencontre.test.mjs','atlas-discussion.test.mjs','atlas-rencontres-ville.test.mjs'],
  ['--test', 'lecteur-chemins.test.mjs'],
  ['--test', 'libre-parcours.test.mjs'], // ensure optional challenges never award points
]) {
  let result;
  try {
    result=await run(process.execPath,args,{cwd:root,maxBuffer:4*1024*1024});
  } catch(error) {
    // Preserve the full failing test name and assertion in Actions logs rather
    // than only showing Node's truncated Error object (>10 kB of TAP output).
    if(error.stdout?.trim())console.error(error.stdout.trim());
    if(error.stderr?.trim())console.error(error.stderr.trim());
    throw new Error('Contrôle du build interrompu : '+args.join(' '));
  }
  if (result.stdout.trim()) console.log(result.stdout.trim());
  if (result.stderr.trim()) console.error(result.stderr.trim());
}
// Liste fermée : aucun autre document du dépôt n'est copié sur le site.
const publicFiles = [
  'le-projet.html', 'assets/projet.css',
  'podcast/index.html', 'podcast/rss.xml', 'assets/podcast/podcast.css', 'assets/podcast/player.js', 'assets/podcast/les-voix-du-chemin.jpg', 'assets/podcast/les-marmousets-partage.jpg', 'assets/podcast/les-marmousets.m4a', 'assets/podcast/un-double-numerique.mp3',
  'le-livre.html', 'auteur.html', 'extrait-chemin-de-compostelle.html', 'extrait-sarajevo.html', 'assets/livre.css', 'assets/lectures/lecture.css', 'assets/lectures/lecture.js', 'assets/lectures/san-salvador-louise-v1.mp3', 'assets/lectures/rue-vaneau-louise-v1.mp3', 'assets/lectures/rencontre-marianne-v1.mp3', 'assets/lectures/marmousets-marianne-v1.mp3', 'assets/lectures/barcelone-marianne-v1.mp3', 'assets/lectures/le-ciel-marianne-v1.mp3', 'assets/lectures/amitie-marianne-v1.mp3', 'assets/lectures/alchimiste-marianne-v1.mp3', 'assets/lectures/papillons-marianne-v1.mp3', 'assets/lectures/traitre-marianne-v1.mp3', 'assets/lectures/lycee-marianne-v1.mp3', 'assets/lectures/camarades-marianne-v1.mp3', 'assets/lectures/prison-marianne-v1.mp3', 'assets/lectures/cyrano-marianne-v1.mp3', 'assets/lectures/stoppub-marianne-v1.mp3', 'assets/lectures/frontiere-marianne-v1.mp3',
  'assets/lectures/louise.js', 'assets/lectures/louise-portrait-1080-v1.webp', 'assets/lectures/louise-gestes-1080-v1.webp',
  ...['alchimiste-marianne-v1', 'amitie-marianne-v1', 'barcelone-marianne-v1', 'camarades-marianne-v1', 'cyrano-marianne-v1', 'frontiere-marianne-v1', 'le-ciel-marianne-v1', 'lycee-marianne-v1', 'marmousets-marianne-v1', 'papillons-marianne-v1', 'prison-marianne-v1', 'rencontre-marianne-v1', 'rue-vaneau-louise-v1', 'san-salvador-louise-v1', 'stoppub-marianne-v1', 'traitre-marianne-v1'].map(name => `assets/lectures/louise-cues/${name}.json`),
  'assets/accueil/accueil-hero-480.webp', 'assets/accueil/accueil-hero-720.webp', 'assets/accueil/accueil-hero-1122.webp',
  ...Array.from({ length: 13 }, (_, index) => `assets/blog/visages/rencontre-${String(index + 1).padStart(2, '0')}.webp`),
  'blog/preparer-chemin-de-compostelle/index.html', 'blog/salon-3d/index.html', 'blog/podcast/les-marmousets/index.html', 'blog/podcast/un-double-numerique/index.html', 'assets/blog/compostelle.css',
  'blog/ou-demarre-le-voyage/index.html', 'assets/blog/ou-demarre-le-voyage.webp', 'assets/blog/ou-demarre-le-voyage-facebook.jpg', 'assets/blog/commentaires-voyage.js', 'assets/blog/voyage-stats.js',
  'membres/incarnations-dialog.js','membres/makehuman-catalog.js','membres/makehuman-groom.js','membres/v27/reference-groom.js',
  'membres/salon-conversation.js','membres/salon-conversation-audio.js',
  'assets/mosaique-complete/presentation-visages.css', 'assets/mosaique-complete/presentation-visages.js',
  ...Array.from({ length: 16 }, (_, index) => ['vignette', 'grand'].map(format => `assets/mosaique-complete/photo-${String(index).padStart(2, '0')}-${format}.webp`)).flat(),
  'assets/intro-sound/effervescence-intro.mp3','assets/intro-sound/foley.mp3','assets/intro-sound/room.mp3','assets/intro-sound/garden.mp3','assets/intro-sound/credits.txt',
  'atlas-personnages.js', 'atlas-discussion.js','atlas-chat-client.js', 'atlas-personnages.css', 'atlas-carte.js', 'atlas-rencontre.js', 'atlas-rencontre.css',
  'atlas-repertoire.json', 'atlas-continuites.json', 'atlas-territoires.svg',
  'journal/index.html','journal/inscription.html','journal-inscription.js','mentions-legales.html','confidentialite.html','retractation.html','retractation.js','legal.css','site-consent.js','site-ga4.js',
  'bois-public.js', 'atelier.html', 'l-odeur-du-bois.html', 'atelier.css', 'atelier.js', 'atelier-video.js',
  'assets/atelier/pochette-fleurie-tissu.webp',
  'assets/salon-arcade/arcade-machine.glb', 'assets/salon-arcade/Textures/colormap.png', 'assets/salon-arcade/LICENSE-Kenney.txt',
  'assets/atelier/bague-sur-letabli.webp', 'assets/atelier/bague-sur-le-bloc.webp',
  'assets/atelier/chapelet-roses-partage-30.jpg', 'assets/atelier/bague-chene-vert-partage-32.jpg',
  'assets/atelier/bague-chene-vert-laiton-partage-t60.jpg', 'assets/atelier/bague-noyer-noir-partage-t50.jpg', 'assets/atelier/santal-rose-partage-t50.jpg', 'assets/atelier/bague-sur-le-support.webp', 'assets/atelier/bague-profil.webp',
  'soutien.html',
  'soutien.css',
  'soutien.js',
  'soutien-config.json',
  'le-depart-a-deux.html',
  'membres/marianne-rencontre.html','membres/marianne-rencontre-jeu-bundle.js',
  'assets/louise-guide/espace.js','assets/louise-guide/espace.css','assets/louise-guide/author-panel.mjs',
  'membre.html','membres/carnet-ui.js','membres/carnet.css','membres/carnet-relecture.html','membres/carnet-relecture.js','membre-atelier.html','membres/atelier-cinematique.html','membres/atelier-163.html','membres/atelier-163-viewer-bundle.js','membres/atelier-163-import.html','membres/atelier-163-import.mjs','membres/atelier-163-archive.mjs','membres/atelier-cinematique-bundle.js','membres/voix.html','membres/voix.js','membres/intro-prive.html','membres/intro-dojo-ui.css','membres/intro-arrival.css','membres/intro-prive.js','membres/intro-cinema-bundle.js','membres/intro-cinema-croisee27.js','membres/intro-cinema-croisee28.js','membres/intro-cinema-croisee29.js','membres/intro-cinema-croisee30.js','membres/intro-cinema-croisee31.js','membres/intro-cinema-croisee32.js','membres/intro-cinema-croisee33.js','membres/member.css','membres/member.js','membres/salon-v27.js','membres/v27/salon.html','membres/v27/salon-runtime.js','membres/v27/unified-hud.css','membres/v27/arrival-personalization.js','membres/v27/arrival-personalization.css','membres/v27/rencontre-lionel.css','membres/v27/poses.json','membres/v27/visage-indices.json','membres/v27/assises.bin','membres/v27/attaches-v27.bin','membres/seated-postures.js','membres/salon-shots.js','membres/salon-camera-stick.js','membres/conversation-reactions.js','membres/v27/marianne-voix.json','assets/membres/marianne-reference.glb','membres/v27/marianne-voix.mp3','membres/v27/marianne-credits.txt','assets/depart-duo/scene.bin','membres/starting-appearance.js','membres/free-preview.js','membres/author-access.js','membres/owner.js',
  'assets/membres/ahmed-crucifix-kiln.glb', 'assets/membres/ahmed-numerique-cinema-v1.glb', 'assets/membres/intro-ahmed-duo-v1.glb', 'assets/membres/intro-marianne-duo-v1.glb', 'assets/membres/intro-ahmed-duo-v2.glb', 'assets/membres/intro-marianne-duo-v2.glb', 'assets/membres/intro-ahmed-duo-v3.glb', 'assets/membres/intro-marianne-duo-v3.glb', 'assets/membres/intro-ahmed-duo-v4.glb', 'assets/membres/intro-marianne-duo-v4.glb', 'assets/membres/intro-ahmed-duo-v5.glb', 'assets/membres/intro-marianne-duo-v5.glb', 'assets/membres/intro-ahmed-duo-v5-tenues.png', 'assets/membres/intro-marianne-duo-v5-tenues.png', 'assets/membres/intro-ahmed-duo-v6.glb', 'assets/membres/intro-marianne-duo-v6.glb', 'assets/membres/intro-ahmed-duo-v6-tenues.png', 'assets/membres/intro-marianne-duo-v6-tenues.png', 'assets/membres/intro-ahmed-duo-v7.glb', 'assets/membres/intro-marianne-duo-v7.glb', 'assets/membres/intro-ahmed-duo-v7-tenues.png', 'assets/membres/intro-marianne-duo-v7-tenues.png', 'assets/membres/summer-man.bin','assets/membres/summer-man.webp','assets/membres/salon-v27.bin','assets/membres/salon-v27-light.bin','assets/membres/salon-v27-apercu.webp','assets/membres/salon-rig.bin','assets/membres/salon-apercu.webp','assets/membres/salon-decor.webp',
  'membres/studio-catalog.js','membres/studio-look.js','membres/studio-drawer.js','membres/studio-materials.js','membres/studio-model.js','membres/studio-inspection-geometry.js','membres/salon-inspection.js','membres/studio-assets.js','membres/salon-voice.js','membres/salon-voice-worker.js','membres/salon-voice-credits.txt','membres/salon-dictee.js','membres/salon-dictee-worker.js',
  'membres/salon-performance.js','membres/salon-dialogue.js','membres/salon-chat.js','membres/intro-elevenlabs.js','membres/elevenlabs-voices.js','membres/ahmed-3d.js','membres/ahmed-3d.css','membres/salon-cinema.js','membres/salon-hud-native.js','membres/salon-maison-ui.js','membres/salon-guide.js','membres/salon-rail52.css','membres/salon-call58.css','membres/studio-icon-nav.js','membres/salon-encounter.js','membres/avatar-catalog.js','membres/avatar.js','membres/avatar-software.js','membres/salon-raster.js','membres/salon-navigation.js','membres/salon-controls.js','membres/salon-pose.js','membres/salon-v27-motion.js','membres/salon-plan.js','membres/salon.css','membres/journey.js','membres/journey-clips.js','membres/journey-recorder.js',
  'index.html', 'favicon-tectonique.png', 'poche-sw.js', 'treize-chemins.webmanifest', 'assets/poche/parcours.mjs', 'assets/poche/reprendre.mjs', 'assets/poche/accueil.mjs', 'assets/poche/accueil.css', 'assets/poche/portail-192.png', 'assets/poche/portail-512.png', 'assets/poche/portail-masquable-512.png', 'assets/poche/portail-lisiere-192.png', 'assets/poche/portail-lisiere-512.png', 'assets/poche/portail-lisiere-masquable-512.png', 'assets/noel/noel.css', 'assets/noel/noel-site.js', 'assets/noel/noel-blog.css', 'assets/noel/noel-blog.js', 'assets/noel/santons.svg', 'assets/noel/neige-bord.svg', 'assets/noel/houx.svg', 'atelier-fabrication.html', 'atelier-fabrication.css', 'atelier-fabrication.js', 'atelier-catalogue.js', 'atelier-vestiaire.js', 'atelier-exemples-licence.txt', 'robots.txt', 'sitemap.xml', 'google12f48bab1c2bf57c.html',
  'accueil.css','accueil-film.css','accueil-film.js','assets/accueil/film-presentation-portrait.webp','assets/coin-psg.css','assets/coin-psg.js','assets/navigation-editoriale.css','accueil-guide.css','accueil-creations.css','accueil-creations.mjs','creation-images.mjs','salon-invite.html','membres/salon-site-menu.js','membres/visite-salon.js','membres/visite-salon.css','membres/visite-salon.vtt','assets/membres/invitation-salon.webp','assets/membres/invitation-salon.mp4',
  'assets/membres/intro-montage-reel22.mp4','assets/membres/intro-montage-reel22.webp',
  'assets/membres/intro-montage-reel23.mp4','assets/membres/intro-montage-reel23.webp',
  'ahmed-marie.html',
  'dialogues.html',
  'dialogues.css',
  'dialogues.js',
  'blog-content-public.js',
  'blog-content.css',
  'admin-blog.html', 'admin-edition.html', 'admin-redirect.js',
  'double-admin.js',
  'double-admin.css',
  'admin-document-pdf.mjs', 'admin-document-pdf-worker.mjs', 'admin-document-pdf-LICENSE.txt',
  'site-nav.css',
  'site-nav.js',
  'site-return.css', 'site-return.js', 'site-dropdown.css', 'site-dropdown.js', 'site-custom-menus.css', 'site-custom-menus.js',
  'site-editor-content.js', 'site-context-editor.js',
  'site-visits.js',
  'site-analytics.js',
  'presentation.html', 'salon-3d/index.html', 'assets/salon-3d.css',
  'parcours-editeurs.html', 'parcours-editeurs.css',
  'carte.html',
  'jeu.html',
  'ordre-lecture.js',
  'chapitre1-flow.js',
  'chapitre1-plateau.js',
  'vignettes.css',
  'chemins-en-cours-data.js',
  'chemins-en-cours-core.js',
  'chemins-en-cours.js',
  'lecteur-chemins.js',
  'chemins-en-cours.css',
  'chemins-atlas.js', 'atlas-rencontres-ville.js', 'atlas-rencontres-ville.css',
  ...Array.from({length:4},(_,i)=>`assets/atlas/portraits-${i+1}.webp`),
  'futurs-jeux.js',
  'assets/board/scene-cards-chemins-iv-v.webp','assets/board/marianne-demenagement-coiffure.glb',
  'assets/board/le-traitre.webp', 'assets/perf/board/le-traitre.webp', 'assets/perf/board/scene-cards-chemins-iv-v.webp',
  'jeu-stoppub.html',
  'assets/stoppub/assets-v16.js',
  'assets/stoppub/asset-couloir-v16.js',
  'assets/stoppub/asset-affiche-v16.js',
  'assets/stoppub/asset-recul-v16.js',
  'assets/stoppub/asset-affiche-1-v16.js',
  'assets/stoppub/asset-station-v16.js',
  'assets/stoppub/asset-actorsdeflated-v16.js',
  'assets/stoppub/asset-crowddeflated-v16.js',
  'assets/stoppub/asset-nativehands-v16.js',
  'assets/stoppub/game-v16.js',
  'assets/stoppub/intro-v16.mp4',
  'assets/stoppub/intro-poster-v16.jpg',
  'assets/stoppub/funk-v16.mp3',
  'assets/stoppub/metro-v16.mp3',
  'assets/stoppub/CREDITS.txt',
  'assets/stoppub/release-v16.json',
  'jeu-demenagement.html',
  'demenagement-cadre.js',
  'assets/demenagement/partage.jpg',
  'assets/sarajevo/cinema/ahmed.webp',
  'assets/sarajevo/cinema/vab-drive.webp',
  'assets/sarajevo/cinema/wall.webp',
  'assets/sarajevo/cinema/return-start.webp',
  'jeu-frontiere.html',
  'jeu-faire-rire.html',
  'jeu-le-traitre.html',
  'jeu-chemin-peguy.html',
  'assets/board/scene-cards-v1.png',
  'mini-cartes.js',
  'libre-parcours.js',
  'rendezvous-plateau.js',
  'lecture.html',
  'mode_emploi.html',
  'mode_emploi_treize_chemins.html',
  'passages.json',
  'contact.html',
  'admin.html',
  'admin.js',
  'identity-callback.js',
  'admin.css',
  'editeurs.html',
  'editeurs.js',
  'editorial.css',
  'arcade-a410.html',
  'a410-pixel-v2.js',
  'a410-3d-runtime.js',
  'arcade-catalogne.html',
  'catalogne-park-v2.js',
  'arcade-catalogne-3d.html',
  'catalogne-3d-runtime.js',
  'arcade-marmousets.html',
  'marmousets-art-v2.js',
  'marmousets-3d-runtime.js',
  'marmousets-session.js',
  'marmousets-course.js',
  'marmousets-outro.js',
  'assets/marmousets/ouverture-v1.mp4',
  'assets/marmousets/ouverture-v2.mp4',
  'assets/marmousets/arrivee-v1.mp4',
  'assets/marmousets/horse.gltf',
  'assets/marmousets/horse.bin',
  'assets/marmousets/adult.glb',
  'assets/marmousets/child.glb',
  'assets/marmousets/tree.glb',
  'assets/marmousets/bush.glb',
  ...['cottage.glb','moss.glb','relief-0.jpg','relief-1.jpg','height-0.png','height-1.png','credits.txt'].map(name=>'assets/marmousets/'+name),

  'jeu-manifestation.html',
  'manifestation-runtime.js',
  'jeu-cyrano.html',
  'cyrano-runtime.js',
  'jeu-cyrano-bd.html',
  'jeu-rencontre.html',
  ...['quartier.bin','monument.glb','monument-loin.glb','agent.glb','crs.webp','credits.txt'].map(name=>'assets/manifestation/republique/'+name),
  ...['ahmed.bin','firmin.bin','louise.bin','samir.bin','clara.bin','paul.bin','crs.bin','ahmed.webp','crs.webp','louise-distance.webp','samir-distance.webp','clara-distance.webp','paul-distance.webp','credits.txt'].map(name=>'assets/manifestation/cortege-v1/'+name),
  'assets/manifestation/KENNEY-CC0-LICENSE.txt',
  'assets/manifestation/character-male-a.glb',
  'assets/manifestation/character-male-c.glb',
  'assets/manifestation/character-male-e.glb',
  'assets/manifestation/character-female-a.glb',
  'assets/manifestation/character-female-c.glb',
  'assets/manifestation/character-female-e.glb',
  'jeu-bosnie.html',
  'sarajevo-cinema.js',
  'assets/board/sarajevo-un-v2.webp',
  'bosnie-runtime.js',
  'bosnie-addon.js',
  'jeu-danse.html',
  'danse-runtime.js',
  'assets/danse/funky-chunk-loop.mp3',
  'assets/danse/ovation.mp3',
  'assets/danse/CREDITS.txt',
  'assets/danse/quaternius-superhero-female.glb',
  'assets/danse/QUATERNIUS-LICENSE.txt',
  'danse-quaternius-hero.glb',
  'danse-quaternius-LICENSE.txt',
  'jeu-yoyo.html',
  'prison-3d-prototype.html',
  'prison-3d-prototype-runtime.js',
  'assets/prison/metal-stool-02.glb',
  'assets/prison/le-cafe-16s.mp4',
  'assets/prison/bach-cello-prelude-16s.mp3',
  'assets/prison/bach-cello-CREDITS.txt',
  'assets/prison/metal-stool-02-LICENSE.txt',
  'yoyo-runtime.js',
  'main_ouverte_fixee.webp',
  'main-ouverte-dos-v10.avif',
  'main_brosse_dos_fixee.webp',
  'hand-right.glb',
  'hand-right-LICENSE.txt',
  'plateaux-core.js',
  'plateaux.js',
  'voyage.js',
  'escale.js',
];

// Les affiches du catalogue suivent la liste de films, sans liste parallèle à maintenir.
for (const name of new Set(filmsAssets)) if (name!==episodeFilmMedia&&!publicFiles.includes(name)) publicFiles.push(name);

if (process.env.CONTEXT === 'production' && process.env.BRANCH !== 'main') {
  throw new Error('La production doit être déployée depuis la branche main.');
}

// Recréer la sortie supprime aussi les fichiers résiduels d'un ancien build.
await rm(output, { recursive: true, force: true });
for (const name of publicFiles) {
  const source = join(root, name);
  const stat = await lstat(source);
  if (!stat.isFile() || stat.isSymbolicLink()) {
    throw new Error('Fichier public non régulier : ' + name);
  }
  if (/\.(?:mp3|png|webp|avif|glb)$/.test(name) || name.endsWith('.jpg') || name.endsWith('.mp4') || name.endsWith('.bin')) continue;
  const content = await readFile(source, 'utf8');
  if (/https?:\/\/(?:docs|drive)\.google\.com\//i.test(content)) {
    throw new Error('Lien vers un document de travail interdit dans : ' + name);
  }
}

// Build one coherent arrival dataset from the approved public passages.
const stops = JSON.parse(await readFile(join(root, 'lieux-etapes.json'), 'utf8'));
const passages = JSON.parse(await readFile(join(root, 'passages.json'), 'utf8'));
// Only this reader-facing selection is public, never the source workshop documents.
const workshops = JSON.parse(await readFile(join(root, 'ateliers-publics.json'), 'utf8'));
for (const profile of workshops) {
  if (!profile.id || !profile.name || !profile.paragraphs?.length || !profile.paragraphs.every(p => typeof p === 'string' && p.trim()) || !profile.levels?.every(n => Number.isInteger(n) && n >= 1 && n <= 13)) throw new Error('Atelier public incomplet.');
}
if (stops.length !== 13 || passages.length !== 13) throw new Error('Treize étapes sont requises.');
const extraBoards = JSON.parse(await readFile(join(root, 'plateaux-data.json'), 'utf8'));
if (/https?:\/\/(?:docs|drive)\.google\.com\//i.test(JSON.stringify(extraBoards))) throw new Error('Document privé dans les plateaux.');
for (const b of extraBoards) {
 if (!stops.some(s => s.level === b.level) || !Number.isInteger(b.plateau) || b.plateau < 2 || !b.passage?.quote || b.coordinates?.length !== 2 || !b.coordinates.every(Number.isFinite)) throw new Error('Plateau incomplet.');
}
const arrivalData = stops.map((stop, i) => {
  const passage = passages.find(p => p.level === stop.level);
  if (stop.level !== i + 1 || !passage?.quote || stop.coordinates.length !== 2 || !stop.coordinates.every(Number.isFinite) || !Number.isFinite(stop.altitude) || !Array.isArray(stop.characters) || !stop.characters.every(name => typeof name === 'string' && name.trim())) throw new Error('Étape incomplète : ' + (i + 1));
  const characters = workshops.filter(profile => profile.levels.includes(stop.level));
  if (characters.some(profile => !stop.characters.includes(profile.name))) throw new Error('Atelier sans personnage correspondant : ' + stop.level);
  const base = {...stop, passage, workshops: characters};
  const extra = extraBoards.filter(b => b.level === stop.level).sort((a,b) => a.plateau-b.plateau);
  if (extra.some((b,i) => b.plateau !== i+2)) throw new Error('Plateaux non consécutifs.');
  return {...base, plateaux:[{...base,plateau:1},...extra]};
});
await mkdir(output);
// Independent illustrated feature, intentionally excluded from shared navigation.
await cp(join(root, 'comment-aller-sur-mars'), join(output, 'comment-aller-sur-mars'), { recursive: true });
await cp(join(root, 'textes-en-regard'), join(output, 'textes-en-regard'), { recursive: true });
await buildDeparture(root,output);
await buildSalonAssets(root,output);
await buildIncarnations(root,output);
await buildMakehuman(root,output);
// Exercise the exact binaries that will be published, including both bodies.
{
  const {stdout,stderr}=await run(process.execPath,['--test','membres/makehuman-groom.test.mjs'],{cwd:root,maxBuffer:4*1024*1024});
  if(stdout.trim())console.log(stdout.trim());
  if(stderr.trim())console.error(stderr.trim());
}
await buildIntroOriginalAssets(root,output);
await buildAccueilDuo(root,output);
await buildSalonVoices(root,output);
const terms=await readFile(join(root,termsFile.slice(1)),'utf8');
const termsPage='conditions-de-vente.html';
const currentOrderContact = '<p><strong>Vendeur :</strong> Ahmed Meguini (Ahmed Marie), pour son activité au sein de la coopérative Oriú, sous le SIRET de la coopérative <strong>812&nbsp;311&nbsp;405&nbsp;00011</strong>. Voir les <a href="/mentions-legales#creations-en-bois">coordonnées professionnelles</a>.</p><p>Pour écrire au service des commandes, utilisez <a href="mailto:ahmedmarie@tectonique-des-ames.com">ahmedmarie@tectonique-des-ames.com</a>.</p>';
const termsWithContact = terms.replace('</h1>', '</h1>' + currentOrderContact);
await writeFile(join(output,termsPage),canonicalizeSource(injectLegal(injectSharedNavigation(injectAnalytics(termsWithContact,termsPage),termsPage),termsPage),termsPage));
await writeFile(join(output,termsFile.slice(1)),terms.replace('<head>','<head><base href="https://tectonique-des-ames.com/"><style>body{max-width:48rem;margin:2rem auto;padding:1rem;font:16px/1.6 Georgia,serif}.legal-box{padding:1rem;border:1px solid}</style>'));
const directory=await characterDirectory();
await writeFile(join(output,'atlas-dialogues.json'),JSON.stringify(directory));
await writeFile(join(output,'salon-personnages.json'),JSON.stringify(salonDirectory(directory)));
await writeFile(join(output,'salon-lectures.json'),JSON.stringify(await salonLectures(root,arrivalData)));
await writeFile(join(output, 'etapes-data.js'), 'window.TreizeEtapesData=' + JSON.stringify(arrivalData).replace(/</g, '\\u003c') + ';\n');
for (const name of publicFiles) {
  await mkdir(dirname(join(output, name)), { recursive: true });
  if (name==='membres/v27/salon.html'||name==='journal/inscription.html'||/^google[a-f0-9]+\.html$/.test(name)) {
    // These pages supply their own layout; Google's verification file must remain byte-for-byte identical.
    await copyFile(join(root,name),join(output,name));
  } else if (name.endsWith('.html')) {
    let html = await readFile(join(root, name), 'utf8');
    html=injectPoche(html,name);
    if (/^(jeu|carte|arcade-.+|jeu-.+)\.html$/.test(name)) html=html.replace('</body>','<script type="module" src="/membres/journey-recorder.js"></script></body>');
    if (/^(arcade-|jeu-).+\.html$/.test(name)) {
      const extras = name === 'jeu-le-traitre.html' && !html.includes('chemins-en-cours-data.js') ? '<script defer src="chemins-en-cours-data.js"></script>' : '';
      const alreadyStyled=html.includes('atlas-personnages.css'),alreadyScripted=html.includes('atlas-personnages.js');
      html = html.replace('</head>',(alreadyStyled?'':'<link rel="stylesheet" href="atlas-personnages.css">')+extras+(alreadyScripted?'':'<script defer src="atlas-personnages.js"></script>')+'</head>');
    }
    await writeFile(join(output, name), canonicalizeSource(injectLegal(injectSharedNavigation(injectAnalytics(html, name), name),name),name));
  } else if (/\.(?:js|json|css)$/.test(name)) {
    await writeFile(join(output,name),canonicalizeSource(await readFile(join(root,name),'utf8'),name));
  } else {
    await copyFile(join(root, name), join(output, name));
  }
}
for(const [file,html] of pochePages(arrivalData))await writeFile(join(output,file),html);
await checkPublicModules(output, [
  'membres/member.js', 'membres/carnet-ui.js', 'membres/carnet-relecture.js',
  'membres/salon-v27.js', 'membres/salon-chat.js',
], ['salon-invite.html', 'membres/intro-prive.html']);
// Sarajevo V31 : extraction et validation intégrales du pack, avant publication.
const {publishSarajevoV31}=await import('./publish-sarajevo-v31.mjs');
await run(process.execPath,['--test','sarajevo-v31-bridge.test.cjs'],{cwd:root,maxBuffer:4*1024*1024});
await publishSarajevoV31(root,output);
const {publishDemenagement}=await import('./scripts/build-demenagement.mjs');
await publishDemenagement(root,output);
// Unify the legacy UI only after the standalone games and their packs have been verified.
const {publishHarmonizedGames}=await import('./harmonisation-jeux-build.mjs');
await run(process.execPath,['--test','harmonisation-jeux.test.mjs'],{cwd:root,maxBuffer:4*1024*1024});
await publishHarmonizedGames(root,output);
const {publishStoryNav}=await import('./passages-jeux-build.mjs');
await run(process.execPath,['--test','passages-jeux.test.mjs'],{cwd:root,maxBuffer:4*1024*1024});
await publishStoryNav(output);
await publishEpisodeFilmMedia(root,output);
await publishFilms(output,(html,filename)=>injectLegal(injectSharedNavigation(html,filename),filename));
await publishFilmReturns(output);
await publishChristmas(output);
await publishReturnNavigation(output);
const {publishMediaLoading}=await import("./media-loading-build.mjs");
await publishMediaLoading(root,output);
const {publishLouiseGuide}=await import("./louise-guide-build.mjs");
await publishLouiseGuide(root,output);
await publishPerformance(root,output);
const {publishPublicEditorial}=await import('./public-editorial-build.mjs');
const {publishCanonicalVoyageLinks}=await import('./voyage-canonical-build.mjs');
await publishCanonicalVoyageLinks(output);
const {publishEditorialPlacements}=await import('./editorial-placements-build.mjs');
await publishEditorialPlacements(root,output);
await publishEngagement(root,output);
const {publishGue}=await import('./gue-build.mjs');
await publishGue(root,output);
const {publishConfiance}=await import('./confiance-build.mjs');
await publishConfiance(root,output);
const {publishMarche}=await import('./marche-build.mjs');
await publishMarche(root,output);
const {publishBlogHub}=await import('./blog-hub-build.mjs');
await publishBlogHub(root,output);
await publishPublicEditorial(root,output);
const {publishPodcast}=await import('./podcast-build.mjs');
await publishPodcast(root,output);
const {publishMenuApi}=await import('./menu-catalog-build.mjs');
await publishMenuApi(root,output);
console.log('Build public : ' + (publicFiles.length + 1) + ' fichiers vérifiés dans dist/.');
const danseChecks=await run(process.execPath,['--test','danse.test.mjs'],{cwd:root,maxBuffer:4*1024*1024});
if(danseChecks.stdout.trim())console.log(danseChecks.stdout.trim());
if(danseChecks.stderr.trim())console.error(danseChecks.stderr.trim());

// Server code is packaged separately; private documents are never build inputs.
await mkdir(join(root, '.netlify/functions'), { recursive: true });
await copyFile(join(root, 'editor-api.mjs'), join(root, '.netlify/functions/editor.mjs'));
await writeFile(join(root,'.netlify/functions/mars-wiki.mjs'), `export {default} from '../../mars-wiki-api.mjs';
export const config={path:'/api/mars-wiki',rateLimit:{windowLimit:18,windowSize:60,aggregateBy:['ip','domain']}};
`);
await writeFile(join(root,'.netlify/functions/mars-wiki-admin.mjs'), `export {default} from '../../mars-wiki-api.mjs';
export const config={path:'/api/admin/mars-wiki',rateLimit:{windowLimit:30,windowSize:60,aggregateBy:['ip','domain']}};
`);


await writeFile(join(root,'.netlify/functions/foi-corrections.mjs'), `export {default} from '../../foi-corrections-api.mjs';
export const config={path:'/api/foi-corrections',rateLimit:{windowLimit:30,windowSize:60,aggregateBy:['ip','domain']}};
`);
await writeFile(join(root,'.netlify/functions/foi-corrections-admin.mjs'), `export {default} from '../../foi-corrections-api.mjs';
export const config={path:'/api/admin/foi-corrections',rateLimit:{windowLimit:30,windowSize:60,aggregateBy:['ip','domain']}};
`);

await copyFile(join(root, 'double-admin-api.mjs'), join(root, '.netlify/functions/double-admin.mjs'));
await copyFile(join(root, 'ga4-report.mjs'), join(root, '.netlify/functions/ga4-report.mjs'));
await copyFile(join(root, 'journal-admin-api.mjs'), join(root, '.netlify/functions/journal-admin.mjs'));
await writeFile(join(root, '.netlify/functions/journal-edition.mjs'), `export {default} from '../../journal-edition-api.mjs';
export const config={path:'/api/admin/journal-edition'};
`);
await writeFile(join(root, '.netlify/functions/continuity-admin.mjs'), `export {default} from '../../continuity-admin-api.mjs';
export const config={path:'/api/admin/ateliers-continuite'};
`);
await writeFile(join(root, '.netlify/functions/engagement.mjs'), `export {default} from '../../engagement-api.mjs';
export const config={path:['/api/audience-content','/api/admin/audience-content']};
`);
await copyFile(join(root,'backup-xml.mjs'),join(root,'.netlify/backup-xml.mjs'));
const backupPages=new Set();
for(const name of [...publicFiles.filter(file=>file.endsWith('.html')),'films/index.html','conditions-de-vente.html']){
  const built=await readFile(join(output,name),'utf8').catch(()=> '');
  const match=built.match(/<meta name="site-editor-page" content="([^"]+)">/);
  if(match)backupPages.add(match[1]);
}

await mkdir(join(root, '.netlify/assets/films'),{recursive:true});
await copyFile(join(root, 'assets/films/platforms.mjs'), join(root, '.netlify/assets/films/platforms.mjs'));
await copyFile(join(root, 'assets/films/film-dates.mjs'), join(root, '.netlify/assets/films/film-dates.mjs'));
for(const name of ['films-data.mjs','film-catalog.mjs'])await copyFile(join(root,name),join(root,'.netlify',name));
await copyFile(join(root,'film-uploads.mjs'),join(root,'.netlify/film-uploads.mjs'));
await writeFile(join(root, '.netlify/functions/content-admin.mjs'), (await readFile(join(root,'content-admin-api.mjs'),'utf8')).replace('./assets/films/platforms.mjs','../assets/films/platforms.mjs').replace('./assets/films/film-dates.mjs','../assets/films/film-dates.mjs').replace('./film-catalog.mjs','../film-catalog.mjs').replace('./film-uploads.mjs','../film-uploads.mjs').replace('./backup-xml.mjs','../backup-xml.mjs').replace('const editablePaths = null;', 'const editablePaths = new Set('+JSON.stringify([...backupPages])+');'));

await copyFile(join(root,'bois/proxy.mjs'),join(root,'.netlify/functions/creations.mjs'));
await mkdir(join(root,'.netlify/functions/lib'),{recursive:true});
await copyFile(join(root,'netlify/coin-psg/data.mjs'),join(root,'.netlify/functions/lib/coin-psg.mjs'));
await copyFile(join(root,'netlify/coin-psg/feed.mjs'),join(root,'.netlify/functions/coin-psg.mjs'));
await copyFile(join(root,'netlify/coin-psg/refresh.mjs'),join(root,'.netlify/functions/coin-psg-refresh.mjs'));
await copyFile(join(root,'bois/lib/vente-associee.mjs'),join(root,'.netlify/functions/lib/vente-associee.mjs'));
await copyFile(join(root,'bois/lib/don.mjs'),join(root,'.netlify/functions/lib/don.mjs'));
await copyFile(join(root,'creation-images.mjs'),join(root,'.netlify/creation-images.mjs'));
await copyFile(join(root,'louise-telephone-release.mjs'),join(root,'.netlify/louise-telephone-release.mjs'));
await copyFile(join(root,'bois/lib/notes-atelier.mjs'),join(root,'.netlify/functions/lib/notes-atelier.mjs'));
for (const name of ['fiche-chapelet.mjs','fiche-bague-chene-vert.mjs','fiche-bagues-50.mjs']) {
  const source=await readFile(join(root,'bois',name),'utf8');
  await writeFile(join(root,'.netlify/functions',name),source.replace("'../site-nav-build.mjs'","'../../site-nav-build.mjs'").replaceAll("'../locales/","'../../locales/"));
}

await copyFile(join(root,'membres/proxy.mjs'),join(root,'.netlify/functions/membres.mjs'));
await copyFile(join(root,'membres/intro-assets-proxy.mjs'),join(root,'.netlify/functions/intro-assets.mjs'));

await copyFile(join(root,'membres/original-assets-proxy.mjs'),join(root,'.netlify/functions/maison-original.mjs'));
await copyFile(join(root,'membres/admin-unified-proxy.mjs'),join(root,'.netlify/functions/admin-unified.mjs'));
await copyFile(join(root,'netlify/louise-proxy.mjs'),join(root,'.netlify/functions/louise-proxy.mjs'));
await copyFile(join(root,'membres/guest-visit.mjs'),join(root,'.netlify/functions/visite-salon.mjs'));

// Extend the public site without copying authenticated or transactional applications.
const {publishTranslations,publishNoMachineTranslation}=await import('./locales/translations-build.mjs');
await publishTranslations(root,output);

// Publish the reviewed in-game language and end-of-scene presentation.
const {publishTraceUi}=await import('./trace/trace-build.mjs');
await publishTraceUi(root,output);

// Keep the public project explanation in sync across its three canonical editions.
const {publishProjectGames}=await import('./project-games-build.mjs');
await publishProjectGames(output);

// Keep English search and sharing metadata consistent after localized page builds.
const {publishEnglishEditorial}=await import('./locales/english-editorial.mjs');
await publishEnglishEditorial(root,output);

// Independent, direct access to every published narrative game.
const {publishFreeGames}=await import('./free-games-build.mjs');
await publishFreeGames(output);


const {publishSeo}=await import('./seo-build.mjs');
await publishSeo(output);
await publishNoMachineTranslation(output);
