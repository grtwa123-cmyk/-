/*
 * PN junction.
 *
 * The page solves three coupled equations on 229 points and prints what comes
 * out beside what the books say. The books' formulas are written out again
 * here, from their own constants, so a slip in the page's copy cannot agree
 * with itself:
 *
 *   built-in voltage   (kT/q) ln(p0 n0 / ni²), from a cold start, over the
 *                      whole range of the sliders. To a microvolt.
 *   depletion layer    √(2ε(Vbi − V − 2kT/q)/q · (1/Na + 1/Nd)). Within 0.5%.
 *   Shockley's law     within 3% around half a volt, where it holds …
 *   … and its failure  2.4 times too small at 0.2 V, twice too large at
 *                      0.7 V. A page that printed the formula in place of
 *                      the solution would pass everything else here.
 *   leakage            each further micrometre of emptied crystal makes pairs
 *                      at ni/2τ.
 *   sunlight           q·G·(the layer + half of each side), and the voltage
 *                      with no wire is where the lit curve crosses zero.
 *   time               the charge that flows out while the layer widens is
 *                      the charge of the dopants it lays bare.
 *
 * The dots are a second calculation, and are counted: across the junction they
 * have to carry the solver's current.
 *
 * What cannot be told from outside is whether the solver was handed the
 * answer, because its answer and the formula agree to the last digit. So one
 * check reads the source: the built-in voltage is a logarithm and there is no
 * logarithm in the part that solves.
 */
import fs from 'node:fs';
import path from 'node:path';
import { browser, chk, url, finish, lang, ROOT } from '../lib/harness.mjs';

const PAGE = url('experiments/diode.html');
const errs = [];
const open = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__diode);
  return p;
};
const page = await open();
const pct = (a, b) => `${(100 * (a / b - 1)).toFixed(2)}%`;
const near = (a, b, f) => Math.abs(a / b - 1) < f;

// ── The books, from their own constants ─────────────────────────────────
const q = 1.602176634e-19, kB = 1.380649e-23, EPS = 11.7 * 8.8541878128e-14, HALF = 2e-4;
const VT = (T) => kB * T / q;
const ni = (T) => Math.sqrt(2.8e19 * 2.65e19) * (T / 300) ** 1.5
  * Math.exp(-(1.17 - 4.73e-4 * T * T / (T + 636)) / (2 * VT(T)));
const full = (N, T) => N / 2 + Math.hypot(N / 2, ni(T));     // majority carriers in a neutral piece
const Vbi = (c) => VT(c.T) * Math.log(full(c.Na, c.T) * full(c.Nd, c.T) / ni(c.T) ** 2);
const width = (c, V) => Math.sqrt(2 * EPS / q * Math.max(0, Vbi(c) - V - 2 * VT(c.T)) * (1 / c.Na + 1 / c.Nd));
const shockley = (c, V, D) => {
  const x = width(c, V), wp = HALF - x * c.Nd / (c.Na + c.Nd), wn = HALF - x * c.Na / (c.Na + c.Nd);
  const Ln = Math.sqrt(D.n * c.tau), Lp = Math.sqrt(D.p * c.tau);
  return q * ni(c.T) ** 2 * (D.n / (c.Na * Ln * Math.tanh(wp / Ln)) + D.p / (c.Nd * Lp * Math.tanh(wn / Lp))) * Math.expm1(V / VT(c.T));
};
const STD = { T: 300, Na: 1e16, Nd: 1e16, tau: 1e-7 };
const at = (pts, V) => pts.find((p) => Math.abs(p.V - V) < 1e-6);

/** Set the crystal up from cold and read it. */
const set = (cfg, p = page) => p.evaluate((c) => window.__diode.set(c), { suns: 0, V: 0, cold: true, ...STD, ...cfg });
const turn = (V, p = page) => p.evaluate((v) => window.__diode.turn(v), V);

