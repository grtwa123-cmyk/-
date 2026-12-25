/*
 * Reaction kinetics — the Boltzmann factor, counted.
 *
 * Nothing evaluates Arrhenius. Hard discs collide, the line-of-centres energy
 * of each A–B encounter is tested against Ea, and the successes are tallied.
 * The claim is that the tally lands on e^(−Ea/kT), and for a while it did not:
 * it sat 4–8% low across six runs, which combines to about −3.3σ.
 *
 * The cause is not a bug in the counting. A + B merging into one C of mass 2
 * at (vA+vB)/2 destroys |v_rel|²/4 of kinetic energy — a two-body association
 * cannot conserve both momentum and energy, which is why real ones need a
 * third body — and only *energetic* pairs react, so the reaction eats the tail
 * being measured. The walls refill it and the steady state settles below the
 * dial. So the comparison is now the Boltzmann factor at the temperature the
 * gas had *at each collision*, accumulated as the collisions happen, which is
 * what the tally should come to. Against that the bias is gone: mean z
 * over six runs moved from −1.34 to +0.15.
 *
 * What is held here is that the tally matches that expectation. The dial's own
 * factor, put in its place, turns the suite red.
 *
 * ── What it used to cost, and what changed ──
 *
 * This suite went red about once in eighty runs with nothing wrong, and for a
 * long time that was written down here as the price of it. The bounds could not
 * be widened, because the defect they are there for, a prediction made at the
 * dial's temperature and not the gas's, was already caught only 4 times in 7.
 * Both had one cause. The gas was watched in real time, one run a setting, and
 * a run of 1200 collisions knows its own success rate to 3% or, over a high
 * barrier, to 11%, where the dial is wrong by 4 to 10%.
 *
 * The page's own step behind the hook does a run in a tenth of a second instead
 * of ten. So there are sixty runs a setting, and both troubles are gone: the
 * dial is now over ten standard errors out on the mean of the five.
 *
 * With that much counting a small thing shows that never did before. The tally
 * is not quite e^(−Ea/kT) at the gas's own temperature, but up to 1.4% to either
 * side of it. The energy one pair can have is limited by what a hundred others
 * leave it, and e^(−x) is the limit of (1 − x/N)^N for a crowd that has none.
 * With x = Ea/kT the correction is of the order (x − x²/2)/N: above for a low
 * barrier, below for a high one, and so it was measured.
 */
import { browser, chk, url, finish } from '../lib/harness.mjs';

const B = url('experiments/kinetics.html');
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

/*
 * Collisions a run, each what its setting can supply: a hot gas over a low
 * barrier burns its own reactants and never reaches nine hundred. Now and then
 * one is down to a few that cannot find each other, so a run also ends after a
 * hundred seconds, and it is the setting that has to have its collisions.
 */
const RUNS = 60;
const SETTINGS = [[300, 400, 1200], [600, 400, 900], [300, 800, 1200], [900, 200, 600], [500, 1000, 1200]];

/** Sixty runs of a hundred A and a hundred B, by the page's own step. */
const many = (p, T, Ea, enough) => p.evaluate(([T, Ea, enough, runs]) => {
  const K = window.__kin;
  for (const [id, v] of [['temp', T], ['ea', Ea], ['count', 100]]) {
    const el = document.getElementById(id);
    el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const out = [];
  for (let r = 0; r < runs; r++) {
    K.reset();
    for (let i = 0; i < 6000 && K.collisions() < enough; i++) K.advance(1 / 60);
    const left = { A: 0, B: 0, C: 0 };
    for (const q of K.particles()) left[q.kind]++;
    out.push({ c: K.collisions(), e: K.energetic(), rx: K.reactions(), left,
               f: K.measuredFraction(), due: K.predictedFraction() * K.collisions() });
  }
  K.reset();
  return out;
}, [T, Ea, enough, RUNS]);

// Two pages, because a machine has two cores at the least.
const second = await browser.newPage({ viewport: { width: 1200, height: 1000 } });
second.on('pageerror', (e) => errs.push('PE: ' + e.message));
await second.goto(B, { waitUntil: 'networkidle' });
const sets = [], queue = SETTINGS.map((s, i) => [i, ...s]);
await Promise.all([page, second].map(async (p) => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const [i, T, Ea, enough] = job, runs = await many(p, T, Ea, enough);
    const sum = (f) => runs.reduce((a, r) => a + f(r), 0), c = sum((r) => r.c), e = sum((r) => r.e), due = sum((r) => r.due);
    sets[i] = { T, Ea, enough, runs, c, e, f: e / c, due: due / c, off: e / due - 1, se: Math.sqrt((1 - due / c) / due) };
  }
}));
await second.close();
const all = sets.flatMap((s) => s.runs);
const told = sets.map((s) => `T${s.T}/Ea${s.Ea}: ${s.f.toFixed(4)} for ${s.due.toFixed(4)}, `
  + `${(100 * s.off).toFixed(2)}% ± ${(100 * s.se).toFixed(2)}, dial ${Math.exp(-s.Ea / s.T).toFixed(4)}`).join(' | ');

