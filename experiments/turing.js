/*
 * Stripes and spots out of an even mixture
 * ----------------------------------------
 * A small figure of an animal in a thin coat of cold gel. The coat is a net of some
 * thirteen thousand corners, and a corner is two numbers, how much iodide there is
 * round about it and how much chlorite. They react, and each passes along the skin
 * to the corners next to it.
 *
 *   σ d[I⁻]/dt  = k₁ₐ[MA][I₂]/(k₁ᵦ + [I₂]) − k₂[ClO₂][I⁻] − 4r + D∇²[I⁻]
 *   d[ClO₂⁻]/dt = k₂[ClO₂][I⁻] − r + D∇²[ClO₂⁻],   r = k₃[I₂] · [ClO₂⁻][I⁻]/(h + [I⁻]²)
 *
 * The reaction of chlorine dioxide, iodine and malonic acid, all but the one the first
 * such patterns were seen in (Castets et al., Phys. Rev. Lett. 64, 1990). The equations
 * are Lengyel and Epstein's (Science 251, 1991) and the constants those measured for
 * them near 5 °C, as Setayeshgar and Cross list them (arXiv patt-sol/9806006 and 9806007).
 * Both substances spread equally fast. Starch, which cannot move in the gel, holds on to
 * iodide and lets it go again, and so slows all that iodide does by σ. That is the
 * only thing that tells the one from the other.
 *
 * So nothing below knows that there will be a pattern, how far apart its stripes
 * are, when they are stripes and when spots, that they run round a leg and not along
 * it, that more of them come between when the body grows, or that without the starch
 * the whole of it changes colour to and fro. Those are read off the coat, and
 * tests/experiments/turing.test.mjs holds them to the closed forms. The ones that
 * are drawn beside the measurement are in `book`.
 *
 * ∇² on a net is what flows along its sides, each as firm as half the cotangents of
 * the two angles across from it (Pinkall and Polthier). With six corners from one
 * stripe to the next that alone would fall 6% short, and what it is short by is
 * known, so it is put back. The figures themselves are in assets/animals.js, and
 * assets/figurine.js makes nets of them and draws them.
 */
