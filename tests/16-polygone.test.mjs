export const title = "zones polygones : triangle, sommets ajoutés ou retirés, découpe, sortie";
export default async t => {
  const p = await t.app();
  await t.add("triangle");
  let z = (await t.zones()).at(-1);
  t.ok(z.kind === "poly" && z.v.length === 3, "Ajouter › Triangle : une zone à 3 sommets");
  t.ok(await p.evaluate(() => sel.handles.filter(h => getComputedStyle(h).display !== "none").length) === 4 && /triangle/i.test(await p.textContent("#zoneList")), "3 poignées de sommet et la poignée ✥, « triangle » dans la liste");
  t.ok(await p.isHidden("#cWarp") && await p.isHidden("#cFit") && !(await p.isHidden("#polyRow")), "ni grille ni mode d'image ; les boutons de sommets sont là");
  // une image rouge, sans bords doux : rouge dans le triangle, noir dans les coins de sa boîte
  await p.selectOption("#cType", "media"); await p.waitForTimeout(200);
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#bPick")]);
  await fc.setFiles(t.fixture("rouge.png"));
  await p.locator("#cFeather").fill("0"); await p.waitForTimeout(800);
  z = (await t.zones()).at(-1);
  const inTri = await t.at(t.centre(z.v)), outTri = await t.at([z.v[2][0] + .03, z.v[0][1] + .04]);
  let [a, b] = await t.rgb(p, [inTri, outTri], 3);
  t.ok(a[0] > 180 && a[1] < 70 && b[0] < 20, `l'image est découpée en triangle (dedans ${a.join(",")}, coin de la boîte ${b.join(",")})`);
  // bords doux : plus sombre près d'un côté qu'au centre, sans déborder
  await p.locator("#cFeather").fill("0.2"); await p.waitForTimeout(400);
  const nearEdge = await t.at([(z.v[1][0] + z.v[2][0]) / 2, z.v[1][1] - .01]);
  const [c, d, e] = await t.rgb(p, [inTri, nearEdge, outTri], 2);
  t.ok(c[0] > 180 && d[0] < c[0] - 60 && e[0] < 20, `bords doux le long des côtés (centre ${c[0]}, près du côté ${d[0]}, dehors ${e[0]})`);
  // sommets
  await p.click("#bVAdd"); await p.waitForTimeout(200);
  z = (await t.zones()).at(-1);
  t.ok(z.v.length === 4 && /4 sommets/.test(await p.textContent("#zoneList")) && await p.evaluate(() => sel.handles.length) === 5, "Ajouter un sommet : 4 sommets, une poignée de plus");
  const hp = await p.evaluate(() => { const r = sel.handles[0].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.mouse.move(...hp); await p.mouse.down(); await p.mouse.move(hp[0] + 40, hp[1] - 30, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(200);
  const z2 = (await t.zones()).at(-1);
  t.ok(z2.v[0][0] > z.v[0][0] && z2.v[0][1] < z.v[0][1] && z2.v[1].join() === z.v[1].join(), "un sommet se déplace seul à la souris");
  for (let i = 0; i < 3; i++) await p.click("#bVAdd");
  t.ok((await t.zones()).at(-1).v.length === 7, "autant de sommets qu'on veut : 7");
  await p.click("#bVDel"); await p.waitForTimeout(150);
  t.ok((await t.zones()).at(-1).v.length === 6, "Retirer un sommet : 6");
  // la sortie projecteur
  const out = await t.output();
  await p.click("#bShow"); await out.waitForTimeout(2500);
  const oz = (await t.last(out)).zones.at(-1);
  t.ok(oz.kind === "poly" && oz.v.length === 6 && await out.evaluate(() => zones.at(-1).handles.length) === 7, "la sortie a le même polygone et ses poignées");
  const zf = (await t.zones()).at(-1), W = await out.evaluate(() => [innerWidth, innerHeight]), oc = t.centre(zf.v);
  const [o1] = await t.rgb(out, [[oc[0] * W[0], oc[1] * W[1]]], 3);
  t.ok(o1[0] > 150 && o1[1] < 70, `la sortie dessine le polygone (${o1.join(",")})`);
  await p.keyboard.press("Escape"); await p.click("#bShow"); await out.close(); await p.waitForTimeout(300);
  await t.reload();
  t.ok((await t.zones()).at(-1).v.length === 6, "rechargement : le polygone est gardé");
  // une zone à 4 coins devient polygone
  await t.pickZone(1);
  const n0 = (await t.zones()).length;
  await p.click("#bVAdd"); await p.waitForTimeout(200);
  const Z = await t.zones();
  t.ok(Z.length === n0 && Z.filter(o => o.kind === "poly").length === 2 && Z.some(o => o.kind === "poly" && o.v.length === 5), "zone à 4 coins + un sommet : polygone à 5 sommets, à la même place dans la liste");
  await t.shot(p, "polygone");
};
