/*
 * Stripes and spots out of an even mixture.
 *
 * The page knows a reaction between two substances and that they spread. All it
 * says about patterns is read off the gel, so everything here runs the gel and
 * holds what comes out against a closed form written from the suite's own
 * constants, in moles, centimetres and seconds as the papers have them:
 *
 *   a ripple     grows as the larger root of the two rate equations made straight
 *                about the even state, whichever way it runs across the squares.
 *   the front    from one end into an even gel goes at the speed at which the
 *                fastest ripple keeps up with it, less 3/2κt (Ebert and van
 *                Saarloos): the slow approach every such front has.
 *   the average  of iodide in any pattern at rest, and over one blink of a gel
 *                that has none, is a/5k₂. That is exact, whatever the shape.
 *   the blink    of a gel without starch is that of one well-stirred drop, which
 *                is stepped here in small steps by Runge and Kutta's method.
 *
 * And what has no closed form is held to what it has to be: the spacing to the
 * ripple that grows fastest, spots to one side of stripes and holes to the other,
 * a gel twice as large to the same spacing and more than twice the stripes.
 *
 * The only chance is in how unevenly the gel is mixed, and it comes from a seed
 * that the suite gives. What the numbers scatter by from seed to seed was measured
 * over 24 to 40 others first, and is given at the check. The bounds stand four of
 * those away or more, so another seed would do as well.
 */
import fs from 'node:fs';
import path from 'node:path';
import { browser, chk, url, finish, lang, resize, ROOT } from '../lib/harness.mjs';

const PAGE = url('experiments/turing.html');
const errs = [];
const open = async (opts = {}, query = '') => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1100 }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(PAGE + query, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__turing && document.querySelector('.try').dataset.ready === '');
  if (!opts.reducedMotion) await p.$eval('#pause-btn', (e) => e.click());       // five of them would take turns at the processor
  return p;
};
const near = (a, b, f) => Math.abs(a / b - 1) < f;
const pct = (a, b) => `${(100 * (a / b - 1)).toFixed(1)}%`;

// ── The books, from their own constants ─────────────────────────────────
const K = { k1a: 9e-4, k1b: 5e-5, k2: 1e3, k3b: 1.5e-4, h: 1e-14, D: 7e-6, MA: 3.2e-3, ClO2: 2e-3 };     // M, s, cm
/** The even state of a mixture, and how the rates change about it: in moles to the litre and seconds. */
const about = (mM) => {
  const I2 = mM * 1e-3, feed = K.k1a * K.MA * I2 / (K.k1b + I2), k2 = K.k2 * K.ClO2, k3 = K.k3b * I2, u = feed / (5 * k2), q = K.h + u * u, v = k2 * q / k3;
  const ru = k3 * v * (K.h - u * u) / q ** 2, rv = k3 * u / q;
  return { feed, k2, k3, u, v, J: [[-k2 - 4 * ru, -4 * rv], [k2 - ru, -rv]] };
};
/** The larger root for a ripple of this many stripes to the mm, for each minute; k may be complex, to follow a front. */
const root = (mM, starch, kr, ki = 0) => {
  const { J } = about(mM), zr = K.D * (kr * kr - ki * ki), zi = K.D * 2 * kr * ki;                         // D k²
  const a = [(J[0][0] - zr) / starch, -zi / starch], d = [J[1][1] - zr, -zi], bc = J[0][1] * J[1][0] / starch;
  const half = [(a[0] - d[0]) / 2, (a[1] - d[1]) / 2], re = half[0] ** 2 - half[1] ** 2 + bc, im = 2 * half[0] * half[1];
  return 60 * ((a[0] + d[0]) / 2 + Math.sqrt((Math.hypot(re, im) + re) / 2));
};
const grows = (mM, starch, stripes) => root(mM, starch, 2 * Math.PI * stripes * 10);
const best = (mM, starch = 50) => { let n = 0, top = -Infinity; for (let q = 1; q < 15; q += 0.01) { const g = grows(mM, starch, q); if (g > top) { top = g; n = q; } } return { stripes: n, growth: top, spacing: 1 / n }; };
/** mm a minute, and how steeply the front falls off ahead of itself, for each mm. */
const front = (mM, starch) => {
  let v = Infinity, kappa = 0;
  for (let ki = 20; ki < 400; ki += 2) { let top = -Infinity; for (let kr = 100; kr < 900; kr += 4) top = Math.max(top, root(mM, starch, kr, ki)); if (top / ki < v) { v = top / ki; kappa = ki; } }
  return { v: 10 * v, kappa: kappa / 10 };
};
/** One drop, well stirred: from one blink to the next, in seconds. */
const drop = (mM, starch) => {
  const { feed, k2, k3, u: u0, v: v0 } = about(mM), h = 0.0005 * starch;
  const f = (u, v) => { const r = k3 * u * v / (K.h + u * u); return [(feed - k2 * u - 4 * r) / starch, k2 * u - r]; };
  let u = 1.02 * u0, v = v0, t = 0; const up = [];
  while (up.length < 12) {
    const [a, b] = f(u, v), [c, d] = f(u + h / 2 * a, v + h / 2 * b), [e, g] = f(u + h / 2 * c, v + h / 2 * d), [i, j] = f(u + h * e, v + h * g), was = u;
    u += h / 6 * (a + 2 * c + 2 * e + i); v += h / 6 * (b + 2 * d + 2 * g + j); t += h;
    if (was < u0 && u >= u0) up.push(t);
  }
  return (up[11] - up[7]) / 4;
};
const average = (mM) => 1e9 * about(mM).u;                                                                // nM

