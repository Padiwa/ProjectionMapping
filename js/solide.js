/* Mapping vivant · Objet 3D qui tourne sur lui-même, dans n'importe quelle zone (rendu Three.js) */
"use strict";

/* ---------------- Objet 3D qui tourne ----------------
   Un solide (ou un modèle .glb / .gltf) tourne sur lui-même au milieu de la zone, fond transparent.
   Tous les objets 3D suivent la même horloge, celle de l'ordinateur : à vitesse égale ils tournent ensemble,
   aussi entre l'aperçu et le projecteur. « Décalage » les fait tourner en cascade. */
const SOLID_SHAPES = { cube: "Cube", pyramid: "Pyramide", prism: "Prisme", octa: "Octaèdre", dodeca: "Dodécaèdre", ico: "Icosaèdre", torus: "Tore", model: "Ton modèle 3D" };
const SOLID_AXES = { y: "Vertical (toupie)", x: "Horizontal (bascule)", diag: "Diagonal (sur un coin)", tumble: "Deux axes à la fois" };
const SOLID_LOOKS = { solid: "Faces", edges: "Faces et arêtes", wire: "Arêtes seules" };
// teintes : 1 les faces, 2 les arêtes, 3 la lumière
const SOLID_PAL = { nature: ["#d98b4a", "#fff1d6", "#ffe0b0"], neon: ["#2b1d6b", "#29f0ff", "#ff3fd0"], mono: ["#9a9a9a", "#ffffff", "#ffffff"] };
const SOLID_DEF = { shape: "cube", axis: "y", look: "edges", phase: 0, tilt: 20, faces: [] };
// Contenu de chaque face : "" teinte unie, une animation, ou "sh:<id>" un shader de la bibliothèque.
// Les faces sont numérotées dans l'ordre où Three.js les construit ; le cube, la pyramide et le prisme ont des noms.
const SOLID_FACES = { cube: ["Droite", "Gauche", "Dessus", "Dessous", "Devant", "Derrière"], pyramid: ["Côté 1", "Côté 2", "Côté 3", "Côté 4", "Base"],
  prism: ["Côté 1", "Côté 2", "Côté 3", "Dessus", "Dessous"], octa: 8, dodeca: 12, ico: 20 };