// ── The tally lands on the Boltzmann factor ──────────────────────────
{
  chk('the counted success rate is e^(−Ea/kT) at the temperature the gas is at — 5 settings, 60 runs each',
      sets.every((s) => s.c > 0.9 * RUNS * s.enough && Math.abs(s.off) < 0.015 + 4.5 * s.se), told);

  // The five together know their mean error to 0.4%, and the crowd's own share
  // of it is about −0.2%. Predicted at the dial it would be −6%.
  const lean = sets.reduce((a, s) => a + s.off, 0) / sets.length;
  chk('and with no bias left across the five', Math.abs(lean) < 0.02, `mean error ${(100 * lean).toFixed(2)}%`);

  // Counts scatter as counts do. A prediction handed out as the tally would not.
  const zs = all.map((r) => (r.e - r.due) / Math.sqrt(r.due * (1 - r.due / r.c)));
  const spread = Math.sqrt(zs.reduce((a, z) => a + z * z, 0) / zs.length);
  chk('while single runs miss it by as much as so many coins would', Math.abs(spread - 1) < 0.2
      && all.every((r) => Number.isInteger(r.e) && r.f === r.e / r.c), `${spread.toFixed(3)} standard deviations over ${zs.length} runs`);
}

/*
 * ── The dial is not the temperature: three claims tried, three withdrawn ──
 *
 * The reaction is a heat sink and the walls are the source, so the gas ought
 * to settle below the dial. Every attempt to hold that as a check has failed
 * for the same reason, and the record is here so it is not attempted a fourth
 * time without more run length behind it.
 *
 *   1. "The deficit grows with how much reacting has been done." It does not
 *      — it anti-correlates, because the runs that react hardest are the hot
 *      ones where the same lost energy is a smaller share of the total.
 *   2. "The correction beats the noise per run." The gap came out 0.0147
 *      against a standard error of 0.0170, so it does not.
 *   3. "Every one of the five settings lands below the dial." This one
 *      shipped, on the strength of ten runs across two passes that all did.
 *      It then failed CI, and six repeats found it failing three times: one
 *      setting or another comes out above, by as much as 4%.
 *
 * Four measured passes of the five settings put numbers on why. The mean
 * deficit over the five is +9.0%, +8.2%, +5.8%, +2.7% — positive every time,
 * so the effect is real — but its t against the between-setting spread is
 * 3.37, 2.15, 1.57, 0.82. There is no threshold that keeps a true claim and
 * rejects a false one at n = 5, and the reason is visible in the raw numbers:
 * the measured gas temperature of a single 13-second run swings from 21%
 * below the dial to 11% above it. These runs are not in a steady state.
 *
 * What survives is the check above, which is the one that matters: the tally
 * lands on the Boltzmann factor at the temperature the gas *actually had*,
 * with no bias left across five settings. Nothing here now asserts which side
 * of the dial that temperature falls on.
 */

// ── Arrhenius, without Arrhenius being written down ──────────────────
{
  const at = (T, Ea) => sets.find((s) => s.T === T && s.Ea === Ea).f;
  chk('raising the temperature at fixed Ea raises the success rate',
      at(600, 400) > at(300, 400) * 1.7, `T300: ${at(300, 400).toFixed(4)} → T600: ${at(600, 400).toFixed(4)}`);
  // ΔEa/kT is 1.333 at the dial and a few percent more in a gas that runs cool.
  // Sixty runs know the logarithm to 0.016; one knew it to 0.13.
  const ln = Math.log(at(300, 400) / at(300, 800));
  chk('and raising the barrier at fixed temperature lowers it, by the ratio the exponent says',
      ln > 1.333 * 0.92 && ln < 1.333 * 1.15, `ln ratio ${ln.toFixed(3)} against ΔEa/kT ${(400 / 300).toFixed(3)}`);
}

// ── Bookkeeping that cannot be off by one ────────────────────────────
{
  const odd = all.filter((r) => r.left.A + r.left.C !== 100 || r.left.B + r.left.C !== 100 || r.left.C !== r.rx);
  chk('every reaction takes one A and one B and makes one C, exactly',
      odd.length === 0 && all.some((r) => r.rx > 20), odd.slice(0, 3).map((r) => JSON.stringify([r.left, r.rx])).join(' '));

  // Only a fraction of energetic collisions clear the steric roll.
  const tot = all.reduce((a, r) => a + r.e, 0), fired = all.reduce((a, r) => a + r.rx, 0);
  const sd = Math.sqrt((0.15 * 0.85) / tot);
  chk('and the steric factor fires on 15% of the energetic ones',
      Math.abs(fired / tot - 0.15) < 4.5 * sd,
      `${fired} of ${tot} = ${(fired / tot).toFixed(4)}, want 0.15 ± ${(sd * 100).toFixed(2)}%`);
}

