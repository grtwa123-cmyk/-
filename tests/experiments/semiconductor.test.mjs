/*
 * Semiconductors.
 *
 * The page follows every electron and hole in three pieces of germanium. What
 * it is told about them is how heavy they are, how far they go between
 * collisions and how often heat makes a pair; what it prints is read off the
 * crowd. So each check runs a crystal, counts, and holds the count against a
 * closed form written out here from its own constants:
 *
 *   heat        with no battery the crowd's energy is 3/2 kT a head. It is what
 *               goes wrong first when a time step is taken carelessly.
 *   balance     np = ni², pure or doped, at two temperatures.
 *   mobility    4ql/3√(2πmkT), and so T to the −3/2.
 *   Einstein    how far they wander over how fast they drift is kT/q.
 *   Ohm         twice the voltage, twice the current, until the field heats
 *               them and it is not.
 *   the gap     from the slope of the current against temperature.
 *   Hall        the charge on the edges, by an integral over the Maxwellian
 *               that knows how strong the magnet is.
 *
 * Bounds are four of the check's own standard deviations and more, from two
 * dozen trials of each, on top of what the field's warming is known to take
 * off (2% at 0.2 V). The trials' numbers are at the checks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { browser, chk, url, finish, lang, ROOT } from '../lib/harness.mjs';

const PAGE = url('experiments/semiconductor.html');
const errs = [];
const open = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__semi);
  return p;
};
const near = (a, b, f) => Math.abs(a / b - 1) < f;
const pct = (a, b) => `${(100 * (a / b - 1)).toFixed(1)}%`;

// ── The books, from their own constants ─────────────────────────────────
const q = 1.602176634e-19, kB = 1.380649e-23, m0 = 9.1093837e-31;
const E = { m: 0.12, l: 0.0974e-6, s: -1 }, H = { m: 0.21, l: 0.0628e-6, s: 1 };        // masses; mean free paths at 300 K, m
const VOL = 4 * 0.8 * 0.375 * 1e-12, DEEP = 0.375e-6, TALL = 0.8e-6;                    // cm³; m
const ni2 = (T) => 3.10e32 * T ** 3 * Math.exp(-0.785 * q / (kB * T)) * VOL * VOL;      // pairs squared, in a piece
const mu = (c, T) => 1e4 * 4 * q * c.l * (300 / T) / (3 * Math.sqrt(2 * Math.PI * c.m * m0 * kB * T));
const count = (dope, T) => { const r = Math.hypot(dope / 2, Math.sqrt(ni2(T))); return [r + dope / 2, r - dope / 2]; };
const sigma = (dope, T) => { const [n, p] = count(dope, T); return q * (n * mu(E, T) + p * mu(H, T)) / VOL; };
/** Along the battery and across it, a magnet of B tesla on carriers of constant mean free path: ⟨τ/(1+ω²τ²)⟩ and ⟨ωτ²/(1+ω²τ²)⟩. */
const bent = (c, T, B) => {
  const v0 = Math.sqrt(kB * T / (c.m * m0)), l = c.l * 300 / T, b = q * B / (c.m * m0) * l / v0;
  let n = 0, xx = 0, xy = 0;
  for (let x = 0.001; x < 9; x += 0.002) { const f = Math.exp(-x * x / 2); n += x * x * f; xx += x ** 5 / (x * x + b * b) * f; xy += b * x ** 4 / (x * x + b * b) * f; }
  const k = q / (c.m * m0) * l / v0 / 3 / n;
  return [k * xx, k * xy];                               // m²/Vs
};
/** The voltage across the piece, lower edge against upper, for n electrons and p holes carrying I amperes. */
const hall = (n, p, T, B, I) => {
  const [ex, ey] = bent(E, T, B), [hx, hy] = bent(H, T, B), xx = q * (n * ex + p * hx) / (VOL * 1e-6), xy = q * (p * hy - n * ey) / (VOL * 1e-6);
  return xy / (xx * xx + xy * xy) * I / (TALL * DEEP) * TALL;
};

