// Outils communs aux tests de bout en bout (voir run.mjs pour les lancer).
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

export const DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(DIR, "..");
export const APP = pathToFileURL(path.join(ROOT, "index.html")).href;
const OUT = path.join(DIR, "output");
const FIX = path.join(DIR, "fixtures");
const KEY = "mapping-vivant-v1";

// tout le code de l'appli, dans l'ordre de chargement (pour les tests qui exécutent une fonction de l'appli)
export function appSource() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  return [html, ...[...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => fs.readFileSync(path.join(ROOT, m[1]), "utf8"))].join("\n");
}

export const exe = process.env.CHROMIUM || ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"].find(f => fs.existsSync(f));

// Outils donnés à chaque test
export function tools(ctx) {
  const t = { ctx, pass: 0, fail: 0, errors: [], page: null };
  t.ok = (c, msg) => { if (c) t.pass++; else t.fail++; console.log(`  ${c ? "✓" : "✗"} ${msg}`); return !!c; };
  t.watch = (p, who) => {
    p.on("pageerror", e => t.errors.push(`${who} : ${e.message}`));
    p.on("console", m => { if (m.type() === "error") t.errors.push(`${who} : ${m.text()}`); });
    return p;
  };
  t.wait = ms => new Promise(r => setTimeout(r, ms));
  t.fixture = name => path.join(FIX, name);
  // la fenêtre de contrôle, sur un navigateur neuf (stockage vide : les zones par défaut)
  t.app = async () => { const p = t.watch(await ctx.newPage(), "contrôle"); await p.goto(APP); await p.waitForTimeout(500); return (t.page = p); };
  t.reload = async (p = t.page) => { await p.reload(); await p.waitForTimeout(600); };
  // zones enregistrées ; au tout début, l'appli n'a encore rien enregistré : on provoque un enregistrement
  t.zones = async (p = t.page) => {
    const read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || "[]"), KEY);
    let Z = await read();
    if (!Z.length) { const b = p.locator("#zoneList .zrow").first().locator(".icon-btn").nth(1); if (await b.isEnabled()) { await b.click(); await p.locator("#zoneList .zrow").nth(1).locator(".icon-btn").first().click(); await p.waitForTimeout(100); Z = await read(); } }
    return Z;
  };
  t.add = async (kind, p = t.page) => { await p.click("#bAdd"); await p.click(`[data-add="${kind}"]`); await p.waitForTimeout(300); };
  t.pickZone = async (i, p = t.page) => { await p.locator("#zoneList .zrow__pick").nth(i).click(); await p.waitForTimeout(150); };
  t.stage = (p = t.page) => p.evaluate(() => { const r = document.getElementById("stage").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  // point de la scène (coordonnées 0..1 d'une zone) → pixel de la page
  t.at = async ([u, v], p = t.page) => { const s = await t.stage(p); return [s.x + u * s.w, s.y + v * s.h]; };
  t.centre = pts => [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length];
  // couleur moyenne (r, g, b) autour de points de la page, panneaux et poignées masqués
  t.rgb = async (p, pts, r = 3) => {
    const css = await p.addStyleTag({ content: "#panel,#overlay,#toast,.pickpop,.colorpop{visibility:hidden!important}" });
    const b64 = (await p.screenshot()).toString("base64");
    await css.evaluate(e => e.remove());
    return p.evaluate(async ({ b64, pts, r }) => {
      const im = new Image(); im.src = "data:image/png;base64," + b64; await im.decode();
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      return pts.map(([x, y]) => {
        const d = g.getImageData(Math.round(x) - r, Math.round(y) - r, 2 * r, 2 * r).data, s = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k];
        return s.map(v => Math.round(v / (d.length / 4)));
      });
    }, { b64, pts, r });
  };
  t.lum = async (p, pts, r) => (await t.rgb(p, pts, r)).map(c => Math.round((c[0] + c[1] + c[2]) / 3));
  // la fenêtre projecteur ; window.__last garde le dernier état reçu du contrôle
  t.output = async (p = t.page) => {
    const [out] = await Promise.all([ctx.waitForEvent("page"), p.click("#bOut")]);
    t.watch(out, "sortie"); await out.waitForLoadState();
    await out.evaluate(() => { const c = new BroadcastChannel("mapping-vivant"); c.onmessage = e => { if (e.data && e.data.type === "state") window.__last = e.data; }; });
    await out.waitForTimeout(800);
    await p.click("#bPause"); await p.waitForTimeout(150); await p.click("#bPause");   // renvoie l'état, maintenant que l'écoute est en place
    await out.waitForTimeout(500);
    return out;
  };
  t.last = out => out.evaluate(() => window.__last);
  t.shot = (p, name, opts = {}) => { fs.mkdirSync(OUT, { recursive: true }); return p.screenshot({ path: path.join(OUT, name + ".png"), ...opts }); };
  return t;
}

