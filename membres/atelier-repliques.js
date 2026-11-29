// Valeurs des formes présentes sur les lèvres, les joues et l’intérieur de la bouche des deux modèles.
const shapes = {
  repos: {}, MBP: {Pincer: .76}, A: {Ouvrir: .72},
  O: {Ouvrir: .48, Rond: .76}, OU: {Ouvrir: .24, Rond: 1},
  IE: {Ouvrir: .22, SourireG: .30, SourireD: .30, Decouvrir: .24},
  L: {Ouvrir: .34, Decouvrir: .22}, K: {Ouvrir: .35},
  CH: {Ouvrir: .21, Rond: .48}, FV: {Ouvrir: .14, Decouvrir: .42}
};

export async function prepareSpeech(gltf) {
  const clips = gltf.parser.json.extras?.repliques || [];
  const sources = [];
  const bindings = [];
  gltf.scene.traverse(mesh => {
    if (!mesh.morphTargetDictionary || !('Ouvrir' in mesh.morphTargetDictionary)) return;
    for (const [name, index] of Object.entries(mesh.morphTargetDictionary)) {
      bindings.push({weights: mesh.morphTargetInfluences, name, index});
    }
  });
  if (!clips.length || !bindings.length) throw Error('Les prises de voix ou les formes de bouche sont absentes.');
  try {
    for (const clip of clips) {
      const buffer = await gltf.parser.getDependency('bufferView', clip.bufferView);
      sources.push({...clip, url: URL.createObjectURL(new Blob([buffer], {type:'audio/wav'}))});
    }
  } catch (error) {
    sources.forEach(clip => URL.revokeObjectURL(clip.url));
    throw error;
  }
  const audio = new Audio();
  let playing = null;
  function reset() {
    for (const {weights, index} of bindings) weights[index] = 0;
  }
  function stop() {
    audio.pause();
    playing = null;
    reset();
  }
  function update() {
    if (!playing || audio.paused || audio.ended) return;
    const time = audio.currentTime;
    const i = Math.min(Math.floor(time * 50), playing.level.length - 1);
    const gain = .52 + .48 * playing.level[Math.max(0,i)];
    // Overlap successive phonemes by a few milliseconds while the WAV remains the sole clock.
    const weights = {};
    for (const [start, end, shape] of playing.cues) {
      const ramp = Math.min(.031, (end-start)*.4);
      const blend = Math.min(1,(time-start+ramp)/(2*ramp),(end-time+ramp)/(2*ramp));
      if (blend <= 0 || !shapes[shape]) continue;
      for (const [key, amount] of Object.entries(shapes[shape])) {
        weights[key] = (weights[key] || 0) + blend * amount * (key === 'Ouvrir' ? gain : 1);
      }
    }
    for (const b of bindings) b.weights[b.index] = Math.min(1, weights[b.name] || 0);
  }
  audio.onended = stop;
  return {
    clips: sources, media: audio, update, stop,
    play(index) {
      stop();
      playing = sources[index];
      audio.src = playing.url;
      return audio.play();
    },
    dispose() {
      stop(); audio.onended = null; audio.removeAttribute('src'); audio.load();
      for (const clip of sources) URL.revokeObjectURL(clip.url);
    }
  };
}
