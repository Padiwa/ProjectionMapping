export const title = "œil de la liste des zones : masquer et afficher";
export default async t => {
  const p = await t.app();
  const rows = p.locator("#zoneList .zrow");
  t.ok(await p.locator("#zoneList .zrow__eye").count() === await rows.count(), "un œil sur chaque zone");
  const out = await t.output();
  const sel0 = await p.locator('#zoneList [aria-current="true"] .zrow__name').textContent().catch(() => null);
  // poignées et contours visibles, sur l'aperçu et sur le projecteur
  const marks = pg => pg.evaluate(() => ({ h: [...document.querySelectorAll(".handle")].filter(e => e.getClientRects().length && getComputedStyle(e).display !== "none").length,
    poly: [...document.querySelectorAll("polygon.zpoly")].filter(e => getComputedStyle(e).display !== "none").length }));
  const before = await marks(p), outBefore = await marks(out);
  await rows.nth(1).locator(".zrow__eye").click(); await p.waitForTimeout(400);
  const r = rows.nth(1);
  t.ok(await r.evaluate(e => e.classList.contains("is-hidden")) && (await r.locator(".zrow__eye").getAttribute("aria-label")).startsWith("Afficher"), "zone masquée, l'œil propose « Afficher »");
  t.ok(/masquée/i.test(await r.locator(".zrow__meta").textContent()), "la ligne indique « Masquée dans cette scène »");
  t.ok(sel0 === await p.locator('#zoneList [aria-current="true"] .zrow__name').textContent().catch(() => null), "l'œil ne change pas la zone choisie");
  t.ok(await p.evaluate(() => document.activeElement.classList.contains("zrow__eye")), "le focus reste sur l'œil (clavier)");
  t.ok((await t.last(out)).zones.filter(z => z.hidden).length === 1, "la sortie projecteur masque la zone");
  const after = await marks(p), outAfter = await marks(out);
  t.ok(before.h - after.h === 5 && before.poly - after.poly === 1, `aperçu : les 5 poignées et le contour de la zone masquée disparaissent (${before.h} → ${after.h} poignées)`);
  t.ok(outBefore.h - outAfter.h === 5 && outBefore.poly - outAfter.poly === 1, `projecteur : ses poignées et son contour disparaissent aussi (${outBefore.h} → ${outAfter.h} poignées)`);
  await t.reload();
  t.ok(await rows.nth(1).evaluate(e => e.classList.contains("is-hidden")), "masquage gardé au rechargement");
  await rows.nth(1).locator(".zrow__eye").click(); await p.waitForTimeout(300);
  t.ok(!(await rows.nth(1).evaluate(e => e.classList.contains("is-hidden"))), "second clic : la zone revient");
  t.ok((await marks(p)).h === before.h, "ses poignées reviennent avec elle");
};
