export const title = "œil de la liste des zones : masquer et afficher";
export default async t => {
  const p = await t.app();
  const rows = p.locator("#zoneList .zrow");
  t.ok(await p.locator("#zoneList .zrow__eye").count() === await rows.count(), "un œil sur chaque zone");
  const out = await t.output();
  const sel0 = await p.locator('#zoneList [aria-current="true"] .zrow__name').textContent().catch(() => null);
  await rows.nth(1).locator(".zrow__eye").click(); await p.waitForTimeout(400);
  const r = rows.nth(1);
  t.ok(await r.evaluate(e => e.classList.contains("is-hidden")) && (await r.locator(".zrow__eye").getAttribute("aria-label")).startsWith("Afficher"), "zone masquée, l'œil propose « Afficher »");
  t.ok(/masquée/i.test(await r.locator(".zrow__meta").textContent()), "la ligne indique « Masquée dans cette scène »");
  t.ok(sel0 === await p.locator('#zoneList [aria-current="true"] .zrow__name').textContent().catch(() => null), "l'œil ne change pas la zone choisie");
  t.ok(await p.evaluate(() => document.activeElement.classList.contains("zrow__eye")), "le focus reste sur l'œil (clavier)");
  t.ok((await t.last(out)).zones.filter(z => z.hidden).length === 1, "la sortie projecteur masque la zone");
  await t.reload();
  t.ok(await rows.nth(1).evaluate(e => e.classList.contains("is-hidden")), "masquage gardé au rechargement");
  await rows.nth(1).locator(".zrow__eye").click(); await p.waitForTimeout(300);
  t.ok(!(await rows.nth(1).evaluate(e => e.classList.contains("is-hidden"))), "second clic : la zone revient");
};
