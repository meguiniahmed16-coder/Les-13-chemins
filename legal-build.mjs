import {journalFooter} from './journal-build.mjs';
import {ga4Config,ga4Tag} from './ga4-config.mjs';
const footer = `<div class="tda-legal-footer" role="group" aria-label="Informations légales">
<a href="/mentions-legales.html">Mentions légales</a><a href="/mentions-legales.html#credits">Crédits et licences</a><a href="/confidentialite.html">Confidentialité</a><button type="button" hidden data-choix-traceurs>Gérer les cookies</button><a href="/conditions-de-vente.html">Conditions de vente</a><a href="/retractation.html">Renoncer au contrat ici</a></div>
<section id="choix-traceurs" class="tda-cookie-panel" role="region" aria-labelledby="titre-traceurs" hidden>
<h2 id="titre-traceurs" tabindex="-1">Mesure des visites</h2><p>Avec votre accord, ce site compte les visites à l’aide d’un identifiant de navigateur et mesure les performances des pages avec Cloudflare. Le site compte aussi les ouvertures de contenus, les lectures et les premiers gestes de jeu, sans associer ces actions à un identifiant. Vous pouvez lire, jouer et acheter quel que soit votre choix.</p><p><a href="/confidentialite.html#traceurs">Détails sur les traceurs</a> <span data-choice-status></span></p>
<div><button type="button" data-refuse>Tout refuser</button><button type="button" data-accept>Tout accepter</button></div></section>`;
export function injectLegal(html, filename='', config=ga4Config()) {
  if (/<meta\b[^>]*http-equiv\s*=\s*['"]refresh['"]/i.test(html) || html.includes('id="choix-traceurs"')) return html;
  const assets='<link rel="stylesheet" href="/legal.css?v=4"><script src="/site-consent.js?v=2"></script>'+ga4Tag(filename,config);
  html=/<head(?:\s[^>]*)?>/i.test(html)?html.replace(/<head(?:\s[^>]*)?>/i,tag=>tag+assets):html.replace(/(<(?:meta|title)\b)/i,assets+'$1');
  const slot = "<!-- journal-dans-suivre-le-chemin -->";
  const inHome = filename === "index.html" && html.includes(slot);
  const journal = journalFooter(filename);
  if (inHome) html = html.replace(slot, () => journal);
  const content = (inHome ? "" : journal) + (config.measurementId ? footer.replace('<section id="choix-traceurs"', '<section data-google-analytics id="choix-traceurs"').replace('avec Cloudflare.', 'avec Cloudflare. Google Analytics mesure aussi la fréquentation des pages publiques avec des cookies, sans publicité personnalisée.') : footer);
  return /<\/body>/i.test(html)?html.replace(/<\/body>/i,content+'\n</body>'):html+content;
}
