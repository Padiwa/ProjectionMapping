export const title = "rotation des zones à la poignée ⟳, centre des polygones";
const px = (q, s) => q.map(([x, y]) => [x * s.w, y * s.h]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export default async t => {
  const p = await t.app();
  await t.pickZone(0);
  const s = await t.stage(), z0 = (await t.zones()).at(-1);
  const rot = p.locator(".handle.rot:visible");
  t.ok(await rot.count() === 1, "une poignée ⟳ sur la zone choisie, et sur elle seule");
  // tourner d'un quart de tour (Maj : pas de 15°) autour de la poignée ✥
  const c = await p.evaluate(() => { const r = sel.handles.at(-1).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const r0 = await rot.boundingBox(), h = [r0.x + r0.width / 2, r0.y + r0.height / 2], R = dist(h, c);
  await p.mouse.move(...h); await p.mouse.down(); await p.keyboard.down("Shift");
  for (let k = 1; k <= 8; k++) { const a = -Math.PI / 2 + k / 8 * (Math.PI / 2 + .05); await p.mouse.move(c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)); }
  t.ok(/\+90°/.test(await rot.textContent()), `l'angle s'affiche pendant la rotation (${await rot.textContent()})`);
  await p.mouse.up(); await p.keyboard.up("Shift"); await p.waitForTimeout(200);
  const z1 = (await t.zones()).at(-1), A = px(z0.q, s), B = px(z1.q, s);
  const cc = [c[0] - s.x, c[1] - s.y], turned = A.map(([x, y]) => [cc[0] - (y - cc[1]), cc[1] + (x - cc[0])]);
  const err = Math.max(...B.map((b, i) => dist(b, turned[i])));
  t.ok(err < 2, `Maj : quart de tour exact, les 4 coins tournent autour du ✥ (écart ${err.toFixed(2)} px)`);
  t.ok(await rot.textContent() === "⟳", "relâchée, la poignée reprend son symbole");
  // triangle : la boîte du contenu est centrée sur le centre de gravité (le centre d'un shader y tombe)
  await t.add("triangle");
  await p.selectOption("#cType", "shader"); await p.waitForTimeout(300);
  const tri = (await t.zones()).at(-1), g = t.centre(tri.v);
  const bc = await p.evaluate(() => [(sel.bb[0] + sel.bb[2] / 2) / VW, (sel.bb[1] + sel.bb[3] / 2) / VH]);
  t.ok(Math.abs(bc[0] - g[0]) < 1e-3 && Math.abs(bc[1] - g[1]) < 1e-3, "triangle : le centre du contenu est au centre de gravité du triangle");
  const mv = await p.evaluate(() => [parseFloat(sel.handles.at(-1).style.left) / VW, parseFloat(sel.handles.at(-1).style.top) / VH]);
  t.ok(Math.abs(mv[0] - g[0]) < 1e-3 && Math.abs(mv[1] - g[1]) < 1e-3, "la poignée ✥ y est aussi");
  // un triangle tourne aussi ; la sortie suit
  const out = await t.output();
  const r1 = await rot.boundingBox(), c2 = await p.evaluate(() => { const r = sel.handles.at(-1).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.mouse.move(r1.x + r1.width / 2, r1.y + r1.height / 2); await p.mouse.down();
  await p.mouse.move(c2[0] + 60, c2[1] - 10, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
  const tri2 = (await t.zones()).at(-1), g2 = t.centre(tri2.v);
  t.ok(tri2.v[0].join() !== tri.v[0].join() && dist(g2, g) < 2e-3, "triangle tourné sur lui-même, son centre ne bouge pas");
  t.ok(JSON.stringify((await t.last(out)).zones.at(-1).v) === JSON.stringify(tri2.v), "la sortie projecteur reçoit la rotation");
};
