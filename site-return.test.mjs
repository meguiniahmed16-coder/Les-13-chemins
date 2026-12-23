import test from 'node:test';
import assert from 'node:assert/strict';
import {returnPlan,sameSitePrevious,returnPlacement} from './site-return.js';
import {withReturnNavigation} from './site-return-build.mjs';
import {prepareVoyage} from './performance-build.mjs';
const web='https://tectonique-des-ames.com';
const admin=(query,signedAuthor=true)=>returnPlan(web+'/admin-blog.html?'+query,{signedAuthor});
test('destinations separate the current admin rubric from its dashboard',()=>{
 const film=admin('view=films&film=la-mansarde');
 assert.equal(film.admin,'/admin-blog.html?view=dashboard');
 assert.deepEqual(film.parent,{label:'Les films',href:'/admin-blog.html?view=films',target:'#am-films-index',action:false});
 assert.equal(admin('view=pages&page=%2Fvideos%2F').parent.href,'/admin-blog.html?view=pages');
 assert.equal(admin('view=pages&page=%2Fvideos%2F').parent.target,null);
 assert.equal(admin('view=archives').parent.href,'/admin-blog.html?view=atelier');
 assert.ok(admin('view=documents').parent.action);
 assert.equal(admin('view=documents',false).admin,undefined);
 assert.ok(!admin('view=__proto__').admin);
});
test('public details point to their own section including direct and pretty links',()=>{
 for(const [path,parent] of [['/videos/la-mansarde/','/films/'],['/films/la-mansarde/','/films/'],['/videos/?film=la-mansarde','/films/'],['/films/?film=la-mansarde','/films/'],['/blog/ou-demarre-le-voyage/','/ahmed-marie.html#blog'],['/boutique/bague','/l-odeur-du-bois.html'],['/journal/inscription','/journal/'],['/jeu-demenagement','/jeu.html']]){
   const result=returnPlan(web+path);
   assert.equal(result.parent.href,parent,path);
   assert.ok(!result.admin);
 }
 assert.equal(returnPlan(web).parent,null);
 assert.equal(returnPlan(web+'/jeux/demenagement/').immersive,true);
});
test('history only uses the preceding page within the same origin and rejects self loops',()=>{
 assert.equal(sameSitePrevious(web+'/videos/la-mansarde/',web+'/videos/#a-explorer'),web+'/videos/#a-explorer');
 assert.equal(sameSitePrevious(web+'/videos/',web+'/videos/'),'');
 assert.equal(sameSitePrevious(web+'/videos/','https://elsewhere.test/'),'');
 assert.equal(sameSitePrevious(web+'/videos/','//elsewhere.test/'),'');
});
test('every real HTML gets the component once without modifying redirects or verification',()=>{
 const page='<!doctype html><html><head><title>Le journal</title></head><body></body></html>';
 const built=withReturnNavigation(page,'inscription.html');
 assert.match(built,/site-return\.js/);
 assert.match(withReturnNavigation('<!doctype html><html lang="fr"><title>Jeu</title><body>','arcade-marmousets.html'),/site-return\.js/);
 assert.equal(withReturnNavigation(built,'inscription.html'),built);
 assert.equal(withReturnNavigation(page,'googleabc123.html'),page);
 const redirect=page.replace('<title>','<meta http-equiv="refresh" content="0;url=/"><title>');
 assert.equal(withReturnNavigation(redirect,'redirect.html'),redirect);
});

test('already-present navigation assets get refreshed without duplicates',()=>{
 const old='<head><link rel="stylesheet" href="/site-return.css?v=old"><script type="module" src="/site-return.js?v=old"></script></head>';
 const html=withReturnNavigation(old,'catalogue.html');
 assert.equal((html.match(/navigation-integree2/g)||[]).length,2);
 assert.equal(withReturnNavigation(html,'catalogue.html'),html);
});
test('Voyage prebuilt navigation is below the content and has no false previous action',()=>{
 const html=prepareVoyage('<meta charset="utf-8"><nav class="site-nav">Menu</nav><main>Le plateau</main><section id="journal-des-chemins"></section>');
 assert.ok(html.indexOf('data-noel-prebuilt aria-label')<html.indexOf('Le plateau'));
 assert.ok(html.indexOf('id="tda-return"')>html.indexOf('</main>'));
 assert.ok(html.indexOf('id="tda-return"')<html.indexOf('id="journal-des-chemins"'));
 assert.doesNotMatch(html,/Page précédente/);
});
test('the sitewide dropdown model is injected once, including pre-wired pages',()=>{
 const raw='<html><head><link rel="stylesheet" href="/site-return.css?v=old"><script type="module" src="/site-return.js?v=old"></script></head><body><select></select></body></html>';
 const html=withReturnNavigation(raw,'lecture.html');
 assert.match(html,/site-dropdown\.js\?v=nuage1/);
 assert.equal((html.match(/site-dropdown\.js/g)||[]).length,1);
 assert.equal(withReturnNavigation(html,'lecture.html'),html);
});

test('les expériences immersives intègrent le retour sans navigation superposée',()=>{
 const footer={},settings={},help={},game={};
 const doc={querySelector:s=>({'#app > footer':footer,'#settings':settings,'#help':help,'#game':game})[s]||null};
 assert.deepEqual(returnPlacement('/membres/intro-prive.html',doc),{mode:'inline',container:footer});
 assert.deepEqual(returnPlacement('/membres/v27/salon.html',doc),{mode:'inline',container:footer});
 assert.deepEqual(returnPlacement('/sarajevo-v31/index.html',doc),{mode:'menu',container:settings});
 assert.deepEqual(returnPlacement('/jeu-bosnie.html',doc),{mode:'menu',container:help});
 assert.deepEqual(returnPlacement('/sarajevo-v31-wrapper.html',doc),{mode:'frame',container:game});
 assert.equal(returnPlan(web+'/sarajevo-v31-wrapper.html').parent.href,'/jeu.html');
 assert.deepEqual(returnPlacement('/jeu-stoppub.html',{querySelector:()=>({})}),{mode:'existing',container:null});
 assert.deepEqual(returnPlacement('/blog/billets/test/',{querySelector:()=>null}),{mode:'flow',container:null});
});
