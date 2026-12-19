# Audit des combats et de leur fidélité visuelle

Version : 20261218.20, commit 13ca90e. Vérifications locales avec données fictives ; aucune session Firebase de production ouverte ou modifiée. Aucun changement de code du jeu pendant cet audit.

## Conclusion

Les parcours et règles génériques testés fonctionnent, mais l’aperçu n’est pas une reproduction complète de la présentation historique de la Prophétie. Il réutilise ses médias et une partie de son habillage, avec des séquences simplifiées. Un petit lot de mise en conformité visuelle est recommandé avant d’affirmer une fidélité complète.

## Comparaison de l’enchaînement

| Étape | Vérifié dans l’aperçu | Écart par rapport à la Prophétie |
| --- | --- | --- |
| Préparation | Mobs, puissance principale, ajout d’ennemis avec puissances indépendantes, lancement unique | Même parcours de base ; nombres et niveaux sont configurables pour la nouvelle campagne. |
| Entrée | Titre plein écran et son `combat.mp3`, puis introduction, puis initiatives | La Prophétie combine filtre rouge d’intensité variable, tremblements selon la puissance, fondu vers l’arène et apparition des pions. Cette combinaison n’est pas entièrement reprise. |
| Introduction | Portrait et texte de la scène choisie ; fermeture par le MJ | L’aperçu attend une fermeture explicite. L’entrée historique ordinaire utilise plusieurs délais automatiques. La maîtrise de la lecture par le MJ doit être conservée. |
| Musique | Son de cérémonie distinct, ambiance tenue pendant la présentation, musique de scène si configurée | Sans scène configurée, l’aperçu reprend l’ambiance de carte ; il ne choisit pas automatiquement les pistes historiques `lowcombat.mp3`, `highcombat.mp3`, `worldboss.mp3` selon la puissance. |
| Initiatives | Cartes, portraits, D12, bonus, jets préparés réutilisés et début des tours | Habillage très proche de la feuille historique. L’aperçu est piloté par le MJ : ce n’est pas une simulation des autorisations et écrans privés de chaque joueur. |
| Actions et effets | Cadres `menuintro.png`, `mobpanel.png`, `combat_panel.png`, dés, critiques et échecs colorés, PV flottants, cible affectée, bannière de tour | Le panneau est une interface générique et personnalisable. Les pouvoirs scénarisés et animations propres aux héros de la Prophétie ne sont pas automatiquement reproduits par cette interface. |
| Historiques | Attaques détaillées, jets et états ; panneaux séparés ou repliés sur petit écran | Même famille d’habillage. La présentation est adaptée au contenu générique et aux petites dimensions, pas identique à chaque position historique. |
| Victoire | Son `victoire.mp3`, titre doré, halo et particules, retour à la carte après fermeture | La Prophétie ajoute `curseSound`, deux explosions, deux flashes dorés, un tremblement fort, puis un fondu sonore et un retour temporisé. L’aperçu utilise une version réduite. |
| Défaite | Son `defaite.mp3`, titre rouge, tremblement, retour après fermeture | Le flash rouge historique et la temporisation exacte ne sont pas repris intégralement. Les suites narratives de campagne restent propres à leur scénario. |

La comparaison de styles et d’écrans statiques confirme aussi des différences de graisse, taille et disposition des titres. La référence historique peut déborder sur petit écran : une adaptation fidèle doit conserver l’identité sans recopier ce débordement.

## Calculs et effets

Les scénarios automatisés vérifient les cibles autorisées, les dégâts des deux camps, les critiques et échecs naturels, le soin plafonné, les boucliers, les réductions et augmentations de dégâts, le poison, l’étourdissement, les délais, limites d’utilisation, attaques de zone, niveaux et absence de mutation de la définition. Une protection à 25 % réduit bien les dégâts avant absorption par le bouclier. Les effets sont décrémentés aux tours de leur cible ; les bénédictions utilisent leurs règles de rounds.

