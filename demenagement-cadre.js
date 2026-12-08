(() => {
 const excerpt = document.getElementById('demenagement-extrait');
 const scene = globalThis.TreizeUpcomingData?.scenes?.find(entry => entry.id === 'demenagement');
 if (excerpt && Array.isArray(scene?.paragraphs)) {
  const frag = document.createDocumentFragment();
  for (const paragraph of scene.paragraphs) {
   const node = document.createElement('p');
   node.textContent = paragraph;
   frag.append(node);
  }
  excerpt.replaceChildren(frag);
  globalThis.TreizeAtlasPersonnages?.linkPeople(excerpt,scene.id,scene.chapter);
 }
 const reading = document.getElementById('extrait');
 if (reading) {
  function showReading() {
   if (location.hash !== '#extrait') return;
   reading.open = true;
   requestAnimationFrame(() => reading.scrollIntoView({block:'start'}));
  }
  window.addEventListener('hashchange',showReading);
  document.getElementById('vaneau-lire')?.addEventListener('click',() => {
   reading.open = true;
   reading.querySelector('summary')?.focus({preventScroll:true});
  });
  showReading();
 }
 const frame = document.getElementById('jeu-demenagement');
 if (!frame) return;
 window.addEventListener('message', event => {
  if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
  const message = event.data;
  if (message?.type !== 'tda-demenagement-height' || !Number.isFinite(message.height)) return;
  frame.style.height = Math.min(1150, Math.max(230, Math.round(message.height))) + 'px';
 });
})();
