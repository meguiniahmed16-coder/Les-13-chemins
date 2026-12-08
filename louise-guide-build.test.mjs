import test from 'node:test';
import assert from 'node:assert/strict';
import {withLouiseGuide,isLouiseGuidePage} from './louise-guide-build.mjs';
test('serves the guide on navigable public content, not forms or members',()=>{
 for(const page of ['index.html','ahmed-marie.html','lecture.html','parcours-editeurs.html','mode_emploi.html','blog/un-billet/index.html','videos/sarajevo/index.html','sarajevo-v31/index.html','jeux/demenagement/index.html','journal/index.html','boutique/bague.html','arcade-marmousets.html'])assert.equal(isLouiseGuidePage(page),true,page);
 for(const page of ['admin.html','admin-blog.html','membre.html','membres/lecture.html','editeurs.html','hors-connexion.html','salon-invite.html','journal/inscription.html','blog/admin/index.html','checkout/paiement.html','videos/prive/vid.html','assets/videos/public.html'])assert.equal(isLouiseGuidePage(page),false,page);
 const html='<!doctype html><html><head><title>Le Voyage</title></head><body></body></html>';
 const upgraded=withLouiseGuide(html,'jeu.html');
 assert.match(upgraded,/\/assets\/louise-guide\/guide\.css/);
 assert.match(upgraded,/\/assets\/louise-guide\/guide\.js[^>]+ defer>/);
 assert.equal(withLouiseGuide(upgraded,'jeu.html'),upgraded);
 assert.equal(withLouiseGuide(html,'membre.html'),html);
 assert.equal(withLouiseGuide(html.replace('<head>','<head><meta http-equiv="refresh" content="0">'),'index.html').includes('guide.js'),false);
});
