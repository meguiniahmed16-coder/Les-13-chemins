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
    const campaign = new URLSearchParams(location.search).get('utm_source')?.trim().toLowerCase();
    if (campaign && (Object.hasOwn(channels,campaign) || ['copy','instagram','x'].includes(campaign))) return campaign;
    if (campaign === 'twitter') return 'x';
    let host = '';
    try { host = new URL(document.referrer).hostname.toLowerCase(); } catch {}
    for (const [platform, wanted] of Object.entries({
      facebook:['facebook.com','fb.com'],linkedin:['linkedin.com','lnkd.in'],whatsapp:['whatsapp.com','wa.me'],
      instagram:['instagram.com'],x:['x.com','twitter.com','t.co']
    })) if (wanted.some(domain => host === domain || host.endsWith('.'+domain))) return platform;
    return 'direct';
  }
  const paths = {
    facebook:'M14 20v-7h2.25l.35-2.7H14V8.6c0-.8.23-1.3 1.35-1.3h1.45V4.9a16 16 0 0 0-2.1-.13c-2.1 0-3.55 1.28-3.55 3.64v1.89H9v2.7h2.15v7H14Z',
    linkedin:'M6.7 8.7a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2Zm-1.45 1.57h2.9v8.24h-2.9zm5 0h2.78v1.13h.04c.39-.73 1.34-1.51 2.76-1.51 2.94 0 3.47 1.94 3.47 4.45v4.17h-2.9v-3.7c0-.88-.01-2.03-1.28-2.03-1.28 0-1.47.97-1.47 1.97v3.76h-3.4z',
    whatsapp:'M12 3.5a8.3 8.3 0 0 0-7.15 12.5L4 20.25l4.3-1.05A8.3 8.3 0 1 0 12 3.5Zm0 1.4a6.9 6.9 0 1 1-3.4 12.9l-.25-.14-2.49.61.52-2.49-.16-.25A6.9 6.9 0 0 1 12 4.9Zm-2.8 3.4c-.2 0-.43.07-.62.28-.21.22-.71.68-.71 1.66s.72 1.93.82 2.06c.1.13 1.44 2.2 3.5 3.09 1.71.73 2.05.58 2.42.54.37-.04 1.19-.49 1.35-.96.17-.48.17-.88.12-.96-.05-.08-.18-.13-.38-.23l-1.45-.69c-.19-.07-.32-.1-.46.1-.13.2-.51.64-.63.78-.12.13-.23.15-.43.05-.2-.1-.83-.3-1.6-.99-.59-.52-.99-1.16-1.1-1.36-.12-.2 0-.3.09-.4l.3-.35c.1-.12.13-.2.2-.34.06-.13.03-.25-.02-.35l-.66-1.56c-.16-.37-.33-.37-.48-.37z',
    x:'M4 4h4.8l4.3 5.7L18 4h2l-6 7 6.4 9h-4.8l-4.7-6.2L5.6 20h-2l6.4-7.5L4 4zm3.3 1.6 9.1 12.8h1.7L9 5.6H7.3z',
    email:'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm.7 2v.2l7.3 5 7.3-5V7H4.7Zm14.6 2.2-6.9 4.7a.7.7 0 0 1-.8 0L4.7 9.2v8.1h14.6V9.2Z',
    copy:'M8 3h7a2 2 0 0 1 2 2v3h-1.5V5a.5.5 0 0 0-.5-.5H8a.5.5 0 0 0-.5.5v10a.5.5 0 0 0 .5.5H10V17H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm4 6h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Zm0 1.5a.5.5 0 0 0-.5.5v8a.5.5 0 0 0 .5.5h6a.5.5 0 0 0 .5-.5v-8a.5.5 0 0 0-.5-.5Z'
  };
  function decorateControl(control, glyph, label) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    path.setAttribute('d',paths[glyph]);
    svg.append(path);
    control.setAttribute('aria-label',label);
    control.title=label;
    control.replaceChildren(svg);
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
    decorateControl(link,platform,'Partager sur '+label);
    link.href = makeLink(trackedLink(platform));
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    link.addEventListener('click', event => { if (event.isTrusted) void send('share_start',platform).catch(()=>{}); });
  }
  const x = add('a','X',add('li','',list));
  decorateControl(x,'x','Partager sur X');
  x.href='https://twitter.com/intent/tweet?text='+encodeURIComponent('Où démarre le voyage ?')+'&url='+encodeURIComponent(trackedLink('x'));
  x.rel='noopener noreferrer';
  x.target='_blank';
  x.addEventListener('click', event => { if (event.isTrusted) void send('share_start','x').catch(()=>{}); });
  const email = add('a','E-mail',add('li','',list));
  decorateControl(email,'email','Partager par e-mail');
  email.href='mailto:?subject='+encodeURIComponent('Où démarre le voyage ?')+'&body='+encodeURIComponent('Où démarre le voyage ?\r\nUn billet d’Ahmed Marie, sur La Tectonique des âmes.\r\n\r\n'+baseURL.href);
  const copy = add('button','Copier le lien',add('li','',list));
  decorateControl(copy,'copy','Copier le lien');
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
