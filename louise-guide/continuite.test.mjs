import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {atelier, continuite, fichePourPage} from './atelier-public.mjs';

const active={
 marmousets:'/arcade-marmousets.html',lycee:'/arcade-a410.html',barcelone:'/arcade-catalogne-3d.html',
 sarajevo:'/sarajevo-v31/index.html',danse:'/jeu-danse.html',camarades:'/jeu-manifestation.html',
 prison:'/jeu-yoyo.html',cyrano:'/jeu-cyrano-bd.html',rencontre:'/jeu-rencontre.html',stoppub:'/jeu-stoppub.html',
 demenagement:'/jeux/demenagement/index.html',
};
test('les onze jeux jouables ont chacun leur fiche opérationnelle et une entrée contextuelle',()=>{
 for(const [id,path] of Object.entries(active)){
   const f=fichePourPage(path);
   assert.equal(f?.id,id,path);
   assert.ok(f.aide.length>320&&f.liens.length>=2,id);
 }
 for(const path of ['/jeu-frontiere','/jeu-le-traitre.html','/jeu-faire-rire','/jeu-chemin-peguy.html']){
   assert.equal(fichePourPage(path)?.id,'preparation',path);
 }
});
test('les espaces privés, et les chemins ambigus, ne fournissent aucune fiche',()=>{
 for(const p of ['/admin.html','/admin-blog','/editeurs','/membres','/compte','/api','/boutique/../editeurs','//autre.test','/jeu.html?code=secret','/blog/prive/autre']){
   assert.equal(fichePourPage(p),null,p);
 }
 assert.equal(fichePourPage('/'),atelier.accueil);
 assert.equal(fichePourPage('/blog/ou-demarre-le-voyage/'),atelier.blog);
 assert.equal(fichePourPage('/videos/je-suis-fatigue/'),atelier.films);
 assert.match(fichePourPage('/auteur.html').aide,/Ahmed Meguini signe Ahmed Marie, son nom de baptême/);
});
test('base éditoriale cohérente ; tous les liens sont relatifs, permis et présents si le site a été construit',()=>{
 assert.equal(new Set(continuite.map(f=>f.id)).size,continuite.length);
 const root=new URL('../dist/',import.meta.url);
 const hasDist=existsSync(new URL('index.html',root));
 for(const f of continuite){
   for(const [label,link] of f.liens){
     const path=link.split(/[?#]/)[0];
     assert.ok(label&&path.startsWith('/')&&!path.startsWith('//')&&!path.includes('..'),link);
     assert.doesNotMatch(path,/^\/(?:admin|editeurs|membres|api|compte)/);
     if(hasDist){
       const url=new URL('.'+path,root);
       assert.ok(existsSync(fileURLToPath(url))||existsSync(new URL('./index.html',url)),link);
     }
   }
 }
});
