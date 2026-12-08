# Appel Louise — pilote
L’interface est publique : aucun chat, aucune réponse écrite et aucun remplacement par une voix du navigateur. Les statuts d’appel ne contiennent ni le texte de la question ni celui de la réponse. La transcription du navigateur écoute en alternance : il ne s’agit pas encore d’une conversation avec interruption pendant la voix de Louise.

Le service de l’espace membres fournit uniquement l’entrée RPC nommée `LouiseVoice`. Le pilote a été autorisé par Ahmed avec un plafond de 5 000 crédits, sans modification de son abonnement ni de ses réglages de recharge. Le service interne exige `LOUISE_PILOT_AUTHORIZED=true` et garde la clé du Salon dans son coffre. Ne modifier ni le forfait ni la facturation.

Le Worker Guide doit déclarer `LOUISE_VOICE` comme service avec point d'entrée explicite `LouiseVoice`. `LOUISE_PILOT_OPEN=true` ouvre la voie audio. Le même objet durable et la même clé fixe doivent survivre aux déploiements : 5 000 crédits au total, en réservant avant transfert et sans remise à zéro, remboursement ou nouvelles tentatives automatiques. Au plafond, pas de réponse écrite.

Le site inclut le module du téléphone via `louisePhoneRelease` ; le Worker empêche toute synthèse lorsque le pilote est fermé. La page confidentialité et les fiches boutique suivent cette version.

Pour construire le Worker membres avec son entrée Cloudflare : `node membres/build-worker.mjs /tmp/worker-membres.mjs --edge`. Le bundle par défaut est importable par les tests Node.
Tests sans prestataire : `node --test louise-guide/*.test.mjs experiments/louise-appel/pilot.test.mjs`.

Accueil enregistré avec Louise : « Bonjour, je suis Louise. Je suis là pour vous guider dans le site de La tectonique des âmes, une création originale d’Ahmed Meguini. » Le MP3 est lu une seule fois à l’ouverture puis le micro prend la suite. La génération a été comptée dans le plafond, une seule fois ; l’écoute du MP3 ne consomme aucun crédit.
