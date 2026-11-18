export const title = "fenêtre projecteur : suivi en direct, spectacle, télécommande";
export default async t => {
  const p = await t.app();
  const out = await t.output();
  t.ok(/connectée/i.test(await p.textContent("#bOut")), `le bouton indique la sortie reliée (« ${(await p.textContent("#bOut")).trim()} »)`);
  let st = await t.last(out);
  t.ok(st && st.zones.length === 3, "la sortie reçoit les trois zones");
  await t.pickZone(0); await p.fill("#zName", "Façade"); await p.waitForTimeout(400);
  st = await t.last(out);
  t.ok(st.zones.some(z => z.name === "Façade"), "un changement du contrôle arrive aussitôt à la sortie");
  // spectacle
  await p.click("#bShow"); await out.waitForTimeout(400);
  t.ok(await out.evaluate(() => document.body.classList.contains("show")), "Lancer le spectacle : la sortie cache les poignées");
  await p.click("#bShow"); await out.waitForTimeout(300);
  t.ok(!(await out.evaluate(() => document.body.classList.contains("show"))), "Arrêter le spectacle : retour au calage");
  // télécommande : Page suivante sur la fenêtre projecteur change la scène du contrôle
  await p.click("#bAddScene"); await p.waitForTimeout(300);
  await p.click("#sPrev"); await p.waitForTimeout(300);
  const before = await p.textContent("#sCurName");
  await out.keyboard.press("PageDown"); await p.waitForTimeout(500);
  const after = await p.textContent("#sCurName");
  t.ok(before !== after, `Page suivante sur la sortie : scène suivante (${before} → ${after})`);
  await out.keyboard.press("PageUp"); await p.waitForTimeout(500);
  t.ok(await p.textContent("#sCurName") === before, "Page précédente : retour, une seule fois (pas de double saut)");
};
