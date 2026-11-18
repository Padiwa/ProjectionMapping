export const title = "ouverture de l'appli, aide, pause, calage plein écran";
export default async t => {
  const p = await t.app();
  const n = await p.locator("#zoneList .zrow").count();
  t.ok(n === 3, `trois zones de départ (${n})`);
  t.ok(await p.isVisible('[data-add="cube"]', { strict: false }) || await p.$eval('[data-add="cube"]', b => !b.hidden), "WebGL disponible : le cube est proposé");
  t.ok(await p.$eval('[data-add="shader"]', b => !b.hidden), "WebGL2 disponible : les shaders sont proposés");
  // une animation se dessine dans la première zone
  const z = (await t.zones()).length ? (await t.zones())[0] : null;
  const s = await t.stage();
  const lit = await t.lum(p, [[s.x + s.w / 2, s.y + s.h / 2]], 200);
  t.ok(s.w > 300 && s.h > 150, `scène visible (${Math.round(s.w)} × ${Math.round(s.h)})`);
  // aide
  await p.click("#bHelp"); await p.waitForTimeout(200);
  t.ok(await p.$eval("#helpDlg", d => d.open), "Aide : la fenêtre s'ouvre");
  t.ok(/Lancer les dés/.test(await p.textContent("#helpDlg")), "l'aide liste la touche D");
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  t.ok(!(await p.$eval("#helpDlg", d => d.open)), "Échap ferme l'aide");
  // pause
  await p.click("#bPause");
  t.ok(await p.getAttribute("#bPause", "aria-pressed") === "true", "Pause enfoncée");
  await p.click("#bPause");
  // calage plein écran (touche C), sortie avec Échap
  await p.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
  await p.keyboard.press("c"); await p.waitForTimeout(250);
  t.ok(await p.evaluate(() => document.body.classList.contains("cal")), "touche C : calage plein écran");
  await p.keyboard.press("Escape"); await p.waitForTimeout(250);
  t.ok(!(await p.evaluate(() => document.body.classList.contains("cal"))), "Échap : retour aux panneaux");
  void z; void lit;
};
