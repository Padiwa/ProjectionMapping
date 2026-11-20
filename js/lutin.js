/* Mapping vivant · Lutin de Noël et ses perchoirs */
"use strict";

/* ---------------- Lutin de Noël ---------------- */
const fx = document.getElementById("fx"), fg = fx.getContext("2d");
let FXK = DPR;   // pixels de rendu par pixel d'écran : moins quand l'aperçu est zoomé
function sizeFx() {
  FXK = DPR / VZ;
  fx.width = Math.round(VW * FXK); fx.height = Math.round(VH * FXK);
  if (GL) { glc.width = fx.width; glc.height = fx.height; }
}
sizeFx();
const ELFKEY = "mapping-vivant-elf";
const ELF_DEFAULTS = { on: false, edge: "perches", size: 1, energy: 1 };
const elfCfg = Object.assign({}, ELF_DEFAULTS);
if (ROLE === "control") try { Object.assign(elfCfg, JSON.parse(localStorage.getItem(ELFKEY) || "{}")); } catch (e) {}
function saveElf() { if (ROLE === "output") return; try { localStorage.setItem(ELFKEY, JSON.stringify(elfCfg)); } catch (e) {} }
const elf = { zone: null, u: .5, face: 1, state: "idle", t: 1, sq: 0, walk: 0, wave: 0, waving: 0, to: .5, A: null, B: null, jt: 0, dur: 1, x: 0, y: 0, vx: 0, tilt: 0, time: 0, blink: 0 };
const sparks = [];
const elfH = () => Math.min(VW, VH) * .12 * elfCfg.size;
/* Perchoirs tracés à la main */
let drawMode = false, selPerch = null, perchDrag = null, drawing = null;
const perches = [];
const ppx = p => [p[0] * VW, p[1] * VH];
function makePerch(a, b) {
  const p = { isPerch: true, a: a.slice(), b: b.slice() };
  p.line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  svg.appendChild(p.line);
  p.hA = document.createElement("div"); p.hB = document.createElement("div");
  for (const [h, k] of [[p.hA, "a"], [p.hB, "b"]]) {
    h.className = "handle perch"; overlay.appendChild(h);
    h.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      selPerch = p; layoutPerches();
      perchDrag = { p, k, x: e.clientX, y: e.clientY, o: p[k].slice() };
      h.setPointerCapture(e.pointerId);
    });
  }
  perches.push(p); layoutPerch(p);
  return p;
}
function layoutPerch(p) {
  const A = ppx(p.a), B = ppx(p.b), s = p === selPerch;
  p.line.setAttribute("x1", A[0]); p.line.setAttribute("y1", A[1]);
  p.line.setAttribute("x2", B[0]); p.line.setAttribute("y2", B[1]);
  p.line.setAttribute("class", s ? "pline is-sel" : "pline");
  p.hA.style.left = A[0] + "px"; p.hA.style.top = A[1] + "px";
  p.hB.style.left = B[0] + "px"; p.hB.style.top = B[1] + "px";
  p.hA.classList.toggle("sel", s); p.hB.classList.toggle("sel", s);
}
function layoutPerches() { perches.forEach(layoutPerch); }
function removePerch(p) {
  p.line.remove(); p.hA.remove(); p.hB.remove();
  perches.splice(perches.indexOf(p), 1);
  if (selPerch === p) selPerch = null;
}
function savePerches() { elfCfg.perches = perches.map(p => ({ a: p.a, b: p.b })); saveElf(); if (ROLE === "control") elfUI(); }
(elfCfg.perches || []).forEach(p => makePerch(p.a, p.b));
stage.addEventListener("pointerdown", e => {
  if (!drawMode || document.body.classList.contains("show")) return;
  const pt = [(e.clientX - VX) / VW, (e.clientY - VY) / VH];
  selPerch = null;
  drawing = makePerch(pt, pt); selPerch = drawing; layoutPerches();
});
addEventListener("pointermove", e => {
  if (perchDrag) {
    const d = perchDrag;
    d.p[d.k] = [d.o[0] + (e.clientX - d.x) / VW, d.o[1] + (e.clientY - d.y) / VH];
    layoutPerch(d.p);
  } else if (drawing) {
    drawing.b = [(e.clientX - VX) / VW, (e.clientY - VY) / VH]; layoutPerch(drawing);
  }
});
function endPerch() {
  if (perchDrag) { perchDrag = null; savePerches(); }
  if (drawing) {
    const p = drawing; drawing = null;
    const A = ppx(p.a), B = ppx(p.b);
    if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 20) removePerch(p);
    else if (elfCfg.edge === "top" || elfCfg.edge === "bottom") {
      elfCfg.edge = "perches"; elfUI(); toast("Le lutin utilise maintenant tes perchoirs");
    }
    savePerches(); layoutPerches();
  }
}
addEventListener("pointerup", endPerch);
addEventListener("pointercancel", endPerch);
function plats() {   // le lutin ne se pose pas sur une zone masquée
  const m = elfCfg.edge, Z = zones.filter(z => !z.hidden);
  if (m === "perches") return perches.length ? perches : Z;
  if (m === "mixed") return Z.concat(perches);
  return Z;
}
// Point du bord où se tient le lutin. Sur une zone, le bord suit la grille de déformation (il peut être courbe).
function edgePt(z, u) {
  let at;
  if (z.isPerch) { const a = ppx(z.a), b = ppx(z.b); at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
  else if (z.kind === "cube") {   // sur le cube : le contour du dessus (ou du bas), en deux segments
    const P = (elfCfg.edge === "bottom" ? [4, 6, 5] : [1, 0, 2]).map(k => [z.v[k][0] * VW, z.v[k][1] * VH]);
    at = t => { const s2 = clamp(t, 0, 1) * 2, i = Math.min(1, Math.floor(s2)), r = s2 - i; return [lerp(P[i][0], P[i + 1][0], r), lerp(P[i][1], P[i + 1][1], r)]; };
  }
  else if (z.kind === "poly") {   // le côté le plus haut (ou le plus bas) parmi les côtés pas trop pentus
    const P = z.v.map(([x, y]) => [x * VW, y * VH]), E = P.map((p, k) => [p, P[(k + 1) % P.length]]);
    const flatE = E.filter(([a, b]) => Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1])), my = ([a, b]) => (a[1] + b[1]) / 2;
    const [a, b] = (flatE.length ? flatE : E).reduce((s, e) => (elfCfg.edge === "bottom" ? my(e) > my(s) : my(e) < my(s)) ? e : s);
    const [l, r] = a[0] <= b[0] ? [a, b] : [b, a];
    at = t => [lerp(l[0], r[0], t), lerp(l[1], r[1], t)];
  }
  else { const v = elfCfg.edge === "bottom" ? 1 : 0; at = t => warpPx(z, t, v); }
  const p = at(u), e1 = at(clamp(u - .01, 0, 1)), e2 = at(clamp(u + .01, 0, 1)), a = at(0), b = at(1);
  let ang = Math.atan2(e2[1] - e1[1], e2[0] - e1[0]);
  if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
  let len = 0, prev = a;
  for (let k = 1; k <= 12; k++) { const c = at(k / 12); len += Math.hypot(c[0] - prev[0], c[1] - prev[1]); prev = c; }
  return { x: p[0], y: p[1], ang, len, dx: b[0] - a[0] };
}
function emit(x, y, n, spread, up, cols) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), s = rand(.2, 1) * spread;
    sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, life: 1, dec: rand(.6, 1.3), c: pick(cols), r: rand(.6, 1.4), star: Math.random() < .5, rot: rand(0, TAU) });
  }
}
const GOLD = ["#ffd23f", "#fff6c9", "#ffffff", "#ffb347"], XMAS = ["#ffd23f", "#ffffff", "#e8303a", "#2fbf4a"];
function startJump() {
  const others = plats().filter(z => z !== elf.zone);
  const zt = others.length && Math.random() < .85 ? pick(others) : elf.zone;
  let u = rand(.2, .8);
  if (zt === elf.zone) u = clamp(elf.u + (Math.random() < .5 ? -1 : 1) * rand(.25, .45), .12, .88);
  elf.B = { zone: zt, u };
  const A = edgePt(elf.zone, elf.u), B = edgePt(zt, u);
  const dist = Math.hypot(B.x - A.x, B.y - A.y);
  elf.dur = (.55 + dist / Math.max(VW, VH) * 1.1) / Math.sqrt(elfCfg.energy);
  elf.state = "crouch"; elf.t = .22;
  elf.face = Math.sign(B.x - A.x) || elf.face;
}
function elfUpdate(dt) {
  const H = elfH(), E = elfCfg.energy;
  elf.time += dt;
  const P = plats();
  if (!P.includes(elf.zone)) {
    elf.zone = pick(P); elf.u = .5; elf.state = "idle"; elf.t = .6; elf.sq = .8;
    const p0 = edgePt(elf.zone, elf.u); elf.x = p0.x; elf.y = p0.y;
    emit(elf.x, elf.y - H * .5, 24, H * 2, H * .5, XMAS);
  }
  let p;
  switch (elf.state) {
    case "idle": {
      p = edgePt(elf.zone, elf.u);
      elf.t -= dt * E;
      if (elf.waving > 0) { elf.waving -= dt; elf.wave += dt * 12; }
      if (elf.t <= 0) {
        const r = Math.random();
        if (r < .15 && elf.waving <= 0) { elf.waving = 1.6; elf.t = 1.7; }
        else if (r < .3) { elf.state = "magic"; elf.t = 1.3; }
        else if (r < .55) { elf.state = "walk"; elf.to = rand(.15, .85); }
        else startJump();
      }
      break;
    }
    case "walk": {
      p = edgePt(elf.zone, elf.u);
      const d = elf.to - elf.u, sp = H * 1.2 * E / Math.max(p.len, 1);
      elf.face = Math.sign(p.dx * d) || elf.face;
      elf.u += Math.sign(d) * Math.min(Math.abs(d), sp * dt);
      elf.walk += dt * 11 * E;
      p = edgePt(elf.zone, elf.u);
      if (Math.abs(elf.to - elf.u) < 1e-4) { elf.state = "idle"; elf.t = rand(.6, 1.8); }
      break;
    }
    case "magic": {
      p = edgePt(elf.zone, elf.u);
      elf.t -= dt;
      if (Math.random() < dt * 30) emit(p.x + elf.face * H * .32, p.y - H * .78, 1, H * .9, H * .6, GOLD);
      if (elf.t <= 0) { elf.state = "idle"; elf.t = rand(.5, 1.2); }
      break;
    }
    case "crouch": {
      p = edgePt(elf.zone, elf.u);
      elf.t -= dt * E; elf.sq = lerp(elf.sq, .7, dt * 14);
      if (elf.t <= 0) { elf.state = "jump"; elf.jt = 0; elf.A = { x: p.x, y: p.y }; emit(p.x, p.y, 8, H * 1.2, 0, ["#ffffff"]); }
      break;
    }
    case "jump": {
      if (!P.includes(elf.B.zone)) elf.B = { zone: pick(P), u: .5 };
      elf.jt += dt / elf.dur;
      const k = Math.min(1, elf.jt), A = elf.A, B = edgePt(elf.B.zone, elf.B.u);
      const hgt = H * 1.2 + Math.hypot(B.x - A.x, B.y - A.y) * .3;
      p = { x: lerp(A.x, B.x, k), y: lerp(A.y, B.y, k) - 4 * k * (1 - k) * hgt, ang: 0 };
      elf.sq = lerp(elf.sq, k < .5 ? -.35 : -.12, dt * 10);
      if (Math.random() < dt * 40) emit(p.x, p.y - H * .4, 1, H * .4, -H * .1, XMAS);
      if (elf.jt >= 1) {
        elf.zone = elf.B.zone; elf.u = elf.B.u; elf.state = "idle"; elf.t = rand(.8, 2); elf.sq = .9;
        emit(B.x, B.y, 16, H * 1.6, H * .4, ["#ffffff", "#e8f6ff", "#ffd23f"]);
      }
      break;
    }
  }
  elf.vx = (p.x - elf.x) / Math.max(dt, 1e-3);
  elf.x = p.x; elf.y = p.y;
  elf.tilt = lerp(elf.tilt, elf.state === "jump" ? 0 : p.ang * .6, Math.min(1, dt * 8));
  if (elf.state === "idle" || elf.state === "walk" || elf.state === "magic") elf.sq = lerp(elf.sq, 0, Math.min(1, dt * 7));
  elf.blink -= dt; if (elf.blink < -3.5) elf.blink = rand(0, .5) + .15;
  for (const s of sparks) { s.vy += H * 1.2 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * s.dec; s.rot += dt * 3; }
  for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
}
function drawSparks(g) {
  const H = elfH();
  g.save(); g.globalCompositeOperation = "lighter";
  for (const s of sparks) {
    const r = H * .035 * s.r * (.4 + .6 * s.life);
    g.globalAlpha = Math.max(0, s.life); g.fillStyle = s.c;
    g.save(); g.translate(s.x, s.y); g.rotate(s.rot);
    g.beginPath();
    if (s.star) { for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .35 : r; const a = i * Math.PI / 4; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); }
    else g.arc(0, 0, r * .45, 0, TAU);
    g.fill(); g.restore();
  }
  g.restore();
}
function drawElf(g) {
  const u = elfH(), f = elf.face, st = elf.state;
  const air = st === "jump", walking = st === "walk";
  const sw = walking ? Math.sin(elf.walk) * .55 : 0;
  const breath = Math.sin(elf.time * 2.2) * .015;
  g.save();
  g.translate(elf.x, elf.y); g.rotate(elf.tilt);
  g.scale(1 + elf.sq * .22, 1 - elf.sq * .25 + breath);
  g.scale(f, 1);
  g.shadowColor = "rgba(255,240,200,.45)"; g.shadowBlur = u * .06;
  g.lineCap = "round"; g.lineJoin = "round";
  // jambes + chaussures
  const legs = air ? [[-1, -.5], [1, .35]] : [[-1, sw], [1, -sw]];
  for (const [side, a] of legs) {
    g.save(); g.translate(side * .055 * u, -.29 * u); g.rotate(a);
    const L = .27 * u, w = .055 * u;
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? "#ffffff" : "#e8303a"; g.fillRect(-w / 2, i * L / 6, w, L / 6 + .5); }
    g.translate(0, L); g.rotate(-a * .6);
    g.fillStyle = "#2fbf4a";
    g.beginPath(); g.moveTo(-w * .8, -w * .3);
    g.quadraticCurveTo(-w * .9, w * .9, w * 1.2, w * .6);
    g.quadraticCurveTo(w * 2.7, w * .4, w * 2.5, -w * .7);
    g.quadraticCurveTo(w * 2.0, -w * .05, w * 1.0, -w * .3);
    g.closePath(); g.fill();
    g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(w * 2.5, -w * .75, w * .3, 0, TAU); g.fill();
    g.restore();
  }
  // bras arrière
  const arm = (side, th) => {
    g.save(); g.translate(side * .11 * u, -.52 * u); g.rotate(-side * th);
    g.strokeStyle = "#27a83f"; g.lineWidth = .06 * u;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, .18 * u); g.stroke();
    g.fillStyle = "#ffd2b0"; g.beginPath(); g.arc(0, .215 * u, .036 * u, 0, TAU); g.fill();
    g.restore();
  };
  let back = .3 + breath * 4, front = .3 + breath * 4;
  if (walking) { back = .25 + sw * .6; front = .25 - sw * .6; }
  if (air) { back = 2.5; front = 2.5; }
  if (st === "crouch") { back = .9; front = .9; }
  if (st === "magic") front = 1.7 + Math.sin(elf.time * 18) * .12;
  if (elf.waving > 0 && st === "idle") front = 2.6 + Math.sin(elf.wave) * .4;
  arm(-1, back);
  // tunique
  g.fillStyle = "#2fbf4a";
  g.beginPath(); g.moveTo(-.12 * u, -.56 * u); g.lineTo(.12 * u, -.56 * u); g.lineTo(.19 * u, -.29 * u);
  for (let i = 1; i <= 6; i++) g.lineTo(.19 * u - i * (.38 * u / 6), (i % 2 ? -.235 : -.29) * u);
  g.closePath(); g.fill();
  g.shadowBlur = 0;
  g.fillStyle = "#7a4a22"; g.fillRect(-.16 * u, -.4 * u, .32 * u, .045 * u);
  g.strokeStyle = "#ffd23f"; g.lineWidth = .014 * u; g.strokeRect(-.03 * u, -.405 * u, .06 * u, .055 * u);
  g.fillStyle = "#ffd23f";
  for (const y of [-.47, -.33]) { g.beginPath(); g.arc(0, y * u, .014 * u, 0, TAU); g.fill(); }
  // col en pointes
  g.fillStyle = "#e8303a";
  g.beginPath(); g.moveTo(-.14 * u, -.56 * u);
  for (let i = 0; i <= 6; i++) g.lineTo(-.14 * u + i * (.28 * u / 6), (i % 2 ? -.5 : -.575) * u);
  g.lineTo(.14 * u, -.6 * u); g.lineTo(-.14 * u, -.6 * u); g.closePath(); g.fill();
  arm(1, front);
  // baguette magique
  if (st === "magic") {
    g.save(); g.translate(.11 * u, -.52 * u); g.rotate(-front);
    g.strokeStyle = "#ffffff"; g.lineWidth = .02 * u; g.beginPath(); g.moveTo(0, .2 * u); g.lineTo(0, .36 * u); g.stroke();
    g.fillStyle = "#ffd23f"; g.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? .02 * u : .05 * u, a = i * Math.PI / 5; g.lineTo(Math.cos(a) * rr, .38 * u + Math.sin(a) * rr); }
    g.fill(); g.restore();
  }
  // tête
  const hy = -.69 * u, hr = .13 * u;
  g.fillStyle = "#ffc49a";
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * hr * .8, hy - hr * .15); g.lineTo(s * hr * 1.95, hy - hr * .7); g.lineTo(s * hr * .8, hy + hr * .35); g.closePath(); g.fill(); }
  g.fillStyle = "#ffd2b0"; g.beginPath(); g.arc(0, hy, hr, 0, TAU); g.fill();
  g.fillStyle = "rgba(255,120,140,.7)";
  for (const x of [-.25, .62]) { g.beginPath(); g.arc(x * hr, hy + hr * .32, hr * .18, 0, TAU); g.fill(); }
  g.fillStyle = "#2a1a10";
  const eh = elf.blink > 0 ? .15 : 1;
  for (const x of [-.05, .45]) { g.beginPath(); g.ellipse(x * hr, hy - hr * .08, hr * .1, hr * .12 * eh, 0, 0, TAU); g.fill(); }
  g.fillStyle = "#ffab85"; g.beginPath(); g.arc(hr * .3, hy + hr * .14, hr * .13, 0, TAU); g.fill();
  g.strokeStyle = "#7a2e1a"; g.lineWidth = hr * .08;
  g.beginPath(); g.arc(hr * .2, hy + hr * .22, hr * .32, Math.PI * .2, Math.PI * .8); g.stroke();
  // bonnet
  const by = hy - hr * .7;
  const droop = clamp(Math.abs(elf.vx) / (u * 10), 0, .5) + (air ? .25 : 0);
  const tx = -.17 * u - droop * .12 * u + Math.sin(elf.time * 2) * .01 * u, ty = by - .3 * u + droop * .12 * u;
  g.shadowBlur = u * .05;
  g.fillStyle = "#e8303a";
  g.beginPath(); g.moveTo(-hr * 1.05, by);
  g.quadraticCurveTo(-hr * .5, by - .22 * u, tx, ty);
  g.quadraticCurveTo(hr * .4, by - .16 * u, hr * 1.05, by);
  g.closePath(); g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath(); g.ellipse(0, by, hr * 1.12, hr * .26, 0, 0, TAU); g.fill();
  g.beginPath(); g.arc(tx, ty, .045 * u, 0, TAU); g.fill();
  g.restore();
}
function elfUI() {
  const b = $("bElf"); press(b, elfCfg.on);
  b.textContent = elfCfg.on ? "Lutin activé" : "Activer le lutin";
  $("eEdge").value = elfCfg.edge; $("eSize").value = elfCfg.size; $("eEnergy").value = elfCfg.energy; syncOutputs();
  const n = perches.length;
  $("lutinMeta").textContent = (elfCfg.on ? "Activé" : "Désactivé") + (n ? `, ${n} perchoir${n > 1 ? "s" : ""}` : "");
}
$("bElf").onclick = () => { elfCfg.on = !elfCfg.on; saveElf(); elfUI(); };
$("eEdge").onchange = e => { elfCfg.edge = e.target.value; saveElf(); };
$("bDraw").onclick = () => {
  drawMode = !drawMode;
  document.body.classList.toggle("draw", drawMode);
  press($("bDraw"), drawMode);
  $("bDraw").textContent = drawMode ? "Terminer le tracé" : "Tracer un perchoir";
  if (drawMode) toast("Glisse sur l'écran pour tracer un perchoir");
};
$("bDelPerch").onclick = () => {
  if (!selPerch) { toast("Clique d'abord sur un carré rouge pour choisir le perchoir"); return; }
  removePerch(selPerch); savePerches(); layoutPerches();
};
$("eSize").oninput = e => { elfCfg.size = +e.target.value; saveElf(); };
$("eEnergy").oninput = e => { elfCfg.energy = +e.target.value; saveElf(); };
elfUI();
