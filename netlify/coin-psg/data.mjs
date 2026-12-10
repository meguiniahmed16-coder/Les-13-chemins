import {getStore} from '@netlify/blobs';

const API = 'https://api.football-data.org/v4';
const PSG = 524;
const KEY = 'latest-v1';
const MAX_AGE = 60 * 60 * 1000;
const day = 24 * 60 * 60 * 1000;
const allowed = new Set(['FL1','CL']);
const phase = new Set(['LEAGUE_STAGE','LEAGUE_PHASE','REGULAR_SEASON','GROUP_STAGE']);
let memory = null;
let failedUntil = 0;
let loading = null;

export function rankFrom(payload, code) {
  if (payload?.competition?.code !== code || !Array.isArray(payload.standings)) throw new Error('format');
  const tables = payload.standings.filter(t => t.type === 'TOTAL' && Array.isArray(t.table));
  // Do not mistake a small old-format group table for the modern league phase.
  const table = code === 'CL'
    ? tables.find(t => phase.has(t.stage) && t.table.length > 8)
    : tables.find(t => t.stage === 'REGULAR_SEASON') || tables[0];
  const row = table?.table.find(r => r?.team?.id === PSG);
  return Number.isInteger(row?.position) && row.position > 0 && row.position <= 50 ? row.position : null;
}

function teamName(team) {
  if (team?.id === PSG) return 'PSG';
  const name = team?.shortName || team?.name;
  return typeof name === 'string' && name.trim() ? name.trim().slice(0,80) : null;
}

export function nextFrom(payload, now) {
  if (!Array.isArray(payload?.matches)) throw new Error('format');
  return payload.matches
    .filter(m => allowed.has(m?.competition?.code) && ['SCHEDULED','TIMED'].includes(m.status)
      && (m.homeTeam?.id === PSG || m.awayTeam?.id === PSG)
      && Date.parse(m.utcDate) > now && teamName(m.homeTeam) && teamName(m.awayTeam))
    .sort((a,b) => Date.parse(a.utcDate) - Date.parse(b.utcDate))
    .map(m => ({
      home:teamName(m.homeTeam), away:teamName(m.awayTeam),
      utcDate:new Date(m.utcDate).toISOString(),
      confirmed:m.status === 'TIMED'
    }))[0] || null;
}

export async function collect(token, now = Date.now(), fetcher = fetch) {
  const date = t => new Date(t).toISOString().slice(0,10);
  const query = new URLSearchParams({competitions:'FL1,CL', dateFrom:date(now), dateTo:date(now+70*day)});
  const get = async (path) => {
    const r = await fetcher(API + path, {headers:{'X-Auth-Token':token}, redirect:'error', signal:AbortSignal.timeout(6_000)});
    if (!r.ok) throw new Error('upstream');
    return await r.json();
  };
  const [l1, cl, fixtures] = await Promise.all([
    get('/competitions/FL1/standings'), get('/competitions/CL/standings'), get('/teams/524/matches?' + query)
  ]);
  return {ligue1:rankFrom(l1,'FL1'), champions:rankFrom(cl,'CL'), next:nextFrom(fixtures,now), updatedAt:new Date(now).toISOString()};
}

function isSnapshot(value) {
  return value && Number.isFinite(Date.parse(value.updatedAt));
}

export async function snapshot({now=Date.now(), token=process.env.FOOTBALL_DATA_API_TOKEN, storeFactory=()=>getStore({name:'coin-psg',consistency:'strong'}), fetcher=fetch} = {}) {
  let store;
  let previous = memory;
  try {
    store = storeFactory();
    if (!isSnapshot(previous) || now - Date.parse(previous.updatedAt) >= MAX_AGE) {
      const saved = await store.get(KEY,{type:'json'});
      if (isSnapshot(saved) && (!isSnapshot(previous) || Date.parse(saved.updatedAt) >= Date.parse(previous.updatedAt))) previous = saved;
    }
  } catch { /* Continue with an in-process snapshot if available. */ }
  if (isSnapshot(previous) && now - Date.parse(previous.updatedAt) < MAX_AGE) return {...previous, stale:false};
  if (!token?.trim() || now < failedUntil) return isSnapshot(previous) ? {...previous, stale:true} : null;
  if (!loading) loading = (async () => {
    try {
      const fresh = await collect(token.trim(),now,fetcher);
      memory = fresh;
      await store?.setJSON(KEY,fresh).catch(()=>{});
      return {...fresh, stale:false};
    } catch {
      failedUntil = now + 5 * 60 * 1000;
      return isSnapshot(previous) ? {...previous, stale:true} : null;
    } finally { loading = null; }
  })();
  return await loading;
}

// Official club snapshot verified on 10 December; retire it before kick-off.
const initial = {
  ligue1:1, champions:3, next:{home:'PSG',away:'Paris FC',utcDate:'2026-12-12T16:15:00Z',confirmed:true},
  updatedAt:'2026-12-10T00:00:00Z', stale:false, source:'club'
};

export function publicSnapshot(value, now=Date.now()) {
  if (!value) return now < Date.parse(initial.next.utcDate) ? initial : null;
  const next = Date.parse(value.next?.utcDate) > now ? value.next : null;
  return {ligue1:value.ligue1,champions:value.champions,next,updatedAt:value.updatedAt,stale:value.stale,source:'football-data'};
}

const WORKER = 'https://coin-psg.meguiniahmed16.workers.dev/';
const validRank = (rank) => rank === null || (Number.isInteger(rank) && rank >= 1 && rank <= 50);
const validName = (name) => typeof name === 'string' && name.trim() && name.length <= 80;

// Retrieve only public, normalized data from the dedicated worker. Never forward cookies or secrets.
export async function workerSnapshot(fetcher=fetch,now=Date.now()) {
  try {
    const response = await fetcher(WORKER,{redirect:'error',signal:AbortSignal.timeout(3_200)});
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null;
    const value = await response.json();
    const updated = Date.parse(value?.updatedAt);
    if (value?.source !== 'football-data' || !Number.isFinite(updated) || updated > now + 5*60_000
      || !validRank(value.ligue1) || !validRank(value.champions) || typeof value.stale !== 'boolean') return null;
    let next = null;
    if (value.next !== null) {
      const match = value.next;
      const kickoff = Date.parse(match?.utcDate);
      if (!Number.isFinite(kickoff) || !validName(match?.home) || !validName(match?.away) || typeof match.confirmed !== 'boolean') return null;
      if (kickoff > now) next = {home:match.home.trim(),away:match.away.trim(),utcDate:new Date(kickoff).toISOString(),confirmed:match.confirmed};
    }
    return {
      ligue1:value.ligue1,champions:value.champions,next,updatedAt:new Date(updated).toISOString(),
      stale:value.stale || now - updated >= MAX_AGE,source:'football-data'
    };
  } catch { return null; }
}
