export const title = "sélecteur de couleur : dans l'écran, code hexadécimal, teintes personnalisées";
export const viewport = { width: 1280, height: 640 };
export default async t => {
  const p = await t.app();
  await t.pickZone(0);
  await p.selectOption("#cType", "shader"); await p.waitForTimeout(300);
  await p.locator("#col2").scrollIntoViewIfNeeded();
  await p.click("#col2"); await p.waitForTimeout(250);
  const open = await p.evaluate(() => document.getElementById("colorPop").matches(":popover-open"));
  const r = await p.$eval("#colorPop", e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; });
  t.ok(open, "clic sur une teinte : le sélecteur de l'appli s'ouvre");
  t.ok(r[0] >= 0 && r[1] >= 0 && r[2] <= 1280 && r[3] <= 640, `il tient dans l'écran (${r.map(Math.round).join(", ")})`);
  t.ok(await p.isVisible("#cpArea") && await p.isVisible("#cpHue"), "carré de sélection et barre des teintes présents");
  await p.fill("#cpHex", "#00ff88"); await p.press("#cpHex", "Enter"); await p.waitForTimeout(250);
  const z = (await t.zones()).at(-1);
  t.ok(z.pal === "custom" && z.cols[2] === "#00ff88", `teinte 3 enregistrée (${z.cols && z.cols[2]}), couleurs « Personnalisées »`);
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  t.ok(!(await p.evaluate(() => document.getElementById("colorPop").matches(":popover-open"))), "Échap ferme le sélecteur");
  // glisser dans le carré change la couleur
  await p.click("#col0"); await p.waitForTimeout(200);
  const a = await p.$eval("#cpArea", e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
  await p.mouse.click(a[0] + a[2] * .9, a[1] + a[3] * .1); await p.waitForTimeout(200);
  const c0 = (await t.zones()).at(-1).cols[0];
  t.ok(/^#[0-9a-f]{6}$/.test(c0) && c0 !== z.cols[0], `clic dans le carré : nouvelle teinte 1 (${c0})`);
};
