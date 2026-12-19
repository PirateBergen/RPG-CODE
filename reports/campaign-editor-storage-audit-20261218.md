# Audit de conservation et d’échange des campagnes

Version contrôlée : 20261218.19, commit 7966553. Audit local avec données fictives, sans lecture ou écriture des parties de production. Aucun code du jeu n’a été modifié pendant cet audit.

## À corriger en priorité

### 1. Un fichier exporté peut être refusé par l’import — priorité élevée

`src/engine/campaigns/draft-format.js` limite l’export à 8 388 608 caractères JavaScript. `src/interface/editor/campaign-editor.js` refuse les fichiers importés de plus de 8 388 608 octets. Avec du texte accentué, ces deux mesures diffèrent.

Reproduction locale : campagne fictive contenant sept fonds JPEG acceptés par le validateur et des notes accentuées. Export accepté de 8 331 951 caractères, soit 8 401 952 octets en UTF-8. Le sélecteur de fichiers de l’éditeur refuse ensuite cet export avec le message « 8 Mo maximum ». L’import direct de la chaîne en mémoire fonctionne : le blocage vient du désaccord entre les deux limites, pas d’une perte de contenu lors de la sérialisation.

Recommandation : définir une limite commune en octets UTF-8 pour les deux sens, et tester qu’un export accepté est réimportable depuis un véritable fichier. La taille doit être annoncée avant que la campagne atteigne cette limite. Ne pas simplement supprimer la limite sans traiter les coûts des médias et du stockage.

### 2. Les saisies non appliquées ne déclenchent pas l’avertissement de départ — priorité moyenne

Reproduction : enregistrer une campagne, ouvrir la fiche du héros, modifier son nom sans cliquer sur Appliquer, puis recharger. Le gestionnaire `beforeunload` ne bloque pas le départ, et le nom saisi disparaît. Le brouillon précédemment enregistré reste strictement identique.

Le suivi `dirty` dans `campaign-editor.js` couvre la définition modifiée, mais pas la saisie temporaire de la fiche. Les changements de fiche sont intégrés seulement à la soumission de `characterForm`. C’est une différence entre « saisi », « appliqué au brouillon » et « enregistré », qui n’est pas suffisamment protégée au départ de la page.

Recommandation : suivre les modifications des formulaires ouverts et avertir avant de quitter/recharger. Conserver Annuler et Échap comme actions explicites d’abandon ; ne pas appliquer automatiquement une fiche incomplète.

## Limites actuelles à rendre plus visibles

- Les sons personnels sont stockés localement dans IndexedDB. L’export transporte leurs références et métadonnées, pas leurs fichiers. Sur un navigateur vierge, la musique est absente jusqu’à réassociation du fichier original. Le parcours de réassociation fonctionne et les messages existent ; ce n’est pas encore un paquet de campagne autonome.
- Les images importées dans les fiches sont incluses, mais les références aux médias du site restent des références. « Toutes les images incluses » ne doit pas être compris comme une archive autonome de tous les médias du modèle.
- Une campagne valide peut dépasser la taille exportable en accumulant des images. Le validateur autorise ces contenus individuellement sans contrôler le budget total ; un essai avec huit grands fonds est accepté par la définition puis refusé par l’export. Un indicateur global et, plus tard, un format d’archive adapté aux campagnes riches en médias seront nécessaires.
- La progression de l’aperçu est temporaire et n’est pas exportée. L’export de campagne réutilisable existe ; l’export séparé d’une partie jouée reste à construire. Aucun export de brouillon ne doit être présenté comme une sauvegarde de cette progression.

## Contrôles réussis

- Stockage des brouillons isolé sous `rpg-campaign-editor:v1:draft:` ; aucune écriture Firebase dans l’éditeur.
- Révision périmée refusée lors d’une sauvegarde ou suppression, sans écraser la version récente. Ce contrôle ne constitue pas un test de simultanéité stricte de deux écritures au même instant.
- Entrées illisibles conservées ; erreur de quota remontée sans remplacer l’ancienne sauvegarde.
- Aller-retour des profils, statistiques, progression configurée, attaques, séquences visuelles, bestiaire, cartes, onglets, PNJ et actions dans les cas testés.
- Réassociation d’un son personnalisé sur un navigateur vierge ; contrôle de correspondance au fichier attendu.
- Dégâts, déplacements et état temporaire de l’aperçu séparés de la définition et de la progression historique dans les parcours testés.

## Preuves et périmètre

Suites exécutées : `campaign-drafts.cjs`, `campaign-portability.cjs`, `draft-map-audio.cjs`, `campaign-editor-browser.cjs` et `campaign-play-view-browser.cjs`. Les deux suites navigateur couvrent 320 × 568, 390 × 844, 844 × 390 et 1440 × 900. Contrôle d’assemblage réussi.

Reproductions supplémentaires : script temporaire `_site/audit-storage.cjs`, résultats `_site/audit-storage-results.json` (données fictives, fichiers non publiés). Résultats chiffrés recopiés ci-dessus pour conserver le constat indépendamment des fichiers temporaires.

Ce bilan n’est pas un audit exhaustif de sécurité, un test de charge ni une garantie contre l’effacement des données du navigateur. Prochaine étape recommandée : corriger la cohérence de taille et la protection des saisies avant de reprendre l’ajout de fonctionnalités.

## Corrections — version 20261218.20

La limite commune est maintenant mesurée en octets UTF-8 à l’export, à l’import texte et dans le sélecteur de fichiers. Les exports trop gros sont refusés avant téléchargement avec une indication de la limite et des images incluses. Cela ne crée pas un format d’archive plus grand et ne rend pas importables les anciens fichiers déjà supérieurs à 8 Mo.

Les fenêtres d’édition suivent leurs champs et images avant application. Un départ de page avec une saisie modifiée demande l’avertissement natif du navigateur ; Annuler ou Échap restent un abandon explicite de la fiche. Le retour exact aux valeurs de départ évite l’avertissement. La définition et le stockage ne sont pas modifiés par ce contrôle. Le périmètre est celui des fenêtres de fiches, pas les petits formulaires intégrés directement dans l’espace MJ.

Tests de non-régression ajoutés dans `campaign-portability.cjs` et `draft-safety-browser.cjs`, dont un rechargement réellement annulé dans Edge avec conservation de la saisie. Les limites audio, archives complètes et progression exportable décrites ci-dessus restent des travaux séparés.
