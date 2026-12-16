// The blog and the digital double share one document. Only a deliberate
// conversation entry may open this film. The existing consent form owns /start.
(() => {
  const box = document.getElementById('ahmed-film');
  const section = document.getElementById('conversationSection');
  const replay = document.getElementById('ahmed-film-replay');
  if (!box || !section || !replay || typeof box.showModal !== 'function') return;
  const video = box.querySelector('video');
  const skip = box.querySelector('[data-skip]');
  const sound = box.querySelector('[data-sound]');
  const message = box.querySelector('[role=status]');
  const key = 'ahmed-intro-cartesia-1';
  const query = new URLSearchParams(location.search);
  const target = () => ['#ahmed-numerique','#conversationSection'].includes(location.hash) ||
    (!location.hash && query.get('entree') === 'guide');
  let seen = false;
  try { seen = sessionStorage.getItem(key) === '1'; } catch {}
  function remember(){
    seen = true;
    try { sessionStorage.setItem(key, '1'); } catch {}
  }
  function finish(focus=true){
    if (!box.open) return;
    const exit=document.fullscreenElement && box.contains(document.fullscreenElement)
      ? document.exitFullscreen().catch(() => {}) : Promise.resolve();
    video.pause();
    box.close();
    video.removeAttribute('src');
    video.load();
    if (focus) exit.then(() => {
      if (box.open) return;
      section.focus({preventScroll:true});
      section.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  function updateSound(){
    sound.toggleAttribute('data-muted', video.muted);
    sound.querySelector('span').textContent = video.muted ? 'Activer le son' : 'Couper le son';
  }
  async function begin(userGesture){
    if (box.open) return;
    box.showModal();
    remember();
    message.textContent = '';
    sound.hidden = false;
    video.poster = video.dataset.poster;
    video.src = video.dataset.src;
    video.muted = !userGesture;
    updateSound();
    if (!userGesture && (matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData)) return;
    try { await video.play(); } catch { /* La lecture manuelle reste disponible. */ }
  }
  function onEntry(){
    if (!target()) { finish(false); return; }
    if (query.get('intro') === 'terminee') { remember(); return; }
    if (seen || query.has('question') || document.body.classList.contains('active')
        || document.getElementById('introPanel').hidden) return;
    void begin(false);
  }
  skip.addEventListener('click', () => finish());
  box.addEventListener('cancel', e => { e.preventDefault(); finish(); });
  video.addEventListener('ended', () => finish());
  video.addEventListener('volumechange', updateSound);
  video.addEventListener('error', () => {
    if (!box.open || !video.hasAttribute('src')) return;
    sound.hidden = true;
    message.textContent = 'Vidéo indisponible. Tu peux passer directement à la conversation.';
  });
  sound.addEventListener('click', () => {
    video.muted = !video.muted;
    if (!video.muted) {
      if (!video.volume) video.volume = 1;
      if (video.paused) video.play().catch(() => {});
    }
    updateSound();
  });
  replay.addEventListener('click', event => { event.preventDefault(); void begin(true); });
  addEventListener('hashchange', onEntry);
  addEventListener('pagehide', () => finish(false));
  document.addEventListener('ahmed-3d-ready', () => finish(false));
  onEntry();
})();
