/* Mapping vivant · Liste des zones, onglets des propriétés, menus Fichier et Ajouter, export et import */
"use strict";

/* ---------------- Liste des zones ----------------
   Ordre d'empilement : la dernière zone du tableau est dessinée par-dessus, donc affichée en haut. */
const linkedTo = z => z.link ? zones.filter(o => o !== z && o.link && o.link.g === z.link.g) : [];
function linkSync(z, ci) {   // le coin ci de z a bougé : le même sommet bouge sur les faces liées
  if (!z.link) return;
  const vi = CUBE_FACES[z.link.f].idx[ci];
  for (const o of linkedTo(z)) {
    const j = CUBE_FACES[o.link.f].idx.indexOf(vi);
    if (j >= 0) { o.q[j] = z.q[ci].slice(); layout(o); }
  }
}
function splitCube(c) {
  const g = "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), base = c.name || "Cube";
  const conv = l => {   // un effet de volume n'a pas de sens sur une face seule : il devient un kaléidoscope
    const L = JSON.parse(JSON.stringify(l));
    if (typeOf(L.type).cube) { L.type = "shader"; L.shader = shaderOf("kaleido"); }
    return L;
  };
  const look = conv(lookOf(c)), at = zones.indexOf(c);
  const made = CUBE_FACES.map((f, fi) => makeZone({
    ...look, name: `${base}, ${["dessus", "gauche", "droite"][fi]}`, q: f.idx.map(k => c.v[k].slice()), feather: 0,
    link: { g, f: fi }, looks: Object.fromEntries(Object.entries(c.looks).map(([k, l]) => [k, conv(l)]))
  }));
  removeZone(c);
  zones = zones.filter(z => !made.includes(z)); zones.splice(Math.min(at, zones.length), 0, ...made);
  select(made[0]); save();
  toast("Le cube est séparé en trois faces liées");
}
function shapeUI() {   // un cube n'a ni grille, ni mode d'image, ni bords doux : ses sommets suffisent
  const cube = !!sel && sel.kind === "cube";
  for (const id of ["cWarp", "cFeather"]) $(id).closest("label").hidden = cube;
  // pour un cube, « Image » choisit entre le patron et la vue du projecteur
  const fo = $("cFit").options, fx = cube && typeOf(sel.type).cube;
  if (cube && typeOf(sel.type).projector) $("cFit").value = "cut";
  fo[0].text = cube ? "Patron, suit chaque face" : "Déformée"; fo[1].text = cube ? "Vue du projecteur" : "Découpée";
  $("cFit").disabled = fx;
  $("cFit").title = fx ? "Les effets de volume sont toujours dessinés face par face." : cube
    ? "Vue du projecteur : l’animation passe d’une face à l’autre par toutes les arêtes. Patron : elle suit la perspective de chaque face ; à choisir pour une vidéo préparée en patron."
    : "Déformée : l’image épouse la forme (objet courbe, projecteur de biais). Découpée : l’image garde ses proportions, la forme la découpe.";
  const poly = !!sel && sel.kind === "poly";
  $("bFlat").parentElement.hidden = cube || poly;
  $("cWarp").closest("label").hidden = cube || poly; $("cFit").closest("label").hidden = poly;   // polygone : ni grille, ni mode d'image
  // sommets : un polygone en gagne ou en perd ; une zone à 4 coins devient polygone au premier ajouté
  const canPoly = poly || (!!sel && sel.kind === "flat" && !sel.link && sel.warp.nx === 2 && sel.warp.ny === 2);
  $("polyRow").hidden = !canPoly;
  if (canPoly) {
    const n = poly ? sel.v.length : 4;
    $("polyNote").textContent = poly
      ? `${n === 3 ? "Triangle" : "Polygone"} : ${n} sommets. Un nouveau sommet se place après le sommet choisi, sinon au milieu du plus long côté.`
      : "Ajouter un sommet en fait un polygone : la forme découpe alors l’image, sans perspective.";
    $("bVDel").hidden = !poly; $("bVDel").disabled = !poly || n <= 3;
    $("bVAdd").disabled = poly && n >= POLY_MAX;
  }
  $("cubeNote").hidden = !cube;
  $("splitRow").hidden = !cube;
  $("faceRow").hidden = !(sel && sel.link);
  $("cubeOpts").hidden = !cube; $("cubeOpts").disabled = !cube;
}
function zoneLabel(z) {
  if (z.name) return z.name;
  if (z.kind === "cube") { const cubes = zones.filter(o => o.kind === "cube" && !o.name); return cubes.length > 1 ? `Cube ${cubes.indexOf(z) + 1}` : "Cube"; }
  const same = zones.filter(o => o.type === z.type && !o.name);
  return same.length > 1 ? `${NAMES[z.type]} ${same.indexOf(z) + 1}` : NAMES[z.type];
}
function zoneMeta(z) {
  const parts = [];
  const meta = typeOf(z.type).meta;
  if (meta) parts.push(meta(z));
  else if (z.name || z.kind === "cube") parts.push(NAMES[z.type].toLowerCase());
  if (z.kind === "cube") parts.unshift("cube");
  else if (z.kind === "poly") parts.push(z.v.length === 3 ? "triangle" : `${z.v.length} sommets`);
  else parts.push(z.warp.nx > 2 ? `grille ${z.warp.nx} × ${z.warp.ny}` : "4 coins");
  if (z.fit === "cut" && z.kind === "flat") parts.push("découpée");
  if (z.hidden) parts.unshift("masquée dans cette scène");
  const s = parts.join(", ");
  return s[0].toUpperCase() + s.slice(1);
}
function zoneMap(z) {   // où se trouve la zone sur le mur, à l'échelle de la scène
  const h = Math.round(40 * VH / VW), svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("viewBox", `0 0 40 ${h}`); svg.setAttribute("class", "zrow__map"); svg.setAttribute("aria-hidden", "true");
  const frame = document.createElementNS(SVGNS, "rect");
  frame.setAttribute("x", "0.5"); frame.setAttribute("y", "0.5"); frame.setAttribute("width", "39"); frame.setAttribute("height", String(h - 1));
  const quad = document.createElementNS(SVGNS, "polygon");
  const pts = z.kind === "cube" ? [0, 2, 5, 6, 4, 1].map(k => z.v[k]) : ptsOf(z);
  quad.setAttribute("points", pts.map(([x, y]) => `${(clamp(x, 0, 1) * 40).toFixed(1)},${(clamp(y, 0, 1) * h).toFixed(1)}`).join(" "));
  svg.append(frame, quad);
  return svg;
}
function iconBtn(icon, label, disabled, fn) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "icon-btn"; b.disabled = disabled;
  b.setAttribute("aria-label", label); b.title = label;
  b.innerHTML = `<svg aria-hidden="true"><use href="#${icon}"/></svg>`;
  b.onclick = fn;
  return b;
}
function renderZoneList() {
  const ol = $("zoneList");
  if (!ol || ROLE === "output") return;
  ol.replaceChildren(...zones.slice().reverse().map(z => {
    const i = zones.indexOf(z), label = zoneLabel(z);
    const li = document.createElement("li");
    li.className = z.hidden ? "zrow is-hidden" : "zrow"; li.dataset.id = z.id;
    if (z === sel) li.setAttribute("aria-current", "true");
    const pick = document.createElement("button");
    pick.type = "button"; pick.className = "zrow__pick";
    const name = document.createElement("span"); name.className = "zrow__name"; name.textContent = label;
    const meta = document.createElement("span"); meta.className = "zrow__meta"; meta.textContent = zoneMeta(z);
    pick.append(zoneMap(z), name, meta);
    pick.onclick = () => { select(z); showTab("zones"); $("zoneList").querySelector(`[data-id="${z.id}"] .zrow__pick`)?.focus(); };
    li.append(pick,
      iconBtn("i-up", `Passer ${label} devant`, i === zones.length - 1, () => moveZone(z, 1)),
      iconBtn("i-down", `Passer ${label} derrière`, i === 0, () => moveZone(z, -1)));
    const eye = iconBtn(z.hidden ? "i-eye-off" : "i-eye", `${z.hidden ? "Afficher" : "Masquer"} ${label} dans cette scène`, false, () => {
      setHidden(z, !z.hidden);
      $("zoneList").querySelector(`[data-id="${z.id}"] .zrow__eye`)?.focus();
    });
    eye.classList.add("zrow__eye"); eye.setAttribute("aria-pressed", String(!!z.hidden));
    li.append(eye);
    return li;
  }));
  $("zoneCount").textContent = zones.length ? String(zones.length) : "";
  $("zoneEmpty").hidden = zones.length > 0;
  $("zoneOrder").hidden = zones.length === 0;
  $("zoneOrder").textContent = sel ? "Le premier plan est en haut de la liste." : "Choisis une zone dans la liste ou sur la scène pour la régler.";
  if (sel) $("zName").placeholder = sel.kind === "cube" ? "Cube" : NAMES[sel.type];
  $("srcName").textContent = sel ? zoneLabel(sel) : "Aucune zone choisie";
  const cur = ol.querySelector('[aria-current="true"]');   // ne fait défiler que la liste, jamais le panneau
  if (cur) {
    const r = cur.getBoundingClientRect(), o = ol.getBoundingClientRect();
    if (r.top < o.top) ol.scrollTop -= o.top - r.top; else if (r.bottom > o.bottom) ol.scrollTop += r.bottom - o.bottom;
  }
}
function moveZone(z, d) {
  const i = zones.indexOf(z), j = i + d;
  if (j < 0 || j >= zones.length) return;
  zones.splice(i, 1); zones.splice(j, 0, z);
  if (!GL) zones.forEach(o => stage.appendChild(o.cv));
  layoutAll(); save();
  const li = $("zoneList").querySelector(`[data-id="${z.id}"]`), b = li && li.children[d > 0 ? 1 : 2];
  (b && !b.disabled ? b : li && li.firstChild)?.focus();
}
$("zName").addEventListener("input", () => {
  if (!sel) return;
  sel.name = $("zName").value.trim().slice(0, 40);
  layoutAll(); save();
});