const faceNames = shape => { const f = SOLID_FACES[shape]; return !f ? [] : Array.isArray(f) ? f : Array.from({ length: f }, (_, i) => `Face ${i + 1}`); };
const FACE_ANIMS = ["birds", "fish", "flowers", "butterflies", "jelly", "fireflies", "petals", "tree", "solar"];
// Couleurs d'une face : "" celles de la zone, une palette, ou trois teintes (shaders seulement)
const FACE_PALS = ["nature", "neon", "mono"];
const validFcol = c => c === "" || FACE_PALS.includes(c) || validCols(c);
const validFace = c => c === "" || FACE_ANIMS.includes(c) || (typeof c === "string" && c.startsWith("sh:") && !!SHADERS[c.slice(3)]);
function sanitizeSolid(o) {
  const d = o && typeof o === "object" ? o : {};
  return { shape: SOLID_SHAPES[d.shape] ? d.shape : "cube", axis: SOLID_AXES[d.axis] ? d.axis : "y", look: SOLID_LOOKS[d.look] ? d.look : "edges",
    phase: num(d.phase, 0, 0, 360), tilt: num(d.tilt, 20, -60, 60),
    faces: Array.isArray(d.faces) ? d.faces.slice(0, 20).map(c => (validFace(c) ? c : "")) : [],
    fcol: Array.isArray(d.fcol) ? d.fcol.slice(0, 20).map(c => (validFcol(c) ? (Array.isArray(c) ? c.map(h => h.toLowerCase()) : c) : "")) : [] };
}
// palette et teintes réellement utilisées par une face (une animation n'a que des palettes)
function faceLook(z, s, i, shader) {
  const c = (s.fcol || [])[i] || "";
  if (Array.isArray(c) && shader) return { pal: "custom", cols: c };
  if (typeof c === "string" && c) return { pal: c, cols: z.cols };
  return { pal: z.pal === "custom" && !shader ? "nature" : z.pal, cols: z.cols };
}
function faceCols(z, s, i) {   // les trois teintes d'un shader de face, pour les champs couleur
  const L = faceLook(z, s, i, true);
  return L.pal === "custom" && validCols(L.cols) ? L.cols : SH_PAL[L.pal] || SH_PAL.nature;
}
// Découpe un solide en faces planes : un groupe par face (une matière chacune) et des coordonnées d'image
// à plat sur chaque face, centrées, carrées, le haut vers le haut quand la face est debout.
function facetize(geo) {
  const T = THREE, src = geo.index ? geo.toNonIndexed() : geo, P = src.attributes.position, faces = [];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
    n.subVectors(c, b).cross(new T.Vector3().subVectors(a, b));
    if (n.length() < 1e-9) continue;   // triangle plat (pointe d'une pyramide)
    n.normalize();
    const d = n.dot(a);
    let f = faces.find(f => f.n.dot(n) > .999 && Math.abs(f.d - d) < 1e-3);
    if (!f) faces.push(f = { n: n.clone(), d, pts: [] });
    f.pts.push(a.clone(), b.clone(), c.clone());
  }
  const pos = [], nor = [], uv = [], out = new T.BufferGeometry();
  faces.forEach((f, fi) => {
    const up = Math.abs(f.n.y) < .9 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, -1);
    const right = new T.Vector3().crossVectors(up, f.n).normalize(), upv = new T.Vector3().crossVectors(f.n, right);
    const ctr = f.pts.reduce((s, p) => s.add(p), new T.Vector3()).multiplyScalar(1 / f.pts.length);
    const U = f.pts.map(p => [p.clone().sub(ctr).dot(right), p.clone().sub(ctr).dot(upv)]);
    const s = Math.max(1e-6, ...U.map(([u, v]) => Math.max(Math.abs(u), Math.abs(v))));
    out.addGroup(pos.length / 3, f.pts.length, fi);
    f.pts.forEach((p, k) => { pos.push(p.x, p.y, p.z); nor.push(f.n.x, f.n.y, f.n.z); uv.push(.5 + U[k][0] / (2 * s), .5 + U[k][1] / (2 * s)); });
  });
  out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  out.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  if (src !== geo) src.dispose();
  return { geo: out, count: faces.length };
}
// L'horloge commune : les secondes de l'ordinateur plus un décalage, arrêtée pendant la pause.
// Le décalage vient de la fenêtre de contrôle (il ne change qu'à la reprise) : le projecteur reste en phase.
let spinOff = 0, spinT = Date.now() / 1000, spinWas = false;
function spinTick() {
  const n = Date.now() / 1000;
  if (paused) { spinWas = true; return; }
  if (spinWas && ROLE === "control") spinOff = spinT - n;   // reprise : on repart de l'angle de l'arrêt
  spinWas = false;
  spinT = n + spinOff;
}
const solidCols = z => (z.pal === "custom" && validCols(z.cols) ? z.cols : SOLID_PAL[z.pal] || SOLID_PAL.nature);

