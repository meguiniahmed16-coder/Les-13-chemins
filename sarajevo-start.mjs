export function withSarajevoStart(html) {
 const links='<link rel="stylesheet" href="../assets/games/sarajevo-start.css?v=2"><script src="../assets/games/sarajevo-start.js?v=1" defer></script>';
 const startup='<aside id="sarajevo-start" aria-label="Ouverture du jeu Sarajevo"><div><p class="sarajevo-start-kicker">Les Treize Chemins</p><p class="sarajevo-start-title">Sarajevo</p><div id="sarajevo-start-status" role="status">Le décor se charge…</div><div class="sarajevo-start-line" aria-hidden="true"></div><nav id="sarajevo-start-options" aria-label="Autres options" hidden><button type="button" id="sarajevo-start-retry">Réessayer</button><a href="../films/sarajevo/">Voir le film</a><a href="../extrait-sarajevo.html">Lire l’extrait</a></nav></div></aside><button id="sarajevo-skip-opening" type="button">Passer l’ouverture</button>';
 return html.replace('</head>',links+'</head>').replace(/<body(\s[^>]*)?>/i,tag=>tag+startup);
}
