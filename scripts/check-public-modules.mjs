import {readFile, stat} from 'node:fs/promises';
import {join, relative} from 'node:path';
import {build} from 'esbuild';

// Parse (do not execute or publish) the browser's module graph. Check the
// finished output so generated modules count, but unpublished sources don't.
export async function checkPublicModules(output, entries, pages = []) {
  const localOrigin = 'https://publication.invalid';
  const publicEntries = new Set(entries);
  for (const page of pages) {
    const html = await readFile(join(output, page), 'utf8');
    const pageEntries = [...html.matchAll(/<script\b[^>]*>/gi)]
      .map(([tag]) => tag)
      .filter(tag => /\stype\s*=\s*(['"])module\1/i.test(tag))
      .map(tag => tag.match(/\ssrc\s*=\s*(['"])(.*?)\1/i)?.[2])
      .filter(Boolean)
      .map(src => new URL(src, localOrigin + '/' + page))
      .filter(url => url.origin === localOrigin)
      .map(url => decodeURIComponent(url.pathname.slice(1)));
    if (!pageEntries.length) throw new Error('Aucun script local de type module à vérifier dans : ' + page);
    for (const entry of pageEntries) publicEntries.add(entry);
  }
  await build({
    absWorkingDir: output,
    entryPoints: [...publicEntries].map(entry => './' + entry),
    bundle: true,
    format: 'esm',
    outdir: 'module-check',
    write: false,
    logLevel: 'silent',
    plugins: [{
      name: 'public-modules',
      setup(builder) {
        builder.onResolve({filter: /.*/}, async ({path, importer, kind}) => {
          if (kind === 'entry-point') return;
          if (!['import-statement', 'dynamic-import'].includes(kind)) return {external: true};
          if (!/^(?:\.\.?\/|\/(?!\/))/.test(path)) return {external: true};
          const source = relative(output, importer).split('/').map(encodeURIComponent).join('/');
          const url = new URL(path, localOrigin + '/' + source);
          if (url.origin !== localOrigin) return {external: true};
          const name = decodeURIComponent(url.pathname.slice(1));
          const target = join(output, name);
          const info = await stat(target).catch(error => {
            if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
            throw error;
          });
          if (!info?.isFile()) {
            return {errors: [{text: `Module absent de la publication : ${name} (importé par ${source})`}]};
          }
          return {path: target, suffix: url.search + url.hash};
        });
      },
    }],
  });
}
