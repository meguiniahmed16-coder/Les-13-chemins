const ORIGIN = 'https://tectonique-des-ames.com';
const PLATFORMS = ['facebook', 'linkedin', 'whatsapp'];
const EXTRA_ARRIVALS = ['instagram', 'x'];
const EXTRA_SHARE_STARTS = ['x'];
const VIEW_SOURCES = ['direct', ...PLATFORMS, ...EXTRA_ARRIVALS, 'copy'];

const send = (body, status = 200) =>
  Response.json(body, { status, headers: {
    'cache-control': 'no-store', 'x-content-type-options': 'nosniff'
  }});

async function shortJson(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error('missing body');
  const chunks = [];
  let size = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 320) {
      await reader.cancel();
      throw Error('request too large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let pos = 0;
  for (const chunk of chunks) { bytes.set(chunk, pos); pos += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/voyage' || url.search) return send({error:'Introuvable.'}, 404);
    try {
      if (request.method === 'GET') {
        const [config, rows, extra, extraShares] = await env.STATS.batch([
          env.STATS.prepare('SELECT since FROM voyage_stats_config WHERE id=1'),
          env.STATS.prepare('SELECT kind, source, total FROM voyage_aggregate'),
          env.STATS.prepare('SELECT source, total FROM voyage_extra_arrivals'),
          env.STATS.prepare('SELECT source, total FROM voyage_extra_share_starts')
        ]);
        if (!config.results?.[0]?.since) return send({error:'Compteur indisponible.'}, 503);
        const sources = Object.fromEntries([...PLATFORMS, ...EXTRA_ARRIVALS].map(name => [name, {views:0, shareStarts:0}]));
        const result = {since:config.results[0].since, views:0, sources, copied:0};
        for (const row of rows.results) {
          if (row.kind === 'view' && VIEW_SOURCES.includes(row.source)) {
            result.views += row.total;
            if (sources[row.source]) sources[row.source].views += row.total;
          } else if (row.kind === 'share_start' && PLATFORMS.includes(row.source)) {
            sources[row.source].shareStarts += row.total;
          } else if (row.kind === 'copy' && row.source === 'copy') result.copied += row.total;
        }
        for (const row of extra.results) {
          if (!EXTRA_ARRIVALS.includes(row.source)) continue;
          result.views += row.total;
          sources[row.source].views += row.total;
        }
        for (const row of extraShares.results) {
          if (EXTRA_SHARE_STARTS.includes(row.source)) sources[row.source].shareStarts += row.total;
        }
        return send(result);
      }
      if (request.method !== 'POST') return send({error:'Méthode non autorisée.'}, 405);
      const origin = request.headers.get('origin');
      const site = request.headers.get('sec-fetch-site');
      if (origin !== ORIGIN || (site && site !== 'same-origin')) return send({error:'Origine non autorisée.'}, 403);
      if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return send({error:'Format non autorisé.'}, 415);
      let payload;
      try { payload = await shortJson(request); } catch { return send({error:'Données invalides.'}, 400); }
      if (!payload || Object.keys(payload).length !== 2 ||
        !((payload.kind === 'view' && VIEW_SOURCES.includes(payload.source)) ||
          (payload.kind === 'share_start' && (PLATFORMS.includes(payload.source) || EXTRA_SHARE_STARTS.includes(payload.source))) ||
          (payload.kind === 'copy' && payload.source === 'copy'))) {
        return send({error:'Choix de compteur invalide.'}, 400);
      }
      if (payload.kind === 'view' && EXTRA_ARRIVALS.includes(payload.source)) {
        await env.STATS.prepare('INSERT INTO voyage_extra_arrivals(source,total) VALUES(?,1) ON CONFLICT(source) DO UPDATE SET total=total+1')
          .bind(payload.source).run();
      } else if (payload.kind === 'share_start' && EXTRA_SHARE_STARTS.includes(payload.source)) {
        await env.STATS.prepare('INSERT INTO voyage_extra_share_starts(source,total) VALUES(?,1) ON CONFLICT(source) DO UPDATE SET total=total+1')
          .bind(payload.source).run();
      } else {
        await env.STATS.prepare('INSERT INTO voyage_aggregate(kind,source,total) VALUES(?,?,1) ON CONFLICT(kind,source) DO UPDATE SET total=total+1')
          .bind(payload.kind,payload.source).run();
      }
      return send({ok:true});
    } catch { return send({error:'Compteur indisponible.'},503); }
  }
};
