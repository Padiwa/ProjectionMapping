import fs from "fs";
import path from "path";
import { ROOT } from "./lib.mjs";
export const title = "dé : tirages réels, lancer, touche D depuis le projecteur, lancer seul";
export default async t => {
  const p = await t.app();
  await t.add("dice");
  const z = () => t.zones().then(Z => Z.find(o => o.type === "dice"));
  t.ok((await z()).kind === "cube" && !(await p.isHidden("#diceCtl")), "dé ajouté, réglages visibles");
  t.ok(await p.evaluate(() => getComputedStyle(document.getElementById("cDens").closest("label")).display === "none"), "réglage Quantité masqué (inutile pour un dé)");
  // les tirages : toujours un vrai coin de dé (code de l'appli exécuté ici)
  const src = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
  const diceThrow = new Function(cut("const DICE_DIR", "const seeded") + "; return diceThrow;")();
  let bad = 0; const seen = new Set();
  for (let i = 0; i < 3000; i++) { const v = diceThrow(Math.random); seen.add(v.join()); if (new Set(v).size < 3 || v[0] + v[1] === 7 || v[0] + v[2] === 7 || v[1] + v[2] === 7) bad++; }
  t.ok(!bad && seen.size === 24 && seen.has("1,2,3") && !seen.has("1,3,2"), "24 orientations possibles, jamais deux faces opposées, sens d'un vrai dé");
  const out = await t.output();
  await p.click("#bRoll"); await p.waitForTimeout(300);
  t.ok(/roule/.test(await p.textContent("#diceRes")) && /dé qui roule/.test(await p.textContent("#zoneList")), "pendant le lancer : « Le dé roule… », résultat caché dans la liste");
  await t.shot(p, "de-lancer");
  await p.waitForTimeout(2200);
  const d = (await z()).dice;
  t.ok((await p.textContent("#diceRes")).includes(`${d.vals[0]} dessus`), `résultat : ${(await p.textContent("#diceRes")).trim()}`);
  const od = (await t.last(out)).zones.find(o => o.type === "dice").dice;
  t.ok(od.vals.join() === d.vals.join() && od.at === d.at, "le projecteur a exactement le même tirage, au même instant");
  await out.keyboard.press("d"); await p.waitForTimeout(400);
  t.ok((await z()).dice.at > d.at, "touche D sur la fenêtre projecteur : le dé est relancé");
  await p.waitForTimeout(2300);
  await p.selectOption("#diceAuto", "5");
  const at1 = (await z()).dice.at;
  await p.waitForTimeout(7600);
  t.ok((await z()).dice.at > at1, "Lancer seul toutes les 5 s");
  await p.selectOption("#diceAuto", "0");
};
