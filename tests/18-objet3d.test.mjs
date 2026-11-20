export const title = "objet 3D qui tourne : formes, axes, horloge commune, décalage, modèle, sortie";
export default async t => {
  const p = await t.app();
  await t.add("solid");
  const z = (await t.zones()).at(-1);
  t.ok(z.type === "solid" && z.solid.shape === "cube" && !(await p.isHidden("#solidCtl")), "Ajouter › Objet 3D : un cube, ses réglages visibles");
  await p.waitForFunction(() => sel.anim.obj, null, { timeout: 20000 });
  await p.waitForTimeout(400);
  const C = await t.at(t.centre(z.q)), s = await t.stage();
  const edge = await t.at([z.q[0][0] + .005, z.q[0][1] + .005]);
  const [mid, corner] = await t.lum(p, [C, edge], 6);
  t.ok(mid > 40 && corner < 10, `le cube est dessiné au milieu de la zone, fond noir autour (${mid} / ${corner})`);
  await t.shot(p, "objet3d");
  // il tourne : l'image change d'un instant à l'autre
  const img = () => p.evaluate(() => sel.cv.toDataURL());
  const i1 = await img(); await p.waitForTimeout(300);
  t.ok(i1 !== await img(), "il tourne sur lui-même");
  // toutes les formes, tous les axes et aspects, sans erreur
  const shapes = await p.$$eval("#solShape option", o => o.map(x => x.value).filter(v => v !== "model"));
  for (const sh of shapes) { await p.selectOption("#solShape", sh); await p.waitForTimeout(150); }
  for (const ax of ["x", "diag", "tumble", "y"]) { await p.selectOption("#solAxis", ax); await p.waitForTimeout(120); }
  for (const lk of ["solid", "wire", "edges"]) { await p.selectOption("#solLook", lk); await p.waitForTimeout(120); }
  t.ok(shapes.length === 7 && await p.evaluate(() => !!sel.anim.obj), `les ${shapes.length} formes, 4 axes et 3 aspects se dessinent`);
  await p.selectOption("#solShape", "cube");
  // horloge commune : deux objets à la même vitesse ont le même angle ; le décalage les écarte
  await t.add("solid"); await p.waitForTimeout(400);
  const ang = () => p.evaluate(() => zones.filter(o => o.type === "solid").map(o => o.anim.spin.rotation.y));
  let [a, b] = await ang();
  t.ok(Math.abs(a - b) < 1e-6, `deux objets 3D tournent ensemble (${a.toFixed(3)} / ${b.toFixed(3)} rad)`);
  await p.locator("#solPhase").fill("90"); await p.waitForTimeout(200);
  [a, b] = await ang();
  t.ok(Math.abs(b - a - Math.PI / 2) < 1e-3, "Décalage 90° : le second a un quart de tour d'avance");
  // pause : l'horloge s'arrête
  await p.click("#bPause"); await p.waitForTimeout(100);
  const [p1] = await ang(); await p.waitForTimeout(400); const [p2] = await ang();
  t.ok(p1 === p2, "Pause : les objets s'arrêtent");
  await p.click("#bPause");
  // la sortie : même angle, au même instant
  const out = await t.output();
  await out.waitForTimeout(1500);
  const [tc, to] = await Promise.all([p.evaluate(() => spinT), out.evaluate(() => spinT)]);
  t.ok(Math.abs(tc - to) < .3, `projecteur et aperçu sur la même horloge (écart ${Math.abs(tc - to).toFixed(3)} s)`);
  t.ok((await t.last(out)).zones.at(-1).solid.phase === 90, "la sortie reçoit les réglages");
  // ton modèle 3D
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.selectOption("#solShape", "model")]);
  await fc.setFiles(t.fixture("animal.glb"));
  await p.waitForFunction(() => sel.anim.state === "ready" && sel.anim.clips.length > 0, null, { timeout: 10000 });
  t.ok(/animal\.glb/.test(await p.textContent("#solName")) && /animal\.glb/.test(await p.textContent("#zoneList")), "Forme « Ton modèle 3D » : le fichier est demandé, chargé, animé");
  await out.waitForFunction(() => zones.at(-1).anim.state === "ready" && zones.at(-1).anim.clips.length > 0, null, { timeout: 10000 }).then(() => true, () => false)
    .then(ok => t.ok(ok, "la sortie reçoit le modèle et le fait tourner"));
  // gardé au rechargement, par scène
  await t.reload();
  t.ok((await t.zones()).at(-1).solid.shape === "model", "rechargement : réglages gardés");
};
