import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mediaLoadingPage,publishMediaLoading} from './media-loading-build.mjs';

const root=dirname(fileURLToPath(import.meta.url));
const document='<html><head><title>Le voyage</title></head><body><audio preload="none"></audio></body></html>';

test('adds one shared pair of native loading assets without touching controls',()=>{
  const edited=mediaLoadingPage('lecture.html',document);
  assert.match(edited,/loading\.css/);
  assert.match(edited,/<script defer src="\/assets\/media\/loading\.js/);
  assert.match(edited,/<audio preload="none"><\/audio>/);
  assert.equal(edited,mediaLoadingPage('lecture.html',edited));
  for (const path of ['admin.html','admin-blog.html','membres/voix.html','editeurs.html','hors-connexion.html','archive/jeu-v1.html'])
    assert.equal(mediaLoadingPage(path,document),document,path);
});
test('publishes the shared assets plus tags in supported public media pages',async()=>{
  const temp=await mkdtemp(join(tmpdir(),'tda-media-loading-'));
  const entries=['jeu.html','lecture.html','extrait-chemin-de-compostelle.html','videos/sarajevo/index.html','blog/ou-demarre-le-voyage/index.html','jeux/demenagement/index.html','membres/voix.html'];
  const write=async path=>{
    await mkdir(dirname(join(temp,path)),{recursive:true});
    await writeFile(join(temp,path),document);
  };
  try {
    await Promise.all(entries.map(write));
    await publishMediaLoading(root,temp);
    for(const entry of entries){
      const built=await readFile(join(temp,entry),'utf8');
      if(entry.startsWith('membres/'))assert.equal(built,document);
      else assert.match(built,/loading\.js/,entry);
    }
    assert.match(await readFile(join(temp,'assets/media/loading.css'),'utf8'),/prefers-reduced-motion:reduce/);
    assert.match(await readFile(join(temp,'assets/media/loading.js'),'utf8'),/'playing','pause','ended','error'/);
  }finally{await rm(temp,{recursive:true,force:true});}
});
