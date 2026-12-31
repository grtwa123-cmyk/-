/*
 * Stripes and spots out of an even mixture, on the skin of a figure.
 *
 * The page knows a reaction between two substances and that they spread along a
 * net of triangles. All it says about patterns is read off that net, so everything
 * here runs the gel and holds what comes out against a closed form written from the
 * suite's own constants, in moles, centimetres and seconds as the papers have them:
 *
 *   a ripple     grows as the larger root of the two rate equations made straight
 *                about the even state. On a ball of radius R the ripple Pₗ keeps its
 *                shape while it does, and l(l + 1)/R² stands for k². The ball has the
 *                bent skin of the animals and, unlike them, a closed form.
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
 * a body twice as large to the same spacing, a tail too thin for two spots to rings.
 *
 * The only chance is in how unevenly the gel is mixed, and it comes from a seed
 * that the suite gives. What the numbers scatter by from seed to seed was measured
 * over 24 others first, and is given at the check. The bounds stand four of those
 * away or more, so another seed would do as well.
 */
import fs from 'node:fs';
import path from 'node:path';
import { browser, chk, url, finish, lang, resize, ROOT } from '../lib/harness.mjs';

const PAGE = url('experiments/turing.html');
const errs = [];
const open = async (opts = {}, query = '', before) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1100 }, ...opts });
  if (before) await ctx.addInitScript(before);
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
/** Pₗ about an axis on the ball, all of it so faint that it feels nothing but the two equations: [mM, starch, l, axis] → stripes to the mm, growth a minute. */
const ripples = (list) => {
  const { net, body: { mm } } = __turing.make('ball'), S = __turing.skin(net, mm), R = 0.48 * mm;
  return list.map(([mM, starch, l, axis]) => {
    const n = Math.hypot(...axis), P = Float64Array.from({ length: net.N }, (_, i) => {
      const [x, y, z] = [net.pos[3 * i], net.pos[3 * i + 1] - 0.48, net.pos[3 * i + 2]], c = (x * axis[0] + y * axis[1] + z * axis[2]) / n / Math.hypot(x, y, z);
      let p = 1, q = c; for (let k = 1; k < l; k++) [p, q] = [q, ((2 * k + 1) * c * q - k * p) / (k + 1)];
      return q;
    });
    // How fast the net alone would even it out, for each square mm⁻¹: what stands for k².
    S.spread(P); let up = 0, all = 0; for (const i of S.here) { up -= P[i] * S.sum[i]; all += S.area[i] * P[i] ** 2; }
    S.mix(mM, starch); S.even((i) => [1e-6 * P[i], 0]);
    const even = S.q.a / 5, size = () => { let z = 0; for (const i of S.here) z += S.area[i] * (S.u[i] - even) * P[i]; return z; };
    S.run(0.5 * starch); const from = size(), t = S.t; S.run(1.2 * starch);
    return { stripes: Math.sqrt(l * (l + 1)) / R / (2 * Math.PI), growth: Math.log(size() / from) / (S.t - t) * 60, evened: up / all / mm ** 2, k2: l * (l + 1) / R ** 2 };
  });
};
/** A pattern let into an even strip from one end: how fast it moves on between two moments, and the one half way. */
const fronts = (list) => list.map(([mM, starch, from, to]) => {
  const net = Figurine.sheet(480, 2, 0.015), s = __turing.skin(net, 1); s.mix(mM, starch); s.even((i) => [net.pos[3 * i] < 0.01 ? 0.4 : 0, 0]);
  const even = s.q.a / 5, at = []; let next = 60 * from;
  while (s.t < 60 * to) { s.step(); if (s.t >= next) { let x = 479; while (x >= 0 && Math.abs(s.u[x] / even - 1) < 0.05) x--; at.push([s.t / 60, (x + 0.5) * 0.015]); next += 30; } }
  const n = at.length, T = at.reduce((p, q) => p + q[0], 0) / n, X = at.reduce((p, q) => p + q[1], 0) / n;
  return { v: at.reduce((p, q) => p + (q[0] - T) * (q[1] - X), 0) / at.reduce((p, q) => p + (q[0] - T) ** 2, 0), T, far: at.at(-1)[1] };
});
/** Rings let in from the top of the ball, on a net this fine: where each of them comes to lie along a meridian, in mm, and what the page's ruler makes of them. */
const rings = ([mM, minutes, step]) => {
  const net = Figurine.cast(Animals.ball, step), S = __turing.skin(net, 1.5), R = 0.48; S.mix(mM, 50); S.even((i) => [0.5 * Math.exp(-((S.apart(i, 0, 2 * R, 0) / 0.09) ** 2)), 0]); S.run(60 * minutes);
  const m = S.mean(), row = [], at = []; for (let a = 0.02; a < Math.PI - 0.02; a += 0.004) { const { who, how } = Figurine.reach(net, [R * Math.sin(a) * Math.cos(0.3), R + R * Math.cos(a), R * Math.sin(a) * Math.sin(0.3)], 2.2 * step); row.push([a * R * 1.5, who.reduce((s, i, j) => s + how[j] * S.u[i], 0)]); }
  for (let k = 1; k < row.length; k++) if (row[k - 1][1] < m && row[k][1] >= m) at.push(row[k - 1][0] + (row[k][0] - row[k - 1][0]) * (m - row[k - 1][1]) / (row[k][1] - row[k - 1][1]));
  return { at, own: (at.at(-1) - at[0]) / (at.length - 1), page: __turing.spacing(S, __turing.pairs(S, 0.24)), N: net.N };
};
/** The nets: whether each is closed and of one piece and faces outwards, and how much skin it is lent. */
const nets = () => ['zebra', 'leopard', 'deer', 'ball'].map((who) => {
  const { net: { N, tri, sides, pos, normal, bare }, coat, body: { mm } } = __turing.make(who), up = Int32Array.from({ length: N }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  let skin = 0, inside = 0, out = 0; const met = new Uint8Array(sides.n);
  for (let t = 0; t < tri.length; t += 3) {
    const [i, j, k] = [tri[t], tri[t + 1], tri[t + 2]], P = [i, j, k].map((q) => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]]), u = P[1].map((x, q) => x - P[0][q]), v = P[2].map((x, q) => x - P[0][q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    inside += (P[0][0] * n[0] + P[0][1] * n[1] + P[0][2] * n[2]) / 6; if (![i, j, k].some((q) => bare[q] > 0)) skin += Math.hypot(...n) / 2;
    if (n[0] * normal[3 * i] + n[1] * normal[3 * i + 1] + n[2] * normal[3 * i + 2] < 0) out++;
    for (let q = 0; q < 3; q++) met[sides.edge[t + q]]++; up[root(i)] = root(j); up[root(j)] = root(k);
  }
  return { who, N, euler: N - sides.n + tri.length / 3, open: met.reduce((n, x) => n + (x !== 2 ? 1 : 0), 0), pieces: Array.from(up).filter((x, i) => x === i).length, wrong: out / (tri.length / 3), inside, lent: coat.size / mm ** 2 / skin - 1, mm2: coat.size };
});
/** What comes of a mixture on a flat piece 1.2 mm by 0.9: how much all of it goes up and down together, and how much it differs from place to place. */
const comes = (list) => {
  const net = Figurine.sheet(61, 46, 0.02);
  return list.map(([mM, starch, minutes]) => {
    const s = __turing.skin(net, 1); let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 1073741823.5 - 1;
    s.mix(mM, starch); s.even(() => [0.08 * rnd(), 0.08 * rnd()]); s.run(60 * minutes);
    let lo = Infinity, hi = 0, off = 0, n = 0; const even = s.q.a / 5;
    for (const end = s.t + 20 * Math.max(1, starch / 6); s.t < end; n++) { s.run(1); const m = s.mean(); lo = Math.min(lo, m); hi = Math.max(hi, m); let z = 0; for (const i of s.here) z += (s.u[i] - m) ** 2; off += Math.sqrt(z / s.here.length); }
    return { sways: (hi - lo) / even, differs: off / n / even };
  });
};
/** From one blink to the next, of a gel that is the same all over, on the page's own steps. */
const beats = (list) => list.map(([mM, starch]) => {
  const s = __turing.skin(Figurine.sheet(6, 2, 0.02), 1), up = []; s.mix(mM, starch); s.even(() => [0.02, 0]); const even = s.q.a / 5;
  while (up.length < 12) { const u = s.u[3], t = s.t; s.step(); if (u < even && s.u[3] >= even) up.push(t + (s.t - t) * (even - u) / (s.u[3] - u)); }
  return (up[11] - up[7]) / 4;
});
/** Patterns drawn by hand: on a rod, which can be unrolled flat, and on the ball. */
const drawn = () => {
  const { skin, pairs, spacing, patches, count } = __turing, out = { rod: [], ball: [] }, r = 0.36;
  // The round ends of the rod are left bare, as nothing on them is as far apart as along the side.
  const rod = Figurine.cast({ limbs: [{ at: [[-1.3, 0.4, 0, r], [1.3, 0.4, 0, r]] }], bare: (x) => Math.abs(x) - 1.29 }, 0.027), S = skin(rod, 1), like = pairs(S, 0.36);
  for (const [mm, round] of [[0.13, 0], [0.2, 0], [0.15, 4], [0.15, 8], [0.17, 12], [0.15, 15]]) {
    const q = round / (2 * Math.PI * r), p = Math.sqrt(1 / mm ** 2 - q * q);                              // stripes that close on themselves after so many of them
    // Drawn twice, a quarter of the way on, so that it does not matter where on a stripe the ruler is laid.
    const got = [0, Math.PI / 2].map((f) => { S.u.fill(1); for (const i of S.here) S.u[i] = 1 + 0.5 * Math.cos(2 * Math.PI * (p * rod.pos[3 * i] + q * r * Math.atan2(rod.pos[3 * i + 2], rod.pos[3 * i + 1] - 0.4)) + f); return spacing(S, like); });
    out.rod.push([mm, (got[0] + got[1]) / 2]);
  }
  const { net } = __turing.make('ball'), B = skin(net, 1.5), close = pairs(B, 0.24), at = (i) => [net.pos[3 * i] / 0.48, net.pos[3 * i + 1] / 0.48 - 1, net.pos[3 * i + 2] / 0.48], angle = (p, a) => Math.acos(Math.max(-1, Math.min(1, (p[0] * a[0] + p[1] * a[1] + p[2] * a[2]) / Math.hypot(...a) / Math.hypot(...p))));
  for (const [mm, a] of [[0.14, [0, 1, 0]], [0.14, [1, 2, 3]], [0.19, [1, -1, 0.5]], [0.125, [0, 0, 1]], [0.25, [1, 0.2, 0]]]) { for (const i of B.here) B.u[i] = 1 + 0.5 * Math.cos(2 * Math.PI * 0.72 * angle(at(i), a) / mm + 1); out.ball.push([mm, spacing(B, close)]); }
  // Sixty spots laid out evenly, dark and then light; eight dark bands with a cap at each end; one speck.
  const spots = Array.from({ length: 60 }, (_, k) => { const y = 1 - (2 * k + 1) / 60, w = 2.39996 * k, s = Math.sqrt(1 - y * y); return [s * Math.cos(w), y, s * Math.sin(w)]; }), dot = (i) => spots.some((a) => angle(at(i), a) < 0.115), say = () => [patches(B, 1.5) * B.size, count(B, 1.5), count(B, 1.5, false)];
  for (const i of B.here) B.u[i] = dot(i) ? 2 : 1; out.dark = say();
  for (const i of B.here) B.u[i] = dot(i) ? 1 : 2; out.light = say();
  for (const i of B.here) B.u[i] = Math.cos(16 * angle(at(i), [0, 1, 0])) > 0 ? 2 : 1; out.bands = say();
  B.u.fill(1); B.u[B.here[500]] = 2; out.speck = count(B, 1.5);
  return out;
};

// ── What stands on the page's own figure ────────────────────────────────
/** Of all that varies on a limb, the share that varies round it, along the cut that leaves least: nothing for rings, most of it for stripes that run along the limb or for spots. */
const round = (boxes) => boxes.map(([x0, x1, y0, y1, side]) => {
  const { live: S, figure: { net } } = __turing, list = [...S.here].map((i) => [net.pos[3 * i] + net.middle, net.pos[3 * i + 1], net.pos[3 * i + 2], S.u[i]]).filter(([x, y, z]) => x > x0 && x < x1 && y > y0 && y < y1 && (!side || z * side > 0));
  const off = (l) => { const m = l.reduce((a, b) => a + b, 0) / l.length; return l.reduce((a, b) => a + (b - m) ** 2, 0); }, all = off(list.map((q) => q[3])); let best = 1;
  for (let a = -1.2; a < 1.3; a += 0.2) for (let b = -1.2; b < 1.3; b += 0.2) { const cuts = new Map(); for (const [x, y, z, u] of list) { const k = Math.round((y + a * x + b * z) / 0.016); if (!cuts.has(k)) cuts.set(k, []); cuts.get(k).push(u); } best = Math.min(best, [...cuts.values()].reduce((s, l) => s + off(l), 0) / all); }
  return best;
});
/** The same along the leopard's tail, a sixth of it at a time from the root to the tip, with how far it is round it there in mm. */
const tail = () => {
  const { live: S, figure: { net, body } } = __turing, way = Figurine.thread(body.limbs.at(-1).at, 40), at = [0]; for (let k = 1; k < way.length; k++) at.push(at[k - 1] + Math.hypot(...[0, 1, 2].map((q) => way[k][q] - way[k - 1][q])));
  const six = Array.from({ length: 6 }, () => ({ r: 0, all: [], cuts: new Map() })), off = (l) => { const m = l.reduce((a, b) => a + b, 0) / l.length; return l.reduce((a, b) => a + (b - m) ** 2, 0); };
  for (const i of S.here) {
    const [x, y, z] = [net.pos[3 * i] + net.middle, net.pos[3 * i + 1], net.pos[3 * i + 2]]; if (x > -0.9) continue;
    let near = 9, k = 0; way.forEach((p, j) => { const d = Math.hypot(p[0] - x, p[1] - y, p[2] - z); if (d < near) { near = d; k = j; } }); if (at[k] < 0.25) continue;
    const q = six[Math.min(5, Math.floor((at[k] - 0.25) / (at.at(-1) - 0.25) * 6))], cut = Math.floor(at[k] / 0.012); if (!q.cuts.has(cut)) q.cuts.set(cut, []); q.cuts.get(cut).push(S.u[i]); q.all.push(S.u[i]); q.r += near;
  }
  return six.map((q) => ({ mm: 2 * Math.PI * q.r / q.all.length * body.mm, share: [...q.cuts.values()].filter((l) => l.length > 2).reduce((s, l) => s + off(l), 0) / off(q.all) }));
};

// ── The page, driven by its own buttons and a clock of the suite's ──────
const drag = (p, id, v) => p.$eval(`#${id}`, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(v));
const press = (p, sel) => p.$eval(sel, (e) => e.click());
/** Everything as at the start and standing still, with this figure, these dials and a gel mixed as this seed has it. */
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
const settle = async (p) => { await p.evaluate(() => { const end = __turing.state().t + 5400; do __turing.advance(60); while (!__turing.state().settled && __turing.state().t < end); }); return shown(p); };
const nums = (s) => (s.replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) || []).map(Number);
const like = (x, y) => { const m = (l) => l.reduce((p, q) => p + q, 0) / l.length, mx = m(x), my = m(y); let xy = 0, xx = 0, yy = 0; x.forEach((v, k) => { xy += (v - mx) * (y[k] - my); xx += (v - mx) ** 2; yy += (y[k] - my) ** 2; }); return xy / Math.sqrt(xx * yy); };

