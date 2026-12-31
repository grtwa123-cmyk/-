/**
 * One figure per experiment.
 *
 * Each is a small diagram of what the page behind it does, in one ink on a
 * flat ground: the wall's cards, the hub lists and the social card all draw
 * from here, so an experiment looks the same wherever it is listed.
 *
 * Drawn in units, not pixels. `drawMotif` scales the context so that a figure
 * fills x ∈ [-1.5, 1.5] and y ∈ [-1.05, 1.05], and line weights and dots are
 * in the same units, which is what keeps a 100px thumbnail and a 540px card
 * the same drawing rather than one with hairlines and one without.
 *
 * Where the textbook has a curve the figure runs the equation: the decay is
 * 2^-t, the epidemic integrates SIR, the spike integrates Hodgkin–Huxley. A
 * hand-drawn impression of a curve is the one thing this site should not put
 * on its front page.
 */

const TAU = Math.PI * 2;
const LINE = 0.05;
const DIM = 0.5;

/** The handful of strokes every figure is made of. */
function pen(ctx) {
  const p = {
    line(x1, y1, x2, y2) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    },
    path(pts, close) {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (close) ctx.closePath();
      ctx.stroke();
    },
    /** y = f(x) between two ends, as one path so the joins are round. */
    curve(f, x0, x1, n = 72) {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        pts.push([x, f(x)]);
      }
      p.path(pts);
    },
    dot(x, y, r = 0.09) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); },
    ring(x, y, r = 0.09) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); },
    arc(x, y, r, a, b) { ctx.beginPath(); ctx.arc(x, y, r, a, b); ctx.stroke(); },
    oval(x, y, rx, ry, a = 0, b = TAU, tilt = 0) {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, tilt, a, b); ctx.stroke();
    },
    /** An arrowhead at (x, y) pointing along `angle`. */
    head(x, y, angle, size = 0.17) {
      const a = angle + Math.PI;
      p.path([[x + Math.cos(a - 0.5) * size, y + Math.sin(a - 0.5) * size], [x, y],
              [x + Math.cos(a + 0.5) * size, y + Math.sin(a + 0.5) * size]]);
    },
    arrow(x1, y1, x2, y2, size) {
      p.line(x1, y1, x2, y2);
      p.head(x2, y2, Math.atan2(y2 - y1, x2 - x1), size);
    },
    /** The second voice: axes, guides, the thing being compared against. */
    dim(draw) {
      ctx.save(); ctx.globalAlpha *= DIM; draw(); ctx.restore();
    },
    dashed(draw) {
      ctx.save(); ctx.globalAlpha *= DIM; ctx.setLineDash([0.1, 0.1]); draw(); ctx.restore();
    },
    heavy(draw, w = 2) {
      ctx.save(); ctx.lineWidth *= w; draw(); ctx.restore();
    },
    axes(x0 = -1.4, y0 = 0.9, x1 = 1.45, y1 = -0.95) {
      p.dim(() => p.path([[x0, y1], [x0, y0], [x1, y0]]));
    },
  };
  return p;
}

/** Fixed-step integration of a small system, returning every state. */
function run(state, deriv, dt, steps) {
  const out = [state];
  let y = state;
  for (let i = 0; i < steps; i++) {
    const k1 = deriv(y);
    const k2 = deriv(y.map((v, j) => v + (dt / 2) * k1[j]));
    y = y.map((v, j) => v + dt * k2[j]);
    out.push(y);
  }
  return out;
}