// ── What the page's gel does, without the page ──────────────────────────
/** Single ripples: [mM, starch, waves along, waves down] of a square 1.8 mm wide → stripes to the mm, growth a minute. */
const ripples = (list) => list.map(([mM, starch, m, n]) => {
  const N = 120, s = __turing.sheet(N, n ? N : 2, 1.8), wave = (x, y) => Math.cos(Math.PI * m * x) * Math.cos(Math.PI * n * y);
  s.mix(mM, starch); s.even((x, y) => [1e-6 * wave(x, n ? y : 0), 0]);
  const even = s.q.a / 5, size = () => { let z = 0; s.each((k, x, y) => { z += (s.u[k] - even) * wave(x, n ? y : 0); }); return z; };
  s.run(0.5 * starch); const from = size(), t = s.t; s.run(1.2 * starch);
  return { stripes: Math.hypot(m, n) / 3.6, growth: Math.log(size() / from) / (s.t - t) * 60 };
});
/** A pattern let into an even strip from one end: how fast it moves on between two moments, and the one half way. */
const fronts = (list) => list.map(([mM, starch, from, to]) => {
  const s = __turing.sheet(480, 2, 7.2); s.mix(mM, starch); s.even((x) => [x < 0.01 ? 0.4 : 0, 0]);
  const even = s.q.a / 5, at = []; let next = 60 * from;
  while (s.t < 60 * to) { s.step(); if (s.t >= next) { let x = 479; while (x >= 0 && Math.abs(s.u[480 + x] / even - 1) < 0.05) x--; at.push([s.t / 60, (x + 0.5) * s.dx]); next += 30; } }
  const n = at.length, T = at.reduce((p, q) => p + q[0], 0) / n, X = at.reduce((p, q) => p + q[1], 0) / n;
  return { v: at.reduce((p, q) => p + (q[0] - T) * (q[1] - X), 0) / at.reduce((p, q) => p + (q[0] - T) ** 2, 0), T, far: at.at(-1)[1] };
});
/** The same start on squares half as wide: how far the two patterns are apart, against how much pattern there is. */
const halved = ([mM, minutes]) => {
  const start = (x, y) => [0.1 * Math.cos(9 * x + 1) * Math.cos(7 * y) + 0.1 * Math.cos(14 * x) * Math.cos(5 * y + 2), 0];
  const [a, b] = [[60, 40], [120, 80]].map(([c, r]) => { const s = __turing.sheet(c, r, 0.9); s.mix(mM, 50); s.even(start); s.run(60 * minutes); return s; });
  let off = 0, all = 0; const m = a.mean();
  a.each((k) => { const x = k % 60, y = Math.floor(k / 60) - 1, j = (2 * y + 1) * 120 + 2 * x, f = (b.u[j] + b.u[j + 1] + b.u[j + 120] + b.u[j + 121]) / 4; off += (a.u[k] - f) ** 2; all += (a.u[k] - m) ** 2; });
  return { off: Math.sqrt(off / all), contrast: Math.sqrt(all / a.count) / m };
};
/** A narrow strip this many squares wide: how much there is across it for what there is along it, and the spacing. */
const tails = (list) => list.map(([mM, rows, seed]) => {
  const s = __turing.sheet(240, rows, 3.6); let r = seed; const rnd = () => (r = r * 16807 % 2147483647) / 1073741823.5 - 1;
  s.mix(mM, 50); s.even(() => [0.1 * rnd(), 0.1 * rnd()]); s.run(60 * 40);
  const m = s.mean(); let along = 0, across = 0; const col = new Float64Array(240);
  s.each((k) => { col[k % 240] += (s.u[k] - m) / rows; }); s.each((k) => { along += col[k % 240] ** 2; across += (s.u[k] - m - col[k % 240]) ** 2; });
  return { across: Math.sqrt(across / along), contrast: Math.sqrt(along / s.count) / m };
});
/** How far apart, by the ring round every place where there is most of the same again. */
const apart = () => {
  const { live } = __turing, { cols, rows, u, ink, dx } = live, m = live.mean(), sum = [], n = [];
  for (let b = 0; b <= 20; b++) for (let a = -20; a <= 20; a++) {
    const q = Math.hypot(a, b); if (q > 20 || (b === 0 && a < 0)) continue; let z = 0, c = 0;
    for (let y = 0; y < rows - b; y += 2) for (let x = Math.max(0, -a); x < cols - Math.max(0, a); x += 2) { const k = (y + 1) * cols + x, j = k + b * cols + a; if (ink[k] && ink[j]) { z += (u[k] - m) * (u[j] - m); c++; } }
    const i = Math.floor(q), f = q - i; for (const [e, w] of [[i, 1 - f], [i + 1, f]]) { sum[e] = (sum[e] || 0) + w * z / c; n[e] = (n[e] || 0) + w; }
  }
  const C = sum.map((z, i) => z / n[i]); let low = 1; while (C[low + 1] < C[low]) low++; let top = low; while (C[top + 1] > C[top]) top++;
  const [p, q, r] = [C[top - 1], C[top], C[top + 1]], at = top + (p - r) / (2 * (p - 2 * q + r));
  return 2 * Math.PI * at * dx / 7.0156;                                                                  // where J₀ has its first maximum after 0
};

// ── The page, driven by its own buttons and a clock of the suite's ──────
const drag = (p, id, v) => p.$eval(`#${id}`, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(v));
const press = (p, sel) => p.$eval(sel, (e) => e.click());
/** Everything as at the start and standing still, with this animal, these dials and a gel mixed as this seed has it. */
const fresh = (p, shape = 'zebra', dials = {}, seed = 1, from) => p.evaluate(([shape, dials, seed, from]) => {
  for (const id of ['reset-btn', 'pause-btn']) document.getElementById(id).click();
  if (shape !== 'zebra') document.querySelector(`#shape-list [data-key=${shape}]`).click();
  if (from) document.querySelector(`#from-list [data-key=${from}]`).click();
  for (const [id, v] of Object.entries(dials)) { const d = document.getElementById(id); d.value = v; d.dispatchEvent(new Event('input', { bubbles: true })); }
  __turing.restart(seed);
}, [shape, dials, seed, from]);
const shown = (p) => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok({ ...__turing.state(), text: __turing.text() })))));
const advance = async (p, minutes) => { await p.evaluate((m) => __turing.advance(60 * m), minutes); return shown(p); };
/** Until the page calls the pattern settled, and no longer than an hour and a half of the gel's time. */
const settle = async (p) => { await p.evaluate(() => { do __turing.advance(60); while (!__turing.state().settled && __turing.state().t < 5400); }); return shown(p); };
const nums = (s) => (s.replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) || []).map(Number);

const t0 = Date.now();
const [a, b, c, d, e] = await Promise.all([open(), open(), open(), open(), open()]);

