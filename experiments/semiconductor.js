/*
 * Semiconductors — the simulation behind experiments/semiconductor.html.
 *
 * Three pieces of germanium, 4 × 0.8 × 0.375 µm, side by side across one
 * battery: a pure one, one with phosphorus in it and one with boron. Every
 * electron and every hole in them is followed by itself.
 *
 * WHAT A CARRIER DOES
 * -------------------
 *   flies      in a straight line, bent by whatever field and magnet there are,
 *   collides   after 0.097 µm on average (an electron) or 0.063 µm (a hole),
 *              however fast it is going, and leaves the collision in any
 *              direction with a speed that belongs to the crystal's temperature,
 *   appears    because heat breaks a bond: an electron and a hole together,
 *              anywhere, at a rate that depends on the temperature alone,
 *   vanishes   when it meets one of the other kind in the same small cell.
 *
 * Germanium and not silicon, because a piece this size holds 28 pairs of
 * germanium's carriers at room temperature and a hundredth of a pair of
 * silicon's.
 *
 * WHAT COMES OUT OF IT
 * --------------------
 *   Ohm's law        A current in proportion to the voltage, out of particles
 *                    that hardly notice the field; and above half a volt less
 *                    than in proportion, because the field heats them.
 *   mobility         4ql/3√(2πmkT), and so falling as T to the −3/2.
 *   kT/q             The ratio of how fast they wander to how fast they drift.
 *   np = ni²         In all three. Doping one kind in drives the other out.
 *   the gap          Heating the pure one from 280 to 370 K and watching the
 *                    ammeter gives 0.785 eV back, which went in only as how
 *                    much oftener heat breaks a bond.
 *   the sign         N and P carry the same current the same way. A magnet
 *                    piles charge on the edges, of opposite signs.
 *
 * WHAT IS PUT IN BY HAND
 * ----------------------
 * The two masses and mean free paths; the pair rate, from the density Morin
 * and Maita measured in 1954. Pairs come and go tens of millions of times too
 * fast, in both directions alike, or no reader would ever see one: that sets
 * how soon the balance is reached and not where it is. Carriers do not feel
 * each other except through the charge on the edges, and the crystal stays at
 * the temperature it is set to however hot its carriers get.
 */
