function setupDraftMapOverviewHelp(dialog){
  return createDraftContextHelp(document.getElementById('workspace-maps'),{id:'mapContextHelp',title:'Les cartes',anchor:'.prep-region-toolbar',cancelDialog:dialog,steps:[
    {title:'Rangez vos cartes par région',text:'Un onglet est un groupe de cartes : par exemple Forêt, puis Clairière et Grotte à l’intérieur. Créez autant de régions utiles à votre histoire. Vous pouvez aussi garder des cartes dans À classer.',target:'#prepAddRegion'},
    {title:'Ajoutez le premier lieu',text:'Ajouter une carte ouvre sa fiche : donnez-lui un nom et importez son décor si vous en avez un. L’image est facultative. Les héros apparaissent automatiquement ; aucun pion n’est à ajouter à la main.',target:'#prepCreateMap'},
    {title:'Préparez l’ambiance sonore',text:'Importez votre musique dans Mes sons, puis choisissez-la pour la carte. Pour plusieurs cartes avec la même ambiance, réutilisez la même entrée de bibliothèque : la lecture continue entre elles sans repartir à zéro.',target:'#mapManageAudio'},
    {title:'Essayez la carte et conservez-la',text:'Déplacez les héros sur la carte et ajustez le zoom si besoin. Voir la partie, en haut, permet de tester sans changer les fiches de départ. Enregistrez le brouillon, puis exportez une copie pour le conserver hors du navigateur.',target:'#prepZoom'}
  ]})
}
function setupDraftLocationHelp(dialog){
  return createDraftContextHelp(dialog,{id:'locationContextHelp',title:'Le décor d’un lieu',steps:[
    {title:'Nommez le lieu et choisissez sa région',text:'Le nom sert à retrouver cette carte. L’onglet de région la range avec les autres lieux de la même zone. Les régions se créent dans Espace MJ → Cartes et lieux ; À classer reste possible.',target:'#locationName'},
    {title:'Importez une image de fond si vous le souhaitez',text:'PNG, JPEG et WebP sont acceptés. Le décor est réduit sans recadrage et inclus dans le brouillon. Contrairement à une image de PNJ, sa transparence prend un fond sombre. Vous pouvez aussi créer le lieu sans image.',target:'#locationBackgroundFile'},
    {title:'Choisissez une musique de la bibliothèque',text:'Ajouter ou gérer les sons permet d’importer vos fichiers personnels. Choisissez la même entrée sur plusieurs cartes pour garder la lecture en cours. Les fichiers audio originaux restent à conserver et à réassocier sur un autre navigateur.',target:'#locationAudioSelect'},
    {title:'Regardez le résultat avant d’appliquer',text:'L’aperçu du lieu montre le décor, son nom et sa description. Les notes MJ ne s’affichent pas dans l’essai, mais sont conservées dans le fichier de campagne. Appliquer au lieu ajoute la fiche au brouillon ; enregistrez ensuite la campagne.',target:'#locationSceneOpen'}
  ]})
}
function setupDraftNpcHelp(){
  return createDraftContextHelp(document.getElementById('workspace-npcs'),{id:'npcContextHelp',title:'Les PNJ',anchor:':scope>h3',cancelDialog:document.getElementById('gmWorkspace'),steps:[
    {title:'Créez un personnage de votre histoire',text:'Un PNJ est un personnage joué par le maître du jeu. Commencez par son nom. La description sert à votre préparation : lors de son apparition, la vue de jeu montre seulement son nom et son image.',target:'#workspaceNpcName'},
    {title:'Ajoutez son image, si vous en avez une',text:'Une image en pied est pratique pour son apparition. L’import conserve un fond déjà transparent, mais ne supprime pas un fond existant. L’image est facultative : vous pouvez commencer par une fiche sans photo.',target:'#workspaceNpcImage'},
    {title:'Choisissez les cartes où le retrouver',text:'Cochez un ou plusieurs lieux pour retrouver ce PNJ dans leurs onglets. Sans carte cochée, sa fiche reste dans À classer. Les onglets du haut filtrent votre liste ; ils ne suppriment aucun personnage.',target:'#npcLocationChoices'},
    {title:'Créez la fiche, puis testez son apparition',text:'Créer ce PNJ, ou Appliquer au PNJ pendant une modification, ajoute la fiche au brouillon. Le bouton Afficher sur sa fiche permet ensuite de tester son apparition et son nom sur un décor. Enregistrez le brouillon pour conserver la fiche.',target:'#workspaceNpcAdd'}
  ]})
}
