/* Mapping vivant · Shaders GLSL : contexte partagé, bibliothèque des 28 modèles, zone « Shader » */
"use strict";

/* ---------------- Shaders (GLSL, format Shadertoy) ----------------
   Un seul contexte WebGL2 partagé calcule les shaders de toutes les zones : chaque zone y dessine son
   programme dans un coin du canevas partagé, puis le recopie dans son propre canevas. */
const SH_HEAD = `#version 300 es
precision highp float;
uniform vec3 iResolution; uniform float iTime; uniform float iTimeDelta; uniform int iFrame; uniform vec4 iMouse;
uniform vec3 uColorA; uniform vec3 uColorB; uniform vec3 uColorC; uniform float uScale; uniform float uDensity;
uniform float mvZoom; uniform float mvSpin; uniform float mvTwist; uniform float mvMirror;
out vec4 mv_out;
vec3 mv_pal(float t) { t = fract(t); return t < .3333 ? mix(uColorA, uColorB, t * 3.) : t < .6667 ? mix(uColorB, uColorC, t * 3. - 1.) : mix(uColorC, uColorA, t * 3. - 2.); }
float mv_hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float mv_noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mv_hash(i), mv_hash(i + vec2(1, 0)), f.x), mix(mv_hash(i + vec2(0, 1)), mv_hash(i + vec2(1, 1)), f.x), f.y); }
float mv_fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * mv_noise(p); p *= 2.; a *= .5; } return v; }
vec3 mv_g3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return -1. + 2. * fract(sin(p) * 43758.5453); }
float mv_gnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(dot(mv_g3(i), f), dot(mv_g3(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x),
                 mix(dot(mv_g3(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)), dot(mv_g3(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x), u.y),
             mix(mix(dot(mv_g3(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)), dot(mv_g3(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x),
                 mix(dot(mv_g3(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)), dot(mv_g3(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x), u.y), u.z);
}
vec2 mv_h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
mat2 mv_rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 mv_mix3(float t) { t = clamp(t, 0., 1.); return t < .5 ? mix(uColorA, uColorB, t * 2.) : mix(uColorB, uColorC, t * 2. - 1.); }
#line 1
`;
// Mouvement commun à tous les shaders, appliqué autour du centre de l'image :
// miroir (inverse le sens des mouvements propres du shader), rotation, spirale, puis zoom infini.
// Le zoom infini superpose quatre fois l'image, chacune deux fois plus grande que la précédente ;
// elles grossissent ensemble et, au bout d'un cycle, chacune a pris la place de la suivante : il boucle sans coupure.
const SH_FOOT = `
vec3 mv_at(vec2 fc) { vec4 c = vec4(0.); mainImage(c, fc); return c.rgb; }
void main() {
  vec2 C = .5 * iResolution.xy, d = gl_FragCoord.xy - C;
  if (mvMirror > .5) d.x = -d.x;
  d = mv_rot(-(iTime * mvSpin + mvTwist * log2(length(d) / iResolution.y + .001))) * d;
  if (abs(mvZoom) < .01) { mv_out = vec4(mv_at(C + d), 1.); return; }
  float f = fract(iTime * mvZoom * .25), ws = 0.;
  vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) {
    float k = float(i) + f, w = pow(sin(3.14159 * k / 4.), 8.) + 1e-4;
    c += w * mv_at(C + d * exp2(2. - k)); ws += w;
  }
  mv_out = vec4(c / ws, 1.);
}`;
const SH_PAL = { nature: ["#ff8c42", "#ffd23f", "#fff1d0"], neon: ["#29f0ff", "#ff3fd0", "#b4ff4f"], mono: ["#ffffff", "#bdbdbd", "#7a7a7a"] };
const SHADERS = {
  plasma: { name: "Plasma", src: `uniform float uWarp; // @param 0 3 1 Ondulation

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - .5 * iResolution.xy) / iResolution.y * 3. / uScale;
  float t = iTime * .6;
  float v = sin(uv.x * 2. + t) + sin(uv.y * 2.3 - t * 1.1) + sin((uv.x + uv.y) * 1.7 + t * .7);
  v += uWarp * sin(length(uv) * 3. - t * 1.5);
  fragColor = vec4(mv_pal(v * .15 * uDensity + t * .05), 1.);
}` },
  ripples: { name: "Ondes", src: `uniform float uRings; // @param 2 30 10 Anneaux
uniform float uSharp; // @param 0.5 8 2 Netteté

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float d = length(uv), w = sin(d * uRings * 6.2831 - iTime * 3.);
  float k = pow(.5 + .5 * w, uSharp) * smoothstep(1.2, .1, d);
  fragColor = vec4(mv_pal(d * uDensity - iTime * .1) * k, 1.);
}` },
  tunnel: { name: "Tunnel", src: `uniform float uStripes; // @param 2 24 8 Rayures

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float r = length(uv) + 1e-3, a = atan(uv.y, uv.x);
  float z = .3 / r + iTime * .8;
  float s = step(.5, fract(z * uDensity + a / 6.2831 * floor(uStripes)));
  fragColor = vec4(mv_pal(z * .1) * mix(.25, 1., s) * smoothstep(0., .25, r), 1.);
}` },
  kaleido: { name: "Kaléidoscope", src: `uniform float uSides; // @param 3 12 6 Branches

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float seg = 6.2831 / floor(uSides), r = length(uv);
  float a = abs(mod(atan(uv.y, uv.x) + iTime * .2, seg) - seg * .5);
  vec2 p = vec2(cos(a), sin(a)) * r * 3. * uDensity;
  float v = mv_fbm(p + iTime * .3);
  fragColor = vec4(mv_pal(v + r - iTime * .05) * (.15 + .85 * smoothstep(.25, .6, v)), 1.);
}` },
  aurora: { name: "Aurore", src: `uniform float uFlow; // @param 0 3 1 Mouvement

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = fragCoord / iResolution.xy;
  float x = uv.x * 3. / uScale, t = iTime * .2 * uFlow, c = 0.;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float y = .35 + .12 * fi + .24 * (mv_fbm(vec2(x * .8 + t + fi * 3., t * .5)) - .5);
    float band = exp(-pow((uv.y - y) * 14. / uDensity, 2.));
    c += band * (.5 + .5 * mv_noise(vec2(x * 6. + fi, t * 4.)));
  }
  fragColor = vec4(mv_pal(uv.x * .5 + t * .1) * c, 1.);
}` },
  checker: { name: "Damier vivant", src: `uniform float uCells; // @param 2 20 8 Cases
uniform float uTwist; // @param 0 2 0.6 Torsion

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float a = uTwist * sin(iTime * .7 - length(uv) * 3.);
  uv = mat2(cos(a), -sin(a), sin(a), cos(a)) * uv;
  vec2 g = floor(uv * uCells * uDensity + iTime * .3);
  float c = mod(g.x + g.y, 2.);
  fragColor = vec4(mix(uColorA * .35, uColorB, c), 1.);
}` },
  fire: { name: "Feu", src: `uniform float uHeight; // @param 0.3 1.5 0.8 Hauteur

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = fragCoord / iResolution.xy;
  vec2 p = vec2(uv.x * 4. / uScale, uv.y * 3. - iTime * 1.5);
  float n = mv_fbm(p + mv_fbm(p + iTime * .2));
  float f = clamp(n * 1.6 - uv.y / uHeight, 0., 1.);
  f = clamp(pow(f, 1.5) * uDensity, 0., 1.);
  vec3 col = mix(uColorA * f * 2., uColorC, smoothstep(.55, 1., f));
  fragColor = vec4(col * smoothstep(0., .15, f), 1.);
}` },
  neongrid: { name: "Grille néon", src: `uniform float uLines; // @param 4 30 12 Lignes
uniform vec3 uSun; // @color #ff3fd0 Soleil

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - vec2(.5 * iResolution.x, .55 * iResolution.y)) / iResolution.y;
  vec3 col = vec3(0.);
  if (uv.y < 0.) {
    float z = 1. / -uv.y;
    vec2 g = vec2(uv.x * z, z + iTime * 2.) * uLines * .1 / uScale;
    vec2 d = abs(fract(g) - .5) / fwidth(g);
    col = uColorA * (1. - min(min(d.x, d.y), 1.)) * clamp(-uv.y * 3., 0., 1.);
  } else {
    float sun = smoothstep(.22, .2, length(uv - vec2(0., .12)));
    col = uSun * sun * step(.4, fract(uv.y * 20. * uDensity));
  }
  fragColor = vec4(col, 1.);
}` }
};
const SH_DEFAULT = "plasma";
// Catégories de la bibliothèque (ordre d'affichage) et classement des shaders de départ
const SH_CATS = ["Dégradés", "Bruits et matières", "Mouvements et fluides", "Motifs et points", "Effets"];
Object.assign(SHADERS.plasma, { cat: "Mouvements et fluides" }); Object.assign(SHADERS.ripples, { cat: "Mouvements et fluides" });
Object.assign(SHADERS.tunnel, { cat: "Mouvements et fluides" }); Object.assign(SHADERS.kaleido, { cat: "Motifs et points" });
Object.assign(SHADERS.aurora, { cat: "Bruits et matières" }); Object.assign(SHADERS.checker, { cat: "Motifs et points" });
Object.assign(SHADERS.fire, { cat: "Bruits et matières" }); Object.assign(SHADERS.neongrid, { cat: "Effets" });
Object.assign(SHADERS, {
  /* ---------- Dégradés ---------- */
  meshgrad: { cat: "Dégradés", name: "Dégradé maillé", src: `uniform float uDistort; // @param 0 1 0.4 Distorsion
uniform float uSwirl; // @param 0 1 0.3 Tourbillon

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = fragCoord / iResolution.xy - .5;
  float t = iTime * .25;
  p *= mv_rot(uSwirl * 2. * length(p) * sin(t));
  p += uDistort * .15 * vec2(sin(p.y * 6. + t * 2.), cos(p.x * 6. - t * 1.7));
  vec3 cols[4] = vec3[4](uColorA, uColorB, uColorC, mix(uColorA, uColorC, .5));
  vec3 c = vec3(0.); float ws = 0.;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 q = .32 * vec2(cos(t * (1. + fi * .3) + fi * 1.7), sin(t * (1.2 + fi * .2) + fi * 2.3));
    float w = 1. / pow(length(p - q) + .02, 2.2 / uScale);
    c += cols[i] * w; ws += w;
  }
  fragColor = vec4(c / ws, 1.);
}` },
  meshstatic: { cat: "Dégradés", name: "Dégradé maillé fixe", src: `uniform float uShape; // @param 0 6.28 1.5 Disposition
uniform float uSoft; // @param 1 4 2 Douceur

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = fragCoord / iResolution.xy - .5;
  vec3 cols[3] = vec3[3](uColorA, uColorB, uColorC);
  vec3 c = vec3(0.); float ws = 0.;
  for (int i = 0; i < 3; i++) {
    float a = uShape + float(i) * 2.094;
    vec2 q = .3 * vec2(cos(a), sin(a)) / uScale;
    float w = 1. / pow(length(p - q) + .03, uSoft);
    c += cols[i] * w; ws += w;
  }
  fragColor = vec4(c / ws, 1.);
}` },
  radial: { cat: "Dégradés", name: "Dégradé radial", src: `uniform float uRadius; // @param 0.1 1.5 0.65 Rayon
uniform float uFocal; // @param 0 0.99 0.5 Décalage du foyer
uniform float uAngle; // @param 0 360 340 Angle du foyer
uniform float uFalloff; // @param 0 1 0.24 Bord adouci
uniform float uGrain; // @param 0 1 0 Grain

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float a = radians(uAngle);
  vec2 f = uFocal * uRadius * vec2(cos(a), sin(a));
  vec2 d = p - f; float k = length(d);
  vec2 dir = d / max(k, 1e-4);
  // distance du foyer jusqu'au cercle, dans la direction du point
  float b = dot(f, dir), c = dot(f, f) - uRadius * uRadius, s = -b + sqrt(max(b * b - c, 0.));
  float t = k / max(s, 1e-4) + .03 * sin(iTime * 1.2);
  float edge = 1. - smoothstep(1. - uFalloff - .001, 1., t);
  float g = (mv_hash(fragCoord + fract(iTime) * 100.) - .5) * uGrain * .5;
  fragColor = vec4((mv_mix3(t) + g) * edge, 1.);
}` },
  graingrad: { cat: "Dégradés", name: "Dégradé granuleux", src: `uniform float uGrain; // @param 0 1 0.5 Grain
uniform float uFlow; // @param 0 2 0.6 Mouvement

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = fragCoord / iResolution.xy;
  float t = iTime * .15 * uFlow;
  float v = uv.x * .6 + uv.y * .4 + .35 * mv_fbm(uv * 2. / uScale + t);
  vec3 col = mv_mix3(.5 + .5 * sin(v * 3.1416 * uDensity + t));
  float n = mv_hash(floor(fragCoord) + floor(iTime * 24.)) - .5;
  fragColor = vec4(col + n * uGrain * .35, 1.);
}` },

  /* ---------- Bruits et matières ---------- */
  simplex: { cat: "Bruits et matières", name: "Bruit fluide", src: `uniform float uBands; // @param 0 12 0 Bandes

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = fragCoord / iResolution.y * 2.5 / uScale;
  float n = .5 + .55 * mv_gnoise(vec3(p, iTime * .25)) + .25 * mv_gnoise(vec3(p * 2., iTime * .4));
  n = clamp(n, 0., 1.);
  if (uBands > .5) n = floor(n * uBands) / uBands;
  fragColor = vec4(mv_mix3(n * uDensity), 1.);
}` },
  perlin: { cat: "Bruits et matières", name: "Bruit de Perlin", src: `uniform float uOctaves; // @param 1 6 4 Détail
uniform float uContrast; // @param 0.5 3 1.2 Contraste

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = fragCoord / iResolution.y * 3. / uScale;
  float v = 0., a = .5, f = 1.;
  for (int i = 0; i < 6; i++) {
    if (float(i) >= floor(uOctaves)) break;
    v += a * mv_gnoise(vec3(p * f, iTime * .2 + float(i)));
    f *= 2.; a *= .5;
  }
  fragColor = vec4(mv_mix3(clamp(.5 + v * uContrast * uDensity, 0., 1.)), 1.);
}` },
  neuro: { cat: "Bruits et matières", name: "Bruit neuronal", src: `uniform float uBright; // @param 0.5 3 1.2 Éclat
uniform float uWarp; // @param 0 3 1.5 Ramification

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = fragCoord / iResolution.y * 3. / uScale;
  float t = iTime * .12;
  vec2 q = vec2(mv_fbm(p + t), mv_fbm(p + vec2(3.1, 7.4) - t));
  float n = mv_fbm(p + uWarp * q);
  float ridge = pow(1. - abs(n * 2. - 1.), 10. / uBright);   // crêtes fines comme des filaments
  float glow = ridge + .25 * pow(1. - abs(q.x * 2. - 1.), 6.);
  fragColor = vec4(mv_mix3(clamp(q.y * 1.4 * uDensity, 0., 1.)) * clamp(glow, 0., 1.5), 1.);
}` },
  voronoi: { cat: "Bruits et matières", name: "Voronoï", src: `uniform float uCells; // @param 2 20 6 Cellules
uniform float uEdge; // @param 0 0.2 0.04 Bordures

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = fragCoord / iResolution.y * uCells / uScale;
  vec2 i = floor(p), f = fract(p), id = vec2(0.);
  float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), o = mv_h2(i + g);
    o = .5 + .45 * sin(iTime * .6 + 6.2831 * o);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d;
  }
  float edge = smoothstep(uEdge, uEdge + .02, d2 - d1);
  fragColor = vec4(mv_mix3(fract(mv_hash(id) * uDensity)) * edge, 1.);
}` },
  metaballs: { cat: "Bruits et matières", name: "Métaballes", src: `uniform float uBalls; // @param 2 10 6 Boules
uniform float uThreshold; // @param 0.5 3 1.2 Seuil

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float f = 0.; vec3 c = vec3(0.);
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    if (fi >= floor(uBalls)) break;
    vec2 q = .35 * vec2(sin(iTime * (.4 + .07 * fi) + fi * 1.9), cos(iTime * (.5 + .05 * fi) + fi * 2.7));
    float r = (.06 + .03 * sin(fi * 3.1)) * uDensity;
    float w = r * r / max(dot(p - q, p - q), 1e-5);
    f += w; c += mv_mix3(fract(fi * .37)) * w;
  }
  c /= max(f, 1e-4);
  float m = smoothstep(uThreshold, uThreshold + .15, f);
  fragColor = vec4(c * (m + .15 * smoothstep(uThreshold * .5, uThreshold, f) * (1. - m)), 1.);
}` },

  /* ---------- Mouvements et fluides ---------- */
  waves: { cat: "Mouvements et fluides", name: "Vagues", src: `uniform float uLines; // @param 2 30 10 Vagues
uniform float uAmp; // @param 0 1 0.4 Amplitude
uniform float uWidth; // @param 0.02 0.9 0.35 Épaisseur

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = fragCoord / iResolution.xy;
  float y = uv.y * uLines / uScale;
  float off = uAmp * sin(uv.x * 9.42 + iTime + floor(y) * .7);
  float d = abs(fract(y + off) - .5);
  float line = 1. - smoothstep(uWidth * .5, uWidth * .5 + .06, d);
  fragColor = vec4(mv_mix3(fract(floor(y + off) * .17 * uDensity)) * line, 1.);
}` },
  swirl: { cat: "Mouvements et fluides", name: "Tourbillon", src: `uniform float uTwist; // @param 0 10 4 Torsion
uniform float uBands; // @param 2 16 6 Bandes

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float r = length(p), a = atan(p.y, p.x) + uTwist * r - iTime * .6;
  float v = .5 + .5 * sin(a * floor(uBands));
  fragColor = vec4(mv_mix3(clamp(mix(v, r * 1.5, .3) * uDensity, 0., 1.)) * smoothstep(1.2, .2, r), 1.);
}` },
  spiral: { cat: "Mouvements et fluides", name: "Spirale", src: `uniform float uArms; // @param 1 8 2 Branches
uniform float uTight; // @param 2 30 10 Serrage
uniform float uWidth; // @param 0.05 0.95 0.4 Épaisseur

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float r = length(p), a = atan(p.y, p.x);
  float s = fract(a / 6.2831 * floor(uArms) + log(r + 1e-3) * uTight * .25 - iTime * .3);
  float line = 1. - smoothstep(uWidth - .05, uWidth, abs(s - .5) * 2.);
  fragColor = vec4(mv_mix3(fract(r * uDensity - iTime * .05)) * line, 1.);
}` },
  smokering: { cat: "Mouvements et fluides", name: "Anneau de fumée", src: `uniform float uRadius; // @param 0.1 0.6 0.3 Rayon
uniform float uThick; // @param 0.02 0.3 0.1 Épaisseur

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  float a = atan(p.y, p.x), r = length(p);
  float n = mv_fbm(vec2(cos(a), sin(a)) * 1.5 + vec2(iTime * .3, r * 3. - iTime * .5));
  float d = abs(r - uRadius - (n - .5) * .15);
  float ring = exp(-pow(d / uThick, 2.)) * (.5 + n);
  fragColor = vec4(mv_mix3(clamp(n * uDensity, 0., 1.)) * ring, 1.);
}` },
  warp: { cat: "Mouvements et fluides", name: "Distorsion", src: `uniform float uWarp; // @param 0 4 2 Distorsion

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = fragCoord / iResolution.y * 2. / uScale;
  float t = iTime * .15;
  vec2 q = vec2(mv_fbm(p + t), mv_fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(mv_fbm(p + uWarp * q + vec2(1.7, 9.2) + t * 1.3), mv_fbm(p + uWarp * q + vec2(8.3, 2.8) - t));
  float v = mv_fbm(p + uWarp * r);
  fragColor = vec4(mv_mix3(clamp(v * 1.4 * uDensity, 0., 1.)), 1.);
}` },

  /* ---------- Motifs et points ---------- */
  dotorbit: { cat: "Motifs et points", name: "Points en orbite", src: `uniform float uDots; // @param 3 40 16 Points
uniform float uSize; // @param 0.005 0.08 0.025 Grosseur

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  vec3 c = vec3(0.);
  for (int i = 0; i < 40; i++) {
    float fi = float(i);
    if (fi >= floor(uDots)) break;
    float ring = .12 + .3 * fract(fi * .618), sp = (.4 + fract(fi * .37)) * (mod(fi, 2.) * 2. - 1.);
    vec2 q = ring * vec2(cos(iTime * sp + fi * 2.4), sin(iTime * sp + fi * 2.4));
    float d = length(p - q);
    vec3 col = mv_mix3(fract(fi * .13));
    c += col * (smoothstep(uSize, uSize * .4, d) + .02 * uDensity / (d * 30. + .5));
  }
  fragColor = vec4(c, 1.);
}` },
  dotgrid: { cat: "Motifs et points", name: "Grille de points", src: `uniform float uCells; // @param 4 60 20 Points par ligne
uniform float uSize; // @param 0.1 0.5 0.3 Grosseur

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = fragCoord / iResolution.y * uCells / uScale;
  vec2 g = fract(p) - .5, id = floor(p);
  float w = .5 + .5 * sin(iTime * 2. - length(id) * .35 * uDensity);
  float r = uSize * (.4 + .6 * w);
  float spot = smoothstep(r, r - .06, length(g));
  fragColor = vec4(mv_mix3(w) * spot, 1.);
}` },
  panels: { cat: "Motifs et points", name: "Panneaux de couleur", src: `uniform float uPanels; // @param 2 12 6 Panneaux

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 p = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  vec3 c = vec3(0.);
  float n = floor(uPanels);
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    if (fi >= n) break;
    vec2 q = mv_rot(iTime * .2 + fi * 6.2831 / n) * p;
    float h = .02 + .25 * uDensity * (.5 + .5 * sin(q.x * 3. + iTime + fi));
    float panel = (1. - smoothstep(0., .01, abs(q.y) - h)) * smoothstep(.75, .3, abs(q.x));
    c += mv_mix3(fi / n) * panel * .45;
  }
  fragColor = vec4(c, 1.);
}` },
  dither: { cat: "Motifs et points", name: "Tramage", src: `uniform float uPixel; // @param 1 12 3 Taille des pixels

float b2(vec2 v) { return 2. * v.x + 3. * v.y - 4. * v.x * v.y; }
float bayer4(vec2 p) { p = mod(p, 4.); return (4. * b2(mod(p, 2.)) + b2(floor(p / 2.))) / 16.; }

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 px = floor(fragCoord / floor(uPixel));
  vec2 uv = px * floor(uPixel) / iResolution.xy;
  float v = .5 + .5 * sin(uv.x * 4. / uScale + iTime * .7) * cos(uv.y * 3. / uScale - iTime * .5);
  float lvl = clamp(floor(clamp(v * uDensity, 0., 1.) * 3. + bayer4(px)), 0., 3.);
  vec3 col = lvl < .5 ? vec3(0.) : lvl < 1.5 ? uColorA : lvl < 2.5 ? uColorB : uColorC;
  fragColor = vec4(col, 1.);
}` },

  /* ---------- Effets ---------- */
  godrays: { cat: "Effets", name: "Rayons de lumière", src: `uniform float uRays; // @param 4 60 24 Rayons
uniform float uSpread; // @param 0.1 1 0.6 Ouverture
uniform float uHeight; // @param -0.5 1.2 1 Hauteur de la source

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - vec2(.5 * iResolution.x, uHeight * iResolution.y)) / iResolution.y;
  float a = atan(uv.x, -uv.y) / uSpread, r = length(uv);
  float n = mv_noise(vec2(a * uRays, iTime * .4)) * .6 + mv_noise(vec2(a * uRays * 2.3, -iTime * .3)) * .4;
  float ray = pow(n, 3. / uDensity) * smoothstep(1.6 * uScale, 0., r) * smoothstep(1.2, .6, abs(a));
  fragColor = vec4(mv_mix3(n) * ray * 1.6, 1.);
}` },
  border: { cat: "Effets", name: "Bordure pulsante", src: `uniform float uThick; // @param 0.01 0.3 0.08 Épaisseur
uniform float uPulse; // @param 0 3 1 Pulsation

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = fragCoord / iResolution.xy;
  vec2 e = min(uv, 1. - uv) * iResolution.xy / iResolution.y;   // distance aux bords
  float d = min(e.x, e.y);
  float th = uThick * (1. + .5 * uPulse * sin(iTime * 3.)) * uScale;
  float glow = exp(-d / max(th, 1e-3) * 3.);
  vec3 col = mv_mix3(.5 + .5 * sin((uv.x + uv.y) * 6. - iTime * 2. * uDensity));
  fragColor = vec4(col * glow, 1.);
}` }
});

