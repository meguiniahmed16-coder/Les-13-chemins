import { spokenAnswer } from './budget.mjs';
export async function voiceReply(env, result, origin) {
  const spoken = spokenAnswer(result.answer);
  const headers = {'cache-control':'private, no-store','access-control-allow-origin':origin,vary:'Origin','x-content-type-options':'nosniff'};
  if (!env.LOUISE_VOICE || env.LOUISE_PILOT_OPEN !== 'true' || !env.QUOTA || !spoken)
    return new Response(null,{status:503,headers});
  try {
    const quota = env.QUOTA.get(env.QUOTA.idFromName('louise-public-pilot-2026-12-08'));
    const hold=await quota.fetch('https://quota/reserve-voice',{method:'POST',body:spoken});
    if (hold.status!==204) return new Response(null,{status:hold.status===429?429:503,headers});
    const result = await env.LOUISE_VOICE.synthesize(spoken);
    if (!result.ok || !result.body || result.headers.get('content-type')!=='audio/wav')
      return new Response(null,{status:result.status===429?429:503,headers});
    return new Response(result.body,{headers:{...headers,'content-type':'audio/wav'}});
  } catch {
    return new Response(null,{status:503,headers});
  }
}
