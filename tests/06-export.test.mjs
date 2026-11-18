import fs from "fs";
export const title = "exporter, importer et réinitialiser le calage";
export default async t => {
  const p = await t.app();
  await t.pickZone(0); await p.fill("#zName", "À garder"); await p.waitForTimeout(200);
  await p.click("#bFile");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#bExport")]);
  const file = await dl.path(), data = JSON.parse(fs.readFileSync(file, "utf8"));
  t.ok(data.app === "mapping-vivant" && data.zones.length === 3 && /\.json$/.test(dl.suggestedFilename()), `export : ${dl.suggestedFilename()}, ${data.zones.length} zones`);
  t.ok(data.zones.some(z => z.name === "À garder"), "l'export contient les réglages");
  // réinitialiser : deux clics
  await p.click("#bFile"); await p.click("#bReset"); await p.waitForTimeout(100);
  t.ok(/Confirmer/.test(await p.textContent("#bReset")), "Réinitialiser demande une confirmation");
  await p.click("#bReset"); await p.waitForTimeout(300);
  t.ok(!(await t.zones()).some(z => z.name === "À garder"), "réinitialisé : le nom a disparu");
  // importer l'export
  await p.click("#bFile");
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#bImport")]);
  await fc.setFiles(file); await p.waitForTimeout(500);
  t.ok((await t.zones()).some(z => z.name === "À garder") && /importé/.test(await p.textContent("#toast")), "import : le calage revient");
  // fichier qui n'est pas un export
  const bad = file + ".faux.json"; fs.writeFileSync(bad, '{"bonjour": 1}');
  await p.click("#bFile");
  const [fc2] = await Promise.all([p.waitForEvent("filechooser"), p.click("#bImport")]);
  await fc2.setFiles(bad); await p.waitForTimeout(400);
  t.ok(/non reconnu/.test(await p.textContent("#toast")) && (await t.zones()).length === 3, "un fichier étranger est refusé sans rien casser");
};