const measure = (p, cfg, ps) => p.evaluate(([c, t]) => window.__semi.measure(c, t), [cfg, ps]);
const t0 = Date.now();
const [page, b, c, d] = await Promise.all([open(), open(), open(), open()]);
// Four pages at once, each with its own share of crystals to run.
const claims = [];
const still = page.evaluate(() => {
  const S = window.__semi, out = {};
  for (const [k, dope] of [['e', 480], ['h', -480]]) {
    const s = S.crystal(dope, 300);
    let sum = 0, n = 0;
    for (let i = 0; i < 6000; i++) {
      S.step(s, S.constants.STEP, 0, 0);
      if (i > 100 && i % 3 === 0) { const a = s[k]; n += a.n; for (let j = 0; j < a.n; j++) sum += a.vx[j] ** 2 + a.vy[j] ** 2 + a.vz[j] ** 2; }
    }
    out[k] = { v2: sum / n * 1e12, odd: s.e.n - s.h.n - dope };
  }
  return out;
}).then(async (r) => { for (let k = 0; k < 16; k++) claims.push(await measure(page, { dope: -240, V: 0.4, B: 0.5 }, 690)); return r; });
const [heat, [pure, low, high, back], [n300, p300, n360, hot, n270], [hallN, hallP]] = await Promise.all([
  still,
  (async () => { const o = []; for (const [T, V, t] of [[300, 0.2, 3000], [280, 0.2, 3000], [370, 0.2, 1200], [330, 0.2, 2000]]) o.push(await measure(b, { T, V }, t)); return o; })(),
  (async () => { const o = []; for (const [cfg, t] of [[{ dope: 240, V: 0.2 }, 5000], [{ dope: -240, V: -0.3 }, 6000], [{ dope: 240, V: 0.4, T: 360 }, 1200], [{ dope: 240, V: 1 }, 1000], [{ dope: 240, V: 0.2, T: 270 }, 5000]]) o.push(await measure(c, cfg, t)); return o; })(),
  (async () => { const o = []; for (const [cfg, t] of [[{ dope: 240, V: 0.2, B: 0.5 }, 12000], [{ dope: -240, V: 0.4, B: 0.5 }, 16000]]) o.push(await measure(d, cfg, t)); return o; })(),
]);
const spent = ((Date.now() - t0) / 1000).toFixed(0);

