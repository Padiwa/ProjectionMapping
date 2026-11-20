export const title = "objet 3D : une animation ou un shader par face";
export default async t => {
  const p = await t.app();
  await t.add("solid");
  await p.waitForFunction(() => sel.anim.obj, null, { timeout: 20000 });
  // chaque solide à faces planes est bien découpé en autant de faces que de lignes proposées
  const counts = await p.evaluate(() => Object.keys(SOLID_FACES).map(sh => [sh, facetize(Solid3D.prototype.geometry(sh)).count, faceNames(sh).length]));
  t.ok(counts.every(([, a, b]) => a === b), `faces trouvées = faces proposées (${counts.map(([s, a]) => s + " " + a).join(", ")})`);
  const rows = await p.$$eval("#solFaceList .field span", s => s.map(x => x.textContent));
  t.ok(!(await p.isHidden("#solFaces")) && rows.join() === "Droite,Gauche,Dessus,Dessous,Devant,Derrière", "cube : une ligne par face, nommée");
  // toutes les faces : Oiseaux
  await p.selectOption("#solAll", "birds"); await p.waitForTimeout(600);
  let s = (await t.zones()).at(-1).solid;
  t.ok(s.faces.length === 6 && s.faces.every(f => f === "birds") && await p.evaluate(() => sel.anim.faceAnims.length) === 6, "« Toutes » : les 6 faces ont leurs oiseaux");
  // une face : un shader
  await p.locator('#solFaceList select[data-face="4"]').selectOption("sh:kaleido"); await p.waitForTimeout(600);
  s = (await t.zones()).at(-1).solid;
  t.ok(s.faces[4] === "sh:kaleido" && s.faces[0] === "birds" && await p.inputValue("#solAll") === "*", "Devant : kaléidoscope, les autres gardent leurs oiseaux, « Toutes » indique « Différentes »");
  const lit = await p.evaluate(() => sel.anim.faceAnims.map(f => { const d = f.g.getImageData(0, 0, f.S, f.S).data; let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i] + d[i + 1] + d[i + 2]); return m; }));
  t.ok(lit.every(v => v > 150), "chaque face dessine son animation");
  const z = (await t.zones()).at(-1), C = await t.at(t.centre(z.q));
  const [mid] = await t.lum(p, [C], 8);
  t.ok(mid > 30, `l'objet est visible (${mid})`);
  await t.shot(p, "faces3d");
  // teinte unie : retour au matériau commun
  await p.locator('#solFaceList select[data-face="0"]').selectOption(""); await p.waitForTimeout(300);
  t.ok(await p.evaluate(() => sel.anim.faceAnims.length) === 5, "Teinte unie sur une face : 5 faces animées");
  // arêtes seules : pas de faces à remplir ; tore et modèle non plus
  await p.selectOption("#solLook", "wire"); await p.waitForTimeout(150);
  t.ok(await p.isHidden("#solFaces"), "Arêtes seules : pas de choix par face");
  await p.selectOption("#solLook", "edges");
  await p.selectOption("#solShape", "torus"); await p.waitForTimeout(150);
  t.ok(await p.isHidden("#solFaces"), "tore : pas de choix par face");
  await p.selectOption("#solShape", "dodeca"); await p.waitForTimeout(500);
  t.ok(await p.locator("#solFaceList select").count() === 12 && await p.evaluate(() => sel.anim.faceAnims.length) === 5, "dodécaèdre : 12 faces, les choix déjà faits sont repris");
  // la sortie
  const out = await t.output();
  await out.waitForTimeout(1500);
  t.ok(JSON.stringify((await t.last(out)).zones.at(-1).solid.faces) === JSON.stringify((await t.zones()).at(-1).solid.faces)
    && await out.evaluate(() => zones.at(-1).anim.faceAnims && zones.at(-1).anim.faceAnims.length === 5), "la sortie reçoit et dessine les faces");
};