const theory = async () => {
  {
    // Slow by up to 1.2% on the page's own step, and quick by up to 0.9% where they run fine.
    const list = [[0.35, 50, 20], [0.35, 50, 25], [0.35, 50, 30], [0.08, 50, 14], [0.08, 50, 18], [0.08, 50, 24], [0.55, 50, 26], [0.55, 50, 30], [0.35, 20, 25]].map((q) => [...q, 0]);
    const got = await a.evaluate(ripples, list), want = list.map(([i, s], k) => grows(i, s, got[k].stripes));
    chk('a faint ripple grows as fast as the two equations say, in four mixtures and at nine spacings, to 2%', want.every((w, k) => near(got[k].growth, w, 0.02)), got.map((q, k) => `${list[k][0]}×${list[k][1]} ${q.stripes.toFixed(1)}/mm ${q.growth.toFixed(3)} for ${want[k].toFixed(3)}`).join(', '));
    // Where the growth climbs steeply with the spacing and falls steeply again: a twentieth less spreading one way than the other shows.
    const slant = [[0.35, 50, 0, 20], [0.35, 50, 14, 14], [0.35, 50, 23, 23], [0.35, 50, 9, 18]], by = await a.evaluate(ripples, slant);
    chk('and just as fast down the squares and slantwise across them', by.every((q) => near(q.growth, grows(0.35, 50, q.stripes), 0.02)), by.map((q) => pct(q.growth, grows(0.35, 50, q.stripes))).join(', '));
    const fades = [[0.05, 50, 16], [0.72, 50, 29], [0.35, 50, 13], [0.35, 50, 42]].map((q) => [...q, 0]), gone = await a.evaluate(ripples, fades);
    chk('it fades with too little iodine or too much, and where its stripes are too wide or too fine', gone.every((q, k) => q.growth < 0 && grows(fades[k][0], 50, q.stripes) < 0 && Math.abs(q.growth - grows(fades[k][0], 50, q.stripes)) < 0.08), gone.map((q, k) => `${q.growth.toFixed(3)} for ${grows(fades[k][0], 50, q.stripes).toFixed(3)}`).join(', '));
  }
  {
    const want = [[0.35, 50, 30, 55], [0.55, 50, 50, 90]], got = await a.evaluate(fronts, want), say = want.map(([i, s], k) => { const f = front(i, s); return f.v - 3 / (2 * f.kappa * got[k].T); });
    // 0.9% and 0.5% short.
    chk('stripes let in from one end come on at the speed theory has for a front, still a little short of it as it says, to 2.5%', got.every((q, k) => near(q.v, say[k], 0.025) && q.far < 7), got.map((q, k) => `${q.v.toFixed(4)} for ${say[k].toFixed(4)} mm a minute`).join(', '));
  }
  {
    const [x, y] = [await a.evaluate(halved, [0.35, 15]), await a.evaluate(halved, [0.08, 20])];
    chk('squares half as wide give the same stripes and the same spots, to 6%', x.off < 0.06 && y.off < 0.06 && x.contrast > 0.4 && y.contrast > 0.35, `${(100 * x.off).toFixed(1)}% and ${(100 * y.off).toFixed(1)}% of a contrast of ${x.contrast.toFixed(2)} and ${y.contrast.toFixed(2)}`);
  }
  {
    const got = await a.evaluate((l) => l.map(([i, s]) => __turing.growths(i, s)), [[0.35, 50], [0.08, 50], [0.35, 1]]);
    const off = got.slice(0, 2).map((l, k) => { const i = [0.35, 0.08][k], top = best(i).growth; return l.filter((q) => grows(i, 50, q.stripes) > 0.4 * top).map((q) => q.growth / grows(i, 50, q.stripes) - 1); });
    chk('the dots on the page are such ripples, measured: on the line to 1.5%, and never quite on it', off.every((l) => l.length > 2 && l.every((x) => Math.abs(x) < 0.015 && Math.abs(x) > 1e-5)), off.map((l) => l.map((x) => `${(100 * x).toFixed(2)}%`).join(' ')).join(' | '));
    // One of them is the whole gel at once. Without starch it outruns every stripe.
    chk('and the one with no stripes at all, which runs away where there is no starch and nowhere else', got[0][0].stripes === 0 && got[0][0].growth < 0 && near(got[2][0].growth, grows(0.35, 1, 0), 0.06) && got[2].every((q) => q.growth <= got[2][0].growth), `${got[0][0].growth.toFixed(2)} with it, ${got[2][0].growth.toFixed(0)} without, for ${grows(0.35, 1, 0).toFixed(0)}`);
    const said = await a.evaluate((l) => l.map(([i, s]) => ({ ...__turing.book.fastest(i, s), mean: 1000 * __turing.book.mean(i) })), [[0.08, 50], [0.35, 50], [0.55, 50], [0.35, 1]]);
    chk('the line, the spacing and the average the page prints as theory are the suite\'s own', [0.08, 0.35, 0.55].every((i, k) => near(1 / said[k].stripes, best(i).spacing, 0.004) && near(said[k].mean, average(i), 1e-9)) && said[3].stripes === 0, JSON.stringify(said));
  }
};

const animals = async () => {
  const made = {};
  for (const [kind, i, to] of [['zebra', 0.35, 0.05], ['leopard', 0.08, 0.08], ['deer', 0.55, 0.07]]) {
    made[kind] = [];
    for (const seed of [11, 12]) { await fresh(b, kind, {}, seed); made[kind].push(await settle(b)); }
    const s = made[kind], want = best(i);
    // Over forty seeds the zebra is 2.7 ± 0.14% wide, the leopard 4.0 ± 0.7% narrow and the deer 1.5 ± 1.0% narrow.
    chk(`the ${kind}'s pattern comes to rest, at the spacing that grows fastest, to ${Math.round(100 * to)}%`, s.every((q) => q.settled && near(q.spacing, want.spacing, to)), s.map((q) => `${q.spacing.toFixed(3)} for ${want.spacing.toFixed(3)} mm after ${(q.t / 60).toFixed(0)} min`).join(', '));
    chk('with as much iodide on average as before there was one, a/5k₂', s.every((q) => near(q.mean * 100, average(i), 1e-4) && q.contrast > 0.25), s.map((q) => `${(q.mean * 100).toFixed(2)} for ${average(i).toFixed(2)} nM`).join(', '));
  }
  const kinds = Object.fromEntries(Object.entries(made).map(([k, l]) => [k, l.map((q) => q.text.kind).join()]));
  chk('stripes on the zebra, dark spots on the leopard and light ones on the deer', kinds.zebra === 'stripes,stripes' && kinds.leopard === 'dark spots,dark spots' && kinds.deer === 'light spots,light spots', JSON.stringify(kinds));
  const patches = Object.fromEntries(Object.entries(made).map(([k, l]) => [k, l.map((q) => q.patches)]));
  // 0.69 ± 0.04, −0.05 ± 0.01 and −0.87 ± 0.05.
  chk('by a count of patches less holes that sets the three far apart', patches.leopard.every((x) => x > 0.5) && patches.zebra.every((x) => Math.abs(x) < 0.15) && patches.deer.every((x) => x < -0.64), JSON.stringify(patches));
  // 26.2 ± 1.1, 67.9 ± 2.4 and 61.5 ± 2.2.
  const many = (l, from, to) => l.every((q) => q.count >= from && q.count <= to);
  chk('about 26 stripes on the zebra, as on a real one, 68 spots on the leopard and 62 on the deer', many(made.zebra, 20, 33) && many(made.leopard, 55, 81) && many(made.deer, 50, 73), Object.values(made).map((l) => l.map((q) => q.count)).join(' | '));
  {
    // How much the shade changes along the body for what it changes down it, on the trunk and on two legs.
    await fresh(b, 'zebra', {}, 11); await settle(b);
    const lean = await b.evaluate(() => [[0.3, 0.6, 0.25, 0.42], [0.55, 0.63, 0.72, 0.92], [0.17, 0.28, 0.7, 0.88]].map(([x0, x1, y0, y1]) => {
      const { live } = __turing; let along = 0, down = 0;
      live.each((k, x, y) => { if (x < x0 || x > x1 || y < y0 || y > y1) return; if (live.ink[k + 1]) along += (live.u[k + 1] - live.u[k]) ** 2; if (live.ink[k + 240]) down += (live.u[k + 240] - live.u[k]) ** 2; });
      return along / down;
    }));
    chk('begun at the tail, the zebra has its stripes down the body and across the legs', lean[0] > 8 && lean[1] < 0.35 && lean[2] < 0.35, lean.map((x) => x.toFixed(2)).join(', '));
    const got = await b.evaluate(tails, [[0.08, 4, 3], [0.08, 4, 4], [0.35, 3, 3], [0.35, 3, 4], [0.08, 40, 3]]);
    chk('in a strip narrower than half a spacing both the leopard\'s mixture and the zebra\'s make rings', got.slice(0, 4).every((q) => q.across < 0.05 && q.contrast > 0.25) && got[4].across > 0.5, got.map((q) => `${q.across.toFixed(3)} at ${q.contrast.toFixed(2)}`).join(', '));
  }
  {
    // The same again by a ruler of the suite's own, on the plain sheet.
    await fresh(b, 'plate', { iodine: 0.35 }, 5, 'all'); const s = await advance(b, 18), own = await b.evaluate(apart);
    chk('on the plain sheet as well, by where the pattern next repeats itself, to 5%', near(own, s.spacing, 0.05) && near(s.spacing, best(0.35).spacing, 0.05) && s.kind === 'stripes', `${own.toFixed(3)} and ${s.spacing.toFixed(3)} for ${best(0.35).spacing.toFixed(3)} mm`);
    const u = () => b.evaluate(() => Array.from(__turing.live.u.slice(240, -240))), [first] = [await u()];
    await fresh(b, 'plate', { iodine: 0.35 }, 6, 'all'); await advance(b, 18); const other = await u();
    await fresh(b, 'plate', { iodine: 0.35 }, 5, 'all'); await advance(b, 18); const again = await u();
    const like = (x, y) => { const m = (l) => l.reduce((p, q) => p + q) / l.length, mx = m(x), my = m(y); let xy = 0, xx = 0, yy = 0; x.forEach((v, k) => { xy += (v - mx) * (y[k] - my); xx += (v - mx) ** 2; yy += (y[k] - my) ** 2; }); return xy / Math.sqrt(xx * yy); };
    chk('two gels mixed alike come out alike, and two that are not have nothing in common', like(first, again) === 1 && Math.abs(like(first, other)) < 0.2, `${like(first, again)} and ${like(first, other).toFixed(3)}`);
  }
};

