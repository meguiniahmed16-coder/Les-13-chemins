import {footerNumbers} from './journal-weekly.mjs';
const email = 'ahmedmarie@tectonique-des-ames.com';
const request = (subject, body) => 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&amp;body=' + encodeURIComponent(body);
const unsubscribe = request('Désabonnement du Journal des chemins', 'Bonjour,\n\nMerci de retirer cette adresse de la liste du Journal des chemins.\n');
const icon = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';

export function journalFooter(filename='') {
  if (/^(?:membres\/|admin|contact|retractation|editeurs|reservation|paiement|bois\/)/.test(filename)) return '';
  return `<section class="tda-journal" id="journal-des-chemins" aria-labelledby="titre-journal-des-chemins">
<p class="tda-journal-kicker"><span aria-hidden="true">✦</span> LA TECTONIQUE DES ÂMES</p>
<h2 id="titre-journal-des-chemins">Le Journal des chemins</h2>
<p>Pour garder le lien : les derniers billets, des films, des jeux à essayer et des nouvelles de mon atelier.</p>
<div class="tda-journal-links"><a class="tda-journal-join" href="https://treize-chemins-journal-inscription.meguiniahmed16.workers.dev/" data-journal-inscription>${icon} S’inscrire au Journal</a>
<a class="tda-journal-edition" href="/journal/"><span aria-hidden="true">▤</span> Feuilleter le premier numéro <span aria-hidden="true">→</span></a>
${footerNumbers().filter(n=>n.number>1).map(n=>'<a class="tda-journal-edition" href="'+n.path+'" data-journal-number="'+n.number+'"><span aria-hidden="true">▤</span> Feuilleter le numéro '+n.number+' <span aria-hidden="true">→</span></a>').join('')}<a class="tda-journal-edition" data-journal-archives href="/journal/archives/">Tous les numéros <span aria-hidden="true">→</span></a></div>
<p class="tda-journal-note">Un lien de confirmation vous est envoyé. <a href="${unsubscribe}">Se désabonner</a> <span aria-hidden="true">·</span> <a href="/confidentialite.html#journal">Confidentialité</a></p>
</section>
<dialog class="tda-journal-dialog" id="journal-inscription" aria-labelledby="titre-journal-inscription">
<form method="dialog"><button class="tda-journal-close" aria-label="Fermer la fenêtre">×</button></form>
<p class="tda-journal-kicker"><span aria-hidden="true">✦</span> LA TECTONIQUE DES ÂMES</p>
<h2 id="titre-journal-inscription">Recevoir le Journal des chemins</h2>
<p>Indiquez votre adresse, puis cliquez sur le lien reçu par e-mail pour confirmer votre inscription.</p>
<iframe title="Formulaire d’inscription au Journal des chemins" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer"></iframe>
<p class="tda-journal-note">Formulaire géré par EmailOctopus et protégé par Google reCAPTCHA. <a href="/confidentialite.html#journal">Confidentialité</a></p>
</dialog><script defer src="/journal-inscription.js?v=2"></script>`;
}
