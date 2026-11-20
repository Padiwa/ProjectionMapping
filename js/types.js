/* Mapping vivant · Les types de contenu d'une zone : une fiche par type */
"use strict";

/* Chaque type déclare ici ce qui le distingue ; le reste de l'appli lit ces fiches au lieu de tester des noms.
   cls        la classe qui dessine (constructor(z), update(dt), draw(g, w, h))
   name       le nom affiché (liste des zones, mire)
   cube       réservé aux cubes : sur une face séparée, il devient un kaléidoscope
   net        dessiné face par face sur le patron du cube (effets de volume)
   projector  toujours dessiné en vue du projecteur (calculé depuis lui)
   pal        palettes à trois couleurs : le type accepte des teintes personnalisées
   noDens     le réglage « Quantité » ne le concerne pas
   meta(z)    le résumé montré sous le nom dans la liste des zones */
const TYPES = {
  birds: { cls: Birds, name: "Oiseaux" },
  fish: { cls: Fish, name: "Poissons" },
  flowers: { cls: Flowers, name: "Fleurs" },
  butterflies: { cls: Butterflies, name: "Papillons" },
  jelly: { cls: Jelly, name: "Méduses" },
  fireflies: { cls: Fireflies, name: "Lucioles" },
  petals: { cls: Petals, name: "Pétales" },
  tree: { cls: Tree, name: "Sapin" },
  solar: { cls: Solar, name: "Système solaire" },
  media: { cls: Media, name: "Média", noDens: true, meta: z => (z.media === "camera" ? "caméra" : z.mname || "aucun fichier") },
  cubeEdges: { cls: CubeEdges, name: "Arêtes lumineuses", cube: true, net: true, pal: CUBE_PAL },
  cubeLight: { cls: CubeLight, name: "Lumière tournante", cube: true, net: true, pal: CUBE_PAL },
  cubeSeq: { cls: CubeSeq, name: "Faces en séquence", cube: true, net: true, pal: CUBE_PAL },
  cubeWire: { cls: CubeWire, name: "Fil de fer", cube: true, net: true, pal: CUBE_PAL },
  cubeFlip: { cls: CubeFlip, name: "Faces qui pivotent", cube: true, net: true, pal: CUBE_PAL },
  dice: { cls: Dice, name: "Dé", cube: true, net: true, pal: DICE_PAL, noDens: true,
    meta: z => (z.dice.at && Date.now() - z.dice.at < diceDur(z) ? "dé qui roule" : "dé : " + z.dice.vals.join(" · ")) },
  shader: { cls: Shader, name: "Shader", pal: SH_PAL,
    meta: z => "shader " + (SHADERS[z.shader && z.shader.id] ? SHADERS[z.shader.id].name.toLowerCase() : "personnalisé") },
  solid: { cls: Solid3D, name: "Objet 3D", pal: SOLID_PAL, noDens: true,
    meta: z => "objet 3D : " + (z.solid.shape === "model" ? z.mname || "modèle" : SOLID_SHAPES[z.solid.shape].toLowerCase()) },
  scene3d: { cls: Scene3D, name: "Scène 3D", cube: true, projector: true, pal: S3D_PAL, noDens: true,
    meta: z => "scène 3D, " + (z.media ? z.mname || "modèle" : "démonstration") }
};
const typeOf = type => TYPES[type] || {};
const ANIMS = Object.fromEntries(Object.entries(TYPES).map(([k, d]) => [k, d.cls]));
const NAMES = Object.fromEntries(Object.entries(TYPES).map(([k, d]) => [k, d.name]));