// ── The step nobody typed in ────────────────────────────────────────────
{
  const worst = { off: 0 }, seen = [];
  // The corners are where it once failed: at 260 K, with long lifetimes, the
  // current that has to be nothing is smaller than the rounding in the streams
  // it was being read from, and 63 cold starts of 300 came back NaN.
  for (const T of [260, 300, 400]) {
    for (const [la, ld] of [[16, 16], [15.5, 17], [17, 15.5], [17, 17]]) {
      for (const tau of [1e-9, 1e-5]) {
        const c = { T, Na: 10 ** la, Nd: 10 ** ld, tau }, r = await set(c), off = Math.abs(r.vbi - Vbi(c));
        if (!(off <= worst.off)) Object.assign(worst, { off, T, la, ld, tau, err: r.err });
        seen.push(r.vbi);
      }
    }
  }
  chk('the built-in voltage is (kT/q) ln(p₀n₀/ni²) from 24 cold starts, to a microvolt', worst.off < 1e-6,
      `worst ${worst.off} V at ${JSON.stringify(worst)}`);
  chk('and it is not one number: it runs from half a volt to 0.9 over the sliders', Math.min(...seen) < 0.53 && Math.max(...seen) > 0.88,
      `${Math.min(...seen).toFixed(3)} … ${Math.max(...seen).toFixed(3)}`);
}
{
  // Its own profile has to carry it, and has to solve the equations.
  const r = await set({}), n = r.x.length, h = (i) => r.x[i + 1] - r.x[i];
  chk('the step the page reports is the one its own potential climbs', Math.abs(r.phi[n - 1] - r.phi[0] - r.vbi) < 1e-12,
      `${r.phi[n - 1] - r.phi[0]} against ${r.vbi}`);
  let worst = 0;
  for (let i = 1; i < n - 1; i++) {
    const N = r.x[i] < 0 ? -STD.Na : r.x[i] > 0 ? STD.Nd : (STD.Nd * h(i) - STD.Na * h(i - 1)) / (h(i) + h(i - 1));
    const curve = ((r.phi[i + 1] - r.phi[i]) / h(i) - (r.phi[i] - r.phi[i - 1]) / h(i - 1)) / ((h(i) + h(i - 1)) / 2);
    worst = Math.max(worst, Math.abs(curve + q / EPS * (r.p[i] - r.n[i] + N)) / (q / EPS * STD.Na));
  }
  chk("Poisson's equation holds at every point", worst < 1e-6, `off by ${worst} of the dopants' charge`);
  let flat = 0;
  for (let i = 0; i < n; i++) flat = Math.max(flat, Math.abs(r.n[i] * r.p[i] / ni(300) ** 2 - 1));
  chk('with nothing connected np = ni² everywhere, layer and all', flat < 1e-6, `off by ${flat}`);
}
{
  const src = fs.readFileSync(path.join(ROOT, 'experiments/diode.js'), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*$/gm, '');
  const engine = code.slice(code.indexOf('const Q ='), code.indexOf('const book ='));
  chk('there is no logarithm in the part that solves, and it never asks the books',
      engine.length > 6000 && /function solve\(/.test(engine) && /function join\(/.test(engine) && !/Math\.log|\bbook\b/.test(engine),
      `${engine.length} characters; ${(engine.match(/.*(?:Math\.log|\bbook\b).*/) || ['none'])[0].trim()}`);
}

// ── The depletion layer ─────────────────────────────────────────────────
{
  const bad = [], seen = [];
  for (const c of [{}, { Na: 1e17 }, { Na: 10 ** 15.5, Nd: 1e17 }, { T: 350, Na: 1e17, Nd: 1e17 }]) {
    await set(c);
    for (const V of [0.2, 0, -1, -3]) {
      const r = await turn(V), w = width({ ...STD, ...c }, V);
      if (!near(r.W, w, 0.005)) bad.push(`${JSON.stringify(c)} ${V} V: ${pct(r.W, w)}`);
      seen.push(r.W * 1e4);
    }
  }
  chk('the layer of bare dopants is as thick as the formula says, at 16 settings, to 0.5%', bad.length === 0, bad.join(' | '));
  chk('and that is a real range, a twentieth of a micrometre to a whole one', Math.min(...seen) < 0.12 && Math.max(...seen) > 0.9,
      `${Math.min(...seen).toFixed(3)} … ${Math.max(...seen).toFixed(3)} µm`);
  await set({ Na: 10 ** 16.5 });
  const r = await turn(-2);
  chk('both sides lay bare the same charge, so the lighter one gives up more crystal',
      near(r.xp * 10 ** 16.5, r.xn * 1e16, 0.01) && r.xn > 3 * r.xp, `${(r.xp * 1e4).toFixed(3)} and ${(r.xn * 1e4).toFixed(3)} µm`);
  chk('and the strongest field is that charge over ε', near(r.field, q * 1e16 * r.xn / EPS, 0.01), pct(r.field, q * 1e16 * r.xn / EPS));
}

// ── The current ─────────────────────────────────────────────────────────
{
  // Arora, Hauser & Roulston 1982, table I, put together here a second time.
  const arora = (T, N, [a, b, c, e, g]) => { const t = T / 300; return a * t ** -0.57 + b * T ** e / (1 + 0.88 * t ** -0.146 * N / (c * t ** g)); };
  const bad = [];
  for (const [T, N] of [[300, 1e16], [300, 1e17], [400, 1e16]]) {
    const r = await set({ T, Na: N, Nd: N });
    const e = arora(T, N, [88, 7.4e8, 1.26e17, -2.33, 2.4]), h = arora(T, N, [54.3, 1.36e8, 2.35e17, -2.23, 2.4]);
    if (!near(r.Dn[0] / r.VT, e, 1e-9) || !near(r.Dp[1] / r.VT, h, 1e-9)) bad.push(`${T} K ${N}: ${(r.Dn[0] / r.VT).toFixed(0)}/${e.toFixed(0)} ${(r.Dp[1] / r.VT).toFixed(0)}/${h.toFixed(0)}`);
  }
  chk("electrons and holes have silicon's measured mobilities, and D = μkT/q", bad.length === 0, bad.join(' | '));
}
{
  const r = await set({}), D = { n: r.Dn[0], p: r.Dp[1] }, s = await page.evaluate(() => window.__diode.sweep());
  const ratio = (V) => at(s.dark, V).J / shockley(STD, V, D);
  chk("around half a volt the current is Shockley's, to 3%", [0.46, 0.5, 0.54, 0.58].every((V) => near(ratio(V), 1, 0.03)),
      [0.46, 0.5, 0.54, 0.58].map((V) => ratio(V).toFixed(3)).join(' '));
  chk('and either side of that it is not, which is the part the formula leaves out',
      ratio(0.2) > 2 && ratio(0.2) < 3 && ratio(0.7) > 0.45 && ratio(0.7) < 0.7 && ratio(0.8) < 0.12,
      `0.2 V ${ratio(0.2).toFixed(2)}, 0.7 V ${ratio(0.7).toFixed(2)}, 0.8 V ${ratio(0.8).toFixed(3)}`);
  chk('it rises at every step from −3 to 0.8 V', s.dark.length === 69 && s.dark.every((p, i) => !i || p.J > s.dark[i - 1].J), `${s.dark.length} points`);
  // Flooded past 0.7 V the crystal holds more carriers than dopants, and "how
  // many are missing" went negative: the page once read a layer of −0.477 µm.
  chk('while the layer thins at every one of them, down to nothing and no further', s.dark.every((p, i) => p.W >= 0 && (!i || p.W <= s.dark[i - 1].W)) && s.dark[68].W < 1e-6,
      `${(s.dark[68].W * 1e4).toFixed(4)} µm at 0.8 V`);
  chk('one way only: +0.6 V drives thirty million times what −0.6 V does', near(at(s.dark, 0.6).J / -at(s.dark, -0.6).J, 3.1e7, 0.05),
      `${(at(s.dark, 0.6).J / -at(s.dark, -0.6).J).toExponential(2)}`);
  chk('at 0 V nothing flows', Math.abs(at(s.dark, 0).J) < 1e-12, `${at(s.dark, 0).J}`);

  // The current is one number the whole way along, whoever is carrying it.
  const f = await turn(0.6), u = (i) => (f.phi[i + 1] - f.phi[i]) / VT(300), B = (v) => (Math.abs(v) < 1e-6 ? 1 - v / 2 : v / Math.expm1(v));
  const j = f.x.slice(1).map((x, i) => {
    const h = x - f.x[i], side = x <= 0 ? 0 : 1;
    return q / h * (f.Dn[side] * (f.n[i + 1] * B(u(i)) - f.n[i] * B(-u(i))) + f.Dp[side] * (f.p[i] * B(u(i)) - f.p[i + 1] * B(-u(i))));
  });
  const off = Math.max(...j.map((v) => Math.abs(v / f.J - 1)));
  chk('and it is the same through every one of the 228 gaps', j.length === 228 && off < 1e-6, `off by ${off}`);
}
{
  const bad = [];
  for (const T of [260, 300, 350]) {
    await set({ T });
    const s = await page.evaluate(() => window.__diode.sweep()), ideal = VT(T) * Math.LN10;
    if (!(s.slope.volts > ideal && near(s.slope.volts, ideal, 0.02))) bad.push(`${T} K: ${(1000 * s.slope.volts).toFixed(2)} for ${(1000 * ideal).toFixed(2)}`);
  }
  chk('ten times the current costs (kT/q) ln 10 at three temperatures, to 2% and never less', bad.length === 0, bad.join(' | '));
}
{
  // The leak: heat makes pairs in the emptied crystal, so more of it leaks more.
  const bad = [], leak = [];
  for (const T of [300, 350]) {
    await set({ T });
    const a = await turn(-2), b = await turn(-3), rate = q * ni(T) / (2 * STD.tau);
    if (!near((a.J - b.J) / (b.W - a.W), rate, 0.03)) bad.push(`${T} K ${pct((a.J - b.J) / (b.W - a.W), rate)}`);
    leak.push(b.J);
  }
  chk('reverse leakage grows by q·ni/2τ for each further stretch of emptied crystal, to 3%', bad.length === 0, bad.join(' | '));
  chk('and fifty degrees more is over thirty times the leak', leak[1] / leak[0] > 30 && leak[1] / leak[0] < 45, `${(leak[1] / leak[0]).toFixed(1)}`);
  await set({ tau: 1e-9 });
  const short = await turn(-3);
  chk('a hundredth of the lifetime leaks a hundred times as much', near(short.J / leak[0], 100, 0.1), `${(short.J / leak[0]).toFixed(1)}`);
}

// ── Light ───────────────────────────────────────────────────────────────
{
  const dark = await set({ tau: 1e-5 }), sun = await page.evaluate(() => window.__diode.constants.SUN);
  const lit = await set({ tau: 1e-5, suns: 1 }), s = await page.evaluate(() => window.__diode.sweep());
  const want = q * sun * (dark.W + (2 * HALF - dark.W) / 2);
  chk('in the light it drives a current at 0 V, backwards: q·G·(the layer + half of each side), to 1%', near(-lit.J, want, 0.01), pct(-lit.J, want));
  const voc = await page.evaluate(() => window.__diode.open()), there = await turn(voc);
  chk('with no wire it settles at the voltage where the lit curve crosses zero', near(voc, s.voc, 1e-9) && voc > 0.4 && Math.abs(there.J / lit.J) < 1e-6,
      `${voc.toFixed(5)} V, ${(there.J / lit.J).toExponential(1)} of the short-circuit current there`);
  const add = [0.1, 0.2, 0.3].map((V) => (at(s.dark, V).J - at(s.lit, V).J) / want);
  chk('and the light adds its current to the dark one rather than replacing it', add.every((v) => v > 0.95 && v < 1.01), add.map((v) => v.toFixed(3)).join(' '));
  const three = await set({ tau: 1e-5, suns: 3 });
  chk('three suns, three times the current', near(three.J / lit.J, 3, 0.01), `${(three.J / lit.J).toFixed(3)}`);
  const none = await set({}), quiet = await page.evaluate(() => window.__diode.open());
  chk('in the dark there is no voltage with no wire, and no current at 0 V', Math.abs(quiet) < 1e-9 && Math.abs(none.J) < 1e-12, `${quiet} V, ${none.J}`);
}

// ── Time ────────────────────────────────────────────────────────────────
{
  await set({});
  const j = await page.evaluate(() => window.__diode.joining()), v = (t) => {
    const k = j.seen.findIndex((s) => s[0] >= t), [a, b] = [j.seen[k - 1], j.seen[k]], f = Math.log(t / a[0]) / Math.log(b[0] / a[0]);
    return a[1] + (b[1] - a[1]) * f;
  };
  chk('joined halves start with no step between them, and it only ever grows', j.seen[0][1] < 0.001 && j.seen.every((s, i) => !i || s[1] > j.seen[i - 1][1] - 1e-9),
      `${j.seen[0][1].toFixed(5)} V after a femtosecond`);
  // What is left to spill has to leak back through the junction, whose current
  // falls tenfold for every one to two times (kT/q) ln 10 the step has grown.
  const perDecade = (v(1e-3) - v(1e-6)) / 3 / (VT(300) * Math.LN10);
  chk('it climbs by the logarithm of time, like any junction left to discharge through itself', perDecade > 1 && perDecade < 2, `${perDecade.toFixed(2)} × (kT/q) ln 10 a decade`);
  chk('and ends on the built-in voltage', Math.abs(j.end - Vbi(STD)) < 1e-9, `${j.end}`);

  const a = (await turn(0)).xp, b = (await turn(-3)).xp;
  const sum = await page.evaluate(() => { let t0 = 0, s = 0; for (const [t, J] of window.__diode.pulse(0, -3, 1e-8, 80)) { s += J * (t - t0); t0 = t; } return s; });
  chk('the charge that leaves while the layer widens is that of the dopants it lays bare, to 0.1%', near(-sum, q * STD.Na * (b - a), 1e-3), pct(-sum, q * STD.Na * (b - a)));
}

// ── The dots ────────────────────────────────────────────────────────────
{
  // 36 trials of one such walk: 0.995 of the solver's current, sigma 0.029.
  // Four of them together, sigma 0.0145, and the bound is nearly five of those.
  const runs = await Promise.all([0, 1, 2, 3].map(async () => {
    const p = await open(), r = await set({ V: 0.7 }, p), w = await p.evaluate(() => window.__diode.walk(8e-9, 1e-12, 600, 2e-10));
    await p.context().close();
    return { ...w, J: r.J };
  }));
  const mean = (f) => runs.reduce((s, r) => s + f(r), 0) / runs.length, J = runs[0].J, total = mean((r) => r.electrons + r.holes);
  chk("counted across the junction, the dots carry the solver's current, to 7%", near(total, J, 0.07), `${total.toFixed(1)} against ${J.toFixed(1)} A/cm²`);
  chk('three quarters of it is electrons, which are the quicker', near(mean((r) => r.electrons) / total, 0.737, 0.06), (mean((r) => r.electrons) / total).toFixed(3));
  chk('and no two crowds are alike, because it is a count', new Set(runs.map((r) => `${r.counted} ${r.e}`)).size === 4, runs.map((r) => r.counted.join('+')).join(' '));

  // Flat bands, no field, and the two halves unlike: whatever the dots do,
  // they have to stay even across the seam. Strides measured from where they
  // start leave half as many again on the slower side.
  const seam = await page.evaluate(() => {
    const D = window.__diode, d = D.build({ T: 300, Na: 1e17, Nd: 1e16, tau: 1e-7 }), f = D.fieldOf(d), side = [0, 0], N = 24000;
    for (let i = 0; i < N; i++) {
      let x = ((i + 0.5) / N * 2 - 1) * 1.5e-4;
      for (let k = 0; k < 20 && !Number.isNaN(x); k++) x = D.stray(d, f, x, -1, 1e-12);
      if (Math.abs(x) < 3e-5) side[x < 0 ? 0 : 1]++;
    }
    return { side, D: d.Dn[d.Dn.length - 1] / d.Dn[0] };
  });
  // About 2400 a side, so the ratio is good to 2.9%.
  chk('where one half is slower the dots do not pile up in it', near(seam.side[0] / seam.side[1], 1, 0.13) && seam.D > 1.4,
      `${seam.side.join(' and ')}, with ${seam.D.toFixed(2)} times the wandering on one side`);
}

// ── The page ────────────────────────────────────────────────────────────
const shown = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(window.__diode.shown())))));
const amps = (s) => { const m = /(−?)([\d.]+) (p|n|µ|m|)A/.exec(s); return m ? (m[1] ? -1 : 1) * m[2] * { p: 1e-12, n: 1e-9, µ: 1e-6, m: 1e-3, '': 1 }[m[3]] : NaN; };
{
  const bad = [];
  for (const [cfg, state] of [[{ V: 0.65 }, /conducting/], [{ V: 0.3 }, /not enough/], [{}, /at rest/], [{ V: -2 }, /blocked/], [{ suns: 1 }, /short-circuited/], [{ suns: 1, V: 0.3 }, /powering/]]) {
    const r = await set(cfg), s = await shown(), [m, b] = s.width.split(' / ').map(Number);
    if (!state.test(s.state)) bad.push(`${JSON.stringify(cfg)} says "${s.state}"`);
    if (Math.abs(amps(s.current) - r.J) > 0.006 * Math.abs(r.J) + 1e-13) bad.push(`${s.current} for ${r.J}`);
    if (Math.abs(m - r.W * 1e4) > 6e-4 || Math.abs(b - width({ ...STD, ...cfg }, r.V) * 1e4) > 6e-4) bad.push(`width ${s.width}`);
    if (Math.abs(parseFloat(s.vbi) - r.vbi) > 6e-5 || Math.abs(+s.field - r.field / 1000) > 0.06) bad.push(`${s.vbi}, ${s.field}`);
  }
  chk('the panel says what the model holds, in six states with a name for each', bad.length === 0, bad.join(' | '));
  await set({ suns: 1, V: 0.3 });
  const s = await page.evaluate(() => window.__diode.sweep()), p = await shown();
  chk('and what the sweep found', Math.abs(parseFloat(p.slope) - 1000 * s.slope.volts) < 0.06 && /10⁷/.test(p.ratio)
      && Math.abs(amps(p.solar) + at(s.lit, 0).J) < 1e-5 && p.solar.includes(`${s.voc.toFixed(3)} V`), JSON.stringify(p));
}
{
  // Every slider reaches the crystal, by hand and not through the hook.
  const drag = (id, v) => page.$eval(`#${id}`, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(v));
  await page.click('#reset-btn');
  const base = await page.evaluate(() => window.__diode.read()), dead = [];
  chk('it opens, and resets, conducting at 0.65 V', base.V === 0.65 && near(base.J, 25, 0.05), `${base.V} V, ${base.J}`);
  for (const [id, v, of] of [['voltage', -1, 'W'], ['na', 17, 'vbi'], ['nd', 15.5, 'vbi'], ['temperature', 380, 'J'], ['light', 2, 'J'], ['lifetime', -9, 'J']]) {
    await drag(id, v);
    const r = await page.evaluate(() => window.__diode.read());
    if (!(Math.abs(r[of] / base[of] - 1) > 0.0002)) dead.push(`${id}: ${of} ${base[of]} → ${r[of]}`);
    await page.click('#reset-btn');
  }
  chk('every slider moves the crystal', dead.length === 0, dead.join(' | '));
  await page.click('#bias-list [data-v="-2"]');
  chk('the three presets turn the battery', await page.evaluate(() => window.__diode.read().V === -2 && document.querySelector('#bias-list .active').dataset.v === '-2'));

  // Two pages, because each of these takes the seven seconds a reader watches.
  const other = await open();
  const sweeping = (async () => {
    await other.click('#bias-list [data-v="-2"]');
    await other.click('#sweep-btn');
    await other.waitForFunction(() => window.__diode.read().V > 0.5, null, { timeout: 40000 });
    const mid = await other.evaluate(() => window.__diode.playing());
    await other.waitForFunction(() => window.__diode.playing() === null, null, { timeout: 40000 });
    return [mid, await other.evaluate(() => window.__diode.read().V)];
  })();
  await page.click('#join-btn');
  // The panel is written once a frame, so a reading taken straight after the
  // click is the last thing it said about the old junction. CI read that.
  const early = await shown();
  chk('joining begins with halves that have not met', await page.evaluate(() => window.__diode.playing() === 'join') && parseFloat(early.vbi) < 0.12, early.vbi);
  await page.waitForFunction(() => /at rest/.test(document.getElementById('out-state').textContent), null, { timeout: 40000 });
  const [m, b] = (await shown()).vbi.split(' / ').map(Number);
  chk('and stays on the finished junction, a millivolt from the formula, until something is touched', Math.abs(m - b) < 1e-3 && await page.evaluate(() => window.__diode.playing() === 'join'), `${m} ${b}`);
  await drag('voltage', 0.6);
  chk('touching the voltage connects the battery again', await page.evaluate(() => window.__diode.playing() === null && window.__diode.read().V === 0.6));
  const [mid, home] = await sweeping;
  chk('a sweep runs up to the top and gives the voltage back', mid === 'sweep' && home === -2, `${mid}, ${home} V`);
  await other.context().close();
}
{
  // Whatever is dragged, and however far at once, it lands where a slow turn
  // lands. In one jump of two thousand the first stride is too long to follow
  // and has to be halved; these four are such jumps, out of ten thousand tried.
  const lost = await page.evaluate(() => {
    let seed = 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, D = window.__diode, bad = [];
    const go = (V) => { const r = D.turn(V); if (!(r.err < 1e-7) || r.V !== V || !Number.isFinite(r.J)) bad.push(`${V} V, ${r.err}`); return r.J; };
    for (const [V0, V, T, a, d, tau, suns] of [[0.71, -1.33, 350, 15.6, 15.9, -5.75, 0.1], [0.8, -2.87, 390, 16.5, 16.8, -6.5, 3], [0.76, -0.83, 390, 15.5, 16.5, -5.75, 0], [0.72, -0.49, 400, 16.5, 16, -5.25, 0]]) {
      D.set({ T, Na: 10 ** a, Nd: 10 ** d, tau: 10 ** tau, suns, V: 0 });
      go(V0); const fast = go(V);
      D.set({ V: 0 }); for (let k = 1; k < 20; k++) go(V * k / 20);
      const slow = go(V); if (!(Math.abs(fast / slow - 1) < 1e-6)) bad.push(`${V0} to ${V} V lands on ${fast}, not ${slow}`);
    }
    for (let k = 0; k < 40; k++) {
      D.set({ T: 260 + 5 * Math.floor(29 * rnd()), Na: 10 ** (15.5 + 1.5 * rnd()), Nd: 10 ** (15.5 + 1.5 * rnd()), suns: rnd() < 0.5 ? 0 : 3 * rnd(), tau: 10 ** (-9 + 4 * rnd()), V: 0 });
      for (let i = 0; i < 4; i++) go(Math.round(100 * (-3 + 3.8 * rnd())) / 100);
    }
    return bad;
  });
  chk('jumps between random settings, and four chosen to be hard: the solver follows every one', lost.length === 0, `${lost.length}: ${lost[0]}`);
}
{
  await page.click('#reset-btn');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#csv-btn')]);
  const text = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, ''), lines = text.trim().split(/\r?\n/).filter((l) => !l.startsWith('#'));
  const rows1 = lines.slice(1).map((l) => l.split(',').map(Number)), sum = rows1.every((r) => Math.abs(r[2] + r[3] + r[4] - r[1]) < 1e-9 * Math.abs(r[1]) + 1e-18);
  chk('the file has the whole curve, and its three parts add up to it', rows1.length === 69 && rows1[0][0] === -3 && rows1[68][0] === 0.8 && sum && /built_in_voltage_V/.test(text), `${rows1.length} rows, ${lines[0]}`);
}
{
  const titles = [];
  for (const l of ['ko', 'zh', 'en']) { await lang(page, l); titles.push((await page.textContent('h1')).trim(), (await shown()).state); }
  chk('title and state read in three languages', new Set(titles).size === 6 && /다이오드/.test(titles[0]) && /二极管/.test(titles[2]), titles.join(' | '));
  const calm = await open({ reducedMotion: 'reduce' });
  await calm.click('#join-btn');
  const end = await calm.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(window.__diode.shown())))));
  chk('a reader who asked for no motion is shown the joining already done', /at rest/.test(end.state) && Math.abs(parseFloat(end.vbi) - Vbi(STD)) < 1e-3, `${end.state}, ${end.vbi}`);
  await calm.context().close();
}
chk('nothing was thrown on the way', errs.length === 0, errs.slice(0, 2).join(' | '));

await finish('PN junction');