/* ---------------- Valeurs des curseurs ---------------- */
const fmtX = v => v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ×";
function syncOutputs() {
  document.querySelectorAll("output[data-out]").forEach(o => {
    const v = +$(o.dataset.out).value;
    o.textContent = o.dataset.fmt === "pct" ? Math.round(v * 100) + " %" : o.dataset.fmt === "n" ? v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : o.dataset.fmt === "pc" ? Math.round(v) + "\u202f%" : o.dataset.fmt === "deg" ? Math.round(v) + "\u202f°" : fmtX(v);
  });
}
$("panel").addEventListener("input", e => { if (e.target.type === "range") syncOutputs(); });

/* ---------------- Propriétés : zone, scène ou lutin (le choix est dans l'adresse) ---------------- */
const TABS = ["zones", "scenes", "lutin"];
function showTab(name) {
  if (!TABS.includes(name)) name = "zones";
  for (const t of TABS) $("tp-" + t).hidden = t !== name;
  $("propsWhat").textContent = name === "zones" ? "Zone" : name === "scenes" ? "Scène en cours" : "Lutin de Noël";
  $("lutinRow").setAttribute("aria-current", String(name === "lutin"));
  if (ROLE === "control") try { history.replaceState(null, "", location.pathname + location.search + (name === "zones" ? "" : "#" + name)); } catch (e) {}
}
showTab(location.hash.slice(1));

