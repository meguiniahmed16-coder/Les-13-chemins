import { spokenAnswer } from './budget.mjs';
import { voiceCredential } from '../../membres/voice-settings.mjs';
import { cartesiaSpeech } from '../../membres/cartesia-speech.mjs';
const voice = 'e70cceed-576e-4fc1-9fc1-f1e137f15367';
export async function pilotVoice(env, text, {credential=voiceCredential,speak=cartesiaSpeech}={}) {
  // An owner-approved pilot uses the existing credential internally.
  // Account billing settings are not changed; Guide reserves against the lifetime cap.
  if (env.LOUISE_PILOT_AUTHORIZED !== 'true') return new Response(null,{status:503});
  if (typeof text!=='string' || !text || spokenAnswer(text)!==text) return new Response(null,{status:400});
  const signal=AbortSignal.timeout(10000);
  try {
    const key=await credential(env,'cartesia');
    if (!key) return new Response(null,{status:503});
    const body=await speak(key,voice,text,signal);
    return new Response(body,{status:200,headers:{'content-type':'audio/wav','cache-control':'private, no-store','x-content-type-options':'nosniff'}});
  } catch(e) {
    return new Response(null,{status:e?.voiceStatus===429?429:503});
  }
}
