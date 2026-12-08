/* Loaded before the optional audience tools on every page. */
(() => {
  const preference = 'tda-audience-v1';
  const googlePreference = 'tda-google-analytics-v1';
  const visitor = 'am-visitor-v1';
  const lifetime = 180 * 86400000;
  let memory;
  let googleMemory;
  function choice() {
    let saved = memory;
    try { saved = JSON.parse(localStorage.getItem(preference)) || memory; } catch {}
    return saved && Date.now() < saved.until && typeof saved.allow === 'boolean' ? saved.allow : null;
  }
  function forgetVisitor() { try { localStorage.removeItem(visitor); } catch {} }
  if (choice() !== true) forgetVisitor();
  window.tdaAudienceAllowed = () => choice() === true;
  function googleAllowed() {
    let saved = googleMemory;
    try { saved = JSON.parse(localStorage.getItem(googlePreference)) || googleMemory; } catch {}
    return choice() === true && saved?.allow === true && Date.now() < saved.until;
  }
  function forgetGoogleCookies() {
    for (const cookie of (document.cookie || '').split(';')) {
      const name=cookie.split('=',1)[0].trim();
      if (!/^_ga(?:_[A-Z0-9]+)?$/i.test(name)) continue;
      document.cookie=name+'=; Max-Age=0; Path=/; Secure; SameSite=Lax';
      document.cookie=name+'=; Max-Age=0; Path=/; Domain=.tectonique-des-ames.com; Secure; SameSite=Lax';
    }
  }
  window.tdaGoogleAnalyticsAllowed = googleAllowed;
  if (!googleAllowed()) forgetGoogleCookies();
  const embedded = window.self !== window.top;
  if (embedded) document.documentElement.classList.add('legal-embedded');
  function setup() {
    const panel = document.getElementById('choix-traceurs');
    if (!panel || embedded) return;
    let focusBack;
    function update() {
      panel.querySelector('[data-choice-status]').textContent = choice() === true ? 'Choix actuel : accepté.' : choice() === false ? 'Choix actuel : refusé.' : '';
    }
    function open(button) { focusBack = button; update(); panel.hidden = false; panel.querySelector('h2').focus(); }
    function decide(allow) {
      const hadAnalytics = !!document.querySelector('script[data-cf-beacon],script[data-tda-ga4-loaded]');
      memory = {allow, until: Date.now() + lifetime};
      try { localStorage.setItem(preference, JSON.stringify(memory)); } catch {}
      if (panel.hasAttribute?.('data-google-analytics') || !allow) {
        googleMemory = {allow, until:memory.until};
        try { localStorage.setItem(googlePreference, JSON.stringify(googleMemory)); } catch {}
      }
      if (!allow) {forgetVisitor();forgetGoogleCookies();}
      panel.hidden = true;
      if (focusBack) focusBack.focus();
      window.dispatchEvent(new Event('tda-consent'));
      if (!allow && hadAnalytics) location.reload();
    }
    for (const button of document.querySelectorAll('[data-choix-traceurs]')) {
      button.hidden = false;
      button.addEventListener('click', () => open(button));
    }
    panel.querySelector('[data-refuse]').onclick = () => decide(false);
    panel.querySelector('[data-accept]').onclick = () => decide(true);
    update();
    if (choice() === null) panel.hidden = false;
    window.addEventListener('storage', event => {
      if (event.key !== preference && event.key !== googlePreference && event.key !== null) return;
      memory = undefined;
      googleMemory = undefined;
      if (choice() !== true) forgetVisitor();
      if (!googleAllowed()) forgetGoogleCookies();
      if ((choice() !== true && document.querySelector('script[data-cf-beacon]')) ||
          (!googleAllowed() && document.querySelector('script[data-tda-ga4-loaded]'))) {
        window.dispatchEvent(new Event('tda-consent'));
        location.reload(); return;
      }
      update(); panel.hidden = choice() !== null;
      window.dispatchEvent(new Event('tda-consent'));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, {once:true}); else setup();
})();