/* ---------------- Menus Fichier et Ajouter ----------------
   Popover API ; le menu s'ouvre sous son bouton et reste dans l'écran. Repli simple sans Popover API. */
const hasPopover = "popover" in HTMLElement.prototype;
function placeMenu(menu) {
  const inv = document.querySelector(`[popovertarget="${menu.id}"]`), r = inv.getBoundingClientRect();
  const w = menu.offsetWidth, h = menu.offsetHeight;
  let top = r.bottom + 4;
  if (h && top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
  menu.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + "px";
  menu.style.top = top + "px";
}
document.querySelectorAll(".menu[popover]").forEach(menu => {
  if (!hasPopover) {
    menu.removeAttribute("popover"); menu.hidden = true;
    menu.hidePopover = () => { menu.hidden = true; };
    document.querySelector(`[popovertarget="${menu.id}"]`).addEventListener("click", () => { menu.hidden = !menu.hidden; if (!menu.hidden) placeMenu(menu); });
  } else {
    menu.addEventListener("beforetoggle", e => { if (e.newState === "open") placeMenu(menu); });
    menu.addEventListener("toggle", e => { if (e.newState === "open") { placeMenu(menu); menu.querySelector("button")?.focus(); } });
  }
  // un choix ferme le menu, sauf le premier clic de « Réinitialiser » qui demande confirmation
  menu.addEventListener("click", e => {
    const item = e.target.closest(".menu__item");
    if (item && !(item.id === "bReset" && item.textContent !== "Réinitialiser")) menu.hidePopover();
  });
  menu.addEventListener("keydown", e => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [...menu.querySelectorAll(".menu__item")], i = items.indexOf(document.activeElement);
    e.preventDefault(); e.stopPropagation();
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
  });
});

