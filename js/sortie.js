/* Mapping vivant · Fenêtre projecteur : liaison avec le contrôle, envoi de l'état */
"use strict";

/* ---------------- Sortie projecteur ---------------- */
// La fenêtre de contrôle garde l'interface et envoie l'état de la scène ; la fenêtre ?output
// (plein écran sur le projecteur) l'applique et fait tourner ses propres animations.
// Transport : postMessage via la référence de fenêtre (marche aussi en file://) + BroadcastChannel.
const APP = "mapping-vivant";
const bc = "BroadcastChannel" in window ? new BroadcastChannel(APP) : null;
let peer = ROLE === "output" ? window.opener : null;
let linked = false, lastHello = 0, outShow = false, preview = true, lastSent = "", gotState = false;

function send(m) {
  m.app = APP;
  try { if (peer && !peer.closed) peer.postMessage(m, "*"); } catch (e) {}
  try { if (bc) bc.postMessage(m); } catch (e) {}
}
function receive(m, src) {
  if (!m || m.app !== APP) return;
  if (ROLE === "control") {
    if (m.type === "hello") {
      if (src) peer = src;
      lastHello = Date.now();
      const asp = m.w / m.h, was = linked;
      linked = true;
      if (!was || Math.abs(asp - outAspect) > 1e-3) { outAspect = asp; document.body.classList.add("linked"); relayout(); linkUI(); }
      if (!was || !m.beat) lastSent = "";   // force l'envoi de l'état complet
    } else if (m.type === "bye") unlink();
    else if (m.type === "remote" && (m.step === 1 || m.step === -1) && m.id !== lastRemote) { lastRemote = m.id; stepScene(m.step); }
    else if (m.type === "remote" && m.dice && m.id !== lastRemote) { lastRemote = m.id; rollAll(); }   // reçu deux fois (deux canaux) : une seule fois
    else if (m.type === "needMedia" && typeof m.id === "string")
      mediaGet(m.id).then(r => r && send({ type: "media", id: r.id, name: r.name, mime: r.type, blob: r.blob }));
  } else if (m.type === "state") applyState(m);
  else if (m.type === "media" && m.blob instanceof Blob && !MEDIA.has(m.id)) MEDIA.set(m.id, { id: m.id, name: m.name, type: m.mime || m.blob.type, blob: m.blob });
}
addEventListener("message", e => receive(e.data, e.source));
if (bc) bc.onmessage = e => receive(e.data, null);

function relayout() { fitStage(); sizeFx(); layoutAll(); layoutPerches(); }
if (ROLE === "control" && "ResizeObserver" in window) {
  let rq = 0;
  new ResizeObserver(() => { cancelAnimationFrame(rq); rq = requestAnimationFrame(relayout); }).observe($("outBody"));
}
addEventListener("resize", () => { relayout(); if (ROLE === "output") hello(false); });

