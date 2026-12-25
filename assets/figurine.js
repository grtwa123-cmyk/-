/*
 * figurine — small animals modelled in code, for a page to lay something on.
 *
 * A body is a handful of limbs. A limb is a thread through a few points, so thick
 * at each, and one runs into the next as clay does. Nothing else is stored: no
 * model is downloaded, and a new animal is thirty lines of points.
 *
 *   net = Figurine.cast(body, step)    its skin as a net of triangles, all much of
 *                                      a size, with sides of about `step`
 *   net = Figurine.sheet(cols, rows, step)   the same for a flat piece
 *   fine = Figurine.finer(net)         four triangles for each one, for drawing
 *   Figurine.reach(net, point, far)    the corners round about a point of the skin, and
 *                                      how much each counts for there
 *   painter = Figurine.painter(canvas) draws it, or null where there is no WebGL
 *   view = Figurine.camera({ … })      from where, and where a point comes to lie
 *
 * A net has N corners. pos and normal hold three numbers to a corner. open says
 * how much of the light round about reaches it, from 0 to 1. bare is above 0 where
 * the body is to stay uncoated: hooves and a nose. tri holds three corners to a
 * triangle. A side is where two triangles meet: a and b are its ends, c and d the
 * corners across from it, and edge the sides of each triangle, the first being
 * that from its first corner to its second. grain is an area. A ripple k
 * to the unit, reckoned from neighbour to neighbour, is evened out grain × k² too
 * slowly: a sixteenth of the square of a side where every corner has six neighbours,
 * which is 0.0722 of its share of the skin, and a twelfth along a flat piece's squares.
 *
 * The unit is whatever the points are in. The animals here are 1 high at the
 * shoulder, face along x and stand on y = 0.
 */
