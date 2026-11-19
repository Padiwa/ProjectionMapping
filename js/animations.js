/* Mapping vivant · Les animations dessinées : oiseaux, poissons, fleurs, papillons, méduses, lucioles, pétales, sapin, système solaire */
"use strict";

/* ---------------- Animation: Oiseaux ---------------- */
class Birds {
  constructor(z) { this.z = z; this.list = []; }
  target(w, h) { return Math.round(16 * this.z.dens); }
  recolor() { for (const b of this.list) b.col = pick(PAL.birds[this.z.pal]); }
  rescale(k) { for (const b of this.list) b.s *= k; }
  spawn(w, h, anywhere) {
    const s = h * rand(0.075, 0.12) * this.z.size;
    const flock = this.list.length ? this.list[(Math.random() * this.list.length) | 0] : null;
    return {
      x: anywhere ? rand(0, w) : -s * 2, y: flock && !anywhere ? clamp(flock.y + rand(-h * .1, h * .1), 0, h) : rand(h * .1, h * .9),
      vx: rand(.7, 1), vy: rand(-.15, .15), s, ph: rand(0, TAU), fr: rand(7, 10), glide: 0,
      col: pick(PAL.birds[this.z.pal]), far: Math.random() < .3
    };
  }
  update(dt, w, h, t) {
    const n = this.target(w, h);
    while (this.list.length < n) this.list.push(this.spawn(w, h, this.list.length < n * .7 && t < 0.5));
    if (this.list.length > n) this.list.length = n;
    const base = h * 0.22 * this.z.speed, L = this.list;
    for (const b of L) {
      let cx = 0, cy = 0, ax = 0, ay = 0, sx = 0, sy = 0, c = 0;
      for (const o of L) {
        if (o === b) continue;
        const dx = o.x - b.x, dy = o.y - b.y, d2 = dx * dx + dy * dy, R = h * .25;
        if (d2 < R * R) {
          c++; cx += o.x; cy += o.y; ax += o.vx; ay += o.vy;
          const md = b.s * 2.2;
          if (d2 < md * md) { const d = Math.sqrt(d2) || 1; sx -= dx / d; sy -= dy / d; }
        }
      }
      let fx = .9 - b.vx, fy = Math.sin(t * .4 + b.ph) * .12 - b.vy;   // vent dominant vers la droite
      if (c) {
        fx += ((cx / c - b.x) / h) * .8 + (ax / c - b.vx) * .6;
        fy += ((cy / c - b.y) / h) * .8 + (ay / c - b.vy) * .6;
      }
      fx += sx * .5; fy += sy * .5;
      if (b.y < h * .08) fy += .6; if (b.y > h * .92) fy -= .6;
      b.vx += fx * dt * 1.5; b.vy += fy * dt * 1.5;
      const sp = Math.hypot(b.vx, b.vy), mx = 1.25, mn = .55;
      if (sp > mx) { b.vx *= mx / sp; b.vy *= mx / sp; } else if (sp < mn) { b.vx *= mn / sp; b.vy *= mn / sp; }
      const k = b.far ? .7 : 1;
      b.x += b.vx * base * dt * k; b.y += b.vy * base * dt * k;
      // vol plané de temps en temps
      if (b.glide > 0) b.glide -= dt; else if (Math.random() < dt * .15) b.glide = rand(.6, 1.6);
      b.ph += dt * b.fr * (b.glide > 0 ? .25 : 1) * (.6 + .4 * this.z.speed);
      if (b.x > w + b.s * 3) Object.assign(b, this.spawn(w, h, false));
      if (b.x < -b.s * 4) b.x = w + b.s * 2;
    }
  }
  draw(g, w, h) {
    g.lineJoin = "round"; g.lineCap = "round";
    const L = this.list.slice().sort((a, b) => (b.far - a.far));
    for (const b of L) {
      const s = b.s * (b.far ? .65 : 1);
      const dir = b.vx >= 0 ? 1 : -1;
      const flap = b.glide > 0 ? .15 + Math.sin(b.ph) * .1 : Math.sin(b.ph);
      g.save();
      g.translate(b.x, b.y); g.scale(dir, 1); g.rotate(Math.atan2(b.vy, Math.abs(b.vx)) * .8);
      g.globalAlpha = b.far ? .55 : 1;
      g.fillStyle = b.col; g.strokeStyle = b.col; g.shadowColor = b.col; g.shadowBlur = s * .35;
      // aile lointaine
      wing(g, s, flap * .85, .55);
      // corps
      g.beginPath();
      g.ellipse(0, 0, s * .48, s * .12, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(s * .46, -s * .05, s * .11, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(s * .55, -s * .07); g.lineTo(s * .7, -s * .02); g.lineTo(s * .55, -s * .01); g.fill();
      g.beginPath(); g.moveTo(-s * .4, 0); g.lineTo(-s * .72, -s * .1); g.lineTo(-s * .66, s * .02); g.lineTo(-s * .72, s * .12); g.closePath(); g.fill();
      // aile proche
      wing(g, s, flap, 1);
      g.restore();
    }
    g.globalAlpha = 1; g.shadowBlur = 0;
    function wing(g, s, f, a) {
      g.globalAlpha *= a;
      const tipY = -f * s * .95, elbY = -f * s * .45;
      g.beginPath();
      g.moveTo(s * .18, -s * .04);
      g.quadraticCurveTo(s * .05, elbY - s * .06, -s * .12, elbY);
      g.quadraticCurveTo(-s * .3, tipY * .9, -s * .5, tipY);
      g.quadraticCurveTo(-s * .3, elbY * .6 + s * .05, -s * .2, -s * .02);
      g.closePath(); g.fill();
      g.globalAlpha /= a;
    }
  }
}

/* ---------------- Animation: Poissons ---------------- */
class Fish {
  constructor(z) { this.z = z; this.list = []; this.rip = []; this.bub = []; }
  target() { return Math.max(1, Math.round(7 * this.z.dens)); }
  recolor() { for (const f of this.list) [f.c1, f.c2] = pick(PAL.fish[this.z.pal]); }
  rescale(k) { for (const f of this.list) f.L *= k; for (const b of this.bub) b.r *= k; }
  spawn(w, h) {
    const L = Math.min(w, h) * rand(.12, .2) * this.z.size;
    const c = pick(PAL.fish[this.z.pal]);
    const spots = [];
    for (let i = 0, n = (Math.random() * 4 + 1) | 0; i < n; i++) spots.push({ u: rand(.08, .65), o: rand(-.6, .6), r: rand(.25, .55) });
    return { x: rand(w * .15, w * .85), y: rand(h * .15, h * .85), a: rand(0, TAU), turn: 0, want: 0, sp: rand(.7, 1.2), L, ph: rand(0, TAU), c1: c[0], c2: c[1], spots, dart: 0 };
  }
  update(dt, w, h, t) {
    const n = this.target();
    while (this.list.length < n) this.list.push(this.spawn(w, h));
    if (this.list.length > n) this.list.length = n;
    const S = this.z.speed;
    for (const f of this.list) {
      // errance douce
      if (Math.random() < dt * .5) f.want = rand(-1.2, 1.2);
      if (f.dart > 0) f.dart -= dt; else if (Math.random() < dt * .05) f.dart = rand(.5, 1.2);
      // éviter les bords (bassin fermé)
      const m = f.L * 1.1;
      let ex = 0, ey = 0;
      if (f.x < m) ex = 1; if (f.x > w - m) ex = -1;
      if (f.y < m) ey = 1; if (f.y > h - m) ey = -1;
      let steer = f.want * .6;
      if (ex || ey) {
        const ta = Math.atan2(ey || Math.sin(f.a) * .2, ex || Math.cos(f.a) * .2);
        let d = ta - f.a; d = Math.atan2(Math.sin(d), Math.cos(d));
        steer = d * 2.4;
      }
      // éviter les autres
      for (const o of this.list) {
        if (o === f) continue;
        const dx = o.x - f.x, dy = o.y - f.y, d = Math.hypot(dx, dy);
        if (d < f.L * .9 && d > 0) {
          const side = Math.cos(f.a) * dy - Math.sin(f.a) * dx;
          steer -= Math.sign(side) * 1.2;
        }
      }
      f.turn = lerp(f.turn, clamp(steer, -2, 2), dt * 2);
      const v = f.L * .55 * S * f.sp * (f.dart > 0 ? 2.2 : 1);
      f.a += f.turn * dt * S;
      f.x += Math.cos(f.a) * v * dt; f.y += Math.sin(f.a) * v * dt;
      f.x = clamp(f.x, -f.L, w + f.L); f.y = clamp(f.y, -f.L, h + f.L);
      f.ph += dt * (5 + v / f.L * 3);
      if (Math.random() < dt * .03) this.rip.push({ x: f.x + Math.cos(f.a) * f.L * .2, y: f.y + Math.sin(f.a) * f.L * .2, r: 0, life: 1 });
      if (Math.random() < dt * .25) this.bub.push({ x: f.x + Math.cos(f.a) * f.L * .1, y: f.y + Math.sin(f.a) * f.L * .1, r: rand(1.5, 3.5) * this.z.size, life: 1, dx: rand(-6, 6) });
    }
    for (const r of this.rip) { r.r += dt * Math.min(w, h) * .12 * S; r.life -= dt * .4; }
    this.rip = this.rip.filter(r => r.life > 0);
    for (const b of this.bub) { b.life -= dt * .5; b.x += b.dx * dt; b.r += dt * 1.5; }
    this.bub = this.bub.filter(b => b.life > 0);
  }
  draw(g, w, h, t) {
    // ondes
    g.lineWidth = 1.5;
    for (const r of this.rip) {
      g.strokeStyle = `rgba(150,210,255,${r.life * .35})`;
      g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * .9, 0, 0, TAU); g.stroke();
      if (r.r > 18) { g.beginPath(); g.ellipse(r.x, r.y, r.r - 14, (r.r - 14) * .9, 0, 0, TAU); g.stroke(); }
    }
    for (const b of this.bub) {
      g.strokeStyle = `rgba(200,235,255,${b.life * .6})`;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke();
    }
    for (const f of this.list) this.drawFish(g, f);
  }
  drawFish(g, f) {
    const L = f.L, N = 16, amp = L * .1;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = -u * L;
      const y = Math.sin(f.ph - u * 4.2) * amp * u * u * 1.4 - f.turn * u * u * L * .22;
      pts.push([x, y]);
    }
    const width = u => L * .16 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .92 + .06)), .8) * (u < .15 ? .85 + u : 1);
    g.save();
    g.translate(f.x, f.y); g.rotate(f.a);
    g.shadowColor = f.c1; g.shadowBlur = L * .12;
    // queue
    const tl = pts[N], tp = pts[N - 2], ta = Math.atan2(tl[1] - tp[1], tl[0] - tp[0]);
    g.save(); g.translate(tl[0], tl[1]); g.rotate(ta);
    g.fillStyle = f.c1; g.globalAlpha = .8;
    const tw = Math.sin(f.ph * 1.1) * .25;
    g.beginPath(); g.moveTo(-L * .02, 0);
    g.quadraticCurveTo(L * .12, -L * (.14 + tw * .1), L * .22, -L * (.17 + tw * .08));
    g.quadraticCurveTo(L * .14, 0, L * .22, L * (.17 - tw * .08));
    g.quadraticCurveTo(L * .12, L * (.14 - tw * .1), -L * .02, 0); g.fill();
    g.restore(); g.globalAlpha = 1;
    // nageoires pectorales
    const p = pts[4], fl = Math.sin(f.ph * .8) * .4;
    g.fillStyle = f.c1; g.globalAlpha = .65;
    for (const sd of [-1, 1]) {
      g.save(); g.translate(p[0], p[1] + sd * L * .12); g.rotate(sd * (2.4 + fl));
      g.beginPath(); g.ellipse(L * .08, 0, L * .1, L * .04, 0, 0, TAU); g.fill(); g.restore();
    }
    g.globalAlpha = 1;
    // corps
    g.beginPath();
    for (let i = 0; i <= N; i++) { const [x, y] = pts[i]; const ww = width(i / N); i ? g.lineTo(x, y - ww) : g.moveTo(x + L * .04, y); if (!i) g.lineTo(x, y - ww); }
    for (let i = N; i >= 0; i--) { const [x, y] = pts[i]; g.lineTo(x, y + width(i / N)); }
    g.closePath();
    g.fillStyle = f.c1; g.fill();
    // taches
    g.save(); g.clip(); g.shadowBlur = 0; g.fillStyle = f.c2;
    for (const s of f.spots) {
      const idx = Math.round(s.u * N), q = pts[idx], ww = width(s.u);
      g.beginPath(); g.ellipse(q[0], q[1] + s.o * ww, L * .12 * s.r * 1.6, ww * s.r * 1.4, 0, 0, TAU); g.fill();
    }
    g.restore();
    // nageoire dorsale (ligne) + yeux
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = Math.max(1, L * .012); g.shadowBlur = 0;
    g.beginPath(); for (let i = 3; i <= 11; i++) { const [x, y] = pts[i]; i === 3 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
    g.fillStyle = "#111";
    for (const sd of [-1, 1]) { g.beginPath(); g.arc(-L * .06, sd * L * .075, L * .018, 0, TAU); g.fill(); }
    g.restore();
  }
}

