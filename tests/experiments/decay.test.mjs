/*
 * Radioactive decay.
 *
 * Each nucleus is rolled independently every sub-step and the survivors are
 * *counted*; N₀·2^(−t/T½) is drawn beside them for comparison and is never
 * read back. So the thing to check is that the count follows the law without
 * having been told it — and that means checking it the way you would check a
 * real counting experiment, against the binomial spread of the number of
 * survivors rather than against a tolerance somebody picked.
 *
 * One sample of 600 nuclei knows its own half-life to 4.5% and no better. That
 * was what this suite asked of it, several times over, with bounds that luck
 * alone went past in 1.5% of runs (40 000 suites, simulated). So the page is
 * watched running once, which is what a reader does, and everything that needs
 * precision is asked of 1200 samples taken with the page's own step.
 */
import { browser, chk, url, finish, lang } from '../lib/harness.mjs';

const B = url('experiments/decay.html');
const page = await browser.newPage({ viewport: { width: 1200, height: 1000 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push('PE: ' + e.message));
await page.goto(B, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
chk('page loads without console errors', errs.length === 0, errs.slice(0, 2).join(' | '));

const setV = (id, v) => page.$eval('#' + id, (el, val) => {
  el.value = String(val);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}, v);
const txt = (id) => page.evaluate((i) => document.getElementById(i)?.textContent.trim(), id);

/** Let the page run by itself, and note the count as it goes, for `halves` half-lives. */
const watch = (halves, every = 90) => page.evaluate(async ([halves, step]) => {
  const D = window.__decay;
  D.reset();
  D.setRunning(true);
  const out = [];
  const t0 = performance.now();
  while (D.time() < halves * D.halfLife() && performance.now() - t0 < 30000) {
    await new Promise((ok) => setTimeout(ok, step));
    out.push({ t: D.time(), alive: D.alive(), total: D.total(),
               pred: D.predicted(), T: D.halfLife() });
  }
  D.setRunning(false);
  return out;
}, [halves, every]);

const nearest = (trace, t) =>
  trace.reduce((b, q) => (Math.abs(q.t - t) < Math.abs(b.t - t) ? q : b));
const MARKS = [0.5, 1, 1.5, 2, 3, 4];
/** How far a count of survivors lies from `of` coins that each come up with `p`. */
const zOf = (count, of, p) => (count - of * p) / Math.sqrt(of * p * (1 - p));

// ── The page, running ────────────────────────────────────────────────
{
  await setV('count', 600); await setV('halflife', 2); await setV('rate', 4);
  await page.waitForTimeout(200);
  const trace = await watch(4.3);
  const N0 = trace[0].total, T = trace[0].T;

  const rows = [];
  for (const k of MARKS) {
    const q = nearest(trace, k * T);
    if (Math.abs(q.t - k * T) > 0.35 * T) continue;
    const p = Math.pow(2, -q.t / T);
    rows.push({ k, alive: q.alive, mu: N0 * p, sd: Math.sqrt(N0 * p * (1 - p)), z: zOf(q.alive, N0, p) });
  }
  const worst = Math.max(...rows.map((r) => Math.abs(r.z)));
  chk(`the counted survivors track N₀·2^(−t/T½) over ${rows.length} half-life marks`,
      rows.length >= 5 && worst < 4.5,
      rows.map((r) => `${r.k}·T½: ${r.alive} vs ${r.mu.toFixed(0)}±${r.sd.toFixed(0)} (z=${r.z.toFixed(2)})`).join(', '));

  // The curve the page draws is the comparison, so it must be the law itself.
  const drift = Math.max(...trace.map((q) =>
    Math.abs(q.pred - q.total * Math.pow(2, -q.t / q.T))));
  chk('the drawn prediction is exactly N₀·2^(−t/T½)', drift < 1e-9,
      `worst |Δ| = ${drift.toExponential(2)} over ${trace.length} samples`);
}

// ── Twelve hundred samples ───────────────────────────────────────────
{
  /*
   * Four hundred samples of 600 nuclei at each of three settings of the dial,
   * each followed for four half-lives in steps of a twentieth of one.
   *
   * The bounds are sized from what the counting itself scatters. Of 720 000
   * nuclei a z is a z, and 4.5 of them is one false alarm in 150 000. A sample
   * puts its half-life 4.5% out, so four hundred of them put it 0.225% out and
   * the three settings together 0.130%, both measured over 45 repetitions of
   * this block, and the bounds below are 4.4 and 4.6 of those. The one sample
   * a setting used to get was held to 14%.
   */
  const RUNS = 400, STEPS = 80, PER = STEPS / 4, DIALS = [1, 3, 6];
  await setV('count', 600); await setV('rate', 4);
  const sets = [];
  for (const T of DIALS) {
    await setV('halflife', T);
    sets.push(await page.evaluate(([runs, steps, per]) => {
      const D = window.__decay, dt = D.halfLife() / per / D.params().rate;
      const out = [];
      for (let r = 0; r < runs; r++) {
        D.reset();
        const n = [D.alive()], t = [D.time()];
        for (let i = 0; i < steps; i++) { D.advance(dt); n.push(D.alive()); t.push(D.time()); }
        out.push({ n, t });
      }
      D.reset();
      return { T: D.halfLife(), N0: D.total(), out };
    }, [RUNS, STEPS, PER]));
  }
  const all = sets.flatMap((s) => s.out.map((q) => ({ ...q, T: s.T })));
  const at = (k) => all.reduce((sum, q) => sum + q.n[Math.round(k * PER)], 0);
  const every = all.length * sets[0].N0;
  // The clock has to say what the steps were, or a mark is not where it is taken to be.
  const late = Math.max(...all.map((q) => Math.abs(q.t[STEPS] / q.T - 4)));

  const marks = MARKS.map((k) => ({ k, n: at(k), z: zOf(at(k), every, Math.pow(2, -k)) }));
  chk(`of ${every} nuclei, 2^(−t/T½) are left at every mark`,
      late < 1e-9 && marks.every((m) => Math.abs(m.z) < 4.5),
      marks.map((m) => `${m.k}·T½: ${(100 * m.n / every).toFixed(2)}% vs ${(100 * Math.pow(2, -m.k)).toFixed(2)}% (z=${m.z.toFixed(2)})`).join(', '));

  // The clean statement of a half-life: whatever is left at the start of one,
  // half of it is gone by the end, however long it has already been sitting there.
  const windows = [0, 1, 2, 3].map((k) => ({ k, from: at(k), to: at(k + 1), z: zOf(at(k + 1), at(k), 0.5) }));
  chk('what survives depends only on how long you waited',
      windows.every((w) => Math.abs(w.z) < 4.5),
      windows.map((w) => `${w.from}→${w.to}: ${(w.to / w.from).toFixed(4)} (z=${w.z.toFixed(2)})`).join(', '));

  // A page that printed the law would pass everything above. Coins disagree with
  // one another, by √(N₀/4) after one half-life, and a formula does not.
  const once = all.map((q) => q.n[PER]), mean = once.reduce((s, v) => s + v, 0) / once.length;
  const spread = Math.sqrt(once.reduce((s, v) => s + (v - mean) ** 2, 0) / (once.length - 1));
  const coins = Math.sqrt(sets[0].N0 / 4);
  chk('and two samples differ by as much as so many coins would',
      Math.abs(spread / coins - 1) < 0.1,
      `σ after one half-life ${spread.toFixed(2)}, coins ${coins.toFixed(2)}, over ${once.length} samples`);

  /** Where one sample passes `target`, interpolated in log(alive): the straight line for a decay. */
  const crossing = (q, target) => {
    const i = q.n.findIndex((n) => n <= target);
    if (i < 1) return null;
    const f = Math.log(q.n[i - 1] / target) / Math.log(q.n[i - 1] / Math.max(q.n[i], 0.5));
    return q.t[i - 1] + f * (q.t[i] - q.t[i - 1]);
  };
  // The k-th halving should come at k half-lives, so a sample gives three answers.
  const dials = sets.map((s, i) => {
    const est = s.out.flatMap((q) => [1, 2, 3].map((k) => ({ k, at: crossing(q, s.N0 / Math.pow(2, k)) })))
      .filter((e) => e.at !== null).map((e) => e.at / e.k);
    return { set: DIALS[i], n: est.length, measured: est.reduce((sum, v) => sum + v, 0) / est.length };
  });
  const detail = dials.map((d) => `set ${d.set} → ${d.measured.toFixed(4)} `
    + `(${((d.measured / d.set - 1) * 100).toFixed(2)}%, ${d.n} crossings)`).join(', ');
  chk('the time the count actually takes to halve is the half-life on the slider',
      dials.every((d) => d.n >= 3 * RUNS - 5 && Math.abs(d.measured / d.set - 1) < 0.01),
      detail);

  // Noise moves the three dials independently. A half-life that is wrong, by a
  // mis-scaled step or a rate in place of a chance, moves all three one way.
  const lean = dials.reduce((s, d) => s + d.measured / d.set - 1, 0) / dials.length;
  chk('and the three dials do not lean together, which is what a wrong one would do',
      Math.abs(lean) < 0.006, `mean error ${(lean * 100).toFixed(2)}%`);
}

// ── The live page ────────────────────────────────────────────────────
{
  await setV('count', 300); await setV('halflife', 3); await setV('rate', 2);
  await page.evaluate(() => window.__decay.reset());
  await page.waitForTimeout(300);
  const start = await page.evaluate(() => ({
    alive: window.__decay.alive(), total: window.__decay.total(), t: window.__decay.time(),
  }));
  chk('Reset puts every nucleus back and stops the clock',
      start.alive === 300 && start.total === 300 && start.t === 0, JSON.stringify(start));

  await watch(2);
  const live = await page.evaluate(() => ({
    alive: window.__decay.alive(),
    shown: [...document.querySelectorAll('.readout .num')].map((n) => n.textContent.trim()),
  }));
  chk('and a readout carries the counted survivors',
      live.shown.some((s) => s.replace(/[^0-9]/g, '') === String(live.alive)),
      `alive ${live.alive}, readouts ${live.shown.join(' | ')}`);
}

// ── Controls ─────────────────────────────────────────────────────────
{
  await page.goto(B, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const sig = async () => {
    await page.waitForTimeout(150);
    return page.evaluate(() => {
      const D = window.__decay;
      return JSON.stringify([D.total(), D.halfLife(), D.params(),
        document.getElementById('count-value')?.textContent,
        document.getElementById('halflife-value')?.textContent,
        document.getElementById('rate-value')?.textContent]);
    });
  };
  const dead = [];
  let before = await sig();
  for (const [name, id, v] of [['count', 'count', 450], ['halflife', 'halflife', 7], ['rate', 'rate', 3]]) {
    await setV(id, v);
    await page.evaluate(() => window.__decay.reset());
    const after = await sig();
    if (after === before) dead.push(name);
    before = after;
  }
  chk('every control changes the model it claims to', dead.length === 0, dead.join(','));
}

// ── Chrome ───────────────────────────────────────────────────────────
{
  const h1 = () => page.evaluate(() => document.querySelector('h1').textContent.trim());
  const en = await h1();
  await lang(page, 'ko');
  const ko = await h1();
  await lang(page, 'zh');
  const zh = await h1();
  await lang(page, 'en');
  chk('title translates en/ko/zh and returns', en !== ko && ko !== zh && (await h1()) === en,
      `${en} / ${ko} / ${zh}`);

  const unresolved = await page.evaluate(() => [...document.querySelectorAll('[data-i18n]')]
    .filter((el) => el.textContent.trim() === el.dataset.i18n).map((el) => el.dataset.i18n));
  chk('every data-i18n key resolves', unresolved.length === 0, unresolved.slice(0, 4).join(', '));

  chk('the page badges itself as measured and verified',
      await page.$('.method-tag[data-method="measured"]') !== null
      && await page.$('.method-verified') !== null);

  chk('no console errors after the whole run', errs.length === 0, errs.slice(0, 3).join(' | '));

  for (const w of [320, 390, 768]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    const over = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    chk(`no horizontal overflow at ${w}px`, over <= 1, `${over}px`);
  }
}

await finish('decay');
