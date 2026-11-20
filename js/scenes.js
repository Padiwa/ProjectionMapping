/* Mapping vivant · Scènes et sauvegarde */
"use strict";

/* ---------------- Scènes ----------------
   Les zones et leur calage (coins, grille, mode d'image, bords doux, nom) sont communs à toutes les scènes.
   Chaque zone garde, scène par scène, son contenu (z.looks[idScène]) : animation, couleurs, réglages,
   média, et si elle est masquée. Les champs de la zone sont le contenu de la scène en cours. */
const SCKEY = "mapping-vivant-scenes";
const DURS = [0, 10, 20, 30, 60, 120, 300], FADES = [0, 0.5, 1, 2, 4];
let scenes = [{ id: "s1", name: "Scène 1", dur: 0 }], curScene = "s1", sceneFade = 1, sceneClock = 0, sceneLeft = -1, outScene = null, lastRemote = null;
const sceneIdx = () => Math.max(0, scenes.findIndex(s => s.id === curScene));
const curSc = () => scenes[sceneIdx()];
const scenesData = () => ({ list: scenes.map(s => ({ ...s })), cur: curScene, fade: sceneFade });
function applyScenesData(d) {   // false si les données ne sont pas utilisables
  if (!d || !Array.isArray(d.list)) return false;
  const seen = new Set(), list = [];
  for (const s of d.list) {
    if (!s || typeof s.id !== "string" || !s.id || seen.has(s.id)) continue;
    seen.add(s.id);
    list.push({ id: s.id.slice(0, 40), name: String(s.name || "Scène").slice(0, 40), dur: DURS.includes(s.dur) ? s.dur : 0 });
  }
  if (!list.length) return false;
  scenes = list; curScene = list.some(s => s.id === d.cur) ? d.cur : list[0].id;
  sceneFade = FADES.includes(d.fade) ? d.fade : 1;
  return true;
}
function resetScenes() { scenes = [{ id: "s1", name: "Scène 1", dur: 0 }]; curScene = "s1"; sceneFade = 1; sceneClock = 0; }
function loadScenes() { try { applyScenesData(JSON.parse(localStorage.getItem(SCKEY) || "null")); } catch (e) {} }
function saveScenes() {
  if (ROLE === "output") return;
  try { localStorage.setItem(SCKEY, JSON.stringify(scenesData())); } catch (e) {}
  renderScenes();
}

/* --- contenu d'une zone et fondu enchaîné --- */
const LOOK_KEYS = ["type", "pal", "dens", "speed", "size", "media", "mname", "mfit", "sound", "hidden", "shader", "cols", "s3d", "solid"];
// copie profonde du shader : modifier ses réglages dans une scène ne touche pas les autres
const lookOf = z => Object.fromEntries(LOOK_KEYS.map(k => [k, (k === "shader" || k === "s3d" || k === "solid") && z[k] ? JSON.parse(JSON.stringify(z[k])) : z[k]]));
function sanitizeLooks(L) {
  const out = {};
  if (L && typeof L === "object") for (const [id, v] of Object.entries(L))
    if (v && typeof v === "object" && ANIMS[v.type]) out[id] = Object.fromEntries(LOOK_KEYS.filter(k => k in v).map(k => [k, v[k]]));
  return out;
}
function newZoneCanvas(z) {
  z.cv = document.createElement("canvas"); z.cv.className = "zone";
  z.cv.width = Math.round(z.w * DPR); z.cv.height = Math.round(z.h * DPR);
  z.cv.style.width = z.w + "px"; z.cv.style.height = z.h + "px";
  if (!GL) stage.appendChild(z.cv);
  z.g = z.cv.getContext("2d"); z.tex = null;
}
function dropGhost(z, gh) {
  gh.anim.dispose?.(); gh.cv.remove();
  if (GL && gh.tex) GL.g.deleteTexture(gh.tex);
  z.ghosts.splice(z.ghosts.indexOf(gh), 1);
}
// Applique un contenu à une zone. fade > 0 : l'ancienne animation continue en s'effaçant pendant que la nouvelle apparaît.
function applyLook(z, look, fade) {
  const L = { ...lookOf(z), ...look };
  if (L.pal === "custom" && !supportsCustom(L.type)) L.pal = "nature";   // les autres animations n'ont que les palettes
  const swapType = L.type !== z.type || L.media !== z.media || (L.type === "shader" && (L.shader && L.shader.src) !== (z.shader && z.shader.src)),
    swapPal = L.pal !== z.pal, wasHidden = z.hidden;
  if (fade > 0 && (swapType || swapPal) && z.alpha > 0) {
    const anim = z.anim; anim.z = lookOf(z);   // l'animation sortante garde ses propres réglages
    z.ghosts.push({ cv: z.cv, g: z.g, anim, tex: z.tex, a: z.alpha, w: z.w, h: z.h, t: z.t, cmode: z.cmode });
    newZoneCanvas(z); z.alpha = 0;
    Object.assign(z, L);
    z.anim = new ANIMS[z.type](z); z.t = 0;
    if (!GL) layout(z);
  } else if (swapType) {
    z.anim.dispose?.(); Object.assign(z, L);
    z.anim = new ANIMS[z.type](z); z.t = 0;
  } else {
    if (swapPal) { z.pal = L.pal; z.anim.recolor?.(); }
    if (L.size !== z.size) z.anim.rescale?.(L.size / z.size);
    Object.assign(z, L);
  }
  z.hidden = !!L.hidden;
  // sans fondu, l'opacité ne bouge que si quelque chose change vraiment
  // (un état reçu deux fois par la sortie ne doit pas couper un fondu en cours)
  if (!(fade > 0) && (swapType || swapPal || wasHidden !== z.hidden)) z.alpha = z.hidden ? 0 : 1;
}