/* ---------------- Export / import du calage ---------------- */
// Fichier .json avec zones, grilles, perchoirs et réglages du lutin (les fichiers médias ne sont pas inclus).
function exportConfig() {
  const data = {
    app: "mapping-vivant", version: 1, exported: new Date().toISOString(),
    zones: zones.map(zoneData),
    scenes: scenesData(),
    elf: { on: elfCfg.on, edge: elfCfg.edge, size: elfCfg.size, energy: elfCfg.energy, perches: perches.map(p => ({ a: p.a, b: p.b })) }
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
  a.download = `mapping-vivant-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  const files = zones.some(z => z.media && z.media !== "camera");
  toast(files ? "Calage exporté (les vidéos, images et modèles 3D ne sont pas inclus : garde-les à côté)" : "Calage exporté");
}
function importConfig(data) {
  if (!data || data.app !== "mapping-vivant" || !Array.isArray(data.zones)) throw new Error("format inconnu");
  const list = data.zones.filter(validZone);
  if (drawMode) $("bDraw").click();
  [...zones].forEach(removeZone);
  list.forEach(o => makeZone(o));
  if (!applyScenesData(data.scenes)) resetScenes();
  sceneClock = 0; saveScenes();
  [...perches].forEach(removePerch);
  const e = data.elf || {};
  for (const k of Object.keys(elfCfg)) delete elfCfg[k];
  Object.assign(elfCfg, ELF_DEFAULTS, {
    on: !!e.on, edge: ["perches", "top", "bottom", "mixed"].includes(e.edge) ? e.edge : ELF_DEFAULTS.edge,
    size: Number.isFinite(e.size) ? e.size : 1, energy: Number.isFinite(e.energy) ? e.energy : 1
  });
  (Array.isArray(e.perches) ? e.perches : []).filter(p => p && isPt(p.a) && isPt(p.b)).forEach(p => makePerch(p.a, p.b));
  elf.zone = null; sparks.length = 0;
  savePerches(); elfUI(); save(); select(zones[0] || null);
  return list.length;
}
$("bExport").onclick = exportConfig;
$("bImport").onclick = () => $("fImport").click();
$("fImport").onchange = async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  try { const n = importConfig(JSON.parse(await f.text())); toast(`Calage importé : ${n} zone${n > 1 ? "s" : ""}`); }
  catch (err) { toast("Fichier non reconnu : choisis un export de Mapping vivant (.json)"); }
};

let fullAsked = 0;   // la sortie a-t-elle quitté le plein écran d'elle-même ?
function toggleFull() {
  fullAsked = Date.now();
  try {
    if (!document.fullscreenElement) { const r = document.documentElement.requestFullscreen?.(); r && r.catch(() => toast("Plein écran refusé ici : ouvre la page dans son propre onglet.")); }
    else document.exitFullscreen?.();
  } catch (e) { toast("Plein écran indisponible ici."); }
}
if (ROLE === "output") document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && Date.now() - fullAsked > 1000) toast("Plein écran quitté : double-clic ou F pour le reprendre");
});
function setShow(on, quiet) {
  const was = document.body.classList.contains("show");
  document.body.classList.toggle("show", on);
  if (was !== !!on) relayout();
  if (on && !quiet) toast("Spectacle lancé. Touche E ou double-clic pour revenir.");
}
let toastT;
function toast(m) { const t = $("toast"); t.textContent = m; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => t.style.opacity = 0, 2600); }

let lastToggle = 0;
function flip() { if (drawMode) return; const n = Date.now(); if (n - lastToggle < 450) return; lastToggle = n; if (ROLE === "output") toggleFull(); else toggleShow(); }
document.body.addEventListener("dblclick", e => { if (e.target === document.body || e.target === stage) flip(); });
// double-tap tactile
let lastTap = 0;
addEventListener("pointerdown", e => {
  if (e.pointerType !== "touch" || e.target.closest("#panel") || e.target.classList.contains("handle")) return;
  const n = Date.now(); if (n - lastTap < 320) flip(); lastTap = n;
});
/* Zoom de l'aperçu : molette sur la sortie (centrée sur la souris), boutons − / 100 % / +,
   déplacement en glissant le fond quand l'aperçu est zoomé (ou avec le bouton du milieu). */
function setZoom(z, at) {
  if (!baseRect) return;
  z = clamp(z, 1, 8);
  const p = at || [VX + VW / 2, VY + VH / 2], u = (p[0] - VX) / VW, v = (p[1] - VY) / VH;
  const w1 = baseRect.w * z, h1 = baseRect.h * z;
  viewZoom = z;
  viewPan = z === 1 ? { x: 0, y: 0 } : { x: p[0] - u * w1 + w1 / 2 - (baseRect.x + baseRect.w / 2), y: p[1] - v * h1 + h1 / 2 - (baseRect.y + baseRect.h / 2) };
  clampPan(); relayout(); zoomUI();
}
function clampPan() {
  const mx = baseRect.w * (viewZoom - 1) / 2 + baseRect.w * .25, my = baseRect.h * (viewZoom - 1) / 2 + baseRect.h * .25;
  viewPan.x = clamp(viewPan.x, -mx, mx); viewPan.y = clamp(viewPan.y, -my, my);
}
function zoomUI() { $("bZoomFit").textContent = Math.round(viewZoom * 100) + "\u202f%"; $("zoomRange").value = Math.round(viewZoom * 100); }
// largeur d'une zone (cube séparé : les trois faces ensemble), en % de la largeur de la scène
function zoneWidth(z) {
  const xs = [z, ...linkedTo(z)].flatMap(o => ptsOf(o).map(p => p[0]));
  return (Math.max(...xs) - Math.min(...xs)) * 100;
}
function scaleUI() { if (sel) { $("cScale").value = zoneWidth(sel).toFixed(1); syncOutputs(); } }
// mise à l'échelle d'une zone (et des faces liées d'un cube séparé) autour de son centre
function scaleZone(z, f) {
  const grp = [z, ...linkedTo(z)], pts = grp.flatMap(ptsOf);
  const c = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  for (const o of grp) {
    const P = ptsOf(o);
    P.forEach((p, i) => { P[i] = [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f]; });
    o.warp.d = o.warp.d.map(r => r.map(([dx, dy]) => [dx * f, dy * f]));
    layout(o);
  }
  save();
}
if (ROLE === "control") {
  $("zoomRange").addEventListener("input", () => setZoom(+$("zoomRange").value / 100));
  $("bZoomFit").onclick = () => setZoom(1);
  $("cScale").addEventListener("input", () => {
    if (!sel) return;
    const cur = zoneWidth(sel), want = +$("cScale").value;
    if (cur > 0 && want > 0) scaleZone(sel, want / cur);
  });
  zoomUI();
  const overStage = e => { if (!baseRect || document.body.classList.contains("show") || document.body.classList.contains("cal")) return false;
    const r = $("outBody").getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  addEventListener("wheel", e => {
    if (!overStage(e)) return;
    e.preventDefault();
    const k = Math.exp(-Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) / 600);
    if (e.altKey) { if (sel) scaleZone(sel, k); }   // Alt + molette : taille de la zone choisie
    else setZoom(viewZoom * k, [e.clientX, e.clientY]);
  }, { passive: false });
  let pan = null;
  addEventListener("pointerdown", e => {
    const bg = e.target === stage || e.target === $("gl") || e.target === $("fx");
    if (!overStage(e) || drawMode || !(e.button === 1 || (e.button === 0 && bg && viewZoom > 1))) return;
    e.preventDefault();
    pan = { x: e.clientX, y: e.clientY, p0: { ...viewPan } };
    document.body.classList.add("panning");
  });
  addEventListener("pointermove", e => {
    if (!pan) return;
    viewPan = { x: pan.p0.x + e.clientX - pan.x, y: pan.p0.y + e.clientY - pan.y }; clampPan(); relayout();
  });
  const endPan = () => { if (pan) { pan = null; document.body.classList.remove("panning"); } };
  addEventListener("pointerup", endPan); addEventListener("pointercancel", endPan);
}
stage.addEventListener("pointerdown", () => { if (ROLE === "control" && !document.body.classList.contains("show")) { selCorner = -1; selPt = null; layoutAll(); } });

addEventListener("keydown", e => {
  if (e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA" || e.target.closest?.("dialog") || e.target.tagName === "INPUT" && e.key !== "Escape") return;
  const k = e.key.toLowerCase();
  const step = k === "pagedown" || k === "n" ? 1 : k === "pageup" || k === "p" ? -1 : 0;
  if (ROLE === "output") {   // la télécommande peut viser la fenêtre projecteur : on transmet au contrôle
    if (k === "f") toggleFull();
    else if (k === "d") send({ type: "remote", dice: true, id: Date.now() + Math.random() });
    else if (step) { e.preventDefault(); send({ type: "remote", step, id: Date.now() + Math.random() }); }
    return;
  }
  if (step) { e.preventDefault(); stepScene(step); return; }
  if (e.target.closest?.("#panel") && (k === " " || k === "enter" || k === "tab" || k.startsWith("arrow"))) return;
  if (k === "escape" && document.body.classList.contains("show")) setShow(false);
  else if (k === "escape" && document.body.classList.contains("cal")) setCal(false);
  else if (k === "c") setCal(!document.body.classList.contains("cal"));
  else if (k === "+" || k === "=") setZoom(viewZoom * 1.5);
  else if (k === "-") setZoom(viewZoom / 1.5);
  else if (k === "0") setZoom(1);
  else if (k === "e") toggleShow();
  else if (k === "f") toggleFull();
  else if (k === "g") $("bGrid").click();
  else if (k === "l") $("bElf").click();
  else if (k === "d") rollAll();
  else if (k === " ") { e.preventDefault(); $("bPause").click(); }
  else if (k.startsWith("arrow") && sel) {
    e.preventDefault();
    const st = e.shiftKey ? 10 : 1, dx = (k === "arrowleft" ? -st : k === "arrowright" ? st : 0) / VW, dy = (k === "arrowup" ? -st : k === "arrowdown" ? st : 0) / VH;
    if (selPt) { const D = sel.warp.d[selPt.j], p = D[selPt.i]; D[selPt.i] = [p[0] + dx, p[1] + dy]; }
    else {
      const P = ptsOf(sel), idx = selCorner >= 0 ? [selCorner] : P.map((_, i) => i);
      idx.forEach(i => { P[i] = [P[i][0] + dx, P[i][1] + dy]; });
      if (sel.kind === "flat") {
        if (selCorner >= 0) linkSync(sel, selCorner);
        else for (const o of linkedTo(sel)) { o.q = o.q.map(([x, y]) => [x + dx, y + dy]); layout(o); }
      }
    }
    layout(sel); save();
  } else if (k === "tab" && sel) { e.preventDefault(); selCorner = (selCorner + 1) % nCorners(sel); selPt = null; layoutAll(); }
});
