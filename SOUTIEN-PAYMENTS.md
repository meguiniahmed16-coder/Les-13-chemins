# Soutiens

Configuration mise en service le 15 novembre 2026, sur demande de l’auteur, sur le compte Stripe de production « Tectoniques des âmes ».

## Lien proposé sur le site

- Soutien ponctuel aux créations des Treize Chemins : https://buy.stripe.com/00w6oJ7Kg16V3UOfmq1sQ02 — montant libre, minimum 5 €, aucun plafond ajouté par le projet (les limites de Stripe restent applicables).

L’ancien lien « Don 5€ » à montant fixe a été désactivé et indique l’adresse de la page de soutien.

L’auteur a confirmé ne pas facturer de TVA. Le calcul automatique des taxes est désactivé sur le lien de soutien. Carte, Apple Pay et Google Pay sont activés ; PayPal ne l’est pas. Les moyens affichés dans Stripe dépendent de l’appareil et de l’éligibilité du paiement.

## Suivi des paiements

Les paiements, coordonnées des acheteurs, remboursements et versements sont suivis dans le Dashboard Stripe. La page statique n’attribue aucun accès et ne crée aucune commande à partir d’un retour d’URL. Aucun prélèvement de test ni virement réel n’a été effectué pour vérifier le parcours.

Si une livraison ou un autre traitement automatisé est ajouté, il devra s’appuyer sur les événements Stripe vérifiés et le statut du paiement, jamais sur la page de retour.

## Configuration du site

`soutien-config.json` contient le lien de contribution libre et les moyens de paiement affichés. Le même lien figure dans le bouton HTML de `soutien.html` afin que le paiement reste accessible sans JavaScript ; le test vérifie que les deux adresses concordent. Aucun secret ni renseignement bancaire ne doit être placé dans le dépôt.

Le suivi du compte bancaire et le calendrier des virements restent dans le Dashboard privé de l’auteur.
