import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {harmonizeEnglish} from './english-editorial.mjs';
import {withAlternateLinks} from './alternate-links.mjs';
import {editorialHandler} from '../public-editorial.mjs';

const origin='https://tectonique-des-ames.com';
const rows=JSON.parse(await readFile(new URL('routes.json',import.meta.url),'utf8'));
const row=rows.find(x=>x.fr==='/blog/billets/sarajevo-jeu-narratif/');
const raw='<html lang="en"><head><title>Old</title><meta content="Old" name="description"/><meta property="og:description" content="Old"><link rel="canonical" href="'+origin+'/en/"></head><body><h1>Keep the heading</h1><a aria-label="Ouvrir sur Instagram">Ouvrir sur Instagram</a><button>Arrêter la neige</button></body></html>';

test('harmonizes English search and sharing text while preserving the heading and URL',()=>{
 const updated=harmonizeEnglish(raw,'en/index.html');
 assert.match(updated,/<title>The Tectonics of Souls \| An Autobiographical Essay<\/title>/);
 assert.match(updated,/an autobiographical essay on human encounters/);
 assert.equal((updated.match(/name="description"/g)||[]).length,1);
 assert.match(updated,/<meta name="twitter:title"/);
 assert.match(updated,/<h1>Keep the heading<\/h1>/);
 assert.match(updated,/<link rel="canonical" href="https:\/\/tectonique-des-ames\.com\/en\/">/);
 assert.match(updated,/aria-label="Open on Instagram">Open on Instagram/);
 assert.match(updated,/<button>Stop the snow<\/button>/);
 assert.equal(harmonizeEnglish(raw,'es/index.html'),raw);
});

test('generates exactly one alternate per edition and leaves unrelated links alone',()=>{
 const markup=raw.replace('</head>','<link rel="alternate" type="application/rss+xml" href="/rss.xml"></head>');
 const updated=withAlternateLinks(withAlternateLinks(markup,row),row);
 assert.equal((updated.match(/hreflang=/g)||[]).length,4);
 for(const [lang,p] of Object.entries({fr:row.fr,...row.alts,'x-default':row.fr}))
  assert.ok(updated.includes(`hreflang="${lang}" href="${origin+p}"`));
 assert.match(updated,/application\/rss\+xml/);
 assert.equal(withAlternateLinks(raw,undefined),raw);
});

test('public French billets link back to exact translations, untranslated billets do not',async()=>{
 const translated={id:'sarajevo-jeu-narratif',title:'Sarajevo',body:'Le texte.'};
 const untranslated={id:'only-fr',title:'Sans traduction',body:'Le texte.'};
 const art='<html lang="fr"><head><title>Billet</title></head><body><!-- billet-public --></body></html>';
 const handler=editorialHandler({article:art,languageRows:rows},async()=>Response.json({posts:[translated,untranslated]}));
 const localized=await handler(new Request(origin+row.fr));
 assert.equal(localized.status,200);
 assert.ok((await localized.text()).includes(`hreflang="en" href="${origin+row.alts.en}"`));
 const original=await handler(new Request(origin+'/blog/billets/only-fr/'));
 assert.equal(original.status,200);
 assert.doesNotMatch(await original.text(),/hreflang=/);
});
