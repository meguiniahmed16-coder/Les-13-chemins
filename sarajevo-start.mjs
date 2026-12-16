export function withSarajevoStart(html,assets={}) {
 const links='<link rel="stylesheet" href="../assets/games/sarajevo-start.css?v=3"><script src="../assets/games/sarajevo-start.js?v=2" defer></script>';
 const sizes=Object.fromEntries(Object.entries(assets).filter(([name])=>name.endsWith('.glb')).map(([name,spec])=>[name.slice(0,-4),spec.bytes]));
 const startup=`<aside id="sarajevo-start" aria-label="Chargement de Sarajevo">
  <div class="sarajevo-panel">
   <p class="sarajevo-start-kicker">Les Treize Chemins</p>
   <p class="sarajevo-start-title">Sarajevo</p>
   <div id="sarajevo-start-progress">
    <div class="sarajevo-start-numbers"><span id="sarajevo-volume">Fichiers 3D</span><strong id="sarajevo-percent">0 %</strong></div>
    <progress id="sarajevo-track" aria-label="Téléchargement des fichiers 3D" value="0" max="100"></progress>
   </div>
   <div id="sarajevo-start-status" role="status">Le décor se charge…</div>
   <nav id="sarajevo-start-options" aria-label="Autres options" hidden><button type="button" id="sarajevo-start-retry">Réessayer</button><a href="../films/sarajevo/">Voir le film</a><a href="../extrait-sarajevo.html">Lire l’extrait</a></nav>
  </div>
 </aside><script type="application/json" id="sarajevo-sizes">${JSON.stringify(sizes).replaceAll('<','\\u003c')}</script><button id="sarajevo-skip-opening" type="button">Passer l’ouverture</button>`;
 return html.replace('</head>',links+'</head>').replace(/<body(\s[^>]*)?>/i,tag=>tag+startup);
}
