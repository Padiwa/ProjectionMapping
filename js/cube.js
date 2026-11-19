/* Mapping vivant · Cube : faces, effets de volume, dé */
"use strict";

/* ---------------- Cube : trois faces liées ----------------
   Sommets vus du projecteur : 0 arrière-haut, 1 gauche-haut, 2 droite-haut, 3 avant-haut,
   4 gauche-bas, 5 droite-bas, 6 avant-bas. Le contenu est dessiné sur le patron déplié
   (un carré de 2 × 2 faces) : dessus en haut à gauche, face gauche en bas à gauche,
   face droite en bas à droite. Dessus et gauche se touchent par l'arête 1-3,
   gauche et droite par l'arête 3-6 : ce qui franchit ces arêtes passe d'une face à l'autre. */
const CUBE_V = [[.5, .22], [.36, .32], [.64, .32], [.5, .42], [.36, .66], [.64, .66], [.5, .76]];
const CUBE_FACES = [
  { k: "top", idx: [0, 2, 3, 1], rect: [0, 0, .5, .5] },
  { k: "left", idx: [1, 3, 6, 4], rect: [0, .5, .5, .5] },
  { k: "right", idx: [3, 2, 5, 6], rect: [.5, .5, .5, .5] }
];
// « net » : patron déplié, chaque face a sa case (effets de volume, mire, mode Patron).
// « screen » : vue du projecteur, l'animation couvre la silhouette du cube et passe par toutes les arêtes.
const CUBE_EFFECTS = new Set(["cubeEdges", "cubeLight", "cubeSeq", "cubeWire", "cubeFlip", "dice"]);
// la scène 3D est toujours en vue du projecteur : c'est depuis lui qu'elle est calculée
const cubeMode = z => grid || CUBE_EFFECTS.has(z.type) || (z.cmap === "net" && z.type !== "scene3d") ? "net" : "screen";
const cubeNet = w => { const S = w / 2; return [{ k: "top", x: 0, y: 0, s: S }, { k: "left", x: 0, y: S, s: S }, { k: "right", x: S, y: S, s: S }]; };
const CUBE_PAL = { nature: ["#ffd23f", "#ff8c42", "#fff1d0", "#ff5f6d"], neon: ["#29f0ff", "#ff3fd0", "#b4ff4f", "#7a6bff"], mono: ["#ffffff", "#e6e6e6"] };
const supportsCustom = type => type === "shader" || type === "scene3d" || CUBE_EFFECTS.has(type);   // ceux qui savent utiliser trois couleurs libres
const validCols = c => Array.isArray(c) && c.length === 3 && c.every(h => /^#[0-9a-f]{6}$/i.test(h));
const cubeCols = z => z.pal === "custom" && validCols(z.cols) ? z.cols : CUBE_PAL[z.pal] || CUBE_PAL.nature;
function perimPt(f, p, inset) {   // point du contour d'une face, p de 0 à 4 (un côté par unité)
  const s = f.s - 2 * inset, x0 = f.x + inset, y0 = f.y + inset, side = Math.floor(p) % 4, r = p - Math.floor(p);
  return side === 0 ? [x0 + r * s, y0] : side === 1 ? [x0 + s, y0 + r * s] : side === 2 ? [x0 + s - r * s, y0 + s] : [x0, y0 + s - r * s];
}

/* Arêtes lumineuses : des impulsions de lumière courent le long des arêtes */
class CubeEdges {
  constructor(z) { this.z = z; this.t = 0; }
  update(dt) { this.t += dt * this.z.speed; }
  draw(g, w) {
    const F = cubeNet(w), S = F[0].s, cols = cubeCols(this.z);
    const lw = Math.max(2, S * .022 * this.z.size), n = Math.max(1, Math.round(2 * this.z.dens));
    F.forEach((f, fi) => {
      g.globalAlpha = .22; g.strokeStyle = cols[fi % cols.length]; g.lineWidth = lw;
      g.strokeRect(f.x + lw / 2, f.y + lw / 2, S - lw, S - lw);
      for (let k = 0; k < n; k++) {
        const p = (((this.t * .3 + k / n + fi / 3) % 1) + 1) % 1 * 4;
        for (let j = 0; j < 16; j++) {
          const pt = perimPt(f, ((p - j * .025) % 4 + 4) % 4, lw / 2);
          g.globalAlpha = (1 - j / 16) * .95; g.fillStyle = cols[(fi + k) % cols.length];
          g.beginPath(); g.arc(pt[0], pt[1], lw * (1.5 - j / 20), 0, TAU); g.fill();
        }
      }
    });
    g.globalAlpha = 1;
  }
}

/* Lumière tournante : une lumière virtuelle tourne autour du cube, chaque face s'éclaire selon son orientation */
class CubeLight {
  constructor(z) { this.z = z; this.t = rand(0, TAU); }
  update(dt) { this.t += dt * .5 * this.z.speed; }
  draw(g, w) {
    const F = cubeNet(w), S = F[0].s, pal = this.z.pal;
    const az = this.t, el = .5 + .3 * Math.sin(this.t * .37);
    const L = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
    const N = { top: [0, 1, 0], left: [-Math.SQRT1_2, 0, Math.SQRT1_2], right: [Math.SQRT1_2, 0, Math.SQRT1_2] };
    const hue = { top: 0, left: 120, right: 240 };
    F.forEach((f, fi) => {
      const n = N[f.k], d = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
      const b = (.06 + .94 * Math.pow(d, 1.3)) * Math.min(1, .5 + .5 * this.z.dens);
      const base = pal === "custom" && validCols(this.z.cols) ? this.z.cols[fi] : pal === "neon" ? hsl2hex(((this.t * 30 + hue[f.k]) % 360 + 360) % 360, 1, .55) : pal === "mono" ? "#ffffff" : "#ffd9a0";
      const gr = g.createLinearGradient(f.x, f.y, f.x + S, f.y + S);
      gr.addColorStop(0, hexA(base, b)); gr.addColorStop(1, hexA(base, b * .55));
      g.fillStyle = gr; g.fillRect(f.x, f.y, S, S);
    });
  }
}

/* Faces en séquence : les faces s'allument tour à tour, puis ensemble, puis en sens inverse */
class CubeSeq {
  constructor(z) { this.z = z; this.t = 0; }
  update(dt) { this.t += dt * this.z.speed; }
  draw(g, w) {
    const F = cubeNet(w), S = F[0].s, cols = cubeCols(this.z);
    const beat = this.t * 1.6, step = Math.floor(beat), fr = beat - step, cycle = step % 8;
    F.forEach((f, i) => {
      const on = cycle < 3 ? cycle === i : cycle === 3 || cycle === 7 ? true : 6 - cycle === i;
      if (!on) return;
      g.globalAlpha = cycle === 7 ? 1 - fr : Math.sin(Math.PI * Math.min(1, fr * 1.15));
      g.fillStyle = cols[(step + i) % cols.length]; g.fillRect(f.x, f.y, S, S);
    });
    g.globalAlpha = 1;
  }
}

/* Fil de fer : une grille sur chaque face et une bande de lumière qui balaie le cube d'arrière en avant puis de haut en bas */
class CubeWire {
  constructor(z) { this.z = z; this.t = 0; }
  update(dt) { this.t += dt * this.z.speed; }
  draw(g, w) {
    const F = cubeNet(w), S = F[0].s, cols = cubeCols(this.z);
    const n = Math.max(2, Math.round(6 * this.z.dens)), lw = Math.max(1, S * .006 * this.z.size);
    g.strokeStyle = cols[0]; g.lineWidth = lw; g.globalAlpha = .4;
    g.beginPath();
    for (const f of F) for (let i = 0; i <= n; i++) {
      const o = i / n * S;
      g.moveTo(f.x + o, f.y); g.lineTo(f.x + o, f.y + S);
      g.moveTo(f.x, f.y + o); g.lineTo(f.x + S, f.y + o);
    }
    g.stroke();
    // la bande parcourt le patron de y = 0 (arrière du dessus) à y = 2S (bas des faces) : continue aux arêtes
    const Y = (this.t * .22 % 1) * 2 * S, hb = S * .06 * this.z.size;
    for (const f of F) {
      const y0 = Math.max(f.y, Y - hb), y1 = Math.min(f.y + S, Y + hb);
      if (y1 <= y0) continue;
      const gr = g.createLinearGradient(0, Y - hb, 0, Y + hb);
      gr.addColorStop(0, hexA(cols[1 % cols.length], 0)); gr.addColorStop(.5, hexA(cols[1 % cols.length], .95)); gr.addColorStop(1, hexA(cols[1 % cols.length], 0));
      g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(f.x, y0, S, y1 - y0);
    }
    g.globalAlpha = 1;
  }
}

/* Faces qui pivotent : chaque face semble tourner sur elle-même et change de couleur */
class CubeFlip {
  constructor(z) { this.z = z; this.t = 0; }
  update(dt) { this.t += dt * this.z.speed; }
  draw(g, w) {
    const F = cubeNet(w), S = F[0].s, cols = cubeCols(this.z);
    F.forEach((f, i) => {
      const local = this.t / 2.5 + i * .33, k = Math.floor(local), fr = local - k;
      const flip = fr < .75 ? 0 : (fr - .75) / .25, sc = Math.abs(Math.cos(flip * Math.PI));
      const c = (k + (flip > .5 ? 1 : 0) + i) % cols.length;
      g.save(); g.translate(f.x + S / 2, f.y + S / 2);
      if (i === 0) g.scale(1, sc); else g.scale(sc, 1);
      g.globalAlpha = .9; g.fillStyle = cols[c]; g.fillRect(-S / 2, -S / 2, S, S);
      g.globalAlpha = 1; g.strokeStyle = cols[(c + 1) % cols.length]; g.lineWidth = Math.max(2, S * .03 * this.z.size);
      const m = S * (.18 + .12 * Math.sin(this.t * 1.3 + i)); g.strokeRect(-S / 2 + m, -S / 2 + m, S - 2 * m, S - 2 * m);
      g.restore();
    });
  }
}

/* Dé : les trois faces visibles montrent leurs points, comme un vrai dé.
   Les valeurs viennent d'une orientation réelle d'un dé (faces opposées = 7, 1-2-3 dans le sens direct) :
   les trois faces visibles sont toujours un coin possible. Le tirage est fait par la fenêtre de contrôle et
   transmis avec l'heure du lancer, si bien que l'aperçu et le projecteur roulent et s'arrêtent ensemble. */
const DICE_PAL = { nature: ["#f6f2e9", "#d01c2a", "#3c3c3c"], neon: ["#10142a", "#29f0ff", "#ff3fd0"], mono: ["#ffffff", "#111111", "#8c8c8c"] };
const diceCols = z => z.pal === "custom" && validCols(z.cols) ? z.cols : DICE_PAL[z.pal] || DICE_PAL.nature;
const DICE_DIR = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 0, -1], [0, -1, 0]];   // faces 1 à 6 du dé posé droit
const DICE_PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
function diceThrow(r) {   // une orientation au hasard parmi les 24 : valeurs du dessus, de la face gauche (+z) et de la face droite (+x)
  const val = d => DICE_DIR.findIndex(e => e[0] === d[0] && e[1] === d[1] && e[2] === d[2]) + 1;
  const t = DICE_DIR[Math.floor(r() * 6)], perp = DICE_DIR.filter(d => d[0] * t[0] + d[1] * t[1] + d[2] * t[2] === 0);
  const l = perp[Math.floor(r() * 4)], rt = [t[1] * l[2] - t[2] * l[1], t[2] * l[0] - t[0] * l[2], t[0] * l[1] - t[1] * l[0]].map(v => v + 0);
  return [val(t), val(l), val(rt)];
}
const seeded = n => () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function sanitizeDice(o) {
  const d = o && typeof o === "object" ? o : {}, okv = Array.isArray(d.vals) && d.vals.length === 3 && d.vals.every(v => Number.isInteger(v) && v >= 1 && v <= 6);
  return { vals: okv ? d.vals.slice() : [1, 2, 3], rots: Array.isArray(d.rots) && d.rots.length === 3 ? d.rots.map(v => (Number.isInteger(v) ? ((v % 4) + 4) % 4 : 0)) : [0, 0, 0],
    seed: Number.isInteger(d.seed) ? d.seed : 1, at: Number.isFinite(d.at) ? d.at : 0, auto: [0, 5, 10, 20, 60].includes(d.auto) ? d.auto : 0 };
}
const diceDur = z => 2000 / clamp(z.speed || 1, .25, 4);
class Dice {
  constructor(z) { this.z = z; }
  update() {}
  face(g, f, v, rot, cols, sc, shade) {   // une face : fond, arêtes, points ; sc = écrasement pendant un basculement
    const S = f.s, size = clamp(this.z.size, .5, 1.6);
    g.save(); g.translate(f.x + S / 2, f.y + S / 2);
    if (f.k === "top") g.scale(1, sc); else g.scale(sc, 1);
    g.fillStyle = cols[0]; g.fillRect(-S / 2, -S / 2, S, S);
    const lw = S * .04; g.strokeStyle = cols[2]; g.lineWidth = lw; g.strokeRect(-S / 2 + lw / 2, -S / 2 + lw / 2, S - lw, S - lw);
    g.rotate(rot * Math.PI / 2);
    const d = S * .26, rp = S * .085 * size * (v === 1 ? 1.35 : 1);
    g.fillStyle = cols[1];
    for (const [x, y] of DICE_PIPS[v]) { g.beginPath(); g.arc(x * d, y * d, rp, 0, TAU); g.fill(); }
    if (shade > 0) { g.fillStyle = `rgba(0,0,0,${shade})`; g.fillRect(-S, -S, 2 * S, 2 * S); }
    g.restore();
  }
  draw(g, w) {
    const F = cubeNet(w), cols = diceCols(this.z), D = this.z.dice || sanitizeDice(null);
    const dur = diceDur(this.z), p = D.at ? (Date.now() - D.at) / dur : 1;
    if (p >= 1 || p < 0) {
      F.forEach((f, i) => this.face(g, f, D.vals[i], D.rots[i], cols, 1, 0));
      const land = (Date.now() - D.at - dur) / 400;   // petit éclat à l'arrêt
      if (D.at && land >= 0 && land < 1) { g.globalAlpha = .35 * (1 - land); g.fillStyle = cols[1]; F.forEach(f => g.fillRect(f.x, f.y, f.s, f.s)); g.globalAlpha = 1; }
      return;
    }
    // le dé roule : des faces au hasard (les mêmes dans chaque fenêtre), de plus en plus lentement
    const N = 10, phi = N * (1 - Math.pow(1 - p, 2.2)), k = Math.min(N, Math.floor(phi)), fr = phi - k;
    const at = j => (j >= N ? { vals: D.vals, rots: D.rots } : (r => ({ vals: diceThrow(r), rots: [0, 1, 2].map(() => Math.floor(r() * 4)) }))(seeded(D.seed * 31 + j)));
    const cur = at(k), next = at(k + 1);
    F.forEach((f, i) => {
      const lag = i * .12, x = clamp((fr - .55 - lag * .3) / .4, 0, 1), sc = k >= N ? 1 : Math.abs(Math.cos(x * Math.PI));
      const st = x > .5 && k < N ? next : cur;
      this.face(g, f, st.vals[i], st.rots[i], cols, Math.max(.04, sc), (1 - sc) * .45);
    });
  }
}

/* Mire d'une face du cube (calage) */
function gridFace(g, w, h, label) {
  g.strokeStyle = "#fff"; g.lineWidth = 1; g.globalAlpha = .8;
  const n = 8;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * h / n); g.lineTo(w, i * h / n); g.stroke();
  }
  g.strokeStyle = "#ffcf4a"; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) * .25, 0, TAU); g.stroke();
  g.fillStyle = "#ffcf4a"; g.font = `${Math.max(14, h * .07)}px system-ui`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(label, w / 2, h / 2);
  g.font = `${Math.max(12, h * .045)}px system-ui`;
  g.fillText("haut", w / 2, h * .07); g.fillText("bas", w / 2, h * .93);
  g.globalAlpha = 1;
}
