/* What there is to try on the diffusion page. See assets/try.js. */
tryIt(({ near, times }) => [
  {
    ask: "tryDiffuEven",
    pick: ["tryDiffuStop", "tryDiffuBoth", "tryDiffuOneWay"],
    runs: [{ name: "tryDiffuEvenRun", set: { share: 50, count: 800, speed: 8 } }],
    read: () => { const s = __diffusion.read(); return s.t > 25 ? { right: s.lr / s.t, left: s.rl / s.t } : null; },
    show: ({ right, left }) => `${right.toFixed(0)} / ${left.toFixed(0)}`,
    say: ([{ right, left }]) => (right + left < 1 ? 0 : Math.abs(right - left) < 0.15 * (right + left) ? 1 : 2),
    tell: "tryDiffuEvenWhy",
    fill: ([{ right, left }]) => ({ a: right.toFixed(0), b: left.toFixed(0) }),
  },
  {
    ask: "tryDiffuStep",
    pick: [times(2), times(4), times(8)],
    runs: [4, 8].map((step) => ({ set: { step, count: 800, speed: 1 } })),
    // Early, before the walls have turned many of them back.
    read: () => { const s = __diffusion.read(); return s.t >= 0.7 ? s.D : null; },
    show: (D) => D.toFixed(0),
    say: ([a, b]) => near(b / a, [2, 4, 8]),
    tell: "tryDiffuStepWhy",
  },
]);