/* --- côté contrôle --- */
function snapshot() {
  return {
    type: "state",
    zones: zones.map(z => ({ id: z.id, ...zoneData(z) })),
    sel: sel ? sel.id : null, selCorner, selPt,
    perches: perches.map(p => ({ a: p.a, b: p.b })), selPerch: perches.indexOf(selPerch),
    elf: { on: elfCfg.on, edge: elfCfg.edge, size: elfCfg.size, energy: elfCfg.energy },
    grid, paused, show: outShow,
    scene: curScene, fade: sceneFade, spin: spinOff
  };
}
function syncOut() {   // appelé à chaque image : n'envoie que si quelque chose a changé
  if (!linked) return;
  const m = snapshot(), s = JSON.stringify(m);
  if (s !== lastSent) { lastSent = s; send(m); }
}
function unlink() {
  if (!linked) return;
  linked = false; outAspect = null; outShow = false; peer = null;
  document.body.classList.remove("linked"); relayout(); linkUI();
  toast("Sortie projecteur déconnectée");
}
async function openOutput() {
  if (peer && !peer.closed) { peer.focus(); return; }
  const url = location.href.split(/[?#]/)[0] + "?output";
  let feat = "popup,width=960,height=540";
  // Chrome / Edge : ouvre directement la fenêtre sur l'autre écran (le navigateur demande l'autorisation)
  try {
    if ("getScreenDetails" in window) {
      const sd = await window.getScreenDetails();
      const other = sd.screens.find(s => s !== sd.currentScreen);
      if (other) feat = `popup,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`;
    }
  } catch (e) {}
  const w = window.open(url, "mapping-vivant-sortie", feat);
  if (w) peer = w;
  else toast("Fenêtre bloquée : autorise les pop-ups, puis clique à nouveau.");
}
function toggleShow() {
  if (!linked) { setShow(!document.body.classList.contains("show")); return; }
  outShow = !outShow; linkUI();
  toast(outShow ? "Spectacle lancé sur le projecteur" : "Projecteur en mode calage");
}
function linkUI() {
  const b = $("bOut");
  press(b, linked);
  b.textContent = linked ? "Sortie connectée" : "Ouvrir la sortie";
  $("bPrev").hidden = !linked;
  press($("bPrev"), preview);
  $("bShow").textContent = linked && outShow ? "Arrêter le spectacle" : "Lancer le spectacle";
  $("bShow").classList.toggle("on", linked && outShow);
  $("outStatus").textContent = linked
    ? "Projecteur relié : il suit en direct. Double-clic sur la sortie pour son plein écran."
    : "Aperçu au format de cet écran. Ouvre la sortie pour projeter sur un second écran.";
}
if (ROLE === "control") {
  $("bOut").onclick = openOutput;
  $("bPrev").onclick = () => { preview = !preview; linkUI(); };
  setInterval(() => { if (linked && (Date.now() - lastHello > 6000 || (peer && peer.closed))) unlink(); }, 1000);
  linkUI();
}

/* --- côté sortie --- */
function hello(beat) { send({ type: "hello", w: VW, h: VH, beat: !!beat }); }
function applyState(m) {
  const byId = new Map(zones.map(z => [z.id, z])), keep = new Set();
  // changement de scène : même fondu que dans la fenêtre de contrôle
  const fade = outScene !== null && m.scene !== outScene && FADES.includes(m.fade) ? m.fade : 0;
  outScene = m.scene; sceneFade = FADES.includes(m.fade) ? m.fade : 1;
  for (const o of m.zones) {
    let z = byId.get(o.id);
    if (!z) { z = makeZone(o); uid = Math.max(uid, o.id + 1); }
    else {
      applyLook(z, { ...Object.fromEntries(LOOK_KEYS.map(k => [k, o[k]])), media: o.media ?? null, mname: o.mname || "", mfit: o.mfit || "cover", sound: !!o.sound, hidden: !!o.hidden }, fade);
      z.dice = sanitizeDice(o.dice);
      z.feather = o.feather; z.fit = o.fit || "warp"; z.name = o.name || ""; z.q = o.q.map(p => p.slice());
      if (z.kind === "poly" && validPoly(o.v)) { const n = z.v.length; z.v = o.v.map(p => p.slice()); if (n !== z.v.length) buildHandles(z); }
      if (z.kind === "cube" && validCube(o)) { z.v = o.v.map(p => p.slice()); z.cmap = o.cmap === "net" ? "net" : "screen"; }
      const W = o.warp || flatWarp(2, 2), rebuild = W.nx !== z.warp.nx || W.ny !== z.warp.ny;
      z.warp = cloneWarp(W);
      if (rebuild) buildPtHandles(z);
    }
    keep.add(z);
  }
  zones.filter(z => !keep.has(z)).forEach(removeZone);
  const order = new Map(m.zones.map((o, i) => [o.id, i]));   // même ordre d'empilement que le contrôle
  zones.sort((a, b) => order.get(a.id) - order.get(b.id));
  if (!GL) zones.forEach(z => stage.appendChild(z.cv));
  sel = zones.find(z => z.id === m.sel) || null; selCorner = m.selCorner; selPt = m.selPt || null;
  // perchoirs mis à jour sur place pour que le lutin ne soit pas déplacé à chaque glissement
  while (perches.length > m.perches.length) removePerch(perches[perches.length - 1]);
  m.perches.forEach((p, i) => { if (perches[i]) { perches[i].a = p.a.slice(); perches[i].b = p.b.slice(); } else makePerch(p.a, p.b); });
  selPerch = perches[m.selPerch] || null;
  Object.assign(elfCfg, m.elf);
  if (Number.isFinite(m.spin)) spinOff = m.spin;   // horloge des objets 3D : celle du contrôle
  grid = m.grid; paused = m.paused; setShow(m.show, true);   // layoutAll plus bas recalcule les cubes
  layoutAll(); layoutPerches();
  if (!gotState) { gotState = true; toast("Double-clic ou F : plein écran"); }
}
if (ROLE === "output") {
  document.title = "Mapping vivant · sortie";
  hello(false);
  setInterval(() => hello(true), 1500);
  addEventListener("pagehide", () => send({ type: "bye" }));
  setTimeout(() => { if (!gotState) toast("En attente de la fenêtre de contrôle… ouvre-la depuis le bouton « Ouvrir la sortie »."); }, 1500);
}
