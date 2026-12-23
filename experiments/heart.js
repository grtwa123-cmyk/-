/*
 * Waves in heart muscle
 * ---------------------
 * A flat sheet of muscle, 12 by 9 cm, in squares of three quarters of a
 * millimetre, each joined to its neighbours. A square is two numbers: how far its
 * voltage has gone from rest, v, and how much of its inward current is ready, h.
 *
 *   dv/dt = D ∇²v + h v (v − a)(1 − v)/τ_in − (1 − h) v/τ_out
 *   dh/dt = (1 − h)/τ_open  while v is below a,   −h/τ_close  while it is above
 *
 * Mitchell and Schaeffer's two currents (Bull. Math. Biol. 65, 2003), as amended
 * by Corrado and Niederer (Math. Biosci. 281, 2016) so that a cell left alone
 * stays at rest. Pushed over a, a cell fires by itself, stays up while h runs
 * down, drops, and cannot fire again until h has come back. And it pushes its
 * neighbours. That is all there is in here.
 *
 * So nothing below knows how fast a wave goes, how long it is, that two of them
 * put each other out, that a beat at the wrong moment leaves a spiral, at which
 * moment, how often a spiral turns, or that it breaks up where recovery is
 * steep. Those are read off the sheet, and tests/experiments/heart.test.mjs
 * holds them to the closed forms, which are in the suite and, for the one speed
 * that is printed beside the measurement, in `book`.
 *
 * Fourth order in space and second in time, because the squares are coarse: a
 * front is two and a half of them wide. With the gate held still a plane wave is
 * 1% slower than the exact one, 3% where the cells are joined half as well and
 * the front is thinner, and as fast along the diagonal as along a side to 1%.
 */
