/* Mapping vivant · Sélecteur de couleur et menus des listes longues */
"use strict";

/* ---------------- Sélecteur de couleur intégré ----------------
   Remplace celui du navigateur (qui peut s'ouvrir hors de l'écran) pour toutes les couleurs des panneaux :
   un clic sur un champ couleur ouvre ce sélecteur, placé pour rester entièrement visible. */
const CP_SWATCHES = ["#ffffff", "#ffe6b3", "#ffd23f", "#ff8c42", "#ff3b3b", "#ff9ec7", "#ff3fd0", "#b57bff",
  "#7a6bff", "#3b82f6", "#8fd3ff", "#29f0ff", "#00ffe1", "#4dff7a", "#b4ff4f", "#9a9a9a"];
let cpTarget = null;
function cpEmit(hex) {   // envoie la couleur au champ d'origine, comme s'il avait été modifié à la main
  if (!cpTarget) return;
  cpTarget.value = hex;
  cpTarget.dispatchEvent(new Event("input", { bubbles: true }));
  for (const b of $("cpSwatches").children) b.setAttribute("aria-pressed", String(b.dataset.c === hex));
}
const cp = { h: 0, s: 0, v: 1 };   // teinte 0-360, saturation et valeur 0-1 : le carré et la barre
function hsv2hex(h, sat, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * sat * Math.max(0, Math.min(k, 4 - k, 1)); };
  return "#" + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}
function hex2hsv(hex) {
  const [r, g, b] = hex3(hex), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  return [h, mx ? d / mx : 0, mx];
}
function cpDraw() {   // place les repères du carré et de la barre
  $("cpArea").style.setProperty("--cp-base", hsv2hex(cp.h, 1, 1));
  Object.assign($("cpAreaThumb").style, { left: cp.s * 100 + "%", top: (1 - cp.v) * 100 + "%" });
  $("cpHueThumb").style.left = cp.h / 3.6 + "%";
  $("cpHue").setAttribute("aria-valuenow", String(Math.round(cp.h)));
  $("cpArea").setAttribute("aria-valuetext", `saturation ${Math.round(cp.s * 100)} %, luminosité ${Math.round(cp.v * 100)} %`);
}
function cpShow(hex) {   // met le carré, la barre et le code sur cette couleur
  const [h, sat, v] = hex2hsv(hex);
  if (sat > 0 && v > 0) cp.h = h;   // un gris ou un noir n'a pas de teinte : on garde celle d'avant
  cp.s = sat; cp.v = v; cpDraw();
  if (document.activeElement !== $("cpHex")) $("cpHex").value = hex;
  for (const b of $("cpSwatches").children) b.setAttribute("aria-pressed", String(b.dataset.c === hex));
}
function cpApply() { cpDraw(); const hex = hsv2hex(cp.h, cp.s, cp.v); $("cpHex").value = hex; cpEmit(hex); }
/* Menu des listes longues : remplace l'affichage d'un <select> (qui reste la source de la valeur) */
let pickFrom = null;
function pickMenu(select) {
  const btn = document.createElement("button"), txt = document.createElement("span");
  btn.type = "button"; btn.className = "pick"; btn.setAttribute("aria-haspopup", "menu"); btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = '<svg aria-hidden="true"><use href="#i-down"/></svg>'; btn.prepend(txt);
  const span = select.closest("label")?.querySelector("span");
  if (span) { span.id = span.id || select.id + "Lbl"; btn.setAttribute("aria-labelledby", span.id + " " + (txt.id = select.id + "Val")); }
  select.classList.add("pick-native"); select.tabIndex = -1; select.setAttribute("aria-hidden", "true");
  select.before(btn);   // le bouton devient le champ de l'étiquette
  const refresh = () => { txt.textContent = select.selectedOptions[0] ? select.selectedOptions[0].textContent : ""; btn.disabled = select.disabled; };
  const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(select, "value", { get() { return d.get.call(this); }, set(v) { d.set.call(this, v); refresh(); }, configurable: true });
  select.addEventListener("change", refresh);
  btn.onclick = () => pickOpen(select, btn);
  select._pickRefresh = refresh; refresh();
}
function pickOpen(select, btn) {
  const pop = $("pickPop");
  if (pickFrom === select && pop.matches(":popover-open")) { pop.hidePopover(); return; }
  pickFrom = select;
  const opt = o => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pickpop__opt"; b.role = "menuitemradio"; b.textContent = o.textContent; b.disabled = o.disabled;
    b.setAttribute("aria-checked", String(o.selected)); if (o.selected) b.setAttribute("aria-current", "true");
    b.onclick = () => { select.value = o.value; select.dispatchEvent(new Event("change", { bubbles: true })); pop.hidePopover(); btn.focus(); };
    return b;
  };
  const kids = [];
  for (const c of select.children) {
    if (c.hidden || (c.tagName === "OPTGROUP" && c.disabled)) continue;
    if (c.tagName === "OPTION") { kids.push(opt(c)); continue; }
    const opts = [...c.children].filter(o => !o.hidden);
    if (!opts.length) continue;
    const det = document.createElement("details"), sum = document.createElement("summary");
    sum.textContent = `${c.label} (${opts.length})`; det.append(sum, ...opts.map(opt));
    det.open = opts.some(o => o.selected) || select.querySelectorAll("optgroup").length === 1;   // la catégorie du choix en cours est ouverte
    kids.push(det);
  }
  pop.replaceChildren(...kids);
  pop.showPopover(); btn.setAttribute("aria-expanded", "true");
  // sous le bouton si la place suffit, sinon au-dessus ; toujours dans l'écran, avec défilement si besoin
  const place = () => {
    const r = btn.getBoundingClientRect(), W = Math.min(Math.max(r.width, 256), innerWidth - 16);
    pop.style.width = W + "px"; pop.style.maxHeight = "";
    const below = innerHeight - r.bottom - 12, above = r.top - 12, up = pop.scrollHeight > below && above > below;
    const H = Math.min(pop.scrollHeight + 2, up ? above : below, innerHeight - 16);
    pop.style.maxHeight = Math.max(120, H) + "px";
    const h = pop.offsetHeight;
    pop.style.top = Math.max(8, Math.min(up ? r.top - h - 4 : r.bottom + 4, innerHeight - h - 8)) + "px";
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - W - 8)) + "px";
  };
  place();
  pop.ontoggle = e => { if (e.newState === "closed") { btn.setAttribute("aria-expanded", "false"); pickFrom = null; } };
  pop.querySelectorAll("details").forEach(dt => dt.addEventListener("toggle", place));
  (pop.querySelector('[aria-current="true"]') || pop.querySelector("button, summary"))?.focus();
  pop.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
}
if (ROLE === "control") { pickMenu($("shPreset")); pickMenu(ctl.type); }   // les listes Shader et Animation
if (ROLE === "control") $("pickPop").addEventListener("keydown", e => {   // flèches haut et bas entre les choix et les catégories
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const items = [...$("pickPop").querySelectorAll("summary, details[open] > .pickpop__opt, :scope > .pickpop__opt")].filter(b => !b.disabled);
  const i = items.indexOf(document.activeElement);
  items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
});