/* ---------------- Animation: Fleurs ---------------- */
class Flowers {
  constructor(z) { this.z = z; this.list = []; this.petals = []; this.pollen = []; this.timer = 0; }
  target() { return Math.max(1, Math.round(6 * this.z.dens)); }
  recolor() { for (const f of this.list) [f.c1, f.c2] = pick(PAL.flowers[this.z.pal]); }
  rescale(k) { for (const f of this.list) f.r *= k; for (const p of this.petals) p.s *= k; }
  spawn(w, h) {
    const c = pick(PAL.flowers[this.z.pal]);
    // éviter de pousser pile sur une autre fleur
    let x = 0, best = -1;
    for (let k = 0; k < 8; k++) {
      const cx = rand(.08, .92) * w; let md = 1e9;
      for (const f of this.list) md = Math.min(md, Math.abs(f.x - cx));
      if (md > best) { best = md; x = cx; }
    }
    const kind = Math.random();
    const petals = kind < .33 ? ((Math.random() * 6 + 12) | 0) : kind < .66 ? ((Math.random() * 3 + 5) | 0) : ((Math.random() * 2 + 7) | 0);
    return {
      x, H: h * rand(.35, .8), bend: rand(-.15, .15) * h, r: Math.min(w, h) * rand(.07, .12) * this.z.size,
      petals, kind: kind < .33 ? "daisy" : kind < .66 ? "round" : "double", c1: c[0], c2: c[1],
      age: 0, grow: rand(2, 3.2), open: rand(2, 3), hold: rand(6, 11), fade: 3, sway: rand(0, TAU), rot: rand(0, TAU), shed: 0
    };
  }
  update(dt, w, h, t) {
    const S = this.z.speed;
    this.timer -= dt * S;
    if (this.list.length < this.target() && this.timer <= 0) { this.list.push(this.spawn(w, h)); this.timer = rand(.6, 1.8); }
    for (const f of this.list) {
      f.age += dt * S;
      const life = f.grow + f.open + f.hold;
      if (f.age > life) {
        f.shed += dt * S;
        if (Math.random() < dt * 10 * S && f.shed < f.fade * .8) {
          const hd = this.head(f, h, t);
          this.petals.push({ x: hd.x + rand(-f.r, f.r) * .6, y: hd.y + rand(-f.r, f.r) * .6, vx: rand(-20, 20), vy: rand(-10, 10), a: rand(0, TAU), va: rand(-2, 2), s: f.r * .35, c: f.c1, life: 1 });
        }
      }
      if (f.age > f.grow + f.open * .6 && f.age < life && Math.random() < dt * 1.5) {
        const hd = this.head(f, h, t);
        this.pollen.push({ x: hd.x + rand(-f.r, f.r) * .3, y: hd.y + rand(-f.r, f.r) * .3, vx: rand(-8, 8), vy: rand(-25, -8), life: 1, c: f.c2 });
      }
    }
    this.list = this.list.filter(f => f.shed < f.fade);
    for (const p of this.petals) { p.vy += 18 * dt; p.vx += Math.sin(t * 2 + p.a) * 15 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.life -= dt * .25; }
    this.petals = this.petals.filter(p => p.life > 0 && p.y < h + 40);
    for (const p of this.pollen) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * .5; }
    this.pollen = this.pollen.filter(p => p.life > 0);
  }
  bez(f, h, u, t) {
    const sw = Math.sin(t * .8 + f.sway) * h * .015;
    const x0 = f.x, y0 = h + 4, x2 = f.x + f.bend * .6 + sw, y2 = h - f.H, x1 = f.x + f.bend, y1 = h - f.H * .5;
    const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
    return { x: a * x0 + b * x1 + c * x2, y: a * y0 + b * y1 + c * y2 };
  }
  head(f, h, t) { return this.bez(f, h, ease(f.age / f.grow) * .999 + .001, t); }
  draw(g, w, h, t) {
    const pal = this.z.pal;
    for (const f of this.list) {
      const fadeA = 1 - ease(f.shed / f.fade);
      const gr = ease(f.age / f.grow);
      // tige
      g.globalAlpha = fadeA; g.strokeStyle = PAL.stem[pal]; g.lineCap = "round";
      g.lineWidth = Math.max(2, f.r * .09); g.shadowColor = PAL.stem[pal]; g.shadowBlur = 6;
      g.beginPath();
      const steps = 30;
      for (let i = 0; i <= steps; i++) { const p = this.bez(f, h, gr * i / steps, t); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }
      g.stroke();
      // feuilles
      g.fillStyle = PAL.stem[pal];
      for (const [u, sd] of [[.3, 1], [.5, -1]]) {
        const lg = ease((gr - u) / .3); if (lg <= 0) continue;
        const p = this.bez(f, h, u, t), q = this.bez(f, h, u + .02, t);
        const ang = Math.atan2(q.y - p.y, q.x - p.x);
        g.save(); g.translate(p.x, p.y); g.rotate(ang + sd * 1.1 + Math.sin(t + f.sway) * .08);
        const L = f.r * 1.1 * lg;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .5, -L * .35 * sd, L, 0); g.quadraticCurveTo(L * .5, L * .2 * sd, 0, 0); g.fill();
        g.restore();
      }
      // fleur
      const hd = this.head(f, h, t);
      const op = easeOutBack((f.age - f.grow) / f.open);
      const bud = ease(f.age / (f.grow * .9));
      g.save(); g.translate(hd.x, hd.y);
      g.shadowColor = f.c1; g.shadowBlur = f.r * .5;
      const shed = 1 - ease(f.shed / (f.fade * .8));
      this.flower(g, f, op, bud, shed, t);
      g.restore();
    }
    g.globalAlpha = 1; g.shadowBlur = 0;
    for (const p of this.petals) {
      g.globalAlpha = p.life; g.fillStyle = p.c;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a);
      g.beginPath(); g.ellipse(0, 0, p.s, p.s * .45, 0, 0, TAU); g.fill(); g.restore();
    }
    for (const p of this.pollen) {
      g.globalAlpha = p.life; g.fillStyle = p.c;
      g.beginPath(); g.arc(p.x, p.y, 1.8, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  flower(g, f, op, bud, shed, t) {
    const R = f.r, n = f.petals;
    const spin = f.rot + t * .05;
    const layers = f.kind === "double" ? [[1, 0, .78], [.62, Math.PI / n, 1]] : [[1, 0, 1]];
    if (op <= 0) {
      // bouton fermé
      g.fillStyle = PAL.stem[this.z.pal];
      g.beginPath(); g.ellipse(0, -R * .1 * bud, R * .18 * bud, R * .3 * bud, 0, 0, TAU); g.fill();
      g.fillStyle = f.c1; g.globalAlpha *= .9;
      g.beginPath(); g.ellipse(0, -R * .25 * bud, R * .1 * bud, R * .18 * bud, 0, 0, TAU); g.fill();
      return;
    }
    for (const [scale, off, alpha] of layers) {
      for (let i = 0; i < n; i++) {
        const delay = (i / n) * .35;
        const o = clamp((op - delay) / (1 - delay), 0, 1.15);
        const visible = i / n < shed + .001;
        if (!visible) continue;
        const target = spin + off + (i / n) * TAU;
        const ang = lerp(-Math.PI / 2 + (i % 2 ? .12 : -.12), target, Math.min(o, 1));
        const len = R * scale * (.3 + .7 * o);
        const wid = f.kind === "daisy" ? len * .17 : len * .42;
        g.save(); g.rotate(ang);
        g.globalAlpha = alpha * (g.globalAlpha);
        g.fillStyle = f.c1;
        g.beginPath(); g.moveTo(0, 0);
        g.bezierCurveTo(len * .3, -wid, len * .85, -wid * .9, len, 0);
        g.bezierCurveTo(len * .85, wid * .9, len * .3, wid, 0, 0);
        g.fill();
        if (f.kind !== "daisy") {
          g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; g.shadowBlur = 0;
          g.beginPath(); g.moveTo(len * .1, 0); g.lineTo(len * .75, 0); g.stroke();
          g.shadowBlur = R * .5;
        }
        g.globalAlpha = g.globalAlpha / alpha;
        g.restore();
      }
    }
    // cœur
    const cr = R * (f.kind === "daisy" ? .26 : .18) * clamp(op, 0, 1);
    g.fillStyle = f.c2; g.shadowColor = f.c2;
    g.beginPath(); g.arc(0, 0, cr, 0, TAU); g.fill();
    g.fillStyle = "rgba(0,0,0,.25)"; g.shadowBlur = 0;
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + spin, d = cr * .55 * Math.sqrt(i / 9); g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, cr * .09, 0, TAU); g.fill(); }
  }
}

