export function createCall({getRecognition, play, respond, status, setMuted, context}) {
  let session = null;
  let input = null;
  let listening = false;
  let phase = "idle";
  let ended = false;
  let muted = false;
  let endGrace;
  const retryMessage="Micro interrompu. Touche le micro pour reprendre.";
  const handled = (s) => session === s && !s.signal.aborted;
  function detachMic() {
    clearTimeout(endGrace);
    const previous = input; input = null; listening = false;
    if (previous) { try { previous.abort(); } catch {} }
  }
  function stop(message='Appel terminé') {
    session?.abort(); session = null;
    detachMic(); phase="idle"; ended = true; muted = false; setMuted(false);
    status(message);
  }
  function pauseMic(s,message){
    if(!handled(s))return;
    detachMic();phase='retry';status(message,{canRetry:true});
  }
  function listen(s) {
    if (!handled(s) || muted || listening || phase!=="ready") return;
    if (s.turns >= 12) { stop('Appel terminé'); return; }
    const Recognition = getRecognition();
    if (!Recognition) { stop('Micro non compatible avec ce navigateur'); return; }
    let mic;
    try{mic=new Recognition();}catch{pauseMic(s,retryMessage);return;}
    input = mic; listening = true;
    const valid = () => input === mic && handled(s);
    mic.lang = 'fr-FR'; mic.interimResults = false; mic.continuous = false; mic.maxAlternatives = 1;
    mic.onstart = () => { if (valid()) status('Louise écoute'); };
    mic.onerror = e => {
      if(!valid())return;
      const denied=['not-allowed','service-not-allowed','audio-capture'].includes(e.error);
      pauseMic(s,denied?'Micro indisponible. Vérifie son accès, puis touche le micro.':
        e.error==='no-speech'?'Je ne t’ai pas entendu. Touche le micro pour reprendre.':retryMessage);
    };
    mic.onend = () => {
      if(!valid())return;
      // The recognition service can disconnect before delivering its final result.
      clearTimeout(endGrace);
      endGrace=setTimeout(()=>{if(valid())pauseMic(s,retryMessage);},220);
    };
    mic.onresult = async event => {
      if (!valid()) return;
      const transcript = event.results[event.resultIndex]?.[0]?.transcript?.trim().slice(0,520);
      detachMic();
      if (!transcript) { pauseMic(s,'Je ne t’ai pas entendu. Touche le micro pour reprendre.'); return; }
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
    try { status('Micro en cours d’ouverture…');mic.start(); } catch { pauseMic(s,retryMessage); }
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
      if(phase==='retry'&&!muted){
        // Keep start() in the tap handler: mobile Chrome can require a fresh gesture.
        phase='ready';listen(session);return;
      }
      muted = !muted; setMuted(muted);
      if (muted && listening) { detachMic(); status('Micro coupé'); }
      else if (!muted && !listening) listen(session);
    },
    stop
  };
}
