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
const SOLID_DEF = { shape: "cube", axis: "y", look: "edges", phase: 0, tilt: 20 };
function sanitizeSolid(o) {
  const d = o && typeof o === "object" ? o : {};
  return { shape: SOLID_SHAPES[d.shape] ? d.shape : "cube", axis: SOLID_AXES[d.axis] ? d.axis : "y", look: SOLID_LOOKS[d.look] ? d.look : "edges",
    phase: num(d.phase, 0, 0, 360), tilt: num(d.tilt, 20, -60, 60) };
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
  update(dt) { if (this.mixer) this.mixer.update(dt * this.z.speed); }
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
  setShape(shape, look) {
    const T = THREE;
    this.clear();
    const geo = this.geometry(shape), grp = new T.Group();
    if (look !== "wire") grp.add(new T.Mesh(geo, this.faceMat));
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
    if (look === "wire") geo.dispose();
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
    if (!this.obj) return;
    this.spin.remove(this.obj);
    this.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== this.faceMat && o.material !== this.edgeMat) [].concat(o.material).forEach(m => m.dispose()); });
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
    const key = s.shape === "model" ? "model|" + z.media : s.shape + "|" + s.look;
    if (key !== this.key) { this.key = key; if (s.shape === "model") this.load(); else { this.src = undefined; this.setShape(s.shape, s.look); } }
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
