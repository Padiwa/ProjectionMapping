# Tests de Mapping vivant

Des tests de bout en bout : l'appli est ouverte dans un vrai Chromium (sans fenêtre),
on clique, on glisse, on tape au clavier comme une personne, puis on vérifie la sauvegarde,
les pixels affichés et ce que reçoit la fenêtre projecteur.

## Lancer

```sh
cd tests
npm install           # une seule fois : installe playwright-core (pas de navigateur téléchargé)
node run.mjs          # toute la suite, une dizaine de minutes
node run.mjs de oeil  # seulement les fichiers dont le nom contient « de » ou « oeil »
```

Le navigateur utilisé est `/usr/bin/chromium` (ou `chromium-browser`, `google-chrome`).
Pour un autre chemin : `CHROMIUM=/chemin/vers/chrome node run.mjs`.

Chaque vérification affiche ✓ ou ✗ ; à la fin, le total. Le code de sortie vaut 1 s'il y a un échec.
Toute erreur JavaScript dans l'appli (contrôle ou sortie) fait échouer le test en cours.
Les captures d'écran vont dans `tests/output/`, ignoré par git.

## Les fichiers

| Fichier | Ce qui est vérifié |
| --- | --- |
| `01-demarrage` | ouverture, zones de départ, aide, pause, calage plein écran (C, Échap) |
| `02-zones` | les 14 entrées du menu Ajouter, nom, dupliquer, supprimer, ordre, rechargement |
| `03-calage` | glisser un coin, flèches du clavier, grille de déformation, pivoter, image découpée |
| `04-sortie` | fenêtre projecteur : suivi en direct, spectacle, télécommande Page suivante / précédente |
| `05-scenes` | contenu et masquage propres à chaque scène, durée automatique, suppression |
| `06-export` | exporter, réinitialiser, importer, refus d'un fichier étranger |
| `07-media` | image chargée, gardée dans le navigateur, envoyée au projecteur |
| `08-cube` | effets de volume, séparer les faces, copier sur les trois faces |
| `09-shaders` | les 28 shaders, zoom infini, rotation et son sens, miroir, éditeur, anciennes versions |
| `10-couleurs` | sélecteur de couleur dans l'écran, code hexadécimal, carré de sélection |
| `11-zoom` | zoom de l'aperçu, taille des poignées, retour à 100 % |
| `12-de` | tirages d'un vrai dé, lancer, même tirage au projecteur, touche D, lancer seul |
| `13-oeil` | masquer et afficher une zone depuis la liste |
| `14-scene3d` | calage du projecteur sur les 7 sommets, modèles .glb et .gltf, sortie |
| `15-menus` | menus Animation et Shader : catégories, dans l'écran, au clavier |

`lib.mjs` contient les outils communs (ouvrir l'appli, ajouter une zone, lire la sauvegarde,
mesurer la couleur d'un point, ouvrir la sortie). `fixtures/` contient les fichiers de test :
une image rouge et un petit modèle 3D animé (.glb et .gltf, animations Death, Idle, Walk).

## Écrire un test

Un fichier `NN-nom.test.mjs` qui exporte un titre et une fonction :

```js
export const title = "ce que ça vérifie";
export default async t => {
  const p = await t.app();                 // l'appli, sur un navigateur neuf
  await t.add("dice");                     // menu Ajouter
  t.ok((await t.zones()).length === 4, "une zone de plus");
};
```
