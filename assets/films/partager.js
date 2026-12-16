(() => {
  const actions = document.querySelector('[data-film-actions]');
  if (!actions) return;
  const button = actions.querySelector('[data-film-share]');
  const input = actions.querySelector('input');
  const status = actions.querySelector('[role=status]');
  const url = document.querySelector('link[rel=canonical]').href;
  const title = document.querySelector('meta[property="og:title"]').content;
  button.hidden = false;
  button.addEventListener('click', async () => {
    status.textContent = '';
    input.hidden = true;
    if (navigator.share) {
      try { await navigator.share({title, url}); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Lien du film copié.';
    } catch {
      input.value = url;
      input.hidden = false;
      input.focus();
      input.select();
      status.textContent = 'Copie ce lien pour partager le film.';
    }
  });
})();
