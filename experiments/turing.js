/*
 * Stripes and spots out of an even mixture
 * ----------------------------------------
 * A thin sheet of cold gel, 3.6 by 1.95 mm, in 240 by 130 squares, or an animal cut
 * out of one. A square is two numbers, how much iodide there is in it and how much
 * chlorite. They react, and each passes to the squares beside.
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
 * are, when they are stripes and when spots, that more of them come between when the
 * sheet grows, or that without the starch the whole sheet changes colour to and fro.
 * Those are read off the sheet, and tests/experiments/turing.test.mjs holds them to
 * the closed forms. The ones that are drawn beside the measurement are in `book`.
 *
 * Fourth order in space, since from one stripe to the next is only nine squares.
 * Iodide steps forward as it stands. Chlorite, which has no starch to slow it and
 * would need far shorter steps for that, is solved for instead, along the rows and
 * then down the columns.
 */
(() => {
  "use strict";
  const el = (id) => document.getElementById(id);
  const i18nText = (key, fallback) => (window.i18n && window.i18n.t(key)) || fallback;

  // ── The reaction ────────────────────────────────────────────────────────
  // Millimoles per litre, seconds and millimetres.
  const RATE = { k1a: 9e-4, k1b: 0.05, k2: 1, k3: 1.5e-4, h: 1e-8, D: 7e-4 };
  const CLO2 = 2, MA = 3.2;                            // held where they are by the liquid the gel lies in
  const UNIT = Math.sqrt(RATE.h);                      // mM: iodide and chlorite are counted in these
  const COLS = 240, ROWS = 130, FULL = 3.6;            // squares, squares, and the width in mm when it is fully grown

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

  function sheet(cols = COLS, rows = ROWS, width = FULL) {
    const N = cols * (rows + 2), zeros = () => new Float64Array(N);   // a row above and one below, where there is never any gel
    const u = zeros(), v = zeros(), ink = new Uint8Array(N), deep = zeros();
    const right = zeros(), down = zeros();             // 1 where a square is joined to the next one along, and to the one below
    const fx = zeros(), fy = zeros(), lap = zeros(), d = zeros();
    const cr = zeros(), mr = zeros(), cd = zeros(), md = zeros();
    let q = mixture(0.4, 50), dx = width / cols, t = 0, dt = 0, D = 0, r = 0, stiff = 1, count = 0, dose = 0;
    let runs = [];                                     // the squares there are, as the first of each stretch along a row and the one after its last

    /** The gel is where f says, in shares of the width and of the height. */
    function cut(f = () => true) {
      ink.fill(0); count = 0; runs = [];
      for (let y = 0, k = cols; y < rows; y++) for (let x = 0; x < cols; x++, k++) if (f((x + 0.5) / cols, (y + 0.5) / rows)) { ink[k] = 1; count++; }
      for (let k = cols; k < N - cols; k++) {
        const last = k % cols === cols - 1;
        right[k] = ink[k] && !last && ink[k + 1] ? 1 : 0;
        down[k] = ink[k] && ink[k + cols] ? 1 : 0;
        if (ink[k] && (k % cols === 0 || !ink[k - 1])) runs.push(k);
        if (ink[k] && !right[k]) runs.push(k + 1);
      }
      // How deep in the gel a square lies, in squares: once down the sheet and once back up it.
      const far = (k, x) => (x < 0 || x >= cols || !ink[k] ? 0 : deep[k]);
      for (let k = cols; k < N - cols; k++) { const x = k % cols; deep[k] = ink[k] ? 1 + Math.min(far(k - 1, x - 1), far(k - cols, x), 0.4 + far(k - cols - 1, x - 1), 0.4 + far(k - cols + 1, x + 1)) : 0; }
      for (let k = N - cols - 1; k >= cols; k--) { const x = k % cols; if (ink[k]) deep[k] = Math.min(deep[k], 1 + Math.min(far(k + 1, x + 1), far(k + cols, x), 0.4 + far(k + cols + 1, x + 1), 0.4 + far(k + cols - 1, x - 1))); }
      dt = 0;
    }

    /**
     * What only depends on the step is worked out once for many of them. A step has
     * to keep up with the quickest thing iodide does, which is to be used up where
     * chlorite is plentiful, and with how fast neighbours even themselves out: slower
     * than that and the squares come out light and dark by turns.
     */
    function pace() {
      const w = q.reach / (dx * dx);
      const share = 2 ** (Math.floor(2 * Math.log2(Math.min(0.04, 0.8 / stiff, 1 / (32 / 3 * w)))) / 2);
      const want = share * q.starch / q.k2;
      if (want === dt) return;
      dt = want;
      D = q.k2 * dt;
      const u0 = q.a / 5, g = Math.sqrt(1 + D * q.b * u0 / (1 + u0 * u0));
      r = D * w / g;
      for (let n = 0; n < runs.length; n += 2) {
        for (let k = runs[n]; k < runs[n + 1]; k++) {
          const l = right[k - 1] * r, a = down[k - cols] * r;
          mr[k] = 1 / (g + l + right[k] * r - l * cr[k - 1]); cr[k] = right[k] * r * mr[k];
          md[k] = 1 / (g + a + down[k] * r - a * cd[k - cols]); cd[k] = down[k] * r * md[k];
        }
      }
    }

    /**
     * What spreading brings each square, from what flows between two neighbours less a
     * twelfth of how that flow bends. As every flow leaves one square and enters the
     * next, nothing is gained or lost, and none crosses an edge.
     */
    function spread(w) {
      const c = 1 / 12, many = runs.length;
      for (let n = 0; n < many; n += 2) {
        let l = 0;
        for (let k = runs[n], e = runs[n + 1]; k < e; k++) {
          const f = right[k] * (w[k + 1] - w[k]);
          fx[k] = f - l; l = f;
          fy[k] = down[k] * (w[k + cols] - w[k]) - down[k - cols] * (w[k] - w[k - cols]);
        }
      }
      for (let n = 0; n < many; n += 2) {
        let l = 0;
        for (let k = runs[n], e = runs[n + 1]; k < e; k++) {
          const f = right[k] * (fx[k + 1] - fx[k]);
          lap[k] = fx[k] + fy[k] - c * (f - l + down[k] * (fy[k + cols] - fy[k]) - down[k - cols] * (fy[k] - fy[k - cols]));
          l = f;
        }
      }
    }

    function step() {
      pace();
      const { a, b, starch, k2 } = q, w = q.reach / (dx * dx), p = k2 * dt / starch, many = runs.length;
      let sum = 0;
      spread(u);
      for (let n = 0; n < many; n += 2) {
        for (let k = runs[n], e = runs[n + 1]; k < e; k++) { const x = u[k]; sum += x; u[k] = x + p * (w * lap[k] + a - x - 4 * x * v[k] / (1 + x * x)); }
      }
      dose += sum / count * dt;
      // The change in chlorite is what solves (g − r∇²) along the rows and then down the columns.
      spread(v);
      let top = 0;
      for (let n = 0; n < many; n += 2) {
        let z = 0;
        for (let k = runs[n], e = runs[n + 1]; k < e; k++) {
          const x = u[k], j = v[k] / (1 + x * x);
          z = (D * (w * lap[k] + b * x * (1 - j)) + right[k - 1] * r * z) * mr[k];
          d[k] = z;
          if (j > top) top = j;
        }
        z = 0;
        for (let k = runs[n + 1] - 1, e = runs[n]; k >= e; k--) { z = d[k] + cr[k] * z; d[k] = z; }
      }
      for (let n = 0; n < many; n += 2) for (let k = runs[n], e = runs[n + 1]; k < e; k++) d[k] = (d[k] + down[k - cols] * r * d[k - cols]) * md[k];
      for (let n = many - 2; n >= 0; n -= 2) for (let k = runs[n + 1] - 1, e = runs[n]; k >= e; k--) { d[k] += cd[k] * d[k + cols]; v[k] += d[k]; }
      stiff = 1 + 4 * top;
      t += dt;
    }

    /** f of every square there is, and where its middle lies, in shares of the width and of the height. */
    function each(f) { for (let n = 0; n < runs.length; n += 2) for (let k = runs[n]; k < runs[n + 1]; k++) f(k, (k % cols + 0.5) / cols, (Math.floor(k / cols) - 0.5) / rows); }

    /** The same everywhere, but for what f adds to a square: a share of its iodide and one of its chlorite. */
    function even(f = () => [0, 0]) {
      const u0 = q.a / 5, v0 = 1 + u0 * u0;
      u.fill(u0); v.fill(v0);
      each((k, x, y) => { const [p, z] = f(x, y); u[k] *= 1 + p; v[k] *= 1 + z; });
      t = 0; stiff = 5;
    }
    /** Stir the gel within r mm of here, and less and less towards the rim. */
    function stir(x, y, far) {
      const near = [];
      let U = 0, V = 0, W = 0;
      each((k, X, Y) => {
        const s = 1 - Math.hypot(X * cols * dx - x, Y * rows * dx - y) / far;
        if (s > 0) { const f = Math.min(1, 3 * s); near.push([k, f]); U += f * u[k]; V += f * v[k]; W += f; }
      });
      for (const [k, f] of near) { u[k] += f * (U / W - u[k]); v[k] += f * (V / W - v[k]); }
    }
    function mean() { let sum = 0; for (let n = 0; n < runs.length; n += 2) for (let k = runs[n]; k < runs[n + 1]; k++) sum += u[k]; return sum / count; }

    cut();
    even();
    return {
      cols, rows, u, v, ink, deep, cut, each, step, even, stir, mean,
      mix(iodine, starch) { q = mixture(iodine, starch); dt = 0; },
      stretch(mm) { dx = mm / cols; dt = 0; },
      run(s) { for (const end = t + s - 1e-9; t < end;) step(); },
      get q() { return q; }, get t() { return t; }, get dt() { return dt; }, get dx() { return dx; }, get width() { return dx * cols; }, get count() { return count; }, get dose() { return dose; }, get runs() { return runs; },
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

  // ── What is read off a sheet ────────────────────────────────────────────
  const FINEST = 0.09;                                 // mm: anything closer together than this is no stripe of its own
  const waves = new Map();
  /** cos(π m (i + ½)/n) for the first so many waves m. */
  function cosines(n, many) {
    let c = waves.get(n);
    if (!c || c.length < n * many) {
      c = new Float64Array(n * many);
      for (let m = 0; m < many; m++) for (let i = 0; i < n; i++) c[m * n + i] = Math.cos(Math.PI * m * (i + 0.5) / n);
      waves.set(n, c);
    }
    return c;
  }
  /**
   * How far apart the stripes are, in mm. The sheet is taken apart into the plain
   * waves that fit on it, each running some way along it and some way down, and the
   * stripes to the mm are averaged over them by how strong they are. The rim is faded
   * out first. There a pattern fits itself to the edge and stands closer, by up to a
   * tenth for the whole of a small animal; a piece cut out of a larger sheet does not.
   */
  function spacing({ cols, rows, u, deep, dx, runs }, fade = 0.07) {
    const M = Math.min(cols, Math.ceil(2 * cols * dx / FINEST)), K = Math.min(rows, Math.ceil(2 * rows * dx / FINEST));
    const along = cosines(cols, M), across = cosines(rows, K), part = new Float64Array(M * rows), w = new Float64Array(u.length);
    let sum = 0, all = 0;
    for (let k = 0; k < w.length; k++) { w[k] = Math.min(1, Math.max(0, deep[k] - 0.5) * dx / fade); sum += w[k] * u[k]; all += w[k]; }
    for (let k = 0; k < w.length; k++) w[k] *= u[k] - sum / all;
    for (let n = 0; n < runs.length; n += 2) {
      const j = Math.floor(runs[n] / cols) - 1, from = runs[n], many = runs[n + 1] - from, x = from % cols;
      for (let m = 0; m < M; m++) {
        let z = 0;
        for (let i = 0, c = m * cols + x; i < many; i++) z += w[from + i] * along[c + i];
        part[m * rows + j] += z;
      }
    }
    let power = 0, stripes = 0;
    for (let m = 0; m < M; m++) {
      for (let n = 0; n < K; n++) {
        const fine = Math.hypot(m / cols, n / rows) / (2 * dx);
        if (!(m || n) || fine > 1 / FINEST) continue;
        let z = 0;
        for (let j = 0; j < rows; j++) z += part[m * rows + j] * across[n * rows + j];
        z *= z * (m ? 2 : 1) * (n ? 2 : 1);
        power += z; stripes += z * fine;
      }
    }
    return power / stripes;
  }
  /**
   * Spots or stripes: the dark patches less the holes in them, for every square mm.
   * They are counted by their corners, as Euler did, which takes no more than four
   * squares at a time and so does not care where the gel ends: a spot cut in half by
   * the edge is half a spot. A stripe has as many corners one way as the other.
   */
  function patches({ cols, rows, u, ink, dx }, level) {
    let corners = 0, count = 0;
    for (let k = cols; k < cols * rows; k++) {
      if (!ink[k] || !ink[k + cols] || k % cols === cols - 1 || !ink[k + 1] || !ink[k + cols + 1]) continue;
      const a = u[k] > level, b = u[k + 1] > level, c = u[k + cols] > level, e = u[k + cols + 1] > level, n = a + b + c + e;
      corners += n === 1 ? 1 : n === 3 ? -1 : n === 2 && a === e ? -2 : 0;
      count++;
    }
    return corners / 4 / (count * dx * dx);
  }
  /** How many separate stripes or spots there are: of the dark ones, or of the light ones. Specks of a few squares are not counted. */
  function count({ cols, rows, u, ink }, level, dark = true) {
    const seen = new Uint8Array(ink.length), here = (k) => ink[k] && !seen[k] && (u[k] > level) === dark;
    let n = 0;
    for (let k = cols; k < cols * (rows + 1); k++) {
      if (!here(k)) continue;
      const all = [k];
      seen[k] = 1;
      for (const j of all) {                           // which grows as it is gone through
        for (const m of [j % cols ? j - 1 : j, (j + 1) % cols ? j + 1 : j, j - cols, j + cols]) if (here(m)) { seen[m] = 1; all.push(m); }
      }
      if (all.length > 6) n++;
    }
    return n;
  }
  /**
   * How fast faint ripples grow, for each of these numbers of stripes to the mm.
   * They are laid over one another on a narrow strip of the same gel, all so faint
   * that none of them feels the rest. From one look at the strip to the next, the
   * iodide and the chlorite of a ripple change by one fixed 2 × 2 matrix, which
   * three looks are enough to tell, and its larger root is the growth: each minute,
   * and below nothing where the ripple fades.
   */
  function growths(iodine, starch, many = 17) {
    const S = sheet(COLS, 2), faint = 1e-6, looks = [];
    S.mix(iodine, starch);
    const u0 = S.q.a / 5, v0 = 1 + u0 * u0, ripples = Array.from({ length: many }, (_, i) => 6 * i), c = cosines(COLS, 6 * many);
    S.even((x) => {
      const wave = (sign) => ripples.reduce((sum, m, i) => sum + faint * sign(i) * Math.cos(Math.PI * m * x), 0);
      return [wave((i) => (i % 2 ? 1 : -1)), wave((i) => (i % 3 ? 1 : -1))];
    });
    for (let n = 0; n <= 20; n++) {
      if (n % 10 === 0) {
        looks.push({ t: S.t, is: ripples.map((m) => {
          let p = 0, z = 0;
          for (let i = 0; i < COLS; i++) { const f = c[m * COLS + i]; p += (S.u[COLS + i] - u0) * f; z += (S.v[COLS + i] - v0) * f; }
          return [p, z];
        }) });
      }
      S.step();
    }
    return ripples.map((m, i) => {
      const [x, y, z] = looks.map((l) => l.is[i]), det = x[0] * y[1] - x[1] * y[0], cross = y[0] * z[1] - y[1] * z[0];
      const trace = (x[0] * z[1] - x[1] * z[0]) / det, half = trace / 2, root = half * half - cross / det;
      const times = root > 0 ? Math.abs(half) + Math.sqrt(root) : Math.sqrt(cross / det);
      return { stripes: m / (2 * FULL), growth: Math.log(times) / (looks[1].t - looks[0].t) * 60 };
    });
  }

  // ── The page's sheet, and what happens to it ────────────────────────────
  // Outlines from PhyloPic, given to the public domain (CC0 1.0): Equus quagga by
  // Andy Wilson, Panthera pardus by Margot Michaud, Cervus nippon by Birgit Lang.
  // Each ring is a corner and then the way to the next one, in tenths of a square.
  const OUTLINE = {
    zebra: "491,1227 75,3 2,13 40,6 47,-1 18,-5 -27,-53 -38,-42 -33,-150 18,-59 6,-51 27,-57 33,-45 40,-42 39,-36 31,-18 33,28 48,28 49,20 59,15 116,8 84,-5 96,-17 38,0 21,6 12,65 12,128 15,78 1,34 -23,74 16,41 -9,25 0,14 9,10 19,1 1,24 14,9 38,4 37,-6 1,-11 -11,-40 -33,-63 1,-104 9,-28 3,-111 53,-157 10,-17 32,-29 15,-22 44,-116 76,-126 32,-43 9,-6 162,75 26,33 55,11 40,-26 17,-31 -1,-42 -7,-25 -71,-122 -82,-114 14,-6 4,-12 -2,-21 -8,-4 -8,-23 -44,-28 -3,-7 -50,-23 -42,1 -17,8 -19,-17 -20,-8 -6,10 0,25 2,20 -13,-9 -18,16 -16,2 -28,18 -35,29 -17,1 -37,27 -23,5 -37,30 -10,0 -28,15 -8,8 -2,13 -28,32 3,17 -32,4 -121,35 -33,5 -118,2 -186,-48 -113,-17 -95,12 -47,16 -51,24 -27,30 -25,37 -32,86 -41,72 0,4 5,2 8,-7 -15,28 4,8 -10,39 3,9 -10,58 1,9 9,-2 -4,50 5,10 -1,42 7,0 4,-48 9,55 8,1 7,25 9,0 11,50 -10,276 4,7 23,12 9,14 -6,33;477,541 40,189 0,63 -7,37 -14,-34 1,-11 -15,-55 1,-15 -2,-8 6,5 4,-4 -16,-51",
    leopard: "107,450 -6,100 12,46 34,46 38,43 36,25 50,20 59,9 50,1 75,-16 53,-20 58,-35 37,-34 26,-34 62,-111 10,75 47,164 -17,100 -24,64 -34,52 -1,16 28,94 82,140 122,4 17,-37 28,18 70,-1 50,-6 20,-18 -1,-22 -19,-25 -18,-6 -61,4 -55,-55 -7,-24 13,-58 95,-280 20,-25 25,-8 18,-1 15,5 40,28 12,2 2,5 51,26 114,33 31,4 22,-4 8,5 89,-11 89,10 12,13 5,13 1,57 24,170 -1,59 14,24 18,57 26,30 112,-9 23,-23 6,-22 -13,-15 -33,-10 -42,4 -10,-32 0,-41 25,-133 65,52 4,47 -9,37 4,60 21,42 20,19 16,7 26,-1 19,-9 7,-43 -7,-42 8,-50 2,-94 -78,-177 -4,-18 3,-10 76,-100 59,-100 66,-63 39,-47 19,-4 27,6 67,50 20,3 11,-2 39,-32 36,-35 4,-20 -42,-129 -42,-57 -37,-39 2,-35 -4,-6 -35,10 -23,-19 -24,11 -87,13 -147,66 -149,40 -89,50 -119,4 -145,-11 -135,-16 -218,-37 -100,2 -110,21 -61,27 -76,53 -17,22 -93,183 -35,56 -56,42 -32,17 -21,5 -91,-2 -58,-19 -36,-28 -22,-51 -3,-26 5,-26 9,-28 15,-24 30,-22 68,-16 12,-11 10,-37 -19,-24 -29,-13 -73,4 -44,26 -16,16 -36,44;790,1021 74,97 -1,5 -34,-7",
    deer: "1461,20 -4,2 -2,13 -4,80 -5,-8 -4,5 -1,25 15,69 27,62 8,61 15,36 -13,-6 -22,-29 -6,-62 -6,-7 -8,3 -11,-23 -16,-85 2,-46 -10,-53 -7,-1 -3,4 5,60 -5,26 11,96 42,113 30,34 37,32 9,17 -33,1 -27,18 -37,54 -42,51 -19,16 -24,7 -55,-3 -67,-17 -133,-10 -82,-21 -77,-10 -71,0 -40,13 -55,28 -33,30 -23,31 -31,74 2,23 7,14 24,24 1,-33 8,1 42,61 21,48 1,52 -22,28 -4,13 16,59 7,62 14,55 5,107 6,11 4,-2 8,32 21,7 2,-16 22,8 7,-5 -35,-62 -8,-23 7,-8 29,21 32,-6 13,-7 -35,-17 -26,-26 -24,-120 1,-33 22,-45 51,-67 17,-16 44,23 38,8 144,7 36,192 0,172 8,-9 11,33 10,8 28,6 20,-10 -26,-32 -16,-40 -5,-135 9,-35 2,-65 17,55 17,103 5,70 9,-7 21,34 33,0 18,-10 -1,-8 -43,-36 -12,-38 -11,-85 4,-118 9,-33 33,-8 38,-48 38,-36 36,-17 64,-42 46,-52 10,-58 77,-12 28,13 29,-3 17,-11 6,-18 -5,-16 -20,-17 -80,-91 -33,-45 17,-20 10,-21 3,-23 -5,-11 0,-18 -7,0 -16,45 -17,11 -18,-12 -30,-57 -3,-22 5,-99 -7,-4 -5,25 -11,7 -8,-6 -11,-30 -5,-164",
  };
  // What each preset puts on the dial, where the pattern starts, and how far down the sheet the line lies that is read along.
  const SHAPE = {
    zebra: { iodine: 0.35, from: "end", line: 0.36, piece: [0.42, 0.38] },
    leopard: { iodine: 0.08, from: "all", line: 0.36, piece: [0.5, 0.36] },
    deer: { iodine: 0.55, from: "all", line: 0.55, piece: [0.42, 0.55] },
    plate: { line: 0.5, piece: [0.5, 0.5] },
  };
  const UNEVEN = 0.08;                                 // no mixture is quite even: a share of what is there, either way
  const TWICE = 900;                                   // s for the gel to grow to twice its size, when the dial says so
  const FLASH = 0.9;                                   // of the way from pale to dark, in a second, is as fast as the picture may change
  const PLACES = 48;                                   // where it is watched for blinking

  const input = Object.fromEntries(["iodine", "starch", "size", "speed"].map((k) => [k, el(k)]));
  const read = () => Object.fromEntries(Object.entries(input).map(([k, i]) => [k, +i.value]));
  const live = sheet();
  let set = read(), shape = "zebra", from = "end";
  let width, reach, chance, felt, seen, was, looked, checked, calm, since, marked, ripples;
  let marks = [], paused = false, slow = 0;
  let due = 0, head = 0, turned = 0;                   // how old the gel ought to be by now, how much of that it is given to start with, and how far its colours have just turned

  const canvas = el("stage"), ctx = canvas.getContext("2d");
  const tile = document.createElement("canvas");
  tile.width = COLS; tile.height = ROWS;
  const tctx = tile.getContext("2d"), image = tctx.createImageData(COLS, ROWS), pixels = new Uint32Array(image.data.buffer);

  /** An outline as rings of points, in tenths of a square: its corners rounded off between the middles of its sides. */
  const outline = (who) => (OUTLINE[who] || `0,0 ${10 * COLS},0 0,${10 * ROWS} ${-10 * COLS},0`).split(";").map((ring) => {
    let x = 0, y = 0;
    const p = ring.split(" ").map((d) => { const [a, b] = d.split(",").map(Number); return [x += a, y += b]; });
    if (!OUTLINE[who]) return p;
    return p.flatMap((c, i) => {
      const from = p[(i || p.length) - 1], to = p[(i + 1) % p.length];
      return [0, 0.25, 0.5, 0.75].map((t) => [0, 1].map((q) => (1 - t) ** 2 * (from[q] + c[q]) / 2 + 2 * t * (1 - t) * c[q] + t * t * (c[q] + to[q]) / 2));
    });
  });
  let path, rim;                                       // the outline to draw, and the squares just outside it with their neighbours in the gel
  function cast(who) {
    shape = who;
    const rings = outline(who), inside = new Uint8Array(COLS * ROWS);
    path = new Path2D();
    for (const r of rings) { r.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); }
    // Along each row, the gel begins and ends by turns where the outline is crossed.
    for (let y = 0; y < ROWS; y++) {
      const at = [], Y = 10 * y + 5;
      for (const r of rings) {
        r.forEach(([x1, y1], i) => { const [x2, y2] = r[(i + 1) % r.length]; if ((y1 > Y) !== (y2 > Y)) at.push(Math.round((x1 + (Y - y1) * (x2 - x1) / (y2 - y1)) / 10)); });
      }
      at.sort((a, b) => a - b);
      for (let i = 0; i < at.length; i += 2) inside.fill(1, y * COLS + at[i], y * COLS + at[i + 1]);
    }
    live.cut((x, y) => inside[Math.floor(y * ROWS) * COLS + Math.floor(x * COLS)]);
    rim = [];
    for (let k = COLS + 1; k < COLS * (ROWS + 1) - 1; k++) {
      if (live.ink[k]) continue;
      const beside = [k - 1, k + 1, k - COLS, k + COLS, k - COLS - 1, k - COLS + 1, k + COLS - 1, k + COLS + 1].filter((j) => live.ink[j]);
      if (beside.length) rim.push([k, beside]);
    }
  }

  /** A row of numbers between 0 and 1 that is the same again for the same seed. */
  const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let z = Math.imul(seed ^ (seed >>> 15), 1 | seed); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };

  /** A fresh gel, as big as the dial says and mixed as well as one can, or quite evenly but for a drop of iodide at one end. */
  function restart(seed = Math.random() * 2 ** 32) {
    chance = dice(seed | 0);
    width = FULL * set.size / 100;
    live.stretch(width);
    live.mix(set.iodine, set.starch);
    let end = 1, nose = 0;
    live.each((_, x) => { end = Math.min(end, x); nose = Math.max(nose, x); });
    reach = nose - end;
    due = head = 0;
    const swing = (share) => share * (2 * chance() - 1);
    live.even(from === "all" ? () => [swing(UNEVEN), swing(UNEVEN)] : (x) => [(x - end) * width < 0.07 ? 0.4 + swing(0.2) : swing(1e-9), 0]);
    attend();
  }
  /** Forget what was read off another gel. */
  function attend() {
    felt = { at: [], low: [], last: [], gap: [], dose: [], mean: [] };
    let n = 0;
    live.each((k) => { if (Math.floor(n * PLACES / live.count) === felt.at.length) felt.at.push(k); n++; });
    was = Float64Array.from(live.u);
    calm = 0; checked = looked = live.t;
    turn();
    look();
  }
  /** The mixture is another one, and what it was seen to do no longer says anything. */
  function turn() { since = live.t; marked = false; calm = 0; felt.last = felt.at.map(() => NaN); felt.gap = felt.at.map(() => NaN); }

  /** The gel follows its dial a little at a time, and carries the pattern with it as it stretches. */
  function grow() {
    const goal = FULL * set.size / 100;
    if (width === goal) return;
    const most = live.dt * Math.LN2 / TWICE, gap = Math.log(goal / width);
    width = Math.abs(gap) <= most ? goal : width * Math.exp(Math.sign(gap) * most);
    if (width === goal || Math.abs(width / live.width - 1) > 0.0025) live.stretch(width);
    calm = 0; marked = false;
  }

  const shades = () => felt.at.map((k) => shade(live.u[k] / (live.q.a / 5)));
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
  /** The time from one blink to the next, and the iodide there was on average meanwhile, once most of the gel has blinked twice and still does. */
  function beat() {
    const still = felt.at.map((_, i) => i).filter((i) => felt.gap[i] > 0 && live.t - felt.last[i] < 1.7 * felt.gap[i]);
    if (still.length <= 0.6 * felt.at.length) return null;
    const middle = (list) => still.map((i) => list[i]).sort((a, b) => a - b)[still.length >> 1];
    return { s: middle(felt.gap), mean: middle(felt.mean) };
  }

  const line = () => { const from = (1 + Math.floor(SHAPE[shape].line * ROWS)) * COLS; return Array.from({ length: COLS }, (_, i) => from + i); };
  function look() {
    looked = live.t;
    const mean = live.mean();
    let lo = Infinity, hi = -Infinity, off = 0;
    live.each((k) => { const x = live.u[k]; if (x < lo) lo = x; if (x > hi) hi = x; off += (x - mean) ** 2; });
    const before = seen || {}, contrast = Math.sqrt(off / live.count) / mean, blink = beat(), level = (lo + hi) / 2;
    seen = { mean: blink ? blink.mean : mean, lo, hi, contrast, beat: blink ? blink.s : NaN, spacing: NaN, patches: NaN, count: NaN, kind: "even" };
    // Places that have just gone from pale to dark are on their way to blinking, or back from it.
    const swung = felt.last.filter((s) => live.t - s < 180).length / felt.at.length;
    if (blink) seen.kind = "blink";
    else if (swung > 0.3) seen.kind = "turning";
    else if (contrast > 0.1) {
      seen.spacing = spacing(live);
      const c = seen.patches = patches(live, level) * seen.spacing ** 2;
      // One full set of spots makes about nine tenths, and stripes nothing. A pattern on the line keeps the name it had.
      const slack = (kind) => (before.kind === kind ? 0.04 : 0);
      seen.kind = c > 0.52 - slack("dark") ? "dark" : c < -0.65 + slack("light") ? "light" : Math.abs(c) < 0.3 + slack("stripes") ? "stripes" : "mixed";
      seen.count = count(live, level, seen.kind !== "light");
    }
    // A piece of the pattern goes on the map once it is what this mixture makes of it.
    const done = seen.kind === "blink" ? live.t - since > 4 * blink.s : seen.kind === "even" ? contrast < 0.003 && live.t - since > 600 : calm > 1;
    if (done && !marked) mark();
  }
  /** How much has changed in a minute, against how much there is. */
  function check() {
    checked = live.t;
    const mean = live.mean();
    let moved = 0, off = 0;
    live.each((k) => { moved += (live.u[k] - was[k]) ** 2; off += (live.u[k] - mean) ** 2; });
    was.set(live.u);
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
  const KIND = { even: ["tuEven", "none, even"], stripes: ["tuStripes", "stripes"], dark: ["tuDark", "dark spots"], light: ["tuLight", "light spots"], mixed: ["tuMixed", "spots and stripes"], turning: ["tuTurning", "changing"], blink: ["tuBlink", "blinking all over"] };
  const FINE = 12;                                     // stripes to the mm, the end of the axis
  let CW = 640, CH = 700, L = null;

  // Starch goes from straw to a blue that is nearly black, the more iodide there is.
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const PALE = "#f4ead2", HALF = "#8f7fa6", DARK = "#241f3d";
  const ramp = Uint32Array.from({ length: 256 }, (_, i) => {
    const f = i / 255, [a, b, g] = f < 0.5 ? [PALE, HALF, 2 * f] : [HALF, DARK, 2 * f - 1];
    const [R, G, B] = rgb(a).map((c, q) => Math.round(c + (rgb(b)[q] - c) * g));
    return (255 << 24) | (B << 16) | (G << 8) | R;
  });
  /** How dark, from 0 to 1, for iodide as a share of its average. */
  const shade = (x) => (x <= 0.35 ? 0 : x >= 1.75 ? 1 : (x - 0.35) / 1.4);

  function layout() {
    const narrow = CW < 560, x0 = narrow ? 10 : 16, w = CW - 2 * x0, scale = w / FULL, h = w * ROWS / COLS, top = x0;
    ctx.font = `600 12px ${FACE}`;
    const wrap = (s, wide) => (window.i18n ? window.i18n.wrap(ctx, s, wide) : [s]);
    const cross = wrap(i18nText("tuSection", "Along the middle line"), w);
    const across = { title: cross, x: x0 + 12, y: top + h + 34 + 16 * cross.length, w: w - 12, h: narrow ? 54 : 58 };
    const half = narrow ? w : (w - 34) / 2, under = across.y + across.h + 30;
    const grown = wrap(i18nText("tuGrowth", "How fast a faint pattern grows"), half), made = wrap(i18nText("tuMap", "Patterns made so far"), half);
    const lines = narrow ? grown.length : Math.max(grown.length, made.length), tall = narrow ? 104 : 124;
    // To the right of the growth there are two words, one over the line of nothing and one under it.
    ctx.font = `11px ${FACE}`;
    const words = [i18nText("tuGrows", "deepens"), i18nText("tuFades", "fades")], beside = 8 + Math.max(...words.map((s) => ctx.measureText(s).width));
    const rise = { title: grown, words, x: x0 + 32, y: under + 16 * lines, w: half - 32 - beside, h: tall };
    const map = { title: made, x: (narrow ? x0 : x0 + half + 34) + 32, y: narrow ? rise.y + tall + 58 + 16 * made.length : rise.y, w: half - 32, h: tall };
    return { narrow, x0, w, h, top, scale, across, rise, map, H: map.y + tall + 42 };
  }
  // The gel stands on the foot of the picture, in the middle of it, whatever its size.
  const X = (share) => L.x0 + L.w / 2 + (share - 0.5) * live.width * L.scale;
  const Y = (share) => L.top + L.h - (1 - share) * live.width * ROWS / COLS * L.scale;
  function text(s, x, y, colour = INK, size = 12, align = "left", weight = 400) {
    ctx.font = `${weight} ${size}px ${FACE}`; ctx.fillStyle = colour; ctx.textAlign = align;
    ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  function stroke(colour, thick, dash, path) {
    ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = thick; ctx.setLineDash(dash); ctx.lineJoin = "round"; ctx.beginPath(); path(); ctx.stroke(); ctx.restore();
  }
  const heading = (lines, x, y) => lines.forEach((s, i) => text(s, x, y - 16 * (lines.length - 1 - i), INK, 12, "left", 600));

  /** The colours of the gel, one to a square. A square beyond the edge takes those of its neighbours, so that the edge is the outline's and not the squares'. */
  function paint() {
    const { u } = live, even = live.q.a / 5;
    pixels.fill(0);
    live.each((k) => { pixels[k - COLS] = ramp[Math.round(255 * shade(u[k] / even))]; });
    for (const [k, beside] of rim) {
      let sum = 0;
      for (const j of beside) sum += u[j];
      pixels[k - COLS] = ramp[Math.round(255 * shade(sum / beside.length / even))];
    }
    tctx.putImageData(image, 0, 0);
  }
  function drawSheet() {
    paint();
    const left = X(0), up = Y(0), wide = live.width * L.scale, high = wide * ROWS / COLS, k = wide / (10 * COLS);
    ctx.save();
    ctx.translate(left, up); ctx.scale(k, k); ctx.clip(path, "evenodd"); ctx.scale(1 / k, 1 / k);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(tile, 0, 0, wide, high);
    ctx.restore();
    ctx.save();
    ctx.translate(left, up); ctx.scale(k, k); ctx.strokeStyle = LINE; ctx.lineWidth = 1.2 / k; ctx.lineJoin = "round"; ctx.stroke(path);
    ctx.restore();
    // Two arrowheads in the margins for the line that is read along.
    const at = Y((Math.floor(SHAPE[shape].line * ROWS) + 0.5) / ROWS);
    for (const [x, way] of [[L.x0 - 3, -1], [L.x0 + L.w + 3, 1]]) { ctx.fillStyle = MUTED; ctx.beginPath(); ctx.moveTo(x + 6 * way, at - 5); ctx.lineTo(x, at); ctx.lineTo(x + 6 * way, at + 5); ctx.fill(); }

    const foot = L.top + L.h + 16, bar = 0.5 * L.scale;
    stroke(MUTED, 1.5, [], () => { ctx.moveTo(L.x0, foot - 4); ctx.lineTo(L.x0 + bar, foot - 4); ctx.moveTo(L.x0, foot - 8); ctx.lineTo(L.x0, foot); ctx.moveTo(L.x0 + bar, foot - 8); ctx.lineTo(L.x0 + bar, foot); });
    text("0.5 mm", L.x0 + bar + 7, foot, MUTED, 11);
    const s = Math.floor(live.t), clock = i18nText("tuClock", "{m} min {s} s gone by").replace("{m}", Math.floor(s / 60)).replace("{s}", String(s % 60).padStart(2, "0"));
    text(slow > 0 ? `${clock} (${i18nText("tuSlowed", "shown slowly")})` : clock, L.x0 + L.w, foot, MUTED, 11, "right");
  }

  /** Iodide and chlorite along one line across the gel, right under it: how many times what there would be in an even one, which is what the colours show too. */
  function drawSection() {
    const { title, x, y, w, h } = L.across, { u, v, ink } = live, py = (s) => y + h - Math.min(2.4, s) / 2.4 * h, U = live.q.a / 5, row = line();
    heading(title, L.x0, y - 12);
    for (const m of [0, 1, 2]) {
      stroke(m === 1 ? LINE : GRID, 1, [], () => { ctx.moveTo(x, py(m)); ctx.lineTo(x + w, py(m)); });
      text(String(m), x - 5, py(m) + 4, MUTED, 11, "right");
    }
    ctx.save(); ctx.beginPath(); ctx.rect(x, y - 4, w, h + 8); ctx.clip();
    for (const [f, even, colour, thick] of [[v, 1 + U * U, MINT, 1.6], [u, U, VIOLET, 2]]) {
      stroke(colour, thick, [], () => row.forEach((k, i) => { if (!ink[k]) return; const px = X((i + 0.5) / COLS); if (i && ink[k - 1]) ctx.lineTo(px, py(f[k] / even)); else ctx.moveTo(px, py(f[k] / even)); }));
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

  /** A piece of the gel, cut from where the pattern has most room, or a face half dark and half pale for one that blinks. */
  function mark() {
    marked = true;
    const c = document.createElement("canvas"), g = c.getContext("2d"), n = 26;
    c.width = c.height = 48;
    if (seen.kind === "blink") {
      const css = (hex, a, b) => { g.fillStyle = hex; g.beginPath(); g.moveTo(0, 0); g.lineTo(a, b); g.lineTo(48, 48); g.fill(); };
      css(PALE, 48, 0); css(DARK, 0, 48);
    } else {
      const [x, y] = SHAPE[shape].piece;
      paint();
      g.imageSmoothingQuality = "high";
      g.drawImage(tile, x * COLS - n / 2, y * ROWS - n / 2, n, n, 0, 0, 48, 48);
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
    drawSheet();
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
  for (const kind of ["input", "click", "pointerdown", "pointermove", "pointerup", "langchange"]) document.addEventListener(kind, () => { touched = true; }, true);
  function tick(ts) {
    requestAnimationFrame(tick);
    const dt = last ? Math.min(0.1, Math.max(0, (ts - last) / 1000)) : 0;
    last = ts;
    if (dt > 0 && !paused) {
      // A slow machine shows less of the gel's time in a second, and the same gel. One
      // that blinks is shown slowly by any machine: a picture that flashes is no good to anybody.
      const until = performance.now() + Math.max(14, 400 * dt);
      due += 60 * set.speed * dt;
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
      if (live.t < due && live.t > head) due = live.t;
    } else if (!touched) return;         // standing still costs nothing
    touched = false;
    draw();
    updateReadouts();
  }

  // ── Wiring ──────────────────────────────────────────────────────────────
  function syncLabels() {
    set = read();
    el("iodine-value").textContent = set.iodine.toFixed(2);
    el("starch-value").textContent = set.starch > 1 ? `×${set.starch}` : i18nText("tuNoStarch", "none");
    el("size-value").textContent = String(set.size);
    el("speed-value").textContent = i18nText("tuMinutes", "{n} min").replace("{n}", String(set.speed));
  }
  /** Another mixture under the same pattern. */
  function mix() { live.mix(set.iodine, set.starch); ripples = growths(set.iodine, set.starch); turn(); }
  for (const [k, i] of Object.entries(input)) i.addEventListener("input", () => { syncLabels(); if (k === "iodine" || k === "starch") mix(); });

  const shapeButtons = [...document.querySelectorAll("#shape-list .mol-btn")], fromButtons = [...document.querySelectorAll("#from-list .mol-btn")];
  const choose = (list, key) => { for (const b of list) { const on = b.dataset.key === key; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); } };
  function begin(where) { from = where; choose(fromButtons, from); restart(); }
  for (const b of shapeButtons) {
    b.addEventListener("click", () => {
      const key = b.dataset.key, { iodine, from: where } = SHAPE[key];
      cast(key);
      choose(shapeButtons, key);
      if (iodine) { input.iodine.value = String(iodine); syncLabels(); mix(); input.iodine.dispatchEvent(new Event("change", { bubbles: true })); }
      begin(where || from);
      window.SFX?.click({ gain: 0.2 });
    });
  }
  for (const b of fromButtons) b.addEventListener("click", () => { begin(b.dataset.key); window.SFX?.click({ gain: 0.2 }); });

  const STIR = 0.17;                                   // mm
  function stirred(x, y, far = STIR) { live.stir(x * live.width, y * live.width * ROWS / COLS, far); calm = 0; marked = false; look(); }
  el("again-btn").addEventListener("click", () => restart());
  el("stir-btn").addEventListener("click", () => stirred(...SHAPE[shape].piece, 0.42));
  const pauseBtn = el("pause-btn");
  const setPaused = (on) => { paused = on; pauseBtn.textContent = on ? i18nText("waveResumeBtn", "Resume") : i18nText("wavePauseBtn", "Pause"); };
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  el("reset-btn").addEventListener("click", () => {
    // reset-defaults.js has put back the dials and pressed the buttons that were lit at the start.
    marks = [];
    setPaused(false); begin(SHAPE[shape].from || "all"); hurry();
  });
  document.addEventListener("langchange", () => { syncLabels(); setPaused(paused); updateReadouts(); resize(); });

  // Rubbing the gel mixes what is under the finger.
  const spot = (ev) => { const r = canvas.getBoundingClientRect(); return [(ev.clientX - r.left - X(0)) / (live.width * L.scale), (ev.clientY - r.top - Y(0)) / (live.width * ROWS / COLS * L.scale)]; };
  const onGel = ([x, y]) => x >= 0 && x < 1 && y >= 0 && y < 1 && live.ink[(1 + Math.floor(y * ROWS)) * COLS + Math.floor(x * COLS)] === 1;
  canvas.style.touchAction = "pan-y";
  let hand = null;
  canvas.addEventListener("pointerdown", (ev) => {
    const p = spot(ev);
    if (!onGel(p)) return;
    hand = { id: ev.pointerId, from: p, touch: ev.pointerType === "touch" };
    if (!hand.touch) { canvas.setPointerCapture(ev.pointerId); stirred(...p); }     // a finger may only be scrolling: it counts when it moves across, or is lifted
  });
  canvas.addEventListener("pointermove", (ev) => {
    const p = spot(ev);
    if (!hand || hand.id !== ev.pointerId) { canvas.style.cursor = onGel(p) ? "crosshair" : ""; return; }
    if (onGel(p)) { hand.rubbed = true; stirred(...p); }
  });
  canvas.addEventListener("pointerup", () => { if (hand && hand.touch && !hand.rubbed) stirred(...hand.from); hand = null; });
  canvas.addEventListener("pointercancel", () => { hand = null; });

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
      name: "stripes.csv",
      title: "Stripes from a reaction — iodide and chlorite along the middle line of the gel",
      columns: ["x_mm", "iodide_nM", "chlorite_nM"],
      rows: line().flatMap((k, i) => (live.ink[k] ? [[(i + 0.5) * live.dx, live.u[k] * NANO, live.v[k] * 1e6 * live.q.chlorite]] : [])),
      meta: {
        shape, minutes: live.t / 60, iodine_mM: set.iodine, starch_slows_iodide_times: set.starch, chlorine_dioxide_mM: CLO2, malonic_acid_mM: MA,
        pattern: seen.kind, spacing_mm: seen.spacing, spacing_in_theory_mm: 1 / book.fastest(set.iodine, set.starch).stripes, stripes_or_spots: seen.count,
        mean_iodide_nM: seen.mean * NANO, mean_in_theory_nM: 1000 * book.mean(set.iodine), beat_s: seen.beat,
        growth_per_min: ripples.map((q) => `${q.stripes.toFixed(2)}/mm ${q.growth.toFixed(3)}`).join("; "),
        made: marks.map((q) => `${q.iodine} mM x${q.starch} ${q.kind}`).join("; ") || "none yet",
      },
    }));
  }

  const SOON = 330;                                    // s that a gel is let run on as fast as it will go, so that what is first seen is a pattern on its way
  function hurry() { if (window.ReducedMotion && window.ReducedMotion.active) advance(SOON); else due = head = SOON; }
  syncLabels();
  cast("zebra");
  ripples = growths(set.iodine, set.starch);
  restart();
  resize();
  // By then url-state.js has turned the dials to what the address says, and the gel is begun as they stand.
  document.addEventListener("DOMContentLoaded", () => { restart(); hurry(); });
  requestAnimationFrame(tick);

  /** What tests/experiments/turing.test.mjs measures the gel through. */
  window.__turing = {
    constants: { RATE, CLO2, MA, UNIT, COLS, ROWS, FULL, SHAPE, TWICE, FLASH },
    sheet, mixture, book, spacing, patches, count, growths, live, advance, restart,
    state: () => ({ t: live.t, dials: { ...set }, shape, from, width: live.width, long: reach * live.width, paused, slow, settled: settled(), calm, ...seen, marks: marks.map(({ iodine, starch, kind }) => ({ iodine, starch, kind })), ripples: ripples.map((q) => ({ ...q })) }),
    shades, view: () => L,
    text: () => Object.fromEntries(["spacing", "kind", "count", "mean", "range", "beat"].map((k) => [k, el(`out-${k}`).textContent.trim()])),
  };
})();
