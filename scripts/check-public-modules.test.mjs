import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkPublicModules} from './check-public-modules.mjs';

async function fixture(t) {
  const output = await mkdtemp(join(tmpdir(), 'public-modules-'));
  t.after(() => rm(output, {recursive: true, force: true}));
  await mkdir(join(output, 'membres'));
  return {output, put: (name, code) => writeFile(join(output, name), code)};
}

test('vérifie les imports locaux récursifs, y compris les URL versionnées', async t => {
  const {output, put} = await fixture(t);
  await put('membres/app.js', `
    // import './jamais-charge.js';
    export {answer} from './service.js?v=2';
    import('/theme.js#version');
    import('https://cdn.example.invalid/module.js');
  `);
  await put('membres/service.js', "import {value} from '../value.js'; export const answer = value;");
  await put('value.js', 'export const value = 42;');
  await put('theme.js', '');
  await checkPublicModules(output, ['membres/app.js']);
});

for (const missing of ["import './absent.js';", "import('./absent.js?v=2');", "export * from './absent.js';"]) {
  test(`bloque la publication si un module manque : ${missing}`, async t => {
    const {output, put} = await fixture(t);
    await put('membres/app.js', "import './service.js';");
    await put('membres/service.js', missing);
    await assert.rejects(checkPublicModules(output, ['membres/app.js']),
      /membres\/absent\.js \(importé par membres\/service\.js\)/);
  });
}

test('vérifie la version du script réellement chargée par la page', async t => {
  const {output, put} = await fixture(t);
  await put('membres/intro.html', '<script src="./intro-v2.js?v=2&amp;x=1" type="module"></script>');
  await assert.rejects(checkPublicModules(output, [], ['membres/intro.html']), /intro-v2\.js/);
  await put('membres/intro-v2.js', '');
  await checkPublicModules(output, [], ['membres/intro.html']);
});
