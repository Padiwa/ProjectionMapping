/* Mapping vivant · Scène 3D dans un cube : calage du projecteur et rendu Three.js */
"use strict";

/* ---------------- Scène 3D dans un cube ----------------
   L'illusion d'un objet à l'intérieur du cube, vue depuis le projecteur (les spectateurs sont à côté).
   1. Les 7 sommets calés donnent, par la méthode DLT, la façon dont le projecteur voit le cube :
      une matrice de projection 3 × 4, sans rien mesurer.
   2. Three.js dessine depuis ce point de vue un cube creux (parois, cadre, lumière, ombres) et un objet.
   3. L'image est posée sur le cube en « vue du projecteur » : chaque face en montre sa partie.
   Three.js (MIT, r147, chargé seulement quand une scène 3D en a besoin) est dans vendor/. */
const S3D_DEF = { rot: 0, spin: true, y: 0, light: 1, frame: 0.04, clip: 0, dims: [1, 1, 1] };
const S3D_PAL = { nature: ["#8a8f9c", "#fff1d6", "#ff8c42"], neon: ["#26335c", "#29f0ff", "#ff3fd0"], mono: ["#8c8c8c", "#ffffff", "#d6d6d6"] };
// coins du cube dans l'ordre des sommets calés : arrière-haut, gauche-haut, droite-haut, avant-haut, gauche-bas, droite-bas, avant-bas
const CUBE_W = [[-1, 1, -1], [-1, 1, 1], [1, 1, -1], [1, 1, 1], [-1, -1, 1], [1, -1, -1], [1, -1, 1]];
function sanitizeS3d(o) {
  const d = o && typeof o === "object" ? o : {}, num = (v, def, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : def);
  const dims = Array.isArray(d.dims) && d.dims.length === 3 && d.dims.every(Number.isFinite) ? d.dims.map(v => clamp(v, .1, 10)) : [1, 1, 1];
  return { rot: num(d.rot, 0, 0, 360), spin: d.spin !== false, y: num(d.y, 0, -1, 1), light: num(d.light, 1, 0, 3), frame: num(d.frame, .04, 0, .3), clip: Math.round(num(d.clip, 0, -1, 999)), dims };
}
function eigSym(A0) {   // valeurs et vecteurs propres d'une matrice symétrique (méthode de Jacobi)
  const n = A0.length, A = A0.map(r => r.slice()), V = A0.map((_, i) => A0.map((_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] * A[p][q];
    if (off < 1e-24) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
    }
  }
  return { vals: A.map((r, i) => r[i]), vecs: V };
}
const det3 = M => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
// Projection du cube réel (proportions dims : largeur de la face gauche, de la face droite, hauteur) vers l'image de la zone
function solveProjector(zone, dims) {
  const m = Math.max(...dims), a = dims[0] / m, b = dims[1] / m, h = dims[2] / m;
  const Wp = CUBE_W.map(([x, y, zz]) => [x * a, y * h, zz * b]);
  const bb = zone.bb, I = zone.v.map(([u, v]) => [2 * (u * VW - bb[0]) / bb[2] - 1, 1 - 2 * (v * VH - bb[1]) / bb[3]]);
  const AtA = Array.from({ length: 12 }, () => new Array(12).fill(0));
  const add = r => { for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) AtA[i][j] += r[i] * r[j]; };
  Wp.forEach(([X, Y, Z], k) => {
    const [x, y] = I[k];
    add([X, Y, Z, 1, 0, 0, 0, 0, -x * X, -x * Y, -x * Z, -x]);
    add([0, 0, 0, 0, X, Y, Z, 1, -y * X, -y * Y, -y * Z, -y]);
  });
  const { vals, vecs } = eigSym(AtA);
  let mi = 0; vals.forEach((v, i) => { if (v < vals[mi]) mi = i; });
  const p = vecs.map(r => r[mi]);
  let P = [p.slice(0, 4), p.slice(4, 8), p.slice(8, 12)];
  const w = X => P[2][0] * X[0] + P[2][1] * X[1] + P[2][2] * X[2] + P[2][3];
  if (w(Wp[3]) < 0) P = P.map(r => r.map(x => -x));
  if (!P.flat().every(Number.isFinite) || !(Math.abs(w(Wp[3])) > 1e-12)) return null;
  // Profondeur : le long de la direction de visée (là où l'image ne bouge pas), orientée vers le fond du cube.
  // Ce calcul vaut avec ou sans perspective (projecteur lointain : presque aucune perspective).
  const cr = [P[0][1] * P[1][2] - P[0][2] * P[1][1], P[0][2] * P[1][0] - P[0][0] * P[1][2], P[0][0] * P[1][1] - P[0][1] * P[1][0]];
  const cl = Math.hypot(...cr);
  if (!(cl > 1e-12)) return null;
  let dv = cr.map(v => v / cl);
  const far = [-a, -h, -b], dot = X => dv[0] * X[0] + dv[1] * X[1] + dv[2] * X[2];
  if (dot(far) < dot(Wp[3])) dv = dv.map(v => -v);
  const corners = [...Wp, far], nums = corners.map(dot), c0 = -Math.min(...nums);
  const rs = corners.map((X, i) => (nums[i] + c0) / w(X));
  let rmin = Math.min(...rs), rmax = Math.max(...rs);
  const span = Math.max(rmax - rmin, 1e-6); rmin -= span * .35; rmax += span * .35;   // de la marge pour le cadre et l'objet
  const k = 2 / (rmax - rmin), m2 = 2 * rmin / (rmax - rmin) + 1;
  const zrow = [0, 1, 2, 3].map(i => k * (i < 3 ? dv[i] : c0) - m2 * P[2][i]);
  // position du projecteur : seulement si elle est bien déterminée (sinon il est « à l'infini »)
  const M = P.map(r => r.slice(0, 3)), dt = det3(M), scale = M.reduce((s, r) => s * Math.hypot(...r), 1);
  let C = Math.abs(dt) > 1e-6 * scale ? [0, 1, 2].map(j => det3(M.map((r, i) => r.map((v, kk) => (kk === j ? -P[i][3] : v)))) / dt) : null;
  if (C && !(C.every(Number.isFinite) && Math.hypot(...C) < 1e3)) C = null;   // trop loin : traité comme à l'infini (sinon la carte graphique perd en précision)
  let err = 0;
  Wp.forEach((X, i) => { const q = P.map(r => r[0] * X[0] + r[1] * X[1] + r[2] * X[2] + r[3]); err += Math.hypot((q[0] / q[2] - I[i][0]) * bb[2] / 2, (q[1] / q[2] - I[i][1]) * bb[3] / 2); });
  return { P, C, zrow, a, b, h, err: err / 7 / VZ };
}
let THREEP = null;   // chargement de Three.js : d'abord vendor/, sinon depuis Internet
function loadThree() {
  if (window.THREE && THREE.GLTFLoader) return Promise.resolve(THREE);
  if (THREEP) return THREEP;
  const add = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(new Error(src)); }; document.head.appendChild(s); });
  const CDN = "https://cdn.jsdelivr.net/npm/three@0.147.0/";
  THREEP = (window.THREE ? Promise.resolve() : add("vendor/three.min.js").catch(() => add(CDN + "build/three.min.js")))
    .then(() => add("vendor/GLTFLoader.js").catch(() => add(CDN + "examples/js/loaders/GLTFLoader.js")))
    .then(() => THREE);
  THREEP.catch(() => { THREEP = null; });
  return THREEP;
}
let R3 = null;   // un seul moteur Three.js pour toutes les scènes 3D
function r3() {
  if (!R3) {
    const r = new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0, 0);
    R3 = r;
  }
  return R3;
}
let gridTex = null;   // texture des parois : un quadrillage qui donne la profondeur
function wallTexture() {
  if (gridTex) return gridTex;
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#c8c8c8"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#ffffff"; g.lineWidth = 3;
  for (let i = 0; i <= 8; i++) { const p = i * 32; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  gridTex = new THREE.CanvasTexture(c); gridTex.encoding = THREE.sRGBEncoding;
  return gridTex;
}
const s3dCols = z => (z.pal === "custom" && validCols(z.cols) ? z.cols : S3D_PAL[z.pal] || S3D_PAL.nature);

class Scene3D {
  constructor(z) { this.z = z; this.zone = z; this.t = 0; this.state = "loading"; this.src = undefined; this.calKey = ""; this.sol = null; }
  update(dt) {
    this.t += dt * this.z.speed;
    if (this.mixer) this.mixer.update(dt * this.z.speed);
  }
  build() {
    const T = THREE, sc = this.scene = new T.Scene();
    this.cam = new T.Camera(); this.cam.matrixAutoUpdate = false;
    this.room = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.MeshStandardMaterial({ side: T.BackSide, map: wallTexture(), roughness: .92 }));
    this.room.receiveShadow = true; sc.add(this.room);
    this.frameMat = new T.MeshStandardMaterial({ color: 0xe6e6e6, roughness: .6 });
    this.frame = new T.Group(); sc.add(this.frame); this.frameKey = "";
    this.light = new T.PointLight(0xffffff, 1, 0, 2); this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024); this.light.shadow.bias = -.002; sc.add(this.light);
    this.amb = new T.AmbientLight(0xffffff, .22); sc.add(this.amb);
    this.pivot = new T.Group(); sc.add(this.pivot);
    this.demo = new T.Mesh(new T.TorusKnotGeometry(.32, .11, 180, 28), new T.MeshStandardMaterial({ metalness: .35, roughness: .3 }));
    this.demo.castShadow = true;
  }
  clipOf(c) {   // −1 : au chargement, une animation calme si le modèle en a une (repos, marche), sinon la première
    const n = this.clips ? this.clips.length : 0;
    if (!n) return 0;
    if (c >= 0) return Math.min(c, n - 1);
    for (const re of [/^idle$/i, /idle|repos/i, /^walk|marche/i, /fly|vol/i]) { const i = this.clips.findIndex(k => re.test(k.name || "")); if (i >= 0) return i; }
    return 0;
  }
  dispose() {
    if (!this.scene) return;
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== this.frameMat) o.material.dispose(); });
    this.frameMat.dispose(); this.scene = null;
  }
  setModel(gltf) {
    const T = THREE;
    this.pivot.clear(); this.mixer = null; this.clips = gltf ? gltf.animations : [];
    const obj = gltf ? gltf.scene : this.demo;
    obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const box = new T.Box3().setFromObject(obj), size = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
    this.inner = new T.Group(); this.inner.add(obj);
    obj.position.set(-c.x, gltf ? -box.min.y : -c.y, -c.z);   // posé sur le sol (modèle) ou centré (démonstration)
    this.baseScale = 1 / Math.max(size.x, size.y, size.z, 1e-6);
    this.pivot.add(this.inner); this.isDemo = !gltf;
    if (this.clips.length) { this.mixer = new T.AnimationMixer(obj); this.clipIdx = -1; }
    this.state = "ready";
    if (this.zone === sel && ROLE === "control") s3dUI();
  }
  load() {
    const id = this.z.media; this.src = id;
    if (!id) { this.setModel(null); return; }
    this.state = "loading"; this.asked = 0;
    const go = rec => rec.blob.arrayBuffer().then(buf => new Promise((res, rej) => new THREE.GLTFLoader().parse(buf, "", res, rej)))
      .then(g => { if (this.src === id) this.setModel(g); }, () => { if (this.src === id) this.state = "bad"; });
    if (MEDIA.has(id)) go(MEDIA.get(id));
    else if (ROLE === "control") mediaGet(id).then(r => { if (this.src !== id) return; if (r) go(r); else this.state = "missing"; });
  }
  placeholder(g, w, h, msg) {
    if (document.body.classList.contains("show")) return;
    g.fillStyle = "rgba(255,255,255,.75)"; g.font = `${clamp(Math.min(w, h) * .06, 12, 24)}px system-ui`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(msg, w / 2, h / 2, w - 20);
  }
  draw(g, w, h) {
    if (!window.THREE || !THREE.GLTFLoader) {
      if (!this.loadingLib) { this.loadingLib = true; loadThree().catch(() => { this.state = "nolib"; }); }
      this.placeholder(g, w, h, this.state === "nolib" ? "Three.js introuvable (dossier vendor/)" : "Chargement de la 3D…");
      return;
    }
    if (!this.scene) this.build();
    const z = this.z, zone = this.zone, s = z.s3d || S3D_DEF;
    if (z.media !== this.src) this.load();
    if (this.state === "loading" && ROLE === "output" && this.src) {   // la sortie demande le modèle au contrôle
      if (MEDIA.has(this.src)) this.load();
      else if (Date.now() - this.asked > 3000) { this.asked = Date.now(); send({ type: "needMedia", id: this.src }); }
    }
    if (this.state !== "ready") { this.placeholder(g, w, h, this.state === "bad" ? "Modèle 3D illisible (.glb, ou .gltf avec tout dedans)" : this.state === "missing" ? `Modèle introuvable ici : ${z.mname || "?"}` : "Chargement du modèle…"); return; }
    if (!zone.v || !zone.bb) return;
    // calage : recalculé seulement quand les sommets, le cadrage ou les proportions changent
    const key = JSON.stringify([zone.v, zone.bb, s.dims, VW, VH]);
    if (key !== this.calKey) { this.calKey = key; this.sol = solveProjector(zone, s.dims); this.applyCamera(); if (zone === sel && ROLE === "control") s3dCalUI(this.sol); }
    if (!this.sol) { this.placeholder(g, w, h, "Calage du cube impossible : vérifie les sommets"); return; }
    const { a, b, h: hh } = this.sol, cols = s3dCols(z), T = THREE;
    this.room.scale.set(a, hh, b);
    this.room.material.color.set(cols[0]);
    this.light.color.set(cols[1]); this.light.intensity = 1.6 * s.light; this.amb.intensity = .22 * Math.min(1, s.light + .2);
    this.light.position.set(a * .45 * Math.cos(this.t * .4), hh * .75, b * .45 * Math.sin(this.t * .4));
    this.light.distance = 0;
    // cadre : les arêtes du cube, pour l'effet de boîte vitrée
    const fk = [a, b, hh, s.frame].join();
    if (fk !== this.frameKey) {
      this.frameKey = fk; this.frame.clear();
      const t = s.frame * Math.min(a, b, hh);
      if (t > 0) {
        const bar = (sx, sy, sz, x, y, zz) => { const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), this.frameMat); m.position.set(x, y, zz); m.castShadow = m.receiveShadow = true; this.frame.add(m); };
        for (const y of [-hh, hh]) for (const zz of [-b, b]) bar(2 * a, t, t, 0, y, zz);
        for (const y of [-hh, hh]) for (const x of [-a, a]) bar(t, t, 2 * b, x, y, 0);
        for (const x of [-a, a]) for (const zz of [-b, b]) bar(t, 2 * hh, t, x, 0, zz);
      }
    }
    // l'objet : taille (« Taille »), hauteur, rotation, rotation continue, animation choisie
    const fit = 1.3 * Math.min(a, b, hh) * this.baseScale * z.size;
    this.inner.scale.setScalar(fit);
    // « Hauteur » : la démonstration flotte autour du centre ; un modèle va de posé au sol (−1) à mi-hauteur (+1)
    this.pivot.position.y = this.isDemo ? s.y * hh * .6 : -hh + (s.y + 1) / 2 * hh;
    this.pivot.rotation.y = s.rot * Math.PI / 180 + (s.spin ? this.t * .5 : 0);
    if (this.isDemo) { this.demo.material.color.set(cols[2]); this.demo.rotation.x = this.t * .6; }
    const ci = this.clipOf(s.clip);
    if (this.mixer && this.clips.length && this.clipIdx !== ci) {
      this.mixer.stopAllAction(); this.clipIdx = ci;
      this.mixer.clipAction(this.clips[ci]).play();
    }
    const r = r3(), q = Math.min(DPR, 1.5), RW = Math.max(1, Math.round(w * q)), RH = Math.max(1, Math.round(h * q));
    const cv = r.domElement;
    if (cv.width !== RW || cv.height !== RH) r.setSize(RW, RH, false);
    r.render(this.scene, this.cam);
    g.drawImage(cv, 0, 0, w, h);
  }
  applyCamera() {
    if (!this.sol) return;
    const T = THREE, { P, C, zrow } = this.sol;
    // monde → clip : x, y et w de la projection calculée, profondeur le long de la visée
    const M = new T.Matrix4().set(...P[0], ...P[1], ...zrow, ...P[2]);
    const Tc = C ? new T.Matrix4().makeTranslation(C[0], C[1], C[2]) : new T.Matrix4();
    this.cam.projectionMatrix.copy(M).multiply(Tc);
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    this.cam.matrix.copy(Tc); this.cam.matrixWorld.copy(Tc); this.cam.matrixWorldInverse.copy(Tc).invert();
  }
}

const ANIMS = { birds: Birds, fish: Fish, flowers: Flowers, butterflies: Butterflies, jelly: Jelly, fireflies: Fireflies, petals: Petals, tree: Tree, solar: Solar, media: Media, cubeEdges: CubeEdges, cubeLight: CubeLight, cubeSeq: CubeSeq, cubeWire: CubeWire, cubeFlip: CubeFlip, dice: Dice, shader: Shader, scene3d: Scene3D };
const NAMES = { birds: "Oiseaux", fish: "Poissons", flowers: "Fleurs", butterflies: "Papillons", jelly: "Méduses", fireflies: "Lucioles", petals: "Pétales", tree: "Sapin", solar: "Système solaire", media: "Média", cubeEdges: "Arêtes lumineuses", cubeLight: "Lumière tournante", cubeSeq: "Faces en séquence", cubeWire: "Fil de fer", cubeFlip: "Faces qui pivotent", dice: "Dé", shader: "Shader", scene3d: "Scène 3D" };
