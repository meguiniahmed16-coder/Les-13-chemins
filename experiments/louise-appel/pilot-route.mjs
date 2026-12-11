import { spokenAnswer, MAX_TURN } from './budget.mjs';
const invite = 'Si tu veux garder le fil, tu peux t’abonner au Journal des chemins.';
const journalWords=/\b(?:newsletter|journal des chemins|lettre d information|bulletin par mail|desabonn\w*)\b/;
const followWords=/\b(?:suivre (?:la suite|le projet|les prochains|les nouvelles)|rester au courant|recevoir (?:les nouvelles|les prochains|des nouvelles)|etre (?:prevenu|tenu au courant)|garder le fil)\b/;
const subscribeWords=/\b(?:abonne toi|(?:t|vous|m|s) abonn\w*|inscri\w* (?:toi|vous|au journal|a la newsletter)|abonnement)\b/;
const plainJournal=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const asksJournal=question=>{const q=plainJournal(question);return journalWords.test(q)||/\b(?:m abonner|me desabonner|m inscrire au journal)\b/.test(q);};
export function allowJournalCue(question,turn,requested){
 const q=plainJournal(question);
 return requested===true&&Number.isSafeInteger(turn)&&turn>=3&&turn<=12&&followWords.test(q)&&!asksJournal(question)&&!/^non\b/.test(q)&&!/\b(?:pas|sans|arrete|jamais)\b/.test(q);
}
export function removeUnaskedJournal(answer,question){
 if(asksJournal(question))return answer;
 return (String(answer??'').match(/[^.!?…]+[.!?…]*|[.!?…]+/gu)??[])
  .filter(line=>{const q=plainJournal(line);return !subscribeWords.test(q)&&!(journalWords.test(q)&&followWords.test(q));})
  .join('').trim();
}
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
export async function voiceReply(env, result, origin, {journal=false,decisionMs=0,acceptText=false,author=false}={}) {
  const soundStarted=Date.now();
  const {spoken,offered} = prepareSpeech(result.answer,journal);
  const headers = {'cache-control':'private, no-store','access-control-allow-origin':origin,vary:'Origin, Cookie','x-content-type-options':'nosniff','x-louise-author':author?'1':'0'};
  const noVoice=(reason,status)=>{
    const info={...headers,'x-louise-voice-status':reason,'access-control-expose-headers':'x-louise-voice-status, x-louise-author'};
    if(!acceptText)return new Response(null,{status,headers:info});
    return Response.json({answer:result.answer,voiceStatus:reason},{status:200,headers:info});
  };
  if (!env.LOUISE_VOICE || env.LOUISE_PILOT_OPEN !== 'true' || !env.QUOTA || !spoken)
    return noVoice('voice-unavailable',503);
  try {
    const quota = env.QUOTA.get(env.QUOTA.idFromName('louise-public-pilot-2026-12-08'));
    const hold=await quota.fetch('https://quota/reserve-voice',{method:'POST',body:spoken});
    if (hold.status!==204) return hold.status===429?noVoice('pilot-cap',429):noVoice('voice-unavailable',503);
    const audio = await env.LOUISE_VOICE.synthesize(spoken);
    if (!audio.ok || !audio.body || audio.headers.get('content-type')!=='audio/wav')
      return audio.status===429?noVoice('voice-provider-limit',429):noVoice('voice-unavailable',503);
    const audible=btoa(String.fromCharCode(...new TextEncoder().encode(spoken)));
    return new Response(audio.body,{headers:{...headers,'content-type':'audio/wav',
      'server-timing':`guide;dur=${decisionMs}, voice;dur=${Date.now()-soundStarted}`,'x-louise-last-reply':audible,'access-control-expose-headers':'x-louise-last-reply, x-louise-journal, x-louise-author',
      ...(offered?{'x-louise-journal':'1'}:{})}});
  } catch {
    return noVoice('voice-unavailable',503);
  }
}