// All the groups below, or only those named on the command line.
const only = process.argv.slice(2), asked = (name) => !only.length || only.includes(name), wanted = (list) => Promise.all(list.filter((f) => asked(f.name)).map((f) => f()));
const t0 = Date.now();
const [a, b, c, d, e] = await Promise.all([['theory', 'hands'], ['animals'], ['starch'], ['growing'], ['readings']].map((names) => (names.some(asked) ? open() : null)));

const theory = async () => {
  {
    const got = await a.evaluate(nets), ball = got[3];
    chk('every figure wears one closed net: V − E + F = 2, two triangles to a side, all of it facing outwards', got.every((q) => q.euler === 2 && q.open === 0 && q.pieces === 1 && q.wrong < 0.002), got.map((q) => `${q.who} ${q.N}: ${q.euler}, ${q.open}, ${q.pieces}, ${(100 * q.wrong).toFixed(2)}%`).join('; '));
    // The ball is 0.96 across. A net of flat pieces falls a little short of it.
    chk('the ball is as large as a ball, outside to 0.2% and inside to 0.3%, and no figure is lent as much as 1% more skin than it has', near(ball.mm2, 4 * Math.PI * 0.72 ** 2, 0.002) && near(ball.inside, 4 / 3 * Math.PI * 0.48 ** 3, 0.003) && got.every((q) => q.lent >= -1e-9 && q.lent < 0.01), `${ball.mm2.toFixed(3)} mm²; ${got.map((q) => `${(100 * q.lent).toFixed(2)}%`).join(', ')}`);
  }
  {
    // 3% slow at the wide end and 1.5% quick at the fine one, by way of how unevenly the corners lie.
    const list = [[0.35, 50, 24, [1, 2, 3]], [0.35, 50, 28, [1, 0, 1]], [0.35, 50, 32, [2, -1, 1]], [0.35, 50, 36, [0, 1, 0]], [0.08, 50, 18, [1, 1, 1]], [0.08, 50, 22, [1, 0, 0]], [0.08, 50, 26, [3, 1, -1]], [0.08, 50, 30, [1, 2, 3]], [0.55, 50, 34, [-1, 3, 2]], [0.55, 50, 38, [1, 0, 1]], [0.35, 20, 32, [1, -2, 1]]];
    const got = await a.evaluate(ripples, list), want = list.map(([i, s], k) => grows(i, s, got[k].stripes));
    chk('a faint ripple on the ball grows as fast as the two equations say, in four mixtures, at ten widths and every which way, to 4%', want.every((w, k) => near(got[k].growth, w, 0.04)), got.map((q, k) => `${list[k][0]}×${list[k][1]} ${q.stripes.toFixed(1)}/mm ${pct(q.growth, want[k])}`).join(', '));
    // Most short of it where the ripple is finest, with five corners to one of its stripes: by 1.1%. Without what is put back it would be 6%.
    chk('and is evened out by the net at l(l + 1)/R², to 1.5%', got.every((q) => near(q.evened, q.k2, 0.015)), got.map((q) => pct(q.evened, q.k2)).join(', '));
    const fades = [[0.05, 50, 18, [1, 2, 3]], [0.72, 50, 34, [1, 2, 3]], [0.35, 50, 18, [1, 0, 1]]], gone = await a.evaluate(ripples, fades);
    chk('it fades with too little iodine or too much, and where its stripes are too wide', gone.every((q, k) => q.growth < 0 && grows(fades[k][0], 50, q.stripes) < 0 && Math.abs(q.growth - grows(fades[k][0], 50, q.stripes)) < 0.04), gone.map((q, k) => `${q.growth.toFixed(3)} for ${grows(fades[k][0], 50, q.stripes).toFixed(3)}`).join(', '));
  }
  {
    const want = [[0.35, 50, 30, 55], [0.55, 50, 50, 90]], got = await a.evaluate(fronts, want), say = want.map(([i, s], k) => { const f = front(i, s); return f.v - 3 / (2 * f.kappa * got[k].T); });
    // 0.6% and 0.8% short.
    chk('stripes let in from one end come on at the speed theory has for a front, still a little short of it as it says, to 2%', got.every((q, k) => near(q.v, say[k], 0.02) && q.far < 7), got.map((q, k) => `${q.v.toFixed(4)} for ${say[k].toFixed(4)} mm a minute`).join(', '));
  }
  {
    const [x, y] = [await a.evaluate(rings, [0.35, 25, 0.018]), await a.evaluate(rings, [0.35, 25, 0.0135])], off = x.at.map((q, k) => q - y.at[k]);
    chk('let in from the top of the ball they lie round it in fourteen rings, and on a net twice as fine in the same places, to an eighth of a stripe', x.at.length === 14 && y.at.length === 14 && y.N > 1.7 * x.N && Math.max(...off.map(Math.abs)) < 0.019, `${x.N} and ${y.N} corners, ${off.map((q) => (1000 * q).toFixed(0)).join(' ')} µm`);
    chk('the page\'s ruler has them as far apart as they are along a meridian, to 1.5%, which is 6% more than what grows fastest', [x, y].every((q) => near(q.page, q.own, 0.015) && near(q.own, 1.063 * best(0.35).spacing, 0.015)), [x, y].map((q) => `${q.page.toFixed(4)} and ${q.own.toFixed(4)}`).join(', '));
  }
  {
    const got = await a.evaluate((l) => l.map(([i, s]) => __turing.growths(i, s)), [[0.35, 50], [0.08, 50], [0.35, 1]]);
    const off = got.slice(0, 2).map((l, k) => { const i = [0.35, 0.08][k], top = best(i).growth; return l.filter((q) => grows(i, 50, q.stripes) > 0.4 * top).map((q) => q.growth / grows(i, 50, q.stripes) - 1); });
    chk('the dots on the page are such ripples, measured: on the line to 1%, and never quite on it', off.every((l) => l.length > 2 && l.every((x) => Math.abs(x) < 0.01 && Math.abs(x) > 1e-6)), off.map((l) => l.map((x) => `${(100 * x).toFixed(2)}%`).join(' ')).join(' | '));
    const fine = got[0].filter((q) => q.stripes > 10.5);
    chk('and those of them that are too fine fade, as fast as the line has it, to 5%', fine.length > 2 && fine.every((q) => q.growth < 0 && near(q.growth, grows(0.35, 50, q.stripes), 0.05)), fine.map((q) => `${q.growth.toFixed(3)} for ${grows(0.35, 50, q.stripes).toFixed(3)}`).join(', '));
    // One of them is the whole gel at once. Without starch it outruns every stripe.
    chk('and the one with no stripes at all, which runs away where there is no starch and nowhere else', got[0][0].stripes === 0 && got[0][0].growth < 0 && near(got[2][0].growth, grows(0.35, 1, 0), 0.01) && got[2].every((q) => q.growth <= got[2][0].growth), `${got[0][0].growth.toFixed(2)} with it, ${got[2][0].growth.toFixed(0)} without, for ${grows(0.35, 1, 0).toFixed(0)}`);
    const said = await a.evaluate((l) => l.map(([i, s]) => ({ ...__turing.book.fastest(i, s), mean: 1000 * __turing.book.mean(i) })), [[0.08, 50], [0.35, 50], [0.55, 50], [0.35, 1]]);
    chk('the line, the spacing and the average the page prints as theory are the suite\'s own', [0.08, 0.35, 0.55].every((i, k) => near(1 / said[k].stripes, best(i).spacing, 0.004) && near(said[k].mean, average(i), 1e-9)) && said[3].stripes === 0, JSON.stringify(said));
  }
};