/* --- changer de scène --- */
function goScene(id, fade = sceneFade) {
  if (id === curScene || !scenes.some(s => s.id === id)) return;
  for (const z of zones) { z.looks[curScene] = lookOf(z); applyLook(z, z.looks[id] || lookOf(z), fade); }
  curScene = id; sceneClock = 0; sceneLeft = -1;
  if (sel) { const c = selCorner, p = selPt; select(sel); selCorner = c; selPt = p; }
  layoutAll(); save(); saveScenes();
}
function stepScene(d) { if (scenes.length > 1) goScene(scenes[(sceneIdx() + d + scenes.length) % scenes.length].id); }
function addScene() {
  const id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let n = scenes.length + 1;
  while (scenes.some(s => s.name === `Scène ${n}`)) n++;
  scenes.splice(sceneIdx() + 1, 0, { id, name: `Scène ${n}`, dur: 0 });
  goScene(id, 0);   // la nouvelle scène part du contenu de la scène en cours
  showTab("scenes"); $("sName").focus(); $("sName").select();
}
let delArm = 0;
function deleteScene() {
  if (scenes.length < 2) return;
  if (Date.now() - delArm > 2500) {
    delArm = Date.now(); $("bDelScene").textContent = "Confirmer la suppression";
    setTimeout(() => { $("bDelScene").textContent = "Supprimer la scène"; }, 2500);
    return;
  }
  delArm = 0; $("bDelScene").textContent = "Supprimer la scène";
  const old = curScene, i = sceneIdx();
  goScene(scenes[i ? i - 1 : 1].id, 0);
  scenes = scenes.filter(s => s.id !== old);
  zones.forEach(z => delete z.looks[old]);
  save(); saveScenes();
}
function moveScene(s, d) {
  const i = scenes.indexOf(s), j = i + d;
  if (j < 0 || j >= scenes.length) return;
  scenes.splice(i, 1); scenes.splice(j, 0, s);
  saveScenes();
  const li = $("sceneList").querySelector(`[data-id="${s.id}"]`), b = li && li.children[d < 0 ? 1 : 2];
  (b && !b.disabled ? b : li && li.firstChild)?.focus();
}
// Enchaînement automatique : seulement pendant le spectacle, jamais en pause
function sceneTick(dt) {
  const s = curSc(), showing = linked ? outShow : document.body.classList.contains("show");
  if (!s.dur || !showing || paused || scenes.length < 2) { if (sceneLeft !== -1) { sceneLeft = -1; renderSceneBar(); } return; }
  sceneClock += dt;
  if (sceneClock >= s.dur) { stepScene(1); return; }
  const left = Math.ceil(s.dur - sceneClock);
  if (left !== sceneLeft) { sceneLeft = left; renderSceneBar(); }
}