/* The page's own zebra from the side it is first seen from, drawn off a run of it. Each ring is a corner and then the way to the next, in hundredths. */
const ZEBRA = {
  outline: "65,-110 1,3 1,12 3,4 2,6 7,9 16,29 10,16 2,4 0,3 -1,4 -3,3 -4,1 -4,-1 -3,-1 -7,-9 -15,-13 -4,-2 -2,-1 -2,1 -2,2 -12,26 -3,20 -1,7 -4,7 -8,10 -2,6 0,29 " +
    "-2,8 -1,12 2,8 3,3 2,7 0,2 -3,2 -5,0 -3,-1 -1,-2 -1,-6 -2,-8 1,-18 -1,-10 -3,-8 -6,-11 -3,12 -1,12 -4,8 -1,12 2,9 2,4 3,8 -1,1 -3,1 -4,0 -4,-1 -1,-2 " +
    "0,-6 -3,-7 2,-26 -1,-12 -4,-13 -3,-4 -23,-2 -10,-1 -5,6 -10,5 -5,6 0,8 2,14 3,10 4,10 0,2 -2,1 -7,0 -2,-1 -1,-1 0,-7 -3,-6 -1,-10 -3,-25 -7,1 -9,5 0,3 " +
    "0,4 1,17 3,11 4,5 1,5 -1,2 -4,1 -4,0 -3,-2 -1,-7 -3,-7 -1,-17 -3,-6 -3,-20 0,-8 2,-37 2,-9 5,-8 3,-4 3,-2 6,-2 9,-4 7,-1 11,0 22,6 9,2 11,-1 15,-7 5,-3 " +
    "5,-6 18,-30 11,-15 4,-4 8,-6 1,-8 1,-4 2,-1 1,1 4,9 3,0 1,-9 2,-2;-99,9 -2,7 0,11 2,14 1,0 2,-2 4,-8 1,-6 -2,-5",
  pale: "46,-104 5,-7 1,2 2,-3 5,3 5,-5 4,2 1,3 -4,2 -2,7 -5,-3;71,-97 -4,0 -1,-2 4,-1;51,-96 6,-1 4,5 12,1 2,3 -3,2 7,5 -6,3 -4,-8 -7,-1 -4,-3 -6,0;50,-83 " +
    "-9,-5 -2,-3 2,-3 3,-1;33,-85 3,0 13,14 9,26 -1,7 6,0 -5,10 -7,1 4,-9 -4,-4 -8,-29 -13,-12;67,-76 -15,-1 -1,-4 4,-2 8,1;26,-75 4,1 8,10 10,41 -5,23 " +
    "-7,15 -8,15 -8,7 3,7 2,13 9,3 -1,8 -5,-2 -5,-5 -8,0 -2,-4 5,-5 -1,-10 -4,-3 9,-7 7,-16 8,-17 4,-20 -7,-38 -12,-11;74,-61 -6,-6 1,-7 6,4;92,-58 -2,0 " +
    "-9,-9 -2,-7 6,1;70,-37 -6,-3 1,-10 -10,-15 1,-6 5,1 2,9 7,6;21,-64 5,4 5,11 3,27 -3,17 -14,35 -10,18 -10,13 -6,1 -2,-5 5,-2 9,-10 8,-17 14,-37 2,-20 " +
    "-2,-17 -3,-7 -6,-7;99,-45 -9,0 -5,-7 -8,-1 0,-7 6,-1 5,7 9,4;15,-53 5,9 1,14 -3,18 -18,47 -9,13 -4,-1 -1,-3 5,-6 9,-20 14,-40 1,-20 -6,-7;79,-29 -4,-4 " +
    "0,-14 3,-2 3,2 1,4;8,-42 2,3 -2,14 -9,28 -15,39 -8,1 -1,-4 13,-26 11,-29 6,-20 -2,-4;91,-42 4,5 -9,15 -4,-3 4,-6 1,-9;106,-36 -6,1 -1,-4 4,-1;-99,2 " +
    "0,-6 9,-13 17,-18 4,-1 1,3 -7,4 -9,10;-1,-36 -5,17 -23,54 -4,6 -6,0 -2,-4 6,-4 0,-5 29,-62;-55,-35 0,4 -12,7 -28,40 -2,0 -3,-4 -9,0 1,-5 11,3 27,-38 " +
    "9,-5 1,-3;-44,-32 0,4 -7,3 -10,12 -20,31 -8,9 -6,1 -2,-5 -13,1 1,-6 11,0 2,4 4,0 31,-45 11,-7 1,-3;-82,-32 0,3 -17,19 -6,-1 1,-4 7,-1 11,-11 " +
    "0,-4;-12,-31 0,4 -12,20 -18,39 -12,3 5,-6 21,-41 11,-13 1,-4;-99,-22 5,-7 4,0 -5,7;-33,-29 0,4 -10,7 -8,10 -19,33 -10,12 -14,4 -4,-4 -13,-1 1,-6 13,0 " +
    "2,5 11,-4 10,-12 19,-32 10,-10 6,-3 1,-3;-22,-28 0,3 -12,12 -21,40 -7,7 -19,14 -14,5 -6,-1 -2,-2 2,-4 7,1 19,-6 14,-17 24,-41 9,-8 1,-3;-109,0 1,-5 6,1 " +
    "-1,5;32,53 -2,-1 -4,-16 8,-7 2,1 -6,5 3,1 1,6;-48,38 -2,5 -12,9 -1,4 -9,3 -8,-2 -1,-4 11,0;-105,44 -2,5 -4,-1 0,-4;10,54 0,13 -13,9 -6,0 -1,-6 12,-4 " +
    "4,-10;-109,56 3,0 1,4 -3,0;-102,60 11,-4 2,4 -1,3 -9,1;-79,66 15,-3 2,4 -1,2 -14,1;16,68 7,1 3,4 1,17 -6,4 1,3 -6,-1 4,-3 1,-16 -1,-3 -4,-2;-105,71 " +
    "15,-1 1,6 -10,2 -5,-2;-60,80 -17,2 -1,-4 16,-2;5,80 0,5 -7,2 -3,5 -7,0 2,-9;-104,86 16,-3 3,5 0,2 -16,1;-75,88 16,-2 3,2 -1,2 -17,0;-9,100 6,0 5,-8 5,2 " +
    "0,3 -7,6;36,97 -6,1 -1,-3 4,-2",
};

