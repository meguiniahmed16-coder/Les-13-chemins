/* Identifiants publics uniquement. Les jetons Google ne sont jamais des entrées du build. */
export function ga4Config(env=process.env) {
  const measurementId=String(env.GA4_MEASUREMENT_ID||'').trim();
  const propertyId=String(env.GA4_PROPERTY_ID||'').trim();
  if (measurementId && !/^G-[A-Z0-9]{6,20}$/.test(measurementId)) throw Error('GA4_MEASUREMENT_ID doit être un identifiant G-…');
  if (propertyId && !/^\d{6,16}$/.test(propertyId)) throw Error('GA4_PROPERTY_ID doit être un identifiant numérique de propriété.');
  return {measurementId,propertyId};
}
const editorial = new Set([
  'index.html','ahmed-marie.html','presentation.html','le-livre.html','parcours-editeurs.html',
  'dialogues.html','carte.html','lecture.html','mode_emploi.html','mode_emploi_treize_chemins.html',
  'l-odeur-du-bois.html','atelier-fabrication.html','soutien.html','journal/index.html','films/index.html',
  'blog/billets/article.html','salon-3d/index.html','salon-invite.html'
]);
export function ga4Page(filename) {
  return editorial.has(filename) || /^(?:(?:blog|videos|films)\/[a-z\d-]+\/index|(?:jeu|extrait|arcade)-[a-z\d-]+|jeu)\.html$/.test(filename);
}
export function ga4Tag(filename,config=ga4Config()){
  if(!config.measurementId || !ga4Page(filename))return '';
  const path='/'+filename.replace(/(?:^|\/)index\.html$/,match=>match.startsWith('/')?'/':'');
  return `<script defer src="/site-ga4.js?v=1" data-ga4="${config.measurementId}" data-ga4-path="${path}"></script>`;
}