/* --- interface --- */
const durLabel = d => !d ? "manuelle" : d < 60 ? `auto, ${d} s` : `auto, ${d / 60} min`;
function renderSceneBar() {
  if (ROLE === "output") return;
  const s = curSc(), many = scenes.length > 1;
  $("sceneBar").hidden = !many;
  if (!many) return;
  $("sCurName").textContent = s.name;
  $("sCurMeta").textContent = `${sceneIdx() + 1} sur ${scenes.length}, ` +
    (s.dur && sceneLeft >= 0 ? `suivante dans ${sceneLeft} s` : durLabel(s.dur));
}
function renderScenes() {
  if (ROLE === "output") return;
  const ol = $("sceneList");
  ol.replaceChildren(...scenes.map((s, i) => {
    const li = document.createElement("li");
    li.className = "zrow zrow--plain"; li.dataset.id = s.id;
    if (s.id === curScene) li.setAttribute("aria-current", "true");
    const pick = document.createElement("button");
    pick.type = "button"; pick.className = "zrow__pick";
    const name = document.createElement("span"); name.className = "zrow__name"; name.textContent = `${i + 1}. ${s.name}`;
    const meta = document.createElement("span"); meta.className = "zrow__meta";
    meta.textContent = durLabel(s.dur)[0].toUpperCase() + durLabel(s.dur).slice(1);
    pick.append(name, meta);
    pick.onclick = () => { goScene(s.id); showTab("scenes"); $("sceneList").querySelector(`[data-id="${s.id}"] .zrow__pick`)?.focus(); };
    li.append(pick,
      iconBtn("i-up", `Avancer ${s.name} dans l’ordre`, i === 0, () => moveScene(s, -1)),
      iconBtn("i-down", `Reculer ${s.name} dans l’ordre`, i === scenes.length - 1, () => moveScene(s, 1)));
    return li;
  }));
  const s = curSc();
  $("sceneCount").textContent = String(scenes.length);
  if (document.activeElement !== $("sName")) $("sName").value = s.name;
  $("sDur").value = String(s.dur);
  $("sFade").value = String(sceneFade);
  $("bDelScene").disabled = scenes.length < 2;
  $("lgContent").textContent = scenes.length > 1 ? `Contenu dans « ${s.name} »` : "Contenu";
  $("lgShape").textContent = scenes.length > 1 ? "Forme, commune à toutes les scènes" : "Forme";
  renderSceneBar();
}
if (ROLE === "control") {
  $("bAddScene").onclick = addScene;
  $("bDelScene").onclick = deleteScene;
  $("sPrev").onclick = () => stepScene(-1);
  $("sNext").onclick = () => stepScene(1);
  $("sCur").onclick = () => showTab("scenes");
  $("sName").addEventListener("input", () => { curSc().name = $("sName").value.trim().slice(0, 40) || "Scène"; saveScenes(); });
  $("sName").addEventListener("blur", () => { $("sName").value = curSc().name; });
  $("sDur").onchange = () => { curSc().dur = +$("sDur").value; sceneClock = 0; sceneLeft = -1; saveScenes(); };
  $("sFade").onchange = () => { sceneFade = +$("sFade").value; saveScenes(); };
  $("zHide").onclick = () => { if (sel) setHidden(sel, !sel.hidden); };
}

function setHidden(z, h) {   // masquer ou afficher une zone dans la scène en cours (bouton du panneau ou œil de la liste)
  z.hidden = h; z.alpha = h ? 0 : 1;
  if (z === sel) { press($("zHide"), h); $("zHide").textContent = h ? "Masquée dans cette scène" : "Masquer dans cette scène"; }
  layout(z); save();
}

/* ---------------- Sauvegarde ---------------- */
function save() {
  if (ROLE === "output") return;   // la sortie ne fait que suivre le contrôle
  renderZoneList(); scaleUI();
  try { localStorage.setItem(KEY, JSON.stringify(zones.map(zoneData))); } catch (e) {}
}
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (Array.isArray(d) && d.length) { d.filter(validZone).forEach(o => makeZone(o)); return zones.length > 0; } } catch (e) {}
  return false;
}
function defaults() {
  makeZone({ type: "birds",   q: [[.04, .08], [.62, .1],  [.6, .45], [.05, .42]] });
  makeZone({ type: "fish",    q: [[.06, .52], [.46, .54], [.44, .94], [.05, .92]] });
  makeZone({ type: "flowers", q: [[.52, .5],  [.96, .48], [.95, .94], [.53, .95]] });
}
if (ROLE === "control") { srcUI(true); loadScenes(); if (!load()) defaults(); select(zones[0] || null); renderScenes(); mediaGC(); }