const animals = async () => {
  const made = {}, spread = {}, tips = [];
  // Over 24 seeds the zebra's stripes are 4.4 ± 0.2% farther apart than what grows fastest, the leopard's spots 0.2 ± 0.7% nearer and the deer's 1.8 ± 0.5%.
  for (const [kind, i, to] of [['zebra', 0.35, 0.06], ['leopard', 0.08, 0.05], ['deer', 0.55, 0.05]]) {
    made[kind] = []; spread[kind] = [];
    for (const seed of kind === 'zebra' ? [11] : [11, 12]) {
      await fresh(b, kind, {}, seed); made[kind].push(await settle(b));
      if (kind === 'zebra') spread[kind].push(await b.evaluate(round, [[-0.8, -0.58, 0.1, 0.72], [-0.7, -0.2, 0.1, 0.34, 1], [-0.7, -0.2, 0.1, 0.34, -1]]));
      if (kind === 'leopard') { await b.evaluate(() => __turing.advance(240)); tips.push(await b.evaluate(tail)); }
    }
    const s = made[kind], want = best(i);
    chk(`the ${kind}'s pattern comes to rest, about as far apart as what grows fastest, to ${Math.round(100 * to)}%`, s.every((q) => q.settled && near(q.spacing, want.spacing, to)), s.map((q) => `${q.spacing.toFixed(3)} for ${want.spacing.toFixed(3)} mm after ${(q.t / 60).toFixed(0)} min`).join(', '));
    chk('with as much iodide on average as before there was one, a/5k₂', s.every((q) => near(q.mean * 100, average(i), 1e-4) && q.contrast > 0.25), s.map((q) => `${(q.mean * 100).toFixed(2)} for ${average(i).toFixed(2)} nM`).join(', '));
  }
  const kinds = Object.fromEntries(Object.entries(made).map(([k, l]) => [k, l.map((q) => q.text.kind).join()]));
  chk('stripes on the zebra, dark spots on the leopard and light ones on the deer', kinds.zebra === 'stripes' && kinds.leopard === 'dark spots,dark spots' && kinds.deer === 'light spots,light spots', JSON.stringify(kinds));
  const patches = Object.fromEntries(Object.entries(made).map(([k, l]) => [k, l.map((q) => q.patches)]));
  // −0.05 ± 0.02, 0.75 ± 0.02 and −0.78 ± 0.02.
  chk('by a count of patches less holes that sets the three far apart', patches.leopard.every((x) => x > 0.65) && patches.zebra.every((x) => Math.abs(x) < 0.13) && patches.deer.every((x) => x < -0.68), JSON.stringify(patches));
  // 24.3 ± 1.9, 118 ± 4 and 235 ± 6.
  const many = (l, from, to) => l.every((q) => q.count >= from && q.count <= to);
  chk('about 24 stripes on the zebra, 118 spots on the leopard and 235 on the deer', many(made.zebra, 16, 33) && many(made.leopard, 102, 134) && many(made.deer, 210, 260), Object.values(made).map((l) => l.map((q) => q.count)).join(' | '));
  chk('begun at the root of the tail, the zebra has rings round its tail and its hind legs', spread.zebra.every((l) => l[0] < 0.25 && l[1] < 0.45 && l[2] < 0.45), spread.zebra.map((l) => l.map((x) => x.toFixed(2)).join(' ')).join(', '));
  // At the tip 5% of what varies does so round it, and in two leopards of fifty as much as a quarter. On the thick half it is 72 ± 12%.
  chk('and the leopard\'s spots turn to rings where it is less far round its tail than from one spot to the next', tips.every((q) => q[5].mm < 0.8 * best(0.08).spacing && q[5].share < 0.4 && q[0].mm > 1.5 * best(0.08).spacing) && tips.reduce((s, q) => s + q[0].share + q[1].share + q[2].share, 0) / 6 > 0.45, tips.map((q) => q.map((s) => `${s.mm.toFixed(2)} mm ${s.share.toFixed(2)}`).join(' ')).join(' | '));
  {
    const u = () => b.evaluate(() => Array.from(__turing.live.u));
    await fresh(b, 'ball', { iodine: 0.08 }, 5, 'all'); const s = await advance(b, 10), first = await u();
    await fresh(b, 'ball', { iodine: 0.08 }, 6, 'all'); await advance(b, 10); const other = await u();
    await fresh(b, 'ball', { iodine: 0.08 }, 5, 'all'); await advance(b, 10); const again = await u();
    chk('two gels mixed alike come out alike, and two that are not have nothing in common', like(first, again) > 1 - 1e-12 && Math.abs(like(first, other)) < 0.2, `${like(first, again)} and ${like(first, other).toFixed(3)}`);
    chk('a ball takes spots as an animal does, and the page calls them that', s.shape === 'ball' && s.text.kind === 'dark spots' && near(s.spacing, best(0.08).spacing, 0.06), `${s.text.kind} ${s.text.spacing}`);
  }
};

