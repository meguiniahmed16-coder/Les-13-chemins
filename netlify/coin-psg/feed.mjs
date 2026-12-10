import {publicSnapshot,snapshot,workerSnapshot} from './lib/coin-psg.mjs';

export default async function handler(request) {
  if (request.method !== 'GET') return new Response(null,{status:405,headers:{allow:'GET'}});
  const remote = process.env.FOOTBALL_DATA_API_TOKEN?.trim() ? null : await workerSnapshot();
  const data = remote || publicSnapshot(await snapshot());
  return Response.json(data || {available:false}, {
    status:data ? 200 : 503,
    headers:{
      'cache-control':'public, max-age=60',
      'netlify-cdn-cache-control':data && data.source !== 'club' && !data.stale ? 'public, durable, s-maxage=300' : 'public, durable, s-maxage=60',
      'x-robots-tag':'noindex',
      'x-content-type-options':'nosniff'
    }
  });
}

export const config = {path:'/api/coin-psg'};
