/*
 * Ideal gas — pressure as bookkeeping.
 *
 * Nothing here evaluates PV = NkT. Every wall bounce deposits an impulse and
 * those are summed over a rolling window and divided by (time × wall length);
 * that sum IS the measured pressure, and N·T/A is printed beside it.
 *
 * So the checks are the gas laws themselves, measured: P against N, against T,
 * and against 1/A. Those are the strong ones, because a page that had simply
 * been drawing N·T/A would pass them trivially — which is why they come with
 * two others that would not have. One holds the geometry: the box the impulse
 * is divided by has to be the box the particles are actually in, and it was
 * not, which read as a piston-dependent 2.6–10% "effect". The other holds
 * equipartition: with a global thermostat and no particle interactions there
 * was nothing to move energy between x and y, so whatever imbalance the
 * initial draw produced was frozen for the run and the pressure sat a stable
 * 11% off. Diffuse thermal walls fixed that, and the check is that the two
 * axes actually exchange — not that they happen to be equal right now.
 *
 * A pressure window is 0.4 s of gas, and forty of them, which is what sixteen
 * seconds of watching buys, know the pressure to 2 to 4%. Bounds of 15 and 20%
 * stood round that, and behind them the page read up to 3% low for as long as
 * it had been there: a bounce cost a particle the rest of its step, so the gas
 * pushed less where the walls were close and less again on a slow screen. The
 * page's own step behind the hook does four thousand windows in half a
 * second. Hence 3% and 1% below, and a check on the frame rate itself.
 */
import { browser, chk, url, finish, lang } from '../lib/harness.mjs';

