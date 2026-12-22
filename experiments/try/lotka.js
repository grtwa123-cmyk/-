/* What there is to try on the predators and prey page. See assets/try.js. */
tryIt(({ t }) => {
  // Averages over one whole cycle, which is what the page itself reports.
  const cycle = () => { const c = __lotka.cycle(); return c.cycles >= 1 ? { x: c.meanX, y: c.meanY, lag: c.lag } : null; };

  return [
    {
      ask: "tryPreyMore",
      pick: ["tryPreyOnly", "tryPredatorsOnly", "tryPreyBoth"],
      runs: [0.8, 1.6].map((alpha) => ({ set: { alpha, rate: 4 } })),
      read: cycle,
      show: ({ x, y }) => t("tryPreyMeans", { a: x.toFixed(1), b: y.toFixed(1) }),
      say: ([a, b]) => { const x = b.x > 1.2 * a.x, y = b.y > 1.2 * a.y; return x && y ? 2 : x ? 0 : y ? 1 : -1; },
      tell: "tryPreyMoreWhy",
    },
    {
      ask: "tryPreyPeak",
      pick: ["tryPreyBefore", "tryPreyTogether", "tryPreyAfter"],
      runs: [{ name: "tryPreyCycle", set: { rate: 4 } }],
      read: cycle,
      show: ({ lag }) => t("tryPreyLag", { n: (100 * lag).toFixed(0) }),
      say: ([{ lag }]) => (lag < -0.03 ? 0 : lag > 0.03 ? 2 : 1),
      tell: "tryPreyPeakWhy",
    },
  ];
});