(() => {
  "use strict";
  const el = (id) => document.getElementById(id);
  const canvas = el("stage"), ctx = canvas.getContext("2d");
  const i18nText = (key, fallback) => (window.i18n && window.i18n.t(key)) || fallback;

  // ── The tissue ──────────────────────────────────────────────────────────
  const COLS = 160, ROWS = 120, DX = 0.075;            // squares, squares, cm
  const T_IN = 0.5, T_OUT = 7.5, GATE = 0.1;           // ms, ms, and a, as a share of the full swing
  const REST = -70, SWING = 100;                       // mV: v runs from −70 to +30

  function sheet(cols = COLS, rows = ROWS, dx = DX) {
    const S = cols + 4, N = S * (rows + 4);            // two squares of margin, to mirror the edge in
    const v = new Float64Array(N), u = new Float64Array(N), h = new Float64Array(N).fill(1);
    const T = new Float64Array(N).fill(-1e9);          // when each square last fired
    const scar = new Uint8Array(N), dials = { D: 2, tclose: 83, topen: 70 };   // cm²/s, ms, ms
    const hole = new Uint16Array(N);                   // which scar a square belongs to, counted from 1
    let t = 0, dt, k, opened, closed, odd = [], kept = new Float64Array(0), holes = [];

    const at = (x, y) => (Math.min(rows - 1, Math.max(0, Math.floor(y / dx))) + 2) * S + Math.min(cols - 1, Math.max(0, Math.floor(x / dx))) + 2;
    function each(f) {
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) f((y + 2) * S + x + 2, (x + 0.5) * dx, (y + 0.5) * dx);
    }
    function dial(q) {
      Object.assign(dials, q);
      const D = dials.D * 1e-3;                        // cm²/ms
      // Neighbours that differ even themselves out at 32 D/3dx², and at the top of
      // the front a cell comes back to it at (1 − a)/τ_in besides. A step has to
      // keep up with the two together: without the second, the crest came out in
      // squares, light and dark by turns.
      dt = Math.min(0.3, 1.7 / (32 * D / (3 * dx * dx) + (1 - GATE) / T_IN));
      k = D * dt / (12 * dx * dx);
      opened = 1 - Math.exp(-dt / dials.topen);
      closed = Math.exp(-dt / dials.tclose);
    }

    /** What is outside an edge is what is inside it, so nothing flows across. */
    function mirror(a) {
      for (let y = 2; y < rows + 2; y++) {
        const l = y * S + 2, r = l + cols - 1;
        a[l - 1] = a[l]; a[l - 2] = a[l + 1]; a[r + 1] = a[r]; a[r + 2] = a[r - 1];
      }
      for (let x = 2; x < cols + 2; x++) {
        const o = 2 * S + x, b = (rows + 1) * S + x;
        a[o - S] = a[o]; a[o - 2 * S] = a[o + S]; a[b + S] = a[b]; a[b + 2 * S] = a[b - S];
      }
    }
    /** The same for a square with a scar within two of it, on whichever side that is. */
    function beside(a, i) {
      let sum = 0;
      for (const d of [1, S]) {
        const r1 = scar[i + d] ? a[i] : a[i + d], l1 = scar[i - d] ? a[i] : a[i - d];
        const r2 = scar[i + d] ? l1 : scar[i + 2 * d] ? r1 : a[i + 2 * d], l2 = scar[i - d] ? r1 : scar[i - 2 * d] ? l1 : a[i - 2 * d];
        sum += 16 * (r1 + l1) - r2 - l2 - 30 * a[i];
      }
      return sum;
    }

    function step() {
      const ki = dt / T_IN, ko = dt / T_OUT, S2 = 2 * S, m = odd.length;
      const fires = (c, g) => c * (ki * g * (c - GATE) * (1 - c) - ko * (1 - g));
      mirror(v);
      for (let q = 0; q < m; q++) { const i = odd[q]; kept[q] = scar[i] ? 0 : v[i] + k * beside(v, i) + fires(v[i], h[i]); }
      for (let y = 2; y < rows + 2; y++) {
        for (let i = y * S + 2, e = i + cols; i < e; i++) {
          const c = v[i], g = h[i];
          u[i] = c + k * (16 * (v[i - 1] + v[i + 1] + v[i - S] + v[i + S]) - v[i - 2] - v[i + 2] - v[i - S2] - v[i + S2] - 60 * c)
            + c * (ki * g * (c - GATE) * (1 - c) - ko * (1 - g));
          h[i] = c > GATE ? g * closed : g + (1 - g) * opened;
        }
      }
      for (let q = 0; q < m; q++) u[odd[q]] = kept[q];
      mirror(u);
      for (let q = 0; q < m; q++) { const i = odd[q]; kept[q] = scar[i] ? 0 : 0.5 * (v[i] + u[i] + k * beside(u, i) + fires(u[i], h[i])); }
      for (let y = 2; y < rows + 2; y++) {
        for (let i = y * S + 2, e = i + cols; i < e; i++) {
          const o = v[i], c = u[i], g = h[i];
          // The last term keeps a sheet that has gone quiet away from numbers so
          // small that the processor takes a hundred times as long over each.
          const n = 0.5 * (o + c + k * (16 * (u[i - 1] + u[i + 1] + u[i - S] + u[i + S]) - u[i - 2] - u[i + 2] - u[i - S2] - u[i + S2] - 60 * c)
            + c * (ki * g * (c - GATE) * (1 - c) - ko * (1 - g))) + 1e-40;
          if (n >= 0.5 && o < 0.5) T[i] = t + dt * (0.5 - o) / (n - o);
          v[i] = n;
        }
      }
      for (let q = 0; q < m; q++) v[odd[q]] = kept[q];
      t += dt;
    }

    /** Push every cell within r of here over its threshold; without a place, every cell there is. */
    function press(x = 0, y = 0, r = Infinity) {
      each((i, X, Y) => {
        if (scar[i] || (X - x) ** 2 + (Y - y) ** 2 >= r * r) return;
        if (v[i] < 0.5) T[i] = t;
        v[i] = 1;
      });
    }
    /** A scar is muscle that has died: it neither fires nor lets anything through. */
    function cut(f) {
      each((i, x, y) => { scar[i] = f(x, y, scar[i]) ? 1 : 0; if (scar[i]) { v[i] = 0; h[i] = 1; T[i] = -1e9; } });
      odd = [];
      each((i) => { if ([0, 1, 2, S, 2 * S].some((d) => scar[i + d] || scar[i - d])) odd.push(i); });
      kept = new Float64Array(odd.length);
      hole.fill(0); holes = [];
      each((i) => {
        if (!scar[i] || hole[i]) return;
        const all = [i], id = holes.push({ x: 0, y: 0, free: true }), own = holes[id - 1];
        hole[i] = id;
        for (const j of all) {                         // which grows as it is gone through
          const x = j % S - 2, y = Math.floor(j / S) - 2;
          own.x += x; own.y += y;
          if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) own.free = false;
          for (const d of [1, S - 1, S, S + 1]) for (const n of [j - d, j + d]) if (scar[n] && !hole[n]) { hole[n] = id; all.push(n); }
        }
        own.x = (own.x / all.length + 0.5) * dx; own.y = (own.y / all.length + 0.5) * dx;
      });
    }

    /**
     * The points a wave turns about. Going once round such a point the cells run
     * through the whole cycle, resting, firing, recovering, in one sense or the
     * other; round any other place they come back the way they went. So it is
     * enough to add up the turns of (v, h) about the middle of its loop, over
     * each little square whose corners are not all on one side of the front.
     *
     * A scar is one point, however large: a wave that only goes by puts as many
     * turns one way along its edge as the other. One that reaches the edge of the
     * sheet is none, since nothing can go round it.
     */
    function centres() {
      const found = [], round = holes.map(() => 0), turn = (i) => Math.atan2(h[i] - 0.36, v[i] - 0.4);
      for (let y = 2; y < rows + 1; y++) {
        for (let i = y * S + 2, e = i + cols - 1; i < e; i++) {
          const up = (v[i] > 0.4) + (v[i + 1] > 0.4) + (v[i + S + 1] > 0.4) + (v[i + S] > 0.4);
          if (up === 0 || up === 4) continue;
          const phase = [i, i + 1, i + S + 1, i + S].map(turn);
          let sum = 0;
          for (let q = 0; q < 4; q++) { const d = phase[(q + 1) % 4] - phase[q]; sum += d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; }
          const id = hole[i] || hole[i + 1] || hole[i + S + 1] || hole[i + S];
          if (id) round[id - 1] += Math.round(sum / (2 * Math.PI));
          else if (Math.abs(sum) > 3) {
            // Where in the square: v and h each run evenly across it, near enough.
            const vx = v[i + 1] - v[i], vy = v[i + S] - v[i], hx = h[i + 1] - h[i], hy = h[i + S] - h[i], det = vx * hy - vy * hx;
            const a = 0.4 - v[i], b = 0.36 - h[i], inside = (q) => (q >= 0 && q <= 1 ? q : 0.5);
            found.push({ x: (i % S - 1.5 + inside((a * hy - b * vy) / det)) * dx, y: (y - 1.5 + inside((b * vx - a * hx) / det)) * dx, way: Math.sign(sum) });
          }
        }
      }
      holes.forEach((q, n) => { if (q.free && round[n]) found.push({ x: q.x, y: q.y, way: Math.sign(round[n]) }); });
      return found;
    }
    /** The share of the cells that are up. */
    function excited(over = 0.4) { let n = 0; each((i) => { if (v[i] > over) n++; }); return n / (cols * rows); }

    /**
     * What an electrode held over the sheet sees. Every pair of neighbours at
     * different voltages is a small battery, and it counts for so much more the
     * nearer it is. Added up cell by cell instead of pair by pair, that is one
     * fixed weight for each cell.
     */
    function lead(x, y, z) {
      const near = new Float64Array(N), w = new Float64Array(N), inside = new Uint8Array(N);
      each((i, X, Y) => { near[i] = 1 / Math.hypot(X - x, Y - y, z); inside[i] = scar[i] ? 0 : 1; });
      each((i) => { if (inside[i]) for (const j of [i - 1, i + 1, i - S, i + S]) if (inside[j]) w[i] += near[j] - near[i]; });
      return () => { let sum = 0; for (let i = 0; i < N; i++) sum += w[i] * v[i]; return sum; };
    }

    /**
     * How fast the front went past here, in cm/s: the slope of the times at which
     * the cells around fired. Nothing, where they did not fire one after another.
     */
    function speed(i) {
      let n = 0, x1 = 0, y1 = 0, t1 = 0, xx = 0, yy = 0, xy = 0, xt = 0, yt = 0;
      for (let y = -3; y <= 3; y++) {
        for (let x = -3; x <= 3; x++) {
          const j = i + y * S + x, s = T[j] - T[i];
          if (!(j >= 0 && j < N) || scar[j] || Math.abs(s) > 16) continue;
          n++; x1 += x; y1 += y; t1 += s; xx += x * x; yy += y * y; xy += x * y; xt += x * s; yt += y * s;
        }
      }
      if (n < 40) return NaN;
      const a = xx - x1 * x1 / n, b = yy - y1 * y1 / n, c = xy - x1 * y1 / n, p = xt - x1 * t1 / n, q = yt - y1 * t1 / n, det = a * b - c * c;
      const slope = Math.hypot((p * b - q * c) / det, (q * a - p * c) / det);     // ms for each square
      const cms = 1000 * dx / slope;
      return cms < 100 ? cms : NaN;
    }

    function still() { v.fill(0); h.fill(1); T.fill(-1e9); t = 0; }
    dial({});
    return {
      cols, rows, dx, S, v, h, T, scar, dials, at, each, dial, step, press, cut, centres, excited, lead, speed, still,
      get t() { return t; }, get dt() { return dt; },
      run(ms) { for (const end = t + ms - 1e-9; t < end;) step(); },
    };
  }

  /** The textbook's front: into rested cells, before the gate has had time to move. */
  const book = { speed: (D) => 1000 * Math.sqrt(D * 1e-3 / (2 * T_IN)) * (1 - 2 * GATE) };

  // ── The page's sheet, and what happens to it ────────────────────────────
  const PACER = { x: 0, y: 4.5, r: 0.6 }, PRESS = 1;   // cm
  const ROUND_SCAR = { x: 6, y: 3.4, r: 1.6 };
  // The extra beat comes a centimetre off the middle line. With both beats on it, the
  // one half of the sheet was the other in a mirror and stayed so, down to the last of
  // the many waves it broke into.
  const HOME = { probe: { x: 9.6, y: 5.8 }, site: { x: 7, y: 3.5 } };
  // A chest electrode, 1.5 cm off the lower edge of the sheet, and what brings the
  // deflections of a beat to about 1.
  const LEAD = { x: 4, y: 9, z: 1.5, gain: 2.3 };
  const TISSUE = {
    healthy: { hold: 150, rest: 70, delay: 270 },
    short: { hold: 83, rest: 70, delay: 190 },
    steep: { hold: 100, rest: 20, delay: 180 },
    scar: { hold: 150, rest: 70, delay: 275 },
  };
  const input = Object.fromEntries(["rate", "delay", "hold", "rest", "join", "speed"].map((k) => [k, el(k)]));
  const read = () => {
    const at = Object.fromEntries(Object.entries(input).map(([k, i]) => [k, +i.value]));
    if (at.rate < 30) at.rate = 0;       // the left end of the dial is off, and not a beat every twelve seconds
    return at;
  };

  const live = sheet();
  let set = read();
  let ecg = live.lead(LEAD.x, LEAD.y, LEAD.z);
  let probe, site;                      // where the electrode stands, and where the extra beat goes
  let next, extra, judged, tries;       // the pacemaker's next beat; an extra one asked for; one being watched; what came of the rest
  let heard, trace, trail, mean, mood, quiet, looked, sampled, turning, changed;
  let paused = false;
  const still = () => Boolean(window.ReducedMotion && window.ReducedMotion.active);

  function restart() {
    live.still();
    set = read();
    live.dial({ D: set.join, tclose: set.hold, topen: set.rest });
    next = 20; extra = null; forget(); attend();
    trace = []; trail = []; mean = 0; mood = "regular"; quiet = true; looked = sampled = 0; turning = -1e9;
  }

  /** Listen afresh. What the electrode heard before a shock, or somewhere else, is no part of what comes. */
  function attend() { heard = { T: live.T[at(probe)], beat: NaN, up: false, gaps: [], apd: NaN, speed: NaN, told: true }; }

  /** What came of the extra beats in one tissue says nothing about another, and one asked for waits for a wave in the new one. */
  function forget() { judged = null; tries = []; changed = live.t; if (extra) extra.since = live.t; }

  /**
   * The dials move at once. Where waves are turning, the tissue follows in about a
   * third of a second: changed in an instant, a whole sheet that had been
   * recovering is all at once ready again, and they are gone, which no drug and no
   * blocked artery does. A beat that only goes by has nothing to lose by it.
   */
  function follow() {
    const goal = { D: set.join, tclose: set.hold, topen: set.rest }, f = mean < 0.35 ? 1 : 1 - Math.exp(-live.dt / 300);
    let moved = false;
    for (const key of Object.keys(goal)) {
      const gap = goal[key] - live.dials[key];
      if (!gap) continue;
      goal[key] = Math.abs(gap) < 1e-3 * goal[key] ? goal[key] : live.dials[key] + gap * f;
      moved = true;
    }
    if (moved) { live.dial(goal); changed = live.t; }
  }

  const at = (p) => live.at(p.x, p.y);
  function forward() {
    follow();
    const t = live.t;
    if (set.rate && t >= next) { live.press(PACER.x, PACER.y, PACER.r); next = t + 60000 / set.rate; quiet = false; }
    // With no wave on the sheet and none to come there is nothing to wait for.
    const alone = quiet && !set.rate;
    if (extra && (alone || live.T[at(site)] > extra.since && t >= live.T[at(site)] + set.delay)) {
      // What was turning before it would be taken for its doing.
      const clean = mean < 0.3 && !judged && !alone;
      if (clean) judged = { t, delay: t - live.T[at(site)], spread: false, ring: around(site, PRESS + 0.7), sum: 0, n: 0 };
      live.press(site.x, site.y, PRESS);
      extra = null; quiet = false;
      window.SFX?.tone({ freq: 240, dur: 0.12, type: "triangle", gain: 0.14 });
    }
    live.step();
    listen();
    if (live.t >= looked + 10) look();
    if (live.t >= sampled + 4) { sampled = live.t; trace.push([live.t, live.v[at(probe)], LEAD.gain * ecg()]); while (trace[0][0] < live.t - SPAN) trace.shift(); }
  }

  function around(p, r) {
    return [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: p.x + r * Math.cos(k * Math.PI / 4), y: p.y + r * Math.sin(k * Math.PI / 4) }))
      .filter((q) => q.x > 0 && q.x < COLS * DX && q.y > 0 && q.y < ROWS * DX).map(at);
  }

  /** The cell under the electrode. */
  function listen() {
    const i = at(probe), T = live.T[i], v = live.v[i];
    if (T !== heard.T) {
      if (heard.beat > 0) { heard.gaps.push(T - heard.beat); if (heard.gaps.length > 4) heard.gaps.shift(); }
      Object.assign(heard, { T, beat: T, up: true, told: false });
      beep();
    }
    if (heard.up && v <= GATE) { heard.apd = live.t - T; heard.up = false; }
    if (!heard.told && live.t > T + 17) { heard.speed = live.speed(i); heard.told = true; }
  }

  /** The sheet as a whole, a hundred times in a second of its own time. */
  function look() {
    looked = live.t;
    const c = live.centres();
    quiet = !c.length && live.excited(GATE) === 0;
    if (c.length) turning = live.t;
    // One that drops out of the count for an instant is still there. After a tenth of a second without any, there are none.
    mean = live.t - turning > 120 ? 0 : mean + (c.length - mean) * (1 - Math.exp(-10 / 400));
    // Two thresholds each way, so that a count that hovers does not flicker.
    if (quiet && live.t - Math.max(0, heard.T) > Math.max(1600, set.rate && 90000 / set.rate)) mood = "stopped";
    else if (mean < 0.35) mood = "regular";
    else if (mean > 2.8) mood = "fibrillation";
    else if (mean > 0.65 && (mean < 2.3 || mood !== "fibrillation")) mood = "tachycardia";
    // Each point goes on the end of the path it has come along, if one ends near by.
    for (const q of c) {
      const from = trail.filter((p) => p.way === q.way && p.t < live.t).map((p) => [Math.hypot(p.at(-1)[0] - q.x, p.at(-1)[1] - q.y), p]).sort((a, b) => a[0] - b[0])[0];
      const path = from && from[0] < 0.6 ? from[1] : Object.assign([], { way: q.way });
      if (!path.length) trail.push(path);
      path.push([q.x, q.y, live.t]);
      path.t = live.t;
    }
    for (const p of trail) while (p.length && p[0][2] < live.t - 420) p.shift();
    trail = trail.filter((p) => p.length);
    if (judged) {
      const age = live.t - judged.t;
      judged.spread ||= judged.ring.some((i) => live.T[i] > judged.t);
      if (age > 600) { judged.sum += c.length; judged.n++; }
      const what = age > 130 && !judged.spread ? "blocked" : age > 900 ? (judged.sum / judged.n >= 0.5 ? "stays" : "gone") : null;
      if (what) { tries.push({ delay: judged.delay, what }); if (tries.length > 60) tries.shift(); judged = null; }
    }
  }
  const advance = (ms) => { for (const end = live.t + ms - 1e-9; live.t < end;) forward(); touched = true; };

  /** Beats in a minute, from the last few gaps. With the next one overdue, it is at most what that allows. */
  function rate() {
    if (mood === "stopped") return 0;
    if (!heard.gaps.length) return NaN;
    return 60000 / Math.max(heard.gaps.reduce((a, b) => a + b, 0) / heard.gaps.length, live.t - heard.beat);
  }
  let beeped = 0;
  function beep() {
    const now = performance.now();
    if (still() || paused || now - beeped < 90) return;
    beeped = now;
    window.SFX?.tone({ freq: 740, dur: 0.05, gain: 0.07 });
  }

  // ── Drawing ─────────────────────────────────────────────────────────────
  const FACE = "Pretendard Variable, Pretendard, system-ui, sans-serif";
  const INK = "#edf1ef", MUTED = "#9ea2a0", GRID = "#262c2a", LINE = "#4b5552", GROUND = "#121716";
  const BLUE = "#74aee0", RED = "#e88573", MINT = "#95dad5", YELLOW = "#f9d27b";
  const FATE = { blocked: BLUE, stays: RED, gone: MINT };
  const WHAT = { blocked: ["hwBlocked", "blocked"], stays: ["hwStays", "keeps turning"], gone: ["hwGone", "dies out"] };
  const SPAN = 2400, LATEST = 400;      // ms of trace, and the end of the extra beat's axis
  let CW = 640, CH = 700, L = null;

  // A colour for every voltage and every stage of recovery: ready cells are the
  // dark of the sheet, a front is pale, what is up behind it warm, and what is
  // resting violet until it is ready again.
  const tile = document.createElement("canvas");
  tile.width = COLS; tile.height = ROWS;
  const tctx = tile.getContext("2d"), image = tctx.createImageData(COLS, ROWS), pixels = new Uint32Array(image.data.buffer);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, f) => a.map((c, i) => c + (b[i] - c) * f);
  const pack = ([r, g, b]) => (255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r);
  const SCAR = "#7d8582";
  const ramp = (() => {
    const ready = rgb("#1d2725"), resting = rgb("#665c97"), low = rgb("#a8475a"), mid = rgb("#e88573"), high = rgb("#fbdca6"), out = new Uint32Array(256 * 128);
    for (let a = 0; a < 256; a++) {
      const v = a / 255, hot = v < 0.75 ? mix(low, mid, Math.max(0, (v - 0.4) / 0.35)) : mix(mid, high, (v - 0.75) / 0.25);
      const on = Math.min(1, v / 0.42) ** 2 * (3 - 2 * Math.min(1, v / 0.42));
      for (let b = 0; b < 128; b++) out[a * 128 + b] = pack(mix(mix(ready, resting, Math.min(1, 1.25 * (1 - b / 127)) ** 0.8), hot, on));
    }
    return out;
  })();
  const shade = (v, h, f) => ramp[((v <= 0 ? 0 : v >= 1 ? 255 : v * 254 + f | 0) << 7) + (h * 126 + f | 0)];
  // A grain finer than one shade, always the same: without it whatever changes slowly stands in bands.
  const grain = Float32Array.from({ length: COLS * ROWS }, (_, q) => (q * 0.754877666 + (q / COLS | 0) * 0.569840291) % 1);

  // The scar is made of whole squares, and drawn as they are its edge is a flight
  // of steps. So it has a picture of its own, drawn as it was made: in discs.
  const FINE = 8 / DX, patch = document.createElement("canvas"), pctx = patch.getContext("2d");
  patch.width = 8 * COLS; patch.height = 8 * ROWS;
  let scarred = false;
  /** Kill the muscle in a disc, or bring it back to life. Without one, all of it lives. */
  function wound(disc, dead) {
    if (disc) {
      pctx.globalCompositeOperation = dead ? "source-over" : "destination-out";
      pctx.fillStyle = SCAR; pctx.beginPath(); pctx.arc(disc.x * FINE, disc.y * FINE, disc.r * FINE, 0, 7); pctx.fill();
    } else pctx.clearRect(0, 0, patch.width, patch.height);
    live.cut((x, y, was) => (disc && (x - disc.x) ** 2 + (y - disc.y) ** 2 < disc.r ** 2 ? dead : disc && was));
    scarred = live.scar.some(Boolean);
    ecg = live.lead(LEAD.x, LEAD.y, LEAD.z);
  }
  /** Under the scar goes what is beside it, so that the scar's edge is the only one there. */
  function beneath(i) {
    let v = 0, h = 0, n = 0;
    for (const d of [1, live.S - 1, live.S, live.S + 1]) for (const j of [i - d, i + d]) if (!live.scar[j]) { v += live.v[j]; h += live.h[j]; n++; }
    return n ? shade(v / n, h / n, 0.5) : 0;
  }

  function layout() {
    const narrow = CW < 560, x0 = narrow ? 10 : 16, w = CW - 2 * x0, scale = w / (COLS * DX), h = ROWS * DX * scale, top = x0;
    const below = top + h + (narrow ? 44 : 46), tall = narrow ? 74 : 92, half = (w - 34) / 2;
    const volts = { x: x0 + 32, y: below, w: narrow ? w - 32 : half - 32, h: tall };
    const beats = narrow ? { x: x0 + 32, y: below + tall + 34, w: w - 32, h: tall } : { x: x0 + half + 34, y: below, w: half, h: tall };
    ctx.font = `600 12px ${FACE}`;
    const asked = i18nText("hwFates", "What came of each extra beat, by how long after the wave it came"), title = window.i18n ? window.i18n.wrap(ctx, asked, w) : [asked];
    ctx.font = `600 11px ${FACE}`;
    const names = Object.fromEntries(Object.entries(WHAT).map(([k, q]) => [k, i18nText(...q)])), aside = 10 + Math.max(...Object.values(names).map((n) => ctx.measureText(n).width));
    const fates = { title, names, x: x0 + aside, y: beats.y + tall + (narrow ? 42 : 44) + 16 * title.length, w: w - aside - 14, row: 17 };
    return { narrow, x0, w, h, top, scale, volts, beats, fates, H: fates.y + 3 * fates.row + 26 };
  }
  const X = (x) => L.x0 + x * L.scale, Y = (y) => L.top + y * L.scale;
  function text(s, x, y, colour = INK, size = 12, align = "left", weight = 400) {
    ctx.font = `${weight} ${size}px ${FACE}`; ctx.fillStyle = colour; ctx.textAlign = align;
    ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  function stroke(colour, width, dash, path) {
    ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.lineJoin = "round"; ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
  }
  /**
   * The name of a mark on the sheet, to that side of it, or under it where there
   * is no room. The colours change under a name, so it has a ground of its own.
   */
  function tag(s, x, y, gap, side) {
    ctx.font = `600 12px ${FACE}`;
    const w = ctx.measureText(s).width + 10, lo = L.x0 + 2, hi = L.x0 + L.w - w - 2, beside = side > 0 ? x + gap : x - gap - w;
    const fits = beside >= lo && beside <= hi, from = fits ? beside : Math.max(lo, Math.min(hi, x - w / 2));
    if (!fits) y += y + gap + 20 < L.top + L.h ? gap + 9 : -gap - 9;
    ctx.fillStyle = GROUND; ctx.fillRect(from, y - 9, w, 18);
    text(s, from + 5, y + 4, INK, 12, "left", 600);
  }

  function drawSheet() {
    const { v, h, scar, S } = live;
    for (let y = 0, q = 0; y < ROWS; y++) {
      for (let i = (y + 2) * S + 2, e = i + COLS; i < e; i++, q++) {
        pixels[q] = scar[i] ? beneath(i) : shade(v[i], h[i], grain[q]);
      }
    }
    tctx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(tile, L.x0, L.top, L.w, L.h);
    if (scarred) ctx.drawImage(patch, L.x0, L.top, L.w, L.h);

    // Where the waves turn, and the way those points have come.
    for (const path of trail) stroke(INK, 1.3, [], () => path.forEach(([x, y], q) => (q ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))));
    for (const c of trail.length ? live.centres() : []) {
      stroke(GROUND, 4, [], () => ctx.arc(X(c.x), Y(c.y), 6, 0, 7));
      stroke(INK, 2, [], () => ctx.arc(X(c.x), Y(c.y), 6, 0, 7));
    }

    const px = X(PACER.x), py = Y(PACER.y);
    for (const [colour, r] of [[GROUND, 9.5], [YELLOW, 7]]) { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(px, py, r, -Math.PI / 2, Math.PI / 2); ctx.fill(); }
    tag(i18nText("hwPacer", "Pacemaker"), px, py, 12, 1);
    const sx = X(site.x), sy = Y(site.y), arm = L.narrow ? 7 : 9;
    for (const [colour, width] of [[GROUND, 5], [extra ? YELLOW : INK, 2]]) {
      stroke(colour, width, [], () => { ctx.moveTo(sx - arm, sy - arm); ctx.lineTo(sx + arm, sy + arm); ctx.moveTo(sx + arm, sy - arm); ctx.lineTo(sx - arm, sy + arm); });
    }
    if (extra) stroke(YELLOW, 1.5, [4, 4], () => ctx.arc(sx, sy, PRESS * L.scale, 0, 7));
    const ex = X(probe.x), ey = Y(probe.y);
    for (const [colour, width] of [[GROUND, 5], [MINT, 2.5]]) stroke(colour, width, [], () => ctx.arc(ex, ey, L.narrow ? 7 : 9, 0, 7));
    // To the left of the one and to the right of the other: the points that waves turn about come over and under.
    tag(i18nText("hwSite", "Extra beat"), sx, sy, arm + 7, -1);
    tag(i18nText("hwProbe", "Electrode"), ex, ey, arm + 7, 1);

    const foot = L.top + L.h + 16, bar = 2 * L.scale;
    stroke(MUTED, 1.5, [], () => { ctx.moveTo(L.x0, foot - 4); ctx.lineTo(L.x0 + bar, foot - 4); ctx.moveTo(L.x0, foot - 8); ctx.lineTo(L.x0, foot); ctx.moveTo(L.x0 + bar, foot - 8); ctx.lineTo(L.x0 + bar, foot); });
    text("2 cm", L.x0 + bar + 7, foot, MUTED, 11);
    text(i18nText("hwClock", "{t} s of heart time").replace("{t}", (live.t / 1000).toFixed(2)), L.x0 + L.w, foot, MUTED, 11, "right");
  }

  function drawTrace(box, title, colour, value, lo, hi, marks) {
    const px = (t) => box.x + box.w - (live.t - t) / SPAN * box.w, py = (v) => box.y + box.h - (v - lo) / (hi - lo) * box.h;
    text(title, box.x, box.y - 9, INK, 12, "left", 600);
    for (const m of marks) {
      stroke(GRID, 1, [], () => { ctx.moveTo(box.x, py(m)); ctx.lineTo(box.x + box.w, py(m)); });
      text(String(m).replace("-", "−"), box.x - 5, py(m) + 4, MUTED, 11, "right");
    }
    if (!marks.length) stroke(GRID, 1, [], () => { ctx.moveTo(box.x, py(0)); ctx.lineTo(box.x + box.w, py(0)); });
    const tick = 200 / SPAN * box.w;
    stroke(LINE, 1, [], () => { ctx.moveTo(box.x + box.w - tick, box.y + box.h + 6); ctx.lineTo(box.x + box.w, box.y + box.h + 6); });
    text("200 ms", box.x + box.w - tick - 5, box.y + box.h + 10, MUTED, 11, "right");
    if (trace.length < 2) return;
    ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y - 4, box.w, box.h + 8); ctx.clip();
    stroke(colour, 1.6, [], () => trace.forEach((q, i) => { const x = px(q[0]), y = py(value(q)); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }));
    ctx.restore();
  }

  function drawFates() {
    const { x, y, w, row, names } = L.fates, px = (d) => x + d / LATEST * w, rows = ["blocked", "stays", "gone"];
    L.fates.title.forEach((line, q, all) => text(line, L.x0, y - 14 - 16 * (all.length - 1 - q), INK, 12, "left", 600));
    rows.forEach((r, k) => {
      const Yr = y + (k + 0.5) * row;
      stroke(GRID, 1, [], () => { ctx.moveTo(x, Yr); ctx.lineTo(x + w, Yr); });
      text(names[r], x - 8, Yr + 4, FATE[r], 11, "right", 600);
    });
    const base = y + 3 * row;
    for (let d = 0; d <= LATEST; d += 100) {
      stroke(LINE, 1, [], () => { ctx.moveTo(px(d), base); ctx.lineTo(px(d), base + 5); });
      text(d === LATEST ? `${d} ms` : String(d), px(d), base + 18, MUTED, 11, d === LATEST ? "right" : "center");
    }
    stroke(MUTED, 1.2, [3, 3], () => { ctx.moveTo(px(set.delay), y - 2); ctx.lineTo(px(set.delay), base); });
    // The one still being watched stands on the axis until it is known where it belongs.
    if (judged && judged.delay <= LATEST) stroke(INK, 1.5, [], () => ctx.arc(px(judged.delay), base, 4.5, 0, 7));
    for (const q of tries) {
      if (q.delay > LATEST) continue;
      ctx.fillStyle = FATE[q.what]; ctx.beginPath(); ctx.arc(px(q.delay), y + (rows.indexOf(q.what) + 0.5) * row, 4.5, 0, 7); ctx.fill();
    }
  }

  function draw() {
    ctx.fillStyle = GROUND; ctx.fillRect(0, 0, CW, CH);
    drawSheet();
    drawTrace(L.volts, i18nText("hwVolts", "Voltage under the electrode (mV)"), MINT, (q) => REST + SWING * q[1], -80, 40, [-70, 0, 30]);
    drawTrace(L.beats, i18nText("hwEcg", "Electrocardiogram"), YELLOW, (q) => q[2], -1.4, 1.4, []);
    drawFates();
  }

  // ── Readouts ────────────────────────────────────────────────────────────
  const MOOD = {
    regular: ["hwRegular", "regular"], tachycardia: ["hwTachycardia", "tachycardia"],
    fibrillation: ["hwFibrillation", "fibrillation"], stopped: ["hwStopped", "stopped"],
  };
  function updateReadouts() {
    const put = (id, s) => { const n = el(id); if (n.textContent !== s) n.textContent = s; };
    const show = (v, digits) => (Number.isFinite(v) ? v.toFixed(digits) : "—");
    put("out-rate", show(rate(), 0));
    put("out-speed", `${show(heard.speed, 1)} / ${book.speed(live.dials.D).toFixed(1)}`);
    put("out-apd", show(heard.apd, 0));
    put("out-length", show(heard.speed * heard.apd / 1000, 1));
    put("out-centres", String(Math.round(mean)));
    put("out-mood", i18nText(...MOOD[mood]));
  }

  // ── The loop ────────────────────────────────────────────────────────────
  let last = 0, touched = true;          // something other than time has changed the picture
  for (const kind of ["input", "click", "pointerdown", "pointermove", "pointerup", "langchange"]) document.addEventListener(kind, () => { touched = true; }, true);
  function tick(ts) {
    requestAnimationFrame(tick);
    const dt = last ? Math.min(0.1, Math.max(0, (ts - last) / 1000)) : 0;
    last = ts;
    if (dt > 0 && !paused) {
      // A slow machine shows less of the heart's time in a second, and the same heart.
      const end = live.t + dt * set.speed, until = performance.now() + Math.max(14, 400 * dt);
      while (live.t < end && performance.now() < until) forward();
    } else if (!touched) return;         // standing still costs nothing
    touched = false;
    draw();
    updateReadouts();
  }

  // ── Wiring ──────────────────────────────────────────────────────────────
  const beatsText = (n) => (n ? String(n) : i18nText("hwOff", "off"));
  function syncLabels() {
    set = read();
    el("rate-value").textContent = beatsText(set.rate);
    for (const k of ["delay", "hold", "rest", "speed"]) el(`${k}-value`).textContent = String(set[k]);
    el("join-value").textContent = set.join.toFixed(1);
  }
  for (const [k, i] of Object.entries(input)) {
    i.addEventListener("input", () => {
      syncLabels();
      if (k === "rate") next = Math.min(next, live.t + (set.rate ? 60000 / set.rate : Infinity));
      if (k === "hold" || k === "rest") light(null);
      if (k === "hold" || k === "rest" || k === "join") forget();
    });
  }

  const tissueButtons = [...document.querySelectorAll("#tissue-list .mol-btn")], toolButtons = [...document.querySelectorAll("#tool-list .mol-btn")];
  const choose = (list, key) => { for (const b of list) { const on = b.dataset.key === key; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); } };
  /** The kind of tissue the dials describe, if it is one of those on offer. */
  function light(key) {
    choose(tissueButtons, key || Object.keys(TISSUE).find((n) => TISSUE[n].hold === set.hold && TISSUE[n].rest === set.rest && (n === "scar") === scarred) || "");
  }
  function tissue(key) {
    for (const [k, v] of Object.entries(TISSUE[key])) input[k].value = String(v);
    wound();
    if (key === "scar") wound(ROUND_SCAR, true);
    // In the gap between the scar and the edge, which a beat has to fill if it is to go one way only.
    site = key === "scar" ? { x: ROUND_SCAR.x, y: (ROUND_SCAR.y - ROUND_SCAR.r) / 2 } : { ...HOME.site };
    forget();
    syncLabels();
    input.hold.dispatchEvent(new Event("change", { bubbles: true }));
    light(key);
  }
  for (const b of tissueButtons) b.addEventListener("click", () => { tissue(b.dataset.key); window.SFX?.click({ gain: 0.2 }); });
  let tool = "poke";
  for (const b of toolButtons) b.addEventListener("click", () => { tool = b.dataset.key; choose(toolButtons, tool); canvas.style.touchAction = tool === "poke" ? "pan-y" : "none"; });
  canvas.style.touchAction = "pan-y";

  function askExtra() {
    // The wave that has just gone by will do, if its time has not come yet and the tissue is still the same.
    const passed = live.T[at(site)];
    extra = { since: passed > changed && passed + set.delay > live.t ? passed - 1 : live.t };
  }
  function shock() {
    live.press();
    quiet = false; extra = judged = null;
    attend();
    window.SFX?.noise({ dur: 0.16, gain: 0.22, color: "pink", filter: "lowpass", freq: 260, q: 0.8 });
  }
  el("extra-btn").addEventListener("click", askExtra);
  el("shock-btn").addEventListener("click", shock);
  const pauseBtn = el("pause-btn");
  const setPaused = (on) => { paused = on; pauseBtn.textContent = on ? i18nText("waveResumeBtn", "Resume") : i18nText("wavePauseBtn", "Pause"); };
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  el("reset-btn").addEventListener("click", () => {
    // reset-defaults.js has put back the dials and pressed the buttons that were lit at the start, which takes any scar off.
    probe = { ...HOME.probe }; site = { ...HOME.site };
    setPaused(false); restart();
  });
  document.addEventListener("langchange", () => { syncLabels(); setPaused(paused); updateReadouts(); resize(); });

  // A press on the sheet does what the tool says; one on a mark takes hold of it.
  const spot = (ev) => { const r = canvas.getBoundingClientRect(); return { x: (ev.clientX - r.left - L.x0) / L.scale, y: (ev.clientY - r.top - L.top) / L.scale }; };
  const on = (p) => p.x >= 0 && p.x < COLS * DX && p.y >= 0 && p.y < ROWS * DX;
  const keep = (p) => ({ x: Math.min(COLS * DX - 0.3, Math.max(0.3, p.x)), y: Math.min(ROWS * DX - 0.3, Math.max(0.3, p.y)) });
  const grabbed = (p) => { const near = (q) => Math.hypot(p.x - q.x, p.y - q.y) * L.scale < 16; return near(probe) ? "probe" : near(site) ? "site" : null; };
  function paint(p) {
    wound({ ...p, r: tool === "cut" ? 0.4 : 0.6 }, tool === "cut");
    forget();
    light(null);
  }
  const poke = (p) => { live.press(p.x, p.y, PRESS); quiet = false; window.SFX?.tone({ freq: 240, dur: 0.12, type: "triangle", gain: 0.14 }); };
  let hand = null;
  canvas.addEventListener("pointerdown", (ev) => {
    const p = spot(ev);
    if (!on(p)) return;
    const mark = grabbed(p);
    hand = { id: ev.pointerId, mark, from: p, touch: ev.pointerType === "touch" };
    if (mark || tool !== "poke") canvas.setPointerCapture(ev.pointerId);
    if (mark) return;
    if (tool !== "poke") paint(p);
    else if (!hand.touch) poke(p);       // a finger may only be scrolling: it counts when it is lifted
  });
  canvas.addEventListener("pointermove", (ev) => {
    const p = spot(ev);
    if (!hand || hand.id !== ev.pointerId) { canvas.style.cursor = on(p) ? (grabbed(p) ? "grab" : "crosshair") : ""; return; }
    if (hand.mark === "probe") { probe = keep(p); attend(); }
    else if (hand.mark === "site") { site = keep(p); extra = null; }
    else if (tool !== "poke" && on(p)) paint(p);
  });
  canvas.addEventListener("pointerup", (ev) => {
    if (hand && hand.touch && !hand.mark && tool === "poke" && Math.hypot(spot(ev).x - hand.from.x, spot(ev).y - hand.from.y) < 0.6) poke(hand.from);
    hand = null;
  });
  canvas.addEventListener("pointercancel", () => { hand = null; });
  canvas.addEventListener("touchstart", (ev) => { const p = spot(ev.touches[0]); if (on(p) && grabbed(p)) ev.preventDefault(); }, { passive: false });

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    CW = canvas.clientWidth || 640;
    L = layout();
    CH = Math.round(L.H);
    canvas.style.height = `${CH}px`;
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  window.addEventListener("resize", resize);
  if (document.fonts) document.fonts.ready.then(resize);      // a line broken to fit another face

  if (window.CSVExport) {
    window.CSVExport.attach("csv-btn", () => ({
      name: "heart.csv",
      title: "Heart muscle — the electrode and the electrocardiogram",
      columns: ["time_ms", "voltage_mV", "ecg_arbitrary"],
      rows: trace.map(([t, v, e]) => [t, REST + SWING * v, e]),
      meta: {
        pacemaker_per_min: set.rate, diffusion_cm2_per_s: live.dials.D, tau_close_ms: live.dials.tclose, tau_open_ms: live.dials.topen,
        beats_per_min: rate(), speed_cm_per_s: heard.speed, speed_in_theory_cm_per_s: book.speed(live.dials.D), action_potential_ms: heard.apd,
        centres: live.centres().length, extra_beats: tries.map((q) => `${q.delay.toFixed(0)} ms ${q.what}`).join("; ") || "none",
      },
    }));
  }

  probe = { ...HOME.probe }; site = { ...HOME.site };
  syncLabels();
  restart();
  advance(210);                          // so that what is first seen is a wave on its way
  resize();
  requestAnimationFrame(tick);

  /** What tests/experiments/heart.test.mjs measures the tissue through. */
  window.__heart = {
    constants: { COLS, ROWS, DX, T_IN, T_OUT, GATE, REST, SWING, TISSUE, PRESS, ROUND_SCAR },
    sheet, book, live, advance,
    state: () => ({
      t: live.t, dials: { ...live.dials }, set: { ...set }, rate: rate(), gaps: [...heard.gaps], speed: heard.speed, apd: heard.apd,
      centres: live.centres(), mean, mood, quiet, waiting: Boolean(extra), tries: tries.map((q) => ({ ...q })), probe: { ...probe }, site: { ...site }, paused,
    }),
    trace: () => trace.map((q) => [...q]),
    /** Two beats at once, from the two sides: what the page's first question is about. */
    collide() { restart(); for (const x of [0, COLS * DX]) live.press(x, ROWS * DX / 2, PACER.r); quiet = false; },
    text: () => Object.fromEntries(["rate", "speed", "apd", "length", "centres", "mood"].map((k) => [k, el(`out-${k}`).textContent.trim()])),
  };
})();
