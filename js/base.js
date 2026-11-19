/* Mapping vivant · Outils communs (calculs, couleurs) et palettes des animations */
"use strict";

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, def, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : def);   // un nombre lu dans une sauvegarde : borné, sinon la valeur par défaut
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const easeOutBack = t => { t = clamp(t, 0, 1); const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

/* ---------------- Palettes ---------------- */
const PAL = {
  birds: {
    nature: ["#ffffff", "#ffe9c4", "#cfe8ff", "#ffd2a8"],
    neon:   ["#4ff0ff", "#ff4fd8", "#b4ff4f", "#ffe14f"],
    mono:   ["#ffffff"]
  },
  fish: {
    nature: [["#ff7a1a", "#ffffff"], ["#ffffff", "#e8352b"], ["#ffcc33", "#ff7a1a"], ["#f2f2f2", "#222"], ["#ff5a2a", "#111"]],
    neon:   [["#29f0ff", "#ff3fd0"], ["#9dff3a", "#29f0ff"], ["#ff3fd0", "#ffe14f"], ["#7a6bff", "#29f0ff"]],
    mono:   [["#ffffff", "#bbbbbb"]]
  },
  flowers: {
    nature: [["#ff6f91", "#ffd86b"], ["#ffffff", "#ffcf3a"], ["#b57bff", "#fff1a8"], ["#ff8c42", "#7a2e00"], ["#ff3b5c", "#ffe08a"], ["#7fd4ff", "#ffffff"]],
    neon:   [["#ff3fd0", "#29f0ff"], ["#29f0ff", "#ff3fd0"], ["#b4ff4f", "#ff3fd0"], ["#ffe14f", "#7a6bff"]],
    mono:   [["#ffffff", "#ffffff"]]
  },
  stem: { nature: "#5fbf5a", neon: "#4fff9a", mono: "#dddddd" },
  butterflies: {
    nature: [["#ff9a1f", "#fff3c4"], ["#4fb3ff", "#e8f6ff"], ["#ffe14f", "#ff7a1a"], ["#ff5fa2", "#ffffff"], ["#b57bff", "#ffe14f"]],
    neon:   [["#29f0ff", "#ff3fd0"], ["#ff3fd0", "#ffe14f"], ["#b4ff4f", "#29f0ff"], ["#7a6bff", "#ff3fd0"]],
    mono:   [["#ffffff", "#9a9a9a"]]
  },
  jelly: {
    nature: [["#ff9ec7", "#ffd6ea"], ["#8fd3ff", "#d8f1ff"], ["#c7a6ff", "#efe3ff"], ["#ffb38a", "#ffe6d6"]],
    neon:   [["#29f0ff", "#ff3fd0"], ["#ff3fd0", "#29f0ff"], ["#b4ff4f", "#29f0ff"]],
    mono:   [["#ffffff", "#d0d0d0"]]
  },
  fire: { nature: ["#d8ff5a", "#fff27a", "#b8ff3a", "#ffe066"], neon: ["#29f0ff", "#ff3fd0", "#b4ff4f"], mono: ["#ffffff"] },
  petals: { nature: ["#ffc4d6", "#ffb0c8", "#fff0f4", "#ff9fbf"], neon: ["#ff3fd0", "#29f0ff", "#ffe14f", "#b4ff4f"], mono: ["#ffffff"] }
};
const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const spriteCache = {};
function glowSprite(c) {
  if (spriteCache[c]) return spriteCache[c];
  const cv = document.createElement("canvas"); cv.width = cv.height = 64;
  const g = cv.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, hexA(c, 1)); gr.addColorStop(.15, hexA(c, .55)); gr.addColorStop(.45, hexA(c, .12)); gr.addColorStop(1, hexA(c, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return spriteCache[c] = cv;
}
const pick = a => a[(Math.random() * a.length) | 0];
