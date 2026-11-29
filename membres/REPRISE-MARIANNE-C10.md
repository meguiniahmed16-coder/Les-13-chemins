# Reprise C10 — état vérifié
Base de production C9 intacte. Conserver le corps entier, le squelette et le kimono FBX original. Aucun retour vers une version buste.

## Yeux
Le module atelier-163-eye-repair.js a été rendu sur l'extrait du véritable rig : les ouvertures vertes aux commissures disparaissent au repos de trois quarts, et le bord externe est ancré lors du test de fermeture osseuse. 4 morphes de regard et 7 morphes palpébraux restent présents. Le test sur le modèle entier dans une session privée et la validation esthétique globale restent à effectuer. Ne pas annoncer une publication C10.

## Bouche : diagnostic à conserver
Le rendu neutre fait apparaître les mêmes marques que le rendu texturé ; le rendu sans ombrage les atténue. La coloration séparée des maillages localise le contour irrégulier dans la pièce rapportée « Lèvres et commissures », superposée à la zone mobile du visage.
- atelier-163-jaw-join.js : test 252 correspondances, insuffisant visuellement. Ne pas importer.
- atelier-163-mouth-join.js : 183 correspondances et fermeture de 2 trous triangulaires. Le rendu accentue les traces au menton : essai rejeté, ne pas importer.
- Le traitement chromatique atelier-163-face-edge.js seul n'efface pas le défaut.
Nouvelle méthode à examiner : reprendre la surface continue du GLB de référence du 27 novembre (EXT_meshopt_compression), et transférer les poids/morphes existants sur cette surface, sans nouvelle coque superposée. Préserver les ouvertures réelles des yeux et de la bouche.

## Coiffure et nuque
Le chignon MakeHuman est disponible. atelier-163-hair-experimental.js est uniquement un prototype, non importé. Ne pas masquer les défauts des raccords derrière les cheveux. La suppression définitive des bijoux, la jonction des tempes et la nuque dégagée restent non validées.

## Critères d'acceptation
Rendus réels à cadrage identique, face, profil, arrière, trois quarts. Pas de cicatrice artificielle, pas de trou, chignon avec nuque dégagée, aucun bijou, corps et animations conservés. Tests au repos et en mouvement. Ne pas fusionner la branche avant validation.