/* ---------------- Animation: Papillons ---------------- */
class Butterflies {
  constructor(z) { this.z = z; this.list = []; }
  target() { return Math.max(1, Math.round(8 * this.z.dens)); }
  recolor() { for (const b of this.list) [b.c1, b.c2] = pick(PAL.butterflies[this.z.pal]); }
  rescale(k) { for (const b of this.list) b.s *= k; }
  spawn(w, h) {
    const c = pick(PAL.butterflies[this.z.pal]);
    return { x: rand(.15, .85) * w, y: rand(.15, .85) * h, a: rand(0, TAU), want: 0, turn: 0,
      s: Math.min(w, h) * rand(.055, .09) * this.z.size, ph: rand(0, TAU), fr: rand(11, 15), c1: c[0], c2: c[1], bob: rand(0, TAU), rest: 0 };
  }
  update(dt, w, h, t) {
    const n = this.target(), S = this.z.speed;
    while (this.list.length < n) this.list.push(this.spawn(w, h));
    if (this.list.length > n) this.list.length = n;
    for (const b of this.list) {
      if (Math.random() < dt * .9) b.want = rand(-2.6, 2.6);
      const m = b.s * 1.6; let ex = 0, ey = 0;
      if (b.x < m) ex = 1; if (b.x > w - m) ex = -1; if (b.y < m) ey = 1; if (b.y > h - m) ey = -1;
      let steer = b.want;
      if (ex || ey) { const ta = Math.atan2(ey || Math.sin(b.a) * .2, ex || Math.cos(b.a) * .2); let d = ta - b.a; d = Math.atan2(Math.sin(d), Math.cos(d)); steer = d * 3; }
      b.turn = lerp(b.turn, steer, dt * 3);
      if (b.rest > 0) b.rest -= dt * S; else if (Math.random() < dt * .04) b.rest = rand(1.5, 3.5);
      const v = b.rest > 0 ? 0 : b.s * 1.7 * S;
      if (b.rest <= 0) b.a += b.turn * dt * S;
      b.x += Math.cos(b.a) * v * dt;
      b.y += Math.sin(b.a) * v * dt + (b.rest > 0 ? 0 : Math.sin(t * 5 + b.bob) * b.s * 1.3 * dt * S);
      b.x = clamp(b.x, 0, w); b.y = clamp(b.y, 0, h);
      b.ph += dt * b.fr * (b.rest > 0 ? .12 : 1) * (.6 + .4 * S);
    }
  }
  draw(g) {
    for (const b of this.list) {
      const s = b.s;
      const k = b.rest > 0 ? .3 + .25 * Math.abs(Math.sin(b.ph)) : .1 + .9 * Math.abs(Math.cos(b.ph));
      g.save(); g.translate(b.x, b.y); g.rotate(b.a + Math.PI / 2);
      g.shadowColor = b.c1; g.shadowBlur = s * .45;
      for (const side of [-1, 1]) {
        g.save(); g.scale(side * k, 1);
        g.fillStyle = b.c1;
        g.beginPath(); g.moveTo(0, -s * .05);
        g.bezierCurveTo(s * .35, -s * .8, s * 1.05, -s * .6, s * .88, -s * .1);
        g.bezierCurveTo(s * .75, s * .08, s * .3, s * .05, 0, 0); g.fill();
        g.globalAlpha = .9;
        g.beginPath(); g.moveTo(0, s * .02);
        g.bezierCurveTo(s * .62, s * .05, s * .78, s * .52, s * .42, s * .68);
        g.bezierCurveTo(s * .2, s * .75, s * .05, s * .42, 0, s * .1); g.fill();
        g.globalAlpha = 1; g.shadowBlur = 0; g.fillStyle = b.c2;
        g.beginPath(); g.ellipse(s * .62, -s * .36, s * .13, s * .09, -.5, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(s * .4, s * .4, s * .08, s * .06, .4, 0, TAU); g.fill();
        g.beginPath(); g.arc(s * .82, -s * .2, s * .04, 0, TAU); g.fill();
        g.restore();
      }
      g.shadowBlur = 0; g.fillStyle = "rgba(255,255,255,.85)";
      g.beginPath(); g.ellipse(0, s * .1, s * .045, s * .32, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = Math.max(1, s * .02);
      for (const sd of [-1, 1]) {
        g.beginPath(); g.moveTo(0, -s * .2); g.quadraticCurveTo(sd * s * .08, -s * .5, sd * s * .22, -s * .62); g.stroke();
        g.beginPath(); g.arc(sd * s * .22, -s * .62, s * .03, 0, TAU); g.fill();
      }
      g.restore();
    }
  }
}

/* ---------------- Animation: Méduses ---------------- */
class Jelly {
  constructor(z) { this.z = z; this.list = []; this.dust = []; }
  target() { return Math.max(1, Math.round(5 * this.z.dens)); }
  recolor() { for (const j of this.list) j.c = pick(PAL.jelly[this.z.pal]); }
  rescale(k) { for (const j of this.list) j.r *= k; }
  spawn(w, h, anywhere) {
    const r = Math.min(w, h) * rand(.06, .11) * this.z.size;
    return { x: rand(.12, .88) * w, y: anywhere ? rand(.25, 1) * h : h + r * 3.5, r, ph: rand(0, TAU), per: rand(2.2, 3.4),
      vx: rand(-.12, .12), vy: 0, c: pick(PAL.jelly[this.z.pal]), tilt: 0, tent: (Math.random() * 4 + 7) | 0, k: rand(0, 50) };
  }
  pulse(j) { return Math.pow(Math.max(0, Math.sin(j.ph)), 1.5); }
  update(dt, w, h, t) {
    const n = this.target(), S = this.z.speed;
    while (this.list.length < n) this.list.push(this.spawn(w, h, t < .5));
    if (this.list.length > n) this.list.length = n;
    for (const j of this.list) {
      j.ph += dt * S * TAU / j.per;
      const p = this.pulse(j);
      j.vy = lerp(j.vy, -p * j.r * 2 + j.r * .18, dt * 3);
      j.y += j.vy * dt * S;
      if (j.x < j.r * 1.5) j.vx += dt * .2; if (j.x > w - j.r * 1.5) j.vx -= dt * .2;
      j.vx = clamp(j.vx, -.25, .25);
      j.x += (j.vx * j.r + Math.sin(t * .3 + j.k) * j.r * .12) * dt * S;
      j.tilt = lerp(j.tilt, clamp(j.vx * 1.6 + Math.sin(t * .4 + j.k) * .12, -.4, .4), dt);
      if (j.y < -j.r * 4) Object.assign(j, this.spawn(w, h, false));
    }
    const nd = Math.round(30 * this.z.dens);
    while (this.dust.length < nd) this.dust.push({ x: rand(0, w), y: rand(0, h), r: rand(.6, 1.8), k: rand(0, TAU) });
    for (const d of this.dust) { d.y -= dt * 4 * S; d.x += Math.sin(t * .5 + d.k) * dt * 3; if (d.y < 0) { d.y = h; d.x = rand(0, w); } }
  }
  draw(g, w, h, t) {
    g.globalCompositeOperation = "lighter";
    for (const d of this.dust) { g.fillStyle = `rgba(200,230,255,${.25 + .2 * Math.sin(t * 2 + d.k)})`; g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill(); }
    for (const j of this.list) {
      const r = j.r, p = this.pulse(j);
      const bw = r * (1 - .22 * p), bh = r * (.72 + .28 * p);
      g.save(); g.translate(j.x, j.y); g.rotate(j.tilt);
      // tentacules
      g.strokeStyle = hexA(j.c[1], .45); g.lineWidth = Math.max(1, r * .022); g.lineCap = "round";
      for (let i = 0; i < j.tent; i++) {
        const u = (i + .5) / j.tent, sx = (u * 2 - 1) * bw * .88, L = r * (2.3 + .9 * Math.sin(i * 1.7 + j.k));
        g.beginPath(); g.moveTo(sx, r * .03);
        for (let k = 1; k <= 16; k++) {
          const v = k / 16;
          g.lineTo(sx * (1 - v * .35) + Math.sin(t * 2.2 - v * 5 + i + j.k) * r * .2 * v, v * L * (1 - .15 * p));
        }
        g.stroke();
      }
      // bras buccaux
      g.strokeStyle = hexA(j.c[0], .3); g.lineWidth = r * .08;
      for (const i of [-1, 0, 1]) {
        g.beginPath(); g.moveTo(i * bw * .18, 0);
        for (let k = 1; k <= 12; k++) { const v = k / 12; g.lineTo(i * bw * .18 + Math.sin(t * 1.6 - v * 4 + i * 2) * r * .14 * v, v * r * 1.5); }
        g.stroke();
      }
      // ombrelle
      const gr = g.createRadialGradient(0, -bh * .55, 0, 0, -bh * .3, bw * 1.15);
      gr.addColorStop(0, hexA(j.c[1], .85)); gr.addColorStop(.45, hexA(j.c[0], .45)); gr.addColorStop(1, hexA(j.c[0], .05));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-bw, 0);
      g.bezierCurveTo(-bw, -bh * 1.35, bw, -bh * 1.35, bw, 0);
      for (let k = 1; k <= 14; k++) { const x = bw - (k / 14) * 2 * bw; g.lineTo(x, Math.sin(k * 1.6 + t * 3) * r * .045 + r * .04); }
      g.closePath(); g.fill();
      g.strokeStyle = hexA(j.c[1], .7); g.lineWidth = Math.max(1, r * .03); g.stroke();
      // organes internes
      g.strokeStyle = hexA(j.c[1], .5); g.lineWidth = Math.max(1, r * .04);
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc((i - 1.5) * bw * .25, -bh * .35, r * .1, Math.PI * .1, Math.PI * .9); g.stroke(); }
      g.restore();
    }
    g.globalCompositeOperation = "source-over";
  }
}