const FIGURES = {
  // Two flights off the same muzzle: the parabola, and the one with air in it.
  projectile(p) {
    p.dim(() => p.line(-1.45, 0.9, 1.45, 0.9));
    p.dashed(() => p.curve((x) => 0.9 - 1.62 * (1 - (x / 1.3) ** 2), -1.3, 1.3));
    const vx = 2.6, vy = 6.48, g = 12.96, k = 0.2;
    const pts = run([-1.3, 0, vx, vy], ([, , u, v]) => {
      const s = Math.hypot(u, v);
      return [u, v, -k * s * u, -g - k * s * v];
    }, 0.01, 120).filter(([, y]) => y >= 0).map(([x, y]) => [x, 0.9 - y]);
    p.path(pts);
    const at = pts[Math.floor(pts.length * 0.62)];
    p.dot(at[0], at[1], 0.12);
  },

  // The wave pendulum: a row of slightly different lengths, part-way round.
  pendulum(p) {
    p.heavy(() => p.line(-1.4, -0.92, 1.4, -0.92), 1.5);
    for (let i = 0; i < 8; i++) {
      const x = -1.22 + i * 0.35, L = 1.8 - i * 0.13, a = 0.2 * Math.cos(i * 0.9);
      const bx = x + Math.sin(a) * L, by = -0.92 + Math.cos(a) * L;
      p.dim(() => p.line(x, -0.92, bx, by));
      p.dot(bx, by, 0.1);
    }
  },

  // Two sources, and the wavefronts they throw at a screen.
  wave(p) {
    for (const y of [-0.42, 0.42]) {
      p.dot(-1.2, y, 0.09);
      for (let k = 1; k <= 7; k++) {
        const r = 0.32 * k, a = Math.min(0.8, Math.asin(Math.min(1, 0.58 / r)));
        p.arc(-1.2, y, r, -a, a);
      }
    }
    p.heavy(() => p.line(1.4, -1, 1.4, 1), 1.6);
  },

  // Rings left behind by a source that has since moved on.
  doppler(p) {
    const x = 0.55, v = 0.62;
    for (let k = 1; k <= 5; k++) p.ring(x - v * k * 0.22, 0, k * 0.22);
    p.dot(x, 0, 0.1);
    p.arrow(x + 0.2, 0, 1.45, 0);
  },

  // Newton's own drawing: a mountain, and shots that fall further each time.
  // The last one's ellipse has the Earth at a focus, because that is where it
  // is.
  cannon(p, ctx) {
    const R = 0.42, r0 = 0.6, far = 1.02;
    const c = (far - r0) / 2, b = (far + r0) / 2, a = Math.sqrt(b * b - c * c);
    ctx.save();
    ctx.globalAlpha *= 0.3;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.restore();
    p.ring(0, 0, R);
    p.path([[-0.11, -R], [0, -r0], [0.11, -R]]);
    p.curve((x) => -r0 + x * x * 1.9, 0, 0.36);
    p.dashed(() => p.ring(0, 0, r0));
    p.oval(0, c, a, b);
    p.dot(Math.cos(0.5) * a, c + Math.sin(0.5) * b, 0.1);
  },

  // Kepler: the star sits at a focus, and equal areas go in equal times.
  orbit(p, ctx) {
    const a = 1.35, e = 0.55, b = a * Math.sqrt(1 - e * e), c = a * e;
    p.oval(0, 0, a, b);
    ctx.save();
    ctx.globalAlpha *= 0.28;
    for (const [from, to] of [[2.45, 3.05], [-0.26, 0.02]]) {
      ctx.beginPath();
      ctx.moveTo(-c, 0);
      ctx.ellipse(0, 0, a, b, 0, from, to);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    p.dot(-c, 0, 0.17);
    p.dot(Math.cos(-0.26) * a, Math.sin(-0.26) * b, 0.1);
  },

  // An egg, a floor, and the same impulse spent two ways.
  impact(p, ctx) {
    ctx.beginPath();
    ctx.ellipse(-1.02, -0.36, 0.25, 0.33, 0, 0, TAU);
    ctx.fill();
    p.dim(() => {
      p.line(-1.17, -0.98, -1.17, -0.8);
      p.line(-0.87, -0.98, -0.87, -0.8);
      p.line(-1.02, -1.04, -1.02, -0.82);
    });
    p.heavy(() => p.line(-1.45, 0.42, -0.58, 0.42), 1.5);
    p.axes(-0.32, 0.9, 1.45, -0.95);
    const bump = (m, w, h) => p.curve((x) => 0.9 - h * Math.exp(-(((x - m) / w) ** 2)), -0.28, 1.4);
    bump(0.12, 0.13, 1.7);
    p.dim(() => bump(0.72, 0.36, 0.614));
  },

  dna(p) {
    const y = (x, ph) => 0.62 * Math.sin((x + 1.4) * 2.7 + ph);
    p.dim(() => {
      for (let i = 0; i < 11; i++) {
        const x = -1.3 + i * 0.26;
        if (Math.abs(y(x, 0) - y(x, Math.PI)) > 0.3) p.line(x, y(x, 0), x, y(x, Math.PI));
      }
    });
    p.curve((x) => y(x, 0), -1.45, 1.45);
    p.curve((x) => y(x, Math.PI), -1.45, 1.45);
  },

  solarsystem(p) {
    const tilt = 0.34;
    [0.5, 0.82, 1.14, 1.45].forEach((r, k) => {
      p.dim(() => p.oval(0, 0, r, r * tilt));
      const a = [2.6, 0.7, 3.9, 5.6][k];
      p.dot(Math.cos(a) * r, Math.sin(a) * r * tilt, [0.06, 0.08, 0.12, 0.1][k]);
    });
    p.dot(0, 0, 0.21);
    const a = 5.6;
    p.oval(Math.cos(a) * 1.45, Math.sin(a) * 1.45 * tilt, 0.22, 0.06, 0, TAU, -0.35);
  },

  // The shadow, the disc in front of it, and the far side of the disc bent up
  // over the top by the hole's own gravity.
  blackhole(p, ctx) {
    ctx.save();
    ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.arc(0, 0, 0.56, 0, TAU); ctx.fill();
    ctx.restore();
    p.heavy(() => p.arc(0, 0, 0.66, Math.PI * 1.03, TAU - Math.PI * 0.03), 2.2);
    p.dim(() => p.arc(0, 0, 0.6, 0.1 * Math.PI, 0.9 * Math.PI));
    p.heavy(() => p.oval(0, 0, 1.4, 0.2, -0.32, Math.PI + 0.32), 2.2);
  },

  // A lattice, with one electron loose in it and the hole it left going the
  // other way.
  semi(p) {
    p.dim(() => {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        const x = -1.24 + i * 0.62, y = -0.62 + j * 0.62;
        p.ring(x, y, 0.09);
        if (i < 4) p.line(x + 0.12, y, x + 0.5, y);
        if (j < 2) p.line(x, y + 0.12, x, y + 0.5);
      }
    });
    p.dot(-0.62, -0.31, 0.15);
    p.arrow(-0.42, -0.31, 0.14, -0.31);
    p.ring(0.62, 0.31, 0.14);
    p.arrow(0.44, 0.31, -0.12, 0.31);
  },

  diode(p, ctx) {
    p.line(-1.45, 0, 1.45, 0);
    ctx.beginPath();
    ctx.moveTo(-0.55, -0.68); ctx.lineTo(0.5, 0); ctx.lineTo(-0.55, 0.68);
    ctx.closePath(); ctx.fill();
    p.heavy(() => p.line(0.5, -0.72, 0.5, 0.72), 1.7);
  },

  refraction(p, ctx) {
    ctx.save();
    ctx.globalAlpha *= 0.16;
    ctx.fillRect(-1.5, 0, 3, 1.05);
    ctx.restore();
    p.line(-1.5, 0, 1.5, 0);
    p.dashed(() => p.line(0, -1.02, 0, 1.02));
    const i = 0.82, t = Math.asin(Math.sin(i) / 1.5);     // Snell, n = 1.5
    p.line(-Math.sin(i) * 1.32, -Math.cos(i) * 1.32, 0, 0);
    p.head(-Math.sin(i) * 0.56, -Math.cos(i) * 0.56, Math.PI / 2 - i);
    p.arrow(0, 0, Math.sin(t) * 1.12, Math.cos(t) * 1.12);
    p.dim(() => p.line(0, 0, Math.sin(i) * 1.32, -Math.cos(i) * 1.32));
  },

  // A bar magnet turning inside a coil.
  generator(p, ctx) {
    for (const x of [-0.84, -0.28, 0.28, 0.84]) p.oval(x, 0, 0.24, 0.92);
    p.path([[-0.84, 0.92], [-1.45, 0.92]]);
    p.path([[0.84, 0.92], [1.45, 0.92]]);
    ctx.save();
    ctx.rotate(-0.36);
    ctx.fillRect(-0.72, -0.2, 0.72, 0.4);
    ctx.strokeRect(0, -0.2, 0.72, 0.4);
    ctx.restore();
  },

  photoelectric(p) {
    p.heavy(() => p.line(-0.2, -1, -0.2, 1), 2.4);
    for (const y of [-0.55, 0.05, 0.65]) {
      p.curve((x) => y + 0.11 * Math.sin((x + 1.45) * 14), -1.45, -0.6, 60);
      p.head(-0.42, y, 0);
    }
    for (const [x, y] of [[0.5, -0.72], [1.25, -0.3], [0.72, 0.14], [1.18, 0.72]]) p.dot(x, y, 0.09);
    p.dim(() => {
      p.line(-0.05, -0.42, 0.36, -0.65); p.line(-0.05, -0.1, 1.08, -0.27);
      p.line(-0.05, 0.05, 0.56, 0.13); p.line(-0.05, 0.28, 1.03, 0.67);
    });
  },

  circuit(p) {
    p.path([[-1.25, -0.2], [-1.25, -0.72], [-0.55, -0.72], [-0.44, -0.98], [-0.24, -0.46],
            [-0.02, -0.98], [0.18, -0.46], [0.4, -0.98], [0.5, -0.72], [1.25, -0.72],
            [1.25, 0.82], [-1.25, 0.82], [-1.25, 0.06]]);
    p.line(-1.48, -0.2, -1.02, -0.2);
    p.heavy(() => p.line(-1.38, 0.06, -1.12, 0.06), 1.8);
    for (const x of [-0.55, 0.1, 0.75]) p.dot(x, 0.82, 0.09);
  },

  // Two slits: the fringes, and the single-slit envelope that holds them.
  diffraction(p) {
    const sinc = (v) => (Math.abs(v) < 1e-6 ? 1 : Math.sin(v) / v);
    const env = (x) => sinc(x * 2.35) ** 2;
    p.dim(() => p.line(-1.45, 0.9, 1.45, 0.9));
    p.dashed(() => p.curve((x) => 0.9 - 1.75 * env(x), -1.45, 1.45));
    p.curve((x) => 0.9 - 1.75 * env(x) * Math.cos(x * 9.6) ** 2, -1.45, 1.45, 260);
  },

  // Parallel in and through the far focus; through the centre and straight on.
  // Where they cross is the image.
  lens(p) {
    p.dim(() => p.line(-1.5, 0, 1.5, 0));
    p.oval(0, 0, 0.17, 1.02);
    const f = 0.55, u = 1.25, h = 0.62, v = (u * f) / (u - f), hi = (h * v) / u;
    p.heavy(() => { p.line(-u, 0, -u, -h); p.line(v, 0, v, hi); }, 1.6);
    p.line(-u, -h, 0, -h); p.line(0, -h, 1.42, -h + (1.42 * h) / f);
    p.line(-u, -h, 1.42, (1.42 * h) / u);
    p.dot(f, 0, 0.06); p.dot(-f, 0, 0.06);
  },

  resonance(p) {
    const z = 0.13, A = (r) => 1 / Math.hypot(1 - r * r, 2 * z * r);
    const rp = Math.sqrt(1 - 2 * z * z), top = A(rp);
    const X = (r) => -1.4 + r * 1.12;
    p.axes();
    p.dashed(() => p.line(X(1), 0.9, X(1), -0.95));
    p.curve((x) => 0.9 - (1.75 * A((x + 1.4) / 1.12)) / top, -1.4, 1.45, 120);
    p.dot(X(rp), 0.9 - 1.75, 0.09);
  },

  solar(p) {
    [0.42, 0.7, 0.98].forEach((r, k) => {
      p.dim(() => p.ring(0, 0, r));
      const a = [0.9, 3.9, 5.7][k];
      p.dot(Math.cos(a) * r, Math.sin(a) * r, [0.07, 0.09, 0.12][k]);
    });
    p.dot(0, 0, 0.18);
    p.ring(1.32, 0.72, 0.13);
    p.dashed(() => p.line(0.94, -0.5, 1.26, 0.52));
  },

  // Benzene, ball and stick.
  molecule(p) {
    const at = (k, r) => [Math.sin((k * TAU) / 6) * r, -Math.cos((k * TAU) / 6) * r];
    for (let k = 0; k < 6; k++) {
      const [x, y] = at(k, 0.56), [x2, y2] = at(k + 1, 0.56);
      const [hx, hy] = at(k, 0.88), [ox, oy] = at(k, 0.96);
      p.line(x, y, x2, y2);
      if (k % 2 === 0) p.line(x * 0.76, y * 0.76, x2 * 0.76, y2 * 0.76);
      p.line(x, y, hx, hy);
      p.dot(x, y, 0.13);
      p.dot(ox, oy, 0.075);
    }
  },

  // One unit cell, with the atom in the middle of it.
  crystal(p) {
    const q = [[-0.8, -0.4], [0.35, -0.4], [0.35, 0.75], [-0.8, 0.75]];
    const back = q.map(([x, y]) => [x + 0.5, y - 0.4]);
    p.dim(() => {
      p.path(back, true);
      q.forEach(([x, y], i) => p.line(x, y, back[i][0], back[i][1]));
    });
    p.path(q, true);
    for (const [x, y] of back) p.dot(x, y, 0.09);
    for (const [x, y] of q) p.dot(x, y, 0.13);
    p.dot(0.02, -0.02, 0.13);
  },

  titration(p, ctx) {
    p.path([[-0.14, -1.05], [-0.14, -0.6], [0, -0.42], [0.14, -0.6], [0.14, -1.05]]);
    p.dim(() => p.line(-0.14, -0.86, 0.14, -0.86));
    p.dot(0, -0.24, 0.06);
    ctx.save();
    ctx.globalAlpha *= 0.34;
    ctx.beginPath();
    ctx.moveTo(-0.46, 0.56); ctx.lineTo(0.46, 0.56); ctx.lineTo(0.74, 1); ctx.lineTo(-0.74, 1);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    p.path([[-0.22, -0.08], [-0.22, 0.2], [-0.74, 1], [0.74, 1], [0.22, 0.2], [0.22, -0.08]]);
    p.line(-0.32, -0.08, 0.32, -0.08);
  },

  gas(p) {
    p.path([[0.95, -0.72], [-1.35, -0.72], [-1.35, 0.72], [0.95, 0.72]]);
    p.heavy(() => p.line(0.42, -0.62, 0.42, 0.62), 2.6);
    p.line(0.42, 0, 1.4, 0);
    p.heavy(() => p.line(1.4, -0.26, 1.4, 0.26), 1.6);
    for (const [x, y] of [[-1.05, -0.4], [-0.62, 0.02], [-0.98, 0.42], [-0.2, -0.36], [-0.16, 0.4],
                          [0.12, 0.02]]) p.dot(x, y, 0.09);
  },

  decay(p) {
    const T = 0.78, N = (x) => 0.9 - 1.75 * 2 ** (-(x + 1.4) / T);
    p.axes();
    p.curve(N, -1.4, 1.45);
    for (let k = 1; k <= 3; k++) {
      const x = -1.4 + k * T;
      if (k < 3) p.dashed(() => p.path([[-1.4, N(x)], [x, N(x)], [x, 0.9]]));
      p.dot(x, N(x), 0.09);
    }
  },

  electrolysis(p) {
    p.path([[-1.05, -0.42], [-1.05, 0.95], [1.05, 0.95], [1.05, -0.42]]);
    p.dim(() => p.line(-1.05, -0.2, 1.05, -0.2));
    p.path([[-0.48, 0], [-0.48, -0.95], [0.48, -0.95], [0.48, 0]]);
    p.heavy(() => { p.line(-0.48, 0, -0.48, 0.72); p.line(0.48, 0, 0.48, 0.72); }, 2.2);
    // Two of hydrogen for every one of oxygen.
    for (const [x, y] of [[-0.7, 0.56], [-0.72, 0.24], [-0.68, -0.04], [-0.26, 0.42], [-0.28, 0.1],
                          [-0.24, 0.68]]) p.dot(x, y, 0.06);
    for (const [x, y] of [[0.7, 0.4], [0.72, 0.06], [0.26, 0.58]]) p.dot(x, y, 0.06);
  },

  redox(p) {
    for (const s of [-1, 1]) {
      const a = s * 0.22, b = s * 1.14;
      p.path([[a, -0.18], [a, 0.95], [b, 0.95], [b, -0.18]]);
      p.dim(() => p.line(a, 0.08, b, 0.08));
      p.heavy(() => p.line((a + b) / 2, -0.5, (a + b) / 2, 0.68), 2.2);
    }
    p.path([[-0.68, -0.5], [-0.68, -0.95], [0.68, -0.95], [0.68, -0.5]]);
    p.path([[-0.42, 0.4], [-0.42, -0.36], [0.42, -0.36], [0.42, 0.4]]);
    p.dot(0, -0.95, 0.09);
  },

  // The barrier a collision has to clear.
  kinetics(p) {
    const E = (x) => 0.42 + 0.34 / (1 + Math.exp(-6 * x)) - 1.28 * Math.exp(-((x / 0.42) ** 2));
    p.axes();
    p.curve(E, -1.2, 1.3);
    p.dashed(() => { p.line(-0.9, 0.42, 0.05, 0.42); });
    p.arrow(0, 0.36, 0, E(0) + 0.14);
    p.dot(-1.02, 0.24, 0.11); p.ring(-0.76, 0.24, 0.1);
    p.dot(0.92, 0.58, 0.11); p.ring(1.14, 0.58, 0.1);
  },

  atom(p) {
    for (const t of [-0.55, 0.55, Math.PI / 2]) p.oval(0, 0, 1.2, 0.42, 0, TAU, t);
    for (const [t, a] of [[-0.55, 0.4], [0.55, 2.8], [Math.PI / 2, 5.9]]) {
      const x = 1.2 * Math.cos(a), y = 0.42 * Math.sin(a);
      p.dot(x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t), 0.09);
    }
    p.dot(0, 0, 0.18);
  },

  // Hydrogen's levels at -1/n², and the visible lines that fall between them.
  spectra(p) {
    const y = (n) => 0.95 - 1.9 * (1 - 1 / (n * n));
    for (let n = 1; n <= 6; n++) p.line(-1.45, y(n), -0.45, y(n));
    [3, 4, 5].forEach((n, i) => p.arrow(-1.22 + i * 0.27, y(n), -1.22 + i * 0.27, y(2) - 0.04, 0.12));
    // Balmer wavelengths, 410 to 656 nm, spaced as they are measured.
    for (const [nm, w] of [[656.3, 2.4], [486.1, 1.8], [434, 1.3], [410.2, 1]]) {
      const x = -0.05 + ((nm - 400) / 262) * 1.4;
      p.heavy(() => p.line(x, -0.95, x, 0.95), w);
    }
  },

  // Volterra's equations, run: the prey leads and the predator follows.
  lotka(p) {
    const pts = run([2.2, 0.6], ([x, y]) => [x * (1 - y), y * (x - 1)], 0.05, 290);
    const X = (i) => -1.4 + (i / 290) * 2.85, Y = (v) => 0.9 - v * 0.62;
    p.axes();
    p.path(pts.map(([x], i) => [X(i), Y(x)]));
    p.dim(() => p.path(pts.map(([, y], i) => [X(i), Y(y)])));
  },

  // Kermack and McKendrick's three curves at R₀ = 3.
  epidemic(p) {
    const pts = run([0.995, 0.005, 0], ([s, i]) => [-3 * s * i, 3 * s * i - i, i], 0.05, 240);
    const X = (i) => -1.4 + (i / 240) * 2.85, Y = (v) => 0.9 - v * 1.75;
    p.axes();
    p.dim(() => {
      p.path(pts.map(([s], i) => [X(i), Y(s)]));
      p.path(pts.map(([, , r], i) => [X(i), Y(r)]));
    });
    p.heavy(() => p.path(pts.map(([, v], i) => [X(i), Y(v)])), 1.5);
  },

  // Copy number across cells: wider than the Poisson of the same mean.
  expression(p, ctx) {
    const h = [0.1, 0.34, 0.66, 0.9, 0.98, 0.86, 0.66, 0.46, 0.3, 0.18, 0.1];
    const w = 2.7 / h.length;
    ctx.save();
    ctx.globalAlpha *= 0.42;
    h.forEach((v, i) => ctx.fillRect(-1.35 + i * w + 0.025, 0.9 - v * 1.35, w - 0.05, v * 1.35));
    ctx.restore();
    p.dim(() => p.line(-1.45, 0.9, 1.45, 0.9));
    p.curve((x) => 0.9 - 1.75 * Math.exp(-(((x + 0.22) / 0.42) ** 2)), -1.35, 1.35);
  },

  diffusion(p) {
    p.path([[-1.35, -0.85], [1.35, -0.85], [1.35, 0.85], [-1.35, 0.85]], true);
    p.heavy(() => { p.line(0, -0.85, 0, -0.24); p.line(0, 0.24, 0, 0.85); }, 1.8);
    for (const [x, y] of [[-1.08, -0.55], [-0.62, -0.62], [-0.86, -0.18], [-0.34, -0.3], [-1.12, 0.2],
                          [-0.6, 0.24], [-0.94, 0.58], [-0.36, 0.6], [0.02, 0.02],
                          [0.56, -0.4], [0.98, 0.34]]) p.dot(x, y, 0.08);
  },

  // Runs and tumbles, up a gradient the cell cannot see all of at once.
  chemotaxis(p) {
    p.dim(() => { for (let i = 0; i < 5; i++) p.line(1.42 - i * i * 0.13, -1, 1.42 - i * i * 0.13, 1); });
    const pts = [[-1.4, 0.62], [-0.78, 0.18], [-0.98, -0.42], [-0.12, -0.6], [0.06, 0.12],
                 [-0.24, 0.62], [0.62, 0.3], [1.12, -0.3]];
    p.path(pts);
    for (const [x, y] of pts.slice(1, -1)) p.dot(x, y, 0.06);
    p.dot(1.12, -0.3, 0.13);
  },

  coalescent(p) {
    const leaf = [-1.3, -0.72, -0.05, 0.55, 1.25];
    const y0 = 0.92, a = 0.42, b = 0.1, c = -0.34, d = -0.92;
    const join = (x1, y1, x2, y2, y) => {
      p.path([[x1, y1], [x1, y], [x2, y], [x2, y2]]);
      return (x1 + x2) / 2;
    };
    const m1 = join(leaf[2], y0, leaf[3], y0, a);
    const m2 = join(leaf[0], y0, leaf[1], y0, b);
    const m3 = join(m1, a, leaf[4], y0, c);
    const m4 = join(m2, b, m3, c, d + 0.24);
    p.line(m4, d + 0.24, m4, d);
    for (const x of leaf) p.dot(x, y0, 0.09);
    for (const [x, y] of [[m1, a], [m2, b], [m3, c], [m4, d + 0.24]]) p.dot(x, y, 0.06);
  },

  // The sweep an infinite population makes, and one that is not infinite.
  selection(p) {
    const f = (x) => 0.9 - 1.75 / (1 + Math.exp(-4.2 * x));
    p.axes();
    p.dashed(() => p.curve(f, -1.4, 1.45));
    const wob = [0, 0.05, -0.03, 0.09, 0.2, 0.12, 0.26, 0.1, -0.12, 0.05, -0.15, -0.02, 0.1, 0.03, 0.06, 0, 0];
    p.path(wob.map((w, i) => { const x = -1.4 + (i / 16) * 2.85; return [x, Math.min(0.9, f(x) + w)]; }));
  },

  enzyme(p) {
    const Km = 0.55, X = (S) => -1.4 + S, V = (S) => 0.9 - (1.75 * S) / (Km + S);
    p.axes();
    p.curve((x) => V(x + 1.4), -1.4, 1.45);
    p.dashed(() => { p.line(-1.4, -0.85, 1.45, -0.85); p.path([[-1.4, V(Km)], [X(Km), V(Km)], [X(Km), 0.9]]); });
    p.dot(X(Km), V(Km), 0.09);
  },

  // The same Hodgkin–Huxley equations the page integrates, run here, so the
  // figure is a spike rather than a drawing of one.
  neuron(p) {
    const ex = (V, c, k) => (Math.abs(V + c) < 1e-6 ? 1 : (V + c) / k / (1 - Math.exp(-(V + c) / k)));
    let V = -65, m = 0.053, h = 0.596, n = 0.318;
    const pts = [], dt = 0.01;
    for (let i = 0; i < 2200; i++) {
      const I = i * dt < 0.5 ? 25 : 0;
      const am = ex(V, 40, 10), bm = 4 * Math.exp(-(V + 65) / 18);
      const ah = 0.07 * Math.exp(-(V + 65) / 20), bh = 1 / (1 + Math.exp(-(V + 35) / 10));
      const an = 0.1 * ex(V, 55, 10), bn = 0.125 * Math.exp(-(V + 65) / 80);
      const dV = I - 120 * m ** 3 * h * (V - 50) - 36 * n ** 4 * (V + 77) - 0.3 * (V + 54.387);
      m += (am * (1 - m) - bm * m) * dt;
      h += (ah * (1 - h) - bh * h) * dt;
      n += (an * (1 - n) - bn * n) * dt;
      V += dV * dt;
      if (i % 10 === 0) pts.push([-1.4 + (i / 2200) * 2.85, 0.75 - ((V + 80) / 125) * 1.6]);
    }
    p.axes();
    p.dashed(() => p.line(-1.4, 0.75 - (15 / 125) * 1.6, 1.45, 0.75 - (15 / 125) * 1.6));
    p.path(pts);
  },

  // A front that keeps its speed as it goes round a hole is the involute of the
  // hole, which Wiener and Rosenblueth found in 1946, thinking of the heart.
  heart(p) {
    const R = 0.17, front = (from) => {
      let run = [];
      for (let a = 0; a < 11; a += 0.05) {
        const x = R * (Math.cos(a + from) + a * Math.sin(a + from)), y = R * (Math.sin(a + from) - a * Math.cos(a + from));
        if (Math.abs(x) <= 1.45 && Math.abs(y) <= 1) run.push([x, y]);
        else if (run.length) { p.path(run); run = []; }
      }
      if (run.length) p.path(run);
    };
    p.ring(0, 0, R);
    front(0.4);
    p.dashed(() => front(3.1));
  },

  // Pale where the gel of the page is pale once its stripes have settled.
  turing(p, ctx) {
    const trace = (rings) => {
      ctx.beginPath();
      for (const ring of rings.split(";")) {
        let x = 0, y = 0;
        const c = ring.split(" ").map((d) => { const [a, b] = d.split(",").map(Number); return [(x += a) / 100, (y += b) / 100]; });
        const middle = (i) => [0, 1].map((q) => (c[i % c.length][q] + c[(i + 1) % c.length][q]) / 2);
        ctx.moveTo(...middle(0));
        for (let i = 1; i <= c.length; i++) ctx.quadraticCurveTo(...c[i % c.length], ...middle(i));
        ctx.closePath();
      }
    };
    ctx.save();
    trace(ZEBRA.outline); ctx.clip("evenodd");
    trace(ZEBRA.pale); ctx.fill("evenodd");
    ctx.restore();
    p.dim(() => { ctx.lineWidth *= 0.4; trace(ZEBRA.outline); ctx.stroke(); });
  },
  equilibrium(p) {
    p.dot(-1.3, -0.24, 0.14); p.ring(-1.3, 0.24, 0.13);
    p.dot(1.2, 0, 0.14); p.ring(1.46, 0, 0.13);
    p.arrow(-0.92, -0.2, 0.86, -0.2, 0.24);
    p.arrow(0.86, 0.2, -0.92, 0.2, 0.24);
  },

  standing(p) {
    p.heavy(() => { p.line(-1.35, -0.95, -1.35, 0.95); p.line(1.35, -0.95, 1.35, 0.95); }, 1.7);
    const mode = (n, a) => p.curve((x) => a * Math.sin((Math.PI * n * (x + 1.35)) / 2.7), -1.35, 1.35, 120);
    p.dim(() => { mode(1, -0.8); mode(1, 0.8); });
    mode(3, -0.62);
    for (const x of [-0.45, 0.45]) p.dot(x, 0, 0.08);
  },

  reactor(p, ctx) {
    const w = 0.84, top = -0.86, bot = 1.02;
    ctx.beginPath();
    ctx.moveTo(-w, -0.5);
    ctx.quadraticCurveTo(-w, top, -0.4, top); ctx.lineTo(0.4, top);
    ctx.quadraticCurveTo(w, top, w, -0.5); ctx.lineTo(w, 0.62);
    ctx.quadraticCurveTo(w, bot, 0.36, bot); ctx.lineTo(-0.36, bot);
    ctx.quadraticCurveTo(-w, bot, -w, 0.62);
    ctx.closePath(); ctx.stroke();
    p.dashed(() => p.line(-w, -0.4, w, -0.4));
    p.dim(() => { for (let i = 0; i < 6; i++) p.line(-0.5 + i * 0.2, 0.02, -0.5 + i * 0.2, 0.66); });
    p.heavy(() => { for (const x of [-0.4, 0, 0.4]) p.line(x, -1.05, x, 0.26); }, 1.7);
  },

  // The same particles twice. Only the temperature is different.
  phases(p) {
    [-0.62, 0, 0.62].forEach((y, r) => {
      for (let c = 0; c < 3; c++) p.dot(-1.3 + c * 0.42 + (r % 2) * 0.21, y, 0.17);
    });
    p.dashed(() => p.line(0.06, -1, 0.06, 1));
    for (const [x, y] of [[0.42, -0.72], [1.02, -0.42], [0.46, 0.1], [1.3, 0.24], [0.78, 0.76],
                          [1.32, -0.88]]) p.ring(x, y, 0.15);
  },
};

/** Every figure there is, for the callers that check one exists. */
export const MOTIFS = Object.freeze(Object.keys(FIGURES));

/**
 * Draw one figure centred on (cx, cy). `s` is its half-height, near enough:
 * the drawing spans three of them across and two down.
 */
export function drawMotif(ctx, kind, cx, cy, s, ink = "#ffffff") {
  const figure = FIGURES[kind];
  if (!figure) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = LINE;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  figure(pen(ctx), ctx);
  ctx.restore();
}

/** Fit a figure to a canvas already laid out on the page, at its own pixels. */
export function drawPlate(canvas, kind) {
  const box = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(box.width * dpr);
  canvas.height = Math.round(box.height * dpr);
  // Three units by two, with a margin of the figure's own around it.
  drawMotif(canvas.getContext("2d"), kind, canvas.width / 2, canvas.height / 2,
    Math.min(canvas.width / 3.7, canvas.height / 2.7));
}