const SHR = (() => {
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64;
    const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
    if (!gl) return null;
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, "#version 300 es\nin vec2 p;\nvoid main() { gl_Position = vec4(p, 0., 1.); }");
    gl.compileShader(vs);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    return { cv, gl, vs };
  } catch (e) { return null; }
})();
// Réglages déclarés dans le code : uniform float uX; // @param min max défaut Nom   ou   uniform vec3 uX; // @color #rrggbb Nom
function shaderParams(src) {
  const out = [];
  for (const line of src.split("\n")) {
    let m = /^\s*uniform\s+float\s+(\w+)\s*;\s*\/\/\s*@param\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*(.*)$/.exec(line);
    if (m) { const [min, max, def] = [+m[2], +m[3], +m[4]]; if (max > min) out.push({ type: "float", name: m[1], min, max, def: clamp(def, min, max), label: m[5].trim() || m[1] }); continue; }
    m = /^\s*uniform\s+vec3\s+(\w+)\s*;\s*\/\/\s*@color\s+(#[0-9a-fA-F]{6})\s*(.*)$/.exec(line);
    if (m) out.push({ type: "color", name: m[1], def: m[2].toLowerCase(), label: m[3].trim() || m[1] });
  }
  return out;
}
// Compile un shader ; renvoie { prog, locs, params } ou { err } avec les numéros de ligne du code de l'utilisateur
function shaderBuild(src) {
  if (!SHR) return { err: "WebGL2 n’est pas disponible dans ce navigateur." };
  const gl = SHR.gl, fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, SH_HEAD + src + SH_FOOT); gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    const log = (gl.getShaderInfoLog(fs) || "").trim(); gl.deleteShader(fs);
    return { err: log.split("\n").filter(Boolean).slice(0, 6).map(l => l.replace(/^ERROR:\s*0:(\d+):\s*/, "Ligne $1 : ")).join("\n") || "Le shader ne compile pas." };
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, SHR.vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, "p"); gl.linkProgram(prog);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { const err = gl.getProgramInfoLog(prog) || "Le shader ne se lie pas."; gl.deleteProgram(prog); return { err }; }
  const locs = {};
  for (const n of ["iResolution", "iTime", "iTimeDelta", "iFrame", "iMouse", "uColorA", "uColorB", "uColorC", "uScale", "uDensity", "mvZoom", "mvSpin", "mvTwist", "mvMirror"]) locs[n] = gl.getUniformLocation(prog, n);
  const params = shaderParams(src);
  for (const p of params) locs[p.name] = gl.getUniformLocation(prog, p.name);
  return { prog, locs, params };
}
const hex3 = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const shaderOf = id => ({ id, base: id, src: SHADERS[id].src, params: {}, zoom: 0, spin: 0, twist: 0, mirror: false });
const SH_MOVE = ["zoom", "spin", "twist", "mirror"];   // réglages de mouvement, gardés quand on change de shader
const keepMove = (from, to) => { if (from) for (const k of SH_MOVE) if (from[k] !== undefined) to[k] = from[k]; return to; };
// versions précédentes du code des modèles, pour mettre à jour les zones qui ne l'ont pas modifié
const SH_OLD = { kaleido: [`uniform float uSides; // @param 3 12 6 Branches
uniform float uZoom; // @param -2 2 0 Zoom infini
uniform float uTwist; // @param 0 2 0 Spirale

// Une couche du kaléidoscope : toutes les couches sont le même motif, à des échelles différentes
vec3 layer(vec2 uv) {
  float seg = 6.2831 / floor(uSides), r = length(uv);
  float a = abs(mod(atan(uv.y, uv.x) + iTime * .2, seg) - seg * .5);
  vec2 p = vec2(cos(a), sin(a)) * r * 3. * uDensity;
  float v = mv_fbm(p + iTime * .3);
  return mv_pal(v + r - iTime * .05) * (.15 + .85 * smoothstep(.25, .6, v));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - .5 * iResolution.xy) / iResolution.y / uScale;
  uv *= mv_rot(uTwist * log2(length(uv) + .001));   // spirale : l'angle tourne avec la profondeur
  if (abs(uZoom) < .01) { fragColor = vec4(layer(uv), 1.); return; }
  // Zoom infini qui boucle : quatre couches, chacune deux fois plus grande que la précédente.
  // Elles grossissent ensemble ; la plus grande s'efface pendant qu'une nouvelle naît au centre,
  // et au bout d'un cycle chaque couche a pris exactement la place de la suivante : aucune coupure.
  float f = fract(iTime * uZoom * .25);
  // Fondu serré : à chaque instant une couche domine, le motif garde tout son contraste.
  vec3 c = vec3(0.); float ws = 0.;
  for (int i = 0; i < 4; i++) {
    float k = float(i) + f, w = pow(sin(3.14159 * k / 4.), 8.) + 1e-4;
    c += w * layer(uv * exp2(2. - k)); ws += w;
  }
  fragColor = vec4(c / ws, 1.);
}`] };
function ensureShader(z) {
  if (!z.shader || typeof z.shader.src !== "string") z.shader = shaderOf(SH_DEFAULT);
  const sh = z.shader, old = SH_OLD[sh.id], P = sh.params || (sh.params = {});
  if (old && old.includes(sh.src) && SHADERS[sh.id]) {   // ancienne version d'un modèle : ses réglages de zoom passent aux réglages communs
    sh.src = SHADERS[sh.id].src;
    if (Number.isFinite(P.uZoom) && sh.zoom === undefined) sh.zoom = P.uZoom;
    if (Number.isFinite(P.uTwist) && sh.twist === undefined) sh.twist = P.uTwist;
    delete P.uZoom; delete P.uTwist;
  }
  const num = (v, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : 0);
  sh.zoom = num(sh.zoom, -2, 2); sh.spin = num(sh.spin, -2, 2); sh.twist = num(sh.twist, -2, 2); sh.mirror = !!sh.mirror;
  return z.shader;
}