const starch = async () => {
  {
    const list = [[0.35, 1], [0.08, 2], [0.55, 5]], got = await c.evaluate(beats, list), want = list.map(([i, s]) => drop(i, s));
    chk('with little starch or none a gel that is the same all over blinks as one well-stirred drop does, to 1%', got.every((q, k) => near(q, want[k], 0.01)), got.map((q, k) => `${q.toFixed(2)} for ${want[k].toFixed(2)} s`).join(', '));
  }
  {
    // Waves run through a gel that was not, and it blinks a little faster: by up to a twelfth on the zebra.
    const out = [];
    for (const [kind, i, s] of [['zebra', 0.35, 3], ['deer', 0.55, 5]]) {
      await fresh(c, kind, { starch: s }, 7); const T = drop(i, s), q = await advance(c, 7 * T / 60);
      // The suite's own count of it, at forty places, while the gel goes on for three blinks more.
      const own = await c.evaluate((secs) => { const { live: S } = __turing, at = Array.from({ length: 40 }, (_, n) => S.here[Math.floor((n + 0.5) * S.here.length / 40)]), even = S.q.a / 5, was = at.map((k) => S.u[k]), last = at.map(() => NaN), gaps = []; for (const end = S.t + secs; S.t < end;) { S.step(); at.forEach((k, n) => { if (was[n] < even && S.u[k] >= even) { if (last[n] > 0) gaps.push(S.t - last[n]); last[n] = S.t; } was[n] = S.u[k]; }); } gaps.sort((p, r) => p - r); return gaps[gaps.length >> 1]; }, 3.5 * T);
      out.push({ kind: q.text.kind, beat: q.beat, T, own, mean: q.mean * 100, want: average(i), text: q.text });
    }
    chk('on the figures there is no pattern then, and the whole gel blinks', out.every((q) => q.kind === 'blinking all over' && /^— \/ /.test(q.text.spacing) && q.text.count === '—'), out.map((q) => `${q.kind} ${q.text.spacing}`).join(', '));
    chk('as often as the page says, which is as often as the drop or somewhat oftener', out.every((q) => near(q.beat, q.own, 0.06) && q.beat < 1.01 * q.T && q.beat > 0.86 * q.T && Math.abs(q.beat / q.T - 1) > 1e-4 && Math.abs(nums(q.text.beat)[0] - q.beat) < 0.051), out.map((q) => `${q.beat.toFixed(2)}, counted ${q.own.toFixed(2)}, for ${q.T.toFixed(2)} s`).join(', '));
    chk('and over one blink there is as much iodide on average as in a pattern at rest, to 4%', out.every((q) => near(q.mean, q.want, 0.04) && nums(q.text.mean)[1] === Math.round(q.want)), out.map((q) => q.text.mean).join(', '));
  }
  {
    // Whichever of the two grows faster wins, unless they are neck and neck.
    const list = [[0.35, 6], [0.35, 16], [0.08, 10], [0.08, 24], [0.55, 7], [0.55, 16]].map(([i, s]) => ({ i, s, whole: grows(i, s, 0), one: best(i, s).growth })), got = await c.evaluate(comes, list.map((q) => [q.i, q.s, 9 / Math.max(q.whole, q.one) + 2]));
    chk('blinking or a pattern: what comes is what grows faster', list.every((q, k) => (q.whole > q.one) === (got[k].sways > 0.5) && (got[k].sways > 0.5 || (got[k].sways < 0.02 && got[k].differs > 0.2))) && got.filter((q) => q.sways > 0.5).length === 3, list.map((q, k) => `${q.i}×${q.s}: sways ${got[k].sways.toFixed(3)}, ${q.whole.toFixed(1)} against ${q.one.toFixed(1)}`).join('; '));
  }
  {
    // Starch stands in one place in the equations, beside the change in iodide, and at rest there is none.
    const got = await c.evaluate(() => {
      const net = Figurine.sheet(60, 2, 0.015), s = __turing.skin(net, 1), go = (starch, min) => { s.mix(0.35, starch); s.run(60 * min); return Array.from(s.u.slice(0, 60)); };
      s.mix(0.35, 50); s.even((i) => { const x = net.pos[3 * i]; return [0.05 * Math.cos(40 * x + 9 * x * x), 0]; });
      const sizes = [12, 200].map((min) => go(50, min)), less = go(25, 60), even = s.q.a / 5, off = (p, q) => Math.max(...p.map((x, i) => Math.abs(x - q[i]))) / even;
      return { early: off(sizes[0], sizes[1]), after: off(sizes[1], less), high: Math.max(...less) / even };
    });
    chk('starch has no say in what a pattern at rest looks like, only in how it is come by', got.after < 1e-3 && got.early > 0.05 && got.high > 1.4, `${got.after.toExponential(1)} after halving it, ${got.early.toFixed(2)} on the way there`);
  }
  {
    await fresh(c, 'ball', { iodine: 0.35 }, 2, 'all'); await settle(c); await drag(c, 'starch', 3); const mid = await advance(c, 0.2), gone = await advance(c, 1.2);
    chk('starch taken from under a pattern: it goes, and the gel begins to blink', gone.kind === 'blink' && mid.kind !== 'blink' && mid.beat !== mid.beat, `${mid.text.kind}, then ${gone.text.kind}`);
    await drag(c, 'starch', 50); await advance(c, 1); const turning = (await shown(c)).text.kind, back = await settle(c);
    chk('and put back, the pattern comes back', turning === 'changing' && back.settled && back.kind === 'stripes' && near(back.spacing, best(0.35).spacing, 0.06), `${turning}, then ${back.text.kind} ${back.text.spacing}`);
  }
};

