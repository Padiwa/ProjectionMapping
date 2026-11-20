/* Mapping vivant · Zones : géométrie, grille de déformation, rendu WebGL, création et poignées */
"use strict";

/* ---------------- Homographie (CSS matrix3d) ---------------- */
function adj(m) { return [m[4]*m[8]-m[5]*m[7], m[2]*m[7]-m[1]*m[8], m[1]*m[5]-m[2]*m[4], m[5]*m[6]-m[3]*m[8], m[0]*m[8]-m[2]*m[6], m[2]*m[3]-m[0]*m[5], m[3]*m[7]-m[4]*m[6], m[1]*m[6]-m[0]*m[7], m[0]*m[4]-m[1]*m[3]]; }
function mm(a, b) { const c = Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += a[3*i+k] * b[3*k+j]; c[3*i+j] = s; } return c; }
function mv(m, v) { return [m[0]*v[0]+m[1]*v[1]+m[2]*v[2], m[3]*v[0]+m[4]*v[1]+m[5]*v[2], m[6]*v[0]+m[7]*v[1]+m[8]*v[2]]; }
function basis(p) { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1]; const v = mv(adj(m), [p[3][0], p[3][1], 1]); return mm(m, [v[0],0,0, 0,v[1],0, 0,0,v[2]]); }
function proj(src, dst) { const t = mm(basis(dst), adj(basis(src))); for (let i = 0; i < 9; i++) t[i] /= t[8]; return t; }
function matrix3d(w, h, q) { // q: TL, TR, BR, BL en pixels
  const t = proj([[0,0],[w,0],[0,h],[w,h]], [q[0], q[1], q[3], q[2]]);
  return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`;
}

/* ---------------- Scène : rôle de la fenêtre, taille et zoom de l'aperçu ---------------- */
const stage = document.getElementById("stage"), svg = document.getElementById("svg"), overlay = document.getElementById("overlay");
// "control" : fenêtre avec l'interface ; "output" (?output) : la scène seule, pour le projecteur
const ROLE = new URLSearchParams(location.search).has("output") ? "output" : "control";
if (ROLE === "output") document.body.classList.add("output");
// Taille et position de la scène. Côté contrôle relié à une sortie, la scène prend le format du projecteur.
let VW = window.innerWidth, VH = window.innerHeight, VX = 0, VY = 0, outAspect = null;
// zoom de l'aperçu (panneau Sortie seulement) : VZ est le zoom appliqué, 1 en spectacle et en calage plein écran
let viewZoom = 1, viewPan = { x: 0, y: 0 }, VZ = 1, baseRect = null;
function fitStage() {
  let w = window.innerWidth, h = window.innerHeight, x = 0, y = 0;
  // Contrôle avec ses panneaux : la scène est un aperçu dans le panneau Sortie, au format de l'écran final
  // (le projecteur s'il est relié, sinon cet écran). En spectacle ou en calage plein écran : toute la fenêtre.
  const cls = document.body.classList, ob = document.getElementById("outBody");
  const panes = ROLE === "control" && !cls.contains("show") && !cls.contains("cal") && ob && ob.getClientRects().length;
  const asp = outAspect || (panes ? screen.width / screen.height : null);
  if (panes) { const r = ob.getBoundingClientRect(); x = r.left + 12; y = r.top + 12; w = Math.max(40, r.width - 24); h = Math.max(40, r.height - 24); }
  if (asp) {
    let ox = x, oy = y;
    if (w / h > asp) { const nw = h * asp; ox += (w - nw) / 2; w = nw; }
    else { const nh = w / asp; oy += (h - nh) / 2; h = nh; }
    x = ox; y = oy;
  }
  let clip = null;
  VZ = 1;
  if (panes) {
    clip = ob.getBoundingClientRect(); baseRect = { x, y, w, h };
    if (viewZoom > 1) {
      VZ = viewZoom;
      const cx = x + w / 2 + viewPan.x, cy = y + h / 2 + viewPan.y;
      w *= VZ; h *= VZ; x = cx - w / 2; y = cy - h / 2;
    }
  }
  VW = Math.round(w); VH = Math.round(h); VX = Math.round(x); VY = Math.round(y);
  // zoomée, la scène dépasse du panneau Sortie : on la découpe à ses bords (la découpe arrête aussi les clics)
  const cp = clip ? `inset(${clip.top - VY}px ${VX + VW - clip.right}px ${VY + VH - clip.bottom}px ${clip.left - VX}px)` : "";
  for (const el of [stage, overlay]) Object.assign(el.style, { left: VX + "px", top: VY + "px", width: VW + "px", height: VH + "px", clipPath: cp });
}
fitStage();
const KEY = "mapping-vivant-v1";
// Propriétés d'une zone qui sont sauvegardées, exportées, dupliquées et envoyées à la sortie
const ZKEYS = ["type", "pal", "dens", "speed", "size", "feather", "fit", "q", "warp", "media", "mname", "mfit", "sound", "name", "hidden", "looks", "kind", "v", "shader", "cmap", "cols", "link", "s3d", "dice", "solid"];
const zoneData = z => Object.fromEntries(ZKEYS.map(k => [k, z[k]]));
const isPt = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const validWarp = w => !!w && Number.isInteger(w.nx) && Number.isInteger(w.ny) && w.nx >= 2 && w.nx <= 6 && w.ny >= 2 && w.ny <= 6 &&
  Array.isArray(w.d) && w.d.length === w.ny && w.d.every(r => Array.isArray(r) && r.length === w.nx && r.every(isPt));
const validCube = o => Array.isArray(o.v) && o.v.length === 7 && o.v.every(isPt);
// Polygone : de 3 à POLY_MAX sommets, dans l'ordre du contour
const POLY_MAX = 24;
const validPoly = v => Array.isArray(v) && v.length >= 3 && v.length <= POLY_MAX && v.every(isPt);
const nCorners = z => z.kind === "cube" ? 7 : z.kind === "poly" ? z.v.length : 4;   // la poignée ✥ suit les sommets
const ptsOf = z => z.kind === "flat" ? z.q : z.v;   // les points que l'on cale
const validZone = o => !!o && !!ANIMS[o.type] && Array.isArray(o.q) && o.q.length === 4 && o.q.every(isPt) && (o.kind !== "cube" || validCube(o)) && (o.kind !== "poly" || validPoly(o.v));
let zones = [], sel = null, selCorner = -1, selPt = null, grid = false, paused = false;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
let uid = 1;

/* ---------------- Grille de déformation ----------------
   Chaque zone garde ses 4 coins (q), qui définissent une perspective (homographie).
   Les autres points de la grille (z.warp.d[j][i]) sont des décalages par rapport à cette
   perspective, interpolés en Catmull-Rom (la surface passe exactement par chaque point).
   Sans décalage on retrouve la perspective des 4 coins ; si on bouge les coins, la déformation suit. */
const flatWarp = (nx, ny) => ({ nx, ny, d: Array.from({ length: ny }, () => Array.from({ length: nx }, () => [0, 0])) });
const cloneWarp = w => ({ nx: w.nx, ny: w.ny, d: w.d.map(r => r.map(p => p.slice())) });
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3); }
function offsetAt(W, u, v) {
  const { nx, ny, d } = W;
  if (nx < 3 && ny < 3) return [0, 0];
  const fx = u * (nx - 1), fy = v * (ny - 1);
  const i = clamp(Math.floor(fx), 0, nx - 2), j = clamp(Math.floor(fy), 0, ny - 2), tx = fx - i, ty = fy - j;
  const at = (a, b, k) => d[clamp(b, 0, ny - 1)][clamp(a, 0, nx - 1)][k];
  const out = [0, 0];
  for (let k = 0; k < 2; k++) {
    const r = [-1, 0, 1, 2].map(o => cr(at(i - 1, j + o, k), at(i, j + o, k), at(i + 1, j + o, k), at(i + 2, j + o, k), tx));
    out[k] = cr(r[0], r[1], r[2], r[3], ty);
  }
  return out;
}
const homog = q => proj([[0, 0], [1, 0], [0, 1], [1, 1]], [q[0], q[1], q[3], q[2]]);
function warpN(z, u, v) {   // point (u, v) de la zone → position normalisée sur la scène
  const r = mv(z.H, [u, v, 1]), o = offsetAt(z.warp, u, v);
  return [r[0] / r[2] + o[0], r[1] / r[2] + o[1]];
}
const warpPx = (z, u, v) => { const p = warpN(z, u, v); return [p[0] * VW, p[1] * VH]; };
const isCorner = (W, i, j) => (i === 0 || i === W.nx - 1) && (j === 0 || j === W.ny - 1);
function buildPtHandles(z) {   // une poignée par point de grille (hors coins)
  (z.pts || []).forEach(p => p.el.remove());
  z.pts = [];
  const W = z.warp;
  for (let j = 0; j < W.ny; j++) for (let i = 0; i < W.nx; i++) {
    if (isCorner(W, i, j)) continue;
    const el = document.createElement("div"); el.className = "handle pt";
    overlay.appendChild(el);
    const pt = { i, j };
    el.addEventListener("pointerdown", e => startDrag(e, z, pt));
    z.pts.push({ i, j, el });
  }
}
function setWarp(z, nx, ny) {   // change la finesse de la grille en gardant la forme actuelle
  const old = z.warp, W = flatWarp(nx, ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    if (!isCorner(W, i, j)) W.d[j][i] = offsetAt(old, i / (nx - 1), j / (ny - 1));
  z.warp = W; buildPtHandles(z); layout(z);
}

/* ---------------- Rendu WebGL ----------------
   Chaque zone est dessinée dans son canvas 2D, puis plaquée comme texture sur un maillage
   fin (MESH × MESH) qui suit la grille. Sans WebGL : repli sur le CSS matrix3d (4 coins seulement). */
const MESH = 32;
const glc = document.getElementById("gl");
const GL = (() => {
  try {
    const g = glc.getContext("webgl", { alpha: false, antialias: true });
    if (!g) return null;
    const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
    const pr = g.createProgram();
    // p : position écran, t : coordonnée dans l'image, gq : coordonnée dans la grille (sert aux bords doux)
    g.attachShader(pr, sh(g.VERTEX_SHADER, "attribute vec2 p;attribute vec2 t;attribute vec2 gq;uniform vec2 res;varying vec2 vt;varying vec2 vg;void main(){vt=t;vg=gq;vec2 c=p/res*2.0-1.0;gl_Position=vec4(c.x,-c.y,0.0,1.0);}"));
    // bords doux calculés le long du contour (courbe) de la zone, en fraction du plus petit côté
    g.attachShader(pr, sh(g.FRAGMENT_SHADER, "precision mediump float;varying vec2 vt;varying vec2 vg;uniform sampler2D tex;uniform vec2 fs;uniform float fe;uniform float ua;void main(){vec2 e=min(vg,1.0-vg)*fs;float a=fe>0.0?clamp(e.x/fe,0.0,1.0)*clamp(e.y/fe,0.0,1.0):1.0;gl_FragColor=texture2D(tex,vt)*a*ua;}"));
    g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr));
    g.useProgram(pr);
    const idx = [];
    for (let j = 0; j < MESH; j++) for (let i = 0; i < MESH; i++) { const a = j * (MESH + 1) + i, b = a + 1, c = a + MESH + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), g.STATIC_DRAW);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    return { g, n: idx.length, aP: g.getAttribLocation(pr, "p"), aT: g.getAttribLocation(pr, "t"), aG: g.getAttribLocation(pr, "gq"),
      uRes: g.getUniformLocation(pr, "res"), uFs: g.getUniformLocation(pr, "fs"), uFe: g.getUniformLocation(pr, "fe"), uA: g.getUniformLocation(pr, "ua") };
  } catch (e) { console.warn("WebGL indisponible : déformation limitée aux 4 coins.", e); return null; }
})();
if (!GL) { glc.remove(); document.querySelector('[data-add="cube"]').hidden = true; }
if (!SHR) { document.querySelector('[data-add="shader"]').hidden = true; document.querySelector('#cType option[value="shader"]').hidden = true; }
function compose() {
  const { g, aP, aT, aG, uRes, uFs, uFe, uA, n } = GL;
  const newTex = () => {
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    return t;
  };
  const paint = (tex, cv, a) => {
    g.uniform1f(uA, a); g.bindTexture(g.TEXTURE_2D, tex);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, cv);
    g.drawElements(g.TRIANGLES, n, g.UNSIGNED_SHORT, 0);
  };
  g.viewport(0, 0, glc.width, glc.height);
  g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT);
  g.uniform2f(uRes, VW, VH);
  for (const z of zones) {
    const a = grid ? 1 : z.alpha;
    if (a <= 0 && (grid || !z.ghosts.length)) continue;   // zone masquée dans cette scène
    if (z.kind === "cube") {
      if (!z.cvbos) { z.cvbos = { net: [0, 1, 2].map(() => g.createBuffer()), screen: [0, 1, 2].map(() => g.createBuffer()) }; z.meshDirty = true; }
      if (z.meshDirty) {
        const bb = z.bb;
        z.faces.forEach((f, fi) => {
          const net = new Float32Array((MESH + 1) * (MESH + 1) * 6), scr = new Float32Array(net.length);
          let k = 0;
          for (let j = 0; j <= MESH; j++) for (let i = 0; i <= MESH; i++) {
            const u = i / MESH, v = j / MESH, r = mv(f.H, [u, v, 1]), x = r[0] / r[2] * VW, y = r[1] / r[2] * VH;
            net[k] = scr[k] = x; net[k + 1] = scr[k + 1] = y;
            net[k + 2] = f.rect[0] + u * f.rect[2]; net[k + 3] = f.rect[1] + v * f.rect[3];
            scr[k + 2] = (x - bb[0]) / bb[2]; scr[k + 3] = (y - bb[1]) / bb[3];
            net[k + 4] = scr[k + 4] = u; net[k + 5] = scr[k + 5] = v;
            k += 6;
          }
          g.bindBuffer(g.ARRAY_BUFFER, z.cvbos.net[fi]); g.bufferData(g.ARRAY_BUFFER, net, g.DYNAMIC_DRAW);
          g.bindBuffer(g.ARRAY_BUFFER, z.cvbos.screen[fi]); g.bufferData(g.ARRAY_BUFFER, scr, g.DYNAMIC_DRAW);
        });
        z.meshDirty = false;
      }
      g.uniform2f(uFs, 1, 1); g.uniform1f(uFe, 0);   // arêtes franches : pas de bords doux
      const layers = (grid ? [] : z.ghosts.map(gh => [gh, gh.a])).concat(a > 0 ? [[z, a]] : []);
      for (const [L, al] of layers) {
        if (!L.tex) L.tex = newTex();
        g.bindTexture(g.TEXTURE_2D, L.tex);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, L.cv);   // envoyée une fois pour les trois faces
        g.uniform1f(uA, al);
        for (const [fi, b] of z.cvbos[L.cmode || z.cmode].entries()) {
          if (!z.faces[fi].ok) continue;   // face aux coins croisés : on ne la dessine pas
          g.bindBuffer(g.ARRAY_BUFFER, b);
          g.enableVertexAttribArray(aP); g.vertexAttribPointer(aP, 2, g.FLOAT, false, 24, 0);
          g.enableVertexAttribArray(aT); g.vertexAttribPointer(aT, 2, g.FLOAT, false, 24, 8);
          g.enableVertexAttribArray(aG); g.vertexAttribPointer(aG, 2, g.FLOAT, false, 24, 16);
          g.drawElements(g.TRIANGLES, n, g.UNSIGNED_SHORT, 0);
        }
      }
      continue;
    }
    if (!z.tex) z.tex = newTex();
    if (!z.vbo) { z.vbo = g.createBuffer(); z.meshDirty = true; }
    g.bindBuffer(g.ARRAY_BUFFER, z.vbo);
    if (z.meshDirty) {   // maillage recalculé seulement quand la zone bouge
      // « Déformée » : l'image entière est étirée sur la grille.
      // « Découpée » : l'image garde ses proportions, la forme ne fait que la découper.
      const a = new Float32Array((MESH + 1) * (MESH + 1) * 6), cut = z.fit === "cut", bb = z.bb;
      let k = 0;
      for (let j = 0; j <= MESH; j++) for (let i = 0; i <= MESH; i++) {
        const u = i / MESH, v = j / MESH, p = warpPx(z, u, v);
        a[k++] = p[0]; a[k++] = p[1];
        a[k++] = cut ? (p[0] - bb[0]) / bb[2] : u; a[k++] = cut ? (p[1] - bb[1]) / bb[3] : v;
        a[k++] = u; a[k++] = v;
      }
      g.bufferData(g.ARRAY_BUFFER, a, g.DYNAMIC_DRAW); z.meshDirty = false;
    }
    g.enableVertexAttribArray(aP); g.vertexAttribPointer(aP, 2, g.FLOAT, false, 24, 0);
    g.enableVertexAttribArray(aT); g.vertexAttribPointer(aT, 2, g.FLOAT, false, 24, 8);
    g.enableVertexAttribArray(aG); g.vertexAttribPointer(aG, 2, g.FLOAT, false, 24, 16);
    const m = Math.max(1, Math.min(z.sw, z.sh));
    g.uniform2f(uFs, z.sw / m, z.sh / m); g.uniform1f(uFe, grid || z.kind === "poly" ? 0 : z.feather);   // polygone : bords doux dans son masque
    if (!z.convex) continue;   // coins croisés : rien plutôt qu'une image qui part à l'infini
    if (!grid) for (const gh of z.ghosts) { if (!gh.tex) gh.tex = newTex(); paint(gh.tex, gh.cv, gh.a); }   // fondu : l'ancien contenu s'efface
    if (a > 0) paint(z.tex, z.cv, a);
  }
}

/* ---------------- Zones : création, poignées, mise en page ---------------- */
const SVGNS = "http://www.w3.org/2000/svg";
function makeZone(o) {
  const z = Object.assign({ id: uid++, type: "birds", pal: "nature", dens: 1, speed: 1, size: 1, feather: .08, fit: "warp", name: "", hidden: false,
    media: null, mname: "", mfit: "cover", sound: false,
    q: [[.3, .3], [.7, .3], [.7, .7], [.3, .7]] }, o);
  z.q = z.q.map(p => p.slice());
  z.kind = o.kind === "cube" && validCube(o) ? "cube" : o.kind === "poly" && validPoly(o.v) ? "poly" : "flat";
  if (z.kind !== "flat") z.v = o.v.map(p => p.slice()); else delete z.v;
  z.cmap = z.kind === "cube" && o.cmap === "net" ? "net" : "screen";
  z.cols = validCols(o.cols) ? o.cols.map(h => h.toLowerCase()) : null;
  if (z.pal === "custom" && !(supportsCustom(z.type) && z.cols)) z.pal = "nature";
  // face d'un cube séparé : ses coins restent liés à ceux des deux autres faces
  z.link = z.kind === "flat" && o.link && typeof o.link.g === "string" && [0, 1, 2].includes(o.link.f) ? { g: o.link.g, f: o.link.f } : null;   // vue du projecteur sauf choix explicite du patron
  z.warp = z.kind === "flat" && validWarp(o.warp) ? cloneWarp(o.warp) : flatWarp(2, 2);
  for (const [k, v] of [["dens", 1], ["speed", 1], ["size", 1], ["feather", .08]]) if (!Number.isFinite(z[k])) z[k] = v;
  if (z.fit !== "cut" || z.kind === "poly") z.fit = "warp";   // polygone : le contenu remplit la boîte englobante, la forme le découpe
  if (!["cover", "contain", "stretch"].includes(z.mfit)) z.mfit = "cover";
  // un code vide ou absent reprend celui du shader de la bibliothèque dont il vient
  const sh = z.shader, own = sh && typeof sh.src === "string" && sh.src.trim() && sh.src.length < 40000 ? sh.src : null;
  const src = own || (sh && SHADERS[sh.id] ? SHADERS[sh.id].src : sh && SHADERS[sh.base] ? SHADERS[sh.base].src : null);
  z.shader = sh && src
    ? { id: own ? String(sh.id || "custom") : SHADERS[sh.id] ? sh.id : sh.base, base: SHADERS[sh.base] ? sh.base : SHADERS[sh.id] ? sh.id : SH_DEFAULT, src, params: sh.params && typeof sh.params === "object" ? { ...sh.params } : {} }
    : null;
  if (z.type === "shader") ensureShader(z);
  z.s3d = sanitizeS3d(o.s3d);
  z.solid = sanitizeSolid(o.solid);
  z.dice = sanitizeDice(o.dice);
  if (typeof z.media !== "string") z.media = null;
  z.mname = String(z.mname || ""); z.sound = !!z.sound; z.name = String(z.name || "").slice(0, 40);
  z.hidden = !!z.hidden; z.looks = sanitizeLooks(o.looks); z.alpha = z.hidden ? 0 : 1; z.ghosts = [];
  z.cv = document.createElement("canvas"); z.cv.className = "zone";
  if (!GL) stage.appendChild(z.cv);
  z.g = z.cv.getContext("2d");
  z.anim = new ANIMS[z.type](z); z.t = 0;
  z.handles = [];
  buildHandles(z);
  // ⟳ : au-dessus de la poignée ✥, fait tourner la zone autour d'elle (zone choisie seulement)
  z.rot = document.createElement("div"); z.rot.className = "handle rot"; z.rot.textContent = "⟳";
  z.rot.title = "Tourner la zone (Maj : par pas de 15°)";
  overlay.appendChild(z.rot);
  z.rot.addEventListener("pointerdown", e => startDrag(e, z, "rot"));
  buildPtHandles(z);
  z.poly = document.createElementNS(SVGNS, "polygon");
  z.mesh = document.createElementNS(SVGNS, "path");
  z.mesh.setAttribute("class", "zmesh");
  z.label = document.createElementNS(SVGNS, "text");
  svg.appendChild(z.poly); svg.appendChild(z.mesh); svg.appendChild(z.label);
  zones.push(z); layout(z);
  return z;
}
function buildHandles(z) {   // coins (sommets du cube ou du polygone), puis la poignée ✥
  z.handles.forEach(h => h.remove()); z.handles = [];
  const nC = nCorners(z);
  for (let i = 0; i <= nC; i++) {
    const hd = document.createElement("div"); hd.className = "handle" + (i === nC ? " move" : "");
    if (i === nC) hd.textContent = "✥";
    overlay.appendChild(hd); z.handles.push(hd);
    hd.addEventListener("pointerdown", e => startDrag(e, z, i));
  }
}
function removeZone(z) {
  z.anim.dispose?.(); z.ghosts.slice().forEach(gh => dropGhost(z, gh));
  z.cv.remove(); z.handles.forEach(h => h.remove()); z.rot.remove(); z.pts.forEach(p => p.el.remove());
  z.poly.remove(); z.mesh.remove(); z.label.remove();
  if (GL && z.tex) { GL.g.deleteTexture(z.tex); if (z.vbo) GL.g.deleteBuffer(z.vbo); }
  if (GL && z.cvbos) [...z.cvbos.net, ...z.cvbos.screen].forEach(b => GL.g.deleteBuffer(b));
  zones = zones.filter(o => o !== z);
  if (sel === z) select(zones[zones.length - 1] || null);
}
function setType(z, type) { z.anim?.dispose?.(); z.type = type; z.anim = new ANIMS[type](z); z.t = 0; }
function px(z) { const W = VW, H = VH; return z.q.map(([x, y]) => [x * W, y * H]); }
const fmt = p => p[0].toFixed(1) + "," + p[1].toFixed(1);
// quadrilatère convexe ? (coins dans l'ordre, sans croisement) : sinon la perspective part à l'infini
function convexQuad(P) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = P[i], b = P[(i + 1) % 4], c = P[(i + 2) % 4];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cr) < 1e-9) return false;
    if (sign && Math.sign(cr) !== sign) return false;
    sign = Math.sign(cr);
  }
  return true;
}
const smallHandles = (z, small) => { z.handles.forEach(h => h.classList.toggle("is-small", small)); z.pts.forEach(p => p.el.classList.toggle("is-small", small)); };
function layoutCube(z) {
  const P = z.v.map(([x, y]) => [x * VW, y * VH]), S_ = z === sel;
  z.faces = CUBE_FACES.map(f => ({ k: f.k, rect: f.rect, H: homog(f.idx.map(k => z.v[k])), ok: convexQuad(f.idx.map(k => P[k])) }));
  const d = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
  const edges = [[0, 2], [2, 3], [3, 1], [1, 0], [1, 4], [4, 6], [6, 3], [2, 5], [5, 6]];
  const S = clamp(Math.round(edges.reduce((s, [a, b]) => s + d(a, b), 0) / edges.length / VZ), 20, 1200);
  const xs = z.v.map(p => p[0]), ys = z.v.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  z.bb = [x0 * VW, y0 * VH, Math.max(1, (x1 - x0) * VW), Math.max(1, (y1 - y0) * VH)];
  z.cmode = cubeMode(z);
  // patron : 2 × 2 faces ; vue du projecteur : la boîte englobante de la silhouette
  const w = z.cmode === "net" ? 2 * S : clamp(Math.round(z.bb[2] / VZ), 40, 2400), h = z.cmode === "net" ? 2 * S : clamp(Math.round(z.bb[3] / VZ), 40, 2400);
  if (z.w !== w || z.h !== h) {
    z.w = w; z.h = h;
    z.cv.width = Math.round(w * DPR); z.cv.height = Math.round(h * DPR);
    z.cv.style.width = w + "px"; z.cv.style.height = h + "px";
  }
  z.sw = z.sh = S;
  z.q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; z.H = homog(z.q);
  if (GL) z.meshDirty = true;
  z.poly.setAttribute("points", [0, 2, 5, 6, 4, 1].map(k => fmt(P[k])).join(" "));
  z.poly.setAttribute("class", (S_ ? "zpoly is-sel" : "zpoly") + (z.hidden ? " is-hidden" : "") + (z.faces.every(f => f.ok) ? "" : " is-bad"));
  smallHandles(z, S * VZ < 70);   // taille à l'écran, zoom compris
  z.mesh.setAttribute("d", [[1, 3], [3, 2], [3, 6]].map(([a, b]) => `M${P[a][0].toFixed(1)} ${P[a][1].toFixed(1)}L${P[b][0].toFixed(1)} ${P[b][1].toFixed(1)}`).join(""));
  z.mesh.setAttribute("class", S_ ? "zmesh" : "zmesh is-dim");
  const top = [0, 2, 3, 1].reduce((s, k) => [s[0] + P[k][0] / 4, s[1] + P[k][1] / 4], [0, 0]);   // ✥ au milieu du dessus
  z.handles.forEach((hd, i) => {
    const p = i < 7 ? P[i] : top;
    hd.style.left = p[0] + "px"; hd.style.top = p[1] + "px";
    hd.classList.toggle("sel", S_ && i === selCorner);
  });
  z.label.setAttribute("x", P[6][0]); z.label.setAttribute("y", P[6][1] + 32);
  z.label.setAttribute("class", S_ ? "zlabel is-sel" : "zlabel"); z.label.textContent = zoneLabel(z) + (z.hidden ? " (masquée)" : "");
  marksUI(z);
}
// Polygone : le contenu est dessiné dans la boîte englobante, puis découpé par la forme (polyMask, dans rendu.js).
// Centre de gravité de la surface (pour un triangle : le point de rencontre des médianes), en pixels.
function polyCentre(P) {
  let A = 0, cx = 0, cy = 0;
  P.forEach((p, k) => { const q = P[(k + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; A += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; });
  return Math.abs(A) > 1e-6 ? [cx / (3 * A), cy / (3 * A)] : P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
}
function layoutPoly(z) {
  const P = z.v.map(([x, y]) => [x * VW, y * VH]), S_ = z === sel;
  // boîte centrée sur le centre de gravité : le centre d'un shader, d'une image ou d'un kaléidoscope tombe au centre de la forme
  const c = polyCentre(P), cn = [c[0] / VW, c[1] / VH];
  const hx = Math.max(5e-4, ...z.v.map(p => Math.abs(p[0] - cn[0]))), hy = Math.max(5e-4, ...z.v.map(p => Math.abs(p[1] - cn[1])));
  const x0 = cn[0] - hx, x1 = cn[0] + hx, y0 = cn[1] - hy, y1 = cn[1] + hy;
  z.q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; z.H = homog(z.q);
  z.bb = [x0 * VW, y0 * VH, (x1 - x0) * VW, (y1 - y0) * VH];
  z.sw = z.bb[2]; z.sh = z.bb[3];
  const w = clamp(Math.round(z.sw / VZ), 40, 2400), h = clamp(Math.round(z.sh / VZ), 40, 2400);
  if (z.w !== w || z.h !== h) {
    z.w = w; z.h = h;
    z.cv.width = Math.round(w * DPR); z.cv.height = Math.round(h * DPR);
    z.cv.style.width = w + "px"; z.cv.style.height = h + "px";
  }
  if (GL) z.meshDirty = true; else z.cv.style.transform = matrix3d(w, h, px(z));
  z.convex = true;
  z.poly.setAttribute("points", P.map(fmt).join(" "));
  z.poly.setAttribute("class", (S_ ? "zpoly is-sel" : "zpoly") + (z.hidden ? " is-hidden" : ""));
  z.mesh.setAttribute("d", "");
  smallHandles(z, Math.min(z.sw, z.sh) < 90);
  z.handles.forEach((hd, i) => {
    const p = i < P.length ? P[i] : c;
    hd.style.left = p[0] + "px"; hd.style.top = p[1] + "px";
    hd.classList.toggle("sel", S_ && i === selCorner);
  });
  z.label.setAttribute("x", c[0]); z.label.setAttribute("y", c[1] + 40);
  z.label.setAttribute("class", S_ ? "zlabel is-sel" : "zlabel"); z.label.textContent = zoneLabel(z) + (z.hidden ? " (masquée)" : "");
  marksUI(z);
}
function layout(z) {
  if (z.kind === "cube") return layoutCube(z);
  if (z.kind === "poly") return layoutPoly(z);
  const q = px(z);
  z.H = homog(z.q);
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  z.sw = (d(q[0], q[1]) + d(q[3], q[2])) / 2; z.sh = (d(q[0], q[3]) + d(q[1], q[2])) / 2;
  let w = z.sw, h = z.sh;
  if (GL && z.fit === "cut") {   // image non déformée : le canvas couvre la boîte englobante de la forme
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) {
      const p = warpPx(z, i / 8, j / 8);
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
    }
    z.bb = [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)];
    w = z.bb[2]; h = z.bb[3];
  }
  w = clamp(Math.round(w / VZ), 40, 2400); h = clamp(Math.round(h / VZ), 40, 2400);
  if (z.w !== w || z.h !== h) {
    z.w = w; z.h = h;
    z.cv.width = Math.round(w * DPR); z.cv.height = Math.round(h * DPR);
    z.cv.style.width = w + "px"; z.cv.style.height = h + "px";
  }
  if (GL) z.meshDirty = true; else z.cv.style.transform = matrix3d(w, h, q);
  // contour : suit la déformation
  const S = z === sel, N = 16, W = z.warp, border = [];
  for (let k = 0; k < N; k++) border.push(warpPx(z, k / N, 0));
  for (let k = 0; k < N; k++) border.push(warpPx(z, 1, k / N));
  for (let k = 0; k < N; k++) border.push(warpPx(z, 1 - k / N, 1));
  for (let k = 0; k < N; k++) border.push(warpPx(z, 0, 1 - k / N));
  z.poly.setAttribute("points", border.map(fmt).join(" "));
  z.convex = convexQuad(q);
  z.poly.setAttribute("class", (S ? "zpoly is-sel" : "zpoly") + (z.hidden ? " is-hidden" : "") + (z.convex ? "" : " is-bad"));
  smallHandles(z, Math.min(z.sw, z.sh) < 90);
  // lignes intérieures de la grille (zone sélectionnée seulement)
  let path = "";
  if (S && (W.nx > 2 || W.ny > 2)) {
    const line = f => { let s = ""; for (let k = 0; k <= 24; k++) s += (k ? "L" : "M") + fmt(f(k / 24)).replace(",", " "); return s; };
    for (let i = 1; i < W.nx - 1; i++) path += line(t => warpPx(z, i / (W.nx - 1), t));
    for (let j = 1; j < W.ny - 1; j++) path += line(t => warpPx(z, t, j / (W.ny - 1)));
  }
  z.mesh.setAttribute("d", path);
  // poignée ✥ : au centre, ou au milieu d'une case si un point de grille occupe déjà le centre
  const mu = W.nx % 2 ? .5 + .5 / (W.nx - 1) : .5, mv_ = W.ny % 2 ? .5 + .5 / (W.ny - 1) : .5;
  const c = warpPx(z, mu, mv_);
  z.handles.forEach((hd, i) => {
    const p = i < 4 ? q[i] : c;
    hd.style.left = p[0] + "px"; hd.style.top = p[1] + "px";
    hd.classList.toggle("sel", S && i === selCorner);
  });
  for (const p of z.pts) {
    const pos = warpPx(z, p.i / (W.nx - 1), p.j / (W.ny - 1));
    p.el.style.left = pos[0] + "px"; p.el.style.top = pos[1] + "px";
    p.el.style.display = S ? "" : "none";
    p.el.classList.toggle("sel", S && !!selPt && selPt.i === p.i && selPt.j === p.j);
  }
  z.label.setAttribute("x", c[0]); z.label.setAttribute("y", c[1] + 40);
  z.label.setAttribute("class", S ? "zlabel is-sel" : "zlabel"); z.label.textContent = zoneLabel(z) + (z.hidden ? " (masquée)" : "");
  marksUI(z);
}
// Zone masquée dans la scène en cours : ni poignées, ni contour, ni nom, sur l'aperçu comme sur le projecteur.
// On l'affiche de nouveau avec l'œil de la liste pour la caler.
function marksUI(z) {
  const off = !!z.hidden;
  for (const el of [...z.handles, z.poly, z.mesh, z.label]) el.style.display = off ? "none" : "";
  if (off) z.pts.forEach(p => { p.el.style.display = "none"; });
  const mv = z.handles[z.handles.length - 1], small = mv.classList.contains("is-small");
  z.rot.style.display = off || z !== sel ? "none" : "";
  z.rot.style.left = mv.style.left; z.rot.style.top = (parseFloat(mv.style.top) - (small ? 34 : 52)) + "px";
  z.rot.classList.toggle("is-small", small);
}
function layoutAll() { zones.forEach(layout); }