/* ---------------- Animation: Lucioles ---------------- */
class Fireflies {
  constructor(z) { this.z = z; this.list = []; }
  target() { return Math.max(3, Math.round(40 * this.z.dens)); }
  recolor() { for (const f of this.list) f.c = pick(PAL.fire[this.z.pal]); }
  rescale(k) { for (const f of this.list) f.s *= k; }
  spawn(w, h) {
    return { x: rand(0, w), y: rand(0, h), ph: rand(0, 100), f1: rand(.2, .6), f2: rand(.2, .6), k: rand(0, 100),
      blink: 1, next: rand(0, 3), per: rand(.7, 1.5), c: pick(PAL.fire[this.z.pal]), s: Math.min(w, h) * rand(.007, .012) * this.z.size };
  }
  update(dt, w, h) {
    const n = this.target(), S = this.z.speed;
    while (this.list.length < n) this.list.push(this.spawn(w, h));
    if (this.list.length > n) this.list.length = n;
    const sp = Math.min(w, h) * .05 * S;
    for (const f of this.list) {
      f.ph += dt * S;
      f.x += (Math.sin(f.ph * f.f1 * 3 + f.k) + Math.sin(f.ph * f.f2 * 7 + f.k * 2) * .4) * sp * dt;
      f.y += (Math.cos(f.ph * f.f2 * 3 + f.k) * .7 - .1) * sp * dt;
      const m = 20;
      if (f.x < -m) f.x = w + m; if (f.x > w + m) f.x = -m; if (f.y < -m) f.y = h + m; if (f.y > h + m) f.y = -m;
      f.next -= dt * S; if (f.next <= 0) { f.blink = 0; f.next = rand(1.5, 5); }
      if (f.blink < 1) f.blink = Math.min(1, f.blink + dt * S / f.per);
    }
  }
  draw(g) {
    g.globalCompositeOperation = "lighter";
    for (const f of this.list) {
      const b = f.blink < 1 ? Math.sin(Math.PI * f.blink) : 0;
      g.globalAlpha = .08 + b * .92;
      const R = f.s * (5 + b * 9);
      g.drawImage(glowSprite(f.c), f.x - R, f.y - R, R * 2, R * 2);
      if (b > .1) { g.globalAlpha = b; g.fillStyle = "#fffbe8"; g.beginPath(); g.arc(f.x, f.y, f.s * .6, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }
}

/* ---------------- Animation: Pluie de pétales ---------------- */
class Petals {
  constructor(z) { this.z = z; this.list = []; }
  target() { return Math.max(3, Math.round(50 * this.z.dens)); }
  recolor() { for (const p of this.list) p.c = pick(PAL.petals[this.z.pal]); }
  rescale(k) { for (const p of this.list) p.s *= k; }
  spawn(w, h, anywhere) {
    const s = Math.min(w, h) * rand(.024, .045) * this.z.size;
    return { x: rand(-.15, 1.05) * w, y: anywhere ? rand(0, h) : -s * 2 - rand(0, h * .25), s, vy: rand(.6, 1), rot: rand(0, TAU), vr: rand(-1.5, 1.5),
      flip: rand(0, TAU), vf: rand(1.5, 4), sw: rand(0, TAU), c: pick(PAL.petals[this.z.pal]), d: rand(.55, 1) };
  }
  update(dt, w, h, t) {
    const n = this.target(), S = this.z.speed;
    while (this.list.length < n) this.list.push(this.spawn(w, h, t < .5));
    if (this.list.length > n) this.list.length = n;
    const wind = Math.sin(t * .25) * .6 + Math.sin(t * .07 + 1) * .4 + .3;
    for (const p of this.list) {
      p.y += p.vy * h * .11 * S * dt * p.d;
      p.x += (wind * h * .08 + Math.sin(t * 1.3 + p.sw) * h * .04) * S * dt * p.d;
      p.rot += p.vr * dt * S; p.flip += p.vf * dt * S;
      if (p.y > h + p.s * 3 || p.x > w + p.s * 6 || p.x < -w * .3) Object.assign(p, this.spawn(w, h, false));
    }
  }
  draw(g) {
    const L = this.list.slice().sort((a, b) => a.d - b.d);
    for (const p of L) {
      const s = p.s * p.d, sc = Math.cos(p.flip);
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.abs(sc) < .06 ? .06 : sc);
      g.globalAlpha = (.45 + .55 * Math.abs(sc)) * (.5 + .5 * p.d);
      g.fillStyle = p.c; g.shadowColor = p.c; g.shadowBlur = s * .6;
      g.beginPath(); g.moveTo(0, s);
      g.bezierCurveTo(s * .9, s * .6, s * .8, -s * .6, s * .25, -s * .9);
      g.lineTo(0, -s * .62); g.lineTo(-s * .25, -s * .9);
      g.bezierCurveTo(-s * .8, -s * .6, -s * .9, s * .6, 0, s);
      g.fill(); g.restore();
    }
    g.globalAlpha = 1; g.shadowBlur = 0;
  }
}

/* ---------------- Animation: Sapin de Noël ---------------- */
const TREE = {
  nature: { lights: ["#ff3b3b", "#ffd23f", "#3bb0ff", "#4dff7a", "#ff8c2a", "#ff5fd2"], orn: ["#e8303a", "#ffd23f", "#3b7bff", "#d8d8d8", "#ff5fd2", "#9b5bff"], body: [30, 140, 65], star: "#ffd23f" },
  neon:   { lights: ["#29f0ff", "#ff3fd0", "#b4ff4f", "#ffe14f", "#7a6bff"], orn: ["#29f0ff", "#ff3fd0", "#b4ff4f", "#ffe14f"], body: [0, 220, 140], star: "#ffe14f" },
  mono:   { lights: ["#fff1d0", "#ffe7b0", "#ffffff"], orn: ["#ffffff", "#e6e6e6"], body: [210, 210, 210], star: "#ffffff" }
};
const hsl2hex = (hh, s, l) => {
  const k = n => (n + hh / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, "0");
  return "#" + f(0) + f(8) + f(4);
};
const HUES = Array.from({ length: 12 }, (_, i) => hsl2hex(i * 30, 1, .6));
class Tree {
  constructor(z) { this.z = z; this.B = null; this.key = ""; this.at = 0; this.snow = []; this.tw = []; }
  build(w, h) {
    const z = this.z, P = TREE[z.pal];
    const top = h * .14, bot = h * .82, base = Math.min(w * .44, (bot - top) * .45), T = 5, cx = w / 2;
    const hw = y => { const v = clamp((y - top) / (bot - top), 0, 1), f = (v * T) % 1; return base * v * (.7 + .3 * f) + base * .03; };
    const sil = [];
    for (let i = 0; i <= 160; i++) { const y = top + (bot - top) * i / 160; sil.push([hw(y), y]); }
    // aiguilles
    const needles = [];
    for (let i = 0; i < 90; i++) {
      const y = rand(top + (bot - top) * .05, bot), dy = (bot - top) * rand(.03, .08), d = Math.random() < .5 ? -1 : 1;
      needles.push([cx + d * hw(y) * rand(0, .3), y, cx + d * hw(y + dy) * rand(.7, .97), y + dy]);
    }
    // guirlandes
    const G = 7, spacing = Math.max(6, base * .085 / Math.sqrt(z.dens));
    const lights = [], wires = [];
    for (let k = 0; k < G; k++) {
      const v0 = (k + .7) / (G + .3), dir = k % 2 ? 1 : -1;
      const yL = top + (bot - top) * (v0 - .05 * dir), yR = top + (bot - top) * (v0 + .05 * dir);
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const t = i / 80; let y = lerp(yL, yR, t) + Math.sin(Math.PI * t) * (bot - top) * .035;
        pts.push([cx + lerp(-1, 1, t) * hw(y) * .9, y]);
      }
      wires.push(pts);
      let acc = spacing * rand(0, 1), idx = 0;
      for (let i = 1; i < pts.length; i++) {
        const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        acc += seg;
        while (acc >= spacing) {
          acc -= spacing;
          const f = 1 - acc / seg, x = lerp(pts[i - 1][0], pts[i][0], f), y = lerp(pts[i - 1][1], pts[i][1], f);
          lights.push({ x, y, g: k, i: idx++, c: P.lights[(idx + k) % P.lights.length], ph: rand(0, TAU), rate: rand(1.5, 4), v: (y - top) / (bot - top) });
        }
      }
    }
    // boules
    const orn = [];
    const no = Math.round(14 * z.dens);
    for (let i = 0; i < no; i++) {
      const v = rand(.15, .97), y = top + (bot - top) * v;
      orn.push({ x: cx + rand(-.72, .72) * hw(y), y, r: base * .055 * z.size * rand(.75, 1.2), c: pick(P.orn), ph: rand(0, TAU) });
    }
    orn.sort((a, b) => a.y - b.y);
    // cadeaux
    const gb = base * .2, gy = bot + (h - bot) * .78;
    const gifts = [
      { x: cx - base * .62, w: gb * 1.2, h: gb, c: "#e8303a", r: "#ffd23f" },
      { x: cx - base * .3, w: gb * .8, h: gb * .7, c: "#3b7bff", r: "#ffffff" },
      { x: cx + base * .3, w: gb * 1.3, h: gb * .85, c: "#2fbf4a", r: "#e8303a" },
      { x: cx + base * .62, w: gb * .7, h: gb * 1.05, c: "#ffd23f", r: "#e8303a" }
    ];
    if (z.pal === "mono") gifts.forEach(g => { g.c = "#dddddd"; g.r = "#ffffff"; });
    if (z.pal === "neon") gifts.forEach((g, i) => { g.c = P.orn[i % P.orn.length]; g.r = "#ffffff"; });
    this.B = { w, h, top, bot, base, cx, hw, sil, needles, lights, wires, orn, gifts, gy, P };
  }
  bright(m, L, t) {
    switch (m) {
      case 0: return .3 + .7 * Math.pow(Math.max(0, Math.sin(t * L.rate + L.ph)), 3);              // scintillement
      case 1: return .1 + .9 * Math.pow(.5 + .5 * Math.sin(L.i * .55 - t * 5 + L.g), 6);           // chenillard
      case 2: return .9;                                                                          // arc-en-ciel
      case 3: return .2 + .8 * (.5 + .5 * Math.sin(t * 1.8 + L.g * .8));                           // respiration
      default: return .1 + .9 * Math.pow(.5 + .5 * Math.sin(L.v * 12 - t * 4), 4);                 // cascade
    }
  }
  color(m, L, t) {
    if (m !== 2 || this.z.pal === "mono") return L.c;
    return HUES[Math.floor(((L.v * 400 + t * 90) % 360 + 360) % 360 / 30)];
  }
  update(dt, w, h) {
    const key = `${w}x${h}x${this.z.dens}x${this.z.pal}x${this.z.size}`;   // reconstruit le décor sans remettre le temps à zéro
    if (key !== this.key) { this.key = key; this.build(w, h); }
    const S = this.z.speed;
    this.at += dt * S;
    const ns = Math.round(45 * this.z.dens);
    while (this.snow.length < ns) this.snow.push({ x: rand(0, w), y: rand(-h, h), r: rand(.8, 2.4), vy: rand(.6, 1.2), sw: rand(0, TAU) });
    if (this.snow.length > ns) this.snow.length = ns;
    for (const s of this.snow) {
      s.y += s.vy * h * .045 * S * dt; s.x += Math.sin(this.at * .8 + s.sw) * 8 * dt;
      if (s.y > h + 4) { s.y = -4; s.x = rand(0, w); }
    }
    const B = this.B;
    if (Math.random() < dt * 6 * S) {
      const y = rand(B.top, B.bot);
      this.tw.push({ x: B.cx + rand(-1, 1) * B.hw(y), y, life: 1, s: B.base * rand(.03, .06) });
    }
    for (const s of this.tw) s.life -= dt * 1.4;
    this.tw = this.tw.filter(s => s.life > 0);
  }
  draw(g, w, h) {
    const B = this.B; if (!B) return;
    const t = this.at, P = B.P, [cr, cg, cb] = P.body, size = this.z.size;
    // corps du sapin
    const grd = g.createLinearGradient(0, B.top, 0, B.bot);
    grd.addColorStop(0, `rgba(${cr},${cg},${cb},.55)`); grd.addColorStop(1, `rgba(${cr * .6 | 0},${cg * .6 | 0},${cb * .6 | 0},.5)`);
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(B.cx, B.top);
    for (const [x, y] of B.sil) g.lineTo(B.cx + x, y);
    for (let i = B.sil.length - 1; i >= 0; i--) g.lineTo(B.cx - B.sil[i][0], B.sil[i][1]);
    g.closePath(); g.fill();
    g.strokeStyle = `rgba(${Math.min(255, cr + 90)},${Math.min(255, cg + 80)},${Math.min(255, cb + 80)},.22)`; g.lineWidth = Math.max(1, B.base * .008);
    g.beginPath(); for (const n of B.needles) { g.moveTo(n[0], n[1]); g.lineTo(n[2], n[3]); } g.stroke();
    // tronc
    g.fillStyle = this.z.pal === "mono" ? "rgba(200,200,200,.4)" : "rgba(130,75,35,.85)";
    g.fillRect(B.cx - B.base * .08, B.bot - 2, B.base * .16, (h - B.bot) * .55);
    // cadeaux
    for (const c of B.gifts) {
      const x = c.x - c.w / 2, y = B.gy - c.h;
      g.fillStyle = hexA(c.c, .85); g.fillRect(x, y, c.w, c.h);
      g.fillStyle = c.r;
      g.fillRect(c.x - c.w * .07, y, c.w * .14, c.h); g.fillRect(x, y + c.h * .4, c.w, c.h * .14);
      g.beginPath(); g.ellipse(c.x - c.w * .13, y - c.h * .06, c.w * .14, c.h * .08, -.5, 0, TAU); g.ellipse(c.x + c.w * .13, y - c.h * .06, c.w * .14, c.h * .08, .5, 0, TAU); g.fill();
    }
    // fils des guirlandes
    g.strokeStyle = "rgba(255,235,190,.13)"; g.lineWidth = 1;
    for (const pts of B.wires) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    // boules
    for (const o of B.orn) {
      const sw = Math.sin(t * 1.5 + o.ph) * o.r * .08;
      const ox = o.x + sw;
      g.strokeStyle = "rgba(255,235,190,.35)"; g.beginPath(); g.moveTo(o.x, o.y - o.r * 1.7); g.lineTo(ox, o.y - o.r); g.stroke();
      const rg = g.createRadialGradient(ox - o.r * .35, o.y - o.r * .35, o.r * .05, ox, o.y, o.r);
      rg.addColorStop(0, "#ffffff"); rg.addColorStop(.25, o.c); rg.addColorStop(1, hexA(o.c, .55));
      g.fillStyle = rg; g.beginPath(); g.arc(ox, o.y, o.r, 0, TAU); g.fill();
      g.fillStyle = "#d9b34a"; g.fillRect(ox - o.r * .22, o.y - o.r * 1.12, o.r * .44, o.r * .22);
    }
    // lumières
    const cyc = 9, mt = t / cyc, m = Math.floor(mt) % 5, n = (m + 1) % 5, fr = mt % 1;
    const k = fr > .88 ? (fr - .88) / .12 : 0;
    g.save(); g.globalCompositeOperation = "lighter";
    const R0 = B.base * .085 * size, r0 = Math.max(1.5, B.base * .014 * size);
    for (const L of B.lights) {
      const b = lerp(this.bright(m, L, t), this.bright(n, L, t), k);
      const c = k > .5 ? this.color(n, L, t) : this.color(m, L, t);
      const R = R0 * (.55 + .6 * b);
      g.globalAlpha = b; g.drawImage(glowSprite(c), L.x - R, L.y - R, R * 2, R * 2);
      g.globalAlpha = .35 + .65 * b; g.fillStyle = b > .6 ? "#fffaf0" : c;
      g.beginPath(); g.arc(L.x, L.y, r0, 0, TAU); g.fill();
    }
    // reflets sur les boules
    g.globalAlpha = 1;
    for (const o of B.orn) {
      const a = .4 + .4 * Math.sin(t * 2.5 + o.ph);
      g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(o.x - o.r * .35, o.y - o.r * .35, o.r * .14, 0, TAU); g.fill();
    }
    // étoile
    const sx = B.cx, sy = B.top - B.base * .02, sr = B.base * .13 * size;
    const pulse = .85 + .15 * Math.sin(t * 2.4);
    const halo = sr * 4.5 * pulse;
    g.globalAlpha = .9; g.drawImage(glowSprite(P.star), sx - halo, sy - halo, halo * 2, halo * 2);
    g.save(); g.translate(sx, sy); g.rotate(t * .25);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, len = sr * (i % 2 ? 2.2 : 3.2) * pulse;
      const lg = g.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      lg.addColorStop(0, hexA(P.star, .55)); lg.addColorStop(1, hexA(P.star, 0));
      g.strokeStyle = lg; g.lineWidth = sr * .08; g.globalAlpha = 1;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * len, Math.sin(a) * len); g.stroke();
    }
    g.restore();
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.save(); g.translate(sx, sy); g.rotate(Math.sin(t * .8) * .06);
    g.fillStyle = P.star; g.shadowColor = P.star; g.shadowBlur = sr * .8;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? sr * .42 : sr, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = "rgba(255,255,255,.75)";
    g.beginPath(); g.arc(0, 0, sr * .22, 0, TAU); g.fill();
    g.restore();
    // scintillements + neige
    g.save(); g.globalCompositeOperation = "lighter";
    for (const s of this.tw) {
      const r = s.s * Math.sin(Math.PI * s.life);
      g.fillStyle = `rgba(255,255,240,${s.life})`;
      g.beginPath();
      for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .2 : r, a = i * Math.PI / 4; g.lineTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    }
    g.restore();
    g.fillStyle = "rgba(255,255,255,.75)";
    for (const s of this.snow) { g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); }
  }
}