const B = url('experiments/gas.html');
const page = await browser.newPage({ viewport: { width: 1200, height: 1000 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push('PE: ' + e.message));
await page.goto(B, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
chk('page loads without console errors', errs.length === 0, errs.slice(0, 2).join(' | '));

const setV = (id, v) => page.$eval('#' + id, (el, val) => {
  el.value = String(val);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}, v);

/**
 * Four thousand pressure windows at one setting, by the page's own step, from a
 * gas that is already at home there. `hz` is the frame rate the step stands for.
 */
const sample = (cfg, windows = 4000, hz = 60) => page.evaluate(([cfg, want, hz]) => {
  const g = window.__gas;
  g.setRunning(false);
  for (const [id, v] of Object.entries(cfg)) {
    const el = document.getElementById(id);
    el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  g.fresh();
  for (let i = 0; i < 4 * hz; i++) g.advance(1 / hz);
  let P = 0, kT = 0;
  const imbalance = [];
  for (let k = 0; k < want; k++) {
    for (const was = g.windows(); g.windows() === was;) g.advance(1 / hz);
    P += g.measuredPressure();
    let sx = 0, sy = 0;
    for (const q of g.particles()) { sx += q.vx * q.vx; sy += q.vy * q.vy; }
    imbalance.push((sx - sy) / (sx + sy));
    kT += (sx + sy) / (2 * g.count() * 25);
  }
  return { P: P / want, ideal: g.predictedPressure(), area: g.area(), n: g.count(), imbalance, kT: kT / want };
}, [cfg, windows, hz]);

/** The page running by itself, until it has closed so many windows. */
async function watch(cfg, windows) {
  for (const [k, v] of Object.entries(cfg)) await setV(k, v);
  const from = await page.evaluate(() => { window.__gas.setRunning(true); return window.__gas.windows(); });
  await page.waitForFunction((w) => window.__gas.windows() >= w, from + windows, { timeout: 60000 });
}

const fit = (xs, ys) => {
  const lx = xs.map(Math.log), ly = ys.map(Math.log);
  const mx = lx.reduce((a, b) => a + b) / lx.length;
  const my = ly.reduce((a, b) => a + b) / ly.length;
  let n = 0, d = 0;
  for (let i = 0; i < lx.length; i++) { n += (lx[i] - mx) * (ly[i] - my); d += (lx[i] - mx) ** 2; }
  return n / d;
};

// ── The gas laws, measured off the impulse tally ─────────────────────
const all = [];
{
  const rows = [];
  for (const N of [60, 140, 240]) rows.push({ x: N, ...(await sample({ temp: 300, volume: 80, count: N })) });
  all.push(...rows);
  const e = fit(rows.map((r) => r.x), rows.map((r) => r.P));
  chk('pressure is proportional to how many particles are in the box',
      Math.abs(e - 1) < 0.03,
      `P ∝ N^${e.toFixed(3)} — ${rows.map((r) => `${r.n}:${r.P.toFixed(3)}`).join(' ')}`);
}
{
  const rows = [];
  for (const T of [150, 350, 600]) rows.push({ x: T, ...(await sample({ temp: T, volume: 80, count: 160 })) });
  all.push(...rows);
  const e = fit(rows.map((r) => r.x), rows.map((r) => r.P));
  chk('and to the temperature the walls hold them at',
      Math.abs(e - 1) < 0.03,
      `P ∝ T^${e.toFixed(3)} — ${rows.map((r) => `${r.x}:${r.P.toFixed(3)}`).join(' ')}`);
}
{
  const rows = [];
  for (const V of [35, 60, 100]) rows.push({ x: V, ...(await sample({ temp: 300, volume: V, count: 160 })) });
  all.push(...rows);
  const e = fit(rows.map((r) => r.area), rows.map((r) => r.P));
  chk('and inversely to the area the piston leaves them — Boyle, counted out of the bounces',
      Math.abs(e + 1) < 0.03,
      `P ∝ A^${e.toFixed(3)} — ${rows.map((r) => `${Math.round(r.area)}:${r.P.toFixed(3)}`).join(' ')}`);
}
{
  const off = all.map((r) => r.P / r.ideal);
  const worst = Math.max(...off.map((v) => Math.abs(v - 1)));
  const mean = off.reduce((a, b) => a + b) / off.length;
  // Over thirty trials a setting scattered by 0.25 to 0.5%, so the mean of nine by 0.15%.
  chk(`and the tally sits on N·T/A at every one of the ${all.length} settings`,
      worst < 0.03, `worst ${(worst * 100).toFixed(2)}% off, mean ratio ${mean.toFixed(4)}`);
  chk('with no lean left in it once the nine are averaged',
      Math.abs(mean - 1) < 0.01, `mean measured/ideal = ${mean.toFixed(4)}`);
}
{
  // Where the walls are closest and the gas is hottest, at half the frames.
  // 0.3% high, give or take 0.1. It read 2.9% low while a bounce cost the rest of a step.
  const slow = await sample({ temp: 600, volume: 30, count: 160 }, 12000, 30);
  chk('and a screen that draws half as many frames has the same pressure',
      Math.abs(slow.P / slow.ideal - 1) < 0.01, `measured/ideal = ${(slow.P / slow.ideal).toFixed(4)} at 30 frames a second`);
}

// ── The box the impulse is divided by is the box the gas is in ───────
{
  // Deterministic, no statistics: the particles turn around at R from each
  // wall, so the extremes they reach have to bound exactly the area the
  // prediction is computed over. Dividing by the drawn box instead put a
  // piston-dependent 2.6–10% into the reading and it looked like physics.
  const r = await page.evaluate(() => {
    const g = window.__gas;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 6000; i++) {
      g.advance(1 / 60);
      for (const q of g.particles()) {
        if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x;
        if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y;
      }
    }
    return { span: (x1 - x0) * (y1 - y0), area: g.area() };
  });
  chk('the area the prediction uses is the area the particles reach',
      Math.abs(r.span / r.area - 1) < 0.005,
      `centres span ${Math.round(r.span)}, prediction uses ${Math.round(r.area)}`);
}

// ── The walls do the thermalising ────────────────────────────────────
{
  const r = await sample({ temp: 400, volume: 80, count: 200 });
  // Good to 0.2%. Fifteen windows gave 4%, and 370 for 400 was an ordinary draw.
  chk('the gas comes out at the temperature on the dial',
      Math.abs(r.kT / 400 - 1) < 0.02, `set 400, measured ${r.kT.toFixed(1)}`);

  // The point of the diffuse walls: they are the only thing coupling x to y.
  // A frozen imbalance is constant to the last bit; an exchanging one moves.
  const imb = r.imbalance;
  const mean = imb.reduce((a, b) => a + b) / imb.length;
  const sd = Math.sqrt(imb.reduce((a, b) => a + (b - mean) ** 2, 0) / imb.length);
  chk('the two axes exchange energy rather than keeping whatever the first draw gave them',
      sd > 1e-2 && Math.abs(mean) < 0.03,
      `imbalance drifts by ${(sd * 100).toFixed(2)}% about a mean of ${(mean * 100).toFixed(2)}%`);
}

// ── The speeds are Maxwell–Boltzmann ─────────────────────────────────
{
  await sample({ temp: 300, volume: 90, count: 240 }, 1);
  const r = await page.evaluate(() => {
    // Three thousand looks half a second apart, some 1500 s of gas.
    const g = window.__gas;
    const BINS = 14;
    const hist = new Array(BINS).fill(0);
    let n = 0, sv2 = 0;
    const speeds = [];
    for (let k = 0; k < 3000; k++) {
      for (let i = 0; i < 30; i++) g.advance(1 / 60);
      for (const q of g.particles()) {
        const v = Math.hypot(q.vx, q.vy);
        speeds.push(v); sv2 += v * v; n++;
      }
    }
    const mv2 = sv2 / n;                       // ⟨v²⟩ = 2kT/m in 2D
    const top = Math.sqrt(mv2) * 2.6;
    for (const v of speeds) {
      const b = Math.floor((v / top) * BINS);
      if (b >= 0 && b < BINS) hist[b]++;
    }
    // 2D Maxwell speed law: f(v) = (2v/⟨v²⟩)·exp(−v²/⟨v²⟩)
    const exp = [];
    for (let b = 0; b < BINS; b++) {
      const lo = (b / BINS) * top, hi = ((b + 1) / BINS) * top;
      exp.push(Math.exp(-lo * lo / mv2) - Math.exp(-hi * hi / mv2));
    }
    const tot = exp.reduce((a, c) => a + c);
    return { hist, exp: exp.map((v) => v / tot), n };
  });
  /*
   * A particle's speed only changes when it hits a wall, so looks close together
   * are the same look. Nine seconds of them were worth a few thousand speeds and
   * asked for five points; 1500 s put the worst bin 0.17 ± 0.06 points out over
   * thirty trials. A Gaussian in place of the Rayleigh misses by twenty.
   */
  let worst = 0;
  for (let b = 0; b < r.hist.length; b++) {
    worst = Math.max(worst, Math.abs(r.hist[b] / r.n - r.exp[b]));
  }
  chk('the speeds the walls hand back are Maxwell–Boltzmann',
      worst < 0.01, `worst bin off by ${(worst * 100).toFixed(2)} points over ${r.n} samples`);
}

// ── The live page ────────────────────────────────────────────────────
{
  await watch({ temp: 300, volume: 70, count: 120 }, 10);
  // One round trip: the tally moves between frames, so reading the DOM in a
  // second call and comparing it to the tally would only be measuring
  // how long the round trip took.
  const shown = await page.evaluate(() => ({
    meas: document.getElementById('out-pmeas')?.textContent.trim(),
    ideal: document.getElementById('out-pideal')?.textContent.trim(),
    n: document.getElementById('out-n')?.textContent.trim(),
    tally: window.__gas.measuredPressure(),
    pred: window.__gas.predictedPressure(),
    count: window.__gas.count(),
  }));
  chk('each readout carries its own number',
      Math.abs(parseFloat(shown.meas) - shown.tally) < 0.01
      && Math.abs(parseFloat(shown.ideal) - shown.pred) < 0.01,
      `shown ${shown.meas} vs tally ${shown.tally.toFixed(4)}; `
      + `prediction ${shown.ideal} vs ${shown.pred.toFixed(4)}`);

  /*
   * And the measured one is a measurement. A first pass asked that the two
   * readouts differ, which is exactly backwards — agreeing is the point of the
   * page, and the check duly failed the second time it ran, on a frame where
   * both rounded to 0.74. What separates them is not their value but their
   * behaviour: a tally over a rolling window wanders from frame to frame and
   * N·T/A does not move at all until a slider does.
   */
  const drift = await page.evaluate(async () => {
    const g = window.__gas;
    const m = [], i = [];
    for (let k = 0; k < 12; k++) {
      for (const was = g.windows(); g.windows() === was;) await new Promise((ok) => requestAnimationFrame(ok));
      m.push(g.measuredPressure()); i.push(g.predictedPressure());
    }
    const spread = (a) => Math.max(...a) - Math.min(...a);
    return { m: spread(m), i: spread(i), mean: m.reduce((x, y) => x + y) / m.length };
  });
  chk('and it is a measurement — it wanders where the prediction sits still',
      drift.m > drift.mean * 0.004 && drift.i === 0,
      `tally moved ${(100 * drift.m / drift.mean).toFixed(2)}% over 12 windows, `
      + `prediction moved ${drift.i}`);
  chk('and the particle count readout is the particles there are',
      parseInt(shown.n, 10) === shown.count, `${shown.n} vs ${shown.count}`);
}

// ── Controls ─────────────────────────────────────────────────────────
{
  await page.goto(B, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const sig = async () => {
    await page.waitForTimeout(500);
    return page.evaluate(() => JSON.stringify([
      window.__gas.params(), window.__gas.count(), Math.round(window.__gas.area()),
      document.getElementById('temp-value')?.textContent,
      document.getElementById('volume-value')?.textContent,
      document.getElementById('count-value')?.textContent]));
  };
  const dead = [];
  let before = await sig();
  for (const [id, v] of [['temp', 500], ['volume', 45], ['count', 200]]) {
    await setV(id, v);
    const after = await sig();
    if (after === before) dead.push(id);
    before = after;
  }
  chk('every control changes the model it claims to', dead.length === 0, dead.join(','));

  /*
   * A slider changes the walls, and the gas finds out one bounce at a time.
   * fresh() is for whoever wants the gas at the new setting and not on its way
   * there: read a second after the piston moved, half the room had given 1.7
   * times the pressure.
   */
  const heat = await page.evaluate(() => {
    const T = () => { const q = window.__gas.particles(); return q.reduce((s, p) => s + p.vx * p.vx + p.vy * p.vy, 0) / q.length / 50; };
    const turn = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    turn('count', 240); turn('temp', 150); window.__gas.fresh();
    const cold = T();
    turn('temp', 600);
    const late = T();
    window.__gas.fresh();
    return { cold, late, hot: T(), n: window.__gas.count() };
  });
  chk('a gas made fresh is at the temperature on the dial, and one that has only been told of it is not',
      Math.abs(heat.cold / 150 - 1) < 0.3 && heat.late === heat.cold && Math.abs(heat.hot / 600 - 1) < 0.3 && heat.n === 240, JSON.stringify(heat));

  await page.click('#reset-btn');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => window.__gas.params());
  chk('Reset restores the defaults',
      after.T === 300 && Math.abs(after.fr - 0.7) < 1e-9 && after.N === 80,
      JSON.stringify(after));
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

  const src = await page.evaluate(async (u) => (await fetch(u)).text(), url('experiments/gas.js'));
  chk('the reading is never taken from the prediction',
      !/pMeas\s*=\s*[^;\n]*idealP/.test(src) && /impulseAcc\s*\/\s*\(windowT/.test(src),
      'pMeas comes from the impulse sum over the window');

  chk('no console errors after the whole run', errs.length === 0, errs.slice(0, 3).join(' | '));

  for (const w of [320, 390, 768]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    const over = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    chk(`no horizontal overflow at ${w}px`, over <= 1, `${over}px`);
  }
}

await finish('gas');
