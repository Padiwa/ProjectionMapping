# Mapping vivant

A video projection mapping app that runs in the browser. You open it with a double-click: no server, no install, no build step.

You draw zones, align them point by point on a real wall or object, then fill them with animations, images, videos, a live camera, GLSL shaders or spinning 3D objects. The control window drives a fullscreen projector window on a second screen in real time.

> The interface is in French. Button and menu names below are given in French, with their meaning in English.

## Features

**Zones**
- Rectangles with a warp grid (from 4 corners up to 6 × 6 points), for curved objects or a projector set at an angle.
- Triangles and polygons with up to 24 vertices. Any rectangle becomes a polygon when you add a vertex.
- Cubes aligned on their 7 visible vertices. A cube can be split into three linked faces.
- Free rotation with the ⟳ handle (Shift: 15° steps), scaling with Alt + mouse wheel, soft edges, per-scene hiding with the eye icon.

**Content**
- 9 animations: birds, fish, flowers, butterflies, jellyfish, fireflies, falling petals, a Christmas tree, a solar system.
- Images, videos (with sound) and a live camera.
- 28 GLSL shaders (plasma, tunnel, kaleidoscope, aurora, fire, Voronoi, metaballs…) with shared motion controls: infinite zoom, rotation and its direction, spiral, mirror. A built-in editor accepts Shadertoy-style code (`mainImage`) and reports errors with their line.
- Palettes or custom colours.

**3D**
- Spinning 3D objects: cube, pyramid, prism, octahedron, dodecahedron, icosahedron, torus, or your own `.glb` / `.gltf` model.
  - Axis, look (faces, edges, or both), tilt and phase offset.
  - All objects follow one shared clock: at the same speed they spin together, and the projector stays in phase with the preview.
  - Each face can show its own animation or shader, with its own colours.
- 3D scene inside a real cube: the 7 aligned vertices give the projector's point of view (DLT calibration), so an object seems to stand inside the box.
- Effects for cubes: glowing edges, rotating light, faces in sequence, wireframe, flipping faces, and a die with real dice orientations.

**Show**
- Scenes, each with its own content, with crossfades and an automatic duration.
- Keyboard remote that works from the projector window too: Page Down / Page Up, or N / P, to change scenes.
- Export and import the whole mapping as a JSON file.
- A small Christmas elf that walks along the edges of the zones.

## Getting started

1. Download or clone the repository.
2. Open `index.html` in a recent browser; Chrome, Chromium or Edge are recommended. A double-click is enough: the app works from `file://`.
3. Click **Ouvrir la sortie** ("Open output"). A projector window opens, on the second screen if the browser allows it.
4. On the projector window, double-click or press **F** for fullscreen.
5. Add zones with **Ajouter** ("Add"), drag their handles onto the real surfaces, and choose their content in the **Propriétés** ("Properties") panel.
6. Click **Lancer le spectacle** ("Start the show") to hide the handles and outlines on the projector.

Everything is saved in the browser: zones and scenes in `localStorage`, imported media and 3D models in IndexedDB. Use **Fichier › Exporter** ("File › Export") to keep a copy or move a mapping to another computer.

### Tips

- To load a 3D model or a video while the projector is fullscreen, drag the file onto the control window. Some systems leave fullscreen when the file dialog opens.
- **Calage plein écran** ("Fullscreen alignment", key C) hides the panels so you can align zones directly on the wall.
- **Mire** ("Test pattern", key G) shows a grid on each zone, to check the alignment.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| E | Start or stop the show |
| C | Fullscreen alignment on / off |
| Esc | Leave the show or the fullscreen alignment |
| F | Fullscreen (also on the projector window) |
| G | Test pattern |
| Space | Pause |
| Page Down / N, Page Up / P | Next / previous scene (also from the projector window) |
| D | Roll every die (also from the projector window) |
| L | Elf on / off |
| Tab | Select the next corner of the current zone |
| Arrows (Shift: × 10) | Move the selected corner, or the whole zone |
| + / − / 0 | Zoom the preview in / out / back to 100 % |
| Mouse wheel / Alt + wheel | Zoom the preview / resize the selected zone |

## How it works

- **No modules, no build.** ES modules do not load from `file://`, so the code is split into classic scripts loaded in order by `index.html`. They share one global scope.
- **Rendering.** Each zone draws into its own 2D canvas. One WebGL canvas then maps every canvas onto a fine mesh that follows the zone's corners and warp grid (perspective plus Catmull-Rom interpolation). Polygons are drawn in their bounding box, centred on their centroid, then cut by a mask that also gives the soft edges.
- **Two windows.** The control window sends the scene state to the projector window with `postMessage` and `BroadcastChannel`, only when something changes. The projector runs its own animations. Media files are sent once, on request.
- **3D.** Three.js r147 (MIT) is bundled in `vendor/` and loaded only when a 3D zone needs it. For the 3D scene inside a cube, the projector's 3 × 4 projection matrix is solved from the 7 aligned vertices with the DLT method, so nothing needs to be measured.

### Files

| Path | Contents |
| --- | --- |
| `index.html` | The page and the order in which scripts load |
| `css/app.css` | All styles |
| `js/base.js` | Small shared helpers |
| `js/animations.js` | The 2D animations |
| `js/medias.js` | Images, videos, camera, IndexedDB storage |
| `js/cube.js` | Cube geometry and volume effects, the die |
| `js/shaders.js` | The shader library, shared motion, GLSL compilation |
| `js/scene3d.js` | 3D scene inside a cube, projector calibration |
| `js/solide.js` | Spinning 3D objects and their per-face content |
| `js/types.js` | One entry per content type: what makes each one different |
| `js/zones.js` | Zone geometry, warp grid, WebGL compositing, handles |
| `js/panneau.js` | Dragging, the properties panel |
| `js/selecteurs.js` | Colour picker and long-list menus |
| `js/reglages-cube.js` | Settings for the die, the 3D scene and the 3D objects; file drop |
| `js/liste.js` | Zone list, tabs, File and Add menus, keyboard, zoom |
| `js/scenes.js` | Scenes and crossfades |
| `js/lutin.js` | The elf |
| `js/sortie.js` | Link between the control and projector windows |
| `js/rendu.js` | The render loop (loaded last: it starts the app) |
| `vendor/` | Three.js and its glTF loader |
| `tests/` | End-to-end tests |

## Tests

End-to-end tests open the app in a real headless Chromium, click, drag and type like a person, then check the saved data, the pixels on screen and what the projector window receives.

```sh
cd tests
npm install            # once: installs playwright-core (no browser download)
node run.mjs           # the whole suite, about 4 minutes
node run.mjs objet3d   # only the files whose name contains "objet3d"
```

The tests use `/usr/bin/chromium` by default. Set `CHROMIUM=/path/to/chrome` to use another browser. Any JavaScript error in the control or projector window fails the current test. Screenshots go to `tests/output/`, which git ignores. See `tests/README.md` (in French) for the list of test files.

## Browser support

The app is developed and tested on Chromium. It needs WebGL. Without WebGL it falls back to CSS transforms, with 4-corner warping only and no cubes or shaders.

## Licence

Mapping vivant is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [`LICENSE`](LICENSE) for the full text.

In short: you may use, study, change and share it. If you distribute it, or let people use a modified version over a network (for example by hosting it on a website), you must make the complete source code of your version available to them under the same licence.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License for more details.

The bundled Three.js files in `vendor/` keep their own MIT licence: see `vendor/LICENSE-three.txt`.
