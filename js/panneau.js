/* Mapping vivant · Glisser les poignées, panneau des propriétés, réglages des shaders */
"use strict";

/* ---------------- Glisser ---------------- */
// i : un coin (0–3, sommets du cube ou du polygone), nCorners(z) = déplacer la zone, {i, j} = point de la grille
let drag = null;
function startDrag(e, z, i) {
  e.preventDefault(); e.stopPropagation();
  select(z); showTab("zones");
  if (typeof i === "object") selPt = i; else selCorner = typeof i === "number" && i < nCorners(z) ? i : -1;
  layoutAll();
  drag = { z, i, x: e.clientX, y: e.clientY, q0: z.q.map(p => p.slice()), w0: cloneWarp(z.warp), v0: z.v ? z.v.map(p => p.slice()) : null,
    grp: linkedTo(z).map(o => [o, o.q.map(p => p.slice())]) };
  if (i === "rot") {   // rotation autour de la poignée ✥ ; une face liée emporte tout le cube
    const mvH = z.handles[z.handles.length - 1], c = [parseFloat(mvH.style.left), parseFloat(mvH.style.top)];
    drag.c = c; drag.a0 = Math.atan2(e.clientY - VY - c[1], e.clientX - VX - c[0]);
    drag.base = [z, ...linkedTo(z)].map(o => [o, ptsOf(o).map(p => p.slice()), cloneWarp(o.warp)]);
  }
  e.target.setPointerCapture(e.pointerId);
}
addEventListener("pointermove", e => {
  if (!drag) return;
  const dx = (e.clientX - drag.x) / VW, dy = (e.clientY - drag.y) / VH;
  const z = drag.z;
  if (drag.i === "rot") {
    let a = Math.atan2(e.clientY - VY - drag.c[1], e.clientX - VX - drag.c[0]) - drag.a0;
    if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12);
    const co = Math.cos(a), si = Math.sin(a), [cx, cy] = drag.c;
    const turn = ([x, y]) => [(cx + (x * VW - cx) * co - (y * VH - cy) * si) / VW, (cy + (x * VW - cx) * si + (y * VH - cy) * co) / VH];
    const turnV = ([dx, dy]) => [(dx * VW * co - dy * VH * si) / VW, (dx * VW * si + dy * VH * co) / VH];   // décalages de la grille
    for (const [o, P, W] of drag.base) {
      const R = P.map(turn);
      if (o.kind === "flat") o.q = R; else o.v = R;
      o.warp = { nx: W.nx, ny: W.ny, d: W.d.map(r => r.map(turnV)) };
      if (o !== z) layout(o);
    }
    drag.deg = Math.round(a * 180 / Math.PI);
    z.rot.textContent = (drag.deg > 0 ? "+" : "") + drag.deg + "°";
  }
  else if (typeof drag.i === "object") { const { i, j } = drag.i, o = drag.w0.d[j][i]; z.warp.d[j][i] = [o[0] + dx, o[1] + dy]; }
  else if (z.kind !== "flat") { const all = drag.i === nCorners(z); z.v = drag.v0.map((p, k) => all || k === drag.i ? [p[0] + dx, p[1] + dy] : p.slice()); }
  else if (drag.i < 4) { z.q[drag.i] = [drag.q0[drag.i][0] + dx, drag.q0[drag.i][1] + dy]; linkSync(z, drag.i); }
  else {   // ✥ : une face liée emporte tout le cube
    z.q = drag.q0.map(p => [p[0] + dx, p[1] + dy]);
    for (const [o, q0] of drag.grp) { o.q = q0.map(p => [p[0] + dx, p[1] + dy]); layout(o); }
  }
  layout(z);
});
const endDrag = () => { if (drag) { if (drag.i === "rot") drag.z.rot.textContent = "⟳"; drag = null; save(); } };
addEventListener("pointerup", endDrag);
addEventListener("pointercancel", endDrag);

