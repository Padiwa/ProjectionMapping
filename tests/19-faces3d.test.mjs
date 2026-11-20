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
  // les couleurs d'une face, juste en dessous d'elle
  const row4 = p.locator("#solFaceList .facerow").nth(4);
  t.ok(await row4.locator("select[data-fpal]").count() === 1 && await row4.locator("input[type=color]").count() === 3, "sous la face Devant (shader) : un menu Couleurs et ses trois teintes");
  t.ok(await p.locator("#solFaceList .facerow").nth(0).locator("input[type=color]").count() === 0, "sous une face Oiseaux : le menu Couleurs seul (palettes)");
  const red = ["#ff0000", "#ff0000", "#ff0000"];
  for (let k = 0; k < 3; k++) await row4.locator("input[type=color]").nth(k).fill(red[k]);
  await p.waitForTimeout(400);
  s = (await t.zones()).at(-1).solid;
  const f4 = await p.evaluate(() => { const f = sel.anim.faceAnims.find(f => f.i === 4), d = f.g.getImageData(0, 0, f.S, f.S).data; let r = 0, g = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; } return { pal: f.fz.pal, r, g }; });
  t.ok(JSON.stringify(s.fcol[4]) === JSON.stringify(red) && await row4.locator("select[data-fpal]").inputValue() === "custom" && f4.pal === "custom" && f4.r > 4 * f4.g,
    "teintes rouges sur le shader de Devant : enregistrées, « Personnalisées », la face devient rouge");
  t.ok(await p.evaluate(() => sel.anim.faceAnims.length) === 6 && !s.fcol[0], "les autres faces gardent leurs couleurs, rien n'est relancé");
  await p.locator("#solFaceList .facerow").nth(0).locator("select[data-fpal]").selectOption("neon"); await p.waitForTimeout(300);
  t.ok((await t.zones()).at(-1).solid.fcol[0] === "neon" && await p.evaluate(() => sel.anim.faceAnims.find(f => f.i === 0).fz.pal) === "neon", "palette Néon pour les oiseaux de la face Droite");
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
  t.ok(await p.locator("#solFaceList select[data-face]").count() === 12 && await p.evaluate(() => sel.anim.faceAnims.length) === 5, "dodécaèdre : 12 faces, les choix déjà faits sont repris");
  // la sortie
  const out = await t.output();
  await out.waitForTimeout(1500);
  t.ok(await out.evaluate(() => { const f = zones.at(-1).anim.faceAnims.find(f => f.i === 4); return f && f.fz.pal === "custom" && f.fz.cols[0] === "#ff0000"; }), "la sortie reçoit les couleurs des faces");
  t.ok(JSON.stringify((await t.last(out)).zones.at(-1).solid.faces) === JSON.stringify((await t.zones()).at(-1).solid.faces)
    && await out.evaluate(() => zones.at(-1).anim.faceAnims && zones.at(-1).anim.faceAnims.length === 5), "la sortie reçoit et dessine les faces");
};
