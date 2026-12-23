/*
 * Waves in heart muscle.
 *
 * The page knows two currents and that neighbours are joined. Everything it
 * says about waves is read off the sheet, so everything here runs the sheet and
 * holds what comes out against a closed form written from the suite's own
 * constants:
 *
 *   the front    c(h) = √(hD/2τ_in)(v₂ − 2v₁), exact for a gate held at h, from
 *                fully rested down to where the front stands still and turns
 *                back; the same along the diagonal; slower by D/r on a ring.
 *   the time on  τ_close ln(h₀/h_min) and the time it takes to slip off the
 *                fold after that, rested and after a pause.
 *   the window   an extra beat leaves one way only for as long as the wave
 *                takes to cross the patch it starts from, 2r/c.
 *   the scar     one lap is 2πR over the speed after the pause a lap leaves,
 *                with the bend at the scar allowed for (the first zero of Ai').
 *
 * And what has no closed form is held to what it has to be: two waves that meet
 * leave nothing, a spiral turns everywhere at one rate, a long wave finds no
 * room, a steep recovery breaks it, a shock ends it.
 *
 * There is no chance in the model: the same steps give the same numbers. So the
 * bounds are not sized from scatter but from what the squares cost, which is
 * given at each check, and which grows as the front gets thinner.
 */
import fs from 'node:fs';
import path from 'node:path';
import { browser, chk, url, finish, lang, ROOT } from '../lib/harness.mjs';

const PAGE = url('experiments/heart.html');
const errs = [];
const open = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1100 }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__heart && document.querySelector('.try').dataset.ready === '');
  if (!opts.reducedMotion) await p.$eval('#pause-btn', (e) => e.click());       // five of them would take turns at the processor
  return p;
};
const near = (a, b, f) => Math.abs(a / b - 1) < f;
const pct = (a, b) => `${(100 * (a / b - 1)).toFixed(1)}%`;

// ── The books, from their own constants ─────────────────────────────────
const TIN = 0.5, TOUT = 7.5, A = 0.1, HMIN = 1 / (1 + (1 - A) ** 2 * TOUT / (4 * TIN));
/** A straight front in muscle whose gate stands at h, D in cm²/s: cm/s, and less than nothing where it goes back. */
const front = (h, D = 2) => {
  const q = (1 - h) * TIN / (h * TOUT), root = Math.sqrt((1 - A) ** 2 - 4 * q), v1 = (1 + A - root) / 2, v2 = (1 + A + root) / 2;
  return 1000 * Math.sqrt(h * D * 1e-3 / (2 * TIN)) * (v2 - 2 * v1);
};
const ready = (pause, rest) => 1 - (1 - HMIN) * Math.exp(-pause / rest);
/** How long a cell stays on after a pause: down to the fold, off it (−2.33811 is where Ai is first zero), and down to a. */
const on = (hold, rest, pause = Infinity) => {
  const top = (1 + A) / 2, m = ((1 - A) / 2) ** 2, al = top * HMIN / TIN, be = top * HMIN * (m / TIN + 1 / TOUT) / hold, X = Math.cbrt(be / al / al), k = TIN / HMIN;
  return hold * Math.log(ready(pause, rest) / HMIN) + 2.33811 / Math.cbrt(al * be) + k / top ** 2 * Math.log(top / A * (top - A) / X) - k / (top * (top - A));
};
/** The pause that is left when beats come this often. */
const pauseAt = (every, hold, rest) => { let p = every / 2; for (let i = 0; i < 200; i++) p = Math.max(1, (p + every - on(hold, rest, p)) / 2); return p; };
/** One lap round a scar of this radius: 1.2836 is 2^⅓ times where Ai' is first zero. */
const lap = (R, hold, rest) => {
  let T = 400;
  for (let i = 0; i < 300; i++) { const c = front(ready(pauseAt(T, hold, rest), rest)) / 1000; T = (T + 2 * Math.PI * R / c / (1 - 1.2836 * (0.002 / (c * R)) ** (2 / 3))) / 2; }
  return T;
};