// ── The crowd at rest ───────────────────────────────────────────────────
{
  // 60 trials a quarter as long: 1.0003 ± 0.0046 and 1.0004 ± 0.0036, so ± 0.0023 here.
  const r = ['e', 'h'].map((k, i) => heat[k].v2 * [E, H][i].m * m0 / (3 * kB * 300));
  chk('with no battery the carriers hold 3/2 kT each, to 1.2%', r.every((v) => near(v, 1, 0.012)), r.map((v) => v.toFixed(4)).join(' '));
  chk('and there are as many more electrons than holes as there are donors, exactly', heat.e.odd === 0 && heat.h.odd === 0, `${heat.e.odd} ${heat.h.odd}`);
}
// ── The balance ─────────────────────────────────────────────────────────
{
  // sd 0.014 pure, 0.016 doped.
  const all = [[pure, 300], [low, 280], [high, 370], [n300, 300], [p300, 300], [n360, 360]].map(([r, T]) => r.np / ni2(T));
  chk('n·p = ni² in pure and in doped germanium, from 280 to 370 K, to 8%', all.every((v) => near(v, 1, 0.08)), all.map((v) => v.toFixed(3)).join(' '));
  chk('which is why N-type has a tenth of the holes a pure piece has', n300.p < 0.16 * pure.p && near(n300.n, count(240, 300)[0], 0.01), `${n300.p.toFixed(1)} against ${pure.p.toFixed(1)}`);
  chk('pairs come as often in the doped pieces as they go, and no oftener than in the pure one',
      near(n300.born / n300.t, n300.met / n300.t, 0.03) && near(n300.born / n300.t, pure.born / pure.t / 9, 0.06), `${(n300.born / n300.t).toFixed(2)} and ${(pure.born / pure.t / 9).toFixed(2)} a picosecond`);
}
// ── Drifting ────────────────────────────────────────────────────────────
{
  // The field's warming takes 2% off at 0.2 V, for holes at 0.3. sd 0.007 for the electrons, 0.010 for the holes.
  const r = [n300.muE / mu(E, 300), p300.muH / mu(H, 300)];
  chk('electrons and holes drift at 4ql/3√(2πmkT), less 2% for being warmed, to 4%', r.every((v) => near(v, 0.98, 0.04)), r.map((v) => v.toFixed(3)).join(' '));
  chk('so 60 degrees hotter they are three quarters as mobile', near(n360.muE / n300.muE, (300 / 360) ** 1.5, 0.07), `${(n360.muE / n300.muE).toFixed(3)} for ${((300 / 360) ** 1.5).toFixed(3)}`);
  chk('and warming doped germanium from 270 K at first makes it conduct worse: more collisions, no more carriers', near(n270.sigma / n300.sigma, sigma(240, 270) / sigma(240, 300), 0.055) && n270.sigma > 1.05 * n300.sigma,
      `${n270.sigma.toFixed(4)} then ${n300.sigma.toFixed(4)} S/cm`);
  // Mean 1.016, sd 0.013: the warmed crowd wanders a little further.
  const kT = n300.D / n300.muE / (kB * 300 / q);
  chk('they wander as they drift: D/μ = kT/q, to 7%', near(kT, 1, 0.07), `${kT.toFixed(3)} of kT/q over ${n300.races} races`);
  chk('the crowd carries the same current across the end of the piece as it induces on the way', near(-q * hot.crossed[0] / hot.t * 1e12, hot.I, 0.02), pct(-q * hot.crossed[0] / hot.t * 1e12, hot.I));
}
// ── Conducting ──────────────────────────────────────────────────────────
{
  chk('pure germanium has its 47 Ω·cm at 300 K, to 8%', near(1 / pure.sigma, 47, 0.08), `${(1 / pure.sigma).toFixed(1)} Ω·cm`);
  const all = [[pure, 0, 300], [n300, 240, 300], [p300, -240, 300], [high, 0, 370]].map(([r, k, T]) => r.sigma / sigma(k, T));
  chk('and pure or doped, cold or hot, σ = q(nμ + pμ)', all.every((v) => near(v, 0.98, 0.06)), all.map((v) => v.toFixed(3)).join(' '));
  chk('the current turns round with the battery', n300.I > 0 && p300.I < 0, `${n300.I} ${p300.I}`);
  // 14 trials: 8.63 ± 0.12 times the current at a tenth of the voltage, that is 4.38 ± 0.05 at a fifth.
  chk("five times the voltage is not five times the current: past half a volt the field heats them and Ohm's law fails", hot.I / n300.I > 4 && hot.I / n300.I < 4.75, `${(hot.I / n300.I).toFixed(2)} times`);
  // 28 trials: 0.7881 ± 0.0022, high by what the warming does to the cold end.
  const g = await page.evaluate((p) => window.__semi.gapFrom(p), [low, pure, back, high]);
  chk('the slope of ln σ against 1/T gives the gap back, 0.785 eV to 0.013', Math.abs(g.gap - 0.785) < 0.013 && g.error < 0.004, `${g.gap.toFixed(4)} ± ${g.error.toFixed(4)}`);
  const few = await page.evaluate((p) => window.__semi.gapFrom(p), [pure, back, high]);
  chk('and three temperatures are not enough to say', few === null, JSON.stringify(few));
  const other = await page.evaluate(([k, Q]) => window.__semi.gapFrom([280, 300, 330, 370].map((T) => ({ T, sigma: 7 * Math.exp(-0.4 * Q / (2 * k * T)), dsigma: 1e-6 }))), [kB, q]);
  chk('a material with another gap would give another: 0.4 eV read as 0.4', Math.abs(other.gap - 0.4) < 1e-6, `${other.gap}`);
}
// ── The magnet ──────────────────────────────────────────────────────────
{
  const want = [hallN, hallP].map((r) => hall(r.n, r.p, 300, 0.5, r.I));
  chk('N-type charges its lower edge negative and P-type positive, with the current the same way', hallN.hall < 0 && hallP.hall > 0 && hallN.I > 0 && hallP.I > 0,
      `${(hallN.hall * 1000).toFixed(2)} and ${(hallP.hall * 1000).toFixed(2)} mV`);
  chk("the electrons' Hall voltage is the one the integral gives, to 9%", near(hallN.hall, want[0], 0.09), `${pct(hallN.hall, want[0])} of ${(want[0] * 1000).toFixed(2)} mV`);
  chk("and the holes', to 15%", near(hallP.hall, want[1], 0.15), `${pct(hallP.hall, want[1])} of ${(want[1] * 1000).toFixed(2)} mV`);
  chk('with no magnet there is none', n300.hall === 0, `${n300.hall}`);
  // The edges remember themselves for 23 ps. Sixteen short readings scatter as
  // widely as each says it might, 1.15 times in 160 trials; taking neighbouring
  // blocks for strangers, each claims less than half of it.
  const m = claims.reduce((s, r) => s + r.hall, 0) / 16, scatter = Math.sqrt(claims.reduce((s, r) => s + (r.hall - m) ** 2, 0) / 15), said = Math.sqrt(claims.reduce((s, r) => s + r.dhall ** 2, 0) / 16);
  chk('and a reading is as uncertain as it says it is', said > 0.62 * scatter && said < 2.6 * scatter, `says ${(said * 1000).toFixed(2)} mV, scatters by ${(scatter * 1000).toFixed(2)}`);
}
{
  const src = fs.readFileSync(path.join(ROOT, 'experiments/semiconductor.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*$/gm, '');
  const engine = src.slice(src.indexOf('const FIELDS ='), src.indexOf('function tally('));
  chk('nothing that moves, makes or loses a carrier asks the books', /function fly\(/.test(engine) && /function pairs\(/.test(engine) && /function step\(/.test(engine) && !/\b(book|ideal)\b/.test(engine),
      `${engine.length} characters; ${(engine.match(/.*\b(?:book|ideal)\b.*/) || ['none'])[0].trim()}`);
  const again = await measure(b, { dope: 240, V: 0.2 }, 300), once = await measure(b, { dope: 240, V: 0.2 }, 300);
  chk('and two runs of one setting differ in all they report, because they are runs', ['I', 'np', 'muE', 'muH', 'D', 'sigma'].every((k) => again[k] !== once[k]) && Math.abs(again.I / once.I - 1) < 0.2,
      ['I', 'np', 'muE', 'muH', 'D', 'sigma'].map((k) => `${k} ${again[k].toPrecision(3)} ${once[k].toPrecision(3)}`).join(', '));
}

// ── The page ────────────────────────────────────────────────────────────
const drag = (p, id, v) => p.$eval(`#${id}`, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(v));
const nums = (s) => (s.replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) || []).map(Number);
// Three readers at once: one at the controls, one heating the pieces on a slow
// machine, and one who has asked for no motion.
const controls = async () => {
  {
    const s = await page.evaluate(() => window.__semi.read());
    chk('it opens at room temperature with 0.2 V across three pieces', s.T === 300 && s.V === 0.2 && s.B === 0 && s.shown.map((x) => x.dope).join() === '0,240,-240', JSON.stringify([s.T, s.V, s.B]));
  }
  {
    // Give the twins their time at once, and hold the panel to what they found.
    const r = await page.evaluate(() => ({ m: window.__semi.settle(900).twins, t: window.__semi.text() }));
    const I = nums(r.t.current), mE = nums(r.t['mu-e']), mH = nums(r.t['mu-h']), np = nums(r.t.np), kT = nums(r.t.einstein), bad = [];
    if (!I.every((v, k) => Math.abs(v - r.m[k].I * 1e6) < 0.02 * Math.abs(v) + 0.002)) bad.push(`current ${r.t.current}`);
    if (Math.abs(mE[0] - r.m[1].muE) > 0.02 * mE[0] || Math.abs(mE[1] - mu(E, 300)) > 1) bad.push(`electrons ${r.t['mu-e']}`);
    if (Math.abs(mH[0] - r.m[2].muH) > 0.03 * mH[0] || Math.abs(mH[1] - mu(H, 300)) > 1) bad.push(`holes ${r.t['mu-h']}`);
    if (!np.every((v, k) => Math.abs(v - r.m[k].np / ni2(300)) < 0.04)) bad.push(`np ${r.t.np}`);
    if (Math.abs(kT[1] - 25.9) > 0.05 || Math.abs(kT[0] / (1000 * r.m[1].D / r.m[1].muE * 1) - 1) > 0.05) bad.push(`kT/q ${r.t.einstein}`);
    chk('the panel says what the twins hold', bad.length === 0, bad.join(' | '));
    chk('and shows a gap only once there is a slope, a Hall voltage only with a magnet', /^—/.test(r.t.gap) && r.t.hall === '—' && r.t['hall-n'] === '—', `${r.t.gap} ${r.t.hall} ${r.t['hall-n']}`);
  }
  {
    // The one the reader watches: hotter, and pairs fill it.
    const was = await page.evaluate(() => window.__semi.read().shown);
    await drag(page, 'speed', 1.7);
    await drag(page, 'temperature', 350);
    await page.waitForFunction(() => window.__semi.read().shown[0].n > 180, null, { timeout: 150000 });
    const now = await page.evaluate(() => window.__semi.read().shown);
    chk('heat fills the visible pure piece with pairs, and every piece keeps its count of dopants', now[0].n > 180 && was[0].n < 60 && now.every((s) => s.n - s.p === s.dope), `${was[0].n} then ${now[0].n}`);
    await page.click('#reset-btn');
    const s = await page.evaluate(() => window.__semi.read());
    chk('Reset cools them down again', s.T === 300 && s.speed < 5.1 && s.shown[0].n < 60, `${s.T} K, ${s.shown[0].n}`);
    await drag(page, 'doping', 40);
    chk('the dopants slider sets both doped pieces', await page.evaluate(() => window.__semi.read().shown.map((x) => x.dope).join()) === '0,40,-40');
    await page.click('#reverse-btn');
    chk('Reverse turns the battery round', await page.evaluate(() => window.__semi.read().V) === -0.2 && (await page.textContent('#voltage-value')) === '−0.20');
    await drag(page, 'voltage', 0.4); await drag(page, 'doping', 240); await drag(page, 'magnet', 0.5);
    const t = await page.evaluate(() => { window.__semi.settle(900); return window.__semi.text(); }), h = nums(t.hall), [n, dn, p, dp] = nums(t['hall-n']);
    // 2.03 of each were put in. The formula it uses has one kind of carrier and
    // a weak magnet, which reads the electrons 8% high here and the holes 15%.
    chk('with the magnet on it names the carriers by sign and counts them', h[1] < 0 && h[2] > 0 && Math.abs(-n - 2.19) < 4 * dn + 0.1 && Math.abs(p - 2.33) < 4 * dp + 0.1, `${t.hall} | ${t['hall-n']}`);
    await page.evaluate(() => { document.getElementById('voltage').value = 0.2; document.getElementById('voltage').dispatchEvent(new Event('input')); });
    const hasty = await page.evaluate(() => window.__semi.settle(0).twins.map((r) => r.time)), fill = (k) => 16 * 8.8541878128e-12 / (100 * sigma(k, 300)) * 1e12;
    chk('asked in a hurry, a Hall voltage still waits for thirty time constants of its own edges', [0, 240, -240].every((k, i) => hasty[i] > 29.9 * fill(k)), `${hasty.map((v) => v.toFixed(0))} ps`);
    // Fresh twins with nearly everything still to learn, or there would be nothing to hold.
    await drag(page, 'magnet', 0);
    await page.waitForFunction(() => !window.__semi.text().current.includes('—'), null, { timeout: 150000 });
    await page.click('#pause-btn');
    await page.waitForTimeout(200);
    const held = () => page.evaluate(() => JSON.stringify([window.__semi.read().shown.map((s) => s.t), window.__semi.text()])), a = await held();
    await page.waitForTimeout(500);
    chk('Pause stops the picture, figures and all', await held() === a, a);
    // Heating waits too, instead of running through its stops with nothing read.
    await page.click('#pause-btn'); await page.click('#sweep-btn'); await page.click('#pause-btn');
    const stop = await page.evaluate(() => window.__semi.read().sweep);
    await page.waitForTimeout(500);
    chk('and a heating run waits where it was', await page.evaluate(() => window.__semi.read().sweep) === stop && stop !== null, `${stop}`);
  }
  {
    const titles = [];
    for (const l of ['ko', 'zh', 'en']) { await lang(page, l); titles.push((await page.textContent('h1')).trim()); }
    chk('the title reads in three languages', new Set(titles).size === 3 && /반도체/.test(titles[0]) && /半导体/.test(titles[1]), titles.join(' | '));
  }
};
const heating = async () => {
  // On a machine four times slower. The twins are given milliseconds, and what
  // came out of the hot doped ones in theirs used to be too little to plot.
    await drag(b, 'temperature', 320);
  const slow = await b.context().newCDPSession(page);
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await b.click('#sweep-btn');
  await b.waitForFunction(() => window.__semi.read().sweep === null && window.__semi.points()[0].length >= 10, null, { timeout: 150000 });
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const r = await b.evaluate(() => ({ T: window.__semi.read().T, p: window.__semi.points(), t: window.__semi.text().gap }));
  const stops = '280,290,300,310,320,330,340,350,360,370', all = r.p.every((k) => k.map((s) => s.T).join() === stops);
  chk('heating stops at ten temperatures, measures all three pieces at each and comes back to the one it left', r.T === 320 && all, `${r.T} K, ${r.p.map((k) => k.length)}`);
  // One sweep is good to 0.006, and to twice that on a machine this slow.
  chk('and the panel reads the gap off it, with its error', Math.abs(nums(r.t)[0] - 0.789) < 4.5 * nums(r.t)[1] && nums(r.t)[1] < 0.025 && nums(r.t)[2] === 0.785, r.t);
  const at = (k, T) => (r.p[k].find((s) => s.T === T) || { sigma: NaN }).sigma;
  chk('cold, the doped pieces conduct ten times better than the pure one; hot, all three are alike', at(1, 280) > 12 * at(0, 280) && at(2, 280) > 6 * at(0, 280) && at(1, 370) < 1.35 * at(0, 370),
      `${(at(1, 280) / at(0, 280)).toFixed(1)} and ${(at(1, 370) / at(0, 370)).toFixed(2)} times`);
  const [dl] = await Promise.all([b.waitForEvent('download'), b.click('#csv-btn')]);
  const text = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, ''), rows = text.trim().split(/\r?\n/).filter((l) => !l.startsWith('#'));
  chk('the file has all ten and the gap', rows.length === 11 && rows[1].startsWith('280,') && rows[1].split(',').length === 7 && /band_gap_eV/.test(text), `${rows.length} rows: ${rows[1]}`);
  await drag(b, 'doping', 120);
  chk('new doped pieces start new curves, and the pure one keeps its own', await b.evaluate(() => { const [a, b, c] = window.__semi.points(); return a.length === 10 && b.length <= 1 && c.length <= 1; }));
  await b.click('#reset-btn');
  chk('Reset clears the chart', await b.evaluate(() => window.__semi.points().every((p) => p.length <= 1)));
};
const stillness = async () => {
  const calm = await open({ reducedMotion: 'reduce' }), start = await calm.evaluate(() => window.__semi.read().shown.map((s) => s.t));
  await calm.waitForFunction(() => window.__semi.read().done, null, { timeout: 150000 });
  const shot = () => calm.evaluate(() => JSON.stringify([window.__semi.read().shown.map((s) => s.t), window.__semi.text(), window.__semi.read().twins.map((r) => r.time)]));
  await calm.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const a = await shot(); await calm.waitForTimeout(700);
  chk('for a reader who asked for no motion the instruments are read and then nothing moves', a === await shot() && JSON.parse(a)[0].join() === start.join() && !/"current":"—/.test(a), a);
  await calm.context().close();
};
await Promise.all([controls(), heating(), stillness()]);
chk('nothing was thrown on the way', errs.length === 0, errs.slice(0, 2).join(' | '));

await finish(`Semiconductors (${spent} s of crystals)`);
