# V-OpenTV

Studio vidéo open source pour courts-métrages, motion comics et création sur canvas infini propulsé par l’IA. Découpage de scénario, verrouillage des personnages, génération d’images/vidéos et assemblage des sous-titres avec FFmpeg dans un seul espace de travail.

- **Accès** : « V-OpenTV » dans la barre latérale du portail VOS, la page s’ouvre dans une iframe de même origine.
- **Projets** : les espaces de travail sont stockés dans le stockage privé de l’application `/data/projects` et sont conservés lors des mises à jour ; chaque utilisateur VOS ne voit et ne modifie que ses propres projets, ressources, brouillons, médias et histoires interactives.
- **Connexion** : VOS OIDC Fastpath connecte automatiquement l’utilisateur dans l’iframe de même origine du portail ; le serveur vérifie chaque jeton de requête auprès de `/v1000/oauth2/userinfo`.
- **Modèles** : configurez un compte OpenDesign ou une clé pour tout fournisseur vidéo compatible OpenAI / tiers dans les paramètres de l’application ; créer des projets, modifier des canvas et utiliser les modèles locaux fonctionne sans aucune clé.
- **Export** : l’assemblage final de la vidéo et l’incrustation des sous-titres utilisent le binaire FFmpeg intégré à l’image.

## Démarrage hors ligne

Une fois l’installation terminée et l’image présente localement, le démarrage ou le redémarrage hors ligne de l’application réutilise cette image sans contacter le registre externe ; au démarrage à froid, Docker recrée automatiquement le répertoire d’exécution sans attendre que la plateforme le crée.

## Premier démarrage

1. Ouvrez l’application et choisissez un modèle ou créez un projet.
2. Configurez un fournisseur de modèles disponible dans Paramètres (facultatif).
3. Ajoutez des nœuds au canvas, exécutez un workflow et exportez le résultat.

## Remarques

- La configuration des fournisseurs de modèles, les clés API, les préférences utilisateur, les modèles personnalisés et l’enregistrement de compétences personnalisées sont également isolés par compte VOS.
- La langue de l’interface suit par défaut la langue du portail VOS et réagit en direct aux changements ; choisir une langue spécifique la force, et Système rétablit le suivi.
- Lorsque la télémétrie anonyme d’utilisation est désactivée, l’application n’envoie aucune requête de télémétrie.

## Sortie NAS

- Liez un dossier de sortie par défaut dans Paramètres → Sortie NAS. Seuls les dossiers autorisés à V-OpenTV via l’Autorisation d’accès aux données VOS (dossiers publics et dossier de données de votre utilisateur) apparaissent ; les dossiers en lecture seule ne peuvent pas être liés.
- Dans le tiroir Bibliothèque d’assets du projet, cliquez sur l’icône d’enregistrement d’une carte pour copier l’élément dans le dossier NAS par défaut. Les fichiers existants ne sont jamais écrasés.
- Si aucun dossier n’apparaît, accordez l’autorisation lecture/écriture à V-OpenTV dans l’Autorisation d’accès aux données VOS.