const growing = async () => {
  {
    await fresh(d, 'zebra', { size: 50 }, 3); const young = await settle(d);
    await drag(d, 'size', 100); const from = young.t, part = await advance(d, 7.5), full = await advance(d, 7.6);
    chk('told to grow, the body does so at its own pace: twice the size in a quarter of an hour', near(young.long, 2.631 / 2, 2e-3) && near(part.long, young.long * Math.SQRT2, 0.005) && near(full.long, 2 * young.long, 1e-12) && part.t - from < 451, [young, part, full].map((q) => q.long.toFixed(3)).join(', '));
    const grown = await settle(d);
    chk('and its stripes are as far apart afterwards as before, not twice as far, to 3%', young.settled && grown.settled && near(grown.spacing, young.spacing, 0.03) && full.spacing > 1.08 * young.spacing, `${young.spacing.toFixed(4)}, just grown ${full.spacing.toFixed(4)}, at rest ${grown.spacing.toFixed(4)} mm`);
    chk('with more of them', young.count >= 10 && grown.count > 1.15 * young.count, `${young.count} and ${grown.count}`);
  }
  {
    // The dial under a finished pattern.
    await fresh(d, 'zebra', {}, 3, 'all'); await settle(d); await drag(d, 'iodine', 0.08);
    const soon = await advance(d, 0.5); await settle(d); const spotted = await advance(d, 15);
    // Over twelve seeds 1.6 ± 0.2% nearer, with 0.84 ± 0.01 on the count of patches.
    chk('less iodine turns a zebra\'s stripes into a leopard\'s spots', spotted.kind === 'dark' && spotted.patches > 0.75 && spotted.shape === 'zebra' && near(spotted.spacing, best(0.08).spacing, 0.05), `${spotted.text.kind} ${spotted.text.spacing}`);
    // Half a minute after the dial has moved there is half of what there will be. A page that printed its formula would not know.
    chk('and the average is the gel\'s and not the formula\'s: it takes a while to get there', near(soon.mean * 100, 0.52 * average(0.08), 0.1) && near(spotted.mean * 100, average(0.08), 2e-4) && nums(soon.text.mean)[0] === Math.round(soon.mean * 100), `${soon.text.mean}, then ${spotted.text.mean}`);
    await drag(d, 'iodine', 0.55); const light = await settle(d);
    // 0.2 ± 0.8%, and −0.72 ± 0.02.
    chk('and more of it turns them into light ones', light.kind === 'light' && near(light.spacing, best(0.55).spacing, 0.05), `${light.text.kind} ${light.text.spacing}`);
    await drag(d, 'iodine', 0.8); const none = await advance(d, 32);
    chk('until there is too much, and the gel is even again', none.kind === 'even' && none.text.kind === 'none' && none.contrast < 0.003 && /^— \/ —$/.test(none.text.spacing), `${none.text.kind} ${none.contrast.toExponential(1)} ${none.text.spacing}`);
  }
  {
    // On the flank that is turned to the reader, and from behind it is the other one.
    const at = () => d.evaluate(() => { const { live: S, figure: { net, body: { piece: [x, y] } } } = __turing, X = x - net.middle, z = net.side(X, y), even = S.q.a / 5, rough = (s) => { let off = 0, n = 0; for (const i of S.here) if (S.apart(i, X, y, s * z) < 0.25) { off += (S.u[i] / even - 1) ** 2; n++; } return Math.sqrt(off / n); }; let U = 0, V = 0; for (const i of S.here) { U += S.area[i] * S.u[i]; V += S.area[i] * S.v[i]; } return { U, V, near: rough(1), far: rough(-1) }; });
    await fresh(d, 'leopard', {}, 3); await settle(d); const was = await at(); await press(d, '#stir-btn'); const mixed = await at(), s = await shown(d); await drag(d, 'turn', 180); await press(d, '#stir-btn'); const both = await at();
    chk('stirring takes the pattern off the side that is seen and neither adds nor loses a thing', was.near > 0.25 && was.far > 0.25 && mixed.near < 0.08 && mixed.far === was.far && both.far < 0.08 && near(both.U, was.U, 1e-10) && near(both.V, was.V, 1e-10) && !s.settled, `${was.near.toFixed(2)} and ${was.far.toFixed(2)}, then ${mixed.near.toFixed(3)} and ${mixed.far.toFixed(2)}, from behind ${both.far.toFixed(3)}; ${(both.U / was.U - 1).toExponential(1)}`);
    await advance(d, 12); const healed = await at(), after = await settle(d);
    chk('and it grows back in from round about, as it was', healed.near > 0.75 * was.near && healed.far > 0.75 * was.far && after.kind === 'dark' && near(after.spacing, best(0.08).spacing, 0.05), `${healed.near.toFixed(2)} and ${healed.far.toFixed(2)}, ${after.spacing.toFixed(3)} mm`);
  }
};

