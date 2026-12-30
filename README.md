# Mots fléchés

250 grilles de mots fléchés 9×9, jouables dans le navigateur et hors ligne.

## Jouer

Site : https://ngmks.github.io/mots-fleches/

Sur iPhone, ouvre le site dans Safari, puis Partager › **Sur l'écran d'accueil**. Après une première ouverture avec une connexion, le jeu fonctionne sans réseau. La progression de chaque grille est gardée sur l'appareil, avec des statistiques (temps de jeu, indices, erreurs, lettres trouvées seul ou révélées) dans la liste des grilles. Dans la grille, un triangle orange marque une lettre révélée, un point orange une lettre posée après « Trier ». Les indices s'utilisent par un appui long sur leur bouton, puis une confirmation. « Brouillon » (désactivé par défaut, mot par mot) permet de poser des lettres sans vérification ni erreur ; « Vérifier » compare le mot à la solution. Un appui sur une lettre au-dessus du clavier l'enlève ; un appui sur la barre jaune ouvre la liste des définitions. Le bouton rond de la barre affiche l'autre définition du mot en cours (facile ou devinette).

## Contenu

- `index.html` : le jeu (une seule page, sans dépendance externe).
- `grids.json` : les 250 grilles, avec leurs mots et leurs définitions.
- `sw.js` : met le jeu en cache pour le mode hors ligne. En ligne, la page et les grilles sont toujours rechargées depuis le serveur ; hors ligne, la dernière version reçue est utilisée.

À chaque mise à jour, incrémenter le même numéro à trois endroits : `APP_VERSION` dans `index.html` (affichée en haut de « Mes grilles »), `VERSION` dans `sw.js` et `version.json`. Le jeu lit `version.json` au démarrage, à chaque retour dans l'app et toutes les 30 minutes ; si le numéro publié est plus récent, un bandeau propose de mettre à jour.
- `manifest.webmanifest`, `icons/` : installation sur l'écran d'accueil.
- `fonts/` : polices Sofia Sans et Sofia Sans Condensed (licence OFL, via Fontsource).

## Compteur d'appareils

Le jeu envoie un seul signal par appareil à [GoatCounter](https://www.goatcounter.com) (compte `mks`, chemin `/mots-fleches`), puis retient dans `localStorage` (`mf-counted`) qu'il est déjà compté. Le total s'affiche en haut de « Mes grilles ». Rien n'est envoyé en dehors de `ngmks.github.io`.

## Outils

Les outils tournent avec Node.js depuis la racine du dépôt.

- `tools/engine.c` : générateur de grilles en C (disposition par recuit simulé, puis remplissage par contraintes). Compilé automatiquement, nécessite gcc.
- `tools/rules.mjs` : règles anti-répétition. Un mot de 4 lettres et plus n'est pas repris à l'identique ; une famille de mots (ARRET, ARRETA, ARRETEES…) apparaît dans 5 grilles au plus, espacées d'au moins 30 grilles ; les mots de 2 et 3 lettres sont plafonnés et espacés d'au moins 20 grilles. Si aucune grille n'est trouvée, la règle sur les familles est assouplie (écart de 12). Les grilles 201 à 250 viennent d'un tirage plus large, dont les 50 meilleures ont été gardées ; les écarts entre mots courts et entre familles y sont maximisés, sans minimum garanti.
- `tools/data/common.json` : mots courants proposés au générateur, du plus au moins fréquent.
- `tools/generate.mjs` : remplace (`--replace 108-200`) ou ajoute (`--add 20`) des grilles en respectant ces règles.
- `tools/similarity.mjs`, `tools/similarity-report.mjs` : mesure et rapport de ressemblance entre grilles. `node tools/similarity-report.mjs grids.json`
- `tools/data/families.json` : familles de mots, établies avec les conjugaisons du [Lefff](https://www.npmjs.com/package/french-verbs-lefff).
- `tools/build-grids.mjs` : assemble `grids.json` à partir de `tools/data/` (collection, dictionnaire, définitions). S'il manque des définitions, il les liste dans `tools/data/missing.txt`. Les définitions propres à une grille sont dans `tools/data/definitions-by-grid.json`. Trois niveaux de difficulté existent à partir de la grille 161 : facile (`definitions-easy-by-grid.json`, sinon `definitions.json`), difficile (`definitions-by-grid.json`) et moyen (un mélange des deux, calculé à l'assemblage). À partir de la grille 161, un mot ne peut pas reprendre une définition déjà utilisée pour lui : l'assemblage est refusé. Style voulu : devinettes et nuances (deux tiers), définitions plus directes (un tiers), 26 caractères au plus (20 environ dans une case à deux définitions).

Pour ajouter des grilles : `node tools/generate.mjs --add 20`, écrire les deux définitions de chaque mot dans `definitions-by-grid.json` et `definitions-easy-by-grid.json`, `node tools/build-grids.mjs`, puis incrémenter les versions (`APP_VERSION`, `VERSION` et `version.json`).

## Tests

Les tests jouent de vraies parties dans WebKit (moteur de Safari) et dans Chrome. Ils ne contactent ni le site publié ni GoatCounter.

    pip install playwright
    python3 -m playwright install webkit chromium
    python3 tests/lancer.py                    # tout, environ 7 minutes
    python3 tests/lancer.py brouillon chrono   # seulement ces tests
    python3 tests/lancer.py --moteur webkit    # un seul moteur

- `partie` : saisie, effacement, indices, erreur, fin de grille, collection terminée puis agrandie.
- `brouillon`, `chrono`, `compteur` : une fonction chacun.
- `definitions` : niveaux, autre définition, liste, et sur toutes les grilles : textes affichés en entier et flèches non superposées.
- `mise_a_jour` : mises à jour répétées, jeu hors ligne, bouton « Réessayer ». `MAJ=30 python3 tests/lancer.py mise_a_jour` insiste davantage.

`partie` utilise la grille 144, `brouillon` la grille 161 : les adapter si ces grilles changent. Les lancer avant chaque publication.

## Sources

- Mots : liste [an-array-of-french-words](https://www.npmjs.com/package/an-array-of-french-words), limitée aux mots courants des listes de fréquence françaises de [@zxcvbn-ts/language-fr](https://www.npmjs.com/package/@zxcvbn-ts/language-fr) :
  - sous-titres [OpenSubtitles 2024](https://opus.nlpl.eu/) via OPUS, licence [ODC-BY](https://opendatacommons.org/licenses/by/1-0/) ;
  - Wikipédia en français.
- Définitions : rédigées par Claude (Anthropic). Les mots trouvés renvoient au Wiktionnaire pour vérification.
