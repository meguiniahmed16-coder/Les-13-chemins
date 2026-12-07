import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './worker.mjs';

function testEnv() {
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  const STATS={
    prepare(sql) {
      const prepared=db.prepare(sql);
      return {
        all:()=>({results:prepared.all()}),
        bind:(...values)=>({run:()=>prepared.run(...values)})
      };
    },
    batch:(items)=>Promise.resolve(items.map(x=>x.all()))
  };
  return {STATS,db};
}
const request=(path='/voyage', options={})=>new Request('https://worker.example'+path,options);
const origin='https://tectonique-des-ames.com';
const post=(payload,headers={})=>request('/voyage',{method:'POST',headers:{origin,'content-type':'application/json','sec-fetch-site':'same-origin',...headers},body:JSON.stringify(payload)});

test('aggregate independent channel views and clicks only, separate from a successful link copy',async()=>{
  const env=testEnv();
  for(const payload of [{kind:'view',source:'facebook'},{kind:'view',source:'facebook'},{kind:'view',source:'direct'},{kind:'share_start',source:'facebook'},{kind:'share_start',source:'linkedin'},{kind:'copy',source:'copy'}]) {
    const response=await worker.fetch(post(payload),env);
    assert.equal(response.status,200);
  }
  const response=await worker.fetch(request(),env);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const data=await response.json();
  assert.equal(data.views,3);
  assert.deepEqual(data.sources.facebook,{views:2,shareStarts:1});
  assert.deepEqual(data.sources.linkedin,{views:0,shareStarts:1});
  assert.equal(data.copied,1);
  assert.equal(Number.isFinite(Date.parse(data.since)),true);
  assert.deepEqual(env.db.prepare('select name from pragma_table_info(\'voyage_aggregate\') order by cid').all().map(row=>row.name),['kind','source','total']);
});

test('reject offsite or malformed inputs without incrementing and do not accept arbitrary source strings',async()=>{
  const env=testEnv();
  const valid={kind:'view',source:'facebook'};
  for(const [req,status] of [
    [post(valid,{origin:'https://example.com'}),403],
    [post(valid,{'sec-fetch-site':'cross-site'}),403],
    [post(valid,{'content-type':'text/plain'}),415],
    [post({kind:'view',source:'unknown'}),400],
    [post({...valid,referrer:'https://facebook.com/foo/bar'}),400],
    [post({kind:'view',source:'x'.repeat(500)}),400],
    [request('/voyage?a=1'),404]
  ]) assert.equal((await worker.fetch(req,env)).status,status);
  assert.equal((await (await worker.fetch(request(),env)).json()).views,0);
});

test('additive migration retains old numbers and supports Instagram and X views',async()=>{
  const env=testEnv();
  env.db.exec('DROP TABLE voyage_extra_arrivals');
  env.db.exec("INSERT INTO voyage_aggregate VALUES ('view','facebook',12),('share_start','facebook',4),('view','copy',3)");
  const config=env.db.prepare('select since from voyage_stats_config').get();
  const migrate=readFileSync(new URL('./migrate-extra-arrivals.sql',import.meta.url),'utf8');
  env.db.exec(migrate); env.db.exec(migrate);
  for(const source of ['instagram','x','x']) {
    assert.equal((await worker.fetch(post({kind:'view',source}),env)).status,200);
    if(source==='instagram') assert.equal((await worker.fetch(post({kind:'share_start',source}),env)).status,400);
  }
  const data=await (await worker.fetch(request(),env)).json();
  assert.equal(data.since,config.since);
  assert.equal(data.views,18);
  assert.deepEqual(data.sources.facebook,{views:12,shareStarts:4});
  assert.deepEqual(data.sources.instagram,{views:1,shareStarts:0});
  assert.deepEqual(data.sources.x,{views:2,shareStarts:0});
  assert.equal(env.db.prepare('select count(*) as n from voyage_aggregate').get().n,3);
  assert.deepEqual(env.db.prepare('select name from pragma_table_info(\'voyage_extra_arrivals\') order by cid').all().map(row=>row.name),['source','total']);
});

test('add X click counting without migrating or changing any existing rows',async()=>{
  const env=testEnv();
  env.db.exec('DROP TABLE voyage_extra_share_starts');
  env.db.exec("INSERT INTO voyage_aggregate VALUES ('view','facebook',12),('share_start','whatsapp',4),('copy','copy',3); INSERT INTO voyage_extra_arrivals VALUES ('x',7),('instagram',5)");
  const migrate=readFileSync(new URL('./migrate-extra-share-starts.sql',import.meta.url),'utf8');
  env.db.exec(migrate); env.db.exec(migrate);
  for(let i=0;i<2;i++) assert.equal((await worker.fetch(post({kind:'share_start',source:'x'}),env)).status,200);
  for(const source of ['instagram','email']) assert.equal((await worker.fetch(post({kind:'share_start',source}),env)).status,400);
  const data=await (await worker.fetch(request(),env)).json();
  assert.equal(data.views,24);
  assert.equal(data.copied,3);
  assert.deepEqual(data.sources.x,{views:7,shareStarts:2});
  assert.deepEqual(data.sources.instagram,{views:5,shareStarts:0});
  assert.deepEqual(data.sources.whatsapp,{views:0,shareStarts:4});
});
