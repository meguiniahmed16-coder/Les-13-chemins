(() => {
  const panel = document.querySelector('#journal-inscription');
  const launch = document.querySelector('[data-journal-inscription]');
  if (!panel || !launch || typeof panel.showModal !== 'function') return;
  const frame = panel.querySelector('iframe');
  launch.setAttribute('aria-haspopup', 'dialog');
  launch.setAttribute('aria-controls', panel.id);
  launch.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (!frame.hasAttribute('src')) frame.src = launch.href;
    if (!panel.open) panel.showModal();
  });
  panel.addEventListener('close', () => launch.focus());
})();
