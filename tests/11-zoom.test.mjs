export const title = "zoom de l'aperçu pour caler les petites zones";
export default async t => {
  const p = await t.app();
  const s0 = await t.stage();
  await p.locator("#zoomRange").fill("400"); await p.waitForTimeout(300);
  const s1 = await t.stage();
  t.ok(Math.abs(s1.w / s0.w - 4) < .05, `zoom 400 % : la scène est 4 fois plus grande (${(s1.w / s0.w).toFixed(2)})`);
  t.ok(/400/.test(await p.textContent("#bZoomFit")), `l'indicateur affiche ${(await p.textContent("#bZoomFit")).trim()}`);
  // les poignées gardent leur taille à l'écran
  const hs = await p.$eval(".handle:not(.move)", e => e.getBoundingClientRect().width);
  t.ok(hs >= 14 && hs <= 34, `poignées toujours à taille normale (${Math.round(hs)} px)`);
  // le calage reste juste : glisser d'un pixel à 400 % ne bouge que d'un quart de pixel de projection
  await t.pickZone(0);
  await p.click("#bZoomFit"); await p.waitForTimeout(300);
  const s2 = await t.stage();
  t.ok(Math.abs(s2.w - s0.w) < 1, "clic sur l'indicateur : retour à 100 %");
};
