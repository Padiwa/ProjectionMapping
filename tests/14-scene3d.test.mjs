import fs from "node:fs";
export const title = "scène 3D : calage du projecteur, modèles .glb et .gltf, sortie";
export default async t => {
  const p = await t.app();
  await t.add("cube3d");
  await p.waitForFunction(() => document.getElementById("s3dCal").textContent.length > 0, null, { timeout: 20000 });
  const z = (await t.zones()).find(o => o.type === "scene3d");
  t.ok(z && z.kind === "cube", "cube avec objet 3D ajouté, Three.js chargé depuis vendor/");
  t.ok(/précis/.test(await p.textContent("#s3dCal")), `calage : « ${(await p.textContent("#s3dCal")).trim()} »`);
  // les 7 sommets calés tombent sur le cadre de la boîte 3D ; noir autour
  await p.locator("#s3dFrame").fill("0.15"); await p.locator("#s3dLight").fill("2.5"); await p.waitForTimeout(800);
  const s = await t.stage(), P = z.v.map(([u, v]) => [s.x + u * s.w, s.y + v * s.h]), C = t.centre(P);
  const onFrame = await t.lum(p, P.map(q => [q[0] + (C[0] - q[0]) * .04, q[1] + (C[1] - q[1]) * .04]));
  t.ok(onFrame.every(v => v > 40), `les 7 sommets tombent sur le cadre éclairé (${onFrame.join(", ")})`);
  const outside = await t.lum(p, [[C[0], P[0][1] - 40], [P[1][0] - 40, C[1]]]);
  t.ok(outside.every(v => v < 3), "autour du cube : noir");
  // modèle .glb
  for (const [file, clip] of [["animal.glb", "Idle"], ["animal.gltf", "Idle"]]) {
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#bModel")]);
    await fc.setFiles(t.fixture(file)); await p.waitForTimeout(1500);
    const clips = await p.$$eval("#s3dClip option", o => o.map(x => x.textContent));
    const cur = await p.$eval("#s3dClip", e => e.selectedOptions[0].textContent);
    t.ok((await p.textContent("#s3dName")).includes(file) && clips.length === 3 && cur === clip, `${file} : chargé, ${clips.length} animations, « ${cur} » choisie d'office`);
  }
  await p.locator("#s3dFrame").fill("0.03"); await p.waitForTimeout(800);
  const [mid] = await t.lum(p, [C], 20);
  t.ok(mid > 20, `le modèle est visible au centre du cube (${mid})`);
  await t.shot(p, "scene3d");
  // sortie : le modèle lui est envoyé
  const out = await t.output();
  await out.waitForTimeout(4000);
  await p.click("#bShow"); await out.waitForTimeout(800);
  const W = await out.evaluate(() => [innerWidth, innerHeight]), oc = t.centre(z.v);
  const [ol] = await t.lum(out, [[oc[0] * W[0], oc[1] * W[1]]], 20);
  t.ok(ol > 20, `sortie projecteur : la scène 3D s'affiche (${ol})`);
  // modèle déposé sur la fenêtre de contrôle : pas de boîte « Ouvrir », la sortie reste en plein écran
  await out.keyboard.press("f"); await out.waitForTimeout(400);
  const b64 = fs.readFileSync(t.fixture("animal.gltf")).toString("base64");
  await p.evaluate(b64 => { const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], "depose.gltf"));
    document.getElementById("stage").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true })); }, b64);
  await p.waitForTimeout(1500);
  t.ok((await p.textContent("#s3dName")).includes("depose.gltf") && await p.locator("#s3dClip option").count() === 3, "modèle glissé sur la fenêtre : chargé avec ses animations");
  await out.waitForTimeout(3000);
  t.ok(await out.evaluate(() => !!document.fullscreenElement), "la sortie est restée en plein écran");
  await out.evaluate(() => document.exitFullscreen()); await out.waitForTimeout(400);
  t.ok(/double-clic ou F/.test(await out.evaluate(() => document.querySelector("#toast, .toast")?.textContent || "")), "plein écran quitté sans le demander : la sortie dit comment le reprendre");
};
