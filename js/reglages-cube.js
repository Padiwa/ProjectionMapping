/* Mapping vivant · Réglages du dé et de la scène 3D */
"use strict";

/* ---------------- Zone Dé : lancer, lancer seul ---------------- */
const FACE_NAMES = ["dessus", "gauche", "droite"];
let diceTimer = 0;
function diceUI() {
  if (ROLE !== "control") return;
  const on = !!sel && sel.type === "dice";
  $("diceCtl").hidden = !on;
  if (!on) return;
  const d = sel.dice = sanitizeDice(sel.dice), rolling = d.at && Date.now() - d.at < diceDur(sel);
  $("diceRes").textContent = rolling ? "Le dé roule…" : `Résultat : ${d.vals.map((v, i) => `${v} ${FACE_NAMES[i]}`).join(", ")}.`;
  $("diceAuto").value = String(d.auto);
}
function rollDice(z) {
  if (ROLE !== "control" || !z || z.type !== "dice") return;
  const d = sanitizeDice(z.dice), r = Math.random;
  z.dice = { ...d, vals: diceThrow(r), rots: [0, 1, 2].map(() => Math.floor(r() * 4)), seed: Math.floor(r() * 1e9), at: Date.now() };
  save(); diceUI();
  clearTimeout(diceTimer); diceTimer = setTimeout(() => { diceUI(); renderZoneList(); }, diceDur(z) + 50);
}
const rollAll = () => zones.filter(z => z.type === "dice" && !z.hidden).forEach(rollDice);
function diceTick() {   // lancer seul : vérifié à chaque image par la fenêtre de contrôle
  if (paused) return;
  for (const z of zones) if (z.type === "dice" && !z.hidden && z.dice.auto && Date.now() - z.dice.at > z.dice.auto * 1000 + diceDur(z)) rollDice(z);
}
if (ROLE === "control") {
  $("bRoll").onclick = () => rollDice(sel);
  $("diceAuto").onchange = e => { if (sel && sel.type === "dice") { sel.dice = { ...sanitizeDice(sel.dice), auto: +e.target.value }; save(); } };
}