(() => {
  "use strict";
  const el = (id) => document.getElementById(id);
  const i18nText = (key, fallback) => (window.i18n && window.i18n.t(key)) || fallback;
  const { Figurine, Animals } = window;

  // ── The reaction ────────────────────────────────────────────────────────
  // Millimoles per litre, seconds and millimetres.
  const RATE = { k1a: 9e-4, k1b: 0.05, k2: 1, k3: 1.5e-4, h: 1e-8, D: 7e-4 };
  const CLO2 = 2, MA = 3.2;                            // held where they are by the liquid the figure stands in
  const UNIT = Math.sqrt(RATE.h);                      // mM: iodide and chlorite are counted in these
  const STEP = 0.027;                                  // mm from one corner of the net to the next, on a figure that is fully grown

  /** What a mixture comes to once iodide and chlorite are counted in √h and time in 1/(k₂[ClO₂]). */
  function mixture(iodine, starch) {
    const k2 = RATE.k2 * CLO2;
    return {
      iodine, starch, k2,
      a: RATE.k1a * MA * iodine / (RATE.k1b + iodine) / (k2 * UNIT),
      b: RATE.k3 * iodine / (k2 * UNIT),
      reach: RATE.D / k2,                              // mm²
      chlorite: k2 * RATE.h / (RATE.k3 * iodine),      // mM: what chlorite is counted in
    };
  }

  /** Gel on a net, `long` mm to one of its units. Where the net is bare there is none, and nothing crosses the edge of it. */
  function skin(net, long) {
    const { N, pos, tri, bare, grain, sides } = net, zeros = (n = N) => new Float64Array(n);
    const area = zeros(), across = zeros(sides.n), pull = zeros();
    for (let t = 0; t < tri.length; t += 3) {
      const i = tri[t], j = tri[t + 1], k = tri[t + 2];
      if (bare[i] > 0 || bare[j] > 0 || bare[k] > 0) continue;
      const I = 3 * i, J = 3 * j, K = 3 * k, ax = pos[J] - pos[I], ay = pos[J + 1] - pos[I + 1], az = pos[J + 2] - pos[I + 2], bx = pos[K] - pos[J], by = pos[K + 1] - pos[J + 1], bz = pos[K + 2] - pos[J + 2], cx = -ax - bx, cy = -ay - by, cz = -az - bz;
      const twice = Math.sqrt((ay * bz - az * by) ** 2 + (az * bx - ax * bz) ** 2 + (ax * by - ay * bx) ** 2) || 1e-12;
      across[sides.edge[t]] -= (bx * cx + by * cy + bz * cz) / twice / 2;
      across[sides.edge[t + 1]] -= (cx * ax + cy * ay + cz * az) / twice / 2;
      across[sides.edge[t + 2]] -= (ax * bx + ay * by + az * bz) / twice / 2;
      for (const n of [i, j, k]) area[n] += twice / 6;
    }
    const from = new Int32Array(sides.n), to = new Int32Array(sides.n), firm = zeros(sides.n);
    let S = 0;
    for (let e = 0; e < sides.n; e++) {
      if (!(across[e] > 0)) continue;
      from[S] = sides.a[e]; to[S] = sides.b[e]; firm[S] = across[e];
      pull[from[S]] += across[e]; pull[to[S++]] += across[e];
    }
    const here = Int32Array.from({ length: N }, (_, i) => i).filter((i) => area[i] > 0);
    // A corner with next to no skin of its own, at the tip of an ear, would hold up all the others. It is lent some, less than a hundredth of the whole in all.
    const usual = Array.from(here, (i) => pull[i] / area[i]).sort((a, b) => a - b)[here.length >> 1];
    let total = 0;
    for (const i of here) { area[i] = Math.max(area[i], pull[i] / (1.8 * usual)); total += area[i]; }
    const one = area.map((x) => (x ? 1 / x : 0)), mend = pull.map((x, i) => (x ? grain / area[i] * Math.min(1, 4.2 / x) : 0));

    const u = zeros(), v = zeros(), f = zeros(), sum = zeros(), late = zeros(), was = zeros(), use = zeros();
    let q = mixture(0.4, 50), mm = long, t = 0, dt = 0, stiff = 5, dose = 0, taus = [];

    /** What every corner is brought, from what flows along the sides. All of it leaves one corner and enters another, so nothing is gained or lost. */
    function flow(w) {
      sum.fill(0);
      for (let e = 0; e < S; e++) { const a = from[e], b = to[e], d = firm[e] * (w[b] - w[a]); sum[a] += d; sum[b] -= d; }
    }
    /** The same with what the net falls short by put back. What it is without that stays in `late`. */
    function spread(w) {
      flow(w);
      for (let n = 0; n < N; n++) { late[n] = sum[n]; f[n] = w[n] - mend[n] * sum[n]; }
      flow(f);
    }
    /** How fast the sharpest ripple the net can carry is evened out, which is what limits a step. */
    const steep = (() => {
      const w = zeros().map((_, i) => (area[i] ? Math.sin(12.9898 * i) : 0));
      let most = 0;
      for (let r = 0; r < 40; r++) {
        spread(w);
        most = 0;
        for (let n = 0; n < N; n++) { f[n] = sum[n] * one[n]; most = Math.max(most, Math.abs(f[n])); }
        for (let n = 0; n < N; n++) w[n] = f[n] / most;
      }
      return 1.05 * most;
    })();

    // Chlorite, which has no starch to slow it, would need eleven steps for each of iodide's. A few of unequal length, one of
    // them far too long by itself, come as far and are safe together (Alexiades' super time stepping): s of them count for `span`.
    const NU = 0.015, span = (s) => { const g = Math.sqrt(NU), p = (1 + g) ** (2 * s), m = (1 - g) ** (2 * s); return s / (2 * g) * (p - m) / (p + m); };
    /**
     * A step has to keep up with the quickest thing iodide does, which is to be used up
     * where chlorite is plentiful, and with how fast neighbours even themselves out:
     * slower than that and the corners come out light and dark by turns.
     */
    function pace() {
      const w = q.reach / (mm * mm), want = 2 ** (Math.floor(2 * Math.log2(Math.min(0.04, 0.8 / stiff, 1.8 / (steep * w)))) / 2) * q.starch / q.k2;
      if (want === dt) return;
      dt = want;
      const D = q.k2 * dt;
      let s = 1;
      while (1.9 * span(s) < D * steep * w) s++;
      taus = Array.from({ length: s }, (_, j) => D / span(s) / ((NU - 1) * Math.cos((2 * j + 1) * Math.PI / (2 * s)) + 1 + NU));
    }
    function step() {
      pace();
      const { a, b, starch, k2 } = q, w = q.reach / (mm * mm), p = k2 * dt / starch;
      let top = 0, there = 0;
      // Iodide goes half a step to see how it changes there, and then the whole step by that.
      spread(u);
      for (let n = 0; n < N; n++) { const x = u[n]; there += area[n] * x; late[n] = sum[n] - late[n]; was[n] = x; u[n] = x + 0.5 * p * (w * sum[n] * one[n] + a - x - 4 * x * v[n] / (1 + x * x)); }
      flow(u);
      for (let n = 0; n < N; n++) { const x = u[n], j = v[n] / (1 + x * x); if (j > top) top = j; u[n] = was[n] + p * (w * (sum[n] + late[n]) * one[n] + a - x - 4 * x * j); }
      for (let n = 0; n < N; n++) { const x = u[n]; was[n] = b * x; use[n] = b * x / (1 + x * x); }
      for (let j = 0; j < taus.length; j++) { const T = taus[j]; spread(v); for (let n = 0; n < N; n++) v[n] += T * (w * sum[n] * one[n] + was[n] - use[n] * v[n]); }
      dose += there / total * dt;
      stiff = 1 + 4 * top;
      t += dt;
    }

    /** The same everywhere, but for what g adds at a corner: a share of its iodide and one of its chlorite. */
    function even(g = () => [0, 0]) {
      const u0 = q.a / 5, v0 = 1 + u0 * u0;
      u.fill(u0); v.fill(v0);
      for (const i of here) { const [p, z] = g(i); u[i] *= 1 + p; v[i] *= 1 + z; }
      t = 0; dt = 0; stiff = 5;
    }
    const apart = (i, x, y, z) => Math.hypot(pos[3 * i] - x, pos[3 * i + 1] - y, pos[3 * i + 2] - z) * mm;
    /** Stir the gel within so many mm of a place, and less and less towards the rim: on the side that is touched, and not through a leg to the other. */
    function stir(x, y, z, far) {
      const near = [], { normal } = net, k = 3 * here.reduce((best, i) => (apart(i, x, y, z) < apart(best, x, y, z) ? i : best), here[0]), n = [normal[k], normal[k + 1], normal[k + 2]];
      let U = 0, V = 0, W = 0;
      for (const i of here) { const s = 1 - apart(i, x, y, z) / far; if (s > 0 && n[0] * normal[3 * i] + n[1] * normal[3 * i + 1] + n[2] * normal[3 * i + 2] > 0) { const h = Math.min(1, 3 * s); near.push([i, h]); U += h * area[i] * u[i]; V += h * area[i] * v[i]; W += h * area[i]; } }
      for (const [i, h] of near) { u[i] += h * (U / W - u[i]); v[i] += h * (V / W - v[i]); }
    }
    /** What is only as wide as the net's own triangles is no pattern, and is evened out before it is drawn. */
    function soften(w) { flow(w); for (let n = 0; n < N; n++) w[n] += sum[n] * one[n] / steep; }
    const mean = () => { let m = 0; for (const i of here) m += area[i] * u[i]; return m / total; };

    even();
    return {
      net, u, v, here, area, steep, step, even, stir, soften, mean, apart, spread, sum, one,
      mix(iodine, starch) { q = mixture(iodine, starch); dt = 0; },
      stretch(x) { mm = x; dt = 0; },
      run(s) { for (const end = t + s - 1e-9; t < end;) step(); },
      get q() { return q; }, get t() { return t; }, get dt() { return dt; }, get mm() { return mm; }, get dose() { return dose; }, get size() { return total * mm * mm; },
    };
  }

  /** What theory has to say about a mixture, for the lines the measurements are drawn beside. */
  const book = (() => {
    function parts(iodine, starch) {
      const q = mixture(iodine, starch), u = q.a / 5, s = 1 + u * u;
      return { q, fu: (3 * u * u - 5) / s, fv: -4 * u / s, gu: 2 * q.b * u * u / s, gv: -q.b * u / s };
    }
    /** How fast a faint ripple of this many stripes to the mm grows, each minute. Below nothing it fades. */
    function growth(iodine, starch, stripes) {
      const { q, fu, fv, gu, gv } = parts(iodine, starch), k = q.reach * (2 * Math.PI * stripes) ** 2;
      const A = fu - k, B = starch * (gv - k), half = (A + B) / 2, root = half * half - (A * B - fv * starch * gu);
      return (half + Math.sqrt(Math.max(0, root))) * 60 * q.k2 / starch;
    }
    /** The ripple that grows fastest, in stripes to the mm: none of them, where the whole gel does it faster together. */
    function fastest(iodine, starch) {
      let best = 0, top = growth(iodine, starch, 0);
      for (let n = 0.02; n < 16; n += 0.02) { const g = growth(iodine, starch, n); if (g > top) { top = g; best = n; } }
      return { stripes: best, growth: top };
    }
    /** Iodide in a pattern that has come to rest, averaged over the sheet: µM. */
    const mean = (iodine) => 1000 * RATE.k1a * MA * iodine / (RATE.k1b + iodine) / (5 * RATE.k2 * CLO2);
    return { growth, fastest, mean };
  })();

  // ── What is read off a coat ─────────────────────────────────────────────
  /** J₀, which is a wave seen on average from all sides. */
  const J0 = (() => {
    const T = Float64Array.from({ length: 4001 }, (_, i) => { let s = 0; for (let k = 0; k < 40; k++) s += Math.cos(i / 100 * Math.sin((k + 0.5) / 40 * Math.PI)); return s / 40; });
    return (x) => { const f = Math.min(39.98, x) * 100, k = f | 0; return T[k] + (f - k) * (T[k + 1] - T[k]); };
  })();
  /**
   * Pairs of places on the coat, and how far apart they lie along it: some hundreds of
   * places, each with all that is within `far` of it, in the net's units. A leg or a
   * tail is no place to start from. There all the others lie one way, and not round about.
   */
  function pairs({ net, here, area }, far, places = 600, bins = 48) {
    const { pos, normal } = net, M = here.length, all = here.reduce((s, i) => s + area[i], 0), full = Math.PI * far * far * M / all, room = Math.ceil(1.6 * full) * places, a = new Int32Array(room), b = new Int32Array(room), bin = new Uint8Array(room), xs = Float32Array.from(here, (i) => pos[3 * i]);
    let m = 0;
    for (let n = 0; n < places; n++) {
      const i = here[Math.floor((n + 0.5) * M / places)], x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2], nx = normal[3 * i], ny = normal[3 * i + 1], nz = normal[3 * i + 2], from = m;
      for (let k = 0; k < M && m < room; k++) {
        const dx = xs[k] - x;
        if (dx > far || dx < -far) continue;
        const j = here[k], dy = pos[3 * j + 1] - y, dz = pos[3 * j + 2] - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > far * far || j === i) continue;
        const cos = nx * normal[3 * j] + ny * normal[3 * j + 1] + nz * normal[3 * j + 2];
        if (cos < 0.3) continue;
        // Along a bend it is a little farther than straight across: by an angle over its sine.
        const s2 = (1 - cos) / 2, d = Math.sqrt(d2) * (1 + s2 / 6 + 3 * s2 * s2 / 40);
        if (d < far) { a[m] = i; b[m] = j; bin[m++] = d / far * bins; }
      }
      if (m - from < 0.55 * full) m = from;
    }
    return { a: a.slice(0, m), b: b.slice(0, m), bin: bin.slice(0, m), bins, far };
  }
  /**
   * How far apart the stripes are, in mm, or the rows of spots. Two places half a
   * stripe's distance apart are unlike and a whole one apart alike, and on average over
   * all the ways they can lie from each other that goes as J₀(2πr/λ), whatever the
   * pattern. A sharp edge adds a finer wave to that, and spots one √3 times as fine.
   */
  function spacing({ u, mean, mm }, { a, b, bin, bins, far }) {
    const m = mean(), like = new Float64Array(bins), many = new Float64Array(bins), M = new Float64Array(12), f = new Float64Array(3);
    for (let k = 0; k < a.length; k++) { const q = bin[k]; like[q] += (u[a[k]] - m) * (u[b[k]] - m); many[q]++; }
    for (let q = 0; q < bins; q++) like[q] /= many[q] || 1;
    /** How much is left over once waves this far apart are taken out. */
    const miss = (apart) => {
      let all = 0;
      M.fill(0);
      for (let q = 1; q < bins; q++) {
        const r = (q + 0.5) / bins * far * mm, x = 2 * Math.PI * r / apart, w = many[q] / r;
        if (!many[q] || x > 9) continue;
        f[0] = J0(x); f[1] = J0(2 * x); f[2] = J0(Math.sqrt(3) * x);
        for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) M[4 * i + j] += w * f[i] * f[j]; M[4 * i + 3] += w * f[i] * like[q]; }
        all += w * like[q] * like[q];
      }
      const y = [M[3], M[7], M[11]];
      for (let i = 0; i < 3; i++) M[5 * i] *= 1.001;
      for (let i = 0; i < 3; i++) for (let q = 0; q < 3; q++) if (q !== i) { const h = M[4 * q + i] / M[5 * i]; for (let j = i; j < 4; j++) M[4 * q + j] -= h * M[4 * i + j]; }
      const c = [0, 1, 2].map((i) => M[4 * i + 3] / M[5 * i]);
      return c[0] > 1.5 * Math.max(Math.abs(c[1]), Math.abs(c[2])) ? 1 - (c[0] * y[0] + c[1] * y[1] + c[2] * y[2]) / all : 9;
    };
    let best = 9, at = NaN;
    for (let apart = 0.09; apart < 0.42; apart *= 1.02) { const e = miss(apart); if (e < best) { best = e; at = apart; } }
    const p = miss(at / 1.01), q = miss(at), s = miss(at * 1.01), bend = p - 2 * q + s;
    return best > 0.5 ? NaN : at * 1.01 ** (bend > 0 && p < 9 && s < 9 ? Math.max(-1, Math.min(1, (p - s) / (2 * bend))) : 0);
  }
  /**
   * Spots or stripes: how many dark patches there are, less the holes in them, for
   * every square mm. It is Euler's count: the dark corners, less the sides between two
   * of them, and the triangles between three. A spot counts for one and a ring round a leg for nothing.
   */
  function patches({ net: { tri, sides }, u, area, here, size }, level) {
    const dark = (i) => area[i] > 0 && u[i] > level;
    let n = 0;
    for (const i of here) if (dark(i)) n++;
    for (let e = 0; e < sides.n; e++) if (dark(sides.a[e]) && dark(sides.b[e])) n--;
    for (let t = 0; t < tri.length; t += 3) if (dark(tri[t]) && dark(tri[t + 1]) && dark(tri[t + 2])) n++;
    return n / size;
  }
  /** How many separate stripes or spots there are: of the dark ones, or of the light ones. Specks of three corners are not counted. */
  function count({ net: { N, sides }, u, area, here }, level, dark = true) {
    const up = Int32Array.from({ length: N }, (_, i) => i), many = new Int32Array(N), of = (i) => area[i] > 0 && (u[i] > level) === dark, root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let e = 0; e < sides.n; e++) if (of(sides.a[e]) && of(sides.b[e])) up[root(sides.a[e])] = root(sides.b[e]);
    for (const i of here) if (of(i)) many[root(i)]++;
    return many.reduce((n, x) => n + (x > 3 ? 1 : 0), 0);
  }
  /**
   * How fast faint ripples grow, for each of these numbers of stripes to the mm.
   * They are laid over one another on a narrow strip of the same gel, all so faint
   * that none of them feels the rest. From one look at the strip to the next, the
   * iodide and the chlorite of a ripple change by one fixed 2 × 2 matrix, which
   * three looks are enough to tell, and its larger root is the growth: each minute,
   * and below nothing where the ripple fades.
   */
  const strip = Figurine.sheet(361, 2, 0.01);
  function growths(iodine, starch, many = 17) {
    const S = skin(strip, 1), long = 3.6, faint = 1e-6, looks = [], ripples = Array.from({ length: many }, (_, i) => 6 * i), wave = (m, i) => Math.cos(Math.PI * m * strip.pos[3 * i] / long);
    S.mix(iodine, starch);
    const u0 = S.q.a / 5, v0 = 1 + u0 * u0;
    S.even((i) => {
      const heap = (sign) => ripples.reduce((sum, m, n) => sum + faint * sign(n) * wave(m, i), 0);
      return [heap((n) => (n % 2 ? 1 : -1)), heap((n) => (n % 3 ? 1 : -1))];
    });
    for (let n = 0; n <= 20; n++) {
      if (n % 10 === 0) looks.push({ t: S.t, is: ripples.map((m) => { let p = 0, z = 0; for (const i of S.here) { const f = S.area[i] * wave(m, i); p += (S.u[i] - u0) * f; z += (S.v[i] - v0) * f; } return [p, z]; }) });
      S.step();
    }
    return ripples.map((m, i) => {
      const [x, y, z] = looks.map((l) => l.is[i]), det = x[0] * y[1] - x[1] * y[0], cross = y[0] * z[1] - y[1] * z[0];
      const trace = (x[0] * z[1] - x[1] * z[0]) / det, half = trace / 2, root = half * half - cross / det;
      const times = root > 0 ? Math.abs(half) + Math.sqrt(root) : Math.sqrt(cross / det);
      return { stripes: m / (2 * long), growth: Math.log(times) / (looks[1].t - looks[0].t) * 60 };
    });
  }

  // ── The figure, and what happens to its coat ────────────────────────────
  // What each is mixed with and where its pattern starts. They differ in this and in their shape, and in nothing else.
  const MIX = { zebra: { iodine: 0.35, from: "end" }, leopard: { iodine: 0.08, from: "all" }, deer: { iodine: 0.55, from: "all" }, ball: {} };
  const UNEVEN = 0.08;                                 // no mixture is quite even: a share of what is there, either way
  const DROP = 0.09;                                   // mm: how wide the drop of iodide is that starts a pattern off at the root of the tail
  const TWICE = 900;                                   // s for the body to grow to twice its size, when the dial says so
  const FLASH = 0.9;                                   // of the way from pale to dark, in a second, is as fast as the picture may change
  const PLACES = 48;                                   // where it is watched for blinking

  const input = Object.fromEntries(["iodine", "starch", "size", "speed", "turn"].map((k) => [k, el(k)]));
  const read = () => Object.fromEntries(Object.entries(input).map(([k, i]) => [k, +i.value]));
  const cast = new Map();
  let set = read(), shape = "zebra", from = "end", figure, live, painter;      // painter: null once it is known that there is no WebGL
  let mm, chance, felt, seen, was, looked, checked, calm, since, marked, ripples;
  let marks = [], paused = false, slow = 0, yaw, pitch;
  let due = 0, head = 0, missed = 0, turned = 0;       // how old the gel ought to be by now, how much of that it is given to start with, what was let go of all told, and how far its colours have just turned

  const canvas = el("stage"), ctx = canvas.getContext("2d"), glass = document.createElement("canvas");

  /** A figure and all that is worked out for it once: its net, the finer one to draw, its coat, and the way along its side that is measured on. */
  function make(who) {
    if (cast.has(who)) return cast.get(who);
    const body = Animals[who], net = Figurine.cast(body, STEP / body.mm), fine = Figurine.finer(net), coat = skin(net, body.mm), { pos, sides } = net;
    // The way goes by points on the near side, evenly, and at each the coat is read off the corners round about.
    const line = [];
    let long = 0;
    for (const [x0, y, k] of Figurine.thread(body.line.map((p) => [...p, 0]), 24)) {
      const x = x0 - net.middle, z = net.side(x, y), last = line[line.length - 1];
      if (z === null) continue;
      const far = last ? Math.hypot(x - last.p[0], y - last.p[1], z - last.p[2]) : k;
      if (last && far * body.mm < 0.008) continue;
      const read = Figurine.reach(net, [x, y, z], 2.2 * STEP / body.mm);
      if (read) line.push({ p: [x, y, z], ...read, at: long += far });
    }
    // Bare corners next to the coat, and those next to them, are given the colours of the coat, so that its edge is a line and not a row of triangles.
    const rim = [], edge = new Map();
    for (let ring = 0; ring < 2; ring++) {
      const found = new Map();
      for (let e = 0; e < sides.n; e++) for (const [i, j] of [[sides.a[e], sides.b[e]], [sides.b[e], sides.a[e]]]) if (!coat.area[i] && !edge.has(i) && (coat.area[j] || edge.has(j))) found.set(i, [...(found.get(i) || []), j]);
      for (const [i, next] of found) { edge.set(i, true); rim.push([i, next]); }
    }
    // How far out from its middle the body goes at every height, antlers and all: what has to fit in the picture, whichever way it is turned.
    const round = [], out = (x, y, z) => { const q = Math.min(23, Math.floor(24 * y / net.size[1])), r = Math.hypot(x, z), b = round[q] ||= [0, 0]; b[0] = Math.max(b[0], y); b[1] = Math.max(b[1], r); };
    for (let i = 0; i < pos.length; i += 3) out(pos[i], Math.max(0, pos[i + 1]), pos[i + 2]);
    for (const { at } of net.bone) for (const [x, y, z, r] of at) out(x, y + r, z);
    const made = { who, body, net, fine, coat, line, long, rim, round: round.filter(Boolean), like: pairs(coat, 0.36 / body.mm), share: new Float32Array(net.N), ink: new Float32Array(fine.N) };
    cast.set(who, made);
    return made;
  }
  function choose(who) {
    shape = who;
    figure = make(who);
    live = figure.coat;
    if (painter) painter.load(figure.net, figure.fine);
  }

  /** A row of numbers between 0 and 1 that is the same again for the same seed. */
  const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let z = Math.imul(seed ^ (seed >>> 15), 1 | seed); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };

  /** A fresh coat on a body as big as the dial says, mixed as well as one can, or quite evenly but for a drop of iodide at one end. */
  function restart(seed = Math.random() * 2 ** 32) {
    const [x, y, z] = figure.body.root;
    chance = dice(seed | 0);
    mm = figure.body.mm * set.size / 100;
    live.stretch(mm);
    live.mix(set.iodine, set.starch);
    due = head = 0;
    const swing = (share) => share * (2 * chance() - 1);
    live.even(from === "all" ? () => [swing(UNEVEN), swing(UNEVEN)] : (i) => [0.5 * Math.exp(-((live.apart(i, x - figure.net.middle, y, z) / DROP) ** 2)) + swing(1e-9), 0]);
    attend();
  }
  /** Forget what was read off another coat. */
  function attend() {
    felt = { at: [], low: [], last: [], gap: [], dose: [], mean: [] };
    for (let n = 0; n < PLACES; n++) felt.at.push(live.here[Math.floor((n + 0.5) * live.here.length / PLACES)]);
    was = Float64Array.from(live.u);
    calm = 0; checked = looked = live.t;
    turn();
    look();
  }
  /** The mixture is another one, and what it was seen to do no longer says anything. */
  function turn() { since = live.t; marked = false; calm = 0; felt.last = felt.at.map(() => NaN); felt.gap = felt.at.map(() => NaN); }

  /** The body follows its dial a little at a time, and carries the pattern with it as it stretches. */
  function grow() {
    const goal = figure.body.mm * set.size / 100;
    if (mm === goal) return;
    const most = live.dt * Math.LN2 / TWICE, gap = Math.log(goal / mm);
    mm = Math.abs(gap) <= most ? goal : mm * Math.exp(Math.sign(gap) * most);
    if (mm === goal || Math.abs(mm / live.mm - 1) > 0.0025) live.stretch(mm);
    calm = 0; marked = false;
  }

  const shades = () => felt.at.map((i) => shade(live.u[i] / (live.q.a / 5)));
  /** Pale and then dark again, at each of the places: how long that takes, where it happens. */
  function feel() {
    const { at, low, last, gap, dose, mean } = felt, even = live.q.a / 5;
    for (let i = 0; i < at.length; i++) {
      const x = live.u[at[i]] / even;
      if (x < 0.85) low[i] = true;
      else if (x > 1.15 && low[i]) {
        low[i] = false;
        gap[i] = live.t - last[i]; mean[i] = (live.dose - dose[i]) / gap[i];
        last[i] = live.t; dose[i] = live.dose;
      }
    }
  }
  /** The time from one blink to the next, and the iodide there was on average meanwhile, once most of the coat has blinked twice and still does. */
  function beat() {
    const still = felt.at.map((_, i) => i).filter((i) => felt.gap[i] > 0 && live.t - felt.last[i] < 1.7 * felt.gap[i]);
    if (still.length <= 0.6 * felt.at.length) return null;
    const middle = (list) => still.map((i) => list[i]).sort((a, b) => a - b)[still.length >> 1];
    return { s: middle(felt.gap), mean: middle(felt.mean) };
  }

  function look() {
    looked = live.t;
    const { u, here, area } = live, mean = live.mean();
    let lo = Infinity, hi = -Infinity, off = 0, all = 0;
    for (const i of here) { const x = u[i]; if (x < lo) lo = x; if (x > hi) hi = x; off += area[i] * (x - mean) ** 2; all += area[i]; }
    const before = seen || {}, contrast = Math.sqrt(off / all) / mean, blink = beat(), level = (lo + hi) / 2;
    seen = { mean: blink ? blink.mean : mean, lo, hi, contrast, beat: blink ? blink.s : NaN, spacing: NaN, patches: NaN, count: NaN, kind: "even" };
    // Places that have just gone from pale to dark are on their way to blinking, or back from it.
    const swung = felt.last.filter((s) => live.t - s < 180).length / felt.at.length;
    if (blink) seen.kind = "blink";
    else if (swung > 0.3) seen.kind = "turning";
    else if (contrast > 0.1) {
      seen.spacing = spacing(live, figure.like);
      const c = seen.patches = patches(live, level) * seen.spacing ** 2;
      // One full set of spots makes about nine tenths, and stripes nothing. A pattern on the line keeps the name it had.
      const slack = (kind) => (before.kind === kind ? 0.04 : 0);
      seen.kind = c > 0.52 - slack("dark") ? "dark" : c < -0.62 + slack("light") ? "light" : Math.abs(c) < 0.3 + slack("stripes") ? "stripes" : "mixed";
      seen.count = count(live, level, seen.kind !== "light");
    }
    // A piece of the pattern goes on the map once it is what this mixture makes of it.
    const done = seen.kind === "blink" ? live.t - since > 4 * blink.s : seen.kind === "even" ? contrast < 0.003 && live.t - since > 600 : calm > 1;
    if (done && !marked) mark();
  }
  /** How much has changed in a minute, against how much there is. */
  function check() {
    checked = live.t;
    const { u, here, area } = live, mean = live.mean();
    let moved = 0, off = 0;
    for (const i of here) { moved += area[i] * (u[i] - was[i]) ** 2; off += area[i] * (u[i] - mean) ** 2; }
    was.set(u);
    calm = moved < 0.065 ** 2 * off ? calm + 1 : 0;
  }
  const settled = () => calm > 1 && Boolean(seen.spacing);

  function forward() {
    grow();
    live.step();
    feel();
    if (live.t >= checked + 60) check();
    if (live.t >= looked + 10 * Math.max(1, set.speed)) look();
  }
  const advance = (s) => { for (const end = live.t + s - 1e-9; live.t < end;) forward(); look(); due = live.t; touched = true; };

  // ── Drawing ─────────────────────────────────────────────────────────────
  const FACE = "Pretendard Variable, Pretendard, system-ui, sans-serif";
  const INK = "#edf1ef", MUTED = "#9ea2a0", GRID = "#262c2a", LINE = "#4b5552", GROUND = "#121716";
  const VIOLET = "#bba7e9", MINT = "#95dad5", YELLOW = "#f9d27b";
  const THREAD = "#d9804a";                            // the way that is measured on, and the axis it is laid out along: to be seen on pale and on dark
  const PALE = "#fbf3e2", HALF = "#8f7fa6", DARK = "#221d3a";    // starch goes from straw to a blue that is nearly black, the more iodide there is
  const KIND = { even: ["tuEven", "none"], stripes: ["tuStripes", "stripes"], dark: ["tuDark", "dark spots"], light: ["tuLight", "light spots"], mixed: ["tuMixed", "spots and stripes"], turning: ["tuTurning", "changing"], blink: ["tuBlink", "blinking all over"] };
  const FINE = 12;                                     // stripes to the mm, the end of the axis
  const LEAN = 0.14, STEEPEST = 1.1;                   // how far from above it is looked at, to begin with and at most
  let CW = 640, CH = 700, L = null, view = null;

  /** How dark, from 0 to 1, for iodide as a share of its average. The figure is painted by the same, in assets/figurine.js. */
  const RANGE = [0.55, 1.45], shade = (x) => { const t = Math.min(1, Math.max(0, (x - RANGE[0]) / (RANGE[1] - RANGE[0]))); return t * t * (3 - 2 * t); };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const tint = (f) => { const [a, b, g] = f < 0.5 ? [PALE, HALF, 2 * f] : [HALF, DARK, 2 * f - 1], B = rgb(b); return `rgb(${rgb(a).map((c, q) => Math.round(c + (B[q] - c) * g))})`; };

  function layout() {
    const narrow = CW < 560, x0 = narrow ? 10 : 16, w = CW - 2 * x0, h = Math.round(w * (narrow ? 0.92 : 0.6)), top = narrow ? 4 : 8;
    ctx.font = `600 12px ${FACE}`;
    const wrap = (s, wide) => (window.i18n ? window.i18n.wrap(ctx, s, wide) : [s]);
    const cross = wrap(i18nText("tuSection", "Along the line on the figure, as a multiple of the even mixture"), w);
    ctx.font = `11px ${FACE}`;
    const hint = painter === null ? [] : wrap(i18nText("tuHint", "Drag beside the figure to turn it. Rub the figure to mix its gel."), w);
    ctx.font = `600 12px ${FACE}`;
    const across = { title: cross, x: x0 + 12, y: top + h + 46 + 15 * hint.length + 16 * cross.length, w: w - 12, h: narrow ? 54 : 58 };
    const half = narrow ? w : (w - 34) / 2, under = across.y + across.h + 66;
    const grown = wrap(i18nText("tuGrowth", "How fast a faint pattern deepens (1/min)"), half), made = wrap(i18nText("tuMap", "Patterns made so far"), half);
    const lines = narrow ? grown.length : Math.max(grown.length, made.length), tall = narrow ? 104 : 124;
    // To the right of the growth there are two words, one over the line of nothing and one under it.
    ctx.font = `11px ${FACE}`;
    const words = [i18nText("tuGrows", "deepens"), i18nText("tuFades", "fades")], beside = 8 + Math.max(...words.map((s) => ctx.measureText(s).width));
    const rise = { title: grown, words, x: x0 + 32, y: under + 16 * lines, w: half - 32 - beside, h: tall };
    const map = { title: made, x: (narrow ? x0 : x0 + half + 34) + 32, y: narrow ? rise.y + tall + 58 + 16 * made.length : rise.y, w: half - 32, h: tall };
    return { narrow, x0, w, h, top, hint, across, rise, map, H: map.y + tall + 42 };
  }
  function text(s, x, y, colour = INK, size = 12, align = "left", weight = 400) {
    ctx.font = `${weight} ${size}px ${FACE}`; ctx.fillStyle = colour; ctx.textAlign = align;
    ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  function stroke(colour, thick, dash, path) {
    ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = thick; ctx.setLineDash(dash); ctx.lineJoin = "round"; ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
  }
  const heading = (lines, x, y) => lines.forEach((s, i) => text(s, x, y - 16 * (lines.length - 1 - i), INK, 12, "left", 600));

  /** How far out the plate goes that the figure stands on. */
  const plate = () => { const [x, y, z] = figure.net.size; return Math.max(0.55 * x, 0.45 * y, 0.72 * z); };
  /** From where the figure is looked at: so near that the figure and the plate just fit, and no nearer or farther as it is turned. */
  function eye() {
    const out = plate(), tall = figure.net.size[1], fit = [[0, out], ...figure.round].flatMap(([y, r]) => [[0, y, r], [0, y, -r]]);
    let y = tall / 2, high = 2 * tall;
    for (let r = 0; r < 6; r++) {
      const at = Figurine.camera({ yaw: 0, pitch, middle: [0, y, 0], high, wide: L.w, tall: L.h }), on = fit.map((p) => at.at(...p)[1] / L.h), top = Math.min(...on), foot = Math.max(...on), wide = 2.12 * out / high * L.h / L.w;
      y -= ((top + foot) / 2 - 0.5) * high / Math.cos(pitch);
      high *= Math.max(foot - top, wide) / 0.965;
    }
    return Figurine.camera({ yaw: yaw * Math.PI / 180, pitch, middle: [0, y, 0], high, wide: L.w, tall: L.h });
  }
  const grown = () => live.mm / figure.body.mm;

  /** Iodide as a share of its average, corner by corner, for the net that is drawn: the finer one, or the coat's own if it has to be quick. */
  function paint(quick = false) {
    const { u } = live, { fine, rim, share, ink } = figure, even = 5 / live.q.a;
    for (let i = 0; i < share.length; i++) share[i] = u[i] * even;
    live.soften(share); live.soften(share);
    for (const [i, next] of rim) { let s = 0; for (const j of next) s += share[j]; share[i] = s / next.length; }
    return quick ? share : fine.fill(share, 1, ink);
  }
  function drawFigure() {
    const size = grown();
    view = eye();
    if (painter && !painter.gl.isContextLost()) {
      const rough = heavy && busy, began = performance.now();
      painter.draw(view, { ink: paint(rough), rough, size, plate: plate(), range: RANGE, pale: PALE, half: HALF, dark: DARK });
      ctx.drawImage(glass, L.x0, L.top, L.w, L.h);
      drawn = performance.now() - began;
    } else if (painter === null) {
      // Without WebGL there is no figure to be seen, and all that is measured on it goes on.
      ctx.font = `13px ${FACE}`;
      const lines = window.i18n ? window.i18n.wrap(ctx, i18nText("webglUnavailable", "This 3D model needs WebGL, which this browser has disabled."), 0.8 * L.w) : [];
      lines.forEach((line, i) => text(line, L.x0 + L.w / 2, L.top + L.h / 2 + 20 * i, MUTED, 13, "center"));
    }
    // The way along its side that is measured on, wherever it is turned to us.
    const { normal } = figure.net, spots = figure.line.map(({ p: [x, y, z], who: [i] }) => [...view.at(size * x, size * y, size * z), normal[3 * i] * view.z[0] + normal[3 * i + 1] * view.z[1] + normal[3 * i + 2] * view.z[2] > 0.1]);
    if (painter) stroke(THREAD, 1.6, [], () => spots.forEach(([x, y, , on], i) => { if (!on) return; if (i && spots[i - 1][3]) ctx.lineTo(L.x0 + x, L.top + y); else ctx.moveTo(L.x0 + x, L.top + y); }));
    for (const [x, y, , on] of [spots[0], spots[spots.length - 1]]) if (on && painter) { ctx.beginPath(); ctx.arc(L.x0 + x, L.top + y, 3.2, 0, 7); ctx.fillStyle = THREAD; ctx.fill(); }

    const foot = L.top + L.h + 16, bar = 0.5 / figure.body.mm / view.pixel;
    stroke(MUTED, 1.5, [], () => { ctx.moveTo(L.x0, foot - 4); ctx.lineTo(L.x0 + bar, foot - 4); ctx.moveTo(L.x0, foot - 8); ctx.lineTo(L.x0, foot); ctx.moveTo(L.x0 + bar, foot - 8); ctx.lineTo(L.x0 + bar, foot); });
    text("0.5 mm", L.x0 + bar + 7, foot, MUTED, 11);
    const s = Math.floor(live.t), clock = i18nText("tuClock", "{m} min {s} s gone by").replace("{m}", Math.floor(s / 60)).replace("{s}", String(s % 60).padStart(2, "0"));
    text(slow > 0 ? `${clock} (${i18nText("tuSlowed", "slowed down")})` : clock, L.x0 + L.w, foot, MUTED, 11, "right");
    L.hint.forEach((line, i) => text(line, L.x0, foot + 20 + 15 * i, MUTED, 11));
  }

  /** What there is of w at each point of the way along the figure's side. */
  const along = (w) => figure.line.map(({ who, how }) => who.reduce((sum, i, k) => sum + how[k] * w[i], 0));
  /** Iodide and chlorite along it: how many times what there would be in an even gel, which is what the colours show too. */
  function drawSection() {
    const { title, x, y, w, h } = L.across, { u, v } = live, py = (s) => y + h - Math.min(2.4, s) / 2.4 * h, U = live.q.a / 5, long = figure.long * figure.body.mm, px = (s) => x + s * grown() * figure.body.mm / long * w;
    heading(title, L.x0, y - 12);
    for (const m of [0, 1, 2]) {
      stroke(m === 1 ? LINE : GRID, 1, [], () => { ctx.moveTo(x, py(m)); ctx.lineTo(x + w, py(m)); });
      text(String(m), x - 5, py(m) + 4, MUTED, 11, "right");
    }
    // The axis is the thread itself, pulled straight.
    stroke(THREAD, 1.6, [], () => { ctx.moveTo(x, y + h + 5); ctx.lineTo(px(figure.long), y + h + 5); });
    for (const s of [0, figure.long]) { ctx.beginPath(); ctx.arc(px(s), y + h + 5, 3.2, 0, 7); ctx.fillStyle = THREAD; ctx.fill(); }
    for (let s = 0; s < long - 0.12; s += 0.5) text(String(+s.toFixed(1)), x + s / long * w, y + h + 21, MUTED, 11, "center");
    text(i18nText("tuAlong", "along the line (mm)"), x + w, y + h + 37, MUTED, 11, "right");
    ctx.save(); ctx.beginPath(); ctx.rect(x, y - 4, w, h + 8); ctx.clip();
    for (const [f, even, colour, thick] of [[v, 1 + U * U, MINT, 1.6], [u, U, VIOLET, 2]]) {
      const at = along(f);
      stroke(colour, thick, [], () => figure.line.forEach(({ at: s }, i) => (i ? ctx.lineTo(px(s), py(at[i] / even)) : ctx.moveTo(px(s), py(at[i] / even)))));
    }
    ctx.restore();
  }

  /** The growth of faint ripples: the measured ones as dots on the line of the theory, and where the pattern on the gel has come to stand. */
  function drawGrowth() {
    const { title, words, x, y, w, h } = L.rise, most = Math.max(...ripples.map((q) => q.growth)), top = Math.max(0.2, 1.35 * most), low = -0.75 * top;
    const px = (n) => x + n / FINE * w, py = (g) => y + (top - g) / (top - low) * h;
    heading(title, x - 32, y - 12);
    const step = [1, 2, 5, 10, 20, 50, 100, 200].map((q) => q * 0.1).concat(50, 100, 200).find((q) => top / q < 2.6) || 500;
    for (let g = -step; g < top; g += step) {
      if (g < low) continue;
      const v = Math.abs(g) < 1e-9 ? 0 : g;
      stroke(v ? GRID : LINE, 1, [], () => { ctx.moveTo(x, py(v)); ctx.lineTo(x + w, py(v)); });
      text(String(+v.toFixed(1)).replace("-", "−"), x - 6, py(v) + 4, MUTED, 11, "right");
    }
    text(words[0], x + w + 8, py(0) - 6, MUTED, 11);
    text(words[1], x + w + 8, py(0) + 14, MUTED, 11);
    for (let n = 0; n <= FINE; n += 4) text(String(n), px(n), y + h + 16, MUTED, 11, "center");
    text(i18nText("tuFine", "stripes to the mm"), x + w, y + h + 32, MUTED, 11, "right");
    ctx.save(); ctx.beginPath(); ctx.rect(x - 5, y - 4, w + 9, h + 8); ctx.clip();
    if (seen.spacing) stroke(YELLOW, 1.5, [4, 3], () => { ctx.moveTo(px(1 / seen.spacing), y); ctx.lineTo(px(1 / seen.spacing), y + h); });
    stroke(MUTED, 1.4, [], () => { for (let n = 0; n <= FINE; n += 0.1) { const q = py(book.growth(set.iodine, set.starch, n)); if (n) ctx.lineTo(px(n), q); else ctx.moveTo(px(n), q); } });
    for (const q of ripples) { ctx.fillStyle = q.growth > 0 ? INK : MUTED; ctx.beginPath(); ctx.arc(px(q.stripes), py(q.growth), 3, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  /** A piece of the coat as it lies flat, cut from the middle of the figure's side, or a face half dark and half pale for one that blinks. */
  function mark() {
    marked = true;
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = c.height = 48;
    if (seen.kind === "blink") {
      for (const [colour, a, b] of [[PALE, 48, 0], [DARK, 0, 48]]) { g.fillStyle = colour; g.beginPath(); g.moveTo(0, 0); g.lineTo(a, b); g.lineTo(48, 48); g.fill(); }
    } else {
      const { net, fine: { pos, N }, body } = figure, ink = paint(), x = body.piece[0] - net.middle, y = body.piece[1], z = net.side(x, y), half = 0.2 / live.mm;
      g.fillStyle = tint(shade(live.mean() * 5 / live.q.a)); g.fillRect(0, 0, 48, 48);
      for (let i = 0; i < N; i++) {
        const dx = (pos[3 * i] - x) / half, dy = (pos[3 * i + 1] - y) / half;
        if (Math.abs(dx) < 1.1 && Math.abs(dy) < 1.1 && Math.abs(pos[3 * i + 2] - z) < half) { g.fillStyle = tint(shade(ink[i])); g.fillRect(24 + 24 * dx - 1.6, 24 - 24 * dy - 1.6, 3.2, 3.2); }
      }
    }
    marks = marks.filter((q) => Math.abs(q.iodine - set.iodine) > 0.025 || Math.abs(q.starch - set.starch) > 3).concat({ iodine: set.iodine, starch: set.starch, kind: seen.kind, tile: c }).slice(-60);
  }
  function drawMap() {
    // Room for half a piece at the top, on the right, and at the foot, where there is no starch.
    const { title, x, y, w, h } = L.map, size = L.narrow ? 18 : 20, px = (i) => x + i / 0.8 * (w - size / 2), py = (s) => y + h - size / 2 - s / 60 * (h - size);
    heading(title, x - 32, y - 12);
    for (const s of [0, 20, 40, 60]) { stroke(s ? GRID : LINE, 1, [], () => { ctx.moveTo(x, py(s)); ctx.lineTo(x + w, py(s)); }); if (s) text(`×${s}`, x - 6, py(s) + 4, MUTED, 11, "right"); }
    for (const i of [0, 0.2, 0.4, 0.6, 0.8]) { stroke(GRID, 1, [], () => { ctx.moveTo(px(i), y); ctx.lineTo(px(i), y + h); }); text(String(i), px(i), y + h + 16, MUTED, 11, "center"); }
    text(i18nText("tuAxes", "across: iodine (mM), up: starch"), x + w, y + h + 32, MUTED, 11, "right");
    for (const q of marks) ctx.drawImage(q.tile, px(q.iodine) - size / 2, py(q.starch) - size / 2, size, size);
    stroke(YELLOW, 1.6, [], () => ctx.rect(px(set.iodine) - size / 2 - 2, py(set.starch) - size / 2 - 2, size + 4, size + 4));
  }

  function draw() {
    ctx.fillStyle = GROUND; ctx.fillRect(0, 0, CW, CH);
    drawFigure();
    drawSection();
    drawGrowth();
    drawMap();
  }

  // ── Readouts ────────────────────────────────────────────────────────────
  const NANO = 1e6 * UNIT;                             // from √h to nM
  function updateReadouts() {
    const put = (id, s) => { const n = el(id); if (n.textContent !== s) n.textContent = s; };
    const show = (v, digits) => (Number.isFinite(v) ? v.toFixed(digits) : "—");
    const best = book.fastest(set.iodine, set.starch);
    put("out-spacing", `${show(seen.spacing, 3)} / ${best.stripes && best.growth > 0 ? (1 / best.stripes).toFixed(3) : "—"}`);
    put("out-kind", i18nText(...KIND[seen.kind]));
    put("out-count", show(seen.count, 0));
    put("out-mean", `${show(seen.mean * NANO, 0)} / ${(1000 * book.mean(set.iodine)).toFixed(0)}`);
    put("out-range", `${show(seen.lo * NANO, 0)} – ${show(seen.hi * NANO, 0)}`);
    put("out-beat", show(seen.beat, 1));
  }

  // ── The loop ────────────────────────────────────────────────────────────
  let last = 0, touched = true;          // something other than time has changed the picture
  // Where there is no graphics card a frame can take a tenth of a second, and nearly all of it goes into the figure. While
  // anything moves it is drawn there on the coat's own net, and as well as it can be once it stands still.
  let heavy = false, busy = false, drag = 0, drawn = 0, spent = 0;
  for (const kind of ["input", "click", "pointerdown", "pointermove", "pointerup", "langchange"]) document.addEventListener(kind, () => { touched = true; }, true);
  function tick(ts) {
    requestAnimationFrame(tick);
    const past = last ? Math.max(0, (ts - last) / 1000) : 0, dt = Math.min(0.1, past), before = performance.now();
    last = ts;
    // The script may have to wait for a figure to be drawn, or the next frame for the script.
    if (spin.checked && dt > 0 && !hand) { face(yaw + SPIN * dt); touched = true; }
    if (busy) { drag += 0.1 * (Math.max(drawn, 1000 * dt - spent) - drag); if (drag > 24) heavy = true; }
    if (dt > 0 && !paused) {
      // A slow machine shows less of the gel's time in a second, and the same gel. One
      // that blinks is shown slowly by any machine: a picture that flashes is no good to anybody.
      const until = performance.now() + Math.max(14, 400 * dt);
      due += 60 * set.speed * dt;
      missed += 60 * set.speed * (past - dt);
      slow = Math.max(0, slow - dt);
      turned = Math.max(0, turned - FLASH * dt);
      let was = shades();
      while (live.t < due && performance.now() < until && turned < FLASH * dt) {
        forward();
        const now = shades();
        turned += now.reduce((sum, x, i) => sum + Math.abs(x - was[i]), 0) / now.length;
        was = now;
      }
      if (turned >= FLASH * dt) slow = 1.5;
      // What it has not got round to is let go, but for the start it is given.
      if (live.t < due && live.t > head) { missed += due - live.t; due = live.t; }
      busy = true;
    } else if (touched) busy = Boolean(hand) || (spin.checked && dt > 0);
    else return;                         // standing still costs nothing
    touched = false;
    draw();
    updateReadouts();
    spent = performance.now() - before;
  }

  // ── Wiring ──────────────────────────────────────────────────────────────
  function syncLabels() {
    set = read();
    el("iodine-value").textContent = set.iodine.toFixed(2);
    el("starch-value").textContent = set.starch > 1 ? `×${set.starch}` : i18nText("tuNoStarch", "no starch");
    el("size-value").textContent = String(set.size);
    el("speed-value").textContent = i18nText("tuMinutes", "{n} min").replace("{n}", String(set.speed));
    el("turn-value").textContent = `${String(set.turn).replace("-", "−")}°`;
  }
  const SPIN = 15, spin = el("rotate-toggle");         // degrees a second
  /** Turned to another side, and the dial with it. */
  function face(to) { yaw = to - 360 * Math.floor((to + 180) / 360); input.turn.value = String(Math.round(yaw)); syncLabels(); }
  /** Another mixture under the same pattern. */
  function mix() { live.mix(set.iodine, set.starch); ripples = growths(set.iodine, set.starch); turn(); }
  // The figure takes a moment to make, and what is done to the gel before then waits for it. Which figure it is to be and what
  // is mixed for it does not wait: a link moves the dials after the buttons, and the button's own mixture may not come last.
  const waiting = [], soon = (act) => (ev) => { if (live) act(ev); else waiting.push(() => act(ev)); };
  for (const [k, i] of Object.entries(input)) i.addEventListener("input", () => { syncLabels(); if (live && (k === "iodine" || k === "starch")) mix(); if (k === "turn") yaw = set.turn; });

  const shapeButtons = [...document.querySelectorAll("#shape-list .mol-btn")], fromButtons = [...document.querySelectorAll("#from-list .mol-btn")];
  const light = (list, key) => { for (const b of list) { const on = b.dataset.key === key; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); } };
  function begin(where) { from = where; light(fromButtons, from); if (live) restart(); }
  for (const b of shapeButtons) {
    b.addEventListener("click", () => {
      const key = b.dataset.key, { iodine, from: where } = MIX[key];
      if (live) choose(key); else shape = key;
      light(shapeButtons, key);
      if (iodine) { input.iodine.value = String(iodine); syncLabels(); if (live) mix(); input.iodine.dispatchEvent(new Event("change", { bubbles: true })); }
      begin(where || from);
      window.SFX?.click({ gain: 0.2 });
    });
  }
  for (const b of fromButtons) b.addEventListener("click", () => { begin(b.dataset.key); window.SFX?.click({ gain: 0.2 }); });

  const STIR = 0.17;                                   // mm
  function stirred([x, y, z], far = STIR) { live.stir(x, y, z, far); calm = 0; marked = false; look(); }
  el("again-btn").addEventListener("click", soon(() => restart()));
  // On the flank that is turned to us, or there would be nothing to see.
  el("stir-btn").addEventListener("click", soon(() => { const { net, body: { piece: [px, y] } } = figure, x = px - net.middle, z = net.side(x, y); stirred([x, y, Math.cos(yaw * Math.PI / 180) < 0 ? -z : z], 0.42); }));
  const pauseBtn = el("pause-btn");
  const setPaused = (on) => { paused = on; pauseBtn.textContent = on ? i18nText("waveResumeBtn", "Resume") : i18nText("wavePauseBtn", "Pause"); };
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  el("reset-btn").addEventListener("click", soon(() => {
    // reset-defaults.js has put back the dials and pressed the buttons that were lit at the start.
    marks = []; pitch = LEAN; yaw = set.turn;
    setPaused(false); begin(MIX[shape].from || "all"); hurry();
  }));
  document.addEventListener("langchange", () => { syncLabels(); setPaused(paused); if (live) updateReadouts(); resize(); });

  // Rubbing the coat mixes what is under the finger. Dragging anywhere else turns the figure.
  const spot = (ev) => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left - L.x0, ev.clientY - r.top - L.top]; };
  /** The place on the coat that is seen at x, y of the picture. */
  function touchedAt([x, y]) {
    const { pos, normal } = figure.net, s = grown(), [a, b, c] = view.z;
    let best = null, depth = Infinity;
    if (x < 0 || y < 0 || x > L.w || y > L.h) return null;
    for (const i of live.here) {
      if (normal[3 * i] * a + normal[3 * i + 1] * b + normal[3 * i + 2] * c < 0) continue;
      const [X, Y, w] = view.at(s * pos[3 * i], s * pos[3 * i + 1], s * pos[3 * i + 2]);
      if (Math.abs(X - x) < 7 && Math.abs(Y - y) < 7 && w < depth) { depth = w; best = i; }
    }
    return best === null ? null : [pos[3 * best], pos[3 * best + 1], pos[3 * best + 2]];
  }
  const inFigure = ([x, y]) => x >= 0 && y >= 0 && x <= L.w && y <= L.h;
  canvas.style.touchAction = "pan-y";
  let hand = null;
  canvas.addEventListener("pointerdown", (ev) => {
    if (!view || !painter) return;
    if (ev.button !== 0) return;                       // the other buttons are the browser's, for its menu
    const p = spot(ev), on = touchedAt(p);
    if (!inFigure(p)) return;
    hand = { id: ev.pointerId, from: on, at: p, turn: yaw, pitch, touch: ev.pointerType === "touch" };
    if (hand.touch) return;                            // a finger may only be scrolling: it counts when it moves across, or is lifted
    canvas.setPointerCapture(ev.pointerId);
    if (on) stirred(on); else canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!view || !painter) return;
    const p = spot(ev);
    if (hand && !hand.touch && !(ev.buttons & 1)) hand = null;    // let go where the page was not told of it, as outside the window
    if (!hand || hand.id !== ev.pointerId) { canvas.style.cursor = !inFigure(p) ? "" : touchedAt(p) ? "crosshair" : "grab"; return; }
    if (hand.from) { const on = touchedAt(p); if (on) { hand.rubbed = true; stirred(on); } return; }
    // Once round for the width of the picture, as if the near side of the plate were held.
    face(hand.turn + (p[0] - hand.at[0]) / L.w * 360);
    if (!hand.touch) pitch = Math.min(STEEPEST, Math.max(0.02, hand.pitch + (p[1] - hand.at[1]) / L.h * 2));
  });
  canvas.addEventListener("pointerup", () => {
    if (!hand) return;
    if (hand.from) { if (hand.touch && !hand.rubbed) stirred(hand.from); } else input.turn.dispatchEvent(new Event("change", { bubbles: true }));
    canvas.style.cursor = ""; hand = null;
  });
  canvas.addEventListener("pointercancel", () => { hand = null; });

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    CW = canvas.clientWidth || 640;
    L = layout();
    CH = Math.round(L.H);
    canvas.style.height = `${CH}px`;
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    glass.width = Math.round(L.w * dpr);
    glass.height = Math.round(L.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (live) draw();
  }
  window.addEventListener("resize", resize);

  function openGlass() {
    painter = Figurine.painter(glass);
    if (painter && figure) painter.load(figure.net, figure.fine);
  }
  glass.addEventListener("webglcontextlost", (ev) => ev.preventDefault());
  glass.addEventListener("webglcontextrestored", () => { openGlass(); touched = true; });

  if (window.CSVExport) {
    window.CSVExport.attach("csv-btn", () => ({
      name: "stripes.csv",
      title: "Stripes from a reaction — iodide and chlorite along the side of the figure, from tail to nose",
      columns: ["way_mm", "iodide_nM", "chlorite_nM"],
      rows: (() => { const u = along(live.u), v = along(live.v); return figure.line.map(({ at }, i) => [at * live.mm, u[i] * NANO, v[i] * 1e6 * live.q.chlorite]); })(),
      meta: {
        shape, minutes: live.t / 60, iodine_mM: set.iodine, starch_slows_iodide_times: set.starch, chlorine_dioxide_mM: CLO2, malonic_acid_mM: MA,
        size_percent: 100 * grown(), coat_mm2: live.size, pattern: seen.kind, spacing_mm: seen.spacing, spacing_in_theory_mm: 1 / book.fastest(set.iodine, set.starch).stripes, stripes_or_spots: seen.count,
        mean_iodide_nM: seen.mean * NANO, mean_in_theory_nM: 1000 * book.mean(set.iodine), beat_s: seen.beat,
        growth_per_min: ripples.map((q) => `${q.stripes.toFixed(2)}/mm ${q.growth.toFixed(3)}`).join("; "),
        made: marks.map((q) => `${q.iodine} mM x${q.starch} ${q.kind}`).join("; ") || "none yet",
      },
    }));
  }

  const SOON = 450;                                    // s that a gel is let run on as fast as it will go, so that what is first seen is a pattern on its way
  function hurry() { if (window.ReducedMotion && window.ReducedMotion.active) advance(SOON); else due = head = SOON; }
  const parsed = new Promise((go) => document.addEventListener("DOMContentLoaded", go));
  /** The words come first, in the reader's own language, and then the figure, which takes a slow telephone a second or two. */
  async function open() {
    syncLabels();
    resize();
    await parsed;                                      // by now url-state.js has turned the dials to what the address says
    await Promise.race([window.i18n && window.i18n.ready(), new Promise((go) => setTimeout(go, 500))]);
    await new Promise((go) => requestAnimationFrame(() => setTimeout(go)));
    pitch = LEAN;
    yaw = set.turn;
    openGlass();
    choose(shape);
    ripples = growths(set.iodine, set.starch);
    restart();
    hurry();
    resize();
    if (document.fonts) document.fonts.ready.then(resize);    // a line broken to fit another face
    for (const act of waiting.splice(0)) act();
    requestAnimationFrame(tick);
    window.__turing = hook;
  }

  /** What tests/experiments/turing.test.mjs measures the gel through. */
  const hook = {
    constants: { RATE, CLO2, MA, UNIT, STEP, MIX, TWICE, FLASH },
    skin, mixture, book, pairs, spacing, patches, count, growths, advance, restart, make, along,
    get live() { return live; }, get figure() { return figure; },
    state: () => ({ t: live.t, dials: { ...set }, shape, from, mm: live.mm, grown: grown(), long: figure.net.size[0] * live.mm, paused, slow, missed, settled: settled(), calm, ...seen, marks: marks.map(({ iodine, starch, kind }) => ({ iodine, starch, kind })), ripples: ripples.map((q) => ({ ...q })), pitch }),
    shades, pace: () => ({ heavy, drag, drawn, spent }), view: () => ({ ...L, eye: view, solid: Boolean(painter) }),
    text: () => Object.fromEntries(["spacing", "kind", "count", "mean", "range", "beat"].map((k) => [k, el(`out-${k}`).textContent.trim()])),
  };
  open();
})();
