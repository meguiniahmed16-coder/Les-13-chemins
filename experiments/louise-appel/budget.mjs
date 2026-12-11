export const LIMIT = 5000;
export const MAX_TURN = 320;
export const BUDGET_KEY = 'louise-public-pilot-2026-12-08';
const encoder = new TextEncoder();
export function spokenAnswer(answer) {
  // No SSML, control tags, hyperlinks, zero-width markers, or fragmented Unicode.
  let plain = String(answer || '').normalize('NFC')
    .replace(/<[^>]*>/gu, '').replace(/(?:https?:\/\/|www\.)\S*/giu, '')
    .replace(/[^\p{L}\p{M}\p{N}\s.,;:!?…’'«»()–-]/gu, '')
    .replace(/\s+/gu, ' ').trim();
  const sentences = plain.match(/[^.!?…]+[.!?…]+/gu) || [];
  let short = sentences.slice(0, 2).join('').trim();
  if (short && encoder.encode(short).length <= MAX_TURN) return short;
  plain = Array.from(plain).reduce((out, ch) => out.closed ? out :
    encoder.encode(out.value+ch).length <= MAX_TURN-3
      ? {value:out.value+ch,closed:false} : {...out,closed:true},{value:'',closed:false}).value;
  return plain.length && encoder.encode(plain).length >= MAX_TURN-7
    ? (plain.replace(/\s+\S*$/u,'') || plain).replace(/(?:\s+|^)Ahmed$/u,'').replace(/[,;:\s]+$/u,'')+'.'
    : plain;
}
export async function reserveLifetime(storage, spoken) {
  // UTF-8 bytes conservatively bound billable characters, including accents.
  // Reserve before upstream fetch, never retry or refund uncertain attempts.
  const cost = encoder.encode(spoken).length;
  if (!cost || cost > MAX_TURN) return false;
  return storage.transaction(async tx => {
    const used = (await tx.get(BUDGET_KEY)) ?? 0;
    if (!Number.isSafeInteger(used) || used < 0 || used + cost > LIMIT) return false;
    await tx.put(BUDGET_KEY, used + cost);
    return true;
  });
}
