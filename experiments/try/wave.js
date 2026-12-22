/* What there is to try on the wave interference page. See assets/try.js. */
tryIt(({ num, trend }) => [
  {
    ask: "tryWaveClose",
    pick: ["tryNarrower", "trySame", "tryWider"],
    runs: [200, 100].map((spacing) => ({ set: { spacing } })),
    read: () => num("out-fringe"),
    show: (w) => `${w.toFixed(0)} px`,
    say: ([a, b]) => trend(a, b, 5),
    tell: "tryWaveCloseWhy",
  },
  {
    ask: "tryWaveOpposite",
    pick: ["tryWaveDark", "trySame", "tryWaveBrighter"],
    runs: [0, 180].map((phase) => ({ set: { phase } })),
    // How bright the middle of the screen is, against the brightest place on it.
    read: () => {
      const { ys, is } = __wave.measure(__wave.params()).scan;
      const middle = ys.reduce((best, y, i) => (Math.abs(y) < Math.abs(ys[best]) ? i : best), 0);
      return is[middle] / Math.max(...is);
    },
    show: (f) => `${(100 * f).toFixed(0)} %`,
    say: ([a, b]) => trend(a, b, 0.1),
    tell: "tryWaveOppositeWhy",
  },
]);
