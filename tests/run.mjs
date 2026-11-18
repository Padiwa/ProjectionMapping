// Lance les tests de bout en bout de Mapping vivant dans un vrai navigateur (Chromium, sans fenêtre).
//   node tests/run.mjs            tous les tests
//   node tests/run.mjs de scenes  seulement ceux dont le nom contient « de » ou « scenes »
// Chromium : variable CHROMIUM, sinon /usr/bin/chromium, chromium-browser ou google-chrome.
// Les captures d'écran vont dans tests/output/ (ignoré par git).
import { chromium } from "playwright-core";
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { DIR, exe, tools } from "./lib.mjs";

if (!exe) { console.error("Chromium introuvable : indique son chemin avec CHROMIUM=/chemin/vers/chromium"); process.exit(2); }
const only = process.argv.slice(2);
const files = fs.readdirSync(DIR).filter(f => f.endsWith(".test.mjs")).sort()
  .filter(f => !only.length || only.some(o => f.includes(o)));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"] });
let pass = 0, fail = 0;
const failed = [];
const t0 = Date.now();
for (const f of files) {
  const mod = await import(pathToFileURL(path.join(DIR, f)).href);
  console.log(`\n${f.replace(".test.mjs", "")} : ${mod.title || ""}`);
  const ctx = await browser.newContext({ viewport: mod.viewport || { width: 1440, height: 900 }, acceptDownloads: true });
  const t = tools(ctx);
  try {
    await Promise.race([mod.default(t), new Promise((_, rej) => setTimeout(() => rej(new Error("trop long (plus de 3 minutes)")), 180000))]);
  } catch (e) { t.ok(false, `arrêt du test : ${e.message.split("\n")[0]}`); }
  if (t.errors.length) t.ok(false, `erreurs JavaScript :\n      ${[...new Set(t.errors)].join("\n      ")}`);
  else t.ok(true, "aucune erreur JavaScript");
  await ctx.close();
  pass += t.pass; fail += t.fail;
  if (t.fail) failed.push(f);
}
await browser.close();
console.log(`\n${pass} vérifications réussies, ${fail} en échec (${files.length} fichiers, ${Math.round((Date.now() - t0) / 1000)} s)`);
if (failed.length) console.log("En échec : " + failed.join(", "));
process.exit(fail ? 1 : 0);