const starch = async () => {
  {
    // 9.46 to 9.50 s: waves run through the gel, and it is never quite one drop.
    const out = [];
    for (const [kind, i, s] of [['zebra', 0.35, 1], ['leopard', 0.08, 2], ['deer', 0.55, 5]]) {
      await fresh(c, kind, { starch: s }, 7); const T = drop(i, s), q = await advance(c, 14 * T / 60);
      out.push({ kind: q.text.kind, beat: q.beat, T, mean: q.mean * 100, want: average(i), text: q.text });
    }
    chk('with little starch or none there is no pattern, and the whole gel blinks', out.every((q) => q.kind === 'blinking all over' && /^— \/ /.test(q.text.spacing) && q.text.count === '—'), out.map((q) => `${q.kind} ${q.text.spacing}`).join(', '));
    chk('as often as one well-stirred drop of it, to 3%', out.every((q) => near(q.beat, q.T, 0.03) && Math.abs(nums(q.text.beat)[0] - q.beat) < 0.051), out.map((q) => `${q.beat.toFixed(2)} for ${q.T.toFixed(2)} s`).join(', '));
    chk('and over one blink there is as much iodide on average as in a pattern at rest, to 3%', out.every((q) => near(q.mean, q.want, 0.03) && nums(q.text.mean)[1] === Math.round(q.want)), out.map((q) => q.text.mean).join(', '));
  }
  {
    // Whichever of the two grows faster wins, unless they are neck and neck.
    const list = [[0.35, 6], [0.35, 16], [0.08, 10], [0.08, 24], [0.55, 7], [0.55, 16]], got = [];
    for (const [i, s] of list) {
      const whole = grows(i, s, 0), one = best(i, s).growth;
      await fresh(c, 'deer', { iodine: i, starch: s }, 3); const q = await advance(c, 9 / Math.max(whole, one) + 2);
      got.push({ i, s, whole, one, kind: q.kind });
    }
    chk('blinking or a pattern: what comes is what grows faster', got.every((q) => (q.whole > q.one) === (q.kind === 'blink')) && got.filter((q) => q.kind === 'blink').length === 3, got.map((q) => `${q.i}×${q.s}: ${q.kind}, ${q.whole.toFixed(1)} against ${q.one.toFixed(1)}`).join('; '));
  }
  {
    // Starch stands in one place in the equations, beside the change in iodide, and at rest there is none.
    const got = await c.evaluate(() => {
      const s = __turing.sheet(60, 2, 0.9), go = (starch, min) => { s.mix(0.35, starch); s.run(60 * min); return s.u.slice(60, 120); };
      s.mix(0.35, 50); s.even((x) => [0.05 * Math.cos(40 * x + 9 * x * x), 0]);
      const sizes = [12, 200].map((min) => go(50, min)), less = go(25, 60), off = (p, q) => Math.max(...p.map((x, i) => Math.abs(x - q[i]))) / 2.52;
      return { early: off(sizes[0], sizes[1]), after: off(sizes[1], less), high: Math.max(...less) / 2.52 };
    });
    chk('starch has no say in what a pattern at rest looks like, only in how it is come by', got.after < 2e-3 && got.early > 0.05 && got.high > 1.4, `${got.after.toExponential(1)} after halving it, ${got.early.toFixed(2)} on the way there`);
  }
  {
    await fresh(c, 'zebra', {}, 2); await settle(c); await drag(c, 'starch', 1); const mid = await advance(c, 0.2), gone = await advance(c, 1.2);
    chk('starch taken from under a pattern: it goes, and the gel begins to blink', gone.kind === 'blink' && mid.kind !== 'blink' && mid.beat !== mid.beat, `${mid.text.kind}, then ${gone.text.kind}`);
    await drag(c, 'starch', 50); await advance(c, 1); const turning = (await shown(c)).text.kind, back = await settle(c);
    chk('and put back, the pattern comes back', turning === 'changing' && back.settled && back.kind === 'stripes' && near(back.spacing, best(0.35).spacing, 0.08), `${turning}, then ${back.text.kind} ${back.text.spacing}`);
  }
};

