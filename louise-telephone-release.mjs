// L’interface est publique ; le Worker protège la synthèse payante.
export const louisePhoneRelease = true;
export function louiseGuideAssets(phone = louisePhoneRelease) {
  return '<link rel="stylesheet" href="/assets/louise-guide/guide.css?v=4">'
   + '<link rel="stylesheet" href="/assets/louise-guide/guide-call.css?v=7">'
   + (phone ? '<script src="/assets/louise-guide/telephone.js?v=15" defer></script>'
   : '<script src="/assets/louise-guide/guide-voice.js?v=2" defer></script>')
   + '<script src="/assets/louise-guide/guide.js?v=10" defer></script>'
   + '<script src="/assets/louise-guide/guide-drag.js?v=3" defer></script>';
}
