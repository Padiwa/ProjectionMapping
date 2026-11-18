import fs from "fs";
import path from "path";
import { ROOT } from "./lib.mjs";
export const title = "shaders : les 28 modèles, zoom infini, rotation, sens, éditeur de code";
const BAR = `void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - .5 * iResolution.xy) / iResolution.y;
  float on = step(0., uv.x) * step(abs(uv.y), .06);
  fragColor = vec4(vec3(on), 1.);
}`;
export default async t => {
  const p = await t.app();
  await t.pickZone(0);
  await p.selectOption("#cType", "shader"); await p.waitForTimeout(300);
  const sh = async () => (await t.zones()).find(z => z.type === "shader").shader;
  // réglages de mouvement, communs à tous les shaders
  await p.locator("#shZoom").fill("1"); await p.locator("#shSpin").fill("1"); await p.locator("#shTwist").fill("1"); await p.click("#shMirror");
  let s = await sh();
  t.ok(s.zoom === 1 && s.spin === 1 && s.twist === 1 && s.mirror === true, "zoom infini, rotation, spirale et sens enregistrés");
  const ids = await p.$$eval("#shPreset option", o => o.map(x => x.value).filter(v => v !== "custom"));
  const bad = [];
  for (const id of ids) { await p.selectOption("#shPreset", id); await p.waitForTimeout(200); if (/rreur/.test(await p.textContent("#shStatus"))) bad.push(id); }
  t.ok(ids.length === 28 && !bad.length, `les ${ids.length} shaders compilent avec tous les mouvements actifs${bad.length ? " ; échecs : " + bad.join(", ") : ""}`);
  s = await sh();
  t.ok(s.zoom === 1 && s.mirror, "les mouvements restent en changeant de shader");
  // éditeur : code d'essai (une barre qui pointe à droite)
  for (const id of ["shZoom", "shTwist", "shSpin"]) await p.locator("#" + id).fill("0");
  await p.click("#shMirror");
  await p.click("#bShEdit"); await p.fill("#shCode", BAR); await p.click("#bShApply"); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  s = await sh();
  t.ok(s.id === "custom" && !(await p.isHidden("#bShReset")), "code modifié : shader « Personnalisé », bouton Code d'origine");
  const z = (await t.zones()).find(o => o.type === "shader"), C = await t.at(t.centre(z.q)), R = (await t.stage()).h * .08;
  const where = async () => { const L = await t.lum(p, [[C[0] + R, C[1]], [C[0] - R, C[1]]], 2); return L[0] > 128 ? "droite" : L[1] > 128 ? "gauche" : "?"; };
  t.ok(await where() === "droite", "rotation 0 : la barre pointe à droite");
  await p.click("#shMirror"); await p.waitForTimeout(250);
  t.ok(await where() === "gauche", "Inverser le sens : la barre est retournée");
  await p.click("#shMirror");
  const angle = async () => { const A = [...Array(36)].map((_, i) => i * Math.PI / 18); const L = await t.lum(p, A.map(a => [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]), 2); return A[L.indexOf(Math.max(...L))]; };
  const steps = async () => { const a = []; for (let i = 0; i < 5; i++) { a.push(await angle()); await p.waitForTimeout(250); } return a.slice(1).map((v, i) => { let d = v - a[i]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.round(d * 180 / Math.PI); }); };
  await p.locator("#shSpin").fill("1");
  const dp = await steps();
  t.ok(dp.every(d => d > 0), `rotation positive : sens des aiguilles d'une montre (${dp.join("°, ")}°)`);
  await p.locator("#shSpin").fill("-1");
  const dn = await steps();
  t.ok(dn.every(d => d < 0), `rotation négative : sens inverse (${dn.join("°, ")}°)`);
  // code faux : erreur affichée avec la ligne, l'ancien rendu reste
  await p.click("#bShEdit"); await p.fill("#shCode", BAR.replace("float on", "flot on")); await p.click("#bShApply"); await p.waitForTimeout(300);
  const err = await p.textContent("#shErr");
  t.ok(/ligne 3|line 3|3:/i.test(err) || /ERROR/i.test(err), `code faux : erreur signalée (« ${err.trim().split("\n")[0].slice(0, 70)} »)`);
  await p.keyboard.press("Escape");
  // ancien kaléidoscope « zoom » de la version précédente : réglages repris
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), a = html.indexOf("const SH_OLD = { kaleido: [`") + 28;
  const old = html.slice(a, html.indexOf("`] };", a)).replace(/\\`/g, "`").replace(/\\\\/g, "\\");
  await p.evaluate(src => { const d = JSON.parse(localStorage.getItem("mapping-vivant-v1")); d.find(z => z.type === "shader").shader = { id: "kaleido", base: "kaleido", src, params: { uSides: 8, uZoom: 1.5, uTwist: .5 } }; localStorage.setItem("mapping-vivant-v1", JSON.stringify(d)); }, old);
  await t.reload(); await t.pickZone(0); await p.waitForTimeout(300);
  t.ok(await p.inputValue("#shZoom") === "1.5" && await p.inputValue("#shTwist") === "0.5" && await p.locator("#shParams input[type=range]").count() === 1, "kaléidoscope de l'ancienne version : zoom et spirale repris, code d'origine");
  // la sortie reçoit les mouvements
  const out = await t.output();
  await p.locator("#shSpin").fill("-1"); await out.waitForTimeout(500);
  t.ok((await t.last(out)).zones.find(z => z.type === "shader").shader.spin === -1, "la sortie projecteur reçoit la rotation");
};