(() => {
  "use strict";
  const CONE = 18;                                     // numbers to a cone: see limbs()

  /** The limbs as cones with round ends, each from one point of a smooth thread to the next. */
  function limbs(list) {
    const cones = [], group = [];
    list.forEach(({ at: P, k = 0.05, way = [0, 0, 1] }, g) => {
      const path = thread(P.map((p) => [p[0], p[1], p[2], p[3], p[4] ?? 1]), P.length > 2 ? 2 : 1), n = unit(way);
      if (path.length === 1) path.push(path[0]);
      for (let i = 1; i < path.length; i++) {
        // One squeezed to f of its thickness is worked out where it is round: in a space stretched that much the other way.
        const a = path[i - 1], b = path[i], f = Math.min(1, (a[4] + b[4]) / 2), more = 1 / f - 1, ba = [0, 1, 2].map((q) => b[q] - a[q]), h = more * dot(ba, n), c = ba.map((x, q) => x + h * n[q]), long = dot(c, c), less = a[3] - b[3];
        cones.push(a[0], a[1], a[2], ...c, a[3], b[3], k, long, less, Math.max(1e-9, long - less * less), long > 0 ? 1 / long : 0, ...n, more, f);
        group.push(g);
      }
    });
    return { P: Float64Array.from(cones), group: Int32Array.from(group), n: group.length };
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /** A smooth curve through all the points, whatever numbers they carry, `many` steps from each to the next. */
  function thread(P, many) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p = P[Math.max(0, i - 1)], a = P[i], b = P[i + 1], q = P[Math.min(P.length - 1, i + 2)];
      for (let s = 0; s < many; s++) { const t = s / many; out.push(a.map((x, c) => x + 0.5 * t * (b[c] - p[c] + t * (2 * p[c] - 5 * x + 4 * b[c] - q[c] + t * (3 * x - p[c] - 3 * b[c] + q[c]))))); }
    }
    return [...out, P[P.length - 1]];
  }

  /** How far a point is from the nearest of a cone's skin, below nothing inside it (after Quilez). */
  function cone(P, o, x, y, z) {
    let px = x - P[o], py = y - P[o + 1], pz = z - P[o + 2];
    const more = P[o + 16];
    if (more > 1e-6) { const h = more * (px * P[o + 13] + py * P[o + 14] + pz * P[o + 15]); px += h * P[o + 13]; py += h * P[o + 14]; pz += h * P[o + 15]; }
    const r = P[o + 6], long = P[o + 9];
    let d;
    if (long < 1e-12) d = Math.sqrt(px * px + py * py + pz * pz) - r;
    else {
      const bx = P[o + 3], by = P[o + 4], bz = P[o + 5], less = P[o + 10], a2 = P[o + 11], one = P[o + 12], t = px * bx + py * by + pz * bz, w = t - long;
      const qx = px * long - bx * t, qy = py * long - by * t, qz = pz * long - bz * t, x2 = qx * qx + qy * qy + qz * qz, k = (less > 0 ? 1 : -1) * less * less * x2;
      if ((w > 0 ? 1 : -1) * a2 * w * w * long > k) d = Math.sqrt(x2 + w * w * long) * one - P[o + 7];
      else if ((t > 0 ? 1 : -1) * a2 * t * t * long < k) d = Math.sqrt(x2 + t * t * long) * one - r;
      else d = (Math.sqrt(x2 * a2 * one) + t * less) * one - r;
    }
    return more > 1e-6 ? d * P[o + 17] : d;
  }

  /** Two distances, d the one so far, as if the skins ran into each other over k. */
  const blend = (d, e, k) => { const h = k - Math.abs(d - e); return d > 1e8 ? e : (d < e ? d : e) - (h > 0 ? h * h * 0.25 / k : 0); };

  /** How far a point is from a body's skin, below nothing inside. A limb is blended into those before it over its k. */
  function field(body) {
    const { P, group, n } = limbs(body.limbs), all = Int32Array.from({ length: n }, (_, i) => i), soft = body.limbs.map(({ k = 0.05 }) => k);
    function at(x, y, z, use = all, many = use.length) {
      let d = 1e9, i = 0;
      while (i < many) {
        const g = group[use[i]], k = P[use[i] * CONE + 8];
        let e = 1e9;
        for (; i < many && group[use[i]] === g; i++) { const q = cone(P, use[i] * CONE, x, y, z); if (q < e) e = q; }
        d = blend(d, e, k);
      }
      return d > -y ? d : -y;                          // cut off flat at the ground
    }
    const lo = [1e9, 0, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let o = 0; o < n * CONE; o += CONE) for (let q = 0; q < 3; q++) { const f = P[o + 17], b = P[o + 3 + q] - (P[o + 16] * f) * dot(P.subarray(o + 3, o + 6), P.subarray(o + 13, o + 16)) * P[o + 13 + q]; lo[q] = Math.min(lo[q], P[o + q] - P[o + 6], P[o + q] + b - P[o + 7]); hi[q] = Math.max(hi[q], P[o + q] + P[o + 6], P[o + q] + b + P[o + 7]); }
    lo[1] = 0;
    /** Where the skin is, coming in along z from the near side at x and y: null if one goes past. It is never nearer than the field says, so one may go that far at a time. */
    const side = (x, y) => { for (let z = hi[2] + 0.01; z > 0;) { const d = at(x, y, z); if (d < 1e-4) return z; z -= Math.max(d, 1e-4); } return null; };
    return { at, one: (i, x, y, z) => cone(P, i * CONE, x, y, z), group, n, soft, lo, hi, side };
  }

  /** The sides of a net, from its triangles. */
  function knit(N, tri) {
    const T = tri.length, a = new Int32Array(T), b = new Int32Array(T), c = new Int32Array(T), d = new Int32Array(T).fill(-1), edge = new Int32Array(T), first = new Int32Array(N).fill(-1), next = new Int32Array(T);
    let n = 0;
    for (let t = 0; t < T; t += 3) {
      for (let q = 0; q < 3; q++) {
        const i = tri[t + q], j = tri[t + (q + 1) % 3], far = tri[t + (q + 2) % 3], low = i < j ? i : j, high = i < j ? j : i;
        let e = first[low];
        while (e >= 0 && b[e] !== high) e = next[e];
        if (e < 0) { e = n++; a[e] = low; b[e] = high; c[e] = far; next[e] = first[low]; first[low] = e; } else d[e] = far;
        edge[t + q] = e;
      }
    }
    return { a: a.slice(0, n), b: b.slice(0, n), c: c.slice(0, n), d: d.slice(0, n), n, edge };
  }

  /**
   * Corners that have come to lie on one another are made one. Where the skin runs close by a point of
   * the lattice four quads can meet in a side of hardly any length, and gel laid on such a net would
   * find a hundred times more room there than there is skin. `as` says which corner each has become.
   */
  function weld(N, tri, pos, close) {
    const up = Int32Array.from({ length: N }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, as = new Int32Array(N).fill(-1), left = [], shut = new Map(), near = new Set();
    for (let t = 0; t < tri.length; t++) { const a = 3 * tri[t], b = 3 * tri[t % 3 === 2 ? t - 2 : t + 1]; if ((pos[a] - pos[b]) ** 2 + (pos[a + 1] - pos[b + 1]) ** 2 + (pos[a + 2] - pos[b + 2]) ** 2 < close * close) up[root(a / 3)] = root(b / 3); }
    for (let i = 0; i < N; i++) if (up[i] !== i) near.add(root(i));
    for (let t = 0; t < tri.length; t += 3) {
      const l = [root(tri[t]), root(tri[t + 1]), root(tri[t + 2])];
      if (l[0] === l[1] || l[1] === l[2] || l[2] === l[0]) continue;
      // Two that have closed on each other, back to back, are nothing.
      if (l.some((i) => near.has(i))) { const key = [...l].sort((x, y) => x - y).join(); if (shut.has(key)) { left[shut.get(key)] = null; shut.delete(key); continue; } shut.set(key, left.length); }
      left.push(l);
    }
    let n = 0;
    return { as, tri: Uint32Array.from(left.filter(Boolean).flatMap((l) => l.map((i) => (as[i] < 0 ? (as[i] = n++) : as[i])))), N: n };
  }

  /**
   * The skin of a body. A lattice is laid through it, every cell the skin runs
   * through gets a corner, and four corners are joined wherever it crosses a line of
   * the lattice. Then the corners are evened out along the skin, a little at a time.
   */
  function cast(body, step) {
    const F = field(body), B = 4, W = 2 * B, h = step, [x0, y0, z0] = F.lo.map((x) => x - 3 * h), cells = (q) => W * Math.ceil((F.hi[q] - F.lo[q] + 6 * h) / h / W);
    const nx = cells(0), ny = cells(1), nz = cells(2), X = nx, Z = nx * ny, bx = nx / B, by = ny / B, bz = nz / B;
    // The field on the lattice, but close to the skin only. Which cones matter there is found out for blocks of eight cells
    // a side, out of those for blocks of four and then of two. Within a limb only the nearest cone counts, and a limb only where it is near enough to blend.
    const val = new Float32Array(nx * ny * nz), far = new Float32Array(bx * by * bz), D = new Float64Array(F.n), near = new Float64Array(body.limbs.length), R = Math.sqrt(3) / 2 * h, lists = Array.from({ length: 4 }, () => new Int32Array(F.n)), OPEN = 0.3;
    for (let i = 0; i < F.n; i++) lists[0][i] = i;
    const pick = (x, y, z, r, from, many, to) => {
      let least = 1e9, n = 0, over = 0;
      near.fill(1e9);
      for (let i = 0; i < many; i++) { const p = from[i], g = F.group[p], d = D[p] = F.one(p, x, y, z); if (d < near[g]) near[g] = d; if (d < least) least = d; }
      for (let g = 0; g < near.length; g++) if (F.soft[g] > over && near[g] < least + F.soft[g] + 2 * r) over = F.soft[g];
      for (let i = 0; i < many; i++) { const p = from[i], g = F.group[p]; if (near[g] < least + over + 2 * r && D[p] < near[g] + 2 * r) to[n++] = p; }
      return n;
    };
    /** The field where `pick` has just been, from what it found. */
    const there = (y) => { let d = 1e9; for (let g = 0; g < near.length; g++) if (near[g] < 1e8) d = blend(d, near[g], F.soft[g]); return Math.max(d, -y); };
    const flat = (i, j, k, w, d) => { for (let c = k; c < k + w; c++) for (let b = j; b < j + w; b++) { const o = i + X * b + Z * c; val.fill(d, o, o + w); } };
    /** The block of w cells a side from i, j, k on, given the cones that may matter there. */
    const block = (i, j, k, w, depth, many) => {
      const x = x0 + (i + w / 2 - 0.5) * h, y = y0 + (j + w / 2 - 0.5) * h, z = z0 + (k + w / 2 - 0.5) * h, few = pick(x, y, z, R * w, lists[depth], many, lists[depth + 1]), use = lists[depth + 1], d = there(y), out = Math.abs(d);
      if (w === B) far[(i + bx * (j + by * k)) / B] = d;
      if (w === W && out > OPEN + R * W) { for (let q = 0; q < 8; q++) far[i / B + (q & 1) + bx * (j / B + (q >> 1 & 1) + by * (k / B + (q >> 2)))] = d; flat(i, j, k, w, d); return; }
      if (w < W && out > R * (w + 1.4)) { flat(i, j, k, w, d); return; }
      if (w > 2) { for (let q = 0; q < 8; q++) block(i + (q & 1) * w / 2, j + (q >> 1 & 1) * w / 2, k + (q >> 2) * w / 2, w / 2, depth + 1, few); return; }
      for (let q = 0; q < 8; q++) { const a = i + (q & 1), b = j + (q >> 1 & 1), c = k + (q >> 2); val[a + X * b + Z * c] = F.at(x0 + a * h, y0 + b * h, z0 + c * h, use, few) || 1e-9; }
    };
    for (let k = 0; k < nz; k += W) for (let j = 0; j < ny; j += W) for (let i = 0; i < nx; i += W) block(i, j, k, W, 0, F.n);
    // A corner for each cell with the skin in it, in the middle of where its edges are cut.
    const cell = new Int32Array(nx * ny * nz).fill(-1), spot = [], EDGE = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7], hop = [0, 1, X, X + 1, Z, Z + 1, Z + X, Z + X + 1], v = new Float64Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0, o = X * j + Z * k; i < nx - 1; i++, o++) {
      const s = val[o] < 0;
      if (s === val[o + 1] < 0 && s === val[o + X] < 0 && s === val[o + X + 1] < 0 && s === val[o + Z] < 0 && s === val[o + Z + 1] < 0 && s === val[o + Z + X] < 0 && s === val[o + Z + X + 1] < 0) continue;
      for (let q = 0; q < 8; q++) v[q] = val[o + hop[q]];
      let x = 0, y = 0, z = 0, n = 0;
      for (let q = 0; q < 24; q += 2) { const a = EDGE[q], b = EDGE[q + 1]; if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]); x += (a & 1) + (b - a === 1 ? t : 0); y += (a >> 1 & 1) + (b - a === 2 ? t : 0); z += (a >> 2) + (b - a === 4 ? t : 0); n++; }
      cell[o] = spot.length / 3; spot.push(i + x / n, j + y / n, k + z / n);
    }
    const quad = [], face = (a, b, c, d, turn) => { if (turn) quad.push(a, d, c, b); else quad.push(a, b, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, o = 1 + X * j + Z * k; i < nx - 1; i++, o++) {
      const s = val[o] < 0;
      if (s !== val[o + 1] < 0) face(cell[o - X - Z], cell[o - Z], cell[o], cell[o - X], !s);
      if (s !== val[o + X] < 0) face(cell[o - 1 - Z], cell[o - 1], cell[o], cell[o - Z], !s);
      if (s !== val[o + Z] < 0) face(cell[o - 1 - X], cell[o - X], cell[o], cell[o - 1], !s);
    }
    const N = spot.length / 3, p = Float64Array.from(spot), q = Int32Array.from(quad), start = new Int32Array(N + 1), beside = new Int32Array(q.length);
    for (let i = 0; i < q.length; i++) start[q[i] + 1]++;
    for (let i = 0; i < N; i++) start[i + 1] += start[i];
    for (let i = 0, at = start.slice(); i < q.length; i++) beside[at[q[i]]++] = q[i % 4 === 3 ? i - 3 : i + 1];    // every side of a quad is met twice, once each way
    /** The field between the lattice's points, and in g which way it rises. */
    const g = new Float64Array(3), sample = (x, y, z) => {
      const i = Math.min(nx - 2, Math.max(0, x | 0)), j = Math.min(ny - 2, Math.max(0, y | 0)), k = Math.min(nz - 2, Math.max(0, z | 0)), o = i + X * j + Z * k, a = x - i, b = y - j, c = z - k;
      const v0 = val[o], v1 = val[o + 1], v2 = val[o + X], v3 = val[o + X + 1], v4 = val[o + Z], v5 = val[o + Z + 1], v6 = val[o + Z + X], v7 = val[o + Z + X + 1], e0 = v0 + a * (v1 - v0), e1 = v2 + a * (v3 - v2), e2 = v4 + a * (v5 - v4), e3 = v6 + a * (v7 - v6), f0 = e0 + b * (e1 - e0), f1 = e2 + b * (e3 - e2);
      g[0] = (1 - c) * ((1 - b) * (v1 - v0) + b * (v3 - v2)) + c * ((1 - b) * (v5 - v4) + b * (v7 - v6)); g[1] = (1 - c) * (e1 - e0) + c * (e3 - e2); g[2] = f1 - f0;
      return f0 + c * (f1 - f0);
    };
    const mean = new Float64Array(3 * N), gather = (w, own) => { for (let i = 0; i < N; i++) { let x = own * w[3 * i], y = own * w[3 * i + 1], z = own * w[3 * i + 2]; for (let s = start[i]; s < start[i + 1]; s++) { const j = 3 * beside[s]; x += w[j]; y += w[j + 1]; z += w[j + 2]; } const n = 1 / (own + start[i + 1] - start[i]); mean[3 * i] = x * n; mean[3 * i + 1] = y * n; mean[3 * i + 2] = z * n; } };
    for (let r = 0; r <= 10; r++) {
      if (r) { gather(p, 0); for (let i = 0; i < 3 * N; i++) p[i] += 0.6 * (mean[i] - p[i]); }
      for (let i = 0; i < 3 * N; i += 3) { const d = sample(p[i], p[i + 1], p[i + 2]), L = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) + 1e-12, go = Math.max(-0.5, Math.min(0.5, d / L)) / L; p[i] -= go * g[0]; p[i + 1] -= go * g[1]; p[i + 2] -= go * g[2]; }
    }
    // Each quad is cut along its shorter way across.
    const tri = new Uint32Array(q.length / 4 * 6), apart = (a, b) => (p[3 * a] - p[3 * b]) ** 2 + (p[3 * a + 1] - p[3 * b + 1]) ** 2 + (p[3 * a + 2] - p[3 * b + 2]) ** 2;
    for (let i = 0, t = 0; i < q.length; i += 4) { const a = q[i], b = q[i + 1], c = q[i + 2], d = q[i + 3], this_ = apart(a, c) <= apart(b, d); tri[t++] = a; tri[t++] = b; tri[t++] = this_ ? c : d; tri[t++] = this_ ? a : b; tri[t++] = c; tri[t++] = d; }
    // Which way the skin faces, from the triangles round a corner, evened out so that light runs smoothly over it.
    let all = 0;
    const normal = new Float64Array(3 * N), straight = () => { for (let i = 0; i < 3 * N; i += 3) { const l = 1 / (Math.sqrt(normal[i] ** 2 + normal[i + 1] ** 2 + normal[i + 2] ** 2) || 1); normal[i] *= l; normal[i + 1] *= l; normal[i + 2] *= l; } };
    for (let t = 0; t < tri.length; t += 3) {
      const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
      all += Math.sqrt(x * x + y * y + z * z) / 2 * h * h;
      for (let e = 0; e < 3; e++) { const o = e === 0 ? a : e === 1 ? b : c; normal[o] += x; normal[o + 1] += y; normal[o + 2] += z; }
    }
    for (let r = 0; r < 3; r++) { straight(); gather(normal, 2); normal.set(mean); }
    straight();
    // How open a place lies: how far off the rest of the body and the ground are, going out from it, against how far one has gone.
    const away = (x, y, z) => {
      const u = Math.min(bx - 1.001, Math.max(0, (x + 0.5) / B - 0.5)), w = Math.min(by - 1.001, Math.max(0, (y + 0.5) / B - 0.5)), t = Math.min(bz - 1.001, Math.max(0, (z + 0.5) / B - 0.5)), i = u | 0, j = w | 0, k = t | 0, o = i + bx * (j + by * k), O = o + bx * by, a = u - i, b = w - j, c = t - k;
      const lo = (1 - b) * (far[o] + a * (far[o + 1] - far[o])) + b * (far[o + bx] + a * (far[o + bx + 1] - far[o + bx])), hi = (1 - b) * (far[O] + a * (far[O + 1] - far[O])) + b * (far[O + bx] + a * (far[O + bx + 1] - far[O + bx]));
      return lo + c * (hi - lo);
    };
    const one = weld(N, tri, p, 0.3), WAYS = [0.04, 0.08, 0.15, 0.27], open = new Float32Array(one.N), pos = new Float32Array(3 * one.N), way = new Float32Array(3 * one.N), bare = new Float32Array(one.N).fill(-1), middle = (F.lo[0] + F.hi[0]) / 2;
    for (let i = 0; i < N; i++) {
      const o = 3 * i, n = one.as[i];
      if (n < 0) continue;
      let sum = 0, most = 0;
      for (const s of WAYS) { const S = s / h, y = p[o + 1] + S * normal[o + 1], w = 1 / (1 + 4 * s); sum += w * Math.min(1, Math.max(0, Math.min(away(p[o] + S * normal[o], y, p[o + 2] + S * normal[o + 2]), y0 + y * h) / s)); most += w; }
      open[n] = sum / most;
      const x = x0 + p[o] * h, y = y0 + p[o + 1] * h;
      pos.set([x - middle, y, z0 + p[o + 2] * h], 3 * n);
      way.set(normal.subarray(o, o + 3), 3 * n);
      if (body.bare) bare[n] = body.bare(x, y);
    }
    // The body is set down with its middle over x = 0, and so is whatever else is asked of it from now on.
    return {
      N: one.N, grain: 0.0722 * all / one.N, pos, normal: way, open, bare, tri: one.tri, sides: knit(one.N, one.tri), middle, size: [F.hi[0] - F.lo[0], Math.max(F.hi[1], ...(body.bone || []).flatMap(({ at }) => at.map((p) => p[1] + p[3]))), F.hi[2] - F.lo[2]],
      bareAt: (x, y) => (body.bare ? body.bare(x + middle, y) : -1),
      side: (x, y) => F.side(x + middle, y),
      clear: (x, y, z) => away((x + middle - x0) / h, (y - y0) / h, (z - z0) / h),
      eyes: (body.eyes || []).flatMap(([x, y, r]) => { const z = F.side(x, y) - 0.45 * r; return [[x - middle, y, z, r], [x - middle, y, -z, r]]; }),
      bone: (body.bone || []).map(({ at }) => ({ at: at.map(([x, ...rest]) => [x - middle, ...rest]) })),
    };
  }

  /** A flat piece, cols by rows corners, in squares cut across. */
  function sheet(cols, rows, step) {
    const N = cols * rows, pos = new Float32Array(3 * N), normal = new Float32Array(3 * N), tri = [];
    for (let i = 0; i < N; i++) { pos[3 * i] = (i % cols) * step; pos[3 * i + 1] = Math.floor(i / cols) * step; normal[3 * i + 2] = 1; }
    for (let i = 0; i < N - cols; i++) if ((i + 1) % cols) tri.push(i, i + 1, i + cols + 1, i, i + cols + 1, i + cols);
    return { N, grain: step * step / 12, pos, normal, open: new Float32Array(N).fill(1), bare: new Float32Array(N).fill(-1), tri: Uint32Array.from(tri), sides: knit(N, tri) };
  }

  /**
   * What stands at a point, from what stands round about it: off a curved patch laid
   * through that, z = c₀ + c₁x + c₂y + c₃x² + c₄xy + c₅y², the nearer places counting for
   * more. `put` takes a place as seen from there, in sides of the net, and `solve` gives how much each counts for.
   */
  function patch() {
    const x = new Float64Array(64), y = new Float64Array(64), w = new Float64Array(64), M = new Float64Array(36), c = new Float64Array(6), f = new Float64Array(6);
    let n = 0;
    return {
      clear() { n = 0; M.fill(0); },
      put(X, Y) {
        const q = 0.15 + X * X + Y * Y, W = 1 / (q * Math.sqrt(q));
        x[n] = X; y[n] = Y; w[n++] = W;
        f[0] = W; f[1] = W * X; f[2] = W * Y; f[3] = W * X * X; f[4] = W * X * Y; f[5] = W * Y * Y;
        for (let r = 0; r < 6; r++) { const g = f[r]; M[6 * r] += g; M[6 * r + 1] += g * X; M[6 * r + 2] += g * Y; M[6 * r + 3] += g * X * X; M[6 * r + 4] += g * X * Y; M[6 * r + 5] += g * Y * Y; }
      },
      solve(out, o) {
        if (n < 8) return false;
        c.fill(0); c[0] = 1;
        for (let i = 0; i < 6; i++) { const p = M[7 * i]; if (!(p > 1e-5)) return false; for (let r = i + 1; r < 6; r++) { const g = M[6 * r + i] / p; for (let q = i; q < 6; q++) M[6 * r + q] -= g * M[6 * i + q]; c[r] -= g * c[i]; } }
        for (let i = 5; i >= 0; i--) { for (let q = i + 1; q < 6; q++) c[i] -= M[6 * i + q] * c[q]; c[i] /= M[7 * i]; }
        for (let i = 0; i < n; i++) { const X = x[i], Y = y[i], W = w[i] * (c[0] + c[1] * X + c[2] * Y + c[3] * X * X + c[4] * X * Y + c[5] * Y * Y); if (Math.abs(W) > 0.9) return false; out[o + i] = W; }
        return true;
      },
    };
  }

  /** The corners round about a point of the skin, no farther than `far` from it, and how much each counts for there. */
  function reach({ N, pos, normal, bare }, [x, y, z], far) {
    const near = [], P = patch(), who = [], out = new Float64Array(64);
    for (let i = 0, o = 0; i < N; i++, o += 3) {
      const dx = pos[o] - x;
      if (dx > far || dx < -far) continue;
      const dy = pos[o + 1] - y, dz = pos[o + 2] - z, d = dx * dx + dy * dy + dz * dz;
      if (d < far * far && !(bare[i] > 0)) near.push([d, i, dx, dy, dz]);
    }
    if (!near.length) return null;
    near.sort((a, b) => a[0] - b[0]);
    const o = 3 * near[0][1], n = [normal[o], normal[o + 1], normal[o + 2]], u = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), v = cross(n, u);
    P.clear();
    for (const [, i, dx, dy, dz] of near.slice(0, 24)) { if (n[0] * normal[3 * i] + n[1] * normal[3 * i + 1] + n[2] * normal[3 * i + 2] < 0.5) continue; who.push(i); P.put(2 * (dx * u[0] + dy * u[1] + dz * u[2]) / far, 2 * (dx * v[0] + dy * v[1] + dz * v[2]) / far); }
    return P.solve(out, 0) ? { who, how: Array.from(out.subarray(0, who.length)) } : { who: [near[0][1]], how: [1] };
  }

  /** The net to draw: every side cut in two, and four triangles for one. */
  function finer(net) {
    const { N, pos, normal, bare, tri, sides } = net, { a: A, b: B, n: E, edge } = sides, start = new Int32Array(N + 1), beside = new Int32Array(2 * E), mark = new Int32Array(N).fill(-1);
    for (let e = 0; e < E; e++) { start[A[e] + 1]++; start[B[e] + 1]++; }
    for (let i = 0; i < N; i++) start[i + 1] += start[i];
    for (let e = 0, at = start.slice(); e < E; e++) { beside[at[A[e]]++] = B[e]; beside[at[B[e]]++] = A[e]; }
    const from = new Int32Array(E + 1), who = new Int32Array(24 * E), how = new Float32Array(24 * E), { clear, put, solve } = patch();
    let o = 0;
    for (let e = 0; e < E; e++) {
      const a = A[e], b = B[e], a3 = 3 * a, b3 = 3 * b, coat = bare[a] > 0, mx = (pos[a3] + pos[b3]) / 2, my = (pos[a3 + 1] + pos[b3 + 1]) / 2, mz = (pos[a3 + 2] + pos[b3 + 2]) / 2;
      let ux = pos[b3] - pos[a3], uy = pos[b3 + 1] - pos[a3 + 1], uz = pos[b3 + 2] - pos[a3 + 2], nx = normal[a3] + normal[b3], ny = normal[a3 + 1] + normal[b3 + 1], nz = normal[a3 + 2] + normal[b3 + 2];
      const L = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1, n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      ux /= L; uy /= L; uz /= L; nx /= n; ny /= n; nz /= n;
      const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
      let many = 0, good = bare[b] > 0 === coat;
      clear();
      for (let side = 0; side < 2 && good; side++) {
        const i = side ? b : a;
        for (let s = start[i] - 1; s < start[i + 1]; s++) {
          const j = s < start[i] ? i : beside[s], j3 = 3 * j;
          if (mark[j] === e || bare[j] > 0 !== coat) continue;
          mark[j] = e;
          if (normal[j3] * nx + normal[j3 + 1] * ny + normal[j3 + 2] * nz < 0.5) { good = false; break; }    // round a sharp edge there is no patch
          const dx = pos[j3] - mx, dy = pos[j3 + 1] - my, dz = pos[j3 + 2] - mz;
          who[o + many++] = j;
          put((dx * ux + dy * uy + dz * uz) / L, (dx * vx + dy * vy + dz * vz) / L);
        }
      }
      if (!good || !solve(how, o)) { many = 2; who[o] = a; who[o + 1] = b; how[o] = how[o + 1] = 0.5; }
      from[e + 1] = o += many;
    }
    const small = new Uint32Array(4 * tri.length), many = N + E;
    let k = 0;
    for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], d = tri[t + 2], p = N + edge[t], q = N + edge[t + 1], r = N + edge[t + 2]; for (const i of [a, p, r, p, b, q, r, q, d, p, q, r]) small[k++] = i; }
    /** Numbers for the corners, `size` to a corner, become numbers for the finer net's. */
    function fill(w, size = 1, out = new Float32Array(size * many)) {
      for (let i = 0; i < size * N; i++) out[i] = w[i];
      for (let e = 0, i = size * N; e < E; e++) for (let q = 0; q < size; q++) { let z = 0; for (let j = from[e]; j < from[e + 1]; j++) z += how[j] * w[size * who[j] + q]; out[i++] = z; }
      return out;
    }
    const at = fill(pos, 3), edgeOf = new Float32Array(many);
    for (let i = 0; i < many; i++) edgeOf[i] = net.bareAt ? net.bareAt(at[3 * i], at[3 * i + 1]) : -1;
    return { N: many, tri: small, pos: at, normal: fill(normal, 3), open: fill(net.open), bare: edgeOf, fill };
  }

  // ── The picture ─────────────────────────────────────────────────────────
  const VERTEX = `
    attribute vec3 aPos, aNormal; attribute float aOpen, aInk, aBare;
    uniform mat4 uView; uniform float uSize; varying vec3 vN, vP; varying float vOpen, vInk, vBare;
    void main() { vN = aNormal; vP = aPos * uSize; vOpen = aOpen; vInk = aInk; vBare = aBare; gl_Position = uView * vec4(vP, 1.0); }`;
  const LIGHT = `
    precision highp float;
    varying vec3 vN, vP; varying float vOpen, vInk, vBare; uniform vec3 uEye, uKey, uFill;
    vec3 lin(vec3 c) { return c * c * (c * 0.305306 + 0.682171) + c * 0.012523; }
    vec3 lit(vec3 base, float open, float shine) {
      vec3 N = normalize(vN), V = normalize(uEye - vP), H = normalize(uKey + V);
      float key = clamp(dot(N, uKey) * 0.62 + 0.38, 0.0, 1.0), fill = clamp(dot(N, uFill) * 0.5 + 0.5, 0.0, 1.0), sky = 0.5 + 0.5 * N.y, h = max(dot(N, H), 0.0);
      vec3 light = vec3(1.0, 0.975, 0.93) * key * key * 1.12 * mix(0.55, 1.0, open) + (vec3(0.36, 0.385, 0.42) * sky + vec3(0.17, 0.16, 0.15) * (1.0 - sky)) * open + vec3(0.17, 0.185, 0.215) * fill * open;
      vec3 c = base * light + shine * open * (pow(h, 90.0) * 0.32 + pow(h, 16.0) * 0.05) + shine * vec3(0.10, 0.11, 0.116) * pow(1.0 - max(dot(N, V), 0.0), 3.5) * open;
      return pow(c / (1.0 + 0.10 * c), vec3(1.0 / 2.2));
    }`;
  const COAT = `${LIGHT}
    uniform vec3 uPale, uHalf, uDark, uHoof; uniform vec2 uRange;
    void main() {
      float x = smoothstep(uRange.x, uRange.y, vInk);
      vec3 ink = x < 0.5 ? mix(lin(uPale), lin(uHalf), 2.0 * x) : mix(lin(uHalf), lin(uDark), 2.0 * x - 1.0);
      gl_FragColor = vec4(lit(mix(ink, lin(uHoof), smoothstep(-0.0025, 0.0025, vBare)), clamp(vOpen, 0.0, 1.0), 1.0), 1.0);
    }`;
  const PLAIN = `${LIGHT} uniform vec3 uColour; uniform float uShine; void main() { gl_FragColor = vec4(lit(lin(uColour), 1.0, uShine), 1.0); }`;
  const PLATE = `
    precision highp float; varying vec3 vP; uniform vec4 uPlate; uniform vec3 uTop, uEdge; uniform sampler2D uShade; uniform float uSize;
    void main() {
      float r = length(vP.xz) / uSize, px = uPlate.y, on = 1.0 - smoothstep(uPlate.x - px, uPlate.x, r), rim = 1.0 - smoothstep(0.5 * px, 1.5 * px, abs(r - uPlate.x + 1.6 * px));
      vec2 at = vP.xz / (uSize * uPlate.w) / (2.0 * uPlate.z) + 0.5;
      float shade = at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0 ? texture2D(uShade, at).r : 1.0;
      gl_FragColor = vec4(mix(uTop * mix(0.28, 1.0, shade), uEdge, rim) * on, on);
    }`;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  /** A limb by itself as a tube, for antlers. */
  function tube({ at }, round = 12, fine = 5) {
    const path = thread(at, fine), pos = [], normal = [], tri = [];
    let up = [0.3, 0.2, 0.9];
    path.forEach((c, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), h = dot(up, t), n = up = unit(up.map((x, q) => x - h * t[q])), m = cross(t, n);
      for (let j = 0; j < round; j++) {
        const w = j / round * 2 * Math.PI, v = [0, 1, 2].map((q) => Math.cos(w) * n[q] + Math.sin(w) * m[q]), o = i * round, k = (j + 1) % round;
        normal.push(...v); pos.push(...v.map((x, q) => c[q] + c[3] * x));
        if (i) tri.push(o + j - round, o + j, o + k - round, o + k - round, o + j, o + k);
      }
    });
    return { pos, normal, tri };
  }
  function ball([x, y, z, r], A = 20, B = 14) {
    const pos = [], normal = [], tri = [];
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const a = i / A * 2 * Math.PI, b = j / B * Math.PI, v = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], o = j * (A + 1) + i;
      normal.push(...v); pos.push(x + r * v[0], y + r * v[1], z + r * v[2]);
      if (i < A && j < B) tri.push(o, o + A + 1, o + 1, o + 1, o + A + 1, o + A + 2);
    }
    return { pos, normal, tri };
  }
  const heap = (list) => list.reduce((s, o) => { const k = s.pos.length / 3; s.pos.push(...o.pos); s.normal.push(...o.normal); s.tri.push(...o.tri.map((i) => i + k)); return s; }, { pos: [], normal: [], tri: [] });

  /**
   * Draws on a canvas of its own, from which a page copies. `load` takes a net and the
   * finer one made of it. The coat is pale where its ink is below `range` and dark where it
   * is above, and that is settled for every pixel, so that an edge is as sharp as the picture.
   */
  function painter(canvas) {
    const gl = canvas.getContext("webgl", { antialias: true, alpha: true });
    if (!gl || !gl.getExtension("OES_element_index_uint")) return null;
    const NAMES = ["aPos", "aNormal", "aOpen", "aInk", "aBare"], SIZE = [3, 3, 1, 1, 1];
    const program = (fragment) => {
      const p = gl.createProgram(), u = {};
      for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`figurine shader: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
      NAMES.forEach((name, i) => gl.bindAttribLocation(p, i, name));
      gl.linkProgram(p);
      for (let i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    const coat = program(COAT), plain = program(PLAIN), plate = program(PLATE), shade = gl.createTexture();
    const thing = (arrays, tri, more) => {
      const buffers = arrays.map((a, i) => { if (!a) return null; const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a instanceof Float32Array ? a : new Float32Array(a), i === 3 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; }), index = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri instanceof Uint32Array ? tri : new Uint32Array(tri), gl.STATIC_DRAW);
      return { buffers, index, n: tri.length, ...more };
    };
    const show = ({ buffers, index, n }) => {
      SIZE.forEach((size, i) => { if (!buffers[i]) { gl.disableVertexAttribArray(i); return; } gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0);
    };
    let skins = null, given = null, rest = [], under = null;
    const coatOf = (net) => thing([net.pos, net.normal, net.open, new Float32Array(net.N), net.bare], net.tri);
    return {
      gl,
      load(net, fine) {
        for (const o of [...(skins || []), under, ...rest]) if (o) { o.buffers.forEach((b) => b && gl.deleteBuffer(b)); gl.deleteBuffer(o.index); }
        given = net;
        skins = [coatOf(fine), null];
        rest = [[net.eyes, (e) => ball(e), "#17151c", 2.4], [net.bone, (l) => tube(l), "#b9a88a", 0.35]].filter(([l]) => l && l.length).map(([l, make, colour, shine]) => { const o = heap(l.map(make)); return thing([o.pos, o.normal], o.tri, { colour, shine }); });
        // How much light the ground gets under the body: the same question as for the skin, asked straight upwards.
        const wide = 0.62 * Math.max(net.size[0], net.size[2]) + 0.1, n = 128, px = new Uint8Array(n * n);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, all = 0; for (const h of [0.03, 0.08, 0.16, 0.3, 0.5]) { const w = 1 / (1 + 3 * h); s += w * Math.min(1, Math.max(0, net.clear(((i + 0.5) / n * 2 - 1) * wide, h, ((j + 0.5) / n * 2 - 1) * wide) / h)); all += w; } px[j * n + i] = Math.round(255 * s / all); }
        gl.bindTexture(gl.TEXTURE_2D, shade); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, n, n, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, px);
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        under = thing([[-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]], [0, 1, 2, 2, 1, 3], { wide });
      },
      /**
       * ink: a number to a corner, of the finer net, or if it is to be `rough` of the net itself, which is drawn four times as fast.
       * size: of the body, against how it was cast. plate: how far out what it stands on goes.
       */
      draw(view, { ink, rough = false, size = 1, plate: out, range, pale, half, dark, hoof = "#26252a", top = "#242b29", edge = "#4b5552" }) {
        const skin = skins[+rough] = skins[+rough] || coatOf(given);
        gl.bindBuffer(gl.ARRAY_BUFFER, skin.buffers[3]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ink);
        gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
        const take = ({ p, u }, s) => { gl.useProgram(p); gl.uniformMatrix4fv(u.uView, false, view.matrix); gl.uniform1f(u.uSize, s); if (u.uEye) { gl.uniform3fv(u.uEye, view.eye); gl.uniform3fv(u.uKey, view.key); gl.uniform3fv(u.uFill, view.fill); } return u; };
        if (view.eye[1] > 0) {
          const u = take(plate, out * 1.02);
          gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.uniform4f(u.uPlate, 1 / 1.02, view.pixel / (out * 1.02), under.wide * size / (out * 1.02), 1); gl.uniform3fv(u.uTop, rgb(top)); gl.uniform3fv(u.uEdge, rgb(edge)); gl.uniform1i(u.uShade, 0);
          show(under);
          gl.disable(gl.BLEND); gl.depthMask(true);
        }
        let u = take(coat, size);
        for (const [name, hex] of [["uPale", pale], ["uHalf", half], ["uDark", dark], ["uHoof", hoof]]) gl.uniform3fv(u[name], rgb(hex));
        gl.uniform2fv(u.uRange, range);
        show(skin);
        for (const o of rest) { u = take(plain, size); gl.uniform3fv(u.uColour, rgb(o.colour)); gl.uniform1f(u.uShine, o.shine); show(o); }
      },
    };
  }

  /**
   * From where the body is looked at: yaw round it, from the side it was modelled on
   * towards its front, and pitch above the ground. `high` of its units fill the picture
   * from top to bottom, wide by tall pixels. `at` says where a point comes to lie, in pixels, and how near it is.
   */
  function camera({ yaw, pitch, middle, high, wide, tall, back = 6 }) {
    const c = Math.cos(pitch), s = Math.sin(pitch), z = [c * Math.sin(yaw), s, c * Math.cos(yaw)], x = [Math.cos(yaw), 0, -Math.sin(yaw)], y = cross(z, x), eye = middle.map((q, i) => q + back * high * z[i]);
    const f = 2 * back, a = f * tall / wide, near = (back - 2) * high, end = (back + 2) * high, A = (end + near) / (near - end), B = 2 * end * near / (near - end), M = new Float32Array(16);
    for (let k = 0; k < 4; k++) { const [p, q, r] = k < 3 ? [x[k], y[k], z[k]] : [-dot(x, eye), -dot(y, eye), -dot(z, eye)]; M[4 * k] = a * p; M[4 * k + 1] = f * q; M[4 * k + 2] = A * r + (k === 3 ? B : 0); M[4 * k + 3] = -r; }
    const way = (p, q, r) => unit([0, 1, 2].map((i) => p * x[i] + q * y[i] + r * z[i]));
    return {
      matrix: M, eye, x, y, z, pixel: high / tall, key: way(-0.55, 0.75, 0.62), fill: way(0.9, 0.1, 0.35),
      at(X, Y, Z) { const w = M[3] * X + M[7] * Y + M[11] * Z + M[15]; return [(1 + (M[0] * X + M[4] * Y + M[8] * Z + M[12]) / w) * wide / 2, (1 - (M[1] * X + M[5] * Y + M[9] * Z + M[13]) / w) * tall / 2, w]; },
    };
  }

  /** The same limbs again on the other side of the body. */
  const both = (list) => [...list, ...list.map((l) => ({ ...l, at: l.at.map(([x, y, z, ...r]) => [x, y, -z, ...r]), way: l.way && [l.way[0], l.way[1], -l.way[2]] }))];

  window.Figurine = { cast, sheet, finer, reach, thread, painter, camera, both };
})();