/* ---------------- Panneau ---------------- */
const $ = id => document.getElementById(id);
const press = (el, on) => { el.classList.toggle("on", !!on); el.setAttribute("aria-pressed", String(!!on)); };
const ctl = { type: $("cType"), pal: $("cPal"), dens: $("cDens"), speed: $("cSpeed"), size: $("cSize"), feather: $("cFeather"), fit: $("cFit"), mfit: $("cMfit") };
function select(z) {
  sel = z; selCorner = -1; selPt = null;
  $("zoneCtl").hidden = !z; $("propsEmpty").hidden = !!z;
  if (z) {
    for (const k in ctl) ctl[k].value = z[k];
    if (z.kind === "cube") ctl.fit.value = z.cmap === "net" ? "warp" : "cut";
    $("cWarp").value = z.warp.nx; $("zName").value = z.name;
    press($("zHide"), z.hidden); $("zHide").textContent = z.hidden ? "Masquée dans cette scène" : "Masquer dans cette scène";
  }
  mediaUI(); shapeUI(); shaderUI(); s3dUI(); solidUI(); diceUI(); colorsUI(); if (z) scaleUI(); syncOutputs(); renderZoneList();
  layoutAll();
}
document.querySelectorAll("[data-add]").forEach(b => b.onclick = () => {
  $("addMenu").hidePopover?.();
  const n = zones.length, ox = (n % 4) * .05, oy = (n % 3) * .05;
  const cube3d = b.dataset.add === "cube3d", dice = b.dataset.add === "dice";
  const z = b.dataset.add === "triangle" ? makeZone({ kind: "poly", type: "birds", v: [[.46 + ox, .22 + oy], [.64 + ox, .62 + oy], [.28 + ox, .62 + oy]], q: [[0, 0], [1, 0], [1, 1], [0, 1]] })
    : makeZone(b.dataset.add === "cube" || cube3d || dice
    ? { kind: "cube", type: cube3d ? "scene3d" : dice ? "dice" : "cubeEdges", cmap: "screen", v: CUBE_V.map(([x, y]) => [x + ox, y + oy]), q: [[0, 0], [1, 0], [1, 1], [0, 1]] }
    : { type: b.dataset.add, q: [[.3 + ox, .25 + oy], [.62 + ox, .25 + oy], [.62 + ox, .62 + oy], [.3 + ox, .62 + oy]] });
  select(z); showTab("zones"); save();
  if (z.type === "media") pickMedia();
});
ctl.type.onchange = () => {
  if (!sel) return;
  if (ctl.type.value === "shader") ensureShader(sel);
  if (sel.pal === "custom" && !supportsCustom(ctl.type.value)) { sel.pal = "nature"; ctl.pal.value = "nature"; }
  setType(sel, ctl.type.value); layout(sel); mediaUI(); shapeUI(); shaderUI(); s3dUI(); solidUI(); diceUI(); colorsUI(); save();
};
/* --- zone Média --- */
let pickFor = null;
function pickMedia() { if (sel) { pickFor = sel; $("fMedia").click(); } }
function mediaUI() {
  const m = !!sel && sel.type === "media";
  $("mediaCtl").style.display = m ? "" : "none";
  ctl.pal.closest("label").style.display = m ? "none" : "";
  ctl.dens.closest("label").style.display = sel && typeOf(sel.type).noDens ? "none" : "";
  if (!m) return;
  $("mName").textContent = sel.media === "camera" ? "Source : caméra" : sel.media ? "Fichier : " + (sel.mname || "?") : "Aucun média choisi";
  press($("bCam"), sel.media === "camera");
  $("bSound").textContent = sel.sound ? "Son activé" : "Son coupé";
  press($("bSound"), sel.sound);
}
$("bPick").onclick = pickMedia;
$("bCam").onclick = () => { if (sel) { sel.media = "camera"; sel.mname = ""; mediaUI(); save(); } };
$("bSound").onclick = () => { if (sel) { sel.sound = !sel.sound; mediaUI(); save(); } };
ctl.mfit.onchange = () => { if (sel) { sel.mfit = ctl.mfit.value; save(); } };
$("fMedia").onchange = e => { const f = e.target.files[0], z = pickFor; e.target.value = ""; pickFor = null; useMedia(z, f); };
async function useMedia(z, f) {   // depuis « Choisir un fichier… » ou un fichier déposé sur la fenêtre
  if (!f || !z || !zones.includes(z)) return;
  if (!/^(video|image)\//.test(f.type)) { toast("Choisis une vidéo ou une image"); return; }
  const id = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const kept = await mediaPut({ id, name: f.name, type: f.type, blob: f });
  if (z.type !== "media") setType(z, "media");
  z.media = id; z.mname = f.name;
  if (z === sel) { ctl.type.value = "media"; mediaUI(); }
  layout(z); save();
  if (!kept) toast("Média chargé, mais il ne sera pas mémorisé dans ce navigateur");   // succès visible : pas de message
}
// Palette et taille : on modifie les éléments existants au lieu de relancer l'animation
ctl.pal.onchange = () => { if (sel) { sel.pal = ctl.pal.value; sel.anim.recolor?.(); colorsUI(); save(); } };
function effCols(z) {   // les trois couleurs réellement utilisées
  if (z.pal === "custom" && validCols(z.cols)) return z.cols;
  const P = typeOf(z.type).pal || CUBE_PAL;
  return (P[z.pal] || P.nature).slice(0, 3);
}
function colorsUI() {
  const ok = !!sel && supportsCustom(sel.type);
  $("colRow").hidden = !ok;
  ctl.pal.querySelector('[value="custom"]').hidden = !ok;
  if (ok) effCols(sel).forEach((h, i) => { $("col" + i).value = h; });
}
$("colRow").addEventListener("input", e => {   // toucher une teinte passe la palette en « Personnalisées »
  if (!sel || e.target.type !== "color") return;
  sel.cols = [0, 1, 2].map(i => $("col" + i).value.toLowerCase());
  sel.pal = "custom"; ctl.pal.value = "custom";
  save();
});
for (const k of ["dens", "speed", "size", "feather"]) ctl[k].oninput = () => {
  if (!sel) return;
  const v = +ctl[k].value;
  if (k === "size" && sel.size > 0) sel.anim.rescale?.(v / sel.size);
  sel[k] = v;
  save();
};
$("bDel").onclick = () => { if (sel) { removeZone(sel); save(); } };
$("bDup").onclick = () => {
  if (!sel) return;
  const z = makeZone({ ...zoneData(sel), link: null, q: sel.q.map(([x, y]) => [x + .04, y + .04]), ...(sel.v ? { v: sel.v.map(([x, y]) => [x + .04, y + .04]) } : {}) });
  select(z); save();
};
$("bSplit").onclick = () => { if (sel && sel.kind === "cube") splitCube(sel); };
$("bCopyFaces").onclick = () => {
  if (!sel || !sel.link) return;
  const L = lookOf(sel);
  for (const o of linkedTo(sel)) applyLook(o, { ...JSON.parse(JSON.stringify(L)), hidden: o.hidden }, 0);
  layoutAll(); save();
};
/* --- polygone : autant de sommets que l'on veut --- */
// Une zone à 4 coins devient un polygone au premier sommet ajouté (son image est alors découpée, sans perspective).
function toPoly(z) {
  const at = zones.indexOf(z), n = makeZone({ ...zoneData(z), kind: "poly", v: z.q.map(p => p.slice()), warp: null, link: null });
  removeZone(z);
  zones = zones.filter(o => o !== n); zones.splice(at, 0, n);
  return n;
}
function addVertex() {
  if (!sel || sel.link || sel.kind === "cube") return;
  const z = sel.kind === "poly" ? sel : toPoly(sel), V = z.v, N = V.length;
  if (N >= POLY_MAX) { toast(`${POLY_MAX} sommets au plus`); return; }
  // après le sommet choisi, sinon au milieu du plus long côté
  const len = k => Math.hypot((V[(k + 1) % N][0] - V[k][0]) * VW, (V[(k + 1) % N][1] - V[k][1]) * VH);
  const i = selCorner >= 0 && selCorner < N && z === sel ? selCorner : V.reduce((b, _, k) => len(k) > len(b) ? k : b, 0);
  const a = V[i], b = V[(i + 1) % N];
  V.splice(i + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  buildHandles(z);
  if (z !== sel) select(z);
  selCorner = i + 1; layoutAll(); shapeUI(); renderZoneList(); save();
}
function removeVertex() {
  if (!sel || sel.kind !== "poly" || sel.v.length <= 3) return;
  sel.v.splice(selCorner >= 0 && selCorner < sel.v.length ? selCorner : sel.v.length - 1, 1);
  buildHandles(sel); selCorner = -1; layoutAll(); shapeUI(); renderZoneList(); save();
}
$("bVAdd").onclick = addVertex;
$("bVDel").onclick = removeVertex;
$("bRot").onclick = () => {
  if (!sel || sel.kind !== "flat") return;
  sel.q = [sel.q[3], sel.q[0], sel.q[1], sel.q[2]];
  // la grille tourne avec : nouveau point (i', j') = ancien point (j', ny-1-i')
  const W = sel.warp, R = flatWarp(W.ny, W.nx);
  for (let j = 0; j < R.ny; j++) for (let i = 0; i < R.nx; i++) R.d[j][i] = W.d[W.ny - 1 - i][j].slice();
  sel.warp = R; buildPtHandles(sel); selPt = null;
  setType(sel, sel.type); layout(sel); save();
};
$("cWarp").onchange = () => { if (sel) { const n = +$("cWarp").value; selPt = null; setWarp(sel, n, n); save(); } };
ctl.fit.onchange = () => {
  if (!sel) return;
  if (sel.kind === "cube") sel.cmap = ctl.fit.value === "warp" ? "net" : "screen"; else sel.fit = ctl.fit.value;
  layout(sel); save();
};
if (!GL) ctl.fit.closest("label").style.display = "none";   // sans WebGL, seule l'image déformée existe
$("bFlat").onclick = () => { if (sel) { sel.warp = flatWarp(sel.warp.nx, sel.warp.ny); layout(sel); save(); } };
$("bGrid").onclick = () => { grid = !grid; press($("bGrid"), grid); layoutAll(); };
$("bPause").onclick = () => { paused = !paused; $("bPause").textContent = paused ? "Reprendre" : "Pause"; press($("bPause"), paused); };
$("bFull").onclick = () => toggleFull();
$("bShow").onclick = () => toggleShow();
/* Calage plein écran : les panneaux disparaissent, la scène occupe toute la fenêtre (pour caler sur le mur) */
function setCal(on) {
  document.body.classList.toggle("cal", on); $("bCalExit").hidden = !on; relayout();
  if (on) toast("Calage plein écran : touche C pour revenir aux panneaux");
}
$("bCal").onclick = () => setCal(true);
$("bCalExit").onclick = () => setCal(false);
/* Panneau Source : le contenu de la zone choisie, à plat */
let srcOn = (() => { try { const v = localStorage.getItem("mapping-vivant-src"); return v === null ? window.innerWidth >= 1500 : v === "1"; } catch (e) { return window.innerWidth >= 1500; } })();
// au démarrage, pas de recalcul ici : l'observateur de taille du panneau Sortie s'en charge une fois tout prêt
function srcUI(init) { $("panel").classList.toggle("no-src", !srcOn); press($("bSrc"), srcOn); if (!init) relayout(); }
$("bSrc").onclick = () => { srcOn = !srcOn; try { localStorage.setItem("mapping-vivant-src", srcOn ? "1" : "0"); } catch (e) {} srcUI(); };
function drawSource() {
  const cv = $("srcView");
  if (!srcOn || !cv.getClientRects().length) return;
  const r = cv.getBoundingClientRect(), W = Math.round(r.width * DPR), H = Math.round(r.height * DPR);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext("2d");
  g.clearRect(0, 0, W, H);
  if (!sel || !sel.cv.width) return;
  const s = Math.min(W / sel.cv.width, H / sel.cv.height), dw = sel.cv.width * s, dh = sel.cv.height * s;
  g.drawImage(sel.cv, (W - dw) / 2, (H - dh) / 2, dw, dh);
}
$("bHelp").onclick = () => $("helpDlg").showModal();
$("lutinRow").onclick = () => showTab("lutin");
let resetArm = 0;
$("bReset").onclick = () => {
  if (Date.now() - resetArm > 2500) { resetArm = Date.now(); $("bReset").textContent = "Confirmer la réinitialisation"; setTimeout(() => $("bReset").textContent = "Réinitialiser", 2500); return; }
  resetArm = 0;
  [...zones].forEach(removeZone); resetScenes(); defaults(); save(); saveScenes(); select(zones[0] || null);
  // perchoirs + réglages du lutin
  if (drawMode) $("bDraw").click();
  [...perches].forEach(removePerch);
  for (const k of Object.keys(elfCfg)) delete elfCfg[k];
  Object.assign(elfCfg, ELF_DEFAULTS); saveElf(); elfUI();
  elf.zone = null; sparks.length = 0;
  $("bReset").textContent = "Réinitialiser";
};

/* ---------------- Zone Shader : choix, réglages, éditeur ---------------- */
function shaderStatus(err) {
  if (ROLE !== "control") return;
  $("shStatus").textContent = err ? "Le code ne compile pas : ouvre-le pour voir l’erreur." : "";
  $("shStatus").classList.toggle("is-err", !!err);
}
function shaderUI() {
  const on = !!sel && sel.type === "shader";
  $("shaderCtl").hidden = !on;
  if (!on) return;
  const sh = ensureShader(sel), custom = !SHADERS[sh.id];
  $("shCustomOpt").hidden = !custom;
  $("shPreset").value = custom ? "custom" : sh.id;
  $("bShReset").hidden = !custom;
  $("shZoom").value = sh.zoom; $("shSpin").value = sh.spin; $("shTwist").value = sh.twist; press($("shMirror"), sh.mirror);
  const box = $("shParams");
  box.replaceChildren(...shaderParams(sh.src).map(p => {
    const lab = document.createElement("label"), span = document.createElement("span"), inp = document.createElement("input");
    span.textContent = p.label; inp.id = "shp-" + p.name; inp.dataset.param = p.name;
    const v = sh.params ? sh.params[p.name] : undefined;
    if (p.type === "float") {
      lab.className = "field field--range";
      inp.type = "range"; inp.min = p.min; inp.max = p.max; inp.step = "any";
      inp.value = Number.isFinite(v) ? v : p.def;
      const out = document.createElement("output"); out.dataset.out = inp.id; out.dataset.fmt = "n";
      lab.append(span, inp, out);
    } else {
      lab.className = "field";
      inp.type = "color"; inp.value = /^#[0-9a-f]{6}$/i.test(v || "") ? v : p.def;
      lab.append(span, inp);
    }
    return lab;
  }));
  syncOutputs();
  shaderStatus(sel.anim && sel.anim.b ? sel.anim.b.err : "");
}
if (ROLE === "control") {
  const groups = {};
  for (const [id, sh] of Object.entries(SHADERS)) (groups[sh.cat] = groups[sh.cat] || []).push(new Option(sh.name, id));
  $("shPreset").replaceChildren(...SH_CATS.filter(c => groups[c]).map(c => { const og = document.createElement("optgroup"); og.label = c; og.append(...groups[c]); return og; }),
    Object.assign(new Option("Personnalisé", "custom"), { id: "shCustomOpt", hidden: true }));
  $("shPreset").onchange = () => {
    if (!sel || !SHADERS[$("shPreset").value]) return;
    sel.shader = keepMove(sel.shader, shaderOf($("shPreset").value)); shaderUI(); save();
  };
  $("shParams").addEventListener("input", e => {
    const p = e.target.dataset.param;
    if (!sel || !p) return;
    ensureShader(sel).params[p] = e.target.type === "color" ? e.target.value : +e.target.value;
    save();
  });
  for (const [id, k] of [["shZoom", "zoom"], ["shSpin", "spin"], ["shTwist", "twist"]]) $(id).addEventListener("input", e => {
    if (!sel || sel.type !== "shader") return;
    let v = +e.target.value; if (Math.abs(v) < .06) v = 0;   // un cran autour de 0 pour s'arrêter net
    ensureShader(sel)[k] = v; save();
  });
  $("shMirror").onclick = () => { if (sel && sel.type === "shader") { const sh = ensureShader(sel); sh.mirror = !sh.mirror; press($("shMirror"), sh.mirror); save(); } };
  $("bShReset").onclick = () => { if (sel) { sel.shader = keepMove(sel.shader, shaderOf(SHADERS[sel.shader.base] ? sel.shader.base : SH_DEFAULT)); shaderUI(); save(); } };
  // éditeur de code
  const dlg = $("shDlg"), code = $("shCode");
  $("bShEdit").onclick = () => {
    if (!sel) return;
    code.value = ensureShader(sel).src;
    $("shErr").textContent = sel.anim && sel.anim.b ? sel.anim.b.err || "" : "";
    dlg.showModal(); code.focus();
  };
  const apply = () => {
    if (!sel) return;
    const src = code.value, b = shaderBuild(src);
    if (b.err) { $("shErr").textContent = b.err; return; }
    SHR.gl.deleteProgram(b.prog);
    const old = ensureShader(sel), keep = {};
    for (const p of b.params) if (old.params && p.name in old.params) keep[p.name] = old.params[p.name];
    sel.shader = keepMove(old, { id: src === (SHADERS[old.base] || {}).src ? old.base : "custom", base: old.base || SH_DEFAULT, src, params: keep });
    $("shErr").textContent = "";
    shaderUI(); save();
  };
  $("bShApply").onclick = apply;
  code.addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); apply(); }
    else if (e.key === "Tab" && !e.shiftKey) {   // Tab insère deux espaces ; Maj+Tab quitte le champ
      e.preventDefault();
      const a = code.selectionStart; code.setRangeText("  ", a, code.selectionEnd, "end");
    }
  });
}
