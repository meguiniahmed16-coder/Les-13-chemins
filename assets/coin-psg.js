(() => {
  const panel = document.getElementById('coin-psg');
  if (!panel) return;
  const wide = matchMedia('(min-width:1040px)');
  const compact = panel.hasAttribute('data-compact');
  const setLayout = () => {
    panel.toggleAttribute('data-wide', wide.matches && !compact);
    if (!compact) panel.open = wide.matches;
  };
  const set = (key, value) => { panel.querySelector('[data-psg-' + key + ']').textContent = value; };
  const rank = (value) => Number.isInteger(value) && value > 0 ? value + (value === 1 ? 'er' : 'e') : '—';
  const date = (value, withTime) => new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium', ...(withTime ? {timeStyle:'short'} : {}), timeZone:'Europe/Paris'
  }).format(new Date(value));
  let attempts = 0;
  let lastLoad = -Infinity;
  let pending = false;
  async function load() {
    if (!panel.open || document.hidden || pending || Date.now() - lastLoad < 60_000) return;
    pending = true;
    try {
      const response = await fetch('/api/coin-psg', {signal:AbortSignal.timeout(7_500)});
      if (!response.ok) throw new Error();
      const data = await response.json();
      const stamp = Date.parse(data.updatedAt);
      if (!Number.isFinite(stamp)) throw new Error();
      set('ligue1', rank(data.ligue1));
      set('champions', rank(data.champions));
      if (data.next && Date.parse(data.next.utcDate) > Date.now()) {
        set('match', data.next.home + ' – ' + data.next.away);
        set('kickoff', date(data.next.utcDate, data.next.confirmed) + (data.next.confirmed ? '' : ' · horaire à confirmer'));
      } else {
        set('match', 'À consulter'); set('kickoff', '');
      }
      set('status', data.source === 'club'
        ? 'Source officielle du PSG · vérifiée le ' + date(stamp, false)
        : (data.stale ? 'Dernière donnée disponible : ' : 'Mis à jour le ') + date(stamp, true));
      panel.querySelector('[data-psg-credit]').hidden = data.source !== 'football-data';
      lastLoad = Date.now();
    } catch {
      attempts += 1;
      set('status', 'Mise à jour automatique indisponible. Voir les liens officiels.');
      if (attempts > 1) lastLoad = Date.now();
    } finally { pending = false; }
  }
  setLayout();
  wide.addEventListener('change', setLayout);
  panel.addEventListener('toggle', load);
  document.addEventListener('visibilitychange', load);
  setInterval(load, 15 * 60_000);
  load();
})();
