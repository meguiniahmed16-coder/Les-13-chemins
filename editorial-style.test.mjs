import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {normalizeDoc,plainDoc,renderDoc} from './blog-content.js';
const source=name=>file(new URL(name,import.meta.url),'utf8');

test('An isolated author URL uses the editorial format in both preview and publication',()=>{
 const raw=plainDoc('https://tectonique-des-ames.com/films/');
 const link=normalizeDoc(raw).content[0];
 assert.equal(link.type,'editorialLink');
 assert.match(renderDoc(raw),/contact-feature-mark.*contact-feature-arrow/);
 const marked={type:'text',text:'Aller aux films',marks:[{type:'link',attrs:{href:'https://tectonique-des-ames.com/films/'}}]};
 const doc={type:'doc',content:[{type:'paragraph',content:[marked]}]};
 assert.equal(normalizeDoc(doc).content[0].attrs.label,'Aller aux films');
 assert.equal(normalizeDoc({type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Dans cette phrase : '},marked]}]}).content[0].type,'paragraph');
});
test('Author toolbar and URL paste use the same editorial insertion',()=>{
 const s=source('./double-admin-src/rich-editor.tsx');
 assert.match(s,/Modifier le lien éditorial':'Insérer un lien'/);
 assert.match(s,/handlePaste:.*freshEditorialLink\(\),href,label/);
 assert.doesNotMatch(s,/\.setLink\(|linkOpen|setLinkOpen/);
});
test('Statistics and article footer use the shared editorial row, not raw links',()=>{
 const stats=source('./double-admin-src/content-audience.tsx');
 assert.match(stats,/EditorialLink href=\{row.href\}/);
 assert.doesNotMatch(stats,/<a\b/);
 const editorial=source('./public-editorial.mjs');
 assert.match(source('./blog-content.js'),/billet-autres.*contact-feature--stacked/);
 assert.match(source('./ahmed-marie.html'),/BlogContent.otherBilletsHTML/);
 assert.match(editorial,/billet-links contact-feature contact-feature--stacked/);
 const rules=source('./assets/navigation-editoriale.css');
 assert.match(rules,/\.contact-feature>a\{[^}]*text-decoration:none/);
 assert.match(rules,/\.contact-feature>a:focus-visible/);
});