/* ---------------- Animation: Système solaire ---------------- */
const PLANETS = [
  { n: "Mercure", r: .018, P: .24,   c: ["#b5b0a8", "#8a847c"] },
  { n: "Vénus",   r: .03,  P: .62,   c: ["#f3d9a0", "#d9a85b"] },
  { n: "Terre",   r: .032, P: 1,     c: ["#3b82f6", "#2fbf4a"], earth: true },
  { n: "Mars",    r: .024, P: 1.88,  c: ["#e0603a", "#a63a1f"], mars: true },
  { n: "Jupiter", r: .07,  P: 11.86, c: ["#e8c9a0", "#b07a4a"], bands: true },
  { n: "Saturne", r: .056, P: 29.46, c: ["#f0dca0", "#c9a96a"], ring: true },
  { n: "Uranus",  r: .042, P: 84,    c: ["#9fe8f0", "#6cc6d6"], thinRing: true },
  { n: "Neptune", r: .04,  P: 164.8, c: ["#4a7bff", "#2a4bd0"], glow: true }
];
const NEON_PL = [["#29f0ff", "#7a6bff"], ["#ff3fd0", "#ffe14f"], ["#29f0ff", "#b4ff4f"], ["#ff3fd0", "#7a6bff"], ["#ffe14f", "#ff3fd0"], ["#b4ff4f", "#29f0ff"], ["#29f0ff", "#ffffff"], ["#7a6bff", "#29f0ff"]];
class Solar {
  constructor(z) {
    this.z = z; this.at = 0; this.key = ""; this.G = null;
    this.pl = PLANETS.map((p, i) => Object.assign({}, p, { i, a: rand(0, TAU), spin: rand(0, TAU) }));
  }
  build(w, h) {
    const tilt = .42, R = Math.min(w / 2 * .96, h / 2 / tilt * .9), d = this.z.dens;
    this.G = { cx: w / 2, cy: h / 2, R, tilt };
    this.stars = Array.from({ length: Math.round(150 * d) }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(.4, 1.4), ph: rand(0, TAU), f: rand(.5, 2) }));
    this.belt = Array.from({ length: Math.round(170 * d) }, () => ({ a: rand(0, TAU), rr: rand(.535, .585), s: rand(.5, 1.5), w: rand(.85, 1.15) }));
  }
  orbit(i) { return this.G.R * (.17 + i * .112); }
  cols(p) { return this.z.pal === "neon" ? NEON_PL[p.i % NEON_PL.length] : this.z.pal === "mono" ? ["#ffffff", "#9a9a9a"] : p.c; }
  update(dt, w, h) {
    const key = `${w}x${h}x${this.z.dens}`;
    if (key !== this.key) { this.key = key; this.build(w, h); }
    const S = this.z.speed, base = TAU / 12;
    this.at += dt * S;
    for (const p of this.pl) { p.a += dt * S * base / Math.pow(p.P, .45); p.spin += dt * S * 2; }
    for (const b of this.belt) b.a += dt * S * base / Math.pow(4.5, .45) * b.w;
  }
  ring(g, x, y, r, front, thin, col) {
    g.save(); g.translate(x, y); g.rotate(thin ? 1.3 : -.35); g.scale(1, thin ? .25 : .32);
    const bands = thin ? [[1.6, .35, .06]] : [[1.5, .55, .16], [1.78, .42, .2], [2.08, .3, .14]];
    for (const [rr, a, lw] of bands) {
      g.strokeStyle = hexA(col, a); g.lineWidth = r * lw * 2.6;
      g.beginPath(); g.arc(0, 0, r * rr, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
    }
    g.restore();
  }
  planet(g, p, x, y, r) {
    const { cx, cy, tilt } = this.G, c = this.cols(p), t = this.at;
    const dx = cx - x, dy = cy - y, dl = Math.hypot(dx, dy) || 1, lx = dx / dl, ly = dy / dl;
    const ringCol = this.z.pal === "nature" ? "#e9d6a4" : c[1];
    if (p.ring || p.thinRing) this.ring(g, x, y, r, false, p.thinRing, ringCol);
    // lune derrière
    let mx, my, mBack;
    if (p.earth) { const m = p.spin * .6; mx = x + Math.cos(m) * r * 2.2; my = y + Math.sin(m) * r * 2.2 * tilt * 1.5; mBack = Math.sin(m) < 0; }
    const moon = () => {
      g.fillStyle = this.z.pal === "neon" ? "#ffffff" : "#cfcfcf";
      g.beginPath(); g.arc(mx, my, r * .27, 0, TAU); g.fill();
    };
    if (p.earth && mBack) moon();
    if (p.glow || p.earth) { const R = r * 2.4; g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = .35; g.drawImage(glowSprite(c[0]), x - R, y - R, R * 2, R * 2); g.restore(); }
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
    g.fillStyle = c[0]; g.fillRect(x - r, y - r, r * 2, r * 2);
    if (p.bands) {
      g.fillStyle = hexA(c[1], .6);
      for (let i = -5; i <= 5; i += 2) g.fillRect(x - r, y + i * r * .18, r * 2, r * (.09 + .04 * Math.abs(Math.sin(i))));
      g.fillStyle = this.z.pal === "nature" ? "#c1442e" : c[1];
      g.beginPath(); g.ellipse(x + Math.sin(p.spin * .2) * r * .55, y + r * .3, r * .2, r * .11, 0, 0, TAU); g.fill();
    }
    if (p.earth) {
      g.fillStyle = c[1];
      [[-.3, .38, .22], [.15, .3, .2], [.45, .42, .18]].forEach(([oy, rx, ry], k) => {
        const bx = x - r * 1.6 + ((p.spin * .25 * r + k * r * 1.1) % (r * 3.2));
        g.beginPath(); g.ellipse(bx, y + oy * r, r * rx, r * ry, .3, 0, TAU); g.fill();
      });
      g.fillStyle = "rgba(255,255,255,.55)";
      const cxl = x - r * 1.5 + ((p.spin * .4 * r) % (r * 3));
      g.beginPath(); g.ellipse(cxl, y - r * .05, r * .5, r * .08, -.2, 0, TAU); g.fill();
    }
    if (p.mars) { g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.ellipse(x, y - r * .92, r * .4, r * .16, 0, 0, TAU); g.fill(); }
    // éclairage venant du soleil
    const sh = g.createRadialGradient(x + lx * r * .55, y + ly * r * .55, r * .05, x + lx * r * .3, y + ly * r * .3, r * 2);
    sh.addColorStop(0, "rgba(255,255,255,.35)"); sh.addColorStop(.3, "rgba(0,0,0,0)"); sh.addColorStop(.75, "rgba(0,0,0,.8)");
    g.fillStyle = sh; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
    if (p.ring || p.thinRing) this.ring(g, x, y, r, true, p.thinRing, ringCol);
    if (p.earth && !mBack) moon();
  }
  sun(g) {
    const { cx, cy, R } = this.G, t = this.at, pal = this.z.pal;
    const sr = R * .095 * this.z.size;
    const [c0, c1, c2] = pal === "mono" ? ["#ffffff", "#ffffff", "#dddddd"] : pal === "neon" ? ["#ffffff", "#ffe14f", "#ff3fd0"] : ["#fffbe0", "#ffd23f", "#ff8a1f"];
    g.save(); g.globalCompositeOperation = "lighter";
    const halo = sr * (5.5 + .4 * Math.sin(t * 1.3));
    g.globalAlpha = .85; g.drawImage(glowSprite(c2), cx - halo, cy - halo, halo * 2, halo * 2);
    g.globalAlpha = .7; g.drawImage(glowSprite(c1), cx - halo * .5, cy - halo * .5, halo, halo);
    g.globalAlpha = 1;
    for (let i = 0; i < 18; i++) {
      const a = i * TAU / 18 + t * .05, len = sr * (1.5 + .5 * Math.sin(t * 2.3 + i * 1.7) + .3 * Math.sin(t * 5.1 + i * 3.1));
      const lg = g.createLinearGradient(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      lg.addColorStop(.5, hexA(c1, .5)); lg.addColorStop(1, hexA(c2, 0));
      g.strokeStyle = lg; g.lineWidth = sr * .25;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); g.stroke();
    }
    g.restore();
    const bg = g.createRadialGradient(cx - sr * .2, cy - sr * .2, 0, cx, cy, sr);
    bg.addColorStop(0, c0); bg.addColorStop(.55, c1); bg.addColorStop(1, c2);
    g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, sr, 0, TAU); g.fill();
    g.fillStyle = pal === "mono" ? "rgba(0,0,0,.08)" : "rgba(255,140,0,.18)";
    for (let i = 0; i < 6; i++) { const a = t * .15 + i * 1.1; g.beginPath(); g.arc(cx + Math.cos(a) * sr * .5, cy + Math.sin(a * 1.3) * sr * .45, sr * .14, 0, TAU); g.fill(); }
  }
  draw(g, w, h) {
    if (!this.G) return;
    const { cx, cy, R, tilt } = this.G, t = this.at, size = this.z.size;
    for (const s of this.stars) { g.fillStyle = `rgba(255,255,255,${.25 + .55 * (.5 + .5 * Math.sin(t * s.f + s.ph))})`; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); }
    g.strokeStyle = "rgba(255,255,255,.13)"; g.lineWidth = 1;
    for (let i = 0; i < 8; i++) { const rx = this.orbit(i); g.beginPath(); g.ellipse(cx, cy, rx, rx * tilt, 0, 0, TAU); g.stroke(); }
    g.fillStyle = this.z.pal === "neon" ? "rgba(180,255,79,.6)" : "rgba(200,190,170,.55)";
    for (const b of this.belt) { const k = 1 + .18 * Math.sin(b.a); g.beginPath(); g.arc(cx + Math.cos(b.a) * b.rr * R, cy + Math.sin(b.a) * b.rr * R * tilt, b.s * k, 0, TAU); g.fill(); }
    const items = this.pl.map(p => {
      const rx = this.orbit(p.i), s = Math.sin(p.a);
      return { p, x: cx + Math.cos(p.a) * rx, y: cy + s * rx * tilt, r: R * p.r * size * (1 + .18 * s), back: s < 0 };
    }).sort((a, b) => a.y - b.y);
    for (const it of items) if (it.back) this.planet(g, it.p, it.x, it.y, it.r);
    this.sun(g);
    for (const it of items) if (!it.back) this.planet(g, it.p, it.x, it.y, it.r);
  }
}
