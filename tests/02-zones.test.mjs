export const title = "ajouter, nommer, dupliquer, supprimer, ranger les zones";
const KINDS = { birds: "birds", fish: "fish", flowers: "flowers", butterflies: "butterflies", jelly: "jelly", fireflies: "fireflies", petals: "petals", tree: "tree", solar: "solar", media: "media", shader: "shader", cube: "cubeEdges", dice: "dice", cube3d: "scene3d" };
export default async t => {
  const p = await t.app();
  for (const k of Object.keys(KINDS)) await t.add(k);
  let Z = await t.zones();
  t.ok(Z.length === 3 + 14, `les 14 entrées du menu Ajouter créent une zone (${Z.length} zones)`);
  const types = Z.slice(3).map(z => z.type);
  t.ok(JSON.stringify(types) === JSON.stringify(Object.values(KINDS)), `bon type pour chacune (${types.join(", ")})`);
  t.ok(Z.slice(3).filter(z => z.kind === "cube").length === 3 && Z.filter(z => z.kind === "cube").every(z => z.v.length === 7), "cube, dé et objet 3D sont des cubes à 7 sommets");
  // nom
  await t.pickZone(0);
  await p.fill("#zName", "Mur gauche"); await p.waitForTimeout(200);
  Z = await t.zones();
  t.ok(Z[Z.length - 1].name === "Mur gauche" && (await p.locator("#zoneList .zrow__name").first().textContent()) === "Mur gauche", "renommer : la liste et la sauvegarde suivent");
  // dupliquer, supprimer
  await p.click("#bDup"); await p.waitForTimeout(200);
  Z = await t.zones();
  t.ok(Z.length === 18 && Z[Z.length - 1].name === "Mur gauche", "Dupliquer ajoute une copie au premier plan");
  await p.click("#bDel"); await p.waitForTimeout(200);
  t.ok((await t.zones()).length === 17, "Supprimer retire la zone choisie");
  // ranger : la zone du haut passe derrière
  const top = (await t.zones()).at(-1).name;
  await p.locator("#zoneList .zrow").first().locator(".icon-btn").nth(1).click(); await p.waitForTimeout(200);
  Z = await t.zones();
  t.ok(Z.at(-2).name === top, "flèche bas : la zone passe derrière la suivante");
  // tout est gardé au rechargement
  await t.reload();
  t.ok(await p.locator("#zoneList .zrow").count() === 17 && (await t.zones()).at(-2).name === top, "rechargement : zones, noms et ordre gardés");
};
