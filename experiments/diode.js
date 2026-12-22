/*
 * PN junction — the simulation behind experiments/diode.html.
 *
 * Four micrometres of silicon, half of it doped with boron and half with
 * phosphorus, solved the way devices are designed: Poisson's equation for the
 * field and a continuity equation each for the electrons and the holes, all
 * three together, on 229 points.
 *
 *     d/dx(ε dφ/dx) = −q (p − n + N)
 *     ∂n/∂t =  (1/q) dJn/dx − R + G      Jn = qμn n E + qDn dn/dx
 *     ∂p/∂t = −(1/q) dJp/dx − R + G      Jp = qμp p E − qDp dp/dx
 *
 * R is recombination through defects (Shockley-Read-Hall) and G is light.
 *
 * WHAT COMES OUT OF IT
 * --------------------
 * None of these is written down in the part that computes them:
 *
 *   built-in voltage   What is left across the junction when nothing is
 *                      connected and no current flows. It agrees with
 *                      (kT/q) ln(p₀n₀/ni²) to the last digit.
 *   depletion layer    The dopants that have lost their carriers, added up.
 *                      Within 2% of √(2ε(V − 2kT/q)/q · (1/Na + 1/Nd)).
 *   the exponential    Shockley's law, to 1% around half a volt, and the
 *                      places where it stops being true: recombination below,
 *                      crowding and plain resistance above.
 *   one way only       At ±0.6 V the two currents differ by thirty million.
 *   a solar cell       Shine light on it and it drives a current with no
 *                      battery: q·G·(the layer + half of each side).
 *
 * The one thing it is told about its own ends is that metal holds the silicon
 * it touches at equilibrium. The battery's zero is the voltage the junction
 * made for itself, found by leaving the wires off.
 *
 * WHAT IS LEFT OUT
 * ----------------
 * One dimension; no avalanche or tunnelling, so the reverse current never
 * runs away; mobility that depends on the doping and the temperature but not
 * on the field.
 *
 * THE DOTS
 * --------
 * They are a second calculation and not a decoration. Each one is a walker
 * with the crystal's own mobility and diffusion, moving in the field the
 * solver found and replaced at the metal ends. Counting them through the
 * junction gives the solver's current back, which the suite does.
 */
