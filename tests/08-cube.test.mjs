export const title = "cube : effets de volume, séparer les faces, copier sur les trois faces";
export default async t => {
  const p = await t.app();
  await t.add("cube");
  let z = (await t.zones()).at(-1);
  t.ok(z.kind === "cube" && z.v.length === 7 && z.cmap === "screen", "cube ajouté : 7 sommets, vue du projecteur");
  // les effets de volume ne sont proposés que pour un cube
  const typeBtn = p.locator("#cType").locator("xpath=preceding-sibling::button[1]");
  await typeBtn.click(); await p.waitForTimeout(150);
  t.ok(await p.locator("#pickPop summary", { hasText: "Effets de volume" }).count() === 1, "menu Animation : la catégorie Effets de volume est là");
  await p.keyboard.press("Escape");
  await t.pickZone(1);
  await typeBtn.click(); await p.waitForTimeout(150);
  t.ok(await p.locator("#pickPop summary", { hasText: "Effets de volume" }).count() === 0, "pour une zone plate, elle est cachée");
  await p.keyboard.press("Escape");
  await t.pickZone(0);
  // chaque effet se dessine
  for (const eff of ["cubeEdges", "cubeLight", "cubeSeq", "cubeWire", "cubeFlip"]) {
    await p.selectOption("#cType", eff); await p.waitForTimeout(700);
    const s = await t.stage(), pts = z.v.map(([u, v]) => [s.x + u * s.w, s.y + v * s.h]), c = t.centre(pts);
    let L = [];   // plusieurs mesures : certains effets s'éteignent un instant (Faces en séquence)
    for (let k = 0; k < 4; k++) { L.push(...await t.lum(p, [[c[0], c[1]], ...pts.map(q => [q[0] + (c[0] - q[0]) * .2, q[1] + (c[1] - q[1]) * .2])], 6)); await p.waitForTimeout(250); }
    t.ok(Math.max(...L) > 15, `${eff} : quelque chose s'allume sur le cube (max ${Math.max(...L)})`);
  }
  // séparer les faces
  await p.selectOption("#cType", "cubeEdges"); await p.waitForTimeout(150);
  await p.click("#bSplit"); await p.waitForTimeout(400);
  const Z = await t.zones(), faces = Z.filter(o => o.link);
  t.ok(Z.length === 6 && faces.length === 3 && new Set(faces.map(f => f.link.g)).size === 1, "Séparer les faces : trois zones liées remplacent le cube");
  t.ok(faces.every(f => f.type === "shader"), "un effet de volume devient un kaléidoscope sur chaque face");
  t.ok(faces.map(f => f.name).join(" | ") === "Cube, dessus | Cube, gauche | Cube, droite", `noms des faces : ${faces.map(f => f.name).join(", ")}`);
  // copier sur les trois faces
  await p.selectOption("#cType", "fish"); await p.waitForTimeout(150);
  await p.click("#bCopyFaces"); await p.waitForTimeout(200);
  t.ok((await t.zones()).filter(o => o.link).every(f => f.type === "fish"), "Copier sur les trois faces : les trois montrent Poissons");
  void z;
};
