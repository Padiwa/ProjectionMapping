/* Mapping vivant · Boucle de rendu (à charger en dernier : elle démarre l'appli) */
"use strict";

/* ---------------- Rendu ---------------- */
function drawGrid(g, w, h, z, t) {
  if (z.kind === "cube") {   // une mire par face, nommée, sur le patron
    const S = w / 2;
    for (const [lab, x, y] of [["Dessus", 0, 0], ["Gauche", 0, S], ["Droite", S, S]]) { g.save(); g.translate(x, y); gridFace(g, S, S, lab); g.restore(); }
    return;
  }
  g.strokeStyle = "#fff"; g.lineWidth = 1; g.globalAlpha = .8;
  const n = 8;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * h / n); g.lineTo(w, i * h / n); g.stroke();
  }
  g.strokeStyle = "#ffcf4a"; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) * .25, 0, TAU); g.stroke();
  g.fillStyle = "#ffcf4a"; g.font = `${Math.max(14, h * .07)}px system-ui`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(NAMES[z.type], w / 2, h / 2);
  g.font = `${Math.max(12, h * .045)}px system-ui`;
  g.fillText("haut", w / 2, h * .07); g.fillText("bas", w / 2, h * .93);
  g.globalAlpha = 1;
}
function feather(g, w, h, f) {
  if (f <= 0) return;
  const d = Math.min(w, h) * f;
  g.save(); g.globalCompositeOperation = "destination-out"; g.shadowBlur = 0;
  const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
  };
  edge(0, 0, d, 0, 0, 0, d, h); edge(w, 0, w - d, 0, w - d, 0, d, h);
  edge(0, 0, 0, d, 0, 0, w, d); edge(0, h, 0, h - d, 0, h - d, w, d);
  g.restore();
}
// Polygone : le contenu, dessiné dans la boîte englobante, est découpé par la forme, bords doux compris.
// Le masque n'est refait que si la forme, la taille ou les bords doux changent.
function polyMask(z, g) {
  const cv = g.canvas, key = `${z.cv.width}x${z.cv.height}|${z.feather}|${VW}x${VH}|${z.v.map(p => p.join()).join(";")}`;
  if (z.maskKey !== key) {
    z.maskKey = key;
    const m = z.maskCv || (z.maskCv = document.createElement("canvas")), W = z.cv.width, H = z.cv.height;
    m.width = W; m.height = H;
    const c = m.getContext("2d"), [bx, by, bw, bh] = z.bb, path = new Path2D();
    z.v.forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"]((x * VW - bx) * W / bw, (y * VH - by) * H / bh));
    path.closePath();
    c.fillStyle = "#fff"; c.fill(path);
    const r = z.feather * Math.min(W, H);
    if (r > .5) {   // bords doux : un trait flou retiré le long du contour, vers l'intérieur
      c.globalCompositeOperation = "destination-out"; c.filter = `blur(${r / 3}px)`;
      c.strokeStyle = "#000"; c.lineWidth = r * 1.4; c.lineJoin = "round"; c.stroke(path);
    }
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-in";
  g.drawImage(z.maskCv, 0, 0, cv.width, cv.height); g.restore();
}
let last = performance.now();
function frame(now) {
  // dt plafonné pour les animations ; real = temps réel (fondus, minuterie des scènes), même si la machine rame
  const real = Math.min(1, (now - last) / 1000), dt = Math.min(.05, real); last = now;
  const still = ROLE === "control" && linked && !preview;   // aperçu coupé : seuls les contours restent
  const rate = sceneFade > 0 ? real / sceneFade : 1;
  spinTick();   // l'horloge commune des objets 3D
  for (const z of zones) {
    // fondus : la zone va vers 1 (0 si masquée), les animations sortantes s'effacent
    const target = z.hidden ? 0 : 1;
    z.alpha = z.alpha < target ? Math.min(target, z.alpha + rate) : Math.max(target, z.alpha - rate);
    for (const gh of z.ghosts.slice()) { gh.a -= rate; if (gh.a <= 0) dropGhost(z, gh); }
    const g = z.g, w = z.w, h = z.h;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, w, h);
    if (grid) { if (!GL) z.cv.style.opacity = 1; drawGrid(g, w, h, z, z.t); if (z.kind === "poly") polyMask(z, g); continue; }
    if (still) continue;
    for (const gh of z.ghosts) {
      gh.g.setTransform(DPR, 0, 0, DPR, 0, 0); gh.g.clearRect(0, 0, gh.w, gh.h);
      if (!paused) { gh.t += dt; gh.anim.update(dt, gh.w, gh.h, gh.t); }
      gh.anim.draw(gh.g, gh.w, gh.h, gh.t);
      if (z.kind === "poly") polyMask(z, gh.g); else if (!GL) feather(gh.g, gh.w, gh.h, z.feather);
      if (!GL) gh.cv.style.opacity = gh.a;
    }
    if (!GL) z.cv.style.opacity = z.alpha;
    if (z.alpha <= 0) { z.anim.idle?.(); continue; }   // masquée : rien à calculer
    if (!paused) { z.t += dt; z.anim.update(dt, w, h, z.t); }
    z.anim.draw(g, w, h, z.t);
    if (z.kind === "poly") polyMask(z, g);
    else if (!GL) feather(g, w, h, z.feather);   // avec WebGL, les bords doux sont faits dans le shader
  }
  if (ROLE === "control") { sceneTick(real); diceTick(); }
  fg.setTransform(FXK, 0, 0, FXK, 0, 0);
  fg.clearRect(0, 0, VW, VH);
  if (elfCfg.on && plats().length && !still) {
    if (!paused) elfUpdate(dt);
    if (elf.zone) { drawSparks(fg); drawElf(fg); }
  }
  if (GL) compose();
  if (ROLE === "control") drawSource();
  if (ROLE === "control") syncOut();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
