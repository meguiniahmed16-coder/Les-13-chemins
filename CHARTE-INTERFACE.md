# Charte d’interface · La Tectonique des âmes

## Liens éditoriaux

Toute rangée qui ouvre un contenu (billet, film, jeu, création, « À lire aussi », aperçu du Journal ou classement dans l’administration) utilise le même lien éditorial : petite icône dorée à gauche, titre non souligné au repos, trait fin et flèche alignée à droite. Toute la rangée est cliquable, avec un état de focus visible. Sur téléphone, le titre peut passer à la ligne ; la flèche et le chiffre éventuel gardent leur place.

- HTML public : utiliser les styles `.contact-feature` de `assets/navigation-editoriale.css`, et les icônes éditoriales existantes. Ne pas remettre une liste de liens bruts dans ces blocs.
- Administration React : utiliser `EditorialLink` ou `EditorialLinks` de `double-admin-src/editorial-links.tsx` ; le compteur est une information de rangée, pas un deuxième lien.
- Éditeur de billets : « Insérer un lien » crée un bloc éditorial. Le collage d’une adresse seule ouvre le même outil. Une référence au milieu d’une phrase ne doit pas casser le paragraphe.
- Contrôler le rendu au repos et au clavier, sur téléphone et ordinateur. Les tests de la charte tournent à chaque build.
