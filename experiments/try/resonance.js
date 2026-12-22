/* What there is to try on the resonance page. See assets/try.js. */
tryIt(({ num, dial, near, times }) => {
  // What is left over from starting still sits on top of the swing for a while,
  // and the page does not call the motion settled before a thousandth of it.
  const settled = (part = 0.999) => __res.state().settled > part;
  const swing = () => (settled() ? num("out-measured") : null);
  const reach = (a) => `${a.toFixed(2)}×`;

  return [
    {
      ask: "tryResDamp",
      pick: ["trySame", times(2), times(4)],
      runs: [0.2, 0.1].map((zeta) => ({ set: { zeta, natural: 2 }, go: "tune-btn" })),
      read: swing,
      show: reach,
      say: ([a, b]) => near(b / a, [1, 2, 4]),
      tell: "tryResDampWhy",
    },
    {
      ask: "tryResFast",
      pick: ["tryResTogether", "tryResQuarter", "tryResAgainst"],
      runs: [0.2, 4].map((drive) => ({ set: { drive, zeta: 0.3 } })),
      read: () => (settled() ? Math.abs(__res.state().measPhi) * 180 / Math.PI : null),
      show: (a) => `${a.toFixed(0)}°`,
      say: ([, a]) => (a < 45 ? 0 : a < 135 ? 1 : 2),
      tell: "tryResFastWhy",
    },
    {
      ask: "tryResAim",
      from: { set: { natural: 2, drive: 1 } },
      read: () => (settled(0.97) ? { a: num("out-measured"), f: dial("drive") } : null),
      show: ({ a }) => reach(a),
      aim: () => "> 3.00×",
      goal: ({ a }) => a > 3,
      way: { keep: true, set: { natural: 2, drive: 1.95 } },
      tell: "tryResAimWhy",
      fill: ([{ f }]) => ({ f }),
    },
  ];
});
