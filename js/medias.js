/* Mapping vivant · Médias : stockage dans le navigateur et zone « Média » (vidéo, image, caméra) */
"use strict";

/* ---------------- Médias : stockage ----------------
   Les fichiers choisis sont gardés dans IndexedDB (le localStorage est trop petit pour une vidéo).
   La fenêtre de sortie ne lit pas IndexedDB : elle demande chaque fichier au contrôle par message. */
const MEDIA = new Map();   // id → { id, name, type, blob, url? }
let mediaDBp = null;
function mediaDB() {
  if (!mediaDBp) mediaDBp = new Promise((res, rej) => {
    const r = indexedDB.open("mapping-vivant-media", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("media", { keyPath: "id" });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return mediaDBp;
}
const idb = (mode, fn) => mediaDB().then(db => new Promise((res, rej) => {
  const r = fn(db.transaction("media", mode).objectStore("media"));
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
async function mediaGet(id) {
  if (MEDIA.has(id)) return MEDIA.get(id);
  try { const r = await idb("readonly", s => s.get(id)); if (r) MEDIA.set(id, r); return r || null; } catch (e) { return null; }
}
async function mediaPut(rec) {   // true si le fichier est mémorisé dans le navigateur
  MEDIA.set(rec.id, rec);
  try { await idb("readwrite", s => s.put({ id: rec.id, name: rec.name, type: rec.type, blob: rec.blob })); return true; } catch (e) { return false; }
}
async function mediaGC() {   // supprime les fichiers qu'aucune zone n'utilise plus
  try {
    const used = new Set(zones.flatMap(z => [z.media, ...Object.values(z.looks).map(l => l.media)]));
    for (const k of await idb("readonly", s => s.getAllKeys())) if (!used.has(k)) await idb("readwrite", s => s.delete(k));
  } catch (e) {}
}

/* ---------------- Zone « Média » : vidéo, image ou caméra ---------------- */
class Media {
  constructor(z) { this.z = z; this.src = undefined; this.el = null; this.stream = null; this.state = "empty"; this.asked = 0; }
  dispose() {
    if (this.el && this.el.tagName === "VIDEO") { this.el.pause(); this.el.removeAttribute("src"); this.el.srcObject = null; }
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.el = null; this.stream = null;
  }
  load() {
    const id = this.z.media;
    this.dispose(); this.src = id; this.state = id ? "loading" : "empty"; this.asked = 0;
    if (!id) return;
    if (id === "camera") {
      if (!navigator.mediaDevices?.getUserMedia) { this.state = "nocam"; return; }
      navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }).then(s => {
        if (this.src !== id) { s.getTracks().forEach(t => t.stop()); return; }
        const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.srcObject = s;
        v.play().catch(() => {});
        this.stream = s; this.el = v; this.state = "ready";
      }).catch(() => { if (this.src === id) this.state = "nocam"; });
      return;
    }
    if (MEDIA.has(id)) this.attach(MEDIA.get(id));
    else if (ROLE === "control") mediaGet(id).then(r => { if (this.src !== id) return; if (r) this.attach(r); else this.state = "missing"; });
  }
  attach(rec) {
    if (!rec.url) rec.url = URL.createObjectURL(rec.blob);
    const id = rec.id;
    if ((rec.type || "").startsWith("image/")) {
      const im = new Image();
      im.onload = () => { if (this.src === id) { this.el = im; this.state = "ready"; } };
      im.onerror = () => { if (this.src === id) this.state = "bad"; };
      im.src = rec.url;
    } else {
      const v = document.createElement("video");
      v.loop = true; v.muted = true; v.playsInline = true; v.preload = "auto";
      v.onloadeddata = () => { if (this.src === id) { this.el = v; this.state = "ready"; } };
      v.onerror = () => { if (this.src === id) this.state = "bad"; };
      v.src = rec.url; v.play().catch(() => {});
    }
  }
  update() {}
  idle() { const el = this.el; if (el && el.tagName === "VIDEO" && !this.stream && !el.paused) el.pause(); }   // zone masquée : la vidéo s'arrête
  draw(g, w, h) {
    const z = this.z;
    if (z.media !== this.src) this.load();
    if (this.state === "loading" && ROLE === "output") {   // la sortie attend le fichier du contrôle
      if (MEDIA.has(this.src)) this.attach(MEDIA.get(this.src));
      else if (Date.now() - this.asked > 3000) { this.asked = Date.now(); send({ type: "needMedia", id: this.src }); }
    }
    const el = this.el;
    if (this.state !== "ready" || !el) { this.placeholder(g, w, h); return; }
    if (el.tagName === "VIDEO" && !this.stream) {
      el.playbackRate = clamp(z.speed, .25, 4);
      // le son ne sort que d'une fenêtre : la sortie si elle est ouverte, sinon le contrôle
      const ua = navigator.userActivation;
      el.muted = !(z.sound && (ROLE === "output" || !linked) && (!ua || ua.hasBeenActive));
      if (paused && !el.paused) el.pause();
      else if (!paused && el.paused) el.play().catch(() => {});
    }
    const iw = el.videoWidth || el.naturalWidth, ih = el.videoHeight || el.naturalHeight;
    if (!iw || !ih) return;
    let sx, sy;
    if (z.mfit === "stretch") { sx = w / iw; sy = h / ih; }
    else { const s = z.mfit === "contain" ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih); sx = sy = s; }
    const dw = iw * sx * z.size, dh = ih * sy * z.size;   // « Taille » sert de zoom
    g.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }
  placeholder(g, w, h) {
    if (document.body.classList.contains("show")) return;   // rien de projeté pendant le spectacle
    const msg = { empty: "Choisis une vidéo ou une image", loading: "Chargement du média…", nocam: "Caméra indisponible ou refusée",
      bad: "Format non lu par ce navigateur", missing: `Média introuvable ici : ${this.z.mname || "?"}` }[this.state] || "";
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = 2; g.setLineDash([10, 8]); g.strokeRect(4, 4, w - 8, h - 8); g.setLineDash([]);
    g.fillStyle = "rgba(255,255,255,.75)"; g.font = `${clamp(Math.min(w, h) * .06, 12, 28)}px system-ui`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(msg, w / 2, h / 2, w - 20);
  }
}