// ── What the page's sheet does, without the page ────────────────────────
/** Plane fronts with the gate held: [D, h] → cm/s, off the times at which two cells fired. */
const straight = (list) => list.map(([D, h]) => {
  const s = __heart.sheet(240, 3);
  s.dial({ D, tclose: 1e15, topen: 1e15 });
  s.h.fill(h); s.press(0, 0.1, 1.2);
  const i = s.at(5, 0.1), j = s.at(16, 0.1);
  while (s.T[j] < 0 && s.t < 3000) s.step();
  return 1000 * (j - i) * s.dx / (s.T[j] - s.T[i]);
});
/** The same where the front hardly moves or goes back: follow the place where it is half way up. */
const creeping = (list) => list.map((h) => {
  const s = __heart.sheet(200, 3), y = s.at(0, 0.1), top = 0.55 + Math.sqrt(0.2025 - (1 - h) * 0.5 / (h * 7.5));
  s.dial({ tclose: 1e15, topen: 1e15 });
  s.h.fill(h); s.each((i, x) => { if (x < 8) s.v[i] = top; });
  const place = () => { let k = 0; while (s.v[y + k] > top / 2) k++; return (k - (top / 2 - s.v[y + k]) / (s.v[y + k - 1] - s.v[y + k])) * s.dx; };
  s.run(200); const from = place(), t = s.t; s.run(400);
  return 1000 * (place() - from) / (s.t - t);
});
/** Along a side, along the diagonal, and the slope of a ring's speed against 1/r. */
const shapes = () => {
  const held = { tclose: 1e15, topen: 1e15 }, out = {};
  const go = (first, p, q, d) => {
    const s = __heart.sheet(120, 120); s.dial(held);
    s.each((i, x, y) => { if (first(x, y)) s.v[i] = 1; });
    const i = s.at(...p), j = s.at(...q); while (s.T[j] < 0) s.step();
    return 1000 * d / (s.T[j] - s.T[i]);
  };
  const c = (k) => (k + 0.5) * 0.075;
  out.side = go((x) => x < 1, [c(40), c(60)], [c(90), c(60)], 50 * 0.075);
  out.diagonal = go((x, y) => x + y < 5, [c(45), c(45)], [c(85), c(85)], 40 * 0.075 * Math.SQRT2);
  out.rings = [2, 4].map((D) => {
    const s = __heart.sheet(150, 150); s.dial({ ...held, D }); s.press(0, 0, 1.2);
    const far = s.at(c(145), 0.01); while (s.T[far] < 0) s.step();
    const pts = [];
    for (let k = 28; k < 138; k += 2) {
      const r = (q) => Math.hypot(c(q), c(0)), a = r(k - 4), b = r(k + 4);
      pts.push([Math.log(b / a) / (b - a), 1000 * (b - a) / (s.T[s.at(c(k + 4), 0.01)] - s.T[s.at(c(k - 4), 0.01)])]);
    }
    const n = pts.length, mx = pts.reduce((q, w) => q + w[0], 0) / n, my = pts.reduce((q, w) => q + w[1], 0) / n;
    return pts.reduce((q, [x, y]) => q + (x - mx) * (y - my), 0) / pts.reduce((q, [x]) => q + (x - mx) ** 2, 0);
  });
  return out;
};
/** [hold, rest, pause] → how long a cell stays on. All of them are pressed at once, so there are no neighbours to speak of. */
const stays = (list) => list.map(([tclose, topen, pause]) => {
  const s = __heart.sheet(4, 4), i = s.at(0.1, 0.1); s.dial({ tclose, topen });
  const beat = () => { s.press(); const t = s.t; while (s.v[i] > 0.1) s.step(); return s.t - t; };
  let time = beat();
  if (pause) { s.run(pause); time = beat(); }
  return time;
});
/**
 * The extra beat's window, for patches of several radii: the first delay at which
 * it spreads at all, and the last at which its front has loose ends. Halving in on
 * each, from a wave recorded once.
 */
const windows = ([tclose, topen, radii]) => {
  const make = () => { const s = __heart.sheet(140, 80); s.dial({ tclose, topen }); return s; };
  const base = make(), s = make(), X = 6, Y = 3, site = base.at(X, Y), kept = [];
  base.each((i, x) => { if (x < 0.5) base.v[i] = 1; });
  while (base.T[site] < 0) base.step();
  const T0 = base.T[site], c = 1000 * 2 / (base.T[site] - base.T[base.at(X - 2, Y)]), end = 1.6 * tclose + 120;
  for (let d = 60; d <= end; d++) { while (base.t < T0 + d) base.step(); kept[d] = [base.v.slice(), base.h.slice()]; }
  const what = (d, r) => {
    s.v.set(kept[d][0]); s.h.set(kept[d][1]); s.T.fill(-1e9); s.press(X, Y, r); const t = s.t; s.run(70);
    const spread = [[-1, 0], [1, 0], [0, 1], [0, -1]].some(([p, q]) => s.T[s.at(X + p * (r + 0.6), Y + q * (r + 0.6))] > t);
    return !spread ? 0 : s.centres().length ? 1 : 2;             // blocked, one way only, every way
  };
  return { c, edges: radii.map((r) => [1, 2].map((least) => { let lo = 60, hi = end; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (what(mid, r) >= least) hi = mid; else lo = mid; } return hi; })) };
};
/** A front on one side only of a scar of radius R, tired muscle behind it, and how long each lap takes. */
const laps = ([tclose, topen, R, turns]) => {
  const W = 2 * R + 6, n = Math.round(W / 0.075), s = __heart.sheet(n, n), m = W / 2; s.dial({ tclose, topen });
  s.cut((x, y) => (x - m) ** 2 + (y - m) ** 2 < R * R);
  s.each((i, x, y) => { const d = x - m; if (s.scar[i] || y > m) return; if (d > 0 && d < 1.5) s.v[i] = 1; else if (d <= 0) s.h[i] = 0.15 - d / 30; });
  const probe = s.at(m, m - R - 0.6), T = []; let last = s.T[probe];
  while (T.length <= turns && s.t < 9000) { s.step(); if (s.T[probe] !== last) T.push(last = s.T[probe]); }
  return { gaps: T.slice(1).map((t, i) => t - T[i]), centres: s.centres().map((q) => [q.x - m, q.y - m, q.way]) };
};

