# Appel Louise — pilote
Prototype local, désactivé sur le site. L'interface ne contient aucun chat, aucune réponse écrite et aucun remplacement par une voix du navigateur. Les statuts d'appel ne contiennent ni le texte de la question ni celui de la réponse. La transcription du navigateur écoute en alternance : il ne s'agit pas encore d'une conversation avec interruption pendant la voix de Louise.

Le service de l'espace membres ne rend le coffre accessible à personne : il fournit uniquement l'entrée RPC nommée `LouiseVoice`. Activer `LOUISE_PREPAID_ONLY_VERIFIED=true` dans ce service **seulement** quand le compte auquel appartient la clé existante a été vérifié avec du crédit restant et les dépassements désactivés. Ne modifier ni le forfait ni la facturation. Si la clé ne peut pas être reliée au compte vérifié, garder le pilote fermé.

Le Worker Guide doit déclarer `LOUISE_VOICE` comme service avec point d'entrée explicite `LouiseVoice`. `LOUISE_PILOT_OPEN=true` ouvre la voie audio. Le même objet durable et la même clé fixe doivent survivre aux déploiements : 5 000 crédits au total, en réservant avant transfert et sans remise à zéro, remboursement ou nouvelles tentatives automatiques. Au plafond, pas de réponse écrite.

Le site n'inclut le module du téléphone que si `LOUISE_BUILD_TELEPHONE=1`. À n'activer qu'après vérification serveur. Pour un déploiement complet, synchroniser aussi les scripts d'injection des fiches boutique rendues par fonctions Netlify et le paragraphe « Demander à Louise » de la page confidentialité.

Pour construire le Worker membres avec son entrée Cloudflare : `node membres/build-worker.mjs /tmp/worker-membres.mjs --edge`. Le bundle par défaut est importable par les tests Node.
Tests sans prestataire : `node --test louise-guide/*.test.mjs experiments/louise-appel/pilot.test.mjs`.

Accueil souhaité par Ahmed pour le mode téléphone, dit une seule fois à l’ouverture puis micro : « Bonjour, je suis Louise. Je suis là pour vous guider dans le site de La tectonique des âmes, une création originale d’Ahmed Marie. » Préenregistrer avec la même voix après vérification, compter une seule génération dans le plafond si créée via le pilote, ne pas refaire de synthèse par appel. Le son public actuel contient l’ancien bonjour tant que ce fichier n’existe pas.