/* ---------------- Zone Scène 3D : modèle, animation, placement, proportions ---------------- */
function s3dCalUI(sol) {
  if (ROLE !== "control") return;
  if (!sol) { $("s3dCal").textContent = ""; return; }
  const px = Math.round(sol.err);
  $("s3dCal").textContent = px <= 3 ? `Calage du volume : précis (écart moyen ${px} px).`
    : px <= 10 ? `Calage du volume : correct (écart moyen ${px} px).`
    : `Calage du volume : approximatif (écart moyen ${px} px). Vérifie les sommets, ou les proportions ci-dessus.`;
}
function s3dUI() {
  const on = !!sel && sel.type === "scene3d";
  $("s3dCtl").hidden = !on;
  if (!on) return;
  const s = sel.s3d = sanitizeS3d(sel.s3d), clips = (sel.anim && sel.anim.clips) || [];
  $("s3dName").textContent = sel.media ? "Modèle : " + (sel.mname || "?") : "Objet de démonstration";
  $("s3dClip").replaceChildren(...(clips.length ? clips.map((c, i) => new Option(c.name || `Animation ${i + 1}`, String(i))) : [new Option("Aucune", "0")]));
  $("s3dClip").disabled = !clips.length;
  $("s3dClip").value = String(sel.anim && sel.anim.clipOf ? sel.anim.clipOf(s.clip) : 0);
  $("s3dRot").value = s.rot; $("s3dY").value = s.y; $("s3dLight").value = s.light; $("s3dFrame").value = s.frame;
  $("s3dDx").value = s.dims[0]; $("s3dDz").value = s.dims[1]; $("s3dDy").value = s.dims[2];
  press($("s3dSpin"), s.spin);
  syncOutputs(); s3dCalUI(sel.anim && sel.anim.sol);
}
if (ROLE === "control") {
  const set = (k, v) => { if (sel && sel.type === "scene3d") { sel.s3d = { ...sanitizeS3d(sel.s3d), [k]: v }; save(); } };
  $("s3dRot").addEventListener("input", e => set("rot", +e.target.value));
  $("s3dY").addEventListener("input", e => set("y", +e.target.value));
  $("s3dLight").addEventListener("input", e => set("light", +e.target.value));
  $("s3dFrame").addEventListener("input", e => set("frame", +e.target.value));
  for (const [id, i] of [["s3dDx", 0], ["s3dDz", 1], ["s3dDy", 2]]) $(id).addEventListener("input", e => {
    if (!sel) return; const d = sanitizeS3d(sel.s3d).dims.slice(); d[i] = +e.target.value; set("dims", d);
  });
  $("s3dClip").onchange = e => set("clip", +e.target.value);
  $("s3dSpin").onclick = () => { if (sel && sel.s3d) { set("spin", !sel.s3d.spin); press($("s3dSpin"), sel.s3d.spin); } };
  $("bModelDemo").onclick = () => { if (sel) { sel.media = null; sel.mname = ""; set("clip", 0); s3dUI(); } };
  $("bModel").onclick = () => { if (sel) { pickFor = sel; $("fModel").click(); } };
  $("fModel").onchange = e => { const f = e.target.files[0], z = pickFor; e.target.value = ""; pickFor = null; useModel(z, f); };
  // Un fichier déposé sur la fenêtre de contrôle : pas de boîte « Ouvrir », le projecteur garde son plein écran.
  addEventListener("dragover", e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  addEventListener("drop", e => {
    const f = e.dataTransfer.files[0];
    if (!f) return;
    e.preventDefault();
    if (!sel) { toast("Choisis d'abord une zone, puis dépose le fichier"); return; }
    if (/\.(glb|gltf)$/i.test(f.name)) {
      if (sel.type !== "scene3d" && sel.type !== "solid") { toast("Un modèle 3D va dans une zone « Objet 3D » ou « Scène 3D »"); return; }
      useModel(sel, f);
    } else useMedia(sel, f);
  });
}
async function useModel(z, f) {   // depuis « Charger un modèle… » ou un fichier déposé
  if (!f || !z || !zones.includes(z)) return;
  if (!/\.(glb|gltf)$/i.test(f.name)) { toast("Choisis un modèle 3D au format .glb ou .gltf"); return; }
  const id = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const kept = await mediaPut({ id, name: f.name, type: /\.gltf$/i.test(f.name) ? "model/gltf+json" : "model/gltf-binary", blob: f });
  z.media = id; z.mname = f.name; z.s3d = { ...sanitizeS3d(z.s3d), clip: -1 };
  if (z.type === "solid") z.solid = { ...sanitizeSolid(z.solid), shape: "model" };
  if (z === sel) { s3dUI(); solidUI(); }
  save();
  if (!kept) toast("Modèle chargé, mais il ne sera pas mémorisé dans ce navigateur");
}

/* ---------------- Zone Objet 3D : forme, axe, aspect, inclinaison, décalage ---------------- */
// le choix d'une face : teinte unie, animations, shaders
function faceSelect() {
  const se = document.createElement("select");
  se.append(new Option("Teinte unie", ""));
  const ga = document.createElement("optgroup"); ga.label = "Animations";
  FACE_ANIMS.forEach(k => ga.append(new Option(NAMES[k], k)));
  const gs = document.createElement("optgroup"); gs.label = "Shaders";
  Object.entries(SHADERS).forEach(([k, v]) => gs.append(new Option(v.name, "sh:" + k)));
  se.append(ga, gs);
  return se;
}
function solidUI() {
  const on = !!sel && sel.type === "solid";
  $("solidCtl").hidden = !on;
  if (!on) return;
  const s = sel.solid = sanitizeSolid(sel.solid), model = s.shape === "model";
  $("solShape").value = s.shape; $("solAxis").value = s.axis; $("solLook").value = s.look;
  $("solLook").disabled = model; $("solLook").title = model ? "Un modèle garde ses propres matières." : "";
  $("solTilt").value = s.tilt; $("solPhase").value = s.phase;
  $("solModelRow").hidden = !model;
  // une ligne par face (les solides à faces planes, hors « Arêtes seules »)
  const names = faceNames(s.shape), faced = names.length > 0 && s.look !== "wire";
  $("solFaces").hidden = !faced;
  if (faced) {
    const rows = names.map((nm, i) => {
      const box = document.createElement("div"); box.className = "facerow";
      const l = document.createElement("label"); l.className = "field";
      const sp = document.createElement("span"); sp.textContent = nm;
      const c = s.faces[i] || "", se = faceSelect(); se.value = c; se.dataset.face = i;
      l.append(sp, se); box.append(l);
      if (c) {   // sous la face : ses couleurs
        const sh = c.startsWith("sh:"), fc = (s.fcol || [])[i] || "";
        const pl = document.createElement("label"); pl.className = "field field--sub";
        const ps = document.createElement("span"); ps.textContent = "Couleurs";
        const pe = document.createElement("select"); pe.dataset.fpal = i;
        pe.append(new Option("Celles de la zone", ""), new Option("Naturel", "nature"), new Option("Néon", "neon"), new Option("Blanc pur", "mono"));
        if (sh) pe.append(new Option("Personnalisées", "custom"));
        pe.value = Array.isArray(fc) ? (sh ? "custom" : "") : fc;
        pl.append(ps, pe); box.append(pl);
        if (sh) {
          const cr = document.createElement("div"); cr.className = "colrow field--sub";
          const cs = document.createElement("span"); cs.textContent = "Teintes"; cr.append(cs);
          faceCols(sel, s, i).forEach((h, k) => {
            const inp = document.createElement("input"); inp.type = "color"; inp.value = h; inp.dataset.fcol = i;
            inp.setAttribute("aria-label", `${nm} : couleur ${k + 1}`); cr.append(inp);
          });
          box.append(cr);
        }
      }
      return box;
    });
    $("solFaceList").replaceChildren(...rows);
    const all = names.map((_, i) => s.faces[i] || "");
    $("solAll").value = all.every(c => c === all[0]) ? all[0] : "*";
  }
  $("solName").textContent = sel.media ? "Modèle : " + (sel.mname || "?") : "Aucun modèle choisi";
  syncOutputs();
}
if (ROLE === "control") {
  const fill = (id, o) => $(id).replaceChildren(...Object.entries(o).map(([k, v]) => new Option(v, k)));
  fill("solShape", SOLID_SHAPES); fill("solAxis", SOLID_AXES); fill("solLook", SOLID_LOOKS);
  const set = (k, v) => { if (sel && sel.type === "solid") { sel.solid = { ...sanitizeSolid(sel.solid), [k]: v }; save(); } };
  { const all = faceSelect(); all.id = "solAll"; all.prepend(new Option("Différentes", "*")); $("solAll").replaceWith(all); }
  const setFaces = f => { if (sel && sel.type === "solid") { sel.solid = { ...sanitizeSolid(sel.solid), faces: f }; save(); solidUI(); } };
  $("solAll").onchange = e => { if (e.target.value !== "*" && sel) setFaces(faceNames(sel.solid.shape).map(() => e.target.value)); };
  const fcolsOf = () => faceNames(sel.solid.shape).map((_, k) => (sel.solid.fcol || [])[k] || "");
  $("solFaceList").onchange = e => {
    if (!sel || sel.type !== "solid") return;
    const d = e.target.dataset;
    if (d.face !== undefined) { const f = faceNames(sel.solid.shape).map((_, k) => sel.solid.faces[k] || ""); f[+d.face] = e.target.value; setFaces(f); }
    else if (d.fpal !== undefined) {   // palette d'une face ; « Personnalisées » part des teintes affichées
      const i = +d.fpal, fc = fcolsOf();
      fc[i] = e.target.value === "custom" ? faceCols(sel, sel.solid, i).slice() : e.target.value;
      sel.solid = { ...sanitizeSolid(sel.solid), fcol: fc }; save(); solidUI();
    }
  };
  // une teinte touchée : la face passe en « Personnalisées » (sans refaire la liste : le sélecteur reste ouvert)
  $("solFaceList").addEventListener("input", e => {
    const i = e.target.dataset.fcol;
    if (i === undefined || !sel || sel.type !== "solid") return;
    const box = e.target.closest(".facerow"), fc = fcolsOf();
    fc[+i] = [...box.querySelectorAll("input[type=color]")].map(x => x.value.toLowerCase());
    sel.solid = { ...sanitizeSolid(sel.solid), fcol: fc };
    box.querySelector("select[data-fpal]").value = "custom";
    save();
  });
  $("solShape").onchange = e => {
    set("shape", e.target.value); solidUI(); renderZoneList();
    if (e.target.value === "model" && sel && !sel.media) { pickFor = sel; $("fModel").click(); }
  };
  $("solAxis").onchange = e => set("axis", e.target.value);
  $("solLook").onchange = e => { set("look", e.target.value); solidUI(); };
  $("solTilt").addEventListener("input", e => set("tilt", +e.target.value));
  $("solPhase").addEventListener("input", e => set("phase", +e.target.value));
  $("bSolModel").onclick = () => { if (sel) { pickFor = sel; $("fModel").click(); } };
}
