export function createCall({getRecognition, play, respond, status, setMuted, context}) {
  let session = null;
  let input = null;
  let listening = false;
  let phase = "idle";
  let ended = false;
  let muted = false;
  const handled = (s) => session === s && !s.signal.aborted;
  function detachMic() {
    const previous = input; input = null; listening = false;
    if (previous) { try { previous.abort(); } catch {} }
  }
  function stop(message='Appel terminé') {
    session?.abort(); session = null;
    detachMic(); phase="idle"; ended = true; muted = false; setMuted(false);
    status(message);
  }
  function listen(s) {
    if (!handled(s) || muted || listening || phase!=="ready") return;
    if (s.turns >= 12) { stop('Appel terminé'); return; }
    const Recognition = getRecognition();
    if (!Recognition) { stop('Micro non compatible avec ce navigateur'); return; }
    const mic = new Recognition();
    input = mic; listening = true;
    const valid = () => input === mic && handled(s);
    mic.lang = 'fr-FR'; mic.interimResults = false; mic.continuous = false; mic.maxAlternatives = 1;
    mic.onstart = () => { if (valid()) status('Louise écoute'); };
    mic.onerror = e => { if (valid()) stop(
      e.error === 'no-speech' ? 'Aucune voix détectée. Appuie pour rappeler.' :
      'Micro inaccessible. Vérifie son autorisation puis rappelle.'); };
    mic.onend = () => { if (valid()) stop('Micro interrompu. Appuie pour rappeler.'); };
    mic.onresult = async event => {
      if (!valid()) return;
      const transcript = event.results[event.resultIndex]?.[0]?.transcript?.trim().slice(0,520);
      detachMic();
      if (!transcript) { stop('Aucune voix détectée. Appuie pour rappeler.'); return; }
      phase='busy'; status('Louise réfléchit');
      s.turns++;
      try {
        const sound = await respond(transcript, s.history, s.signal);
        if (!handled(s)) return;
        status('Louise parle');
        await play(sound,s.signal);
        if (handled(s)) {
          s.history = [...s.history, {role:'user',content:transcript.slice(0,320)}].slice(-2);
          context?.write(s.history);
          phase='ready'; status(muted?'Micro coupé':'Louise écoute'); listen(s);
        }
      } catch (e) {
        if (handled(s)) stop(e?.code === 'limit' ? 'Essai vocal terminé : plafond atteint' : 'Appel momentanément indisponible');
      }
    };
    try { mic.start(); } catch { stop('Micro inaccessible. Appuie pour rappeler.'); }
  }
  return {
    async start(greeting, available=Promise.resolve(true)) {
      if (session) return;
      ended = false;
      const s = new AbortController();
      s.turns=0; s.history=context?.read() ?? []; session=s; phase='busy';
      try {
        status('Connexion…');
        const clip = typeof greeting==='function' ? greeting() : greeting;
        if (clip) {
          status('Louise parle');
          try { await play(clip,s.signal); } catch { if (!handled(s)) return; }
        }
        if (!await available) { if(handled(s)) stop('Appel indisponible'); return; }
        if (handled(s)) { phase='ready'; listen(s); }
      } catch { if (handled(s)) stop('Impossible de lancer l’appel'); }
    },
    toggleMute() {
      if (ended || !session) return;
      muted = !muted; setMuted(muted);
      if (muted && listening) { detachMic(); status('Micro coupé'); }
      else if (!muted && !listening) listen(session);
    },
    stop
  };
}
