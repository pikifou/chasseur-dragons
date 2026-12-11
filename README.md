# Chasseur de Dragons

Boss fight façon Archero : un jeune archer affronte 10 dragons, de salle en salle jusqu'au Roi Dragon.
Il tire tout seul quand il ne bouge plus. Entre deux salles, il choisit un pouvoir.

Jouer : https://pikifou.github.io/chasseur-dragons/ (installable sur Android et iPhone, joue hors ligne).

- `src/core.js` : logique du jeu (sans DOM, testable dans node)
- `src/render.js` : rendu canvas, `src/main.js` : son, contrôles, appli
- `python3 build.py` : `index.html` autonome et `artifact.html` ; `python3 build.py --pwa docs` : version appli (GitHub Pages : branche main, dossier /docs)
- `node tests/sim.js` : un robot joue les 10 salles (temps et coups reçus par salle)
- `python tests/son.py` (après le build `--pwa docs`) : le son, réglé par Ludiworld (kit 0.5 : musique, bruitages et voix séparés, allumés au départ) ; le panneau du jeu garde un niveau par réglette, et sa réglette tout en bas coupe pour tout Ludiworld
- Ludiworld : `ludi.json` (la fiche du jeu) est copiée par le build à la racine du site publié (`docs/ludi.json`) ; `src/ludi.js` est le kit Ludiworld, copié tel quel depuis https://pikifou.github.io/ludiworld/kit/ludi.js et intégré à la page (hors ligne). Ouvert seul, le jeu ne change pas.
