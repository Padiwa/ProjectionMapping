export const title = "coins, flèches du clavier, grille de déformation, rotation, image découpée";
export default async t => {
  const p = await t.app();
  await t.pickZone(0);
  let z = (await t.zones()).at(-1);
  // glisser un coin
  const [x, y] = await t.at(z.q[2]);
  const h = await p.evaluate(([x, y]) => {   // la poignée la plus proche de ce coin
    let best = null, d0 = 1e9;
    for (const e of document.querySelectorAll(".handle:not(.move)")) { const r = e.getBoundingClientRect(), d = Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y); if (d < d0) { d0 = d; best = [r.x + r.width / 2, r.y + r.height / 2]; } }
    return best;
  }, [x, y]);
  await p.mouse.move(h[0], h[1]); await p.mouse.down(); await p.mouse.move(h[0] + 20, h[1] + 10, { steps: 5 }); await p.mouse.move(h[0] + 40, h[1] + 20, { steps: 5 }); await p.mouse.up();
  await p.waitForTimeout(200);
  const s = await t.stage(), z2 = (await t.zones()).at(-1);
  const dx = (z2.q[2][0] - z.q[2][0]) * s.w, dy = (z2.q[2][1] - z.q[2][1]) * s.h;
  t.ok(Math.abs(dx - 40) < 4 && Math.abs(dy - 20) < 4, `glisser un coin le déplace (${dx.toFixed(1)}, ${dy.toFixed(1)} px)`);
  t.ok(JSON.stringify(z2.q[0]) === JSON.stringify(z.q[0]), "les autres coins ne bougent pas");
  // flèches : le coin choisi avance d'un pixel de projection par appui
  z = z2;
  // la zone reste choisie ; un clic dans le vide de la scène désélectionne le coin et sort le focus du panneau
  // (dans le panneau, les flèches servent à naviguer)
  await p.mouse.click(s.x + 5, s.y + s.h - 5);
  for (let i = 0; i < 10; i++) await p.keyboard.press("ArrowRight");
  await p.waitForTimeout(200);
  const z3 = (await t.zones()).at(-1);
  t.ok(z3.q.every((c, i) => c[0] > z.q[i][0] && Math.abs(c[1] - z.q[i][1]) < 1e-9), "flèche droite : la zone entière glisse vers la droite");
  // grille de déformation
  await p.selectOption("#cWarp", "3"); await p.waitForTimeout(200);
  let w = (await t.zones()).at(-1).warp;
  t.ok(w.nx === 3 && w.ny === 3 && w.d.length === 3, "grille 3 × 3 : neuf points");
  const pts = await p.locator(".handle:not(.move)").count();
  t.ok(pts >= 9, `les points de la grille ont leurs poignées (${pts} poignées)`);
  await p.selectOption("#cWarp", "2"); await p.waitForTimeout(150);
  w = (await t.zones()).at(-1).warp;
  t.ok(w.nx === 2, "retour à 4 coins");
  // pivoter d'un quart de tour : les coins tournent
  const q0 = (await t.zones()).at(-1).q;
  await p.click("#bRot"); await p.waitForTimeout(150);
  const q1 = (await t.zones()).at(-1).q;
  t.ok(JSON.stringify(q1) === JSON.stringify([q0[3], q0[0], q0[1], q0[2]]), "Pivoter : les coins tournent d'un cran");
  // image découpée
  await p.selectOption("#cFit", "cut"); await p.waitForTimeout(150);
  t.ok((await t.zones()).at(-1).fit === "cut", "Image découpée enregistrée");
};