class Solid3D {
  constructor(z) { this.z = z; this.state = "ready"; this.src = undefined; this.key = ""; }
  update(dt) {
    if (this.mixer) this.mixer.update(dt * this.z.speed);
    for (const f of this.faceAnims || []) { f.t += dt; f.anim.update(dt, f.S, f.S, f.t); }
  }
  build() {
    const T = THREE, sc = this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(30, 1, .1, 50);
    this.key1 = new T.DirectionalLight(0xffffff, 1.1); this.key1.position.set(2, 3, 4); sc.add(this.key1);
    this.fill = new T.DirectionalLight(0xffffff, .35); this.fill.position.set(-3, -1, 2); sc.add(this.fill);
    this.amb = new T.AmbientLight(0xffffff, .25); sc.add(this.amb);
    this.tilt = new T.Group(); sc.add(this.tilt);   // l'inclinaison de la vue
    this.spin = new T.Group(); this.tilt.add(this.spin);   // la rotation
    this.faceMat = new T.MeshStandardMaterial({ roughness: .45, metalness: .15, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    this.edgeMat = new T.MeshBasicMaterial();
  }
  geometry(shape) {
    const T = THREE;
    switch (shape) {
      case "pyramid": return new T.ConeGeometry(.75, 1.1, 4, 1).rotateY(Math.PI / 4);
      case "prism": return new T.CylinderGeometry(.7, .7, 1.1, 3, 1);
      case "octa": return new T.OctahedronGeometry(.8);
      case "dodeca": return new T.DodecahedronGeometry(.8);
      case "ico": return new T.IcosahedronGeometry(.8);
      case "torus": return new T.TorusGeometry(.6, .24, 8, 18);
      default: return new T.BoxGeometry(1, 1, 1);
    }
  }
  // l'objet : les faces, et les arêtes en fins tubes (une ligne WebGL ne fait qu'un pixel, trop fin au projecteur)
  setShape(shape, look, faces) {
    const T = THREE, z = this.z;
    this.clear();
    const geo = this.geometry(shape), grp = new T.Group();
    if (look !== "wire" && faces.some(Boolean) && SOLID_FACES[shape]) {
      // une animation par face : chacune dessine dans sa propre image, plaquée sur la face (et lumineuse d'elle-même)
      const { geo: fg, count } = facetize(geo), S = count > 8 ? 160 : 256;
      this.faceAnims = [];
      const mats = Array.from({ length: count }, (_, i) => {
        const c = faces[i] || "";
        if (!c) return this.faceMat;
        const sh = c.startsWith("sh:");
        const fz = { type: sh ? "shader" : c, ...faceLook(z, z.solid, i, sh), dens: z.dens, speed: z.speed, size: z.size, shader: sh ? shaderOf(c.slice(3)) : null };
        const cv = document.createElement("canvas"); cv.width = cv.height = S;
        const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding;
        this.faceAnims.push({ i, sh, fz, anim: new ANIMS[fz.type](fz), cv, g: cv.getContext("2d"), tex, S, t: 0 });
        return new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .6, roughness: .6, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      });
      grp.add(new T.Mesh(fg, mats));
    }
    else if (look !== "wire") grp.add(new T.Mesh(geo, this.faceMat));
    if (look !== "solid") {
      const eg = new T.EdgesGeometry(geo, shape === "torus" ? 10 : 25), e = eg.attributes.position, r = shape === "torus" ? .014 : .022;
      for (let i = 0; i < e.count; i += 2) {
        const a = new T.Vector3().fromBufferAttribute(e, i), b = new T.Vector3().fromBufferAttribute(e, i + 1), len = a.distanceTo(b);
        if (len < 1e-4) continue;
        const m = new T.Mesh(new T.CylinderGeometry(r, r, len, 6, 1), this.edgeMat);
        m.position.copy(a).add(b).multiplyScalar(.5);
        m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        grp.add(m);
      }
      for (let i = 0; i < e.count; i++) {   // une petite bille à chaque sommet : des coins nets
        const s = new T.Mesh(new T.SphereGeometry(r, 8, 6), this.edgeMat); s.position.fromBufferAttribute(e, i); grp.add(s);
      }
      eg.dispose();
    }
    if (look === "wire" || this.faceAnims) geo.dispose();
    this.obj = grp; this.spin.add(grp); this.state = "ready";
  }
  setModel(gltf) {
    const T = THREE, obj = gltf.scene;
    this.clear();
    const box = new T.Box3().setFromObject(obj), size = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
    obj.position.set(-c.x, -c.y, -c.z);
    const g = new T.Group(); g.add(obj); g.scale.setScalar(1.25 / Math.max(size.x, size.y, size.z, 1e-6));
    this.obj = g; this.spin.add(g);
    this.clips = gltf.animations || [];
    if (this.clips.length) {
      this.mixer = new T.AnimationMixer(obj);
      const i = [/^idle$/i, /idle|repos/i, /^walk|marche/i].map(re => this.clips.findIndex(k => re.test(k.name || ""))).find(i => i >= 0);
      this.mixer.clipAction(this.clips[i >= 0 ? i : 0]).play();
    }
    this.state = "ready";
  }
  clear() {
    this.mixer = null; this.clips = [];
    for (const f of this.faceAnims || []) { f.anim.dispose?.(); f.tex.dispose(); }
    this.faceAnims = null;
    if (!this.obj) return;
    this.spin.remove(this.obj);
    this.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m !== this.faceMat && m !== this.edgeMat) m.dispose(); }); });
    this.obj = null;
  }
  dispose() { if (this.scene) { this.clear(); this.faceMat.dispose(); this.edgeMat.dispose(); this.scene = null; } }
  load() {   // même chemin que la scène 3D : le contrôle lit le navigateur, la sortie demande le fichier au contrôle
    const id = this.z.media; this.src = id; this.asked = 0;
    if (!id) { this.state = "nomodel"; this.clear(); return; }
    this.state = "loading";
    const go = rec => rec.blob.arrayBuffer().then(buf => new Promise((res, rej) => new THREE.GLTFLoader().parse(buf, "", res, rej)))
      .then(g => { if (this.src === id) this.setModel(g); }, () => { if (this.src === id) this.state = "bad"; });
    if (MEDIA.has(id)) go(MEDIA.get(id));
    else if (ROLE === "control") mediaGet(id).then(r => { if (this.src !== id) return; if (r) go(r); else this.state = "missing"; });
  }
  draw(g, w, h) {
    if (!window.THREE || !THREE.GLTFLoader) {
      if (!this.loadingLib) { this.loadingLib = true; loadThree().catch(() => { this.state = "nolib"; }); }
      Scene3D.prototype.placeholder(g, w, h, this.state === "nolib" ? "Three.js introuvable (dossier vendor/)" : "Chargement de la 3D…");
      return;
    }
    if (!this.scene) this.build();
    const z = this.z, s = z.solid || SOLID_DEF, T = THREE;
    // forme : refaite seulement quand elle change ; un modèle se recharge quand le fichier change
    const faces = s.faces || [];
    const key = s.shape === "model" ? "model|" + z.media : [s.shape, s.look, z.pal, z.pal === "custom" ? z.cols : "", ...faces].join("|");
    if (key !== this.key) { this.key = key; if (s.shape === "model") this.load(); else { this.src = undefined; this.setShape(s.shape, s.look, faces); } }
    if (s.shape === "model" && this.state === "loading" && ROLE === "output" && this.src) {
      if (MEDIA.has(this.src)) this.load();
      else if (Date.now() - this.asked > 3000) { this.asked = Date.now(); send({ type: "needMedia", id: this.src }); }
    }
    if (this.state !== "ready" || !this.obj) {
      const msg = { nomodel: "Charge un modèle 3D (.glb ou .gltf)", bad: "Modèle 3D illisible (.glb, ou .gltf avec tout dedans)", missing: `Modèle introuvable ici : ${z.mname || "?"}` }[this.state] || "Chargement du modèle…";
      Scene3D.prototype.placeholder(g, w, h, msg);
      return;
    }
    const cols = solidCols(z);
    for (const f of this.faceAnims || []) {   // les faces animées : fond sombre de la teinte des faces, puis l'animation
      Object.assign(f.fz, { dens: z.dens, speed: z.speed, size: z.size });
      const L = faceLook(z, s, f.i, f.sh);   // couleurs de la face : suivies en direct, sans relancer l'animation
      if (L.pal !== f.fz.pal) { f.fz.pal = L.pal; f.anim.recolor?.(); }
      f.fz.cols = L.cols;
      f.g.setTransform(1, 0, 0, 1, 0, 0); f.g.globalAlpha = 1; f.g.globalCompositeOperation = "source-over";
      f.g.fillStyle = "#000"; f.g.fillRect(0, 0, f.S, f.S);
      f.g.globalAlpha = .3; f.g.fillStyle = cols[0]; f.g.fillRect(0, 0, f.S, f.S); f.g.globalAlpha = 1;
      f.anim.draw(f.g, f.S, f.S, f.t);
      f.tex.needsUpdate = true;
    }
    this.faceMat.color.set(cols[0]); this.edgeMat.color.set(cols[1]);
    this.key1.color.set(cols[2]); this.fill.color.set(cols[2]);
    // la rotation : l'horloge commune × la vitesse de la zone, plus le décalage
    const a = spinT * .8 * z.speed + s.phase * Math.PI / 180, sp = this.spin.rotation;
    sp.set(0, 0, 0);
    if (s.axis === "y") sp.y = a;
    else if (s.axis === "x") sp.x = a;
    else if (s.axis === "tumble") { sp.x = a * .7; sp.y = a; }
    else { this.spin.quaternion.setFromAxisAngle(new T.Vector3(1, 1, 1).normalize(), a); }
    this.tilt.rotation.set(s.tilt * Math.PI / 180, 0, 0);
    // cadrage : l'objet tient dans la zone quelle que soit sa forme, « Taille » l'agrandit
    const asp = w / h, fov = 30 * Math.PI / 180, R = .92 / z.size;
    const dist = R / Math.sin(fov / 2) / Math.min(1, asp);
    this.cam.aspect = asp; this.cam.position.set(0, 0, dist); this.cam.near = Math.max(.01, dist - 3); this.cam.far = dist + 3;
    this.cam.updateProjectionMatrix();
    const r = r3(), q = Math.min(DPR, 1.5), RW = Math.max(1, Math.round(w * q)), RH = Math.max(1, Math.round(h * q));
    if (r.domElement.width !== RW || r.domElement.height !== RH) r.setSize(RW, RH, false);
    r.render(this.scene, this.cam);
    g.drawImage(r.domElement, 0, 0, w, h);
  }
}