Les règles génériques de l’aperçu sont distinctes des règles historiques : défense, statistique choisie, chance et progression sont appliquées par son propre résolveur. Réutiliser les images de la Prophétie ne signifie pas que toutes ses exceptions narratives, invulnérabilités, interventions d’alliés ou attaques préparées sont déjà disponibles dans le créateur. Le panneau le précise pour les résistances narratives du bestiaire.

### Défaut confirmé : match nul présenté comme une défaite

Reproduction : dernier héros à 10 PV, dernier ennemi à 50 PV ; le héros porte un coup fatal puis subit 10 dégâts de poison à la fin de son tour. Le moteur produit correctement `outcome: 'draw'`, avec les deux camps à 0 PV. `syncScene()` dans `campaign-play-view.js` choisit pourtant la présentation avec `outcome === 'victory' ? 'victory' : 'defeat'` : le joueur voit une défaite alors que le panneau indique un match nul.

À corriger : prévoir une sortie neutre « Match nul / Aucun survivant », ou une règle de campagne explicitement définie. Ne pas modifier le résultat des PV pour masquer cet écart de présentation.

## Vérifications exécutées

- `trial-combat.cjs`, `combat-calibration.cjs`, `combat-criticals.cjs`, `hero-progression.cjs`, `combat-scenes.cjs` : réussis.
- `encounter-picker-browser.cjs`, `combat-scenes-browser.cjs`, `trial-combat-browser.cjs` : réussis sur 320 × 568, 390 × 844, 844 × 390 et 1440 × 900.
- `combat-styles-browser.cjs` : contrôle local de la référence d’initiative historique sur mobile et ordinateur.
- Inspection visuelle des captures réelles de l’aperçu : panneaux de combat, historiques, initiatives et dés critiques.
- Comparaisons supplémentaires de titres avec les styles historiques : `_site/combat-visual-audit.cjs`, captures `reference-*` et `preview-*` sur 390 et 1440 pixels. Ce montage isole les écrans de présentation ; il ne prétend pas simuler une session multijoueur historique complète ni mesurer une identité pixel à pixel.
- Reproduction complémentaire du match nul dans le moteur pur ; contrôle d’assemblage réussi.

Les fichiers temporaires sous `_site` ne sont pas publiés. Les tests de sons vérifient les pistes sélectionnées et leur cycle de vie ; il ne s’agit pas d’une écoute comparative de leur mixage sur tous les appareils.

## Prochain lot recommandé

1. Corriger la présentation du match nul.
2. Reprendre les filtres, tremblements et fondus de l’entrée classique, avec intensité adaptée à la puissance et réglage de réduction des animations.
3. Compléter les effets de victoire et défaite à partir des effets existants ; conserver la fermeture par le MJ pour les textes.
4. Rendre explicite le choix entre musique personnalisée et ambiance de combat historique par défaut.

Aucune refonte du moteur ni modification de la partie en cours n’est nécessaire pour ce lot de présentation.

## Lot de correction — 20261218.21

Le match nul reçoit une présentation neutre et son propre texte. Les filtres et répétitions de tremblements suivent la puissance ; la victoire reçoit deux explosions dorées, des flashes et le son d’accent historique si le son original est choisi ; la défaite reçoit un flash rouge. La fermeture par le MJ déclenche un fondu des sons et du visuel avant la suite. La réduction des animations supprime les secousses et flashes. Les sons/minuteries sont arrêtés lors d’une sortie anticipée.

Sans scène personnalisée, la musique historique est choisie selon le mob le plus puissant et conservée pendant son introduction. Les scènes personnalisées gardent leur son ou leur silence ; les textes restent contrôlés par le MJ. Le retour à la carte rétablit son ambiance. Les sons restent soumis aux contrôles de volume/écoute existants.

Ces changements rapprochent les présentations classiques de la référence ; ils ne portent pas les pouvoirs scénarisés propres à la Prophétie dans le moteur générique. Les règles de combat, chemins de stockage et données historiques sont inchangés. Tests ciblés ajoutés dans `battle-ceremony-browser.cjs`, en complément des suites scènes, rencontres et combats.