const growing = async () => {
  {
    await fresh(d, 'zebra', { size: 50 }, 3); const young = await settle(d);
    await drag(d, 'size', 100); const from = young.t, step = await advance(d, 7.5), full = await advance(d, 7.6);
    chk('told to grow, the gel does so at its own pace: twice the size in a quarter of an hour', young.width === 1.8 && near(step.width, 1.8 * Math.SQRT2, 0.005) && full.width === 3.6 && step.t - from < 451, [young, step, full].map((q) => q.width.toFixed(3)).join(', '));
    const grown = await settle(d);
    // 1.1 ± 0.4% wider; 2.3 ± 0.3 times the stripes.
    chk('and has the same spacing afterwards, not twice as wide a one, to 4%', young.settled && grown.settled && near(grown.spacing, young.spacing, 0.04), `${young.spacing.toFixed(4)} and ${grown.spacing.toFixed(4)} mm`);
    chk('with about twice the stripes', grown.count > 1.6 * young.count && young.count >= 10, `${young.count} and ${grown.count}`);
  }
  {
    await fresh(d, 'leopard', { size: 50 }, 3); const young = await settle(d); await drag(d, 'size', 100); await advance(d, 16); const grown = await settle(d);
    // 8.3 ± 1.3% wider, as the young one has too few spots for its spacing to be told well; 2.7 ± 0.25 times the spots.
    chk('a leopard that grows gets more spots, not larger ones', near(grown.spacing, young.spacing, 0.15) && grown.count > 1.7 * young.count && grown.kind === 'dark', `${young.count} and ${grown.count}, ${young.spacing.toFixed(3)} and ${grown.spacing.toFixed(3)} mm`);
  }
  {
    // The dial under a finished pattern.
    await fresh(d, 'zebra', {}, 3); await settle(d); await drag(d, 'iodine', 0.08);
    const soon = await advance(d, 0.5); await settle(d); const spotted = await advance(d, 15);
    // 3.4 ± 0.7% narrow, with 0.78 ± 0.03 on the count of patches.
    chk('less iodine turns a zebra\'s stripes into a leopard\'s spots', spotted.kind === 'dark' && spotted.patches > 0.6 && spotted.shape === 'zebra' && near(spotted.spacing, best(0.08).spacing, 0.08), `${spotted.text.kind} ${spotted.text.spacing}`);
    // Half a minute after the dial has moved there is half of what there will be. A page that printed its formula would not know.
    chk('and the average is the gel\'s and not the formula\'s: it takes a while to get there', near(soon.mean * 100, 0.52 * average(0.08), 0.1) && near(spotted.mean * 100, average(0.08), 2e-4) && nums(soon.text.mean)[0] === Math.round(soon.mean * 100), `${soon.text.mean}, then ${spotted.text.mean}`);
    await drag(d, 'iodine', 0.55); const light = await settle(d);
    chk('and more of it turns them into light ones', light.kind === 'light' && near(light.spacing, best(0.55).spacing, 0.06), `${light.text.kind} ${light.text.spacing}`);
    await drag(d, 'iodine', 0.8); const none = await advance(d, 25);
    chk('until there is too much, and the gel is even again', none.kind === 'even' && none.text.kind === 'none' && none.contrast < 0.01 && /^— \/ —$/.test(none.text.spacing), `${none.text.kind} ${none.contrast.toExponential(1)} ${none.text.spacing}`);
  }
  {
    await fresh(d, 'zebra', {}, 3); await settle(d);
    const at = () => d.evaluate(() => {
      const { live, constants } = __turing, [x, y] = constants.SHAPE.zebra.piece, m = live.q.a / 5; let U = 0, V = 0, off = 0, n = 0;
      live.each((k, X, Y) => { U += live.u[k]; V += live.v[k]; if (Math.hypot((X - x) * 3.6, (Y - y) * 1.95) < 0.25) { off += (live.u[k] / m - 1) ** 2; n++; } });
      return { U, V, contrast: Math.sqrt(off / n) };
    });
    const was = await at(); await press(d, '#stir-btn'); const mixed = await at(), s = await shown(d); await advance(d, 12); const healed = await at(), after = await settle(d);
    chk('stirring takes the pattern off one place and neither adds nor loses a thing', mixed.contrast < 0.08 && was.contrast > 0.35 && near(mixed.U, was.U, 1e-11) && near(mixed.V, was.V, 1e-11) && !s.settled, `${was.contrast.toFixed(2)} to ${mixed.contrast.toFixed(3)}, ${(mixed.U / was.U - 1).toExponential(1)}`);
    chk('and it grows back in from round about, as it was', healed.contrast > 0.9 * was.contrast && after.kind === 'stripes' && near(after.spacing, best(0.35).spacing, 0.05), `${healed.contrast.toFixed(2)}, ${after.spacing.toFixed(3)} mm`);
  }
};