(() => {
  const el = (id) => document.getElementById(id);
  const canvas = el("stage");
  const ctx = canvas.getContext("2d");
  const i18nText = (key, fallback) => (window.i18n && window.i18n.t(key)) || fallback;

  // ── Silicon ─────────────────────────────────────────────────────────────
  const Q = 1.602176634e-19;             // C
  const KB = 1.380649e-23;               // J/K
  const EPS = 11.7 * 8.8541878128e-14;   // F/cm
  const HALF = 2e-4;                     // cm of crystal on each side
  // Pairs made per cm³ and second by one sun: about 17 mA/cm² worth of the
  // sunlight is caught by four micrometres in a single pass.
  const SUN = 2.7e20;

  function silicon(T) {
    const VT = KB * T / Q, r = T / 300;
    const Eg = 1.17 - 4.73e-4 * T * T / (T + 636);             // eV, Varshni
    const Nc = 2.8e19 * r ** 1.5, Nv = 2.65e19 * r ** 1.5;      // band-edge states, cm⁻³
    return { VT, Eg, Nc, Nv, ni: Math.sqrt(Nc * Nv) * Math.exp(-Eg / (2 * VT)) };
  }
  // Arora, Hauser & Roulston 1982: mobility against temperature and doping.
  const muN = (T, N) => {
    const r = T / 300;
    return 88 * r ** -0.57 + 7.4e8 * T ** -2.33 / (1 + 0.88 * r ** -0.146 * N / (1.26e17 * r ** 2.4));
  };
  const muP = (T, N) => {
    const r = T / 300;
    return 54.3 * r ** -0.57 + 1.36e8 * T ** -2.23 / (1 + 0.88 * r ** -0.146 * N / (2.35e17 * r ** 2.4));
  };

  // ── The device on its points ────────────────────────────────────────────
  // A nanometre apart at the junction, where everything happens, and 25 apart
  // out in the ordinary silicon.
  const X = (() => {
    const side = [];
    let x = 0, h = 1e-7;
    while (x + 1.5 * h < HALF) { x += h; side.push(x); h = Math.min(h * 1.07, 2.5e-6); }
    side.push(HALF);
    return Float64Array.from([...side.map((v) => -v).reverse(), 0, ...side]);
  })();
  const M = X.length - 1, J = X.indexOf(0);
  const GAP = Float64Array.from({ length: M }, (_, i) => X[i + 1] - X[i]);
  const CELL = Float64Array.from({ length: M + 1 }, (_, i) => ((i ? GAP[i - 1] : 0) + (i < M ? GAP[i] : 0)) / 2);

  function build({ T, Na, Nd, tau }) {
    const m = silicon(T), F = (n) => new Float64Array(n);
    const d = { ...m, T, Na, Nd, tau, G: 0, V: 0, vbi: null, its: 0, err: 0,
      phi: F(M + 1), n: F(M + 1), p: F(M + 1), fixed: F(M + 1), Dn: F(M), Dp: F(M) };
    for (let i = 0; i < M; i++) {
      const N = i < J ? Na : Nd;
      d.Dn[i] = muN(T, N) * m.VT;       // Einstein: the same collisions limit both
      d.Dp[i] = muP(T, N) * m.VT;
    }
    // The dopants' own charge in each cell. The cell at the junction has some of both.
    for (let i = 0; i <= M; i++) {
      d.fixed[i] = (i <= J ? -Na : Nd) * (i ? GAP[i - 1] : 0) / 2 + (i < J ? -Na : Nd) * (i < M ? GAP[i] : 0) / 2;
    }
    // A piece of neutral silicon on its own: as many carriers as dopants, and np = ni².
    d.p0 = Na / 2 + Math.hypot(Na / 2, m.ni);
    d.n0 = Nd / 2 + Math.hypot(Nd / 2, m.ni);
    return apart(d);
  }

  /** The two pieces at the instant they touch: flat, neutral, each as it was. */
  function apart(d) {
    const ni2 = d.ni * d.ni;
    for (let i = 0; i <= M; i++) {
      const P = i < J ? 1 : i > J ? 0 : GAP[J - 1] / (GAP[J - 1] + GAP[J]);
      d.phi[i] = 0;
      d.p[i] = P * d.p0 + (1 - P) * ni2 / d.n0;
      d.n[i] = P * ni2 / d.p0 + (1 - P) * d.n0;
    }
    return d;
  }

  /*
   * The flow between two points, with the field constant in between
   * (Scharfetter & Gummel 1969). B(u) weighs drift against diffusion: at u = 0
   * it is plain diffusion, at large u it is plain drift from upstream.
   */
  const B = (u) => (Math.abs(u) < 1e-4 ? 1 - u / 2 + u * u / 12 : u > 300 ? 0 : u / Math.expm1(u));
  const slopeB = (u) => {
    if (Math.abs(u) < 1e-3) return -0.5 + u / 6;
    if (u > 300) return 0;
    const e = Math.expm1(u);
    return (1 - (u / e) * (e + 1)) / e;
  };
  const flowN = (d, i) => {
    const u = (d.phi[i + 1] - d.phi[i]) / d.VT;
    return d.Dn[i] / GAP[i] * (d.n[i + 1] * B(u) - d.n[i] * B(-u));
  };
  const flowP = (d, i) => {
    const u = (d.phi[i + 1] - d.phi[i]) / d.VT;
    return d.Dp[i] / GAP[i] * (d.p[i] * B(u) - d.p[i + 1] * B(-u));
  };

  const F1 = () => new Float64Array(M + 1);
  const was = { n: F1(), p: F1() }, fn = F1(), fp = F1(), sn = F1(), sp = F1(), bu = F1(), bd = F1();
  const S = new Float64Array(9 * (M + 1)), Y = new Float64Array(3 * (M + 1)), Z = new Float64Array(3 * (M + 1)), W = new Float64Array(21);
  const A = new Float64Array(9), D = new Float64Array(9), E = new Float64Array(9), r = new Float64Array(3);

  /**
   * Carry the device forward by dt, or all the way to rest with dt = Infinity.
   *
   * bias is the battery's voltage on the P side. With bias = null there is no
   * wire at all, and the drop across the crystal is whatever lets the
   * electrons, the holes and the changing field carry nothing between them.
   * That is asked where carriers are fewest: elsewhere the current is the
   * difference of two enormous streams, and at −13 °C the rounding in it is
   * larger than the current that has to be nothing.
   *
   * Newton's method on all three equations at once. The unknowns are the
   * change in φ over kT/q and the *relative* change in n and p: a minority of
   * three per cubic centimetre stands next to a majority of 10¹⁶, and an
   * unknown measured against the majority would have no digits left for it.
   */
  function solve(d, dt, bias = null, tol = 1e-9, most = 80) {
    const { phi, n, p, fixed, Dn, Dp, VT, ni, tau, G } = d;
    const ni2 = ni * ni, k = EPS / Q, rate = dt === Infinity ? 0 : 1 / dt, open = bias === null;
    let c0 = 0;                                                     // the thinnest place
    for (let i = 1; i < M; i++) if (n[i] + p[i] + n[i + 1] + p[i + 1] < n[c0] + p[c0] + n[c0 + 1] + p[c0 + 1]) c0 = i;
    const field0 = (phi[c0 + 1] - phi[c0]) / GAP[c0];
    was.n.set(n); was.p.set(p);
    phi[0] = 0;
    if (!open) phi[M] = d.vbi - bias;
    p[0] = d.p0; n[0] = ni2 / d.p0; n[M] = d.n0; p[M] = ni2 / d.n0;   // what the metal holds it at
    let its = 0;
    for (d.err = 1; its < most && d.err > tol; its++) {
      for (let i = 0; i < M; i++) {
        const u = (phi[i + 1] - phi[i]) / VT, kn = Dn[i] / GAP[i], kp = Dp[i] / GAP[i];
        const up = bu[i] = B(u), dn = bd[i] = B(-u), s1 = slopeB(u), s2 = slopeB(-u);
        fn[i] = kn * (n[i + 1] * up - n[i] * dn); sn[i] = kn * (n[i + 1] * s1 + n[i] * s2);
        fp[i] = kp * (p[i] * up - p[i + 1] * dn); sp[i] = kp * (p[i] * s1 + p[i + 1] * s2);
      }
      // One row of three equations per point, touching only its neighbours,
      // so the elimination runs straight down the crystal and back up.
      for (let i = 0; i <= M; i++) {
        A.fill(0); D.fill(0); E.fill(0); r.fill(0);
        if (i === 0 || i === M) D[0] = D[4] = D[8] = 1;
        else {
          const l = i - 1, w = CELL[i], den = tau * (n[i] + p[i] + 2 * ni), R = (n[i] * p[i] - ni2) / den;
          const Rn = (p[i] - R * tau) / den, Rp = (n[i] - R * tau) / den, el0 = k / GAP[l], er = k / GAP[i];
          const nl = Dn[l] / GAP[l], nr = Dn[i] / GAP[i], pl = Dp[l] / GAP[l], pr = Dp[i] / GAP[i];
          A[0] = el0 * VT; E[0] = er * VT; D[0] = -(el0 + er) * VT; D[1] = -w * n[i]; D[2] = w * p[i];
          r[0] = -(er * (phi[i + 1] - phi[i]) - el0 * (phi[i] - phi[l]) + (p[i] - n[i]) * w + fixed[i]);
          A[3] = sn[l]; A[4] = nl * bd[l] * n[l]; E[3] = sn[i]; E[4] = nr * bu[i] * n[i + 1];
          D[3] = -sn[i] - sn[l]; D[4] = -(nr * bd[i] + nl * bu[l] + (Rn + rate) * w) * n[i]; D[5] = -Rp * w * p[i];
          r[1] = -(fn[i] - fn[l] + (G - R) * w - (n[i] - was.n[i]) * rate * w);
          A[6] = -sp[l]; A[8] = pl * bu[l] * p[l]; E[6] = -sp[i]; E[8] = pr * bd[i] * p[i + 1];
          D[6] = sp[i] + sp[l]; D[7] = -Rn * w * n[i]; D[8] = -(pr * bu[i] + pl * bd[l] + (Rp + rate) * w) * p[i];
          r[2] = -(fp[l] - fp[i] + (G - R) * w - (p[i] - was.p[i]) * rate * w);
        }
        if (i) {
          const o = 9 * i - 9, z = 3 * i - 3;
          for (let q = 0; q < 3; q++) {
            const a0 = A[3 * q], a1 = A[3 * q + 1], a2 = A[3 * q + 2];
            for (let c = 0; c < 3; c++) D[3 * q + c] -= a0 * S[o + c] + a1 * S[o + 3 + c] + a2 * S[o + 6 + c];
            r[q] -= a0 * Y[z] + a1 * Y[z + 1] + a2 * Y[z + 2];
          }
        }
        for (let q = 0; q < 3; q++) {
          const s = 1 / (Math.abs(D[3 * q]) + Math.abs(D[3 * q + 1]) + Math.abs(D[3 * q + 2]));
          for (let c = 0; c < 3; c++) { W[7 * q + c] = D[3 * q + c] * s; W[7 * q + 3 + c] = E[3 * q + c] * s; }
          W[7 * q + 6] = r[q] * s;
        }
        for (let c = 0; c < 3; c++) {
          let best = c;
          for (let q = c + 1; q < 3; q++) if (Math.abs(W[7 * q + c]) > Math.abs(W[7 * best + c])) best = q;
          if (best !== c) for (let z = c; z < 7; z++) { const v = W[7 * c + z]; W[7 * c + z] = W[7 * best + z]; W[7 * best + z] = v; }
          const inv = 1 / W[8 * c];
          for (let z = c; z < 7; z++) W[7 * c + z] *= inv;
          for (let q = 0; q < 3; q++) {
            const f = q === c ? 0 : W[7 * q + c];
            if (f) for (let z = c; z < 7; z++) W[7 * q + z] -= f * W[7 * c + z];
          }
        }
        for (let q = 0; q < 3; q++) {
          for (let c = 0; c < 3; c++) S[9 * i + 3 * q + c] = W[7 * q + 3 + c];
          Y[3 * i + q] = W[7 * q + 6];
        }
      }
      const back = (v) => {
        for (let i = M - 1; i >= 0; i--) {
          const o = 9 * i, z = 3 * i, a0 = v[z + 3], a1 = v[z + 4], a2 = v[z + 5];
          for (let q = 0; q < 3; q++) v[z + q] -= S[o + 3 * q] * a0 + S[o + 3 * q + 1] * a1 + S[o + 3 * q + 2] * a2;
        }
      };
      back(Y);
      if (open) {
        // Z is what a change of kT/q in the far end's voltage would do to everything.
        // Take as much of it as stops the current.
        Z.fill(0); Z[3 * M] = 1; back(Z);
        const j = c0, z = 3 * j, kn = Dn[j] / GAP[j], kp = Dp[j] / GAP[j], g = sn[j] + sp[j] - k * rate * VT / GAP[j];
        const change = (v) => g * (v[z + 3] - v[z]) + kn * (bu[j] * n[j + 1] * v[z + 4] - bd[j] * n[j] * v[z + 1])
          + kp * (bu[j] * p[j] * v[z + 2] - bd[j] * p[j + 1] * v[z + 5]);
        const now = fn[j] + fp[j] - k * rate * ((phi[j + 1] - phi[j]) / GAP[j] - field0), a = -(now + change(Y)) / change(Z);
        for (let q = 0; q < Y.length; q++) Y[q] += a * Z[q];
      }
      let most1 = 0;
      for (let i = 0; i <= M; i++) most1 = Math.max(most1, Math.abs(Y[3 * i]));
      // A stride is cut to eight kT, and no density falls more than tenfold in one.
      const cut = most1 > 8 ? 8 / most1 : 1;
      d.err = most1;
      for (let i = 0; i <= M; i++) {
        const dn = Math.max(-0.9, cut * Y[3 * i + 1]), dp = Math.max(-0.9, cut * Y[3 * i + 2]);
        phi[i] += cut * Y[3 * i] * VT; n[i] *= 1 + dn; p[i] *= 1 + dp;
        d.err = Math.max(d.err, Math.abs(dn), Math.abs(dp));
      }
    }
    d.its = its;
    if (!open) d.V = bias;
    return d;
  }

  const good = (d) => d.err < 1e-7;       // false for NaN as well
  const copy = (d) => ({ ...d, phi: d.phi.slice(), n: d.n.slice(), p: d.p.slice() });
  const adopt = (d, from) => { d.phi.set(from.phi); d.n.set(from.n); d.p.set(from.p); return d; };

  /**
   * Put the pieces together, connect nothing, and wait until it is over. What
   * is left across the crystal is the built-in voltage. `each` is called at
   * every step on the way, with the time.
   */
  function join(d, each) {
    d.vbi = null;
    for (let dt = 1e-15, t = dt, before = -1; dt < 1e18; t += dt *= 4) {
      solve(d, dt);
      if (each) each(t, d);
      if (t > 1e-9 && Math.abs(d.phi[M] - before) < 1e-7) break;
      before = d.phi[M];
    }
    solve(d, Infinity);
    d.vbi = d.phi[M]; d.V = 0;
    return d;
  }

  /** The same state reached the short way, from a device that is nearly this one. */
  function settle(d, near) {
    if (near) {
      for (let i = 0; i <= M; i++) {
        const P = i <= J;
        d.phi[i] = near.phi[i];
        d.p[i] = P ? near.p[i] * d.p0 / near.p0 : near.p[i] * (d.ni * d.ni / d.n0) / (near.ni * near.ni / near.n0);
        d.n[i] = P ? near.n[i] * (d.ni * d.ni / d.p0) / (near.ni * near.ni / near.p0) : near.n[i] * d.n0 / near.n0;
      }
      solve(d, Infinity, null, 1e-9, 25);
      if (good(d)) { d.vbi = d.phi[M]; d.V = 0; return d; }
      apart(d);
    }
    return join(d);
  }

  /** Turn the battery to V, in strides the solver can follow, and shorter ones where it cannot. */
  function bias(d, V) {
    const safe = copy(d);
    for (let most = 0.1, tries = 0; d.V !== V && tries < 300; tries++) {
      const gap = V - d.V, stride = gap < 0 ? 4 * most : most;
      solve(d, Infinity, Math.abs(gap) <= stride ? V : d.V + Math.sign(gap) * stride);
      if (good(d)) { adopt(safe, d); safe.V = d.V; } else { adopt(d, safe); d.V = safe.V; most /= 2; }
    }
    return d;
  }

  // ── Reading it ──────────────────────────────────────────────────────────
  /** Pairs lost less pairs made, over the whole crystal, per cm² and second. */
  function lost(d) {
    let s = 0;
    for (let i = 1; i < M; i++) {
      s += ((d.n[i] * d.p[i] - d.ni * d.ni) / (d.tau * (d.n[i] + d.p[i] + 2 * d.ni)) - d.G) * CELL[i];
    }
    return s;
  }
  /*
   * The current in the wire, counted where it can be counted. Out in the
   * majority it is the difference of two streams a billion times its size and
   * is lost in the rounding. But every electron that leaves the N wire either
   * reaches the other end or meets a hole on the way, so: electrons arriving
   * at the P end, holes arriving at the N end, and the pairs that met.
   */
  function current(d) {
    const electrons = Q * flowN(d, 0), holes = Q * flowP(d, M - 1), met = Q * lost(d);
    return { J: electrons + holes + met, electrons, holes, met };
  }
  /** How thick a layer of dopants has lost its carriers, on each side. */
  function bare(d) {
    let xp = 0, xn = 0;
    for (let i = 0; i <= J; i++) xp += Math.max(0, 1 - d.p[i] / d.Na) * (i < J ? CELL[i] : GAP[J - 1] / 2);
    for (let i = J; i <= M; i++) xn += Math.max(0, 1 - d.n[i] / d.Nd) * (i > J ? CELL[i] : GAP[J] / 2);
    return { xp, xn, W: xp + xn };
  }
  function strongest(d) {
    let top = 0;
    for (let i = 0; i < M; i++) top = Math.max(top, Math.abs(d.phi[i + 1] - d.phi[i]) / GAP[i]);
    return top;                                        // V/cm
  }

  // ── What the books say, for the reader to hold the numbers against ──────
  // Nothing above this line calls anything below it.
  const book = {
    vbi: (d) => d.VT * Math.log(d.p0 * d.n0 / (d.ni * d.ni)),
    width: (d, V) => Math.sqrt(2 * EPS / Q * Math.max(0, book.vbi(d) - V - 2 * d.VT) * (1 / d.Na + 1 / d.Nd)),
    slope: (d) => d.VT * Math.LN10,
    /** Shockley 1949: what diffuses across the neutral part of each side, whose far end is metal. */
    J(d, V) {
      const x = book.width(d, V), wp = HALF - x * d.Nd / (d.Na + d.Nd), wn = HALF - x * d.Na / (d.Na + d.Nd);
      const Dn = d.Dn[0], Dp = d.Dp[M - 1], Ln = Math.sqrt(Dn * d.tau), Lp = Math.sqrt(Dp * d.tau);
      return Q * d.ni * d.ni * (Dn / (d.Na * Ln * Math.tanh(wp / Ln)) + Dp / (d.Nd * Lp * Math.tanh(wn / Lp))) * Math.expm1(V / d.VT);
    },
  };

  // ── The voltage swept and the current written down ──────────────────────
  const FAR = -3, LO = -1, HI = 0.8;
  const STOPS = [];
  for (let k = 0; k <= 20; k++) STOPS.push(-k / 20);
  for (let k = 5; k <= 12; k++) STOPS.push(-k / 4);
  for (let k = 1; k <= 40; k++) STOPS.push(k / 50);

  /** A sweep in progress: one stop at a time, so that a drag never waits for it. */
  function newSweep(rest, G) {
    return { rest, d: Object.assign(copy(rest), { G }), k: 0, pts: [], lit: G > 0, voc: null };
  }
  function sweepOn(s, until = Infinity) {
    while (s.k < STOPS.length && performance.now() < until) {
      const V = STOPS[s.k++];
      if (V === 0.02) { adopt(s.d, s.rest); s.d.V = 0; if (s.lit) solve(s.d, Infinity, 0); }   // back to rest, then up
      solve(s.d, Infinity, V);
      const c = current(s.d);
      s.pts.push({ V, ...c, W: bare(s.d).W });
      if (s.k === STOPS.length) {
        s.pts.sort((a, b) => a.V - b.V);
        if (s.lit) {                                   // the wires come off, and it settles where nothing flows
          adopt(s.d, s.rest); solve(s.d, Infinity, null);
          s.voc = s.d.vbi - s.d.phi[M];
        }
        s.done = true;
      }
    }
    return s;
  }
  const at = (s, V) => s.pts.find((q) => Math.abs(q.V - V) < 1e-6);
  /** The steepest decade of the forward curve: how many volts ten times the current costs.
      Not counted below 5 kT/q, where part of the rise is only the current having started at nothing. */
  function steepest(s) {
    let best = null;
    const f = s.pts.filter((q) => q.V > 5 * s.d.VT && q.J > 0);
    for (let i = 0; i < f.length; i++) {
      let j = i;
      while (j < f.length && f[j].J < 10 * f[i].J) j++;
      if (j === f.length) break;
      const part = f.slice(i, j + 1), mx = part.reduce((t, q) => t + q.V, 0) / part.length;
      const my = part.reduce((t, q) => t + Math.log10(q.J), 0) / part.length;
      let xy = 0, xx = 0;
      for (const q of part) { xy += (q.V - mx) * (Math.log10(q.J) - my); xx += (q.V - mx) ** 2; }
      if (!best || xx / xy < best.volts) best = { volts: xx / xy, from: f[i].V, to: f[j].V };
    }
    return best;
  }

  // ── The dots ────────────────────────────────────────────────────────────
  // How many carriers a dot stands for: 150 dots a side when the sides are alike,
  // and when they are not, more on the one so that there are some on the other.
  const DOTS = 150;
  const worth = (d, dots = DOTS) => Math.max(d.Na, d.Nd) * HALF / (dots * Math.min(2, Math.sqrt(Math.max(d.Na / d.Nd, d.Nd / d.Na))));
  const SLOTS = 1600, SLOT = 2 * HALF / SLOTS;
  let spare = null;
  function gauss() {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let u, v, s;
    do { u = 2 * Math.random() - 1; v = 2 * Math.random() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
    const f = Math.sqrt(-2 * Math.log(s) / s);
    spare = v * f;
    return u * f;
  }
  const poisson = (m) => { let k = 0, u = Math.random(); const L = Math.exp(-m); while (u > L) { k++; u *= Math.random(); } return k; };

  /** The solver's field on an even grid, and the stretch where it is more than
      a nudge: two kT across the whole of one side is less than the wandering. */
  function fieldOf(d) {
    const g = new Float64Array(SLOTS), nudge = 2 * d.VT / HALF;
    for (let k = 0, i = 0; k < SLOTS; k++) {
      const x = (k + 0.5) * SLOT - HALF;
      while (i < M - 1 && X[i + 1] < x) i++;
      g[k] = (d.phi[i + 1] - d.phi[i]) / GAP[i];
    }
    let a = 0, b = SLOTS - 1;
    while (a < SLOTS / 2 && Math.abs(g[a]) < nudge) a++;
    while (b > SLOTS / 2 && Math.abs(g[b]) < nudge) b--;
    return { g, a: a * SLOT - HALF, b: (b + 1) * SLOT - HALF,
      fine: Math.sqrt(EPS * d.VT / (Q * Math.max(d.Na, d.Nd))) / 3 };        // a third of the screening length
  }
  /*
   * One walker for a time dt: drift where there is a field, wander everywhere.
   * It is gone when it touches metal, NaN being nowhere in the crystal.
   *
   * The two halves scatter differently, so a stride's length is taken from
   * where a trial of it lands and not from where it starts (LaBolle and others,
   * 2000). From the start, walkers pile up on whichever side slows them: with
   * ten times the boron, 40% too many electrons were crossing.
   */
  function stray(d, f, x, charge, dt) {
    const diff = charge < 0 ? d.Dn : d.Dp;
    while (dt > 0) {
      const from = diff[x < 0 ? 0 : M - 1], away = x < f.a ? f.a - x : x > f.b ? x - f.b : 0;
      // Strides as long as the nearest field is far, and short beside it.
      const s = Math.max(f.fine, 0.35 * away), t = Math.min(dt, s * s / (2 * from)), kick = gauss();
      const Dx = diff[x + Math.sqrt(2 * from * t) * kick < 0 ? 0 : M - 1];
      const k = Math.min(SLOTS - 1, Math.max(0, (x + HALF) / SLOT | 0)), room = HALF - Math.abs(x);
      x += -charge * Dx / d.VT * f.g[k] * t + Math.sqrt(2 * Dx * t) * kick;
      const left = HALF - Math.abs(x);
      // Outside; or both ends of the stride inside, and the path between them not.
      if (left <= 0 || Math.random() < Math.exp(-room * left / (Dx * t))) return NaN;
      dt -= t;
    }
    return x;
  }
  const dot = (x, y = Math.random(), age = 1) => ({ x, y, sx: x, sy: y, age });

  function newCrowd(d, dots = DOTS) {
    const c = { e: [], h: [], per: worth(d, dots), most: 10 * dots, pastE: 0, pastH: 0, t: 0 };
    for (const [list, dens] of [[c.e, d.n], [c.h, d.p]]) {
      for (let i = 0; i <= M; i++) {
        for (let k = poisson(dens[i] * CELL[i] / c.per); k > 0; k--) {
          list.push(dot(Math.max(-HALF, Math.min(HALF, X[i] + (Math.random() - 0.5) * CELL[i])) * 0.9999));
        }
      }
    }
    return c;
  }
  function moveCrowd(c, d, f, dt) {
    c.t += dt;
    for (const [list, charge, dens, tally] of [[c.e, -1, d.n, "pastE"], [c.h, 1, d.p, "pastH"]]) {
      const diff = charge < 0 ? d.Dn : d.Dp;
      for (let i = list.length - 1; i >= 0; i--) {
        const q = list[i], from = q.x;
        q.x = stray(d, f, from, charge, dt);
        if (Number.isNaN(q.x)) { list[i] = list[list.length - 1]; list.pop(); continue; }
        q.y += Math.sqrt(2 * diff[q.x < 0 ? 0 : M - 1] * dt) * gauss() / TALL;
        q.y = Math.abs(q.y) % 2; if (q.y > 1) q.y = 2 - q.y;
        if (from < 0 && q.x >= 0) c[tally]++; else if (from >= 0 && q.x < 0) c[tally]--;
      }
      // And out of the metal, as many as seep into empty silicon from a wall held at that density.
      for (const end of [-1, 1]) {
        const s = Math.sqrt(2 * diff[end < 0 ? 0 : M - 1] * dt);
        for (let k = poisson(dens[end < 0 ? 0 : M] / c.per * s * Math.sqrt(2 / Math.PI)); k > 0; k--) {
          const x = end * (HALF - s * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.random());
          if (Math.abs(x) < HALF && list.length < c.most) list.push(dot(x));
        }
      }
    }
  }
  /** While the pieces are being joined the clock runs through sixteen decades and
      no walker can follow, so the dots are dealt out again to the solver's densities. */
  function dealCrowd(c, d) {
    const bins = 60, width = 2 * HALF / bins;
    for (const [list, dens] of [[c.e, d.n], [c.h, d.p]]) {
      const want = new Float64Array(bins), have = Array.from({ length: bins }, () => []);
      for (let i = 0; i <= M; i++) want[Math.min(bins - 1, (X[i] + HALF) / width | 0)] += dens[i] * CELL[i] / c.per;
      list.forEach((q) => have[Math.max(0, Math.min(bins - 1, (q.x + HALF) / width | 0))].push(q));
      const gone = new Set();
      for (let b = 0; b < bins; b++) {
        const slack = 1.2 * Math.sqrt(want[b]) + 0.4;
        if (have[b].length > want[b] + slack) gone.add(have[b][Math.random() * have[b].length | 0]);
        else if (have[b].length < want[b] - slack) list.push(dot((b + Math.random()) * width - HALF, Math.random(), 0));
      }
      if (gone.size) for (let i = list.length - 1; i >= 0; i--) if (gone.has(list[i])) list.splice(i, 1);
    }
  }
  const TALL = 0.8e-4;                    // cm, the height of the slice drawn

  // ── The page's state ────────────────────────────────────────────────────
  const input = { V: el("voltage"), T: el("temperature"), Na: el("na"), Nd: el("nd"),
    suns: el("light"), tau: el("lifetime"), speed: el("speed"), view: el("view"), log: el("log-scale") };
  const read = () => ({ V: +input.V.value, T: +input.T.value, Na: 10 ** +input.Na.value, Nd: 10 ** +input.Nd.value,
    suns: +input.suns.value, tau: 10 ** +input.tau.value, speed: 10 ** +input.speed.value * 1e-12 });

  let rest = null;              // the unlit device with nothing connected
  let dev = null;               // the device as it stands, at the battery's voltage
  let crowd = null, field = null;
  let dark = null, lit = null;  // the sweeps
  let demo = null;              // { kind: "join" | "sweep", … } while one is playing
  let flashes = [], pairs = [], nextPhoton = 0;
  let paused = false;

  /** Something about the crystal changed: settle it again and measure it again. */
  function rebuild(cold = false) {
    const c = read();
    const near = !cold && rest && Math.abs(Math.log(rest.Na / c.Na)) + Math.abs(Math.log(rest.Nd / c.Nd)) < 1.2
      && Math.abs(rest.T - c.T) < 26 ? rest : null;
    rest = settle(build(c), near);
    dark = newSweep(rest, 0);
    relight();
    crowd = newCrowd(dev); pairs = []; flashes = [];
  }
  function relight() {
    const c = read();
    lit = c.suns > 0 ? newSweep(rest, c.suns * SUN) : null;
    dev = Object.assign(copy(rest), { G: c.suns * SUN });
    if (dev.G) solve(dev, Infinity, 0);
    turn(c.V);
  }
  function turn(V) { bias(dev, V); field = fieldOf(dev); }

  // ── Playing it ──────────────────────────────────────────────────────────
  const SWEEP_S = 7, DECADES = 2.4;       // seconds for a sweep; decades of time a second for a joining
  const still = () => Boolean(window.ReducedMotion && window.ReducedMotion.active);
  const joining = () => demo && demo.kind === "join";

  /*
   * Two neutral pieces touch, with no wire anywhere. Within a picosecond the
   * carriers spill over and the step across the junction starts to grow; after
   * that it grows by the same amount in every decade of time, because what is
   * left to spill has to leak back through the junction itself, which the step
   * keeps closing. So the clock runs in decades.
   */
  function startJoin() {
    demo = { kind: "join", at: -15, d: build(read()), seen: [], over: false };
    input.V.value = "0"; syncLabels();
    crowd = newCrowd(demo.d); pairs = []; flashes = [];
    window.SFX?.noise({ dur: 0.07, gain: 0.16, color: "pink", filter: "lowpass", freq: 340, q: 0.9 });
    while (still() && !demo.over) playJoin(0.1);
  }
  function playJoin(dt) {
    if (demo.over) return;
    const from = 10 ** demo.at, { d, seen } = demo;
    demo.at += dt * DECADES;
    const step = 10 ** demo.at - from;
    solve(d, step);
    seen.push([demo.at, d.phi[M]]);
    moveCrowd(crowd, d, fieldOf(d), Math.min(step, dt * read().speed));
    dealCrowd(crowd, d);
    // Finished when a decade and a half has not moved it. The picture stays up until something is touched.
    const past = seen.find((s) => s[0] > demo.at - 1.5);
    demo.over = !good(d) || (demo.at > -9 && d.phi[M] - past[1] < 2e-4);
  }
  function startSweep() {
    if (joining()) endDemo();
    if (still()) { input.V.value = String(HI); syncLabels(); turn(HI); return; }
    demo = { kind: "sweep", at: 0, home: demo ? demo.home : +input.V.value };
  }
  function endDemo() {
    const ended = demo;
    demo = null;
    if (!ended) return;
    if (ended.kind === "join") rebuild();
    else { input.V.value = String(ended.home); syncLabels(); turn(ended.home); }
  }
  function playSweep(dt) {
    demo.at += dt / SWEEP_S;
    if (demo.at >= 1.12) { endDemo(); return; }
    const V = Math.round((LO + (HI - LO) * Math.min(1, demo.at)) * 100) / 100;
    if (V !== dev.V) { input.V.value = String(V); syncLabels(); turn(V); }
  }

  /** Light, drawn one pair at a time. Real sunlight makes them far too thinly
      to see among the dopants' own carriers, so these are followed by name. */
  function movePairs(dt, dSim) {
    nextPhoton -= dt * Math.min(3, dev.G / SUN);
    if (dev.G && nextPhoton <= 0 && pairs.length < 14) {
      nextPhoton = 0.8 * (0.6 + 0.8 * Math.random());
      const x = (Math.random() * 1.96 - 0.98) * HALF, y = 0.15 + 0.7 * Math.random();
      pairs.push({ e: dot(x, y), h: dot(x, y) });
      flashes.push({ x, y, age: 0 });
    }
    for (const q of pairs) {
      for (const [k, charge] of [["e", -1], ["h", 1]]) {
        if (!q[k]) continue;
        q[k].x = stray(dev, field, q[k].x, charge, dSim);
        if (Number.isNaN(q[k].x)) q[k] = null;
      }
    }
    pairs = pairs.filter((q) => q.e || q.h);
    for (const f of flashes) f.age += dt;
    flashes = flashes.filter((f) => f.age < 0.7);
  }

  // ── Drawing ─────────────────────────────────────────────────────────────
  const FACE = "Pretendard Variable, Pretendard, system-ui, sans-serif";
  const INK = "#edf1ef", MUTED = "#9ea2a0", GRID = "#262c2a", LINE = "#4b5552";
  const ELECTRON = "#74aee0", HOLE = "#e88573", DONOR = "#9bd8af", ACCEPTOR = "#f8bb78";
  const CURVE = "#95dad5", SUNLIT = "#f9d27b", METAL = "#959997";
  let CW = 700, CH = 700, L = null;

  function layout() {
    const narrow = CW < 560, x0 = narrow ? 44 : 60, x1 = CW - (narrow ? 14 : 24);
    const bar = { y: narrow ? 104 : 112, h: narrow ? 100 : 128 };
    const mid = { y: bar.y + bar.h + (narrow ? 96 : 84), h: narrow ? 136 : 150 };
    const iv = { y: mid.y + mid.h + (narrow ? 88 : 74), h: narrow ? 170 : 196 };
    return { narrow, x0, x1, bar, mid, iv, wire: 30, H: iv.y + iv.h + 44 };
  }
  const px = (x) => L.x0 + (x + HALF) / (2 * HALF) * (L.x1 - L.x0);
  const font = (size, weight = 400) => `${weight} ${size}px ${FACE}`;
  function text(s, x, y, colour = INK, size = 12, align = "left", weight = 400) {
    ctx.font = font(size, weight); ctx.fillStyle = colour; ctx.textAlign = align;
    ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  function stroke(colour, width, dash, path) {
    ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
  }
  const SUPER = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const power = (n) => "10" + String(n).split("").map((c) => SUPER[c]).join("");
  const sci = (v, digits = 1) => {
    let e = Math.floor(Math.log10(v)), m = v / 10 ** e;
    if (+m.toFixed(digits) >= 10) { m /= 10; e++; }
    return `${m.toFixed(digits)} × ${power(e)}`;
  };
  /** 0.0411 A/cm² → 41.1 mA/cm² */
  function amps(J) {
    const a = Math.abs(J);
    if (a < 5e-13) return "0 A/cm²";
    const [f, u] = a >= 0.9995 ? [1, "A"] : a >= 0.9995e-3 ? [1e3, "mA"] : a >= 0.9995e-6 ? [1e6, "µA"] : a >= 0.9995e-9 ? [1e9, "nA"] : [1e12, "pA"];
    const v = a * f;
    return `${J < 0 ? "−" : ""}${v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)} ${u}/cm²`;
  }
  const volts = (v, n = 2) => `${v < -(0.5 * 10 ** -n) ? "−" : ""}${Math.abs(v).toFixed(n)} V`;

  function drawCircuit(d) {
    const { x0, x1, wire, bar } = L;
    const mid = bar.y + bar.h / 2, cx = (x0 + x1) / 2, bx = x0 + (x1 - x0) * 0.27, ax = x0 + (x1 - x0) * 0.73;
    const top = wire + 18, V = d.V, left = x0 - 20, right = x1 + (L.narrow ? 6 : 12);
    if (joining()) {
      // No circuit, and no voltmeter either: its own leads would carry the opposite step and it would read nothing.
      text(i18nText("dioSinceJoin", "since they touched"), x0, 24, MUTED, 12);
      text(clock(10 ** demo.at), x0, 46, INK, 18, "left", 600);
      text(i18nText("dioStep", "step across the junction"), x1, 24, MUTED, 12, "right");
      text(volts(d.phi[M], 3), x1, 46, INK, 18, "right", 600);
      return;
    }
    const c = current(d).J;
    stroke(METAL, 2, [], () => {
      ctx.moveTo(x0 - 6, mid); ctx.lineTo(left, mid); ctx.lineTo(left, top); ctx.lineTo(V ? bx - 5 : ax - 13, top);
      if (V) { ctx.moveTo(bx + 5, top); ctx.lineTo(ax - 13, top); }
      ctx.moveTo(ax + 13, top); ctx.lineTo(right, top); ctx.lineTo(right, mid); ctx.lineTo(x1 + 6, mid);
    });
    if (V) {
      // The long plate is the positive one.
      const plus = V > 0 ? -5 : 5;
      stroke(INK, 2, [], () => { ctx.moveTo(bx + plus, top - 13); ctx.lineTo(bx + plus, top + 13); });
      stroke(INK, 4, [], () => { ctx.moveTo(bx - plus, top - 7); ctx.lineTo(bx - plus, top + 7); });
      text("+", bx + plus * 3.2, top + 19, HOLE, 14, "center", 600);
      text("−", bx - plus * 3.2, top + 19, ELECTRON, 14, "center", 600);
      text(volts(V), bx, top - 21, INK, 15, "center", 600);
    } else text(i18nText("dioWireOnly", "0 V, just a wire"), bx, top - 12, MUTED, 12, "center");
    stroke(MUTED, 1.5, [], () => ctx.arc(ax, top, 13, 0, 7));
    text("A", ax, top + 4.5, INK, 13, "center", 600);
    text(amps(c), ax, top - 21, INK, 15, "center", 600);
    if (Math.abs(c) > 1e-4) {
      ctx.fillStyle = SUNLIT;
      const s = c > 0 ? 1 : -1;       // conventional current, out of the battery's long plate
      for (const x of [cx, (left + bx) / 2, (ax + right) / 2]) {
        ctx.beginPath(); ctx.moveTo(x + 5 * -s, top); ctx.lineTo(x + 5 * s, top - 5); ctx.lineTo(x + 5 * s, top + 5); ctx.fill();
      }
    }
  }
  const clock = (s) => {
    if (s >= 9999.5) return `${sci(s)} s`;
    const [f, unit] = s < 0.9995e-12 ? [1e15, "fs"] : s < 0.9995e-9 ? [1e12, "ps"] : s < 0.9995e-6 ? [1e9, "ns"] : s < 0.9995e-3 ? [1e6, "µs"] : s < 0.9995 ? [1e3, "ms"] : [1, "s"];
    return `${(s * f).toFixed(s * f < 9.95 ? 1 : 0)} ${unit}`;
  };

  const blend = (a, b, f) => {
    const p = (h, i) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
    return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * f)).join(",")})`;
  };
  const SHADES = [ACCEPTOR, DONOR].map((c) => Array.from({ length: 9 }, (_, i) => blend("#2f3533", c, 0.12 + 0.88 * i / 8)));

  function drawBar(d) {
    const { x0, x1, bar } = L, { y, h } = bar, mid = px(0);
    ctx.fillStyle = "#1f1b19"; ctx.fillRect(x0, y, mid - x0, h);
    ctx.fillStyle = "#181e22"; ctx.fillRect(mid, y, x1 - mid, h);
    ctx.fillStyle = METAL; ctx.fillRect(x0 - 7, y, 7, h); ctx.fillRect(x1, y, 7, h);

    // The dopants stand where they were put, one mark to a dot, as bright as they are uncovered.
    ctx.lineWidth = 1.2;
    for (const [side, N, dens] of [[0, d.Na, d.p], [1, d.Nd, d.n]]) {
      const count = Math.round(N * HALF / crowd.per);
      for (let i = 0; i < count; i++) {
        const x = (side ? 1 : -1) * HALF * (0.012 + 0.976 * (i + 0.5) / count), X1 = px(x), Y1 = y + h * (0.04 + 0.92 * ((i * 0.6180339887) % 1));
        const cover = Math.max(0, Math.min(1, dens[nearest(x)] / N));
        ctx.strokeStyle = SHADES[side][Math.round((1 - cover) * 8)];
        ctx.beginPath(); ctx.moveTo(X1 - 2.6, Y1); ctx.lineTo(X1 + 2.6, Y1);
        if (side) { ctx.moveTo(X1, Y1 - 2.6); ctx.lineTo(X1, Y1 + 2.6); }
        ctx.stroke();
      }
    }
    stroke(LINE, 1, [3, 4], () => { ctx.moveTo(mid, y); ctx.lineTo(mid, y + h); });

    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y, x1 - x0, h); ctx.clip();
    for (const [list, colour] of [[crowd.h, HOLE], [crowd.e, ELECTRON]]) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      for (const q of list) {
        const X1 = px(q.sx), Y1 = y + q.sy * h, R = (L.narrow && list.length > 200 ? 1.8 : 2.3) * Math.min(1, 0.3 + q.age * 4);
        ctx.moveTo(X1 + R, Y1); ctx.arc(X1, Y1, R, 0, 7);
      }
      ctx.fill();
    }
    for (const q of pairs) {
      for (const [k, colour] of [["e", ELECTRON], ["h", HOLE]]) {
        if (!q[k]) continue;
        const X1 = px(q[k].sx), Y1 = y + q[k].sy * h;
        ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(X1, Y1, 3.4, 0, 7); ctx.fill();
        stroke(SUNLIT, 1.6, [], () => ctx.arc(X1, Y1, 6.5, 0, 7));
      }
    }
    ctx.restore();
    for (const f of flashes) {
      const X1 = px(f.x), Y1 = y + f.y * h, from = y;
      ctx.globalAlpha = 1 - f.age / 0.7;
      stroke(SUNLIT, 1.6, [], () => {
        for (let s = 0; s <= 1; s += 0.02) { const yy = from + (Y1 - from) * s, xx = X1 + 3.2 * Math.sin(s * (Y1 - from) / 3.4); if (s) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
      });
      ctx.globalAlpha = 1;
    }

    // Names above, the depletion layer below.
    const name = (key, side, dopKey, dopant, N) => `${i18nText(key, side)} · ${L.narrow ? sci(N) : `${i18nText(dopKey, dopant)} ${sci(N)} /cm³`}`;
    text(name("pRegion", "P-region", "dopantBoron", "boron", d.Na), x0, y - 9, HOLE, 12, "left", 600);
    text(name("nRegion", "N-region", "dopantPhosphorus", "phosphorus", d.Nd), x1, y - 9, ELECTRON, 12, "right", 600);
    const b = bare(d), a = px(-b.xp), z = px(b.xn), by = y + h + 9;
    stroke(ACCEPTOR, 1.5, [], () => { ctx.moveTo(a, by - 4); ctx.lineTo(a, by + 4); ctx.moveTo(a, by); ctx.lineTo(z, by); ctx.moveTo(z, by - 4); ctx.lineTo(z, by + 4); });
    text(`${i18nText("dioEmptied", "depletion layer")} ${(b.W * 1e4).toFixed(b.W < 1e-5 ? 3 : 2)} µm`, (a + z) / 2, by + 18, ACCEPTOR, 12, "center", 600);
    return { a, z };
  }
  const nearest = (() => {              // which point of the solver a place in the crystal belongs to
    const map = new Uint16Array(801);
    for (let k = 0, i = 0; k <= 800; k++) { const x = (k / 400 - 1) * HALF; while (i < M && Math.abs(X[i + 1] - x) <= Math.abs(X[i] - x)) i++; map[k] = i; }
    return (x) => map[Math.max(0, Math.min(800, Math.round((x / HALF + 1) * 400)))];
  })();

  /** A chart's frame: rules, numbers, a name and a key. */
  function frame(box, title, key, rules) {
    const { x0, x1, narrow } = L;
    for (const [y, label] of rules) {
      if (y < box.y - 0.5 || y > box.y + box.h + 0.5) continue;
      stroke(GRID, 1, [], () => { ctx.moveTo(x0, Math.round(y) + 0.5); ctx.lineTo(x1, Math.round(y) + 0.5); });
      if (label) text(label, x0 - 7, y + 4, MUTED, 11, "right");
    }
    const line = box.y - 12;
    text(title, x0, narrow && key.length ? line - 17 : line, INK, 12, "left", 600);
    const items = key.map(([colour, name, dash]) => [colour, name, dash, 18 + (ctx.font = font(11), ctx.measureText(name).width)]);
    let x = narrow ? x0 : x1 - items.reduce((s, q) => s + q[3] + 14, -14);
    for (const [colour, name, dash, w] of items) {
      stroke(colour, 2.5, dash ? [4, 3] : [], () => { ctx.moveTo(x, line - 4); ctx.lineTo(x + 12, line - 4); });
      text(name, x + 18, line, MUTED, 11);
      x += w + 14;
    }
  }
  function trace(xs, ys, colour, width, dash = []) {
    stroke(colour, width, dash, () => { for (let i = 0; i < xs.length; i++) if (i) ctx.lineTo(xs[i], ys[i]); else ctx.moveTo(xs[i], ys[i]); });
  }
  const PX = () => Array.from(X, px);
  function microns(box) {
    for (const [v, s, side] of [[-2, "−2 µm", "left"], [-1, "−1", "center"], [0, "0", "center"], [1, "1", "center"], [2, "2 µm", "right"]]) {
      text(s, px(v * 1e-4), box.y + box.h + 16, MUTED, 11, side);
    }
  }
  const every = (range, count) => { const raw = range / count, e = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map((k) => k * e).find((s) => s >= raw * 0.999); };
  /** The next of a few sizes up, so that a scale steps now and then instead of sliding. */
  const roomy = (v) => { const e = 10 ** Math.floor(Math.log10(Math.max(v, 1e-9))); return [1, 1.5, 2, 3, 5, 8, 10].map((k) => k * e).find((s) => s >= v * 0.999); };

  /** The hill the carriers see. An electron rolls down the upper line and a hole up the lower one. */
  function bands(d) {
    const Ev0 = -d.VT * Math.log(d.Nv / d.p0), Ev = Array.from(d.phi, (f) => Ev0 - f), Ec = Ev.map((e) => e + d.Eg);
    return { Ev, Ec, Fn: Ec.map((e, i) => e - d.VT * Math.log(d.Nc / d.n[i])), Fp: Ev.map((e, i) => e + d.VT * Math.log(d.Nv / d.p[i])) };
  }
  function drawBands(d) {
    const box = L.mid, b = bands(d), lo = Math.min(...b.Ev) - 0.12, hi = Math.max(...b.Ec) + 0.12, step = every(hi - lo, 4);
    const Y = (e) => box.y + box.h - (e - lo) / (hi - lo) * box.h, rules = [];
    for (let e = Math.ceil(lo / step) * step; e <= hi; e += step) rules.push([Y(e), Math.abs(e) < 1e-9 ? "0" : `${e < 0 ? "−" : ""}${Math.abs(e).toFixed(step < 1 ? 1 : 0)}`]);
    frame(box, i18nText("dioBands", "Energy (eV)"), [[ELECTRON, i18nText("dioConduction", "conduction band")], [HOLE, i18nText("dioValence", "valence band")],
      [MUTED, i18nText("dioFermi", "Fermi levels"), true]], rules);
    const xs = PX();
    trace(xs, b.Fn.map(Y), blend("#121716", ELECTRON, 0.6), 1.3, [4, 3]);
    trace(xs, b.Fp.map(Y), blend("#121716", HOLE, 0.6), 1.3, [4, 3]);
    trace(xs, b.Ec.map(Y), ELECTRON, 2.2);
    trace(xs, b.Ev.map(Y), HOLE, 2.2);
    // The height of the step at the junction, which is what the battery changes.
    const up = Math.max(...b.Ec.slice(0, J + 1)), down = Math.min(...b.Ec.slice(J)), tall = up - down;
    const top = Y(up), foot = Y(down), x = L.x1 - (L.narrow ? 14 : 26);
    if (Math.abs(foot - top) > 9) {
      stroke(ACCEPTOR, 1.3, [], () => { ctx.moveTo(x, top); ctx.lineTo(x, foot); ctx.moveTo(x - 4, top); ctx.lineTo(x + 4, top); ctx.moveTo(x - 3, foot - 5); ctx.lineTo(x, foot); ctx.lineTo(x + 3, foot - 5); });
      stroke(LINE, 1, [2, 4], () => { ctx.moveTo(px(0), top); ctx.lineTo(x, top); });
    }
    text(`${i18nText("dioBarrier", "barrier")} ${tall.toFixed(2)} eV`, x - 8, foot - top > 34 ? (top + foot) / 2 + 4 : top - 8, ACCEPTOR, 12, "right", 600);
    microns(box);
  }
  function drawCharge(d) {
    const box = L.mid, N = Math.max(d.Na, d.Nd), zero = box.y + box.h * 0.5, xs = PX();
    const rho = Array.from(d.phi, (_, i) => (d.p[i] - d.n[i]) + d.fixed[i] / CELL[i]);
    const top = roomy(Math.max(...rho.map(Math.abs), N * 0.2)), Y = (v) => zero - v / top * box.h * 0.46;
    const e = Array.from({ length: M }, (_, i) => (d.phi[i + 1] - d.phi[i]) / GAP[i]), peak = Math.max(...e, 1);
    frame(box, i18nText("dioCharge", "Charge (e/cm³) and field"), [[DONOR, i18nText("dioRho", "charge")], [SUNLIT, i18nText("dioField", "field")]],
      [[Y(top), "+"], [zero, "0"], [Y(-top), "−"]].map(([y, s]) => [y, s === "0" || L.narrow ? s : `${s}${sci(top, /^1\.?5/.test(String(top)) ? 1 : 0).replace(" × ", "·")}`]));
    for (const [sign, colour] of [[1, DONOR], [-1, ACCEPTOR]]) {
      ctx.fillStyle = blend("#121716", colour, 0.45);
      ctx.beginPath(); ctx.moveTo(xs[0], zero);
      rho.forEach((v, i) => ctx.lineTo(xs[i], Y(sign * Math.max(0, sign * v))));
      ctx.lineTo(xs[M], zero); ctx.fill();
    }
    trace(e.map((_, i) => (xs[i] + xs[i + 1]) / 2), e.map((v) => zero - v / peak * box.h * 0.46), SUNLIT, 2);
    text(`${(peak / 1000).toFixed(peak < 1e4 ? 1 : 0)} kV/cm`, px(0) + 12, box.y + 12, SUNLIT, 12, "left", 600);
    microns(box);
  }
  function drawDensity(d) {
    const box = L.mid, lo = 0, hi = 18.5, Y = (v) => box.y + box.h - (Math.log10(Math.max(v, 1)) - lo) / (hi - lo) * box.h, xs = PX();
    frame(box, i18nText("dioDensity", "Carriers per cm³"), [[ELECTRON, i18nText("carrierElectrons", "electrons")], [HOLE, i18nText("carrierHoles", "holes")], [MUTED, "nᵢ", true]],
      [3, 6, 9, 12, 15, 18].map((k) => [Y(10 ** k), power(k)]));
    stroke(MUTED, 1.2, [4, 3], () => { ctx.moveTo(L.x0, Y(d.ni)); ctx.lineTo(L.x1, Y(d.ni)); });
    trace(xs, Array.from(d.n, Y), ELECTRON, 2.2);
    trace(xs, Array.from(d.p, Y), HOLE, 2.2);
    microns(box);
  }

  function drawIV(d) {
    const box = L.iv, { x0, x1, narrow } = L, log = input.log.checked, V = d.V;
    const vLo = V < LO ? FAR : LO, XV = (v) => x0 + (v - vLo) / (HI - vLo) * (x1 - x0);
    const show = lit && lit.pts.length ? lit : dark;
    let Y, rules;
    if (log) {
      const a = -10, b = 4.2;
      Y = (j) => box.y + box.h - (Math.log10(Math.max(Math.abs(j), 1e-30)) - a) / (b - a) * box.h;
      rules = [-9, -6, -3, 0, 3].map((k) => [Y(10 ** k), power(k)]);
    } else {
      // In the dark the interesting part is the knee; in the light, the part below the line.
      const jsc = lit && lit.done ? Math.abs(at(lit, 0).J) : 0, now = roomy(1.1 * current(d).J);
      const top = Math.max(jsc ? 1.6 * jsc : 60, now), foot = jsc ? -1.3 * jsc : -0.15 * top, step = every(top - foot, 4);
      Y = (j) => box.y + box.h - (j - foot) / (top - foot) * box.h;
      rules = [];
      for (let j = Math.ceil(foot / step) * step; j <= top; j += step) rules.push([Y(j), Math.abs(j) < 1e-12 ? "0" : `${j < 0 ? "−" : ""}${jsc ? (Math.abs(j) * 1e3).toFixed(step < 1e-3 ? 1 : 0) : Math.abs(j).toFixed(0)}`]);
    }
    const unit = !log && lit && lit.done ? "mA/cm²" : "A/cm²";
    const key = [[CURVE, lit ? i18nText("dioInDark", "in the dark") : i18nText("dioMeasured", "measured")]];
    if (lit) key.push([SUNLIT, i18nText("dioInLight", "in the light")]);
    if (log) key.push([MUTED, i18nText("dioShockley", "Shockley's law"), true]);
    frame(box, `${i18nText("dioIV", "Current against voltage")} (${unit})`, key, rules);
    const step = vLo === FAR ? 1 : 0.2;
    for (let v = Math.ceil(vLo / step - 1e-9) * step; v <= HI + 1e-9; v += step) {
      const x = XV(v);
      stroke(GRID, 1, [], () => { ctx.moveTo(x, box.y); ctx.lineTo(x, box.y + box.h); });
      if (x < x1 - 50 && (!narrow || step === 1 || Math.abs(Math.round(v * 5) % 2) === 0)) {
        text(volts(v, 1).slice(0, -2), x, box.y + box.h + 16, MUTED, 11, x < x0 + 8 ? "left" : "center");
      }
    }
    text(volts(HI, 1), x1, box.y + box.h + 16, MUTED, 11, "right");
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, box.y, x1 - x0 + 5, box.h); ctx.clip();
    if (log) {
      const vs = [];
      for (let v = vLo; v <= HI; v += 0.01) if (Math.abs(v) > 0.004) vs.push(v);
      trace(vs.map(XV), vs.map((v) => Y(book.J(d, v))), "#6f7774", 1.4, [5, 4]);
    } else stroke(LINE, 1, [], () => { ctx.moveTo(x0, Y(0)); ctx.lineTo(x1, Y(0)); });
    for (const [s, colour] of [[dark, CURVE], [lit, SUNLIT]]) {
      if (!s) continue;
      // During a sweep the curve is as long as the sweep has got.
      const upTo = demo ? V + 1e-9 : HI, pts = s.pts.slice().sort((p, q) => p.V - q.V).filter((q) => q.V <= upTo && (!log || Math.abs(q.J) > 1e-11));
      for (const part of log ? [pts.filter((q) => q.J < 0), pts.filter((q) => q.J > 0)] : [pts]) trace(part.map((q) => XV(q.V)), part.map((q) => Y(q.J)), colour, 2.2);
    }
    ctx.restore();
    const here = current(d).J, yh = Math.max(box.y, Math.min(box.y + box.h, Y(here)));
    stroke(LINE, 1, [2, 4], () => { ctx.moveTo(XV(V), box.y); ctx.lineTo(XV(V), box.y + box.h); });
    ctx.fillStyle = show === lit ? SUNLIT : INK;
    ctx.beginPath(); ctx.arc(XV(V), yh, 5, 0, 7); ctx.fill();
    stroke("#121716", 1.5, [], () => ctx.arc(XV(V), yh, 5, 0, 7));
    if (log && dark.done && !lit) {
      const s = steepest(dark);
      if (s) text(i18nText("dioPerDecade", "ten times the current every {v}").replace("{v}", `${(s.volts * 1000).toFixed(1)} mV`), x0 + 10, box.y + 16, CURVE, 12, "left", 600);
    } else if (lit && lit.done) {
      text(i18nText("dioOpenV", "with no wire: {v}").replace("{v}", volts(lit.voc, 3)), x0 + 10, box.y + 16, SUNLIT, 12, "left", 600);
    }
  }
  /** While the pieces are being joined: the step across the junction, against the logarithm of time. */
  function drawStep(d) {
    const box = L.iv, { x0, x1, narrow } = L, goal = book.vbi(d), top = every(goal, 4) * Math.ceil(goal * 1.12 / every(goal, 4));
    const end = Math.max(3, demo.at + 0.4), Xt = (t) => x0 + (t + 15) / (end + 15) * (x1 - x0), Y = (v) => box.y + box.h - v / top * box.h, rules = [];
    for (let v = 0; v <= top + 1e-9; v += every(goal, 4)) rules.push([Y(v), v.toFixed(1)]);
    frame(box, i18nText("dioStepChart", "Step across the junction (V)"), [[CURVE, i18nText("dioMeasured", "measured")], [MUTED, "(kT/q) ln(p₀n₀/nᵢ²)", true]], rules);
    const names = { "-15": "1 fs", "-12": "1 ps", "-9": "1 ns", "-6": "1 µs", "-3": "1 ms", 0: "1 s" };
    for (let t = -15; t <= end; t += 3) {
      const x = Xt(t);
      stroke(GRID, 1, [], () => { ctx.moveTo(x, box.y); ctx.lineTo(x, box.y + box.h); });
      if (x < x1 - 14 && (!narrow || end < 6 || t % 6 === 0)) text(names[t] || `${power(t)} s`, x, box.y + box.h + 16, MUTED, 11, t === -15 ? "left" : "center");
    }
    stroke("#6f7774", 1.4, [5, 4], () => { ctx.moveTo(x0, Y(goal)); ctx.lineTo(x1, Y(goal)); });
    trace(demo.seen.map((s) => Xt(s[0])), demo.seen.map((s) => Y(s[1])), CURVE, 2.2);
    const now = demo.seen[demo.seen.length - 1];
    if (now) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(Xt(now[0]), Y(now[1]), 5, 0, 7); ctx.fill(); }
  }

  function draw() {
    const d = joining() ? demo.d : dev;
    ctx.fillStyle = "#121716"; ctx.fillRect(0, 0, CW, CH);
    drawCircuit(d);
    const e = drawBar(d);
    if (input.view.value === "charge") drawCharge(d);
    else if (input.view.value === "density") drawDensity(d);
    else drawBands(d);
    stroke(LINE, 1, [2, 5], () => { for (const x of [e.a, e.z]) { ctx.moveTo(x, L.mid.y); ctx.lineTo(x, L.mid.y + L.mid.h); } });
    if (joining()) drawStep(d); else drawIV(d);
  }

  // ── Readouts ────────────────────────────────────────────────────────────
  function state(d, J) {
    if (joining()) return demo.over ? ["dioStateRest", "at rest"] : ["dioStateJoining", "coming to rest"];
    if (d.V * J < 0 && Math.abs(d.V) > 1e-9) return ["dioStatePower", "powering the circuit"];
    if (d.V === 0) return d.G ? ["dioStateShort", "lit, short-circuited"] : ["dioStateRest", "at rest"];
    if (d.V < 0) return ["dioStateReverse", "reverse: blocked"];
    return J >= 0.1 ? ["dioStateForward", "forward: conducting"] : ["dioStateBelow", "forward: not enough yet"];
  }
  function updateReadouts() {
    const loose = joining(), d = loose ? demo.d : dev, J1 = loose ? 0 : current(d).J, b = bare(d);
    const put = (id, s) => { const n = el(id); if (n.textContent !== s) n.textContent = s; };
    put("out-current", loose ? "—" : amps(J1));
    put("out-vbi", `${(loose ? d.phi[M] : d.vbi).toFixed(4)} / ${book.vbi(d).toFixed(4)}`);
    put("out-width", `${(b.W * 1e4).toFixed(3)} / ${(book.width(d, loose ? book.vbi(d) - d.phi[M] : d.V) * 1e4).toFixed(3)}`);
    put("out-field", (strongest(d) / 1000).toFixed(1));
    const s = dark && dark.done ? steepest(dark) : null;
    put("out-slope", `${s ? (s.volts * 1000).toFixed(1) : "—"} / ${(book.slope(d) * 1000).toFixed(1)}`);
    put("out-ratio", dark && dark.done ? sci(at(dark, 0.6).J / -at(dark, -0.6).J) : "—");
    put("out-solar", lit && lit.done ? `${amps(-at(lit, 0).J)} · ${volts(lit.voc, 3)}` : "—");
    const [key, fallback] = state(d, J1);
    put("out-state", i18nText(key, fallback));
  }

  // ── The loop ────────────────────────────────────────────────────────────
  const buzz = window.SFX ? new window.SFX.Drone({ type: "square", freq: 110, gain: 0 }) : null;
  let last = 0;
  function tick(ts) {
    requestAnimationFrame(tick);
    const dt = last ? Math.min(0.05, Math.max(0, (ts - last) / 1000)) : 0;
    last = ts;
    // The sweep is a measurement and not a motion: it finishes whatever the clock
    // does, and all the sooner where there is no motion for it to hold up.
    const until = performance.now() + (still() ? 60 : 7);
    if (!dark.done) sweepOn(dark, until);
    if (lit && !lit.done) sweepOn(lit, until);
    if (dt > 0 && !paused) {
      if (joining()) playJoin(dt); else if (demo) playSweep(dt);
      const dSim = dt * read().speed;
      const [device, slopes] = joining() ? [demo.d, fieldOf(demo.d)] : [dev, field];
      if (!joining()) movePairs(dt, dSim);
      if (!joining() || demo.over) for (let left = dSim; left > 0; left -= 2e-12) moveCrowd(crowd, device, slopes, Math.min(left, 2e-12));
      // Shown where each has been over the last tenth of a second, as an open shutter would.
      const f = 1 - Math.exp(-dt / 0.11);
      for (const list of [crowd.e, crowd.h, ...pairs.map((q) => [q.e, q.h].filter(Boolean))]) {
        for (const q of list) { q.sx += (q.x - q.sx) * f; q.sy += (q.y - q.sy) * f; q.age += dt; }
      }
    }
    draw();
    updateReadouts();
    if (buzz) buzz.setGain(paused || joining() ? 0 : 0.03 * Math.max(0, Math.min(1, Math.log10(Math.max(Math.abs(current(dev).J), 1e-9)) / 3)));
  }

  // ── Wiring ──────────────────────────────────────────────────────────────
  function syncLabels() {
    const c = read();
    el("voltage-value").textContent = `${c.V < 0 ? "−" : ""}${Math.abs(c.V).toFixed(2)}`;
    el("temperature-value").textContent = c.T.toFixed(0);
    el("na-value").textContent = sci(c.Na);
    el("nd-value").textContent = sci(c.Nd);
    el("light-value").textContent = c.suns.toFixed(1);
    el("lifetime-value").textContent = clock(c.tau).replace(/\.0 /, " ");
    el("speed-value").textContent = clock(c.speed).replace(/\.0 /, " ");
    for (const b of document.querySelectorAll("#bias-list .mol-btn")) b.classList.toggle("active", Math.abs(+b.dataset.v - c.V) < 1e-9);
  }
  input.V.addEventListener("input", () => { if (demo) { const v = input.V.value; endDemo(); input.V.value = v; } syncLabels(); turn(+input.V.value); });
  for (const k of ["T", "Na", "Nd", "tau"]) input[k].addEventListener("input", () => { if (demo) endDemo(); syncLabels(); rebuild(); });
  input.suns.addEventListener("input", () => { if (demo) endDemo(); syncLabels(); relight(); });
  input.speed.addEventListener("input", syncLabels);
  for (const b of document.querySelectorAll("#bias-list .mol-btn")) {
    b.addEventListener("click", () => {
      input.V.value = b.dataset.v;
      input.V.dispatchEvent(new Event("input", { bubbles: true }));
      window.SFX?.tone({ freq: +b.dataset.v > 0 ? 520 : 300, dur: 0.07, type: "triangle", gain: 0.12 });
    });
  }
  const pauseBtn = el("pause-btn");
  const setPaused = (on) => { paused = on; pauseBtn.textContent = on ? i18nText("waveResumeBtn", "Resume") : i18nText("wavePauseBtn", "Pause"); };
  el("sweep-btn").addEventListener("click", () => { setPaused(false); startSweep(); });
  el("join-btn").addEventListener("click", () => { setPaused(false); startJoin(); });
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  el("reset-btn").addEventListener("click", () => { demo = null; setPaused(false); syncLabels(); rebuild(); });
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
    if (dev) draw();
  }
  window.addEventListener("resize", resize);

  if (window.CSVExport) {
    window.CSVExport.attach("csv-btn", () => {
      sweepOn(dark); if (lit) sweepOn(lit);
      const d = rest, s = steepest(dark);
      return {
        name: "pn-junction.csv",
        title: "PN junction — current against voltage",
        columns: ["voltage_V", "current_A_per_cm2", "electrons_to_P_contact_A_per_cm2", "holes_to_N_contact_A_per_cm2",
          "recombined_inside_A_per_cm2", "depletion_width_um", ...(lit ? ["current_in_light_A_per_cm2"] : [])],
        rows: dark.pts.map((q, i) => [q.V, q.J, q.electrons, q.holes, q.met, q.W * 1e4, ...(lit ? [lit.pts[i].J] : [])]),
        meta: {
          temperature_K: d.T, acceptors_per_cm3: d.Na, donors_per_cm3: d.Nd, carrier_lifetime_s: d.tau,
          half_length_um: HALF * 1e4, intrinsic_density_per_cm3: d.ni,
          built_in_voltage_V: d.vbi, volts_per_decade: s ? s.volts : "none",
          light_pairs_per_cm3_s: lit ? lit.d.G : 0, open_circuit_voltage_V: lit ? lit.voc : "dark",
        },
      };
    });
  }

  syncLabels();
  rebuild(true);
  resize();
  requestAnimationFrame(tick);

  /*
   * What tests/experiments/diode.test.mjs measures the junction through. Every
   * number is one the page computed; `book` is here so the suite can check the
   * page's comparison against its own.
   */
  window.__diode = {
    constants: { Q, KB, EPS, HALF, SUN, nodes: M + 1 },
    muN, muP, build, join, fieldOf, stray,
    set({ cold = false, ...cfg } = {}) {
      const log = { Na: 1, Nd: 1, tau: 1 };
      for (const [k, v] of Object.entries(cfg)) input[k].value = String(log[k] ? Math.log10(v) : v);
      demo = null; syncLabels(); rebuild(cold);
      return this.read();
    },
    turn(V) { input.V.value = String(V); syncLabels(); turn(V); return this.read(); },
    read() {
      const b = bare(dev);
      return { V: dev.V, T: dev.T, Na: dev.Na, Nd: dev.Nd, tau: dev.tau, G: dev.G, ni: dev.ni, VT: dev.VT, vbi: dev.vbi, err: dev.err,
        ...b, field: strongest(dev), ...current(dev), n: Array.from(dev.n), p: Array.from(dev.p), phi: Array.from(dev.phi), x: Array.from(X), cell: Array.from(CELL),
        Dn: [dev.Dn[0], dev.Dn[M - 1]], Dp: [dev.Dp[0], dev.Dp[M - 1]] };
    },
    sweep: () => { sweepOn(dark); if (lit) sweepOn(lit); return { dark: dark.pts, slope: steepest(dark), lit: lit && lit.pts, voc: lit && lit.voc }; },
    /** Put two fresh halves together and write down the step as it grows. */
    joining() { const seen = [], d = join(build(read()), (t, q) => seen.push([t, q.phi[M]])); return { end: d.phi[M], seen }; },
    /** Leave the wires off and wait: the drop across the lit or unlit device. */
    open: () => { const d = copy(dev); solve(d, Infinity, null); return d.vbi - d.phi[M]; },
    /** The time-dependent solver on its own: hold a voltage and record the current in the wire. */
    pulse(from, to, seconds, steps) {
      const d = copy(rest); bias(d, from);
      const out = [];
      let t = 0;
      const ratio = 1.12, first = seconds * (ratio - 1) / (ratio ** steps - 1);
      for (let k = 0, dt = first; k < steps; k++, dt *= ratio) {
        const E0 = (d.phi[1] - d.phi[0]) / GAP[0];
        solve(d, dt, to); t += dt;
        out.push([t, Q * (flowN(d, 0) + flowP(d, 0)) - EPS * ((d.phi[1] - d.phi[0]) / GAP[0] - E0) / dt]);
      }
      return out;
    },
    /** Let the dots walk for a while and count them through the junction. */
    walk(seconds, dt = 1e-12, dots = DOTS, warm = 3e-10) {
      const c = newCrowd(dev, dots), bins = 40, e = new Float64Array(bins), h = new Float64Array(bins), f = fieldOf(dev);
      let looks = 0;
      for (let t = 0; t < seconds; t += dt) {
        if (t < warm) c.pastE = c.pastH = c.t = 0;
        moveCrowd(c, dev, f, dt);
        if (t >= warm) { looks++; for (const [l, o] of [[c.e, e], [c.h, h]]) for (const q of l) o[Math.min(bins - 1, (q.x + HALF) / (2 * HALF) * bins | 0)]++; }
      }
      const amp = c.per * Q / c.t;
      return { electrons: -c.pastE * amp, holes: c.pastH * amp, counted: [Math.abs(c.pastE), Math.abs(c.pastH)], per: c.per,
        e: Array.from(e, (v) => v / looks * c.per), h: Array.from(h, (v) => v / looks * c.per) };
    },
    dots: () => ({ e: crowd.e.length, h: crowd.h.length, per: crowd.per, pairs: pairs.length }),
    playing: () => (demo ? demo.kind : null),
    shown: () => Object.fromEntries(["current", "vbi", "width", "field", "slope", "ratio", "solar", "state"].map((k) => [k, el(`out-${k}`).textContent.trim()])),
  };
})();
