/* What there is to try on the double-slit page. See assets/try.js. */
tryIt(({ num, near, trend, times }) => {
  const spacing = () => num("out-spacing");
  const mm = (w) => `${w.toFixed(1)} mm`;

  return [
    {
      ask: "tryDiffClose",
      pick: ["tryHalf", "trySame", times(2)],
      runs: [{ set: { sep: 200 } }, { set: { sep: 100 } }],
      read: spacing,
      show: mm,
      say: ([a, b]) => near(b / a, [1 / 2, 1, 2]),
      tell: "tryDiffCloseWhy",
    },
    {
      ask: "tryDiffPhotons",
      pick: ["tryDiffTwoLines", "tryDiffEven", "tryDiffFringes"],
      runs: [{ name: "tryDiffPhotonsRun", set: { "photons-on": true, rate: 4000 } }],
      // Three thousand marks on the screen, and how many of them are within a
      // seventh of a fringe of where it is brightest, and of where it is dark.
      read: () => {
        const ys = __diff.photonYs(), gap = spacing() / 1000;
        if (ys.length < 3000) return null;
        const off = ys.map((y) => Math.abs(y / gap)).filter((q) => q < 3.5).map((q) => Math.abs(q - Math.round(q)));
        return { bright: off.filter((q) => q < 0.14).length, dark: off.filter((q) => q > 0.36).length,
                 behind: ys.filter((y) => Math.abs(y) < 0.05 * gap).length / ys.length };
      },
      show: ({ bright, dark }) => `${bright} / ${dark}`,
      say: ([{ bright, dark, behind }]) => (behind > 0.9 ? 0 : dark > 0.7 * bright ? 1 : 2),
      tell: "tryDiffPhotonsWhy",
      fill: ([{ bright, dark }]) => ({ a: bright, b: dark }),
    },
    {
      ask: "tryDiffMany",
      pick: ["tryNarrower", "trySame", "tryWider"],
      runs: [{ set: { slits: 2 } }, { set: { slits: 8 } }],
      read: spacing,
      show: mm,
      say: ([a, b]) => trend(a, b, 0.05 * a),
      tell: "tryDiffManyWhy",
    },
  ];
});
