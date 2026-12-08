import {copyFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {ga4Config} from './ga4-config.mjs';
await build({entryPoints:['double-admin-src/main.tsx'],outfile:'double-admin.js',bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],jsx:'automatic',define:{'process.env.NODE_ENV':'"production"',TDA_GA4:JSON.stringify(ga4Config())},legalComments:'eof'});

await build({entryPoints:['blog-content.js'],outfile:'blog-content-public.js',bundle:true,minify:true,format:'iife',globalName:'BlogContent',platform:'browser',target:['es2022']});

await build({entryPoints:['bois/public.tsx'],outfile:'bois-public.js',bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});

// Imported on demand only when the owner opens a PDF's statistics.
for(const [source,target] of [
  ['legacy/build/pdf.min.mjs','admin-document-pdf.mjs'],
  ['legacy/build/pdf.worker.min.mjs','admin-document-pdf-worker.mjs'],
  ['LICENSE','admin-document-pdf-LICENSE.txt'],
])await copyFile(new URL('./node_modules/pdfjs-dist/'+source,import.meta.url),new URL('./'+target,import.meta.url));
