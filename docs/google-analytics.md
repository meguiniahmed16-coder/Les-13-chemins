# Google Analytics 4 · La Tectonique des âmes

La rubrique **Google Analytics** du tableau de bord auteur est visible après connexion. Elle indique si le site est configuré et affiche, lorsque le compte de lecture est relié, les visiteurs actifs, sessions et pages vues des sept derniers jours complets. Le compteur existant du blog demeure indépendant.

## Brancher le flux Web (sans publicité)

1. Dans un compte Analytics appartenant à Ahmed, créer ou choisir la propriété GA4 du site, puis un flux Web pour `https://tectonique-des-ames.com/`. Choisir la France et le fuseau de Paris. Utiliser un flux propre au site, non relié à Ads. Désactiver **Mesure améliorée**, **Google Signals** et la collecte de données fournies par les utilisateurs. Privilégier la durée minimale de conservation des données d’événements.
2. Dans les variables du projet Netlify, définir `GA4_MEASUREMENT_ID` (l’identifiant public `G-…` du flux, scope Builds) et `GA4_PROPERTY_ID` (le numéro public de propriété, scopes Builds et Functions). Ne jamais mettre de jeton ou clé privée dans une variable destinée au build, un fichier public ou une conversation.
3. Relancer le déploiement. Dans un nouveau profil navigateur, tester absence de requête Analytics au premier chargement et après refus. Après accord, vérifier que les pages publiques sélectionnées arrivent dans le rapport Temps réel. Retirer ensuite le consentement : la mesure doit s’arrêter et les cookies GA être supprimés. La configuration ne remet pas à zéro le compteur existant. Les accords recueillis avant que Google Analytics soit annoncé ne déclenchent pas Google Analytics.

## Afficher les chiffres dans l’espace auteur

1. Activer **Google Analytics Data API** dans un projet Google Cloud contrôlé par Ahmed. Créer un compte de service dédié, sans rôle Cloud additionnel ; dans la propriété GA4, l’ajouter depuis *Gestion des accès à la propriété* au rôle **Lecteur** uniquement.
2. Ajouter `GA4_SERVICE_ACCOUNT_EMAIL` et `GA4_SERVICE_ACCOUNT_PRIVATE_KEY` à Netlify, scope **Functions** uniquement. La clé PEM accepte des retours de ligne ou la forme littérale `\n`. Le serveur demande un jeton temporaire strictement en lecture seule et ne renvoie au tableau de bord que trois totaux, sans données individuelles. Révoquer les clés inutilisées ; n’en créer une que si l’organisation autorise ce flux. Sans clé, les statistiques Google restent consultables sur la propriété Google, pas intégrées dans l’admin.
3. Vérifier `/api/ga4-report` sans session (401), puis la rubrique de l’administration en étant connecté. Ne pas déduire d’un tableau vide que la collecte est défectueuse : le rapport de sept jours ne comprend pas aujourd’hui, et la collecte n’est pas rétroactive.

[Consentement de base : documentation Google](https://developers.google.com/tag-platform/security/guides/consent?consentmode=basic) · [Paramètres de confidentialité](https://developers.google.com/tag-platform/security/guides/privacy?hl=fr) · [API de rapports](https://developers.google.com/analytics/devguides/reporting/data/v1/quickstart-client-libraries).
