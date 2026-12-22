/* What there is to try on the black hole page. See assets/try.js. */
tryIt(({ near, trend, times }) => [
  {
    ask: "tryHoleShadow",
    pick: [times(1.4), times(2), times(4)],
    // From the same place both times: a reader may have moved in closer.
    runs: [0.7, 1.4].map((mass) => ({ set: { "ui-mass": mass }, go: () => __bh.setDist(30) })),
    read: () => __bh.shadow(),
    show: (a) => `${a.toFixed(1)}°`,
    say: ([a, b]) => near(b / a, [Math.SQRT2, 2, 4]),
    tell: "tryHoleShadowWhy",
  },
  {
    ask: "tryHoleSide",
    pick: ["tryHoleAway", "tryHoleSame", "tryHoleTowards"],
    runs: [
      { name: "tryHoleAwaySide", go: () => __bh.setDist(30) },
      { name: "tryHoleTowardsSide", go: () => __bh.setDist(30) },
    ],
    read: (k) => 100 * (k ? __bh.sides().towards : __bh.sides().away),
    show: (v) => `${v.toFixed(0)} %`,
    say: ([a, b]) => trend(a, b, 0.1 * a),
    tell: "tryHoleSideWhy",
  },
]);