(() => {
  const el = (id) => document.getElementById(id);
  const canvas = el("stage");
  const ctx = canvas.getContext("2d");
  const i18nText = (key, fallback) => (window.i18n && window.i18n.t(key)) || fallback;

  // ── Germanium ───────────────────────────────────────────────────────────
  // Micrometres and picoseconds, so a velocity of 1 is a million metres a second.
  const Q = 1.602176634e-19, KB = 1.380649e-23, M0 = 9.1093837e-31, E0 = 8.8541878128e-12;
  const EPS = 16 * E0;                    // F/m
  const LONG = 4, TALL = 0.8, DEEP = 0.375, VOL = LONG * TALL * DEEP * 1e-12;   // µm; cm³
  const ELECTRON = { q: -1, m: 0.12, free: 0.0974 };    // charge, mass in electron masses, mean free path at 300 K
  const HOLE = { q: 1, m: 0.21, free: 0.0628 };
  const GAP = 0.785;                                    // eV
  /** Pairs in balance: n·p in cm⁻⁶. Morin & Maita, Phys. Rev. 94, 1525 (1954). */
  const balance = (T) => 3.10e32 * T ** 3 * Math.exp(-GAP * Q / (KB * T));
  const thermal = (kind, T) => Math.sqrt(KB * T / (kind.m * M0)) * 1e-6;       // µm/ps, along any one axis

  const STEP = 0.04;                      // ps, an eighth of the time between an electron's collisions
  const NX = 40, NY = 8, CELLS = NX * NY, WIDEST = 40;
  // How often a pair sharing a cell goes, per ps. Any number would do for where
  // the balance lies. This one has a carrier in the pure piece live 33 ps, a
  // hundred collisions, hot or cold: long enough to be going at its proper speed.
  const meeting = (T) => 0.35 * Math.sqrt(balance(300) / balance(T));

  /* Chance, some hundred million times a second. Math.random would be most of
     the bill; this is Chris Doty-Humphrey's sfc32, started from it. */
  let ra = Math.random() * 2 ** 32 | 0, rb = Math.random() * 2 ** 32 | 0, rc = Math.random() * 2 ** 32 | 0, rd = 1;
  function rand() {
    const t = (ra + rb | 0) + rd | 0;
    rd = rd + 1 | 0; ra = rb ^ rb >>> 9; rb = rc + (rc << 3) | 0; rc = (rc << 21 | rc >>> 11) + t | 0;
    return (t >>> 0) / 4294967296;
  }
  for (let k = 0; k < 20; k++) rand();
  let spare = null;
  function gauss() {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let u, v, s;
    do { u = 2 * rand() - 1; v = 2 * rand() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
    const f = Math.sqrt(-2 * Math.log(s) / s);
    spare = v * f;
    return u * f;
  }

  const FIELDS = ["x", "y", "vx", "vy", "vz", "left", "far"];
  function carriers(kind, room) {
    const c = { kind, n: 0, tag: -1, drift: 0, side: 0, crossed: 0 };
    for (const f of FIELDS) c[f] = new Float64Array(room);
    return c;
  }
  function add(s, c, x, y) {
    if (c.n === c.x.length) return;
    const i = c.n++, v = thermal(c.kind, s.T);
    c.x[i] = x; c.y[i] = y; c.vx[i] = v * gauss(); c.vy[i] = v * gauss(); c.vz[i] = v * gauss();
    c.left[i] = -Math.log(1 - rand());           // mean free paths still to go
    c.far[i] = NaN;                                     // not in the race that measures wandering until the next start
  }
  function drop(c, i) {
    const j = --c.n;
    if (c.tag === i) c.tag = -1; else if (c.tag === j) c.tag = i;
    if (i !== j) for (const f of FIELDS) c[f][i] = c[f][j];
  }

  /** A piece with `dope` atoms in it, donors if positive and acceptors if negative; or `wide` such pieces, one above the other. */
  function crystal(dope, T, wide = 1, room = 4000) {
    const s = { dope, T, wide, t: 0, Ey: 0, since: 0, born: 0, met: 0, events: null, e: carriers(ELECTRON, room), h: carriers(HOLE, room) };
    const half = Math.abs(dope) / 2, pairs = Math.sqrt(balance(T)) * VOL;
    const few = Math.round((Math.hypot(half, pairs) - half) * wide);           // about the balance; it finds the rest
    for (const [c, extra] of [[s.e, Math.max(0, dope)], [s.h, Math.max(0, -dope)]]) {
      for (let k = extra * wide + few; k > 0; k--) add(s, c, rand() * LONG, rand() * TALL * wide);
    }
    return s;
  }

  /*
   * The speed a carrier leaves a collision with. Fast ones collide oftener, so
   * for the crowd to stay at the crystal's temperature what leaves has to be
   * fast ones too, in the same proportion: energy −kT ln(u₁u₂) if collisions
   * came at any moment, thinned a little because here they come at the end of a
   * step. Without the thinning the crowd ran 2% hot with nothing pushing it.
   */
  function fresh(v0, per) {
    for (;;) {
      const v = v0 * Math.sqrt(-2 * Math.log((1 - rand()) * (1 - rand()))), x = v * per, u = rand();
      if (u < 1 - x / 2 || u * x < 1 - Math.exp(-x)) return v;        // the first is the second, sooner
    }
  }

  /** Fly one kind of carrier for dt, colliding on the way. */
  function fly(s, c, dt, Ex, B) {
    const { kind, x, y, vx, vy, vz, left, far } = c, tall = TALL * s.wide, a = kind.q * Q / (kind.m * M0) * 1e-18;     // V/m to µm/ps²
    const px = a * Ex * dt / 2, py = a * s.Ey * dt / 2, per = dt * s.T / (kind.free * 300), v0 = thermal(kind, s.T);
    const tn = Math.tan(kind.q * Q * B / (kind.m * M0) * 1e-12 * dt / 2), sn = 2 * tn / (1 + tn * tn);
    let drift = 0, side = 0, crossed = 0;
    for (let i = 0; i < c.n; i++) {
      // Half the push, the magnet's turn, the other half (Boris 1970).
      const ux = vx[i], uy = vy[i];
      let wx = ux + px, wy = uy + py;
      if (B) { const k = wx + wy * tn; wy -= k * sn; wx = k + wy * tn; }
      wx += px; wy += py;
      // It covers the ground at the mean of the speeds it left and arrived with.
      const mx = (ux + wx) / 2, my = (uy + wy) / 2;
      let X = x[i] + mx * dt, Y = y[i] + my * dt;
      drift += mx; side += my; far[i] += vz[i] * dt;
      // Out at one end and in at the other, which is what a wire does.
      if (X >= LONG) { X -= LONG; crossed++; } else if (X < 0) { X += LONG; crossed--; }
      // Top and bottom likewise: this is a strip out of the middle of a wider crystal.
      if (Y >= tall) Y -= tall; else if (Y < 0) Y += tall;
      x[i] = X; y[i] = Y;
      left[i] -= Math.sqrt(wx * wx + wy * wy + vz[i] * vz[i]) * per;
      if (left[i] <= 0) {
        const v = fresh(v0, per);
        let a, b, r;                                    // any direction: Marsaglia 1972
        do { a = 2 * rand() - 1; b = 2 * rand() - 1; r = a * a + b * b; } while (r >= 1);
        const f = 2 * v * Math.sqrt(1 - r);
        wx = a * f; wy = b * f; vz[i] = v * (1 - 2 * r);
        left[i] = -Math.log(1 - rand());
      }
      vx[i] = wx; vy[i] = wy;
    }
    c.drift = drift; c.side = side; c.crossed += crossed;
  }

  const head = new Int32Array(CELLS * WIDEST), asked = new Int32Array(CELLS * WIDEST);
  const next = new Int32Array(8000), dead = new Uint8Array(8000), gone = new Int32Array(8000);
  const cell = (x, y, rows) => Math.min(NX - 1, x / LONG * NX | 0) + NX * Math.min(rows - 1, y / TALL * NY | 0);
  /*
   * Pairs that met go, and pairs that heat made come.
   *
   * In a cell with a electrons and b holes one pair goes with probability p·a·b,
   * and one comes with p·(ni/cell)², anywhere in the cell. Those undo each
   * other exactly, step for step, when the carriers are strewn at random with
   * np = ni². Letting every pair try its luck, so that two could go at once,
   * left 3% too many; bringing both in at one point, where they stay together
   * longer than a pair that merely met, left 1% too few.
   */
  function pairs(s, dt) {
    const { e, h } = s, rows = NY * s.wide, p = meeting(s.T) * dt;
    if (e.n && h.n) {
      const [few, many] = e.n < h.n ? [e, h] : [h, e];
      let lost = 0;
      head.fill(-1, 0, NX * rows); asked.fill(0, 0, NX * rows);
      for (let i = 0; i < few.n; i++) { const k = cell(few.x[i], few.y[i], rows); next[i] = head[k]; head[k] = i; dead[i] = 0; }
      for (let i = 0; i < many.n; i++) {
        const k = cell(many.x[i], many.y[i], rows);
        for (let j = head[k]; j >= 0; j = next[j]) {
          if (rand() * (1 - p * asked[k]++) >= p) continue;
          dead[j] = 1; gone[lost++] = i; head[k] = -1; s.met++;
          if (s.events) s.events.push([few.x[j], few.y[j], -1]);
          break;
        }
      }
      if (lost) {
        for (let i = few.n - 1; i >= 0; i--) if (dead[i]) drop(few, i);
        while (lost) drop(many, gone[--lost]);
      }
    }
    // Anywhere, whatever else is there and however it is doped.
    const L = Math.exp(-p * balance(s.T) * VOL * VOL / CELLS * s.wide);
    for (let u = rand(); u > L; u *= rand()) {
      const i = rand() * NX | 0, j = rand() * rows | 0;
      for (const c of [e, h]) add(s, c, (i + rand()) * LONG / NX, (j + rand()) * TALL / NY);
      s.born++;
      if (s.events) s.events.push([(i + 0.5) * LONG / NX, (j + 0.5) * TALL / NY, 1]);
    }
  }

  /** The piece dt picoseconds later, with V volts end to end and a magnet of B tesla facing the reader. */
  function step(s, dt, V, B) {
    const Ex = V / (LONG * 1e-6);
    fly(s, s.e, dt, Ex, B); fly(s, s.h, dt, Ex, B);
    // What drifts sideways is stopped at the edges of the crystal, and the charge piled there pushes the rest back.
    if (B || s.Ey) s.Ey -= Q * (s.h.side - s.e.side) * 1e6 / (VOL * s.wide * 1e-6) / EPS * dt * 1e-12;
    s.t += dt; s.since += dt;
    if (s.since >= 2 * STEP - 1e-9) { pairs(s, s.since); s.since = 0; }
  }
  /** The current through one piece just now, in amperes: what its charges induce in the wire as they move (Ramo 1939). */
  const flowing = (s) => Q * (s.h.drift - s.e.drift) / LONG * 1e12 / s.wide;

  // ── Measuring ───────────────────────────────────────────────────────────
  /*
   * A running mean that knows how good it is. It keeps between 32 and 64 blocks
   * and doubles their length as time goes on. The mean's error is the scatter of
   * the blocks, stretched by how much each one takes after the one before: the
   * charge on the edges remembers itself for 20 ps, and blocks of 8 taken for
   * strangers put the error at 40% of what it was.
   */
  function tally(size) {
    const t = { time: 0, sum: new Float64Array(size), len: 2, blocks: [], cur: new Float64Array(size), curT: 0 };
    t.add = (values, dt) => {
      for (let i = 0; i < size; i++) { t.sum[i] += values[i] * dt; t.cur[i] += values[i] * dt; }
      t.time += dt; t.curT += dt;
      if (t.curT < t.len - 1e-9) return;
      t.blocks.push(t.cur.map((v) => v / t.curT)); t.cur.fill(0); t.curT = 0;
      if (t.blocks.length === 64) {
        t.blocks = t.blocks.filter((_, i) => i % 2).map((b, i) => b.map((v, k) => (v + t.blocks[2 * i][k]) / 2));
        t.len *= 2;
      }
    };
    t.mean = (i) => (t.time ? t.sum[i] / t.time : NaN);
    t.error = (i) => {
      const n = t.blocks.length;
      if (n < 8) return Infinity;
      const m = t.blocks.reduce((s, b) => s + b[i], 0) / n;
      let own = 0, along = 0;
      for (let k = 0; k < n; k++) { own += (t.blocks[k][i] - m) ** 2; if (k) along += (t.blocks[k][i] - m) * (t.blocks[k - 1][i] - m); }
      const alike = own ? Math.max(0, Math.min(0.95, along / own + 1 / n)) : 0;
      return Math.sqrt(own / (n - 1) / n * (1 + alike) / (1 - alike));
    };
    return t;
  }
  const I = 0, NE = 1, NH = 2, NP = 3, VE = 4, VH = 5, EY = 6;       // what a gauge writes down

  /*
   * What the reader watches is a few picoseconds a second, and a minute of it
   * is not enough to read an ammeter to 1%. So each piece has a twin out of
   * sight, the same crystal across the same battery, run as fast as the machine
   * will go, and the numbers on the page are read off the twins.
   *
   * A twin is as many pieces together as it takes to hold a few hundred of the
   * commoner carrier. Eight pairs that must stay as many electrons as holes
   * are on average a quarter of a pair short of the balance, and 3% of a cold
   * crystal's current was going missing that way.
   */
  function gauge(dope, T, V, B) {
    const wide = Math.max(1, Math.min(WIDEST, Math.round(250 / Math.max(...book.count(dope, T)))));
    // With a magnet the edges charge like a condenser through the crystal's own
    // resistance. This is its time constant in ps: how long they take to fill,
    // and how long they remember being fuller than usual.
    const memory = B ? EPS / (book.sigma(dope, T) * 100) * 1e12 : 0;
    return { s: crystal(dope, T, wide), V, B, memory, seen: tally(7), settled: !B, race: [0, 0], start: -1, half: null, spent: 0 };
  }
  /** Run a twin for some milliseconds. */
  function run(g, ms) {
    const { s, V, B, race } = g, { wide } = s, row = new Float64Array(7), t0 = performance.now();
    do {
      for (let k = 0; k < 8; k++) {
        step(s, STEP, V, B);
        if (s.t < 6) continue;                          // they set out from rest
        if (!g.settled && s.t > 6 + 4 * g.memory) { g.settled = true; g.seen = tally(7); }      // full: begin afresh
        row[I] = flowing(s); row[NE] = s.e.n / wide; row[NH] = s.h.n / wide; row[NP] = row[NE] * row[NH];
        row[VE] = s.e.drift / wide; row[VH] = s.h.drift / wide; row[EY] = s.Ey;
        g.seen.add(row, STEP);
        // How far the commoner kind has strayed along the one axis nothing pushes on, after 4 ps and after 10.
        const c = s.dope < 0 ? s.h : s.e, at = s.t - g.start;
        if (g.start < 0 || at >= 10) {
          if (g.start >= 0) { race[0] += spread(c) - g.half; race[1]++; }
          c.far.fill(0); g.start = s.t; g.half = null;
        } else if (g.half === null && at >= 4) g.half = spread(c);
      }
    } while (performance.now() - t0 < ms);
    g.spent += performance.now() - t0;
    return g;
  }
  function spread(c) {
    let sum = 0, k = 0;
    for (let i = 0; i < c.n; i++) if (!Number.isNaN(c.far[i])) { sum += c.far[i] ** 2; k++; }
    return k ? sum / k : 0;
  }
  /** A Hall voltage says nothing, not even its sign, until it has been watched for thirty of its own time constants. */
  const full = (g) => g.settled && g.seen.time >= 30 * g.memory;
  /** What a twin has to say. */
  function reading(g) {
    const { seen, s, V, B, race } = g, m = (i) => seen.mean(i), field = V / (LONG * 1e-6), area = TALL * DEEP * 1e-8;
    return {
      T: s.T, dope: s.dope, V, B, time: seen.time, races: race[1],
      I: m(I), dI: seen.error(I), n: m(NE), p: m(NH), np: m(NP), dnp: seen.error(NP),
      muE: V ? -m(VE) * 1e6 / field / m(NE) * 1e4 : NaN,                       // cm²/Vs
      muH: V ? m(VH) * 1e6 / field / m(NH) * 1e4 : NaN,
      sigma: V ? m(I) / V * LONG * 1e-4 / area : NaN,                          // S/cm
      dsigma: V ? seen.error(I) / Math.abs(V) * LONG * 1e-4 / area : NaN,
      D: race[1] ? race[0] / race[1] / 12 * 1e4 : NaN,                         // cm²/s: half of ⟨z²⟩ gained, per time
      hall: full(g) ? m(EY) * TALL * 1e-6 : NaN, dhall: seen.error(EY) * TALL * 1e-6,          // V, lower edge against upper
    };
  }
  /** Straight line through ln σ against 1/T, each point counting for as much as it is good. Its slope is −gap/2k. */
  function gapFrom(points) {
    const p = points.filter((q) => q.sigma > 0 && q.dsigma > 0 && q.dsigma < 0.3 * q.sigma);
    if (p.length < 4 || Math.max(...p.map((q) => q.T)) - Math.min(...p.map((q) => q.T)) < 40) return null;
    let w = 0, wx = 0, wy = 0, wxx = 0, wxy = 0;
    for (const q of p) {
      const k = (q.sigma / Math.hypot(q.dsigma, 0.004 * q.sigma)) ** 2, x = 1 / q.T, y = Math.log(q.sigma);
      w += k; wx += k * x; wy += k * y; wxx += k * x * x; wxy += k * x * y;
    }
    const det = w * wxx - wx * wx;
    return { gap: -2 * KB / Q * (w * wxy - wx * wy) / det, error: 2 * KB / Q * Math.sqrt(w / det) };
  }

  // ── What the books say, to hold the numbers against ─────────────────────
  /** Mobility in m²/Vs of carriers that go one mean free path between collisions, whatever their speed. */
  function ideal(kind, T) { return 4 / 3 * Q * kind.free * (300 / T) * 1e-6 / Math.sqrt(2 * Math.PI * kind.m * M0 * KB * T); }
  const book = {
    mu: (kind, T) => ideal(kind, T) * 1e4,
    /** Electrons and holes in the piece: more of one by the number of dopants, and np = ni². */
    count(dope, T) { const h = dope / 2, r = Math.hypot(h, Math.sqrt(balance(T)) * VOL); return [r + h, r - h]; },
    sigma(dope, T) { const [n, p] = book.count(dope, T); return Q * (n * book.mu(ELECTRON, T) + p * book.mu(HOLE, T)) / VOL; },
  };

  // ── The page's state ────────────────────────────────────────────────────
  const input = { V: el("voltage"), T: el("temperature"), dope: el("doping"), B: el("magnet"), speed: el("speed") };
  const read = () => ({ V: +input.V.value, T: +input.T.value, dope: +input.dope.value, B: +input.B.value, speed: 10 ** +input.speed.value });
  const SORTS = [0, 1, -1];               // pure, N, P
  const HOT = [280, 290, 300, 310, 320, 330, 340, 350, 360, 370];
  // How many ms a twin is run for: left alone; at a stop of the sweep; and where
  // nothing may move, which goes for the figures in the picture as well.
  const ENOUGH = 2500, A_STOP = [260, 70, 70], A_GLANCE = 150;
  /** Long enough, and with something to show for it: a slow machine takes longer and does not go without. */
  const ripe = (g, ms) => g.spent >= ms && g.seen.blocks.length >= 16 && full(g);

  let shown = [], twins = [], points = SORTS.map(() => new Map());
  let sweep = null;                       // { k, home } while the temperature is being climbed
  let paused = false;
  const still = () => Boolean(window.ReducedMotion && window.ReducedMotion.active);

  function pieces() {
    const c = read();
    shown = SORTS.map((d) => {
      const s = Object.assign(crystal(d * c.dope, c.T), { events: [], marks: [], trails: [], charge: 0 });
      for (let k = 0; k < 40; k++) step(s, STEP, 0, 0);
      s.events.length = 0;
      return s;
    });
  }
  /** The setting changed, so the twins begin again. */
  function measure() {
    const c = read();
    twins = SORTS.map((d) => gauge(d * c.dope, c.T, c.V, c.B));
  }
  function note() {
    twins.forEach((g, k) => {
      if (!g.V || !ripe(g, 0)) return;
      const r = reading(g), old = points[k].get(r.T);
      if (!old || old.time < r.time || old.V !== r.V || old.B !== r.B) points[k].set(r.T, r);
    });
  }
  /** Everything a frame has time for, shared between the twins that still have something to learn. */
  function work(ms) {
    const todo = twins.filter((g, k) => !ripe(g, paused ? 0 : sweep ? A_STOP[k] : still() ? A_GLANCE : ENOUGH));
    for (const g of todo) run(g, ms / todo.length);
    note();
    if (sweep && !paused && !todo.length) {
      if (++sweep.k < HOT.length) setT(HOT[sweep.k]);
      else { const { home } = sweep; sweep = null; setT(home); }
    }
  }
  function setT(T) {
    input.T.value = String(T); syncLabels();
    for (const s of shown) s.T = T;
    measure();
  }
  function startSweep() {
    if (!+input.V.value) { input.V.value = input.V.defaultValue; syncLabels(); }
    points = SORTS.map(() => new Map());
    sweep = { k: 0, home: sweep ? sweep.home : +input.T.value };
    setT(HOT[0]);
  }

  // ── Drawing ─────────────────────────────────────────────────────────────
  const FACE = "Pretendard Variable, Pretendard, system-ui, sans-serif";
  const INK = "#edf1ef", MUTED = "#9ea2a0", GRID = "#262c2a", LINE = "#4b5552", METAL = "#959997";
  const BLUE = "#74aee0", RED = "#e88573", GREEN = "#9bd8af", AMBER = "#f8bb78", MINT = "#95dad5", YELLOW = "#f9d27b";
  const TONE = [MINT, BLUE, RED], GROUND = ["#1b201f", "#181e22", "#1f1b19"];
  let CW = 700, CH = 800, L = null;

  function layout() {
    const narrow = CW < 560, x0 = narrow ? 30 : 58, x1 = CW - (narrow ? 46 : 74), h = Math.round((x1 - x0) * TALL / LONG);
    const top = narrow ? 70 : 74, each = h + (narrow ? 58 : 62), rows = SORTS.map((_, k) => top + 22 + k * each);
    const chart = { y: top + 3 * each + (narrow ? 62 : 44), h: narrow ? 170 : 200 };
    return { narrow, x0, x1, h, rows, wire: 40, left: x0 - (narrow ? 16 : 30), right: x1 + (narrow ? 38 : 58), chart, H: chart.y + chart.h + 34 };
  }
  const font = (size, weight = 400) => `${weight} ${size}px ${FACE}`;
  function text(s, x, y, colour = INK, size = 12, align = "left", weight = 400) {
    ctx.font = font(size, weight); ctx.fillStyle = colour; ctx.textAlign = align;
    ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  function stroke(colour, width, dash, path) {
    ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
  }
  const signed = (v, n) => `${v < -(0.5 * 10 ** -n) ? "−" : ""}${Math.abs(v).toFixed(n)}`;
  const amps = (A) => { const v = Math.abs(A) * 1e6; return `${signed(A * 1e6, v < 0.0995 ? 3 : v < 9.995 ? 2 : 1)} µA`; };
  const SUPER = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const power = (n) => "10" + String(n).split("").map((c) => SUPER[c]).join("");
  const sci = (v, digits = 1) => {
    if (!v) return "0";
    let e = Math.floor(Math.log10(v)), m = v / 10 ** e;
    if (+m.toFixed(digits) >= 10) { m /= 10; e++; }
    return `${m.toFixed(digits)} × ${power(e)}`;
  };
  const blend = (a, b, f) => {
    const p = (h, i) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
    return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * f)).join(",")})`;
  };
  const DIM_BLUE = blend("#181e22", BLUE, 0.62), DIM_RED = blend("#1f1b19", RED, 0.62);
  const names = () => [i18nText("smcPure", "Pure"), i18nText("typeNType", "N-type"), i18nText("typePType", "P-type")];

  function drawCircuit(c) {
    const { x0, x1, wire, left, right, rows, h, narrow } = L, last = rows[2] + h / 2, bx = x0 + (x1 - x0) * 0.3;
    stroke(METAL, 2, [], () => {
      ctx.moveTo(c.V ? bx - 5 : right, wire); ctx.lineTo(left, wire); ctx.lineTo(left, last);
      if (c.V) { ctx.moveTo(bx + 5, wire); ctx.lineTo(right, wire); }
      ctx.moveTo(right, wire); ctx.lineTo(right, last);
      for (const y of rows) { ctx.moveTo(left, y + h / 2); ctx.lineTo(x0 - 6, y + h / 2); ctx.moveTo(x1 + 6, y + h / 2); ctx.lineTo(right, y + h / 2); }
    });
    if (c.V) {
      const plus = c.V > 0 ? -5 : 5;       // the long plate
      stroke(INK, 2, [], () => { ctx.moveTo(bx + plus, wire - 13); ctx.lineTo(bx + plus, wire + 13); });
      stroke(INK, 4, [], () => { ctx.moveTo(bx - plus, wire - 7); ctx.lineTo(bx - plus, wire + 7); });
      text("+", bx + plus * 3.2, wire + 19, RED, 14, "center", 600);
      text("−", bx - plus * 3.2, wire + 19, BLUE, 14, "center", 600);
      text(`${signed(c.V, 2)} V`, bx, wire - 20, INK, 15, "center", 600);
    } else text(i18nText("smcNoBattery", "0 V, no battery"), bx, wire - 12, MUTED, 12, "center");
    if (c.B) {
      const mx = x0 + (x1 - x0) * 0.66, s = `${c.B.toFixed(2)} T`;
      stroke(YELLOW, 1.6, [], () => ctx.arc(mx, wire - 25, 6, 0, 7));
      ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(mx, wire - 25, 2, 0, 7); ctx.fill();
      text(s, mx + 12, wire - 20, INK, 15, "left", 600);
      if (!narrow) text(i18nText("smcTowards", "magnet, facing you"), mx + 66, wire - 20, MUTED, 12);
    }
  }

  function drawPiece(k, c) {
    const s = shown[k], g = twins[k], { x0, x1, h, narrow, right } = L, y = L.rows[k], scale = (x1 - x0) / LONG;
    const PX = (x) => x0 + x * scale, PY = (v) => y + h - v * scale;
    ctx.fillStyle = GROUND[k]; ctx.fillRect(x0, y, x1 - x0, h);
    ctx.fillStyle = METAL; ctx.fillRect(x0 - 6, y, 6, h); ctx.fillRect(x1, y, 6, h);

    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y, x1 - x0, h); ctx.clip();
    if (c.B) {
      ctx.strokeStyle = "#39423f"; ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
        const X = x0 + (i + 0.5) / 8 * (x1 - x0), Y = y + (j + 0.5) / 2 * h;
        ctx.beginPath(); ctx.arc(X, Y, 5, 0, 7); ctx.moveTo(X + 1, Y); ctx.arc(X, Y, 1, 0, 7); ctx.stroke();
      }
    }
    // The dopants, which stay where they are: what a donor gave up leaves it positive.
    const ions = Math.abs(s.dope), up = s.dope > 0;
    ctx.strokeStyle = up ? blend(GROUND[1], GREEN, 0.4) : blend(GROUND[2], AMBER, 0.4); ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i < ions; i++) {
      const X = x0 + (0.006 + 0.988 * (i + 0.5) / ions) * (x1 - x0), Y = y + (0.05 + 0.9 * ((i * 0.6180339887) % 1)) * h, r = narrow ? 1.6 : 2.2;
      ctx.moveTo(X - r, Y); ctx.lineTo(X + r, Y);
      if (up) { ctx.moveTo(X, Y - r); ctx.lineTo(X, Y + r); }
    }
    ctx.stroke();
    // One of each kind, with the way it has come.
    for (const tr of s.trails) {
      ctx.strokeStyle = tr.q < 0 ? DIM_BLUE : DIM_RED; ctx.lineWidth = 1.3; ctx.lineJoin = "round";
      ctx.beginPath();
      tr.path.forEach(([X, Y, jump], i) => { if (!i || jump) ctx.moveTo(PX(X), PY(Y)); else ctx.lineTo(PX(X), PY(Y)); });
      ctx.stroke();
    }
    const n = s.e.n + s.h.n, R = Math.max(1.1, Math.min(narrow ? 2.4 : 3.2, 0.17 * Math.sqrt((x1 - x0) * h / Math.max(1, n))));
    for (const [q, colour] of [[s.h, RED], [s.e, BLUE]]) {
      ctx.fillStyle = colour; ctx.beginPath();
      for (let i = 0; i < q.n; i++) { const X = PX(q.x[i]), Y = PY(q.y[i]); ctx.moveTo(X + R, Y); ctx.arc(X, Y, R, 0, 7); }
      ctx.fill();
      if (q.tag >= 0) stroke(INK, 1.3, [], () => ctx.arc(PX(q.x[q.tag]), PY(q.y[q.tag]), R + 3, 0, 7));
    }
    // A pair made: a ring that opens. A pair lost: one that closes.
    for (const [X, Y, sign, age] of s.marks) {
      const f = age / 0.45;
      stroke(sign > 0 ? YELLOW : MUTED, 1.4 * (1 - f) + 0.3, [], () => ctx.arc(PX(X), PY(Y), 2 + 9 * (sign > 0 ? f : 1 - f), 0, 7));
    }
    ctx.restore();

    // The charge the magnet has piled up, one mark for each electron's worth.
    // From the twin once it knows: a piece this small trembles by 4 mV of its
    // own heat, which at a fifth of a volt is as much as the magnet does.
    const told = reading(g), across = Number.isFinite(told.hall) ? told.hall / (TALL * 1e-6) : s.charge;
    const heap = Math.round(EPS * Math.abs(across) * LONG * DEEP * 1e-12 / Q);
    if (c.B && heap) {
      for (const [edge, sign] of [[y + h - 4, across], [y + 4, -across]]) {
        stroke(sign > 0 ? AMBER : BLUE, 1.7, [], () => {
          for (let i = 0; i < heap; i++) { const X = x0 + (i + 0.5) / heap * (x1 - x0); ctx.moveTo(X - 3, edge); ctx.lineTo(X + 3, edge); if (sign > 0) { ctx.moveTo(X, edge - 3); ctx.lineTo(X, edge + 3); } }
        });
      }
    }

    const good = Number.isFinite(told.dI), name = names()[k];
    const w = text(name, x0, y - 8, TONE[k], 13, "left", 600);
    if (ions && !narrow) text(`${up ? i18nText("dopantPhosphorus", "phosphorus") : i18nText("dopantBoron", "boron")} ${ions}`, x0 + w + 10, y - 8, MUTED, 12);
    text(good ? amps(told.I) : "—", x1, y - 8, INK, 14, "right", 600);
    const mid = y + h / 2, ax = x1 + (narrow ? 22 : 34), rad = narrow ? 9 : 12;
    ctx.fillStyle = "#121716"; ctx.beginPath(); ctx.arc(ax, mid, rad, 0, 7); ctx.fill();
    stroke(MUTED, 1.5, [], () => ctx.arc(ax, mid, rad, 0, 7));
    text("A", ax, mid + 4, INK, narrow ? 11 : 12, "center", 600);
    if (c.V) {
      const d = c.V > 0 ? 1 : -1, X = (L.left + x0 - 6) / 2 + 1, size = narrow ? 3.5 : 5;
      ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.moveTo(X + size * d, mid); ctx.lineTo(X - size * d, mid - size); ctx.lineTo(X - size * d, mid + size); ctx.fill();
    }
    const foot = y + h + 17, a = text(`${i18nText("carrierElectrons", "electrons")} ${s.e.n}`, x0, foot, BLUE, 12);
    text(`${i18nText("carrierHoles", "holes")} ${s.h.n}`, x0 + a + 14, foot, RED, 12);
    if (c.B && Number.isFinite(told.hall) && good) text(`${i18nText("smcHall", "Hall")} ${signed(told.hall * 1000, 1)} mV`, x1, foot, YELLOW, 12, "right", 600);
  }

  /** Conductivity against temperature, spaced as 1/T so that a gap draws a straight line. */
  function drawChart(c) {
    const box = L.chart, { x0, narrow } = L, x1 = CW - (narrow ? 14 : 24), a = 1 / 266, b = 1 / 376;
    const X = (T) => x0 + (1 / T - a) / (b - a) * (x1 - x0), lo = -2.75, hi = 0.25, Y = (s) => box.y + box.h - (Math.log10(s) - lo) / (hi - lo) * box.h;
    for (const p of [-2, -1, 0]) {
      const y = Math.round(Y(10 ** p)) + 0.5;
      stroke(GRID, 1, [], () => { ctx.moveTo(x0, y); ctx.lineTo(x1, y); });
      text(["0.01", "0.1", "1"][p + 2], x0 - 6, y + 4, MUTED, 11, "right");
    }
    for (const T of [270, 290, 310, 330, 350, 370]) {
      stroke(GRID, 1, [], () => { ctx.moveTo(X(T), box.y); ctx.lineTo(X(T), box.y + box.h); });
      if (!narrow || T % 40 !== 30 || T === 270) text(T === 370 ? "370 K" : String(T), X(T), box.y + box.h + 16, MUTED, 11, "center");
    }
    const line = box.y - 12, title = i18nText("smcChart", "Conductivity (S/cm) against temperature");
    text(title, x0, narrow ? line - 17 : line, INK, 12, "left", 600);
    ctx.font = font(11);
    const key = [...names().map((n, k) => [TONE[k], n]), [MUTED, i18nText("smcFormula", "formula"), true]].map((q) => [...q.slice(0, 2), q[2], 14 + ctx.measureText(q[1]).width]);
    let kx = narrow ? x0 : x1 - key.reduce((s, q) => s + q[3] + 12, -12);
    for (const [colour, name, dash, w] of key) {
      if (dash) stroke(colour, 1.6, [4, 3], () => { ctx.moveTo(kx - 4, line - 4); ctx.lineTo(kx + 9, line - 4); });
      else { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(kx + 4, line - 4, 3.5, 0, 7); ctx.fill(); }
      text(name, kx + 12, line, MUTED, 11);
      kx += w + 12;
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, box.y - 4, x1 - x0, box.h + 4); ctx.clip();
    stroke(LINE, 1, [2, 4], () => { ctx.moveTo(X(c.T), box.y); ctx.lineTo(X(c.T), box.y + box.h); });
    SORTS.forEach((d, k) => {
      stroke(blend("#121716", TONE[k], 0.6), 1.3, [5, 4], () => {
        for (let T = 266; T <= 376; T += 2) { const y = Y(book.sigma(d * c.dope, T)); if (T === 266) ctx.moveTo(X(T), y); else ctx.lineTo(X(T), y); }
      });
    });
    SORTS.forEach((d, k) => {
      for (const p of points[k].values()) {
        if (!(p.sigma > 0)) continue;
        const now = p.T === c.T, x = X(p.T), y = Y(p.sigma);
        if (Number.isFinite(p.dsigma)) stroke(TONE[k], 1.4, [], () => { ctx.moveTo(x, Y(p.sigma + p.dsigma)); ctx.lineTo(x, Y(Math.max(1e-4, p.sigma - p.dsigma))); });
        ctx.fillStyle = TONE[k]; ctx.beginPath(); ctx.arc(x, y, now ? 5 : 3.5, 0, 7); ctx.fill();
        if (now) stroke(INK, 1.4, [], () => ctx.arc(x, y, 6.5, 0, 7));
      }
    });
    ctx.restore();
    const f = gapFrom([...points[0].values()]);
    if (f) text(i18nText("smcSlope", "slope of the pure one: a gap of {v} eV").replace("{v}", `${f.gap.toFixed(3)} ± ${f.error.toFixed(3)}`), x0 + 10, box.y + 14, MINT, 12, "left", 600);
  }

  function draw() {
    const c = read();
    ctx.fillStyle = "#121716"; ctx.fillRect(0, 0, CW, CH);
    drawCircuit(c);
    SORTS.forEach((_, k) => drawPiece(k, c));
    drawChart(c);
  }

  // ── Readouts ────────────────────────────────────────────────────────────
  function updateReadouts() {
    const c = read(), r = twins.map(reading), put = (id, s) => { const n = el(id); if (n.textContent !== s) n.textContent = s; };
    const num = (v, f) => (Number.isFinite(v) ? f(v) : "—"), whole = (v) => v.toFixed(0);
    const enough = r.every((q) => Number.isFinite(q.dI)), ni2 = balance(c.T) * VOL * VOL;
    // A mobility is a current for so many carriers: worth printing once the current is good to 5%.
    const firm = (q, v) => (q.dI < 0.05 * Math.abs(q.I) ? v : NaN), n = r[c.dope ? 1 : 0], p = r[c.dope ? 2 : 0];
    put("out-current", enough ? r.map((q) => signed(q.I * 1e6, 3)).join(" / ") : "—");
    put("out-np", enough ? r.map((q) => (q.dnp < 0.08 * ni2 ? (q.np / ni2).toFixed(2) : "—")).join(" / ") : "—");
    put("out-mu-e", `${num(firm(n, n.muE), whole)} / ${whole(book.mu(ELECTRON, c.T))}`);
    put("out-mu-h", `${num(firm(p, p.muH), whole)} / ${whole(book.mu(HOLE, c.T))}`);
    // How fast they wander over how fast they drift, for the electrons where there are most.
    const ratio = n.races > 60 ? firm(n, n.D / n.muE * 1000) : NaN;
    put("out-einstein", `${num(ratio, (v) => v.toFixed(1))} / ${(KB * c.T / Q * 1000).toFixed(1)}`);
    const f = gapFrom([...points[0].values()]);
    put("out-gap", `${f ? `${f.gap.toFixed(3)} ± ${f.error.toFixed(3)}` : "—"} / ${GAP.toFixed(3)}`);
    put("out-hall", c.B && enough ? r.map((s) => num(s.hall * 1000, (v) => signed(v, 1))).join(" / ") : "—");
    // One kind of carrier, from the current and the voltage it raised: n = 3π/8 · IB/(qtV).
    const dens = (s) => (s.dhall < 0.3 * Math.abs(s.hall) ? 3 * Math.PI / 8 * s.I * c.B / (Q * DEEP * 1e-6 * s.hall) * 1e-20 : NaN);
    put("out-hall-n", c.B && c.V && c.dope && enough ? r.slice(1).map((s) => num(dens(s), (v) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(2)} ± ${Math.abs(v * s.dhall / s.hall).toFixed(2)}`)).join(" / ") : "—");
  }

  // ── The loop ────────────────────────────────────────────────────────────
  function follow(s, dt) {
    // A path is a dozen picoseconds of where one carrier has been.
    for (const c of [s.e, s.h]) {
      if (c.kind.q * s.dope > 0 && Math.abs(s.dope) > 0) { c.tag = -1; continue; }        // only the commoner kind, where one is
      let tr = s.trails.find((q) => q.q === c.kind.q);
      if (c.tag < 0 || c.tag >= c.n) {
        if (tr) { tr.path.splice(0, 3); if (!tr.path.length) s.trails = s.trails.filter((q) => q !== tr); }
        else if (c.n) { c.tag = Math.random() * c.n | 0; tr = { q: c.kind.q, path: [], t: 0 }; s.trails.push(tr); }
        if (c.tag < 0) continue;
      }
      if (!tr) { tr = { q: c.kind.q, path: [], t: 0 }; s.trails.push(tr); }
      const X = c.x[c.tag], Y = c.y[c.tag], old = tr.path[tr.path.length - 1];
      tr.path.push([X, Y, old && (Math.abs(X - old[0]) > LONG / 2 || Math.abs(Y - old[1]) > TALL / 2), s.t]);
      while (tr.path.length && s.t - tr.path[0][3] > 9) tr.path.shift();
    }
    for (const e of s.events) if (s.marks.length < 24) s.marks.push([...e, 0]);
    s.events.length = 0;
    for (const m of s.marks) m[3] += dt;
    s.marks = s.marks.filter((m) => m[3] < 0.45);
    s.charge += (s.Ey - s.charge) * (1 - Math.exp(-dt / 0.35));
  }
  const buzz = window.SFX ? new window.SFX.Drone({ type: "square", freq: 120, gain: 0 }) : null;
  let last = 0;
  function tick(ts) {
    requestAnimationFrame(tick);
    const dt = last ? Math.min(0.05, Math.max(0, (ts - last) / 1000)) : 0;
    last = ts;
    const c = read();
    if (dt > 0 && !paused) {
      const span = dt * c.speed, k = Math.max(1, Math.ceil(span / STEP - 1e-6));
      for (const s of shown) { for (let i = 0; i < k; i++) step(s, span / k, c.V, c.B); follow(s, dt); }
    }
    // Where nothing moves no frame is waited for, so the reading may as well be done at once.
    work(still() ? 60 : sweep || paused ? 11 : 5);
    draw();
    updateReadouts();
    if (buzz) buzz.setGain(paused ? 0 : 0.02 * Math.min(1, Math.abs(c.V) * 2));
  }

  // ── Wiring ──────────────────────────────────────────────────────────────
  function syncLabels() {
    const c = read();
    el("voltage-value").textContent = signed(c.V, 2);
    el("temperature-value").textContent = c.T.toFixed(0);
    el("doping-value").textContent = c.dope ? sci(c.dope / VOL) : "0";
    el("magnet-value").textContent = c.B.toFixed(2);
    el("speed-value").textContent = c.speed.toFixed(c.speed < 9.95 ? 1 : 0);
  }
  input.V.addEventListener("input", () => { sweep = null; syncLabels(); measure(); });
  input.B.addEventListener("input", () => { sweep = null; syncLabels(); measure(); });
  input.T.addEventListener("input", () => { sweep = null; setT(+input.T.value); });
  input.dope.addEventListener("input", () => { sweep = null; syncLabels(); points[1].clear(); points[2].clear(); pieces(); measure(); });
  input.speed.addEventListener("input", syncLabels);
  el("reverse-btn").addEventListener("click", () => {
    input.V.value = String(-input.V.value);
    input.V.dispatchEvent(new Event("input", { bubbles: true }));
    window.SFX?.noise({ dur: 0.07, gain: 0.16, color: "pink", filter: "lowpass", freq: 340, q: 0.9 });
  });
  el("sweep-btn").addEventListener("click", startSweep);
  const pauseBtn = el("pause-btn");
  const setPaused = (on) => { paused = on; pauseBtn.textContent = on ? i18nText("waveResumeBtn", "Resume") : i18nText("wavePauseBtn", "Pause"); };
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  function restart() { sweep = null; points = SORTS.map(() => new Map()); syncLabels(); pieces(); measure(); }
  el("reset-btn").addEventListener("click", () => { setPaused(false); restart(); });
  document.addEventListener("langchange", () => { syncLabels(); setPaused(paused); updateReadouts(); });

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    CW = canvas.clientWidth || 640;
    L = layout();
    CH = L.H;
    canvas.style.height = `${CH}px`;
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (shown.length) draw();
  }
  window.addEventListener("resize", resize);

  if (window.CSVExport) {
    window.CSVExport.attach("csv-btn", () => {
      const c = read(), all = [...new Set(points.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b), f = gapFrom([...points[0].values()]);
      const names1 = ["pure", "n_type", "p_type"], now = twins.map(reading);
      return {
        name: "semiconductor.csv",
        title: "Germanium — conductivity against temperature",
        columns: ["temperature_K", ...names1.flatMap((n) => [`${n}_S_per_cm`, `${n}_error`])],
        rows: all.map((T) => [T, ...points.flatMap((m) => (m.has(T) ? [m.get(T).sigma, m.get(T).dsigma] : ["", ""]))]),
        meta: {
          voltage_V: c.V, magnet_T: c.B, dopants_per_cm3: c.dope / VOL, piece_um: `${LONG} x ${TALL} x ${DEEP}`,
          band_gap_eV: f ? f.gap : "not measured", band_gap_error_eV: f ? f.error : "not measured",
          ...Object.fromEntries(names1.flatMap((n, k) => [[`${n}_current_A`, now[k].I], [`${n}_electrons`, now[k].n], [`${n}_holes`, now[k].p], [`${n}_hall_V`, c.B ? now[k].hall : "no magnet"]])),
        },
      };
    });
  }

  syncLabels();
  pieces();
  measure();
  if (still()) while (!twins.every((g) => ripe(g, A_GLANCE))) work(50);      // read before it is first seen
  resize();
  requestAnimationFrame(tick);

  /** What tests/experiments/semiconductor.test.mjs measures the crystals through. */
  window.__semi = {
    constants: { Q, KB, M0, EPS, LONG, TALL, DEEP, VOL, STEP, CELLS, ELECTRON, HOLE, GAP },
    balance, book, crystal, step, flowing, gapFrom,
    /** A twin of its own, run for so many picoseconds of the crystal's time, and what it has to say. */
    measure(cfg, ps) {
      const c = { dope: 0, T: 300, V: 0.4, B: 0, ...cfg }, g = gauge(c.dope, c.T, c.V, c.B);
      do run(g, 0); while (!g.settled || g.seen.time < ps);
      return { ...reading(g), born: g.s.born, met: g.s.met, t: g.s.t, crossed: [g.s.e.crossed, g.s.h.crossed] };
    },
    /** Run the twins for so many ms each, now rather than over the next half minute, and read them. */
    settle(ms = ENOUGH) { while (twins.some((g) => !ripe(g, ms))) work(50); draw(); updateReadouts(); return this.read(); },
    set(cfg = {}) { for (const [k, v] of Object.entries(cfg)) input[k].value = String(k === "speed" ? Math.log10(v) : v); restart(); return this.read(); },
    read: () => ({ ...read(), sweep: sweep && sweep.k, paused, done: twins.every((g) => ripe(g, still() ? A_GLANCE : ENOUGH)), twins: twins.map(reading), shown: shown.map((s) => ({ dope: s.dope, T: s.T, t: s.t, n: s.e.n, p: s.h.n, Ey: s.Ey, born: s.born, met: s.met })) }),
    points: () => points.map((m) => [...m.values()].sort((a, b) => a.T - b.T)),
    text: () => Object.fromEntries(["current", "np", "mu-e", "mu-h", "einstein", "gap", "hall", "hall-n"].map((k) => [k, el(`out-${k}`).textContent.trim()])),
  };
})();
