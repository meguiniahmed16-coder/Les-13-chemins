const origin='https://tectonique-des-ames.com';

// Emit alternates only for actual translations with dedicated, canonical URLs.
export function withAlternateLinks(html,row){
 if (!row?.fr || !row.alts?.en || !row.alts?.es) return html;
 const routes={fr:row.fr,...row.alts,'x-default':row.fr};
 const links=['fr','en','es','x-default'].map(lang =>
  `<link rel="alternate" hreflang="${lang}" href="${origin+routes[lang]}">`).join('\n');
 return html.replace(/<link\b(?=[^>]*\brel=["']alternate["'])(?=[^>]*\bhreflang=)[^>]*>/gi,'')
  .replace(/<\/head>/i,tag=>links+'\n'+tag);
}