const readings = async () => {
  {
    // Drawn by hand: stripes of a known width at five slants, on the plain sheet and on the zebra.
    const got = await e.evaluate(() => {
      const { live, spacing, sheet } = __turing, plain = sheet(), out = [];
      for (const s of [plain, live]) for (const [mm, deg] of [[0.14, 0], [0.14, 25], [0.19, 50], [0.125, 70], [0.3, 90]]) {
        const [p, q] = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)];
        s.each((k, x, y) => { s.u[k] = 1 + 0.5 * Math.cos(2 * Math.PI * (p * x * 3.6 + q * y * 1.95) / mm + 1); }); out.push([mm, spacing(s)]);
      }
      // Two sets as strong as one another, straight and slantwise: as many stripes to the mm as the two have between them.
      plain.each((k, x, y) => { plain.u[k] = 1 + 0.2 * Math.cos(2 * Math.PI * x * 3.6 / 0.14) + 0.2 * Math.cos(2 * Math.PI * (x * 3.6 + y * 1.95) / Math.SQRT2 / 0.2); });
      const two = spacing(plain);
      // And finer ones round the rim of the zebra, three squares deep.
      live.each((k, x) => { live.u[k] = 1 + 0.5 * Math.cos(2 * Math.PI * x * 3.6 / (live.deep[k] < 3.5 ? 0.105 : 0.14)); });
      return [...out, [2 / (1 / 0.14 + 1 / 0.2), two], [0.14, spacing(live)]];
    });
    // 0.4% on the sheet at most. On the zebra 0.4 to 3.6% short, and 9% where the stripes are 0.3 mm wide and two of them fit.
    chk('stripes drawn by hand are found as far apart as they are, at any slant, to 1% on the sheet', got.slice(0, 5).every(([w, g]) => near(g, w, 0.01)), got.slice(0, 5).map(([w, g]) => pct(g, w)).join(', '));
    chk('and to 5% on the zebra, which has less room for them', got.slice(5, 9).every(([w, g]) => near(g, w, 0.05)), got.slice(5, 10).map(([w, g]) => pct(g, w)).join(', '));
    chk('two sets of them, one across the other, count for as much as each other', near(got[10][1], got[10][0], 0.01), pct(got[10][1], got[10][0]));
    // 1.5% short. Were the rim counted in full it would be 4.8%.
    chk('and what the pattern does at the very rim hardly counts', near(got[11][1], 0.14, 0.03), pct(got[11][1], 0.14));
  }
  {
    // Spots on a honeycomb, 0.2 mm from one to the next: 1/(0.866 × 0.04) = 28.9 to the square mm.
    const got = await e.evaluate(() => {
      const { live, patches, count, sheet } = __turing, plain = sheet(), h = 0.2 * Math.sqrt(3) / 2, out = [];
      const spot = (x, y) => { const row = Math.round(y / h); let d = 9; for (const r of [row - 1, row, row + 1]) { const off = r % 2 ? 0.1 : 0; d = Math.min(d, Math.hypot(x - (Math.round((x - off) / 0.2) * 0.2 + off), y - r * h)); } return d < 0.055; };
      for (const s of [plain, live]) for (const way of [1, -1]) { s.each((k, x, y) => { s.u[k] = spot(x * 3.6, y * 1.95) ? 1 + way : 1; }); out.push(patches(s, 1 + way / 2)); }
      for (const s of [plain, live]) { s.each((k, x, y) => { s.u[k] = Math.cos(2 * Math.PI * (x * 3.6 + 0.4 * y * 1.95) / 0.15) > 0 ? 2 : 1; }); out.push(patches(s, 1.5)); }
      // Eleven discs and a bar on the plain sheet, and one speck.
      plain.u.fill(1); plain.each((k, x, y) => { const X = x * 3.6, Y = y * 1.95; if (Array.from({ length: 11 }, (_, i) => Math.hypot(X - 0.25 - 0.3 * i, Y - 0.5 - 0.1 * (i % 3))).some((d) => d < 0.07) || (Y > 1.5 && Y < 1.6 && X > 0.3)) plain.u[k] = 2; }); plain.u[240 * 90 + 20] = 2;
      const dark = count(plain, 1.5), light = count(plain, 1.5, false);
      plain.u.fill(1); for (let i = 0; i < 10; i++) plain.u[240 * (40 + i) + 100 + i] = 2;                  // corner to corner
      return { out, dark, light, stair: patches(plain, 1.5) * 239 * 129 * plain.dx ** 2 };
    });
    // The rim of the zebra cuts through many, and each counts for what is left of it: 28.5 of the one and of the other.
    chk('spots drawn by hand count for one patch each and holes for one the other way, wherever the edge cuts them', near(got.out[0], 28.9, 0.03) && near(got.out[1], -28.9, 0.03) && near(got.out[2], 28.9, 0.03) && near(got.out[3], -28.9, 0.03), got.out.slice(0, 4).map((x) => x.toFixed(1)).join(', '));
    chk('and stripes for next to nothing', Math.abs(got.out[4]) < 1.5 && Math.abs(got.out[5]) < 3, got.out.slice(4).map((x) => x.toFixed(2)).join(', '));
    chk('and squares that touch at their corners for one patch', Math.abs(got.stair - 1) < 1e-9, `${got.stair}`);
    chk('twelve things are counted as twelve, and a speck is not one', got.dark === 12 && got.light === 1, `${got.dark} and ${got.light}`);
  }
  {
    // What is on the page, against what is on the gel.
    const seen = [];
    for (const seed of [21, 22, 23]) {
      await fresh(e, 'leopard', {}, seed); const s = await settle(e);
      const own = await e.evaluate(() => { const { live, spacing } = __turing; let lo = 9e9, hi = 0; live.each((k) => { lo = Math.min(lo, live.u[k]); hi = Math.max(hi, live.u[k]); }); return { spacing: spacing(live), lo: 100 * lo, hi: 100 * hi, mean: 100 * live.mean() }; });
      seen.push({ text: s.text, own, count: s.count, spacing: s.spacing, hi: s.hi });
    }
    chk('the figures under the gel are the gel\'s, with the theory beside them', seen.every(({ text, own, count }) => { const [m, t] = nums(text.spacing), [lo, hi] = nums(text.range); return Math.abs(m - own.spacing) < 6e-4 && Math.abs(t - best(0.08).spacing) < 1.1e-3 && Math.abs(lo - own.lo) < 0.6 && Math.abs(hi - own.hi) < 0.6 && Math.abs(nums(text.mean)[0] - own.mean) < 0.6 && nums(text.count)[0] === count; }), JSON.stringify(seen[0]));
    chk('and no two gels give the same, as a formula would', new Set(seen.map((q) => q.spacing.toFixed(6))).size === 3 && new Set(seen.map((q) => q.hi.toFixed(4))).size === 3, seen.map((q) => q.text.spacing).join(', '));
  }
  {
    // Read off the screen: the colour of the gel and the height of the curve under it, column by column along the line.
    const look = () => e.evaluate(() => {
      const { live, view, constants } = __turing, L = view(), g = document.getElementById('stage').getContext('2d'), z = devicePixelRatio, y = Math.floor(constants.SHAPE.zebra.line * 130), out = [];
      for (let i = 1; i < 239; i += 2) {
        const k = (1 + y) * 240 + i; if (![k - 1, k, k + 1].every((j) => live.ink[j])) continue;
        const x = Math.round(z * (L.x0 + L.w * (i + 0.5) / 240)), at = g.getImageData(x, Math.round(z * (L.top + L.h * (y + 0.5) / 130)), 1, 1).data, col = g.getImageData(x, z * L.across.y, 1, z * L.across.h).data;
        let sum = 0, n = 0; for (let q = 0; q < col.length; q += 4) if (Math.abs(col[q] - 187) < 25 && Math.abs(col[q + 1] - 167) < 25 && Math.abs(col[q + 2] - 233) < 25) { sum += q / 4 + 0.5; n++; }
        out.push([live.u[k] / (live.q.a / 5), at[0] + at[1] + at[2], n ? 2.4 * (1 - sum / n / (z * L.across.h)) : NaN]);
      }
      return out;
    });
    const like = (l, a, b) => { const m = (q) => l.reduce((p, r) => p + r[q], 0) / l.length, A = m(a), B = m(b); let ab = 0, aa = 0, bb = 0; for (const r of l) { ab += (r[a] - A) * (r[b] - B); aa += (r[a] - A) ** 2; bb += (r[b] - B) ** 2; } return ab / Math.sqrt(aa * bb); };
    await fresh(e, 'zebra', {}, 3); await settle(e); const still = await look(), far = still.filter((r) => !(Math.abs(r[2] - r[0]) < 0.15)).length;
    chk('on the screen the gel is the darker the more iodide there is, and the curve under it goes up there', still.length > 60 && like(still, 0, 1) < -0.98 && far < 0.1 * still.length, `${like(still, 0, 1).toFixed(3)}, ${far} of ${still.length} columns off`);
    await drag(e, 'starch', 1); await advance(e, 1); const turns = [];
    for (let k = 0; k < 8; k++) { await advance(e, 0.03); const l = await look(); turns.push([l.reduce((p, r) => p + r[0], 0) / l.length, l.reduce((p, r) => p + r[1], 0) / l.length, l.reduce((p, r) => p + (r[2] || 0), 0) / l.length]); }
    chk('and when the whole of it turns dark the whole of the curve goes up', Math.max(...turns.map((r) => r[0])) > 1.6 && Math.min(...turns.map((r) => r[0])) < 0.5 && like(turns, 0, 1) < -0.9 && like(turns, 0, 2) > 0.95, turns.map((r) => `${r[0].toFixed(2)}→${r[2].toFixed(2)}`).join(' '));
  }
  {
    await fresh(e, 'zebra', {}, 3); const none = (await shown(e)).marks.length; await settle(e); await advance(e, 1);
    const one = (await shown(e)).marks; await drag(e, 'iodine', 0.08); await settle(e); await advance(e, 1); const two = (await shown(e)).marks;
    await drag(e, 'starch', 1); await advance(e, 3); const three = (await shown(e)).marks;
    const say = (l) => l.map((q) => `${q.iodine}×${q.starch} ${q.kind}`).join();
    chk('what each mixture made goes on the map once it has made it', none === 0 && say(one) === '0.35×50 stripes' && say(two) === '0.35×50 stripes,0.08×50 dark' && say(three) === '0.35×50 stripes,0.08×50 dark,0.08×1 blink', say(three));
    // Where each piece stands, and the frame round the mixture that is on, read off by the numbers written along the map.
    const map = () => e.evaluate(() => {
      const P = CanvasRenderingContext2D.prototype, was = { drawImage: P.drawImage, fillText: P.fillText, rect: P.rect }, at = {}, stood = [], { map: M } = (window.dispatchEvent(new Event('resize')), __turing.view());
      P.fillText = function (s, x, y) { if (x > M.x - 10 && y > M.y) at[s] = [x, y - 4]; };
      P.drawImage = function (i, ...q) { if (i.width === 48) stood.push(q); };
      P.rect = function (x, y, w, h) { if (w === h) stood.push([x + 2, y + 2, w - 4, h - 4]); };
      try { window.dispatchEvent(new Event('resize')); } finally { Object.assign(P, was); }
      const part = (v, a, b) => (v - a) / (b - a);
      return stood.map(([x, y, w, h]) => ({ i: 0.2 + 0.6 * part(x + w / 2, at['0.2'][0], at['0.8'][0]), s: 20 + 40 * part(y + h / 2, at['×20'][1], at['×60'][1]), within: x > M.x - 0.01 && y > M.y - 0.01 && x + w < M.x + M.w + 0.01 && y + h < M.y + M.h + 0.01 }));
    });
    const seen = [], want = [];
    for (const wide of [1280, 390]) {
      await resize(e, wide, 1100);
      for (const q of [[0.04, 1], [0.8, 60]]) { await drag(e, 'iodine', q[0]); await drag(e, 'starch', q[1]); seen.push(...await map()); want.push([0.35, 50], [0.08, 50], [0.08, 1], q); }
    }
    chk('and there it stands where the numbers along the map say, inside the axes to both ends of the dials, on a phone too', seen.length === 16 && seen.every((q, k) => Math.abs(q.i - want[k][0]) < 1e-6 && Math.abs(q.s - want[k][1]) < 1e-6 && q.within), seen.map((q) => `${q.i.toFixed(2)}×${q.s.toFixed(0)}${q.within ? '' : ' outside'}`).join(', '));
  }
};