/* Zone « Shader » */
class Shader {
  constructor(z) { this.z = z; this.t = 0; this.frame = 0; this.key = null; this.b = null; }
  update(dt) { this.t += dt * this.z.speed; this.dt = dt; }
  dispose() { if (this.b && this.b.prog) SHR.gl.deleteProgram(this.b.prog); this.b = null; }
  draw(g, w, h) {
    const sh = this.z.shader ? ensureShader(this.z) : shaderOf(SH_DEFAULT);   // met aussi à jour un ancien modèle non modifié
    if (sh.src !== this.key) {
      this.dispose(); this.key = sh.src; this.b = shaderBuild(sh.src);
      if (this.z === sel && ROLE === "control") shaderStatus(this.b.err);
    }
    if (!this.b.prog) {   // erreur : un message pendant le calage, rien pendant le spectacle
      if (document.body.classList.contains("show")) return;
      g.fillStyle = "rgba(255,90,90,.08)"; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,.8)"; g.font = `${clamp(Math.min(w, h) * .06, 12, 26)}px system-ui`;
      g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Erreur dans le shader", w / 2, h / 2, w - 20);
      return;
    }
    const gl = SHR.gl, cv = SHR.cv, W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
    if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H); }
    const { prog, locs, params } = this.b, pal = (this.z.pal === "custom" && validCols(this.z.cols) ? this.z.cols : SH_PAL[this.z.pal] || SH_PAL.nature).map(hex3);
    gl.viewport(0, 0, W, H); gl.useProgram(prog);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3f(locs.iResolution, W, H, 1); gl.uniform1f(locs.iTime, this.t); gl.uniform1f(locs.iTimeDelta, this.dt || 0);
    gl.uniform1i(locs.iFrame, this.frame++); gl.uniform4f(locs.iMouse, 0, 0, 0, 0);
    gl.uniform3fv(locs.uColorA, pal[0]); gl.uniform3fv(locs.uColorB, pal[1]); gl.uniform3fv(locs.uColorC, pal[2]);
    gl.uniform1f(locs.uScale, this.z.size); gl.uniform1f(locs.uDensity, this.z.dens);
    gl.uniform1f(locs.mvZoom, sh.zoom || 0); gl.uniform1f(locs.mvSpin, sh.spin || 0); gl.uniform1f(locs.mvTwist, sh.twist || 0); gl.uniform1f(locs.mvMirror, sh.mirror ? 1 : 0);
    for (const p of params) {
      const v = sh.params ? sh.params[p.name] : undefined;
      if (p.type === "float") gl.uniform1f(locs[p.name], Number.isFinite(v) ? v : p.def);
      else gl.uniform3fv(locs[p.name], hex3(/^#[0-9a-f]{6}$/i.test(v || "") ? v : p.def));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // le rendu occupe le coin bas-gauche du canevas partagé, soit le haut de l'image à cv.height - H
    g.drawImage(cv, 0, cv.height - H, W, H, 0, 0, w, h);
  }
}