const readings = async () => {
  {
    const got = await e.evaluate(drawn), say = (l) => l.map(([w, g]) => pct(g, w)).join(', ');
    // 1.0% on the rod at most, and 0.5% on the ball.
    chk('stripes drawn by hand are found as far apart as they are: round a rod, along it and at any slant between, to 1.6%', got.rod.every(([w, g]) => near(g, w, 0.016)), say(got.rod));
    chk('and round a ball, whichever way it is turned, to 1%', got.ball.every(([w, g]) => near(g, w, 0.01)), say(got.ball));
    chk('sixty spots drawn by hand are sixty patches, and as holes sixty less two, which is what a closed skin has of its own', near(got.dark[0], 60, 1e-9) && near(got.light[0], -58, 1e-9), `${got.dark[0]} and ${got.light[0]}`);
    chk('bands round a body are none, but for the two that close it at its ends', near(got.bands[0], 2, 1e-9), `${got.bands[0]}`);
    chk('and all of them are counted as they were drawn, dark or light, but not a speck', got.dark.slice(1).join() === '60,1' && got.light.slice(1).join() === '1,60' && got.bands.slice(1).join() === '9,8' && got.speck === 0, [got.dark, got.light, got.bands].map((l) => l.slice(1).join(' and ')).join('; '));
  }
  {
    // What is on the page, against what is on the gel.
    const seen = [];
    for (const seed of [21, 22, 23]) {
      await fresh(e, 'leopard', {}, seed); const s = await settle(e);
      const own = await e.evaluate(() => { const { live: S, spacing, figure } = __turing; let lo = 9e9, hi = 0, sum = 0, all = 0; for (const i of S.here) { lo = Math.min(lo, S.u[i]); hi = Math.max(hi, S.u[i]); sum += S.area[i] * S.u[i]; all += S.area[i]; } return { spacing: spacing(S, figure.like), lo: 100 * lo, hi: 100 * hi, mean: 100 * sum / all }; });
      seen.push({ text: s.text, own, count: s.count, spacing: s.spacing, hi: s.hi });
    }
    chk('the figures under the gel are the gel\'s, with the theory beside them', seen.every(({ text, own, count }) => { const [m, t] = nums(text.spacing), [lo, hi] = nums(text.range); return Math.abs(m - own.spacing) < 6e-4 && Math.abs(t - best(0.08).spacing) < 1.1e-3 && Math.abs(lo - own.lo) < 0.6 && Math.abs(hi - own.hi) < 0.6 && Math.abs(nums(text.mean)[0] - own.mean) < 0.6 && nums(text.count)[0] === count; }), JSON.stringify(seen[0]));
    chk('and no two gels give the same, as a formula would', new Set(seen.map((q) => q.spacing.toFixed(6))).size === 3 && new Set(seen.map((q) => q.hi.toFixed(4))).size === 3, seen.map((q) => q.text.spacing).join(', '));
  }
  {
    // Read off the screen: the colour of the coat where a corner of it is seen to be, and the height of the curve over each piece of the line.
    const look = () => e.evaluate(() => {
      const { live: S, view, figure: { net, line, long }, along } = __turing, L = view(), z = devicePixelRatio, c = document.getElementById('stage'), all = c.getContext('2d').getImageData(0, 0, c.width, c.height), px = (x, y) => { const o = 4 * (Math.round(z * y) * c.width + Math.round(z * x)); return [all.data[o], all.data[o + 1], all.data[o + 2]]; }, even = S.q.a / 5, coat = [], curve = [], held = [];
      for (const i of S.here) {
        const [x, y, q] = [0, 1, 2].map((k) => net.pos[3 * i + k]), X = x + net.middle; if (X < -0.3 || X > 0.25 || y < 0.62 || y > 0.86 || q < 0) continue;
        const [a, b] = L.eye.at(x, y, q), [r, g, h] = px(L.x0 + a, L.top + b); if (r - h < 90) coat.push([S.u[i] / even, r + g + h]);                                                       // and not the line itself
      }
      along(S.u).forEach((u, k) => {
        const x = Math.round(L.across.x + line[k].at / long * L.across.w); let sum = 0, n = 0;
        for (let y = Math.floor(L.across.y); y < L.across.y + L.across.h; y += 1 / z) { const [r, g, h] = px(x, y); if (Math.abs(r - 187) < 25 && Math.abs(g - 167) < 25 && Math.abs(h - 233) < 25) { sum += y; n++; } }
        curve.push([u / even, n ? 2.4 * (1 - (sum / n - L.across.y) / L.across.h) : NaN]);
        let far = 9, at = 0; const [p, q, w] = line[k].p; for (const i of S.here) { const s = Math.hypot(net.pos[3 * i] - p, net.pos[3 * i + 1] - q, net.pos[3 * i + 2] - w); if (s < far) { far = s; at = i; } } held.push([u, S.u[at], far]);
      });
      return { coat, curve, held };
    }), col = (l, k) => l.map((q) => q[k]);
    await fresh(e, 'zebra', {}, 3); await settle(e); const still = await look(), far = still.curve.filter((r) => !(Math.abs(r[1] - r[0]) < 0.15)).length;
    chk('on the screen the coat is the darker the more iodide there is', still.coat.length > 400 && like(col(still.coat, 0), col(still.coat, 1)) < -0.85, `${like(col(still.coat, 0), col(still.coat, 1)).toFixed(3)} over ${still.coat.length} corners`);
    chk('and the curve under the figure is as high as there is iodide on the coat along the line', still.curve.length > 90 && far < 0.1 * still.curve.length && like(col(still.held, 0), col(still.held, 1)) > 0.92 && Math.max(...col(still.held, 2)) < 0.016, `${far} of ${still.curve.length} places off, ${like(col(still.held, 0), col(still.held, 1)).toFixed(3)}, ${Math.max(...col(still.held, 2)).toFixed(4)} from the coat`);
    await fresh(e, 'deer', { iodine: 0.35, starch: 3 }, 3); await e.evaluate(() => __turing.live.even(() => [0.02, 0])); await advance(e, 0.5); const turns = [];
    for (let k = 0; k < 8; k++) { await advance(e, 0.026); const l = await look(), m = (q) => q.reduce((p, r) => p + r, 0) / q.length; turns.push([m(col(l.coat, 0)), m(col(l.coat, 1)), m(col(l.curve, 0)), m(col(l.curve, 1).filter((x) => x === x))]); }
    chk('and when the whole of it turns dark the whole of the curve goes up', Math.max(...col(turns, 0)) > 1.4 && Math.min(...col(turns, 0)) < 0.6 && like(col(turns, 0), col(turns, 1)) < -0.8 && like(col(turns, 2), col(turns, 3)) > 0.95, turns.map((r) => `${r[0].toFixed(2)}→${r[1].toFixed(0)}`).join(' '));
  }
  {
    await fresh(e, 'deer', { iodine: 0.35 }, 3); const none = (await shown(e)).marks.length; await settle(e); await advance(e, 1);
    const one = (await shown(e)).marks; await drag(e, 'iodine', 0.08); await settle(e); await advance(e, 1); const two = (await shown(e)).marks;
    await drag(e, 'starch', 5); await advance(e, 4); const three = (await shown(e)).marks;
    const say = (l) => l.map((q) => `${q.iodine}×${q.starch} ${q.kind}`).join();
    chk('what each mixture made goes on the map once it has made it', none === 0 && say(one) === '0.35×50 stripes' && say(two) === '0.35×50 stripes,0.08×50 dark' && say(three) === '0.35×50 stripes,0.08×50 dark,0.08×5 blink', say(three));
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
      for (const q of [[0.04, 1], [0.8, 60]]) { await drag(e, 'iodine', q[0]); await drag(e, 'starch', q[1]); seen.push(...await map()); want.push([0.35, 50], [0.08, 50], [0.08, 5], q); }
    }
    chk('and there it stands where the numbers along the map say, inside the axes to both ends of the dials, on a phone too', seen.length === 16 && seen.every((q, k) => Math.abs(q.i - want[k][0]) < 1e-6 && Math.abs(q.s - want[k][1]) < 1e-6 && q.within), seen.map((q) => `${q.i.toFixed(2)}×${q.s.toFixed(0)}${q.within ? '' : ' outside'}`).join(', '));
  }
};

