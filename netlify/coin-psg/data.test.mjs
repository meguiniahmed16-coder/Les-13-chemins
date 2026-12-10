import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,nextFrom,publicSnapshot,rankFrom,snapshot,workerSnapshot} from './data.mjs';

const now = Date.parse('2026-12-10T12:00:00Z');
const team = {id:524,name:'Paris Saint-Germain'};
const other = {id:1000,shortName:'FC Exemple'};
const standing = (code,length,stage,position=3) => ({competition:{code},standings:[{
  type:'HOME',stage,table:[{position:12,team}]},{type:'TOTAL',stage,table:[{position,team},...Array.from({length:length-1},()=>({}))]}]});
const match = (status,code,utcDate) => ({homeTeam:team,awayTeam:other,competition:{code},status,utcDate});

test('both tables show the total rank, never home-only or an obsolete small European group', () => {
  assert.equal(rankFrom(standing('FL1',18,'REGULAR_SEASON',1),'FL1'),1);
  assert.equal(rankFrom(standing('CL',36,'LEAGUE_STAGE'),'CL'),3);
  assert.equal(rankFrom(standing('CL',4,'GROUP_STAGE'),'CL'),null);
  assert.equal(rankFrom(standing('CL',36,'ROUND_1'),'CL'),null);
  assert.throws(()=>rankFrom(standing('FL1',18,'REGULAR_SEASON'),'CL'));
});
test('selects earliest future eligible match, never a delay, a cup, a past result, a bad date or an unrelated game',()=>{
  const scheduled = match('SCHEDULED','CL','2026-12-11T21:00:00Z');
  assert.deepEqual(nextFrom({matches:[
    match('TIMED','FL1','2026-12-12T20:00:00Z'), match('POSTPONED','FL1','2026-12-10T16:00:00Z'),
    match('TIMED','CDF','2026-12-10T19:00:00Z'), match('SCHEDULED','FL1','2026-12-09T20:00:00Z'),
    match('TIMED','FL1','non daté'), {...match('TIMED','FL1','2026-12-10T16:00:00Z'),homeTeam:other}, scheduled
  ]},now), {home:'PSG',away:'FC Exemple',utcDate:'2026-12-11T21:00:00.000Z',confirmed:false});
});
test('refresh reads only server-side sources and keeps a marked previous valid snapshot on a failed update',async()=>{
  let saved; let fetches = 0;
  const storeFactory=()=>({get:()=>saved,setJSON:async(_key,data)=>{saved=data}});
  const fetcher=async(url,{headers})=>{
    fetches++;
    assert.equal(headers['X-Auth-Token'],'fixture-secret');
    const data = url.includes('/teams/') ? {matches:[match('TIMED','FL1','2026-12-12T20:00:00Z')]} :
      url.includes('/CL/') ? standing('CL',36,'LEAGUE_STAGE') : standing('FL1',18,'REGULAR_SEASON',1);
    return Response.json(data);
  };
  const clean=await collect('fixture-secret',now,fetcher);
  assert.equal(clean.ligue1,1);
  assert.equal(clean.champions,3);
  const updated=await snapshot({now,token:'fixture-secret',storeFactory,fetcher});
  assert.equal(updated.stale,false);
  assert.equal(fetches,6);
  const identical=await snapshot({now:now+1000,token:'fixture-secret',storeFactory,fetcher});
  assert.deepEqual(identical,updated);
  assert.equal(fetches,6);
  const stale=await snapshot({now:now+3_600_001,token:'fixture-secret',storeFactory,fetcher:async()=>new Response(null,{status:429})});
  assert.equal(stale.updatedAt,updated.updatedAt);
  assert.equal(stale.stale,true);
  assert.equal(publicSnapshot(stale,Date.parse('2026-12-13')).next,null);
  assert.doesNotMatch(JSON.stringify(publicSnapshot(stale,now)),/fixture-secret/);
});
test('dated club fallback expires at kickoff and does not invent later values',()=>{
  assert.equal(publicSnapshot(null,now)?.source,'club');
  assert.equal(publicSnapshot(null,Date.parse('2026-12-12T16:15:00Z')),null);
});
test('worker bridge fixes its origin, forwards no secrets, filters fields and drops expired fixture',async()=>{
  const receive = (payload) => async (url,options)=>{
    assert.equal(url,'https://coin-psg.meguiniahmed16.workers.dev/');
    assert.equal(options.headers,undefined);
    assert.equal(options.redirect,'error');
    return Response.json(payload);
  };
  const expected = {ligue1:1,champions:3,next:null,updatedAt:new Date(now-4_000_000).toISOString(),stale:true,source:'football-data'};
  const raw={...expected,stale:false,next:{home:'PSG',away:'Paris FC',utcDate:new Date(now-1).toISOString(),confirmed:true},secret:'not-public'};
  assert.deepEqual(await workerSnapshot(receive(raw),now),expected);
  assert.equal(await workerSnapshot(receive({...raw,ligue1:'1'}),now),null);
  assert.equal(await workerSnapshot(receive({...raw,updatedAt:'n/a'}),now),null);
  assert.equal(await workerSnapshot(receive({...raw,source:'fake'}),now),null);
  assert.equal(await workerSnapshot(async()=>new Response(null,{status:503}),now),null);
});