// All of them, or only those named on the command line.
const only = process.argv.slice(2), wanted = (list) => Promise.all(list.filter((f) => !only.length || only.includes(f.name)).map((f) => f()));
await wanted([theory, animals, starch, growing, readings]);
const spent = ((Date.now() - t0) / 1000).toFixed(0);
{
  const src = fs.readFileSync(path.join(ROOT, 'experiments/turing.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*$/gm, '');
  const part = (from, to) => src.slice(src.indexOf(from), src.indexOf(to)), gel = part('function sheet(', 'const book ='), read = part('function spacing(', 'const OUTLINE ='), looks = part('function feel(', 'function forward(');
  chk('neither the gel nor what is read off it asks the book', [gel, read, looks].every((s) => s.length > 900 && !/\bbook\b/.test(s)) && !/\b(sin|cos|random)\b/.test(gel), [gel, read, looks].map((s) => s.length).join(', '));
}

// ── The page in a reader's hands ────────────────────────────────────────
const hands = async () => {
  await advance(a, 3); await press(a, '#reset-btn');
  // By itself it would take five seconds and a half to get there.
  await a.waitForFunction(() => __turing.state().t > 330, null, { timeout: 3500 }).catch(() => {});
  const lit = () => a.$$eval('.molecule-list .active', (l) => l.map((n) => n.dataset.key).join());
  let s = await shown(a);
  chk('Reset has a zebra under way from the tail, and running', (await a.textContent('#pause-btn')).trim() === 'Pause' && s.shape === 'zebra' && await lit() === 'zebra,end' && s.t > 330 && s.count >= 3, `${await lit()} ${(s.t / 60).toFixed(1)} min ${s.count}`);
  await press(a, '#shape-list [data-key=leopard]');
  chk('another animal has its own iodine, and a fresh gel that starts everywhere', await a.inputValue('#iodine') === '0.08' && await lit() === 'leopard,all' && await a.evaluate(() => __turing.state().t < 30));
  await drag(a, 'iodine', 0.3); await press(a, '#shape-list [data-key=plate]');
  chk('and the plain sheet takes the mixture as it is', await a.inputValue('#iodine') === '0.30' || await a.inputValue('#iodine') === '0.3', await a.inputValue('#iodine'));
  chk('all of it gel', await a.evaluate(() => __turing.live.count === 240 * 130));
  await press(a, '#shape-list [data-key=deer]'); await settle(a); const kept = (await advance(a, 1)).marks.length;
  await press(a, '#reset-btn'); s = await shown(a);
  chk('Reset puts back the animal, the iodine and an empty map', kept > 0 && await lit() === 'zebra,end' && await a.inputValue('#iodine') === '0.35' && s.marks.length === 0 && s.shape === 'zebra', `${kept} and ${s.marks.length} on the map`);

  // The deer is the smallest of them, and light work for a slow machine.
  await press(a, '#shape-list [data-key=deer]'); await drag(a, 'speed', 3); await a.waitForTimeout(300);
  const paced = () => a.evaluate(() => new Promise((ok) => { const t = performance.now(), from = __turing.state().t; const go = () => { const s = (performance.now() - t) / 1000; if (s > 2) ok((__turing.state().t - from) / s); else requestAnimationFrame(go); }; requestAnimationFrame(go); })), pace = await paced();
  chk('it shows as much of the gel\'s time each second as the dial says, to 6%', near(pace, 180, 0.06), `${pace.toFixed(0)} s for 180`);
  await drag(a, 'starch', 1); await a.waitForTimeout(600);
  const swing = await a.evaluate(() => new Promise((ok) => {
    const t = performance.now(), from = __turing.state().t; let was = __turing.shades(), sum = 0;
    const go = () => { const now = __turing.shades(), s = (performance.now() - t) / 1000; sum += now.reduce((p, x, i) => p + Math.abs(x - was[i]), 0) / now.length; was = now; if (s > 4) ok({ rate: sum / s, slow: __turing.state().slow, went: (__turing.state().t - from) / s }); else requestAnimationFrame(go); };
    requestAnimationFrame(go);
  }));
  // Pale to dark is 1 and back again 2, so that this is less than one blink in two seconds.
  chk('a gel that blinks is slowed down until nothing flashes, and says so', swing.rate < 1 && swing.rate > 0.15 && swing.slow > 0 && swing.went < 60, `${swing.rate.toFixed(2)} of the way from pale to dark each second, ${swing.went.toFixed(1)} s of the gel's`);
  await drag(a, 'starch', 50); const on = await paced();
  chk('and what it was slowed down by it does not make up for afterwards', on < 200 && on > 60, `${on.toFixed(0)} s a second, for 180`);

  await press(a, '#pause-btn');
  const held = () => a.evaluate(() => JSON.stringify([__turing.state().t, __turing.text()])), was = await held();
  await a.waitForTimeout(400);
  chk('Pause stops the gel, figures and all', await held() === was, was);

  // By hand, on the gel. Its box is 16 px in, and 3.6 mm are the width less two of those.
  await fresh(a, 'plate', { iodine: 0.35 }, 5, 'all'); await advance(a, 12); await a.evaluate(() => scrollTo(0, 0));
  const box = await a.locator('#stage').boundingBox(), k = (box.width - 32) / 3.6, at = (x, y) => [box.x + 16 + x * k, box.y + 16 + y * k];
  const rough = (x, y) => a.evaluate(([p, q]) => { const { live } = __turing, m = live.q.a / 5; let off = 0, n = 0; live.each((i, X, Y) => { if (Math.hypot(X * 3.6 - p, Y * 1.95 - q) < 0.1) { off += (live.u[i] / m - 1) ** 2; n++; } }); return Math.sqrt(off / n); }, [x, y]);
  const before = [await rough(1, 1), await rough(2, 1), await rough(2, 0.4)];
  await a.mouse.move(...at(1, 1)); await a.mouse.down(); await a.mouse.move(...at(2, 1), { steps: 14 }); await a.mouse.up();
  const after = [await rough(1, 1), await rough(2, 1), await rough(2, 0.4)];
  chk('rubbing the gel mixes it where it is rubbed, all the way along, and nowhere else', before.every((x) => x > 0.3) && after[0] < 0.15 && after[1] < 0.15 && await rough(1.5, 1) < 0.15 && after[2] === before[2], [...before, ...after].map((x) => x.toFixed(2)).join(', '));

  const [dl] = await Promise.all([a.waitForEvent('download'), press(a, '#csv-btn')]);
  const text = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, ''), rows = text.trim().split(/\r?\n/).filter((l) => !l.startsWith('#')).slice(1).map((l) => l.split(',').map(Number));
  const row = await a.evaluate(() => { const { live } = __turing, k = (1 + 65) * 240 + 100; return [100.5 * live.dx, 100 * live.u[k], live.v[k]]; }), v0 = about(0.35);
  // Chlorite is counted in k₂[ClO₂]h/k₃[I₂].
  chk('the file has both substances along the line, in nM, and what the gel was', rows.length === 240 && rows[100].every((x, i) => near(x, [row[0], row[1], row[2] * 1e9 * v0.k2 * K.h / v0.k3][i], 1e-3)) && /starch_slows_iodide_times/.test(text) && /plate/.test(text), `${rows.length} rows: ${rows[100]}`);

  const titles = [], kinds = [];
  for (const l of ['ko', 'zh', 'en']) { await lang(a, l); titles.push((await a.textContent('h1')).trim()); kinds.push((await shown(a)).text.kind); }
  chk('the title and the pattern read in three languages', new Set(titles).size === 3 && /얼룩말/.test(titles[0]) && /斑马/.test(titles[1]) && kinds.join() === '줄무늬,条纹,stripes', `${titles.join(' | ')} | ${kinds}`);
};
const arrivals = async () => {
  const calm = await open({ reducedMotion: 'reduce' }), shot = () => calm.evaluate(() => JSON.stringify([__turing.state().t, document.getElementById('stage').toDataURL().length]));
  await calm.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const was = await shot(); await calm.waitForTimeout(500);
  chk('for a reader who asked for no motion some stripes stand on the zebra and nothing moves', await shot() === was && JSON.parse(was)[0] > 330 && await calm.evaluate(() => __turing.state().count >= 3), was);
  await calm.context().close();
  const sent = await open({}, '?iodine=0.08&size=60'), s = await shown(sent);
  chk('a link that carries dials opens on a gel made to them', near(s.width, 0.6 * 3.6, 1e-9) && s.dials.iodine === 0.08 && await sent.evaluate(() => __turing.live.q.iodine === 0.08), `${s.width} mm, ${s.dials.iodine} mM`);
  await sent.context().close();
  const finger = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await fresh(finger, 'plate', { iodine: 0.35 }, 5, 'all'); await advance(finger, 12);
  await finger.locator('#stage').scrollIntoViewIfNeeded();
  const box = await finger.locator('#stage').boundingBox(), sum = () => finger.evaluate(() => { const { live } = __turing, k = 66 * 240 + 120; return [live.u[k], live.u[k + 1], live.u[k + 2]].map((x) => x.toFixed(3)).join(); }), first = await sum();
  await finger.touchscreen.tap(box.x + box.width / 2, box.y + 10 + (box.width - 20) * 130 / 480);
  chk('a tap stirs the gel under a finger', await sum() !== first, `${first} and ${await sum()}`);
  await finger.context().close();
};
await wanted([hands, arrivals]);

chk('no page errors', errs.length === 0, errs.slice(0, 3).join(' ; '));
await finish(`Stripes from a reaction (${spent} s on the gel)`);
