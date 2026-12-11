import { spokenAnswer, MAX_TURN } from './budget.mjs';
const invite = 'Si tu veux garder le fil, tu peux t’abonner au Journal des chemins.';
export function prepareSpeech(answer, journal=false) {
  const spoken=spokenAnswer(answer);
  if(!journal||!spoken)return {spoken,offered:false};
  if(/Journal des chemins/i.test(spoken))return {spoken,offered:true};
  const first=spoken.match(/^.{1,}?[.!?…](?=\s|$)/u)?.[0];
  const encoder=new TextEncoder();
  for(const candidate of [spoken,first]){
    if(!candidate)continue;
    const clean=candidate.replace(/[,;:\s]+$/u,'');
    const combined=clean+(/[.!?…]$/u.test(clean)?' ':'. ')+invite;
    if(encoder.encode(combined).length<=MAX_TURN&&spokenAnswer(combined)===combined)return {spoken:combined,offered:true};
  }
  return {spoken,offered:false};
}
export async function voiceReply(env, result, origin, {journal=false,decisionMs=0}={}) {
  const soundStarted=Date.now();
  const {spoken,offered} = prepareSpeech(result.answer,journal);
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
    const audible=btoa(String.fromCharCode(...new TextEncoder().encode(spoken)));
    return new Response(result.body,{headers:{...headers,'content-type':'audio/wav',
      'server-timing':`guide;dur=${decisionMs}, voice;dur=${Date.now()-soundStarted}`,'x-louise-last-reply':audible,'access-control-expose-headers':'x-louise-last-reply, x-louise-journal',
      ...(offered?{'x-louise-journal':'1'}:{})}});

  } catch {
    return new Response(null,{status:503,headers});
  }
}
