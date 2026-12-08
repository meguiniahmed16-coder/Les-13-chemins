import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { editorialHandler } from './public-editorial.mjs';

const templates = {blog:await readFile(new URL('ahmed-marie.html',import.meta.url),'utf8'),
  dialogues:await readFile(new URL('dialogues.html',import.meta.url),'utf8')};
const url = path => new Request('https://tectonique-des-ames.com'+path,{headers:{cookie:'secret=never-forward'}});
function fetcher(blog,dialogues,calls) {
  return async (u,opts={}) => {
    calls.push({url:u,opts});
    return Response.json(u.includes('/blog')?{posts:blog}:dialogues);
  };
}
const published = {id:'public',title:'Billet publié & accessible',body:'Première phrase publiée.',published_at:'2026-12-01T10:00:00Z'};

test('serves published body, selected article title and crawlable links directly in visible HTML',async()=>{
  const calls=[];
  const h=editorialHandler(templates,fetcher([published,{id:'autre',title:'Un autre billet',body:'Deuxième billet.',published_at:'2026-11-02T10:00:00Z'}],{},calls));
  const html=await (await h(url('/ahmed-marie?billet=autre'))).text();
  assert.match(html,/<main id="invitedContent">/);
  assert.match(html,/<h2 id="postTitle">Un autre billet<\/h2>/);
  assert.match(html,/<div id="postBody" class="blog-body blog-rich"><p[^>]*>Deuxième billet\.<\/p><\/div>/);
  assert.match(html,/href="\/ahmed-marie\.html\?billet=public#billet"[^>]*>Billet publié &amp; accessible/);
  assert.match(html,/<link rel="canonical" href="https:\/\/tectonique-des-ames.com\/ahmed-marie.html\?billet=autre">/);
  assert.match(html,/<meta name="theme-color" content="#203b33">/);
  assert.doesNotMatch(html,/<meta name="robots" content="noindex/);
  assert.equal(calls.length,1);
  assert.match(calls[0].url,/workers\.dev\/blog$/);
  assert.equal(calls[0].opts.body,'{}');
  assert.equal(calls[0].opts.headers.cookie,undefined);
});

test('only the public archive endpoint is queried, and published dialogue is escaped text',async()=>{
  const calls=[], cursor='MTE5PQ==';
  const h=editorialHandler(templates,fetcher([],{
    dialogues:[{date:'2026-12-01T08:00:00Z',privateMetadata:'DO_NOT_RENDER',
      turns:[{prompt:'Question publiée <script>alert(1)</script>',response:'Réponse publiée & relue'}]}], next:cursor
  },calls));
  const r=await h(url('/dialogues.html'));
  const html=await r.text();
  assert.equal(r.headers.get('cache-control'),'no-store');
  assert.match(html,/data-server-rendered="true"/);
  assert.match(html,/Question publiée &lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html,/Réponse publiée &amp; relue/);
  assert.match(html,/href="\/dialogues\.html\?after=MTE5PQ%3D%3D"/);
  assert.doesNotMatch(html,/DO_NOT_RENDER/);
  assert.equal(calls.length,1);
  assert.match(calls[0].url,/workers\.dev\/dialogues$/);
  const err=await h(url('/dialogues.html?after=%3Cimg%3E'));
  assert.equal(err.status,404);
  assert.equal(calls.length,1);
});

test('falls back to permanent public article link during upstream outage; never snapshots unpublished items',async()=>{
  const h=editorialHandler(templates, async()=> {throw new Error('unavailable');});
  const blog=await h(url('/ahmed-marie.html'));
  assert.equal(blog.status,200);
  assert.match(await blog.text(),/href="\/blog\/ou-demarre-le-voyage\/"/);
  const dialogue=await h(url('/dialogues'));
  assert.equal(dialogue.status,503);
  assert.equal(dialogue.headers.get('retry-after'),'120');
  assert.match(await dialogue.text(),/publication peut être vérifiée/);
});
