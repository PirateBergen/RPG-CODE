# Audit ciblé du créateur de campagne — 20261218.18

Périmètre : retrait de la démonstration d’accueil, dépendances du guide, aperçu jouable, assemblage et séparation des données. Ce bilan ne constitue pas un audit exhaustif de sécurité ou de performance.

## Retrait effectué

- Accueil à deux choix : créer et ouvrir une campagne.
- Suppression du générateur de fausse campagne, de son chargement d’images, de son bouton, de son aide en jeu, de son mode de guide et des styles associés.
- L’attaque de départ utilisée par la création guidée reste dans `src/interface/editor/starter-ability.js`, à la même place dans l’ordre d’initialisation.
- Les anciens brouillons, y compris une démonstration enregistrée volontairement, restent consultables. Aucun nettoyage du stockage n’est exécuté.
- « Voir la partie », les tests visuels des attaques et l’aperçu des combats sont conservés.

Réduction des fichiers publics par rapport à 52835c3, hors compression : JavaScript 4 920 octets, CSS 935 octets. Ce gain modeste ne permet pas de conclure à une amélioration mesurable de fluidité.

## Constats

1. Aucun branchement de démonstration ne reste dans les sources exécutées. Les tests gardent des assertions explicites sur l’absence du bouton et du générateur.
2. Le stockage des brouillons reste limité au préfixe `rpg-campaign-editor:v1:draft:` ; la suppression ne modifie ni ce contrat ni les révisions. Le guide conserve son espace distinct.
3. La page de l’éditeur conserve `connect-src 'none'` et ne charge pas Firebase. Les parcours navigateur vérifient l’absence de requêtes externes et la conservation d’un témoin de progression historique.
4. Les sources de règles et de contenu de la Prophétie ne sont pas modifiées. Les changements de version page/cache servent uniquement la publication.
5. Le principal point d’entretien restant est `campaign-play-view.js` (environ 35 ko), qui coordonne encore cartes, pions, menus, présentations et cycle de vie. Le découper par responsabilité aiderait la maintenance ; aucun défaut fonctionnel n’est déduit de sa seule taille.
6. Les styles de l’aperçu se répartissent entre sa feuille historique et plusieurs feuilles de présentation ajoutées ensuite. Une consolidation peut simplifier la cascade, mais demande des comparaisons visuelles sur les quatre formats pour préserver la direction artistique.

## Vérification et suite conseillée

Contrôles : assemblage synchronisé, syntaxe du JavaScript public, suite ordinaire, guide de création sur quatre formats, rencontres multi-mobs sur quatre formats et contrôles de publication.

Aucun blocage observé dans ce périmètre. Avant de nouvelles fonctions, un petit lot dédié au découpage de la coordination de l’aperçu serait utile. Éviter une réécriture générale ou un changement de format de sauvegarde pour ce nettoyage.

## Premier lot de rangement — 20261218.19

Les menus Cartes, Héros, PNJ, Boutons MJ et Récompenses sont extraits dans `play-view-menus.js`, chargé avant le coordinateur dans le manifeste. Les six fonctions déplacées (avec le filtre de lieu) ont été comparées à leur version précédente : contenu identique après retrait des seules lectures de contexte explicites. Les actions injectées gardent les confirmations et la même session temporaire ; aucun chemin de stockage, identifiant sauvegardé ou lien de média n’est modifié. Aucun CSS n’est changé dans ce lot afin de conserver la cascade existante.

Validation : suite ordinaire, parcours des menus de l’aperçu, récompenses/XP et rencontres multi-mobs sur les quatre formats d’écran. Le raccordement du catalogue de cartes a été corrigé pendant ces vérifications, avant publication. La consolidation des styles reste un lot indépendant, à envisager uniquement si elle apporte un gain de maintenance suffisant.
