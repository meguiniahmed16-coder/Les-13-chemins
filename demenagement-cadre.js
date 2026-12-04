(() => {
 const frame = document.getElementById('jeu-demenagement');
 if (!frame) return;
 window.addEventListener('message', event => {
  if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
  const message = event.data;
  if (message?.type !== 'tda-demenagement-height' || !Number.isFinite(message.height)) return;
  frame.style.height = Math.min(1150, Math.max(230, Math.round(message.height))) + 'px';
 });
})();