// ── The page, driven by its own buttons and a clock of the suite's ──────
const drag = (p, id, v) => p.$eval(`#${id}`, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(v));
const press = (p, sel) => p.$eval(sel, (e) => e.click());
/** Everything as at the start and standing still, with no frame in between, so that advance() alone moves it. */
const fresh = (p, tissue) => p.evaluate((kind) => {
  for (const id of ['reset-btn', 'pause-btn']) document.getElementById(id).click();
  if (kind) document.querySelector(`#tissue-list [data-key=${kind}]`).click();
}, tissue);
const advance = (p, ms) => p.evaluate((t) => { __heart.advance(t); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok({ ...__heart.state(), text: __heart.text() })))); }, ms);
const nums = (s) => (s.replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) || []).map(Number);

const t0 = Date.now();
const pages = await Promise.all([open(), open(), open(), open(), open()]);
const [a, b, c, d, e] = pages;

const fronts = async () => {
  {
    // Short by 1.0% at h = 1 and by 0.1% at 0.35, where the front is wide.
    const hs = [1, 0.8, 0.6, 0.5, 0.4, 0.35], got = await a.evaluate(straight, hs.map((h) => [2, h]));
    chk('a straight front goes at the exact speed for what is ready of its cells, from all of it to a third, to 1.5%', hs.every((h, i) => near(got[i], front(h), 0.015)), hs.map((h, i) => `${h}: ${pct(got[i], front(h))}`).join(', '));
    // 2.9%, 1.0% and 0.3% short: the thinner the front, the more the squares cost.
    const Ds = [1, 2, 4], by = await a.evaluate(straight, Ds.map((D) => [D, 1]));
    chk('and √D times as fast where the cells are joined D times as well, to 3.5%', Ds.every((D, i) => near(by[i], front(1, D), 0.035)), Ds.map((D, i) => `${D}: ${pct(by[i], front(1, D))}`).join(', '));
    const slow = await a.evaluate(creeping, [0.30, 0.26]);
    chk('with less than 0.283 of it ready a front goes back instead of on, at the speed for that', slow[0] > 0 && slow[1] < 0 && near(slow[0], front(0.30), 0.06) && near(slow[1], front(0.26), 0.06), `${slow.map((v) => v.toFixed(2))} for ${[0.30, 0.26].map((h) => front(h).toFixed(2))} cm/s`);
  }
  {
    const s = await a.evaluate(shapes);
    // 0.7% apart.
    chk('a front goes as fast along the diagonal of the squares as along a side, to 1.5%', near(s.diagonal, s.side, 0.015), pct(s.diagonal, s.side));
    // −1.88 and −3.81.
    chk('and a ring of radius r is slower by D/r, to 10%', near(-s.rings[0], 2, 0.1) && near(-s.rings[1], 4, 0.1), s.rings.map((v) => v.toFixed(2)).join(' and '));
  }
};
const times = async () => {
  {
    // 0.9 to 1.2% short.
    const list = [[83, 70], [150, 70], [100, 20], [180, 70], [60, 40]], got = await b.evaluate(stays, list);
    chk('a rested cell stays on for as long as the closed form says, in five tissues, to 2%', list.every((q, i) => near(got[i], on(...q), 0.02)), list.map((q, i) => `${got[i].toFixed(0)} for ${on(...q).toFixed(0)}`).join(', '));
    // The closed form takes the front for an instant, which costs it the more the less there is behind it: 1.4 to 5.8%.
    const after = [[83, 70, 300], [83, 70, 120], [83, 70, 60], [150, 70, 60], [100, 20, 60]], less = await b.evaluate(stays, after);
    chk('and for less after a pause too short to recover in, to 7%', after.every((q, i) => near(less[i], on(...q), 0.07)) && less[2] < 0.8 * got[0], after.map((q, i) => `${q[2]} ms: ${less[i].toFixed(0)} for ${on(...q).toFixed(0)}`).join(', '));
  }
  {
    const short = await b.evaluate(windows, [83, 70, [0.6, 1, 1.5]]), long = await b.evaluate(windows, [150, 70, [1]]);
    const got = [...short.edges, ...long.edges], want = [...[0.6, 1, 1.5].map((r) => 2000 * r / short.c), 2000 / long.c], wide = got.map(([p, q]) => q - p);
    chk('an extra beat leaves one way only for as long as the wave takes to cross the patch it starts from, 2r/c, to 3 ms', wide.every((w, i) => Math.abs(w - want[i]) <= 3), wide.map((w, i) => `${w} for ${want[i].toFixed(1)}`).join(', '));
    chk('and that is later where the cells stay on for longer, by as much as they do', Math.abs(got[3][0] - got[1][0] - (on(150, 70) - on(83, 70))) < 8, `from ${got[1]} to ${got[3]} ms`);
  }
};
const scars = async () => {
  // The first term of a series, for a gate that holds still in the front: 4 to 7% short in every case tried, and so good to 1% for how laps compare.
  const list = [[83, 70, 1.6, 4], [83, 70, 2.2, 4], [150, 70, 2.4, 4]], got = [];
  for (const q of list) got.push(await c.evaluate(laps, q));
  const T = got.map((r) => r.gaps.at(-1) ?? NaN), want = list.map(([hold, rest, R]) => lap(R, hold, rest));
  chk('a wave goes round a scar by itself, every lap as long as the last', got.every((r) => r.gaps.length === 4 && near(r.gaps[3], r.gaps[2], 0.01)), got.map((r) => r.gaps.map((g) => g.toFixed(0)).join(' ')).join(' | '));
  chk('and a lap takes what the closed form says, to 8%', T.every((v, i) => near(v, want[i], 0.08)), T.map((v, i) => `${v.toFixed(0)} for ${want[i].toFixed(0)}`).join(', '));
  chk('so a scar 1.4 times as wide takes 1.29 times as long, not 1.4, to 2%', near(T[1] / T[0], want[1] / want[0], 0.02), `${(T[1] / T[0]).toFixed(3)} for ${(want[1] / want[0]).toFixed(3)}`);
  chk('the scar as a whole counts as the one point it turns about', got.every((r) => r.centres.length === 1 && Math.hypot(r.centres[0][0], r.centres[0][1]) < 0.1), JSON.stringify(got.map((r) => r.centres)));
  {
    // The same tissue, the page's own scar and its own beat, and the pacemaker still going.
    await fresh(c, 'scar');
    const by = await c.evaluate(() => { let most = 0, up = 0; for (let k = 0; k < 66; k++) { __heart.advance(10); most = Math.max(most, __heart.state().centres.length); up = Math.max(up, __heart.live.excited()); } return { most, up, after: __heart.state().quiet }; });
    chk('a wave that only goes by a scar turns about nothing, front or back', by.most === 0 && by.up > 0.3 && by.after, JSON.stringify(by));
    await fresh(c, 'scar'); await press(c, '#extra-btn');
    const s = await advance(c, 2700), want = 60000 / lap(1.6, 150, 70);
    chk('the page finds the scar a wave to go round it, as often as the closed form says, to 8%', s.tries.map((q) => q.what).join() === 'stays' && s.mood === 'tachycardia' && near(s.rate, want, 0.08), `${JSON.stringify(s.tries)} ${s.rate.toFixed(0)} for ${want.toFixed(0)} a minute`);
    await press(c, '#tissue-list [data-key=healthy]');
    chk('and healing the scar takes it off the sheet', await c.evaluate(() => __heart.live.scar.every((q) => !q)));
  }
  {
    // One that reaches the edge is no island.
    const n = await c.evaluate(() => {
      const s = __heart.sheet(80, 80); s.cut((x, y) => x < 1.5 && Math.abs(y - 3) < 1); s.press(0, 0, 1); let most = 0;
      for (let k = 0; k < 30; k++) { s.run(10); most = Math.max(most, s.centres().length); }
      return { most, fired: s.T[s.at(0.1, 5.5)] > 0 };
    });
    chk('and one that reaches the edge is nothing to go round, however the wave passes it', n.most === 0 && n.fired, JSON.stringify(n));
  }
};
const beats = async () => {
  {
    await fresh(d);
    const r = await d.evaluate(() => {
      document.getElementById('rate').value = 25; document.getElementById('rate').dispatchEvent(new Event('input', { bubbles: true }));
      __heart.collide();
      const { live } = __heart, at = [0.1, 3.01, 6, 8.99, 11.9].map((x) => live.at(x, 4.5)), fired = at.map(() => []);
      for (let k = 0; k < 200; k++) { __heart.advance(4); at.forEach((i, q) => { if (live.T[i] >= 0 && fired[q].at(-1) !== live.T[i]) fired[q].push(live.T[i]); }); }
      return { fired, quiet: __heart.state().quiet };
    });
    const T = r.fired.map((f) => f[0]);
    chk('two waves that meet put each other out: every cell fires once, the middle last, and then nothing does', r.quiet && r.fired.every((f) => f.length === 1) && T[0] < T[1] && T[1] < T[2] && Math.abs(T[1] - T[3]) < 0.1, JSON.stringify(r.fired.map((f) => f.map((t) => Math.round(t)))));
    let s = await advance(d, 1500);
    chk('with the pacemaker off as well, that is the end of the rhythm', s.mood === 'stopped' && s.text.rate === '0' && (await d.textContent('#rate-value')).trim() === 'off', `${s.mood} ${s.text.rate}`);
    await press(d, '#extra-btn'); s = await advance(d, 5);
    chk('an extra beat then has no wave to wait for and comes at once', !s.waiting && !s.quiet && s.tries.length === 0, JSON.stringify(s));
  }
  {
    const out = {};
    for (const delay of [140, 160, 175, 190, 200, 230]) { await fresh(d); await drag(d, 'delay', delay); await press(d, '#extra-btn'); let s; do s = await d.evaluate(() => { __heart.advance(100); return __heart.state(); }); while (!s.tries.length && s.t < 2500); out[delay] = s.tries[0]; }
    chk('an extra beat comes as long after the wave as the dial says', Object.entries(out).every(([k, q]) => q.delay >= k && q.delay < +k + 0.31), Object.values(out).map((q) => q.delay.toFixed(2)).join());
    chk('too early it is blocked, too late it dies out, and in between it leaves a wave that stays', [140, 160, 175, 190, 200, 230].map((k) => out[k].what).join() === 'blocked,gone,stays,stays,stays,gone', JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, q]) => [k, q.what]))));
    const long = [];
    for (const delay of [250, 265, 280, 295]) { await fresh(d, 'healthy'); await drag(d, 'delay', delay); await press(d, '#extra-btn'); const s = await d.evaluate(() => { __heart.advance(1600); return __heart.state(); }); long.push([s.tries[0].what, s.mean]); }
    chk('in healthy muscle none stays, all the way through the window', long.every(([what, mean]) => what === 'gone' && mean === 0), JSON.stringify(long));
  }
  {
    await fresh(d); await press(d, '#extra-btn'); let s = await advance(d, 1700);
    const gaps = await d.evaluate(() => {
      const at = [[1, 1], [11, 1], [1, 8], [11, 8], [9.6, 5.8], [4, 4.5], [11, 4.5]].map(([x, y]) => __heart.live.at(x, y)), T = at.map(() => []);
      for (let k = 0; k < 250; k++) { __heart.advance(4); at.forEach((i, q) => { if (T[q].at(-1) !== __heart.live.T[i]) T[q].push(__heart.live.T[i]); }); }
      return T.map((t) => (t.at(-1) - t[0]) / (t.length - 1));
    });
    const all = gaps.reduce((p, q) => p + q) / gaps.length;
    chk('the pair it leaves turns opposite ways and drives the whole sheet at one rate, to 2%', s.centres.length === 2 && s.centres[0].way === -s.centres[1].way && gaps.every((g) => near(g, all, 0.02)), `${gaps.map((g) => g.toFixed(0)).join(' ')} ms; ${s.centres.map((q) => q.way)}`);
    s = await advance(d, 10);
    chk('three times as fast as the pacemaker and more, which gets nowhere against it', near(s.rate, 60000 / all, 0.04) && s.rate > 225 && s.text.mood === 'tachycardia' && s.text.centres === '2', `${s.text.rate} a minute, ${s.text.mood}`);
    // Eight switches out of eight came to more than 2.8 within two seconds. Two of another twelve were over by themselves within twelve.
    await press(d, '#tissue-list [data-key=steep]');
    chk('the tissue follows the dials while waves turn, and does not jump', await d.evaluate(() => { __heart.advance(30); const q = __heart.live.dials.topen; return q < 68 && q > 50; }), await d.evaluate(() => `${__heart.live.dials.topen}`));
    s = await advance(d, 2600);
    chk('where cells recover fast the pair breaks into many', s.mean > 2.8 && s.text.mood === 'fibrillation', `${s.mean.toFixed(2)} ${s.text.mood}`);
    const twin = await d.evaluate(() => { const { v, S, rows, cols } = __heart.live; let sum = 0; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) sum += Math.abs(v[(y + 2) * S + x + 2] - v[(rows + 1 - y) * S + x + 2]); return sum / rows / cols; });
    chk('and the upper half of the sheet is not the lower one in a mirror', twin > 0.15, twin.toFixed(2));
    await press(d, '#shock-btn'); s = await advance(d, 130);
    chk('one shock leaves nothing for a wave to turn about, and the page says so at once', s.centres.length === 0 && s.text.centres === '0' && s.text.mood === 'regular', `${s.centres.length} ${s.text.centres} ${s.text.mood}`);
    chk('it is not counted as a beat, and nothing is read off it', s.text.rate === '—' && s.text.apd === '—' && /^—/.test(s.text.speed), JSON.stringify(s.text));
    s = await advance(d, 3200);
    chk('and the pacemaker has the heart again', s.mean === 0 && Math.abs(s.rate - 75) < 0.5 && s.mood === 'regular', `${s.rate} ${s.mood}`);
  }
};
const readings = async () => {
  {
    await fresh(e); let s = await advance(e, 2500);
    // The same two, taken by the suite off four cells round about, once the same wave has fired them all, and off the trace.
    const mine = () => e.evaluate(() => {
      const { live, trace, state } = __heart, p = state().probe, four = [[-0.75, 0], [0.75, 0], [0, -0.75], [0, 0.75]].map(([x, y]) => live.at(p.x + x, p.y + y));
      let T; do { __heart.advance(5); T = four.map((i) => live.T[i]); } while (Math.max(...T) - Math.min(...T) > 100);
      let from = null, last = null; const v = trace();
      for (let k = 1; k < v.length; k++) { if (v[k][1] > 0.1 && v[k - 1][1] <= 0.1) from = v[k][0]; if (v[k][1] <= 0.1 && v[k - 1][1] > 0.1 && from !== null) last = v[k][0] - from; }
      return { c: 1000 / Math.hypot((T[1] - T[0]) / 1.5, (T[3] - T[2]) / 1.5), on: last };
    });
    const own = await mine(), rested = s.apd;
    const [c, book] = nums(s.text.speed), time = nums(s.text.apd)[0], length = nums(s.text.length)[0];
    chk('the panel gives the pacemaker its 75 beats', s.text.rate === '75' && s.text.centres === '0' && s.text.mood === 'regular', JSON.stringify(s.text));
    chk('the speed the wave went by at, beside the one for rested muscle', near(c, own.c, 0.01) && c < 0.98 * book && Math.abs(book - front(1)) < 0.06, `${s.text.speed}, over 1.5 cm ${own.c.toFixed(1)}`);
    chk('the time its cell was on, and the length of the wave from the two', Math.abs(time - own.on) <= 5 && Math.abs(length - c * time / 1000) < 0.06, `${time} ms, on the trace ${own.on.toFixed(0)}; ${length} cm`);
    // At 200 a minute the pause is too short to recover in: 35.8 stays, the measurements fall. Both by 1.5% more than
    // the closed forms have it, which hold the gate still in the front.
    await drag(e, 'rate', 200); s = await advance(e, 3000);
    const p = pauseAt(300, 83, 70), quick = nums(s.text.speed), now = await mine(), want = [on(83, 70, p) / on(83, 70), front(ready(p, 70)) / front(1)];
    chk('at 200 beats a minute the cell is on for less and the wave is slower, by what the closed forms say, to 3%', s.text.rate === '200' && near(s.apd / rested, want[0], 0.03) && near(quick[0] / c, want[1], 0.03),
        `${(s.apd / rested).toFixed(3)} for ${want[0].toFixed(3)}; ${(quick[0] / c).toFixed(3)} for ${want[1].toFixed(3)}`);
    chk('and the panel says so, while the one in the book stays', near(quick[0], now.c, 0.01) && Math.abs(nums(s.text.apd)[0] - now.on) <= 5 && quick[1] === book, `${s.text.speed} with ${now.c.toFixed(1)}, ${s.text.apd} with ${now.on.toFixed(0)}`);
    await drag(e, 'join', 4); s = await advance(e, 900);
    chk('joined twice as well, both go up by √2', near(nums(s.text.speed)[1] / book, Math.SQRT2, 0.003) && near(nums(s.text.speed)[0] / quick[0], Math.SQRT2, 0.02), s.text.speed);
  }
  {
    const said = nums(await e.textContent('[data-i18n="hwNote3"]')), read = [];
    for (const kind of ['healthy', 'short']) { await fresh(e, kind); read.push(nums((await advance(e, 700)).text.length)[0]); }
    chk('the lengths of wave the notes quote are the ones the page reads', said.join() === '9,5.4' && read.join() === said.join(), `${said} and ${read}`);
  }
  {
    // An electrode adds up −∇v·∇(1/r), here over the pairs of neighbours, scar and all.
    const r = await e.evaluate(() => {
      const s = __heart.sheet(60, 50); s.cut((x, y) => (x - 2) ** 2 + (y - 2) ** 2 < 0.6); s.press(0, 0, 1); s.run(60);
      const of = (x, y, z) => { let sum = 0; const inv = (X, Y) => 1 / Math.hypot(X - x, Y - y, z);
        s.each((i, X, Y) => { if (s.scar[i]) return; if (X + s.dx < 60 * s.dx && !s.scar[i + 1]) sum -= (s.v[i + 1] - s.v[i]) * (inv(X + s.dx, Y) - inv(X, Y)); if (Y + s.dx < 50 * s.dx && !s.scar[i + s.S]) sum -= (s.v[i + s.S] - s.v[i]) * (inv(X, Y + s.dx) - inv(X, Y)); }); return sum; };
      const ahead = s.lead(5, 4, 1), behind = s.lead(-0.5, -0.5, 1), out = [ahead(), of(5, 4, 1), behind(), of(-0.5, -0.5, 1)];
      s.v.fill(1); s.each((i) => { if (s.scar[i]) s.v[i] = 0; }); return [...out, ahead()];
    });
    chk('the electrocardiogram is what the voltages add up to at the electrode, pair by pair', near(r[0], r[1], 1e-9) && near(r[2], r[3], 1e-9) && Math.abs(r[4]) < 1e-9, r.map((v) => v.toFixed(6)).join(' '));
    chk('up for a wave that is coming and down for one that is going, as on any electrocardiogram', r[0] > 0 && r[2] < 0, `${r[0].toFixed(3)} ${r[2].toFixed(3)}`);
  }
  {
    // Two put there by hand, where v and h cross the middle of their loop together, and a plain gradient, which has none.
    const r = await e.evaluate(() => {
      const s = __heart.sheet(100, 80);
      s.each((i, x, y) => { s.v[i] = 0.4 + 0.05 * (x - 2.53) * (x - 5.02); s.h[i] = 0.36 + 0.1 * (y - 3.11); });
      const two = s.centres().sort((p, q) => p.x - q.x);
      s.each((i, x) => { s.v[i] = x / 7; s.h[i] = 1 - x / 8; }); return { two, none: s.centres().length };
    });
    chk('the points waves turn about are found where they are, to a tenth of a millimetre, with the way they turn',
        r.two.map((q) => q.way).join() === '-1,1' && r.two.every((q, i) => Math.hypot(q.x - [2.53, 5.02][i], q.y - 3.11) < 0.01) && r.none === 0, JSON.stringify(r));
  }
};
// All of them, or only those named on the command line.
const only = process.argv.slice(2), wanted = (list) => Promise.all(list.filter((f) => !only.length || only.includes(f.name)).map((f) => f()));
await wanted([fronts, times, scars, beats, readings]);
const spent = ((Date.now() - t0) / 1000).toFixed(0);
{
  const src = fs.readFileSync(path.join(ROOT, 'experiments/heart.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*$/gm, '');
  const engine = src.slice(src.indexOf('function sheet('), src.indexOf('const book ='));
  chk('nothing on the sheet asks the book', /function step\(/.test(engine) && !/\bbook\b/.test(engine) && (src.match(/\bbook\.speed\b/g) || []).length === 2, `${engine.length} characters, ${(src.match(/\bbook\.speed\b/g) || []).length} uses`);
}

// ── The page in a reader's hands ────────────────────────────────────────
const hands = async () => {
  await advance(a, 800); await press(a, '#reset-btn');
  chk('Reset has it running from the start', (await a.textContent('#pause-btn')).trim() === 'Pause' && await a.evaluate(() => __heart.state().t < 300 && !__heart.state().paused));
  const lit = () => a.$$eval('#tissue-list .active', (l) => l.map((n) => n.dataset.key).join());
  chk('it opens on muscle short of oxygen', await lit() === 'short' && await a.inputValue('#hold') === '83');
  await press(a, '#tissue-list [data-key=healthy]');
  chk('a kind of tissue sets the dials', await a.inputValue('#hold') === '150' && await a.inputValue('#delay') === '270' && await lit() === 'healthy');
  await drag(a, 'hold', 120);
  chk('and a dial moved off it is no kind in particular', await lit() === '');
  await drag(a, 'hold', 100); await drag(a, 'rest', 20);
  chk('unless it comes to be another', await lit() === 'steep');
  await press(a, '#tissue-list [data-key=scar]'); await press(a, '#reset-btn');
  chk('Reset puts the tissue back, scar and all', await lit() === 'short' && await a.inputValue('#hold') === '83' && await a.evaluate(() => __heart.live.scar.every((q) => !q)));

  await press(a, '#pause-btn');
  const held = () => a.evaluate(() => JSON.stringify([__heart.state().t, __heart.text()])), was = await held();
  await a.waitForTimeout(400);
  chk('Pause stops the heart, figures and all', await held() === was, was);
  await press(a, '#pause-btn');
  await a.waitForFunction((t) => __heart.state().t > t + 20, JSON.parse(was)[0]);
  await press(a, '#pause-btn');

  // By hand, on the sheet. Its corner is 16 px in, and 12 cm are the width less two of those.
  await a.evaluate(() => scrollTo(0, 0));
  const box = await a.locator('#stage').boundingBox(), k = (box.width - 32) / 12, at = (x, y) => [box.x + 16 + x * k, box.y + 16 + y * k];
  const fired = (x, y) => a.evaluate(([p, q]) => __heart.live.T[__heart.live.at(p, q)] === __heart.live.t, [x, y]);
  await fresh(a); await a.mouse.click(...at(3, 7.5));
  chk('a press on the sheet fires the muscle there, and not further off', await fired(3, 7.5) && await fired(3.8, 7.5) && !(await fired(4.5, 7.5)));
  await press(a, '#tool-list [data-key=cut]'); await a.evaluate(() => scrollTo(0, 0));
  await a.mouse.move(...at(2, 1)); await a.mouse.down(); await a.mouse.move(...at(2, 4), { steps: 12 }); await a.mouse.up();
  const scar = () => a.evaluate(() => __heart.live.scar.reduce((p, q) => p + q, 0) * __heart.constants.DX ** 2), cut = await scar();
  chk('the scar tool leaves a scar as wide as it is, all the way along', near(cut, 3 * 0.8 + Math.PI * 0.16, 0.06), `${cut.toFixed(2)} cm²`);
  await a.evaluate(() => __heart.advance(300));
  chk('which never fires', await a.evaluate(() => __heart.live.scar.every((q, i) => !q || (__heart.live.T[i] < 0 && __heart.live.v[i] === 0))));
  await press(a, '#tool-list [data-key=heal]'); await a.evaluate(() => scrollTo(0, 0));
  await a.mouse.move(...at(2, 0.5)); await a.mouse.down(); await a.mouse.move(...at(2, 4.5), { steps: 16 }); await a.mouse.up();
  chk('and the other takes it off again', await scar() === 0, `${await scar()}`);
  await press(a, '#tool-list [data-key=cut]'); await a.evaluate(() => scrollTo(0, 0)); await a.mouse.click(...at(3, 3)); const spotted = await scar();
  await fresh(a);
  chk('and so does Reset, with a tool that stimulates back in hand', spotted > 0.4 && await scar() === 0 && await a.$eval('#tool-list .active', (n) => n.dataset.key) === 'poke' && await lit() === 'short');
  await press(a, '#tool-list [data-key=poke]'); await a.evaluate(() => { scrollTo(0, 0); __heart.advance(2000); });
  await a.mouse.move(...at(9.6, 5.8)); await a.mouse.down(); await a.mouse.move(...at(4, 7), { steps: 4 }); await a.mouse.up();
  let s = await advance(a, 0);
  chk('the electrode goes where it is dragged, and forgets what it heard where it was', Math.hypot(s.probe.x - 4, s.probe.y - 7) < 0.05 && [s.text.rate, s.text.apd, s.text.length].join() === '—,—,—', `${JSON.stringify(s.probe)} ${JSON.stringify(s.text)}`);
  await a.mouse.move(...at(7, 3.5)); await a.mouse.down(); await a.mouse.move(...at(8, 2), { steps: 4 }); await a.mouse.up();
  s = await a.evaluate(() => __heart.state());
  chk('so does the place of the extra beat, and taking hold of either fires nothing', Math.hypot(s.site.x - 8, s.site.y - 2) < 0.05 && !(await fired(7, 3.5)) && !(await fired(9.6, 5.8)), JSON.stringify(s.site));

  await fresh(a); s = await a.evaluate(() => __heart.state());
  chk('until Reset puts both back', s.probe.x === 9.6 && s.probe.y === 5.8 && s.site.x === 7 && s.site.y === 3.5, JSON.stringify([s.probe, s.site]));
  await press(a, '#extra-btn'); s = await advance(a, 1400);
  chk('what came of an extra beat is kept', s.tries.length === 1, JSON.stringify(s.tries));
  await drag(a, 'delay', 200);
  chk('for as long as the tissue is the same', (await a.evaluate(() => __heart.state().tries.length)) === 1);
  await drag(a, 'hold', 90);
  chk('and no longer', (await a.evaluate(() => __heart.state().tries.length)) === 0);
  await fresh(a); await advance(a, 240); await press(a, '#tissue-list [data-key=scar]'); await press(a, '#extra-btn'); s = await advance(a, 2200);
  chk('one asked for while the tissue is new waits for a wave that has been through it', s.tries.map((q) => q.what).join() === 'stays', JSON.stringify(s.tries));

  const [dl] = await Promise.all([a.waitForEvent('download'), press(a, '#csv-btn')]);
  const text = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, ''), rows = text.trim().split(/\r?\n/).filter((l) => !l.startsWith('#'));
  chk('the file has the electrode, the electrocardiogram and what the tissue was', rows.length > 500 && rows[1].split(',').length === 3 && /tau_close_ms/.test(text) && /275 ms stays/.test(text), `${rows.length} rows: ${rows[1]}`);

  const titles = [], moods = [];
  for (const l of ['ko', 'zh', 'en']) { await lang(a, l); titles.push((await a.textContent('h1')).trim()); moods.push((await advance(a, 0)).text.mood); }
  chk('the title and the rhythm read in three languages', new Set(titles).size === 3 && /심장/.test(titles[0]) && /心脏/.test(titles[1]) && moods.join() === '빈맥,心动过速,tachycardia', `${titles.join(' | ')} | ${moods}`);
};
const stillness = async () => {
  const calm = await open({ reducedMotion: 'reduce' }), shot = () => calm.evaluate(() => JSON.stringify([__heart.state().t, document.getElementById('stage').toDataURL().length]));
  await calm.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const was = await shot(); await calm.waitForTimeout(500);
  chk('for a reader who asked for no motion a wave stands on the sheet and nothing moves', await shot() === was && JSON.parse(was)[0] > 200, was);
  await calm.context().close();
};
await wanted([hands, stillness]);
chk('nothing was thrown on the way', errs.length === 0, errs.slice(0, 2).join(' | '));

await finish(`Waves in the heart (${spent} s of muscle)`);
