# Mots fléchés

200 grilles de mots fléchés 9×9, jouables dans le navigateur et hors ligne.

## Jouer

Site : https://ngmks.github.io/mots-fleches/

Sur iPhone, ouvre le site dans Safari, puis Partager › **Sur l'écran d'accueil**. Après une première ouverture avec une connexion, le jeu fonctionne sans réseau. La progression de chaque grille est gardée sur l'appareil, avec des statistiques (temps de jeu, indices, erreurs, lettres trouvées seul ou révélées) dans la liste des grilles. Dans la grille, un triangle orange marque une lettre révélée, un point orange une lettre tapée avec le clavier réduit. Les indices s'utilisent par un appui long sur leur bouton, puis une confirmation dans le menu qui s'ouvre.

## Contenu

- `index.html` : le jeu (une seule page, sans dépendance externe).
- `grids.json` : les 200 grilles, avec leurs mots et leurs définitions.
- `sw.js` : met le jeu en cache pour le mode hors ligne. En ligne, la page et les grilles sont toujours rechargées depuis le serveur ; hors ligne, la dernière version reçue est utilisée.

À chaque mise à jour, incrémenter le même numéro à trois endroits : `APP_VERSION` dans `index.html` (affichée en bas de l'écran), `VERSION` dans `sw.js` et `version.json`. Le jeu lit `version.json` au démarrage, à chaque retour dans l'app et toutes les 30 minutes ; si le numéro publié est plus récent, un bandeau propose de mettre à jour.
- `manifest.webmanifest`, `icons/` : installation sur l'écran d'accueil.
- `fonts/` : polices Roboto et Roboto Condensed (licence OFL, via Fontsource).

## Outils

Les outils tournent avec Node.js depuis la racine du dépôt.

- `tools/engine.mjs` : générateur de grilles (disposition par recuit simulé, puis remplissage par contraintes).
- `tools/similarity.mjs` : mesure la ressemblance entre deux grilles (mots communs, disposition des cases de définition, lettres au même endroit) et vérifie une grille candidate contre celles déjà retenues (`check`).
- `tools/similarity-report.mjs` : rapport sur toute la collection. `node tools/similarity-report.mjs grids.json`
- `tools/generate.mjs` : répare (`--fix`) ou agrandit (`--add 20`) la collection en respectant trois règles :
  1. chaque disposition des cases de définition n'est utilisée qu'une fois ;
  2. un mot de 4 lettres et plus apparaît dans 3 grilles au plus ;
  3. deux grilles partagent au plus 2 mots de 4 lettres et plus.
- `tools/build-grids.mjs` : assemble `grids.json` à partir de `tools/data/` (collection, dictionnaire, définitions). S'il manque des définitions, il les liste dans `tools/data/missing.txt`.

Pour ajouter des grilles : `node tools/generate.mjs --add 20`, compléter `tools/data/definitions.json` si besoin, `node tools/build-grids.mjs`, puis incrémenter les versions (`APP_VERSION`, `VERSION` et `version.json`).

## Sources

- Mots : liste [an-array-of-french-words](https://www.npmjs.com/package/an-array-of-french-words), limitée aux mots courants des listes de fréquence françaises de [@zxcvbn-ts/language-fr](https://www.npmjs.com/package/@zxcvbn-ts/language-fr) :
  - sous-titres [OpenSubtitles 2024](https://opus.nlpl.eu/) via OPUS, licence [ODC-BY](https://opendatacommons.org/licenses/by/1-0/) ;
  - Wikipédia en français.
- Définitions : rédigées par Claude (Anthropic). Les mots trouvés renvoient au Wiktionnaire pour vérification.