// ── The live page ────────────────────────────────────────────────────
{
  // Running by itself, as a reader has it, and with the barrier raised on the way.
  await page.click('#reset-btn');
  await setV('temp', 500); await setV('ea', 200); await setV('count', 100);
  await page.click('#start-btn');
  await page.waitForFunction(() => window.__kin.collisions() >= 200, null, { timeout: 90000 });
  await setV('ea', 1000);
  await page.waitForFunction(() => window.__kin.collisions() >= 30, null, { timeout: 90000 });
  const raised = await page.evaluate(() => ({ due: window.__kin.predictedFraction(), dial: window.__kin.setPointFraction(), c: window.__kin.collisions() }));
  // The gas is a quarter off the dial at the most, which is a factor of two here.
  // Two hundred old collisions left in the sum made it ten.
  chk('a barrier moved halfway starts the prediction afresh along with the tally',
      raised.due > raised.dial / 3 && raised.due < raised.dial * 3, `${raised.due.toFixed(4)} against ${raised.dial.toFixed(4)} at the dial, after ${raised.c}`);
  const shown = await page.evaluate(() => {
    const K = window.__kin;
    return { meas: document.getElementById('out-measured')?.textContent.trim(),
             theory: document.getElementById('out-theory')?.textContent.trim(),
             coll: document.getElementById('out-collisions')?.textContent.trim(),
             gt: document.getElementById('out-gastemp')?.textContent.trim(),
             f: K.measuredFraction(), honest: K.predictedFraction(),
             c: K.collisions(), gasT: K.gasTemperature(), T: K.params().T };
  });
  chk('the success-rate readout is the tally',
      Math.abs(parseFloat(shown.meas) - shown.f * 100) < 0.15
      && parseInt(shown.coll, 10) === shown.c, `${shown.meas} of ${shown.coll}`);
  chk('and the Boltzmann readout is taken at the measured temperature, not the dial',
      Math.abs(parseFloat(shown.theory) - shown.honest * 100) < 0.15, shown.theory);
  chk('the temperature readout shows what the gas reached beside what was asked for',
      /^\d+ \/ \d+$/.test(shown.gt)
      && Math.abs(parseFloat(shown.gt) - shown.gasT) < 1
      && parseInt(shown.gt.split('/')[1], 10) === shown.T, shown.gt);
}

// ── Controls ─────────────────────────────────────────────────────────
{
  await page.goto(B, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const sig = async () => {
    await page.waitForTimeout(200);
    return page.evaluate(() => JSON.stringify([window.__kin.params(),
      document.getElementById('temp-value')?.textContent,
      document.getElementById('ea-value')?.textContent,
      document.getElementById('count-value')?.textContent,
      document.getElementById('out-theory')?.textContent]));
  };
  const dead = [];
  let before = await sig();
  for (const [id, v] of [['temp', 700], ['ea', 900], ['count', 40]]) {
    await setV(id, v);
    await page.evaluate(() => window.__kin.reset());
    const after = await sig();
    if (after === before) dead.push(id);
    before = after;
  }
  chk('every control changes the model it claims to', dead.length === 0, dead.join(','));

  await page.click('#reset-btn');
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({
    c: window.__kin.collisions(), p: window.__kin.params(),
  }));
  chk('Reset restores the defaults and clears the tally',
      after.c === 0 && after.p.T === 300 && after.p.Ea === 400, JSON.stringify(after));
}

// ── Chrome ───────────────────────────────────────────────────────────
{
  const h1 = () => page.evaluate(() => document.querySelector('h1').textContent.trim());
  /*
   * Wait for the title to actually change rather than for a fixed number of
   * milliseconds. The zh dictionary is fetched on demand, and on a slow
   * machine 300 ms is not always enough — which shows up as ko and zh
   * reporting the same string and the check failing for no reason at all.
   */
  const lang = async (code, prev) => {
    await page.click(`.lang-btn[data-lang="${code}"]`);
    await page.waitForFunction(
      (p) => document.querySelector('h1').textContent.trim() !== p, prev,
      { timeout: 8000 },
    ).catch(() => {});
    return h1();
  };
  const en = await h1();
  const ko = await lang('ko', en);
  const zh = await lang('zh', ko);
  await lang('en', zh);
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

await finish('kinetics');
