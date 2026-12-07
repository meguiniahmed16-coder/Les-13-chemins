(() => {
  const area = document.getElementById('voyage-partage');
  if (!area) return;
  const endpoint = '/api/statistiques-billet/voyage';
  const baseURL = new URL('/blog/ou-demarre-le-voyage/', location.origin);
  const number = new Intl.NumberFormat('fr-FR');
  const channels = {
    facebook: ['Facebook', uri => 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(uri)],
    linkedin: ['LinkedIn', uri => 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(uri)],
    whatsapp: ['WhatsApp', uri => 'https://wa.me/?text=' + encodeURIComponent('Où démarre le voyage ? ' + uri)]
  };
  function add(tag, text, target=area) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    target.append(element);
    return element;
  }
  function trackedLink(source) {
    const url = new URL(baseURL);
    url.searchParams.set('utm_source', source);
    url.searchParams.set('utm_medium','share');
    return url.href;
  }
  function source() {
    const campaign = new URLSearchParams(location.search).get('utm_source');
    if (campaign && (Object.hasOwn(channels,campaign) || campaign === 'copy')) return campaign;
    let host = '';
    try { host = new URL(document.referrer).hostname.toLowerCase(); } catch {}
    for (const [platform, wanted] of Object.entries({
      facebook:['facebook.com','fb.com'],linkedin:['linkedin.com','lnkd.in'],whatsapp:['whatsapp.com','wa.me']
    })) if (wanted.some(domain => host === domain || host.endsWith('.'+domain))) return platform;
    return 'direct';
  }
  const heading = add('h2','Partager le billet');
  heading.id = 'voyage-partage-titre';
  area.removeAttribute('aria-label');
  area.setAttribute('aria-labelledby',heading.id);
  const totals = add('p','');
  totals.hidden = true;
  const list = add('ul','');
  list.className = 'voyage-share-links';
  const status = add('p','');
  status.setAttribute('role','status');
  status.hidden = true;
  function showStatus(text) { status.hidden = false; status.textContent = text; }
  async function send(kind, tag) {
    if (window.tdaAudienceAllowed?.() !== true || document.visibilityState === 'prerender' || document.prerendering) return false;
    const response = await fetch(endpoint,{credentials:'omit',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,source:tag}),keepalive:true});
    return response.ok;
  }
  async function refresh() {
    try {
      const response = await fetch(endpoint,{cache:'no-store',credentials:'omit'});
      const data = await response.json();
      if (!response.ok || !Number.isSafeInteger(data.views) || data.views < 0 || !Number.isFinite(Date.parse(data.since))) return;
      totals.textContent = number.format(data.views) + (data.views === 1 ? ' vue mesurée' : ' vues mesurées') + ' depuis le ' + new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'}).format(new Date(data.since)) + '.';
      totals.hidden = false;
    } catch {}
  }
  for (const [platform, [label, makeLink]] of Object.entries(channels)) {
    const item = add('li','',list);
    const link = add('a',label,item);
    link.href = makeLink(trackedLink(platform));
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    link.addEventListener('click', event => { if (event.isTrusted) void send('share_start',platform).catch(()=>{}); });
  }
  const copy = add('button','Copier le lien',add('li','',list));
  copy.type = 'button';
  copy.addEventListener('click',async event => {
    try {
      await navigator.clipboard.writeText(trackedLink('copy'));
      showStatus('Lien copié.');
      if (event.isTrusted) void send('copy','copy').catch(()=>{});
    } catch {
      const existing = document.getElementById('voyage-partage-copie');
      const input = existing || add('input','',area);
      input.id = 'voyage-partage-copie';
      input.readOnly = true;
      input.value = trackedLink('copy');
      input.setAttribute('aria-label','Lien vers le billet à copier');
      input.focus(); input.select();
      showStatus('Sélectionne et copie le lien.');
    }
  });
  let attempted = false;
  function countView() {
    if (attempted || window.tdaAudienceAllowed?.() !== true || document.visibilityState !== 'visible' || document.prerendering) return;
    attempted = true;
    void send('view',source()).then(ok => { if (ok) void refresh(); }).catch(()=>{});
  }
  window.addEventListener('tda-consent',countView);
  document.addEventListener('visibilitychange',countView);
  document.addEventListener('prerenderingchange',countView);
  void refresh();
  countView();
})();
