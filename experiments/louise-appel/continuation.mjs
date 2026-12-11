export const DAY = 24 * 60 * 60 * 1000;
const greetingKey = 'tda:louise:dernier-bonjour';
const contextKey = 'tda:louise:questions-recentes';
const get = (storage,key) => { try { return storage()?.getItem(key); } catch { return null; } };
const put = (storage,key,value) => { try { storage()?.setItem(key,value); } catch {} };
export function createGreeting(storage, clock = Date.now) {
  let last = null;
  return {
    next() {
      const raw = get(storage,greetingKey);
      const saved = raw == null ? NaN : Number(raw);
      const previous = Math.max(last ?? -Infinity, Number.isFinite(saved) ? saved : -Infinity);
      const now = clock();
      if (previous !== -Infinity && now - previous < DAY) return null;
      last = now;
      put(storage,greetingKey,String(now));
      return previous === -Infinity ? 'intro' : 'bonjour';
    }
  };
}
const tidy = rows => (Array.isArray(rows) ? rows : []).filter(v => v?.role === 'user' &&
  typeof v.content === 'string' && v.content.trim()).slice(-2).map(v => ({role:'user',content:v.content.trim().slice(0,320)}));
export function createCallContext(storage, clock = Date.now) {
  let memory;
  return {
    read() {
      let entry = memory;
      if (!entry) {
        try { entry = JSON.parse(get(storage,contextKey)); } catch {}
      }
      const elapsed = clock() - entry?.at;
      if (elapsed >= 0 && elapsed < DAY) return tidy(entry.rows);
      memory = undefined;
      try { storage()?.removeItem(contextKey); } catch {}
      return [];
    },
    write(rows) {
      memory = {at:clock(),rows:tidy(rows)};
      put(storage,contextKey,JSON.stringify(memory));
    }
  };
}

const journalKey = 'tda:louise:dernier-journal';
export function createJournalCue(storage, clock = Date.now) {
 let last = null;
 return {
  shouldOffer() {
   const raw = get(storage,journalKey);
   const saved = raw == null ? NaN : Number(raw);
   const previous = Math.max(last ?? -Infinity,Number.isFinite(saved)?saved:-Infinity);
   return clock()-previous>=DAY;
  },
  markOffered() {
   last=clock();
   put(storage,journalKey,String(last));
  }
 };
}
