/* What there is to try on the electrolysis page. See assets/try.js. */
tryIt(({ num, near }) => [
  {
    ask: "tryWaterRatio",
    pick: [() => "1 : 1", () => "2 : 1", () => "1 : 2"],
    runs: [{ set: { voltage: 5 } }],
    // The gases come off in bubbles, so the first few make a rough ratio.
    read: () => (__el.charge() > 25 ? num("out-ratio") : null),
    show: (r) => `${r.toFixed(2)} : 1`,
    say: ([r]) => near(r, [1, 2, 1 / 2]),
    tell: "tryWaterRatioWhy",
  },
  {
    ask: "tryWaterLow",
    pick: ["tryWaterSlow", "tryWaterNone", "tryWaterSame"],
    runs: [{ set: { voltage: 2.5 } }, { set: { voltage: 1 } }],
    read: () => num("out-current"),
    show: (I) => `${I.toFixed(2)} A`,
    say: ([a, b]) => (b === 0 ? 1 : b < 0.9 * a ? 0 : 2),
    tell: "tryWaterLowWhy",
  },
]);
