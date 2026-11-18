export const title = "scènes : contenu propre à chaque scène, masquage, durée, suppression";
const scenes = p => p.evaluate(() => JSON.parse(localStorage.getItem("mapping-vivant-scenes") || "null"));
export default async t => {
  const p = await t.app();
  await t.pickZone(0);
  const type1 = (await t.zones()).at(-1).type;
  await p.click("#bAddScene"); await p.waitForTimeout(300);
  t.ok(await p.locator("#sceneList .zrow").count() === 2 && /Scène 2/.test(await p.textContent("#sCurName")), "nouvelle scène : « Scène 2 », choisie");
  // dans la scène 2 : autre animation, et une zone masquée
  await t.pickZone(0);
  await p.selectOption("#cType", "fish"); await p.waitForTimeout(200);
  await p.locator("#zoneList .zrow").nth(1).locator(".zrow__eye").click(); await p.waitForTimeout(200);
  let Z = await t.zones();
  t.ok(Z.at(-1).type === "fish" && Z.at(-2).hidden === true, "scène 2 : Poissons dans la 1ʳᵉ zone, 2ᵉ zone masquée");
  await p.click("#sPrev"); await p.waitForTimeout(400);
  Z = await t.zones();
  t.ok(Z.at(-1).type === type1 && !Z.at(-2).hidden, `scène 1 : contenu d'origine (${type1}), rien de masqué`);
  await p.click("#sNext"); await p.waitForTimeout(400);
  Z = await t.zones();
  t.ok(Z.at(-1).type === "fish" && Z.at(-2).hidden, "retour en scène 2 : son contenu revient");
  // durée : passage automatique
  await p.click("#sCur"); await p.waitForTimeout(150);   // onglet Scènes des propriétés
  await p.selectOption("#sDur", "10"); await p.waitForTimeout(200);
  const sc = await scenes(p);
  t.ok(sc && JSON.stringify(sc).includes('"dur":10'), "durée de 10 s enregistrée");
  // le minuteur ne tourne que pendant le spectacle : pendant le calage, rien ne change tout seul
  await p.waitForTimeout(3000);
  t.ok(/Scène 2/.test(await p.textContent("#sCurName")), "pendant le calage, la scène ne change pas toute seule");
  await p.click("#bShow");
  await p.waitForTimeout(11000);
  t.ok(/Scène 1/.test(await p.textContent("#sCurName")), "pendant le spectacle, après 10 s : passage à la scène suivante");
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await p.click("#sNext"); await p.waitForTimeout(300);
  await p.click("#sCur"); await p.selectOption("#sDur", "0");
  // rechargement
  await t.reload();
  t.ok(await p.locator("#sceneList .zrow").count() === 2, "rechargement : les deux scènes sont gardées");
  // suppression en deux clics
  await p.click("#sCur"); await p.waitForTimeout(150);
  await p.click("#bDelScene"); await p.waitForTimeout(100);
  t.ok(await p.locator("#sceneList .zrow").count() === 2 && /Confirmer/.test(await p.textContent("#bDelScene")), "premier clic : demande de confirmation");
  await p.click("#bDelScene"); await p.waitForTimeout(300);
  t.ok(await p.locator("#sceneList .zrow").count() === 1, "second clic : scène supprimée");
};
