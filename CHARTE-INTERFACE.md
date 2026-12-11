# Charte d’interface · La Tectonique des âmes

## Liens éditoriaux

Toute rangée qui ouvre un contenu (billet, film, jeu, création, « À lire aussi », aperçu du Journal ou classement dans l’administration) utilise le même lien éditorial : petite icône dorée à gauche, titre non souligné au repos, trait fin et flèche alignée à droite. Toute la rangée est cliquable, avec un état de focus visible. Sur téléphone, le titre peut passer à la ligne ; la flèche et le chiffre éventuel gardent leur place.

- HTML public : utiliser les styles `.contact-feature` de `assets/navigation-editoriale.css`, et les icônes éditoriales existantes. Ne pas remettre une liste de liens bruts dans ces blocs.
- Administration React : utiliser `EditorialLink` ou `EditorialLinks` de `double-admin-src/editorial-links.tsx` ; le compteur est une information de rangée, pas un deuxième lien.
- Éditeur de billets : « Insérer un lien » crée un bloc éditorial. Le collage d’une adresse seule ouvre le même outil. Une référence au milieu d’une phrase ne doit pas casser le paragraphe.
- Contrôler le rendu au repos et au clavier, sur téléphone et ordinateur. Les tests de la charte tournent à chaque build.

## Menus déroulants

Une liste de choix à sélection simple utilise un `select` HTML. Le composant commun donne automatiquement le panneau crème bordé d’or, les lignes avec icônes et la fermeture visible, y compris si le formulaire est ajouté après le chargement. Pour une lecture, `data-dropdown-icon="book"` choisit l’icône du livre et `data-dropdown-title` peut préciser le libellé. Ne pas transformer les listes éditoriales ordinaires en menus. Le contrôle natif reste disponible sans JavaScript, et les sélections multiples restent natives. Réserver `data-native-select` aux contrôles qui dépendent explicitement de l’interface du navigateur.