await wanted([theory, animals, starch, growing, readings]);
const spent = ((Date.now() - t0) / 1000).toFixed(0);
{
  const src = fs.readFileSync(path.join(ROOT, 'experiments/turing.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*$/gm, '');
  const part = (from, to) => src.slice(src.indexOf(from), src.indexOf(to)), gel = part('function skin(', 'const book ='), read = part('function pairs(', 'const strip ='), looks = part('function feel(', 'function forward(');
  chk('neither the gel nor what is read off it asks the book, nor which animal it is on', [gel, read, looks].every((s) => s.length > 900 && !/\bbook\b/.test(s)) && !/\b(random|shape|zebra|leopard|deer|MIX)\b/.test(gel + read), [gel, read, looks].map((s) => s.length).join(', '));
}

// ── The page in a reader's hands ────────────────────────────────────────
const hands = async () => {
  // With the dial at its slowest, so that hurrying shows on a slow machine too.
  await advance(a, 3); await press(a, '#reset-btn'); await drag(a, 'speed', 0.25);
  const begun = await a.evaluate(() => new Promise((ok) => { const t = performance.now(); const go = () => { const s = (performance.now() - t) / 1000; if (s > 1.2) ok(__turing.state().t / s); else requestAnimationFrame(go); }; requestAnimationFrame(go); }));
  const lit = () => a.$$eval('.molecule-list .active', (l) => l.map((n) => n.dataset.key).join());
  let s = await shown(a);
  chk('Reset has a zebra under way from the tail, running, and hurrying to begin with', (await a.textContent('#pause-btn')).trim() === 'Pause' && s.shape === 'zebra' && await lit() === 'zebra,end' && begun > 30, `${await lit()}, ${begun.toFixed(0)} s a second for 15`);
  await press(a, '#shape-list [data-key=leopard]');
  chk('another animal has its own iodine, and a fresh gel that starts everywhere', await a.inputValue('#iodine') === '0.08' && await lit() === 'leopard,all' && await a.evaluate(() => __turing.state().t < 30));
  await drag(a, 'iodine', 0.3); await press(a, '#shape-list [data-key=ball]');
  chk('and the ball takes the mixture as it is', Number(await a.inputValue('#iodine')) === 0.3 && await lit() === 'ball,all', `${await a.inputValue('#iodine')} ${await lit()}`);
  await press(a, '#shape-list [data-key=deer]'); await settle(a); const kept = (await advance(a, 1)).marks.length;
  await press(a, '#reset-btn'); s = await shown(a);
  chk('Reset puts back the animal, the iodine and an empty map', kept > 0 && await lit() === 'zebra,end' && await a.inputValue('#iodine') === '0.35' && s.marks.length === 0 && s.shape === 'zebra', `${kept} and ${s.marks.length} on the map`);

  // The deer is the smallest of them, and light work for a slow machine. What a machine cannot keep up with the page lets go, and says how much that was.
  await press(a, '#shape-list [data-key=deer]'); await a.waitForTimeout(300);
  const paced = () => a.evaluate(() => new Promise((ok) => { const t = performance.now(), from = __turing.state(); const go = () => { const s = (performance.now() - t) / 1000, now = __turing.state(); if (s > 2) ok({ went: (now.t - from.t) / s, missed: (now.missed - from.missed) / s }); else requestAnimationFrame(go); }; requestAnimationFrame(go); })), pace = [];
  // At the slowest a frame asks for less than one step.
  for (const v of [0.25, 2]) { await drag(a, 'speed', v); await a.waitForTimeout(200); pace.push([await paced(), 60 * v]); }
  chk('it shows as much of the gel\'s time each second as the dial says, less what it says it has let go, to 8%, however slow', pace.every(([got, want]) => near(got.went + got.missed, want, 0.08) && got.went > 5 && got.went < 1.08 * want), pace.map(([got, want]) => `${got.went.toFixed(1)} s and ${got.missed.toFixed(1)} for ${want}`).join(', '));
  await drag(a, 'starch', 5); await a.waitForTimeout(600);
  const swing = await a.evaluate(() => new Promise((ok) => {
    const t = performance.now(), from = __turing.state().t; let was = __turing.shades(), sum = 0;
    const go = () => { const now = __turing.shades(), s = (performance.now() - t) / 1000; sum += now.reduce((p, x, i) => p + Math.abs(x - was[i]), 0) / now.length; was = now; if (s > 4) ok({ rate: sum / s, slow: __turing.state().slow, went: (__turing.state().t - from) / s }); else requestAnimationFrame(go); };
    requestAnimationFrame(go);
  }));
  // Pale to dark is 1 and back again 2, so that this is less than one blink in two seconds.
  chk('a gel that blinks is slowed down until nothing flashes, and says so', swing.rate < 1 && swing.rate > 0.1 && swing.slow > 0 && swing.went < 15, `${swing.rate.toFixed(2)} of the way from pale to dark each second, ${swing.went.toFixed(1)} s of the gel's`);
  await drag(a, 'speed', 0.25); await drag(a, 'starch', 50); await a.waitForTimeout(200); const on = await paced();
  chk('and what it was slowed down by it does not make up for afterwards', on.went < 17 && on.went > 5, `${on.went.toFixed(0)} s a second, for 15`);

  await press(a, '#pause-btn');
  const held = () => a.evaluate(() => JSON.stringify([__turing.state().t, __turing.text()])), was = await held();
  await a.waitForTimeout(400);
  chk('Pause stops the gel, readouts and all', await held() === was, was);

  // By hand: on the leopard's flank, and then beside it.
  await fresh(a, 'leopard', {}, 5); await settle(a); await a.evaluate(() => scrollTo(0, 0));
  const box = await a.locator('#stage').boundingBox(), spot = (x, y) => a.evaluate(([x, y]) => { const { view, figure: { net } } = __turing, L = view(), X = x - net.middle, [p, q] = L.eye.at(X, y, net.side(X, y)); return [L.x0 + p, L.top + q]; }, [x, y]), at = async (x, y) => { const [p, q] = await spot(x, y); return [box.x + p, box.y + q]; };
  const rough = (x, y) => a.evaluate(([x, y]) => { const { live: S, figure: { net } } = __turing, X = x - net.middle, z = net.side(X, y), even = S.q.a / 5; let off = 0, n = 0; for (const i of S.here) if (S.apart(i, X, y, z) < 0.09) { off += (S.u[i] / even - 1) ** 2; n++; } return Math.sqrt(off / n); }, [x, y]);
  const three = async () => [await rough(-0.3, 0.84), await rough(0.1, 0.84), await rough(0.62, 0.98)], before = await three();
  await a.mouse.move(...await at(-0.3, 0.84)); await a.mouse.down(); await a.mouse.move(...await at(0.1, 0.84), { steps: 16 }); await a.mouse.up();
  const after = await three(), side = await a.evaluate(() => __turing.view().eye.z.join());
  chk('rubbing the coat mixes it where it is rubbed, all the way along, and nowhere else', before.every((x) => x > 0.15) && after[0] < 0.12 && after[1] < 0.12 && await rough(-0.1, 0.84) < 0.12 && after[2] === before[2], [...before, ...after].map((x) => x.toFixed(2)).join(', '));
  const coat = () => a.evaluate(() => __turing.live.u.reduce((h, x) => (h * 31 + Math.round(x * 1e9)) % 1000000007, 7)), kept2 = await coat(), wide = await a.evaluate(() => __turing.view().w);
  await a.mouse.move(box.x + 60, box.y + 40); await a.mouse.down(); await a.mouse.move(box.x + 60 + wide / 6, box.y + 70, { steps: 8 }); await a.mouse.up(); s = await shown(a);
  const eye = await a.evaluate(() => __turing.view().eye), yaw = Math.atan2(eye.z[0], eye.z[2]) * 180 / Math.PI;
  chk('dragging beside it turns it, a sixth of the way round for a sixth of the picture, and leaves the coat alone', near(yaw, 85, 0.02) && await a.inputValue('#turn') === '85' && (await a.textContent('#turn-value')).trim() === '85°' && s.pitch > 0.2 && await coat() === kept2 && eye.z.join() !== side, `${yaw.toFixed(1)}°, tipped ${s.pitch.toFixed(2)}`);
  await drag(a, 'turn', -90); await shown(a); const left = await a.evaluate(() => __turing.view().eye.z);
  chk('and so does the dial, to the other side', left[0] < -0.8 && Math.abs(left[2]) < 1e-6, left.map((x) => x.toFixed(2)).join(', '));
  {
    const turned = () => a.evaluate(() => new Promise((ok) => { const t = performance.now(), from = Number(document.getElementById('turn').value); const go = () => { const s = (performance.now() - t) / 1000; if (s > 2) ok(((Number(document.getElementById('turn').value) - from + 540) % 360 - 180) / s); else requestAnimationFrame(go); }; requestAnimationFrame(go); }));
    await a.locator('#rotate-toggle').check(); const by = await turned(), u = await coat(); await a.locator('#rotate-toggle').uncheck(); await shown(a);
    chk('told to, it turns by itself, 15° a second, with the gel at a standstill, and stops when told', by > 8 && by < 17 && u === kept2 && Math.abs(await turned()) < 0.5, `${by.toFixed(1)}° a second`);
  }
  {
    // The plate a figure stands on, looked for in the picture where it ought to be, for each of them in turn.
    const seen = {}; await drag(a, 'turn', 25);
    for (const kind of ['zebra', 'leopard', 'deer', 'ball', 'zebra']) {
      await press(a, `#shape-list [data-key=${kind}]`); await shown(a);
      (seen[kind] ||= []).push(await a.evaluate(() => { const L = __turing.view(), { net: { size: [x, y, z] } } = __turing.figure, out = Math.max(0.55 * x, 0.45 * y, 0.72 * z), g = document.getElementById('stage').getContext('2d'), k = devicePixelRatio, light = (f, w) => { const [p, q] = L.eye.at(f * out * Math.sin(w), 0, f * out * Math.cos(w)); return g.getImageData(Math.round(k * (L.x0 + p)), Math.round(k * (L.top + q)), 1, 1).data.slice(0, 3).reduce((s, c) => s + c, 0); }; return [Math.min(...[0.2, 0.5, 0.8].map((d) => light(0.93, d + 25 * Math.PI / 180 - 0.5))), light(1.06, 0.2)]; }));
    }
    chk('each figure stands on its plate, the first of them again after the others', Object.values(seen).flat().every(([on, off]) => on > 85 && off < 70), JSON.stringify(seen));
    // Where there is no graphics card the figure is drawn roughly while it moves. Once it stands still it is drawn as well as it can be.
    await a.evaluate(() => { const P = WebGLRenderingContext.prototype, draw = P.drawElements; P.drawElements = function (mode, n, ...more) { window.drew = Math.max(window.drew || 0, n); return draw.call(this, mode, n, ...more); }; });
    await press(a, '#pause-btn'); await a.waitForTimeout(700); await a.evaluate(() => { window.drew = 0; }); await press(a, '#pause-btn'); await a.waitForTimeout(400);
    const [drew, fine, own] = await a.evaluate(() => [window.drew, __turing.figure.fine.tri.length, __turing.figure.net.tri.length]);
    chk('at a standstill it is drawn as finely as it can be', drew === fine && fine === 4 * own, `${drew / 3} triangles of ${fine / 3}`);
  }

  {
    // The other buttons are the browser's. A menu may come up over the page, and then it is never told that the button was let go.
    await fresh(a, 'leopard', {}, 5); await settle(a); await drag(a, 'turn', 25); await shown(a); await a.evaluate(() => scrollTo(0, 0));
    const dial = () => a.inputValue('#turn'), was = [await coat(), await dial()], [p, q] = await at(-0.1, 0.84);
    await a.mouse.click(p, q, { button: 'right' });
    await a.mouse.move(box.x + 60, box.y + 40); await a.mouse.down({ button: 'right' }); await a.mouse.move(box.x + 160, box.y + 40, { steps: 4 }); await a.mouse.up({ button: 'right' });
    chk('the right button neither rubs nor turns', await coat() === was[0] && await dial() === was[1], `${was} and ${await coat()},${await dial()}`);
    await a.mouse.move(box.x + 60, box.y + 40); await a.mouse.down(); await a.mouse.move(box.x + 110, box.y + 40, { steps: 4 }); const held = await dial();
    await a.evaluate(() => { window.addEventListener('pointerup', (ev) => ev.stopImmediatePropagation(), { capture: true, once: true }); });
    await a.mouse.up(); await a.mouse.move(box.x + 260, box.y + 40, { steps: 4 });
    chk('and a figure let go of without the page being told is let go of', held !== was[1] && await dial() === held, `${was[1]}, ${held} held and ${await dial()} after`);
    // From as far above as it goes, all the way round.
    const over = {};
    await a.mouse.move(box.x + 60, box.y + 20); await a.mouse.down(); await a.mouse.move(box.x + 60, box.y + 600, { steps: 6 }); await a.mouse.up();
    for (const kind of ['zebra', 'leopard', 'deer', 'ball']) {
      await press(a, `#shape-list [data-key=${kind}]`); over[kind] = [];
      for (let turn = -180; turn < 180; turn += 30) { await drag(a, 'turn', turn); await shown(a); over[kind].push(await a.evaluate(() => { const L = __turing.view(), { pos, N, bone } = __turing.figure.net, all = [...Array.from({ length: N }, (_, i) => pos.slice(3 * i, 3 * i + 3)), ...bone.flatMap((b) => b.at.map((q) => q.slice(0, 3)))].map((q) => L.eye.at(...q)); return Math.min(...all.map(([x, y]) => Math.min(x, y, L.w - x, L.h - y))); })); }
    }
    const high = (await shown(a)).pitch;
    chk('seen from high above none of the figures runs out of the picture, whichever way it is turned', high > 1 && Object.values(over).flat().every((x) => x > 2), `${high.toFixed(2)}: ${Object.entries(over).map(([k, l]) => `${k} ${Math.min(...l).toFixed(0)} px`).join(', ')}`);
  }

  await fresh(a, 'zebra', {}, 5); await advance(a, 12);
  const [dl] = await Promise.all([a.waitForEvent('download'), press(a, '#csv-btn')]);
  const text = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, ''), rows = text.trim().split(/\r?\n/).filter((l) => !l.startsWith('#')).slice(1).map((l) => l.split(',').map(Number));
  const row = await a.evaluate(() => { const { live: S, figure: { line }, along } = __turing, k = 40; return [line.length, line[k].at * S.mm, 100 * along(S.u)[k], along(S.v)[k]]; }), v0 = about(0.35);
  // Chlorite is counted in k₂[ClO₂]h/k₃[I₂].
  chk('the file has both substances along the line, in nM, and what the gel was', rows.length === row[0] && rows.length > 90 && rows[40].every((x, i) => near(x, [row[1], row[2], row[3] * 1e9 * v0.k2 * K.h / v0.k3][i], 1e-3)) && rows.at(-1)[0] > 2.4 && /starch_slows_iodide_times/.test(text) && /zebra/.test(text), `${rows.length} rows: ${rows[40]}`);

  const titles = [], kinds = [];
  for (const l of ['ko', 'zh', 'en']) { await lang(a, l); titles.push((await a.textContent('h1')).trim()); kinds.push((await shown(a)).text.kind); }
  chk('the title and the pattern read in three languages', new Set(titles).size === 3 && /얼룩말/.test(titles[0]) && /斑马/.test(titles[1]) && kinds.join() === '줄무늬,条纹,stripes', `${titles.join(' | ')} | ${kinds}`);
};
const arrivals = async () => {
  const calm = await open({ reducedMotion: 'reduce' }), shot = () => calm.evaluate(() => JSON.stringify([__turing.state().t, document.getElementById('stage').toDataURL().length]));
  await calm.locator('#rotate-toggle').check();
  await calm.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const was = await shot(); await calm.waitForTimeout(500);
  const begun = await calm.evaluate(() => { const { live: S, along } = __turing, even = S.q.a / 5, u = along(S.u); let n = 0; for (let k = 1; k < u.length; k++) if (u[k - 1] > 1.2 * even !== u[k] > 1.2 * even) n++; return n; });
  chk('for a reader who asked for no motion some stripes stand on the zebra and nothing moves, not even when told to turn', await shot() === was && JSON.parse(was)[0] >= 450 && begun >= 4, `${was}, ${begun / 2} of them along the line`);
  await calm.context().close();

  // A link names the buttons as well as the dials, and a button moves a dial of its own.
  const lit = (p) => p.$$eval('.molecule-list .active', (l) => l.map((n) => n.dataset.key).join());
  const sent = await open({}, '?shape-list=leopard&from-list=end&iodine=0.2&size=60&turn=-90'), s = await shown(sent);
  chk('a link opens on the figure, the start, the gel and the side it names', s.shape === 'leopard' && s.from === 'end' && await lit(sent) === 'leopard,end' && s.dials.iodine === 0.2 && s.dials.size === 60 && s.dials.turn === -90 && near(s.mm, 0.6 * 1.25, 1e-9) && await sent.evaluate(() => __turing.live.q.iodine === 0.2 && __turing.view().eye.z[0] < -0.9), JSON.stringify([s.shape, s.from, s.dials]));
  await sent.context().close();
  // Pressed before the figure is there, as a reader does who knows what they want.
  const early = await open({}, '', () => { document.addEventListener('DOMContentLoaded', () => setTimeout(() => { window.before = !window.__turing; document.querySelector('[data-key=deer]').click(); })); }), q0 = await shown(early);
  chk('and what is chosen before there is a figure is what the first gel is laid by', await early.evaluate(() => window.before && __turing.live.q.iodine === 0.55) && q0.shape === 'deer' && q0.from === 'all' && await lit(early) === 'deer,all' && q0.dials.iodine === 0.55, JSON.stringify([q0.shape, q0.from, q0.dials]));
  await early.context().close();

  const blind = await open({}, '', () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return /webgl/.test(kind) ? null : get.call(this, kind, ...more); }; const P = CanvasRenderingContext2D.prototype, write = P.fillText; window.said = []; P.fillText = function (t, ...more) { window.said.push(t); return write.call(this, t, ...more); }; });
  await fresh(blind, 'deer', {}, 5); const told = await settle(blind), said = await blind.evaluate(() => { window.said.length = 0; window.dispatchEvent(new Event('resize')); return window.said.join(' '); });
  chk('without WebGL the page says there is no figure to be seen, and goes on measuring', /WebGL/.test(said) && !/Drag beside/.test(said) && !(await blind.evaluate(() => __turing.view().solid)) && told.kind === 'light' && near(told.spacing, best(0.55).spacing, 0.05), `${told.text.kind} ${told.text.spacing}`);
  await blind.context().close();

  const finger = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await fresh(finger, 'leopard', {}, 5); await advance(finger, 12); await finger.locator('#stage').scrollIntoViewIfNeeded(); await shown(finger);
  const box = await finger.locator('#stage').boundingBox(), sum = () => finger.evaluate(() => __turing.live.u.reduce((h, x) => (h * 31 + Math.round(x * 1e9)) % 1000000007, 7)), first = await sum();
  const [p, q] = await finger.evaluate(() => { const { view, figure: { net, body } } = __turing, L = view(), x = body.piece[0] - net.middle, y = body.piece[1], [p, q] = L.eye.at(x, y, net.side(x, y)); return [L.x0 + p, L.top + q]; });
  await finger.touchscreen.tap(box.x + 24, box.y + 24); const beside = await sum(); await finger.touchscreen.tap(box.x + p, box.y + q);
  chk('a tap stirs the gel under a finger, and one beside the figure does nothing', beside === first && await sum() !== first, `${first}, ${beside} and ${await sum()}`);
  await finger.context().close();
};
await wanted([hands]);
await wanted([arrivals]);

chk('no page errors', errs.length === 0, errs.slice(0, 3).join(' ; '));
await finish(`Stripes from a reaction (${spent} s on the gel)`);