function cpOpen(input) {
  const pop = $("colorPop");
  cpTarget = input; cpShow(input.value.toLowerCase());
  if (pop.showPopover) { if (!pop.matches(":popover-open")) pop.showPopover(); } else pop.classList.add("is-open");
  // sous le champ si la place suffit, sinon au-dessus ; jamais hors de l'écran
  const r = input.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  let top = r.bottom + 6;
  if (top + h > window.innerHeight - 8) top = r.top - h - 6;
  pop.style.top = Math.max(8, Math.min(top, window.innerHeight - h - 8)) + "px";
  pop.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + "px";
  $("cpSwatches").querySelector('[aria-pressed="true"]')?.focus() || $("cpSwatches").firstChild.focus();
}
if (ROLE === "control") {
  $("cpSwatches").replaceChildren(...CP_SWATCHES.map(c => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "swatch"; b.dataset.c = c; b.style.background = c;
    b.setAttribute("aria-label", c); b.title = c;
    b.onclick = () => { cpShow(c); cpEmit(c); };
    return b;
  }));
  // carré : glisser pour la saturation (horizontal) et la luminosité (vertical) ; barre : glisser pour la teinte
  const drag = (el, fn) => {
    const at = e => { const r = el.getBoundingClientRect(); fn(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)); cpApply(); };
    el.addEventListener("pointerdown", e => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.focus(); at(e); });
    el.addEventListener("pointermove", e => { if (el.hasPointerCapture(e.pointerId)) at(e); });
  };
  drag($("cpArea"), (x, y) => { cp.s = x; cp.v = 1 - y; });
  drag($("cpHue"), x => { cp.h = x * 360; });
  { const g = $("cpHueCv").getContext("2d"); for (let x = 0; x < 360; x++) { g.fillStyle = hsv2hex(x, 1, 1); g.fillRect(x, 0, 1, 1); } }   // le spectre des teintes
  // clavier : flèches (Maj pour aller plus vite) ; les flèches ne déplacent pas la zone en même temps
  $("cpArea").addEventListener("keydown", e => {
    const st = e.shiftKey ? .1 : .02, d = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    cp.s = clamp(cp.s + d[0], 0, 1); cp.v = clamp(cp.v + d[1], 0, 1); cpApply();
  });
  $("cpHue").addEventListener("keydown", e => {
    const st = e.shiftKey ? 10 : 2, d = { ArrowLeft: -st, ArrowDown: -st, ArrowRight: st, ArrowUp: st }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    cp.h = clamp(cp.h + d, 0, 360); cpApply();
  });
  $("cpHex").addEventListener("input", () => {
    let v = $("cpHex").value.trim().toLowerCase();
    if (/^[0-9a-f]{6}$/.test(v)) v = "#" + v;
    if (/^#[0-9a-f]{6}$/.test(v)) { cpShow(v); cpEmit(v); }
  });
  // le champ couleur du navigateur n'ouvre plus sa propre fenêtre : il ouvre celle-ci
  document.addEventListener("click", e => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.type === "color" && t.closest("#panel")) { e.preventDefault(); cpOpen(t); }
  }, true);
  document.addEventListener("pointerdown", e => {   // repli sans Popover API : fermer en cliquant ailleurs
    const pop = $("colorPop");
    if (!pop.showPopover && pop.classList.contains("is-open") && !pop.contains(e.target) && e.target.type !== "color") pop.classList.remove("is-open");
  });
}
