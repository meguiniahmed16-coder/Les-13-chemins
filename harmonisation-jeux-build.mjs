import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const legacyGamePages = Object.freeze({
  'arcade-a410.html': ['a410', 'papier'],
  'arcade-catalogne.html': ['catalogne', 'papier'],
  'arcade-catalogne-3d.html': ['catalogne-3d', 'papier'],
  'arcade-marmousets.html': ['marmousets', 'papier'],
  'jeu-cyrano.html': ['cyrano', 'nuit'],
  'jeu-cyrano-bd.html': ['cyrano-bd', 'nuit'],
  'jeu-danse.html': ['danse', 'nuit'],
  'jeu-manifestation.html': ['manifestation', 'nuit'],
  'jeu-rencontre.html': ['rencontre', 'papier'],
  'jeu-stoppub.html': ['stoppub', 'nuit'],
  'jeu-yoyo.html': ['yoyo', 'nuit'],
  'sarajevo-v31/index.html': ['sarajevo-v31', 'nuit'],
});
const SHEET = 'harmonisation-jeux.css';
const LINK = '<link rel="stylesheet" href="/harmonisation-jeux.css?v=20261204-1" data-game-style>';

// Only two insertions in the rendered document. No rewriting game controls, scripts,
// source media, inline styles, canvas dimensions, or the V31 source checksum.
export function injectLegacyGameUI(html, name) {
  const match = Object.hasOwn(legacyGamePages, name) && legacyGamePages[name];
  if (!match || html.includes(LINK)) return html;
  const [game,tone] = match;
  const title = /<html\b/i;
  const head = /<\/head\s*>/i;
  const bodyOrLandmark = /<(?:body|header|main)\b/i;
  if (!title.test(html)) throw new Error('Racine HTML manquante pour ' + name);
  html = html.replace(title, '<html data-game-ui="' + game + '" data-game-tone="' + tone + '"');
  if (head.test(html)) return html.replace(head, tag => LINK + tag);
  // Marmousets uses the valid implicit head/body convention. Put the link
  // after its inline styles, before the first body/landmark element.
  if (!bodyOrLandmark.test(html)) throw new Error('Fin de l’en-tête HTML introuvable pour ' + name);
  return html.replace(bodyOrLandmark, tag => LINK + tag);
}

export async function publishHarmonizedGames(root, output) {
  for (const name of Object.keys(legacyGamePages)) {
    const file = join(output, name);
    const original = await readFile(file, 'utf8');
    const game = injectLegacyGameUI(original, name);
    if (game !== original) await writeFile(file, game);
  }
  await copyFile(join(root, SHEET), join(output, SHEET));
}
